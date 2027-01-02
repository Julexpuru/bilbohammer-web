import type { Prisma } from "@prisma/client";
import {
  availableFixture,
  dependsOn,
  key,
  localDay,
  qualifyingError,
  resultsOf,
  type Player,
  type Season,
} from "./league-season";

type Tx = Prisma.TransactionClient;
export async function checkLeague(
  tx: Tx,
  eventId: string | null | undefined,
  kind: string,
  fixtureId: string | null | undefined,
  playedAt: Date,
  players: (Player & { outcome: string })[],
  mode: "send" | "review" | "edit" | "void",
  matchId?: string,
) {
  if (fixtureId && kind !== "LEAGUE")
    throw new Error("Un cruce debe resolverse como playoff.");
  if (!eventId || kind !== "LEAGUE") return;
  const event = await tx.event.findUnique({
    where: { id: eventId },
    select: { leagueSeason: true },
  });
  const s = event?.leagueSeason?.state as Season | undefined;
  if (!s && !fixtureId) return;
  if (!s) throw new Error("No hay competición activa.");
  if (s.phase === "draft" && !fixtureId) return;
  const pair = players.map(key);
  if (!fixtureId) {
    if (mode === "void" && s.phase === "open") return;
    const message = qualifyingError(
      s,
      pair,
      localDay(playedAt),
      mode === "send",
    );
    if (message) throw new Error(message);
    return;
  }
  const matches = await tx.competitiveMatch.findMany({
    where: {
      eventId,
      fixtureId: { not: null },
      status: "APPROVED",
      id: matchId ? { not: matchId } : undefined,
    },
    include: { players: true },
  });
  if (matchId) {
    const pending = await tx.competitiveMatchReport.findMany({
      where: { eventId, status: "PENDING", fixtureId: { not: null } },
    });
    if (
      [...matches, ...pending].some((m) =>
        dependsOn(m.fixtureId!, fixtureId, s),
      ) ||
      Object.keys(s.decisions).some((id) => dependsOn(id, fixtureId, s))
    ) {
      throw new Error(
        "Resuelve primero los resultados y reportes de las rondas posteriores afectadas.",
      );
    }
  }
  const fixture = availableFixture(s, resultsOf(matches), pair);
  if (fixture?.id !== fixtureId)
    throw new Error("No hay un cruce disponible entre esos jugadores.");
  if (mode === "void") return;
  if (!players.some((p) => p.outcome === "WIN"))
    throw new Error("Indica quién gana el cruce tras el desempate.");
  const day = localDay(playedAt);
  if (
    day > localDay() ||
    day < s.end ||
    (s.deadlines[fixtureId] && day > s.deadlines[fixtureId])
  )
    throw new Error("Fecha fuera del plazo del cruce.");
}
