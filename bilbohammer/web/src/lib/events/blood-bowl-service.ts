import { Prisma } from "@prisma/client";
import type { Session } from "next-auth";
import { prisma } from "@/lib/prisma";
import { getComputedEventStatus } from "./status";
import { resolveSessionUserId } from "@/lib/event-registrations";
import { extractRoles, userCanEditEvent } from "@/lib/roles";
import { isLeague, type Command, type View } from "./blood-bowl";
import { engine, type Stored } from "./blood-bowl-engine";

export class LeagueError extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message);
  }
}
function deny(): never {
  throw new LeagueError(
    403,
    "Necesitas una inscripción activa o permisos de organización.",
  );
}
function conflict(): never {
  throw new LeagueError(
    409,
    "Otra persona ha actualizado la liga. Recarga antes de guardar.",
  );
}

export async function leagueRequest(
  eventId: string,
  session: Session | null,
  cmd?: Command,
): Promise<View> {
  const userId = resolveSessionUserId(session);
  if (!userId) throw new LeagueError(401, "Inicia sesión.");
  try {
    return await prisma.$transaction(
      async (tx) => {
        const user = await tx.user.findUnique({
          where: { id: userId },
          select: {
            isActive: true,
            roles: true,
            memberships: {
              where: { ended: null, voided: false },
              select: { id: true },
              take: 1,
            },
          },
        });
        if (!user?.isActive) deny();
        const event = await tx.event.findUnique({
          where: { id: eventId },
          select: {
            title: true,
            type: true,
            format: true,
            status: true,
            startsAt: true,
            endsAt: true,
            game: { select: { slug: true } },
            registrations: {
              where: { status: { not: "CANCELLED" } },
              select: {
                id: true,
                playerName: true,
                userId: true,
                user: { select: { nick: true } },
              },
              orderBy: { registeredAt: "asc" },
            },
            bloodBowlLeague: true,
          },
        });
        if (!event || !isLeague(event))
          throw new LeagueError(404, "Liga no disponible.");
        const manager = await userCanEditEvent(
          {
            expires: session!.expires,
            user: {
              id: userId,
              roles: user.roles.filter(
                (role) =>
                  extractRoles(session).includes(role) &&
                  (role !== "JUNTA" || user.memberships.length > 0),
              ),
            },
          },
          eventId,
        );
        const reg = event.registrations.find((r) => r.userId === userId);
        if (!manager && (!reg || event.status === "DRAFT")) deny();
        const locked = ["FINALIZED", "CANCELLED", "POSTPONED"].includes(
          getComputedEventStatus(event),
        );
        const row = event.bloodBowlLeague;
        let revision = row?.revision ?? 0;
        const title = event.title.trim().slice(0, 120) || "Blood Bowl";
        let league = row
          ? (row.state as unknown as Stored)
          : engine.league(title);
        league.name = title;
        const old = league.members ?? [];
        const active = event.registrations.map((r) => ({
          id: r.id,
          alias:
            (r.user?.nick || r.playerName).trim().slice(0, 100) || "Entrenador",
          team: old.find((m) => m.id === r.id)?.team ?? null,
        }));
        const removed = old.filter(
          (m) => m.team !== null && !active.some((a) => a.id === m.id),
        );
        league.members = [...active, ...removed];
        const me = active.find((m) => m.id === reg?.id);
        if (cmd) {
          if (locked)
            throw new LeagueError(
              409,
              "El estado del evento impide hacer cambios.",
            );
          if (cmd.revision !== revision) conflict();
          const a = cmd.action;
          if (
            [
              "configurar",
              "calendario",
              "iniciar",
              "ajuste",
              "reabrir",
            ].includes(a.op) &&
            !manager
          )
            deny();
          if (
            ["calendario", "iniciar"].includes(a.op) &&
            (removed.length || active.some((m) => m.team === null))
          )
            throw new LeagueError(
              422,
              "Revisa las bajas y las inscripciones sin equipo antes de continuar.",
            );
          if (a.op === "configurar") {
            if (league.teams.length && a.budget !== league.c.budget)
              throw new LeagueError(422, "El presupuesto ya está en uso.");
            league.c.budget = a.budget;
            league.c.rules = a.rules;
          } else {
            const actor = a.op === "alta" ? -2 : manager ? -1 : me?.team;
            if (
              actor == null ||
              (a.op === "alta" &&
                (!me || me.team !== null || league.games.length))
            )
              deny();
            if (!manager && "t" in a && a.t !== undefined && a.t !== actor)
              deny();
            if (
              "g" in a &&
              !manager &&
              !league.games[a.g]?.pair.includes(actor)
            )
              deny();
            if (
              a.op === "acta" &&
              !manager &&
              (league.games[a.g].money[0] !== a.home ||
                league.games[a.g].money[1] !== a.away)
            )
              deny();
            if (
              a.op === "mesa" &&
              ["hurt", "med", "argue", "mvp"].includes(a.kind) &&
              a.t === undefined
            )
              deny();
            try {
              const next = engine.update(
                { rev: revision, leagues: [league], audit: [] },
                { id: 0, rev: revision, a },
                actor,
                actor === -1 ? null : me!.id,
              );
              league = next.leagues[0];
            } catch (e) {
              throw new LeagueError(
                422,
                e instanceof Error && e.constructor === Error
                  ? e.message
                  : "Comprueba la acción y los jugadores seleccionados.",
              );
            }
          }
          const state = JSON.parse(
            JSON.stringify(league),
          ) as Prisma.InputJsonValue;
          if (row) {
            const changed = await tx.bloodBowlLeague.updateMany({
              where: { eventId, revision },
              data: { revision: { increment: 1 }, state },
            });
            if (!changed.count) conflict();
          } else
            await tx.bloodBowlLeague.create({
              data: { eventId, revision: 1, state },
            });
          revision++;
          await tx.bloodBowlChange.create({
            data: { eventId, revision, actorId: userId, action: a.op },
          });
        }
        const mine = league.members.find((m) => m.id === reg?.id)?.team ?? null;
        return {
          revision,
          manager,
          mine,
          locked,
          canJoin: !!reg && mine === null && !league.games.length && !locked,
          name: title,
          started: league.started,
          c: league.c,
          teams: league.teams,
          games: league.games,
          participants: manager
            ? event.registrations.map((r) => ({
                name: league.members.find((m) => m.id === r.id)!.alias,
                linked: r.userId !== null,
                team: league.members.find((m) => m.id === r.id)!.team,
              }))
            : [],
          ranking: engine.standings(league),
          stats: engine.stats(league),
          ready: league.games.map((g) => engine.ready(league, g)),
        };
      },
      { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
    );
  } catch (e) {
    if (
      e instanceof Prisma.PrismaClientKnownRequestError &&
      ["P2034", "P2002"].includes(e.code)
    )
      conflict();
    throw e;
  }
}
