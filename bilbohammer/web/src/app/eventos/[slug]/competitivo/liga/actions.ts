"use server";
import { auth } from "@/auth";
import { userCanEditEvent } from "@/lib/roles";
import { resolveSessionUserId } from "@/lib/event-registrations";
import { prisma } from "@/lib/prisma";
import {
  calculateLeagueStandings,
  includeRegisteredPlayersInLeagueStandings,
} from "@/lib/competitive-matches";
import {
  dependsOn,
  fixtures,
  groupAt,
  groupTables,
  key,
  localDay,
  resultsOf,
  projectDraw,
  type Season,
} from "@/lib/league-season";
import { isPaladinEvent } from "@/lib/events/formats";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { buildEventSlug } from "@/lib/events/slug";

const descriptions: Record<string, string> = {
  setup: "Reparto inicial",
  redistribute: "Nuevo reparto del borrador",
  roster: "Cambio de grupos o bajas",
  settings: "Configuración de fases",
  open: "Apertura de la clasificatoria",
  cut: "Cierre y preparación de playoffs",
  saveDraw: "Edición de cruces",
  publish: "Publicación de playoffs",
  pair: "Edición de ronda",
  resolve: "Actualización de cruce",
  reopen: "Reapertura de la clasificatoria",
};
export async function manageLeague(data: FormData) {
  const field = (k: string) => String(data.get(k) ?? "").trim();
  const id = field("eventId"),
    action = field("action"),
    reason = field("reason").slice(0, 500);
  const number = (k: string, min: number, max = 10000) => {
    const n = Number(field(k));
    if (!field(k) || !Number.isInteger(n) || n < min || n > max)
      throw new Error("Revisa los valores de la configuración.");
    return n;
  };
  const date = (k: string) => {
    const value = field(k);
    if (
      !/^\d{4}-\d{2}-\d{2}$/.test(value) ||
      !Number.isFinite(Date.parse(value)) ||
      new Date(value).toISOString().slice(0, 10) !== value
    )
      throw new Error("Fecha inválida.");
    return value;
  };
  const session = await auth(),
    actorId = resolveSessionUserId(session);
  if (!actorId || !(await userCanEditEvent(session, id)))
    throw new Error("Sin permisos de gestión.");
  const event = await prisma.event.findUniqueOrThrow({
    where: { id },
    include: { game: true },
  });
  const path = "/eventos/" + buildEventSlug(id, event.title) + "/competitivo";
  let error = "";
  try {
    if (event.type !== "LEAGUE") throw new Error("Selecciona una liga.");
    const other = field("other");
    const both = other && (await userCanEditEvent(session, other));
    await prisma.$transaction(
      async (tx) => {
        if (action === "link" || action === "unlink") {
          if (id === other || !other) throw new Error("Selecciona otra liga.");
          if (action === "unlink") {
            await tx.leagueLink.deleteMany({
              where: {
                OR: [
                  { fromId: id, toId: other },
                  { fromId: other, toId: id },
                ],
              },
            });
            return;
          }
          const target = await tx.event.findUniqueOrThrow({
            where: { id: other },
          });
          if (
            !event.gameId ||
            target.gameId !== event.gameId ||
            target.type !== "LEAGUE" ||
            target.status !== "PUBLISHED" ||
            target.endsAt < event.startsAt ||
            target.startsAt > event.endsAt
          )
            throw new Error("Ligas incompatibles.");
          await tx.leagueLink.createMany({
            data: [
              { fromId: id, toId: other },
              ...(both ? [{ fromId: other, toId: id }] : []),
            ],
            skipDuplicates: true,
          });
          return;
        }
        if (isPaladinEvent(event))
          throw new Error("Paladín mantiene su clasificación continua.");
        const record = await tx.leagueSeason.findUnique({
          where: { eventId: id },
        });
        if ((record?.version ?? 0) !== number("version", 0, 2147483647))
          throw new Error("La liga ha cambiado. Recarga antes de editar.");
        let s = record?.state as Season | undefined;
        const registrations = await tx.eventRegistration.findMany({
          where: { eventId: id, status: { not: "CANCELLED" } },
        });
        const active = registrations.map((r) =>
          key({ ...r, displayName: r.playerName }),
        );
        if (new Set(active).size !== active.length)
          throw new Error("Hay inscripciones con identidad ambigua.");
        const matches = await tx.competitiveMatch.findMany({
          where: { eventId: id, status: "APPROVED", kind: "LEAGUE" },
          include: { players: true },
        });
        const pending = await tx.competitiveMatchReport.findMany({
          where: { eventId: id, status: "PENDING", kind: "LEAGUE" },
        });
        const rows = includeRegisteredPlayersInLeagueStandings(
          calculateLeagueStandings(
            matches,
            0,
            event.format === "AOS_ANARKA_26_27",
          ),
          registrations,
        );
        if (
          (action === "setup" && !s) ||
          (action === "redistribute" && s?.phase === "draft")
        ) {
          if (
            s &&
            (!data.has("confirmRedistribute") ||
              matches.length ||
              pending.length)
          )
            throw new Error(
              "Confirma el nuevo reparto y comprueba que no haya partidas ni reportes pendientes.",
            );
          const groups = number("groups", 1, 128),
            start = s?.start ?? date("start"),
            end = s?.end ?? date("end");
          if (
            start > end ||
            matches.some(
              (m) => localDay(m.playedAt) < start || localDay(m.playedAt) > end,
            )
          )
            throw new Error(
              "El plazo debe incluir todas las partidas de liga anteriores.",
            );
          if (matches.length && groups !== 1)
            throw new Error(
              "Convierte primero el histórico en un único grupo.",
            );
          const keys = rows.map((r) => r.playerKey);
          for (let i = keys.length - 1; i > 0; i--) {
            const j = Math.floor(Math.random() * (i + 1));
            [keys[i], keys[j]] = [keys[j], keys[i]];
          }
          const moves = keys.map((key, i) => ({
            key,
            group: (i % groups) + 1,
            since: start,
          }));
          s = s
            ? { ...s, groups, moves }
            : {
                phase: "draft",
                groups,
                start,
                end,
                moves,
                grace: number("grace", 0, 365),
                places: number("places", 1),
                minimum: number("minimum", 0),
                consolation: number("consolation", -1),
                excluded: [],
                draws: [],
                decisions: {},
                deadlines: {},
              };
        } else if (!s) throw new Error("Configura la liga primero.");
        else if (action === "roster" && ["draft", "open"].includes(s.phase)) {
          const since = s.phase === "draft" ? s.start : date("since");
          if (
            since < s.start ||
            since > s.end ||
            (s.phase === "open" && since > localDay())
          )
            throw new Error("Fecha de traslado fuera de plazo.");
          for (const p of active) {
            const group = number("group-" + p, 1, s.groups);
            if (groupAt(s, p) !== group) {
              if (s.moves.some((m) => m.key === p && m.since > since))
                throw new Error("Ya hay un movimiento posterior.");
              s.moves.push({ key: p, group, since });
            }
          }
          s.excluded = active.filter((p) => data.has("exclude-" + p));
          if (
            matches.some(
              (m) =>
                !m.fixtureId &&
                new Set(
                  m.players.map((p) =>
                    groupAt(s!, key(p), localDay(m.playedAt)),
                  ),
                ).size !== 1,
            )
          )
            throw new Error(
              "El cambio separaría rivales en una partida histórica.",
            );
        } else if (action === "settings") {
          if (s.phase === "open" || s.phase === "draft") {
            const start = date("start"),
              end = date("end");
            if (
              start > end ||
              [...matches, ...pending].some(
                (m) =>
                  localDay(m.playedAt) < start || localDay(m.playedAt) > end,
              )
            )
              throw new Error(
                "Las fechas deben incluir todas las partidas de liga aprobadas y pendientes.",
              );
            if (start !== s.start) {
              const first = new Set<string>();
              for (const move of s.moves) {
                if (first.has(move.key) && move.since < start)
                  throw new Error("Hay un traslado anterior al nuevo inicio.");
                if (!first.has(move.key) && move.since === s.start)
                  move.since = start;
                first.add(move.key);
              }
            }
            s.start = start;
            s.end = end;
            s.grace = number("grace", 0, 365);
            s.places = number("places", 1);
            s.minimum = number("minimum", 0);
            s.consolation = number("consolation", -1);
          }
          s.playoffStart = field("playoffStart")
            ? date("playoffStart")
            : undefined;
          s.playoffEnd = field("playoffEnd") ? date("playoffEnd") : undefined;
          const from = s.playoffStart || s.end;
          const until = s.playoffEnd || "9999-12-31";
          if (from < s.end || until < from)
            throw new Error(
              "Los playoffs deben comenzar al terminar la clasificatoria o después y acabar a partir de su inicio.",
            );
          if (
            [...matches, ...pending].some(
              (m) =>
                m.fixtureId &&
                (localDay(m.playedAt) < from || localDay(m.playedAt) > until),
            ) ||
            Object.values(s.deadlines).some((d) => d < from || d > until)
          )
            throw new Error(
              "Las fechas deben incluir los cruces disputados, sus plazos y los reportes pendientes.",
            );
        } else if (action === "open" && s.phase === "draft") {
          if (
            matches.some(
              (m) =>
                localDay(m.playedAt) < s!.start ||
                localDay(m.playedAt) > s!.end ||
                new Set(
                  m.players.map((p) =>
                    groupAt(s!, key(p), localDay(m.playedAt)),
                  ),
                ).size !== 1,
            ) ||
            active.some((p) => !groupAt(s!, p)) ||
            rows.some((r) => !active.includes(r.playerKey) && r.played)
          )
            throw new Error(
              "Concilia las inscripciones con el histórico antes de activar.",
            );
          s.phase = "open";
        } else if (action === "cut" && s.phase === "open") {
          if (
            localDay() < s.end ||
            pending.length ||
            active.some((p) => !groupAt(s!, p))
          )
            throw new Error(
              "Espera al cierre, asigna los inscritos y resuelve los reportes pendientes.",
            );
          s.cut = groupTables(s, rows);
          s.draws = projectDraw(s, s.cut, active);
          if (s.draws[0].length < 2)
            throw new Error("Se necesitan al menos dos clasificados.");
          s.phase = "draw";
        } else if (
          action === "reopen" &&
          (s.phase === "draw" || s.phase === "live")
        ) {
          if (
            pending.length ||
            matches.some((m) => m.fixtureId) ||
            Object.keys(s.decisions).length
          )
            throw new Error("Hay cruces resueltos o pendientes.");
          s.phase = "open";
          delete s.cut;
          s.draws = [];
          s.deadlines = {};
          s.pairings = {};
        } else if (
          action === "saveDraw" &&
          (s.phase === "draw" || s.phase === "live")
        ) {
          const before = fixtures(s, resultsOf(matches));
          const used = new Set<string>();
          s.draws = s.draws.map((board, b) =>
            board.map((old, i) => {
              const p = field("slot-" + b + "-" + i);
              if (!p) return "";
              if (used.has(p) || (!active.includes(p) && old !== p))
                throw new Error("Participante repetido o sin inscripción.");
              used.add(p);
              return p;
            }),
          );
          const after = fixtures(s, resultsOf(matches));
          if (after.some((g) => g.round === 1 && !g.a && !g.b))
            throw new Error("No puede haber dos plazas vacías en un cruce.");
          for (const g of before) {
            if (
              (!g.bye && g.winner) ||
              pending.some((r) => r.fixtureId === g.id)
            ) {
              const next = after.find((x) => x.id === g.id)!;
              if (g.a !== next.a || g.b !== next.b)
                throw new Error(
                  "Hay cruces afectados ya disputados o en revisión.",
                );
            }
          }
        } else if (action === "publish" && s.phase === "draw") {
          if (
            s.draws.flat().some((p) => p && !active.includes(p)) ||
            s.draws.some((board) => board.filter(Boolean).length < 2)
          )
            throw new Error("Sustituye a los jugadores de baja.");
          s.phase = "live";
        } else if (action === "pair" && s.phase === "live") {
          const board = number("board", 0, s.draws.length - 1);
          const round = number("round", 2, Math.log2(s.draws[board].length));
          const games = fixtures(s, resultsOf(matches)).filter(
            (f) => f.board === board,
          );
          const prev = games.filter((f) => f.round === round - 1);
          if (
            prev.some((g) => !g.winner) ||
            games.some(
              (g) =>
                g.round >= round &&
                (g.winner || pending.some((r) => r.fixtureId === g.id)),
            )
          )
            throw new Error(
              "La ronda debe estar completa y sin partidas posteriores.",
            );
          const order = prev.map((_, i) =>
            number("order-" + i, 0, prev.length - 1),
          );
          if (new Set(order).size !== order.length)
            throw new Error("Cada ganador debe ocupar una sola plaza.");
          s.pairings = { ...s.pairings, [board + "-" + round]: order };
        } else if (action === "resolve" && s.phase === "live") {
          const g = fixtures(s, resultsOf(matches)).find(
            (g) => g.id === field("fixture"),
          );
          if (!g || !g.a || !g.b || pending.some((r) => r.fixtureId === g.id))
            throw new Error("Cruce no disponible.");
          const winner = field("winner");
          if (winner === "undo" && s.decisions[g.id]) {
            if (
              [...matches, ...pending].some(
                (m) => m.fixtureId && dependsOn(m.fixtureId, g.id, s),
              ) ||
              Object.keys(s.decisions).some((k) => dependsOn(k, g.id, s))
            )
              throw new Error("Hay resultados posteriores.");
            delete s.decisions[g.id];
          } else {
            if (g.winner) throw new Error("Cruce ya resuelto.");
            if (winner) {
              if (![g.a, g.b].includes(winner))
                throw new Error("Ganador no válido.");
              s.decisions[g.id] = winner;
            }
            if (field("deadline")) {
              const deadline = date("deadline");
              if (
                deadline < (s.playoffStart || s.end) ||
                (s.playoffEnd && deadline > s.playoffEnd)
              )
                throw new Error(
                  "El plazo debe estar dentro de las fechas de playoffs.",
                );
              s.deadlines[g.id] = deadline;
            } else if (data.has("deadline")) delete s.deadlines[g.id];
          }
        } else throw new Error("Operación no disponible.");

        const state = JSON.parse(JSON.stringify(s)),
          version = (record?.version ?? 0) + 1;
        if (record)
          await tx.leagueSeason.update({
            where: { eventId: id, version: record.version },
            data: { state, version },
          });
        else await tx.leagueSeason.create({ data: { eventId: id, state } });
        await tx.leagueRevision.create({
          data: {
            eventId: id,
            version,
            state,
            actorId,
            reason: [descriptions[action], reason].filter(Boolean).join(" · "),
          },
        });
      },
      { isolationLevel: "Serializable" },
    );
  } catch (e) {
    error =
      e instanceof Error && !("code" in e)
        ? e.message
        : "No se ha podido guardar. Recarga la competición.";
  }
  revalidatePath(path);
  redirect(
    path + "/liga" + (error ? "?error=" + encodeURIComponent(error) : ""),
  );
}
