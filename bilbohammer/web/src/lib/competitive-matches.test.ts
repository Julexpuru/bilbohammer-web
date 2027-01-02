import {
  CompetitiveMatchKind,
  CompetitiveMatchOutcome,
  CompetitiveMatchStatus,
  CompetitiveMatchReportStatus,
  PrismaClient,
} from "@prisma/client";
import { describe, expect, it, vi } from "vitest";

import {
  anarkaPoints,
  calculateLeagueStandings,
  calculatePaladinStandings,
  createCompetitiveMatchReport,
} from "@/lib/competitive-matches";

describe("AoS Anarka 26/27", () => {
  it("convierte los extremos de todos los tramos en ambos sentidos", () => {
    const limits = [0, 6, 11, 16, 21, 26, 31, 36, 41, 46, 51, 101];
    for (let i = 0; i <= 10; i++) {
      for (const diff of [limits[i], limits[i + 1] - 1]) {
        expect(anarkaPoints(100, 100 - diff, false)).toBe(10 + i);
        expect(anarkaPoints(100 - diff, 100, false)).toBe(10 - i);
      }
    }
    expect(() => anarkaPoints(15, 6, true)).toThrow("sumar 20");
  });

  it("recalcula empates, distingue VP de WTC y cuenta la pintura por jugador", () => {
    const match = (id: string, score: number, directWtc: boolean) => {
      const row = competitiveMatch(id, "2026-12-01", [
        { displayName: "A", score, outcome: "WIN" },
        { displayName: "B", score: 5, outcome: "LOSS" },
      ]);
      row.directWtc = directWtc;
      row.players[0].fullyPainted = true;
      row.players[1].fullyPainted = directWtc;
      return row;
    };
    expect(calculateLeagueStandings([match("1", 15, false), match("2", 15, true), match("3", 10, false)], 0, true))
      .toMatchObject([
        { displayName: "A", leaguePoints: 36, won: 2, drawn: 1, paintedGames: 3 },
        { displayName: "B", leaguePoints: 24, lost: 2, drawn: 1, paintedGames: 1 },
      ]);
  });
});

type LeagueMatch = Parameters<typeof calculateLeagueStandings>[0][number];
type PlayerInput = {
  userId?: number | null;
  displayName: string;
  factionLabel?: string;
  outcome: CompetitiveMatchOutcome;
  score: number;
};

function competitiveMatch(
  id: string,
  playedAt: string,
  players: PlayerInput[],
  kind: CompetitiveMatchKind = CompetitiveMatchKind.LEAGUE,
): LeagueMatch {
  const date = new Date(playedAt);

  return {
    id,
    eventId: "event-1",
    gameId: "game-1",
    kind,
    status: CompetitiveMatchStatus.APPROVED,
    playedAt: date,
    roundNumber: null,
    fixtureId: null,
    sourceReportId: null,
    directWtc: false,
    notes: null,
    createdById: null,
    validatedById: null,
    validatedAt: date,
    voidedById: null,
    voidedAt: null,
    voidReason: null,
    createdAt: date,
    updatedAt: date,
    players: players.map((player, index) => ({
      id: `${id}-player-${index + 1}`,
      matchId: id,
      userId: player.userId ?? null,
      participantOrder: index + 1,
      displayName: player.displayName,
      factionLabel: player.factionLabel ?? `Facción ${index + 1}`,
      outcome: player.outcome,
      score: player.score,
      fullyPainted: false,
      createdAt: date,
      updatedAt: date,
    })),
  };
}

describe("registro y aprobación de partidas", () => {
  it("crea y aprueba el reporte en una transacción usando las validaciones normales", async () => {
    const players = [
      { userId: 2, displayName: "Ane", factionLabel: "A", outcome: CompetitiveMatchOutcome.WIN, score: 15 },
      { userId: 3, displayName: "Beñat", factionLabel: "B", outcome: CompetitiveMatchOutcome.LOSS, score: 5 },
    ];
    const storedPlayers = players.map((player, index) => ({ ...player, participantOrder: index + 1 }));
    const report = { id: "report", eventId: "event", gameId: null, kind: CompetitiveMatchKind.LEAGUE, status: CompetitiveMatchReportStatus.PENDING, submittedById: 1, playedAt: new Date(), roundNumber: null, notes: null, players: storedPlayers };
    const tx = {
      event: { findUnique: vi.fn().mockResolvedValue(null) },
      competitiveMatchReport: { count: vi.fn().mockResolvedValue(0), create: vi.fn().mockResolvedValue(report), findUnique: vi.fn().mockResolvedValue(report), update: vi.fn().mockResolvedValue({}), findUniqueOrThrow: vi.fn().mockResolvedValue({ ...report, status: CompetitiveMatchReportStatus.APPROVED }) },
      competitiveMatch: { findMany: vi.fn().mockResolvedValue([]), create: vi.fn().mockResolvedValue({ id: "match" }) },
    };
    const db = { ...tx, competitiveMatchReport: { ...tx.competitiveMatchReport, count: vi.fn().mockResolvedValue(0) }, $transaction: vi.fn(async (fn) => fn(tx)) } as unknown as PrismaClient;
    const result = await createCompetitiveMatchReport({ eventId: "event", kind: CompetitiveMatchKind.LEAGUE, submittedById: 1, playedAt: new Date(), players }, db, { autoApproveById: 1 });
    expect(result.status).toBe(CompetitiveMatchReportStatus.APPROVED);
    expect(db.$transaction).toHaveBeenCalledOnce();
    expect(tx.competitiveMatch.create).toHaveBeenCalledWith(expect.objectContaining({ data: expect.objectContaining({ validatedById: 1, sourceReportId: "report" }) }));
    expect(tx.competitiveMatchReport.update).toHaveBeenCalledWith(expect.objectContaining({ data: expect.objectContaining({ status: CompetitiveMatchReportStatus.APPROVED, reviewedById: 1 }) }));
    tx.competitiveMatch.create.mockClear();
    tx.competitiveMatch.findMany.mockResolvedValue([{ players: storedPlayers }]);
    await expect(createCompetitiveMatchReport({ eventId: "event", kind: CompetitiveMatchKind.LEAGUE, submittedById: 1, playedAt: new Date(), players }, db, { autoApproveById: 1 })).rejects.toThrow("Ya existe una partida de liga aprobada");
    expect(tx.competitiveMatch.create).not.toHaveBeenCalled();
  });
});

describe("competitive standings", () => {
  it("calcula la tabla de liga con victoria, empate, derrota y mínimo de partidas", () => {
    const rows = calculateLeagueStandings(
      [
        competitiveMatch("match-1", "2026-06-01T12:00:00.000Z", [
          { userId: 1, displayName: "Ane", outcome: CompetitiveMatchOutcome.WIN, score: 20 },
          { userId: 2, displayName: "Beñat", outcome: CompetitiveMatchOutcome.LOSS, score: 0 },
        ]),
        competitiveMatch("match-2", "2026-06-02T12:00:00.000Z", [
          { userId: 2, displayName: "Beñat", outcome: CompetitiveMatchOutcome.WIN, score: 15 },
          { userId: 3, displayName: "Carmen", outcome: CompetitiveMatchOutcome.LOSS, score: 5 },
        ]),
      ],
      2,
    );

    expect(rows).toMatchObject([
      { displayName: "Ane", leaguePoints: 3, played: 1, won: 1, scoreTotal: 20, minimumGames: false },
      { displayName: "Beñat", leaguePoints: 3, played: 2, won: 1, lost: 1, scoreTotal: 15, minimumGames: true },
      { displayName: "Carmen", leaguePoints: 0, played: 1, lost: 1, scoreTotal: 5, minimumGames: false },
    ]);
  });

  it("deduplica Paladín por pareja y fecha antes de sumar puntos", () => {
    const rows = calculatePaladinStandings([
      competitiveMatch("match-1", "2026-06-01T12:00:00.000Z", [
        { userId: 1, displayName: "Ane", outcome: CompetitiveMatchOutcome.WIN, score: 20 },
        { userId: 2, displayName: "Beñat", outcome: CompetitiveMatchOutcome.LOSS, score: 0 },
      ]),
      competitiveMatch("match-duplicate", "2026-06-01T18:00:00.000Z", [
        { userId: 2, displayName: "Beñat", outcome: CompetitiveMatchOutcome.WIN, score: 19 },
        { userId: 1, displayName: "Ane", outcome: CompetitiveMatchOutcome.LOSS, score: 1 },
      ]),
    ]);

    expect(rows).toHaveLength(2);
    expect(rows.find((row) => row.displayName === "Ane")).toMatchObject({
      classificationPoints: 20,
      played: 1,
      won: 1,
    });
    expect(rows.find((row) => row.displayName === "Beñat")).toMatchObject({
      classificationPoints: 0,
      played: 1,
      won: 0,
    });
  });

  it("incluye Liga y Pachanga aprobadas en Paladín", () => {
    const rows = calculatePaladinStandings([
      competitiveMatch(
        "league-match",
        "2026-06-01T12:00:00.000Z",
        [
          { userId: 1, displayName: "Ane", outcome: CompetitiveMatchOutcome.WIN, score: 20 },
          { userId: 2, displayName: "Beñat", outcome: CompetitiveMatchOutcome.LOSS, score: 0 },
        ],
        CompetitiveMatchKind.LEAGUE,
      ),
      competitiveMatch(
        "casual-match",
        "2026-06-02T12:00:00.000Z",
        [
          { userId: 1, displayName: "Ane", outcome: CompetitiveMatchOutcome.LOSS, score: 12 },
          { userId: 3, displayName: "Carmen", outcome: CompetitiveMatchOutcome.WIN, score: 18 },
        ],
        CompetitiveMatchKind.CASUAL,
      ),
    ]);

    expect(rows.find((row) => row.displayName === "Ane")).toMatchObject({
      classificationPoints: 32,
      played: 2,
      won: 1,
      ifr: 1500,
      elo: 1499.26,
      adjustedElo: 1499.26,
      classificationScore: expect.any(Number),
    });
    expect(rows.find((row) => row.displayName === "Carmen")).toMatchObject({
      classificationPoints: 18,
      played: 1,
      won: 1,
    });
  });

  it("mantiene empates de Paladín con PpP y Elo estable entre rivales iguales", () => {
    const rows = calculatePaladinStandings([
      competitiveMatch("match-1", "2026-06-01T12:00:00.000Z", [
        { userId: 1, displayName: "Ane", outcome: CompetitiveMatchOutcome.DRAW, score: 15 },
        { userId: 2, displayName: "Beñat", outcome: CompetitiveMatchOutcome.DRAW, score: 15 },
      ]),
    ]);

    expect(rows).toEqual([
      expect.objectContaining({
        displayName: "Ane",
        classificationPoints: 15,
        pointsPerGame: 15,
        drawn: 1,
        elo: 1500,
        adjustedElo: 1500,
      }),
      expect.objectContaining({
        displayName: "Beñat",
        classificationPoints: 15,
        pointsPerGame: 15,
        drawn: 1,
        elo: 1500,
        adjustedElo: 1500,
      }),
    ]);
  });

  it("recalcula y reordena Paladín con una fórmula personalizada", () => {
    const rows = calculatePaladinStandings(
      [
        competitiveMatch("match-1", "2026-06-01T12:00:00.000Z", [
          { userId: 1, displayName: "Ane", outcome: CompetitiveMatchOutcome.WIN, score: 20 },
          { userId: 2, displayName: "Beñat", outcome: CompetitiveMatchOutcome.LOSS, score: 0 },
        ]),
        competitiveMatch("match-2", "2026-06-02T12:00:00.000Z", [
          { userId: 2, displayName: "Beñat", outcome: CompetitiveMatchOutcome.WIN, score: 10 },
          { userId: 3, displayName: "Carmen", outcome: CompetitiveMatchOutcome.LOSS, score: 0 },
        ]),
      ],
      { formula: "played * 1000 + classificationPoints" },
    );

    expect(rows[0]).toMatchObject({
      displayName: "Beñat",
      classificationScore: 2010,
      played: 2,
    });
  });
});
