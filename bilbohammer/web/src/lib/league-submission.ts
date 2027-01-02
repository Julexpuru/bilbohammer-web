import type { Prisma } from "@prisma/client";
import {
  findExistingLeagueMatchForPlayers,
  insertReport,
  type CreateCompetitiveMatchReportInput as Input,
} from "./competitive-matches";
import {
  availableFixture,
  key,
  localDay,
  qualifyingError,
  resultsOf,
  type Season,
} from "./league-season";
import { isPaladinEvent } from "./events/formats";
import { notifyCompetitiveReportPending } from "./notifications";
import { prisma } from "./prisma";

type Tx = Prisma.TransactionClient;
export type Choice = {
  id: string;
  title: string;
  types: string[];
  fixture?: string;
  warning: string;
  paladin: boolean;
  anarka: boolean;
  sum20: boolean;
  round: boolean;
};
export async function choices(
  db: Tx,
  eventId: string,
  players: Input["players"],
  day: string,
  actor: number,
  manager: boolean,
) {
  const events = await db.event.findMany({
    where: {
      OR: [
        { id: eventId },
        {
          status: "PUBLISHED",
          type: "LEAGUE",
          leagueLinksFrom: { some: { toId: eventId } },
          leagueLinksTo: { some: { fromId: eventId } },
        },
      ],
    },
    select: {
      id: true,
      title: true,
      type: true,
      format: true,
      gameId: true,
      game: { select: { slug: true } },
      startsAt: true,
      endsAt: true,
      leagueSeason: true,
      competitiveSettings: true,
      registrations: {
        where: { status: { not: "CANCELLED" } },
        select: { userId: true, playerName: true },
      },
    },
  });
  const origin = events.find((e) => e.id === eventId);
  if (!origin || (!manager && !players.some((p) => p.userId === actor)))
    throw new Error("Sin acceso al envío.");
  const pair = players.map(key);
  const options: Choice[] = [];
  for (const event of events) {
    const shared = event.id !== eventId;
    if (
      shared &&
      (origin.type !== "LEAGUE" ||
        !event.gameId ||
        origin.gameId !== event.gameId ||
        players.some((p) => !p.userId) ||
        day < localDay(event.startsAt) ||
        day > localDay(event.endsAt) ||
        day < localDay(origin.startsAt) ||
        day > localDay(origin.endsAt))
    )
      continue;
    if (
      !pair.every(
        (k) =>
          event.registrations.filter(
            (r) => key({ ...r, displayName: r.playerName }) === k,
          ).length === 1,
      )
    )
      continue;
    const s = event.leagueSeason?.state as Season | undefined;
    const duplicate = await findExistingLeagueMatchForPlayers(
      event.id,
      players.map((p) => ({
        userId: p.userId ?? null,
        displayName: p.displayName ?? "",
      })),
      db,
    );
    const pending = await db.competitiveMatchReport.findMany({
      where: { eventId: event.id, kind: "LEAGUE", status: "PENDING" },
      select: {
        fixtureId: true,
        players: { select: { userId: true, displayName: true } },
      },
    });
    const inReview = pending.filter(
      (r) =>
        r.players.length === 2 && r.players.every((p) => pair.includes(key(p))),
    );
    const warning =
      !duplicate && inReview.some((r) => !r.fixtureId)
        ? "Ya hay una partida de liga pendiente de revisión entre estos jugadores."
        : duplicate
          ? "Ya existe una partida de liga aprobada. La repetición debe enviarse como pachanga."
          : s && s.phase !== "draft"
            ? qualifyingError(s, pair, day)
            : "";
    const types = warning ? ["CASUAL"] : ["LEAGUE", "CASUAL"];
    let fixture: string | undefined;
    if (s?.phase === "live") {
      const results = resultsOf(
        await db.competitiveMatch.findMany({
          where: {
            eventId: event.id,
            status: "APPROVED",
            fixtureId: { not: null },
          },
          include: { players: true },
        }),
      );
      const game = availableFixture(s, results, pair);
      if (
        game &&
        !inReview.some((r) => r.fixtureId === game.id) &&
        day >= s.end &&
        day <= localDay() &&
        (!s.deadlines[game.id] || day <= s.deadlines[game.id])
      ) {
        fixture = game.id;
        types.unshift("PLAYOFF");
      }
    }
    options.push({
      id: event.id,
      title: event.title,
      types,
      fixture,
      warning: fixture
        ? "Hay un cruce disponible. Solo la opción Playoff resuelve la eliminatoria."
        : warning,
      anarka: event.format === "AOS_ANARKA_26_27",
      paladin: isPaladinEvent(event),
      sum20:
        event.format !== "AOS_ANARKA_26_27" &&
        event.competitiveSettings?.scoringMode === "SUM_20",
      round: event.competitiveSettings?.showReportRound !== false,
    });
  }
  return options.sort(
    (a, b) => Number(b.id === eventId) - Number(a.id === eventId),
  );
}

export type Destination = {
  id: string;
  type: string;
  approve?: boolean;
  round?: number | null;
  winner?: string;
  scores?: number[];
};
export async function submitDestinations(
  input: Input,
  targets: Destination[],
  manager: boolean,
) {
  const actor = input.submittedById!;
  const reports = await prisma.$transaction(
    async (tx) => {
      const options = await choices(
        tx,
        input.eventId!,
        input.players,
        localDay(input.playedAt),
        actor,
        manager,
      );
      if (
        !targets.length ||
        targets[0].id !== input.eventId ||
        new Set(targets.map((t) => t.id)).size !== targets.length
      )
        throw new Error("Selección de ligas incorrecta.");
      if (targets.length > 2) {
        const ids = targets.map((t) => t.id);
        const n = await tx.leagueLink.count({
          where: { fromId: { in: ids }, toId: { in: ids } },
        });
        if (n !== ids.length * (ids.length - 1))
          throw new Error("Las ligas seleccionadas no conviven entre sí.");
      }
      const created = [];
      for (const target of targets) {
        const option = options.find((o) => o.id === target.id);
        if (!option?.types.includes(target.type))
          throw new Error(
            option?.warning ||
              "Destino no disponible. Revisa las ligas seleccionadas.",
          );
        const playoff = target.type === "PLAYOFF";
        if (playoff && target.winner !== "WIN" && target.winner !== "LOSS")
          throw new Error("Selecciona al ganador del playoff.");
        const shared = target.id !== input.eventId;
        const alternate = shared && options[0].sum20 !== option.sum20;
        if (alternate && target.scores?.length !== 2)
          throw new Error(
            "Las ligas requieren escalas diferentes. Introduce los dos marcadores desde la web.",
          );
        const players = input.players.map((p, i) => ({
          ...p,
          score: alternate ? target.scores![i] : p.score,
          outcome: playoff
            ? (target.winner === "WIN") === (i === 0)
              ? ("WIN" as const)
              : ("LOSS" as const)
            : p.outcome,
        }));
        if (shared && input.directWtc && !option.anarka && !option.sum20)
          throw new Error("El destino necesita el marcador original.");
        const report = await insertReport(
          {
            ...input,
            players,
            eventId: target.id,
            notes: shared ? null : input.notes,
            externalMessageId: shared ? null : input.externalMessageId,
            roundNumber: target.round,
            directWtc: option.anarka && !alternate && input.directWtc,
            fixtureId: playoff ? option.fixture : null,
            kind: target.type === "CASUAL" ? "CASUAL" : "LEAGUE",
          },
          tx,
          target.approve ? actor : undefined,
        );
        created.push(report);
      }
      return created;
    },
    { isolationLevel: "Serializable" },
  );
  await Promise.allSettled(
    reports
      .filter((r) => r.status === "PENDING")
      .map((r) =>
        notifyCompetitiveReportPending({ reportId: r.id, actorUserId: actor }),
      ),
  );
  return reports;
}
