import { describe, it, expect, vi } from "vitest";
import { randomUUID } from "node:crypto";
import {
  fixtures,
  seeded,
  dependsOn,
  groupAt,
  groupSelection,
  standingGroups,
  localDay,
  qualifyingError,
  canPlayOn,
  playoffTab,
  playoffSelection,
  projectDraw,
  groupTables,
  roundLabel,
  type Season,
} from "@/lib/league-season";
import { prisma } from "@/lib/prisma";
import { submitDestinations, choices } from "@/lib/league-submission";
import {
  approveCompetitiveMatchReport,
  includeRegisteredPlayersInLeagueStandings,
  listLeagueStandings,
  voidApprovedCompetitiveMatch,
} from "@/lib/competitive-matches";
import { manageLeague } from "@/app/eventos/[slug]/competitivo/liga/actions";
vi.mock("@/auth", () => ({ auth: async () => ({}) }));
vi.mock("@/lib/event-registrations", () => ({ resolveSessionUserId: () => 1 }));
vi.mock("@/lib/roles", () => ({ userCanEditEvent: async () => true }));
vi.mock("@/lib/notifications", () => ({
  notifyCompetitiveReportPending: async () => {},
  notifyCompetitiveReportReviewed: async () => {},
}));
vi.mock("next/navigation", () => ({
  redirect: (path: string) => {
    if (path.includes("?error")) throw Error(decodeURIComponent(path));
  },
}));
vi.mock("next/cache", () => ({ revalidatePath: () => {} }));

function season(): Season {
  return {
    phase: "open",
    groups: 2,
    places: 2,
    minimum: 1,
    start: "2020-01-01",
    end: localDay(),
    grace: 7,
    consolation: 0,
    draws: [],
    excluded: [],
    decisions: {},
    deadlines: {},
    moves: [
      { key: "a", group: 1, since: "2020-01-01" },
      { key: "b", group: 1, since: "2020-01-01" },
      { key: "a", group: 2, since: "2021-01-01" },
    ],
  };
}
describe("Cuadros y grupos", () => {
  it("no muestra borradores ni sustituye una pestaña explícita", () => {
    const s = season();
    for (const phase of ["open", "draft", "draw"] as const) {
      s.phase = phase;
      expect(playoffTab(s, "playoffs")).toBe(false);
    }
    s.phase = "live";
    expect(playoffTab(s)).toBe(true);
    expect(playoffTab(s, "liga")).toBe(false);
    expect(playoffTab(s, "partidas")).toBe(false);
    s.playoffStart = "2099-12-01";
    expect(playoffTab(s)).toBe(false);
    expect(playoffTab(s, "playoffs")).toBe(true);
    expect(canPlayOn(s, "0-1-0", localDay())).toBe(false);
    s.playoffStart = "2021-01-01";
    s.playoffEnd = "2021-01-31";
    expect(canPlayOn(s, "0-1-0", "2021-01-31")).toBe(true);
    expect(canPlayOn(s, "0-1-0", "2021-02-01")).toBe(false);
    expect(roundLabel(2)).toBe("Cuartos de final");
  });
  it("abre el cuadro del jugador y mantiene los enlaces de ambos cuadros", () => {
    const s = season();
    s.draws = [
      ["user:1", "user:2"],
      ["user:3", "user:4"],
    ];
    s.phase = "draw";
    expect(playoffSelection(s, 3, "consolacion")).toBeUndefined();
    s.phase = "live";
    expect(playoffSelection(s, 3)).toBe(1);
    expect(playoffSelection(s, 1)).toBe(0);
    expect(playoffSelection(s, null)).toBe(0);
    expect(playoffSelection(s, 3, "playoffs")).toBe(0);
    expect(playoffSelection(s, 1, "consolacion")).toBe(1);
    expect(playoffSelection(s, 3, "grupo-1")).toBeUndefined();
    s.draws.pop();
    expect(playoffSelection(s, 3, "consolacion")).toBeUndefined();
  });
  it("simula el corte sin crear un cuadro ni modificar grupos", () => {
    const s = season();
    s.minimum = 0;
    s.consolation = -1;
    s.groups = 1;
    const rows = includeRegisteredPlayersInLeagueStandings(
      [],
      ["A", "B", "C", "D", "E"].map((playerName) => ({
        playerName,
        userId: null,
      })),
    );
    const ids = rows.map((r) => r.playerKey);
    s.moves = ids.map((key) => ({ key, group: 1, since: s.start }));
    s.excluded = [ids[1]];
    expect(projectDraw(s, groupTables(s, rows), ids)).toEqual([
      [ids[0], ids[2]],
      [ids[3], ids[4]],
    ]);
    expect(s.draws).toEqual([]);
  });
  it("abre el grupo del inscrito y respeta pestañas explícitas y playoffs", () => {
    const s = season();
    s.groups = 4;
    s.moves = [{ key: "user:42", group: 3, since: s.start }];
    expect(groupSelection(s, false, 42).active?.id).toBe("grupo-3");
    expect(groupSelection(s, false, null).active?.id).toBe("grupo-1");
    expect(groupSelection(s, false, 42, "grupo-4").active?.number).toBe(4);
    for (const tab of ["liga", "partidas", "grupo-5"])
      expect(groupSelection(s, false, 42, tab).active).toBeUndefined();
    s.phase = "draft";
    expect(groupSelection(s, false, 42, "grupo-3").groups).toHaveLength(0);
    expect(groupSelection(s, true, 42).groups).toHaveLength(4);
    s.phase = "live";
    expect(groupSelection(s, false, 42).active).toBeUndefined();
    expect(groupSelection(s, false, 42, "grupo-2").active?.number).toBe(2);
    s.groups = 1;
    expect(groupSelection(s, true, 42).groups).toHaveLength(0);
  });
  it("numera dentro del grupo, incluye jugadores sin partidas y conserva el corte", () => {
    const s = season();
    const rows = includeRegisteredPlayersInLeagueStandings(
      [],
      ["A", "B", "C"].map((playerName) => ({ playerName, userId: null })),
    );
    s.moves = rows.map((r, i) => ({
      key: r.playerKey,
      group: (i % 2) + 1,
      since: s.start,
    }));
    const tables = standingGroups(s, rows, 0);
    expect(tables.map((t) => t.map((r) => r.position))).toEqual([[1, 2], [1]]);
    s.cut = tables;
    expect(standingGroups(s, [], 1)[1][0]).toMatchObject({
      displayName: "B",
      minimumGames: false,
    });
  });
  it("mantiene los grupos históricos", () => {
    const s = season();
    expect(groupAt(s, "a")).toBe(2);
    expect(qualifyingError(s, ["a", "b"], "2020-02-01")).toBe("");
    expect(qualifyingError(s, ["a", "b"], "2021-02-01")).toContain("grupo");
  });
  it("cruza primeros contra segundos y resuelve las dos finales por separado", () => {
    const s = season();
    s.draws = [seeded(["a1", "b1", "a2", "b2"], 2), ["c", "d"]];
    expect(s.draws[0]).toEqual(["a1", "b2", "b1", "a2"]);
    const f = fixtures(s, { "0-1-0": "a1", "0-1-1": "a2", "1-1-0": "d" });
    expect(f[2]).toMatchObject({ a: "a1", b: "a2", winner: "" });
    expect(f[3].winner).toBe("d");
    expect(dependsOn(f[2].id, f[0].id)).toBe(true);
    expect(dependsOn(f[3].id, f[0].id)).toBe(false);
  });
  it("concede dos pases en un cuadro de seis sin propagar un pase a la final", () => {
    const s = season();
    s.draws = [seeded(["1", "2", "3", "4", "5", "6"], 3)];
    const f = fixtures(s);
    expect(f.filter((x) => x.bye).map((g) => g.winner)).toEqual(["1", "2"]);
    expect(f.filter((x) => x.winner)).toHaveLength(2);
    for (const game of f.filter((g) => g.round === 1 && !g.bye)) {
      expect(Number(game.a) % 3).not.toBe(Number(game.b) % 3);
    }
  });
  it("respeta el cambio manual de semifinales al comprobar dependencias", () => {
    const s = season();
    s.draws = [["a", "b", "c", "d", "e", "f", "g", "h"]];
    s.pairings = { "0-2": [0, 2, 1, 3] };
    const games = fixtures(s, {
      "0-1-0": "a",
      "0-1-1": "c",
      "0-1-2": "e",
      "0-1-3": "g",
    });
    expect(games[4]).toMatchObject({ a: "a", b: "e" });
    expect(dependsOn("0-2-0", "0-1-2", s)).toBe(true);
    expect(dependsOn("0-2-1", "0-1-2", s)).toBe(false);
  });
});

describe.skipIf(
  process.env.BH_TEST_LEAGUES !== "1" ||
    !process.env.DATABASE_URL?.includes(
      "@127.0.0.1:55391/postgres?schema=testplay",
    ),
)("PostgreSQL desechable", () => {
  it("convierte Anarka, mantiene un 10–10, comparte la revancha y no mezcla las aprobaciones", async () => {
    const token = randomUUID();
    const game = await prisma.game.create({
      data: { slug: token, name: "Test" },
    });
    const users = await Promise.all(
      ["Ana", "Bea"].map((name) =>
        prisma.user.create({
          data: { name, email: name + token + "@example.invalid" },
        }),
      ),
    );
    const create = (format: string) =>
      prisma.event.create({
        data: {
          title: format,
          format,
          gameId: game.id,
          type: "LEAGUE",
          status: "PUBLISHED",
          startsAt: new Date("2020-01-01"),
          endsAt: new Date("2099-01-01"),
          registrations: {
            create: users.map((u) => ({ userId: u.id, playerName: u.name! })),
          },
        },
      });
    const a = await create("AOS_ANARKA_26_27"),
      b = await create("GENERAL");
    const command = async (
      action: string,
      params: Record<string, string> = {},
      eventId = a.id,
    ) => {
      const form = new FormData();
      const record = await prisma.leagueSeason.findUnique({
        where: { eventId },
      });
      for (const [k, v] of Object.entries({
        action,
        eventId,
        version: String(record?.version ?? 0),
        reason: "",
        ...params,
      }))
        form.set(k, v);
      await manageLeague(form);
    };
    const config = {
      start: "2020-01-01",
      end: localDay(),
      minimum: "3",
      places: "1",
      consolation: "-1",
      grace: "7",
      groups: "2",
    };
    const draft = async () =>
      (
        await prisma.leagueSeason.findUniqueOrThrow({
          where: { eventId: b.id },
        })
      ).state as unknown as Season;
    await command("setup", config, b.id);
    const original = await draft();
    await command(
      "settings",
      { ...config, grace: "10", playoffEnd: "2099-01-01" },
      b.id,
    );
    const saved = await draft();
    expect(saved.moves).toEqual(original.moves);
    await expect(command("setup", config, b.id)).rejects.toThrow();
    await expect(
      command("redistribute", { groups: "1" }, b.id),
    ).rejects.toThrow();
    await command(
      "redistribute",
      { groups: "1", confirmRedistribute: "on" },
      b.id,
    );
    expect(await draft()).toEqual({
      ...saved,
      groups: 1,
      moves: expect.any(Array),
    });
    expect((await draft()).moves.every((m) => m.group === 1)).toBe(true);
    await command("link", { other: b.id });
    const input = {
      eventId: a.id,
      gameId: game.id,
      playedAt: new Date(),
      submittedById: users[0].id,
      submissionId: randomUUID(),
      players: users.map((u) => ({
        userId: u.id,
        displayName: u.name!,
        outcome: "DRAW" as const,
        score: 45,
        factionLabel: "Test",
      })),
    };
    const first = await submitDestinations(
      input,
      [
        { id: a.id, type: "LEAGUE" },
        { id: b.id, type: "LEAGUE" },
      ],
      false,
    );
    for (const r of first)
      await approveCompetitiveMatchReport(r.id, users[1].id);
    await command("setup", {
      start: "2020-01-01",
      end: localDay(),
      groups: "1",
      places: "2",
      minimum: "1",
      grace: "7",
      consolation: "0",
    });
    await command("open");
    await command("cut");
    await command("publish");
    const state = async () =>
      (
        await prisma.leagueSeason.findUniqueOrThrow({
          where: { eventId: a.id },
        })
      ).state as unknown as Season;
    const before = await state();
    await command("settings", {
      playoffStart: localDay(),
      playoffEnd: "2099-01-01",
    });
    expect((await state()).draws).toEqual(before.draws);
    await expect(
      command("settings", {
        playoffStart: "2099-01-02",
        playoffEnd: "2099-01-01",
      }),
    ).rejects.toThrow("playoffs");
    const options = await choices(
      prisma,
      a.id,
      input.players,
      localDay(),
      users[0].id,
      false,
    );
    expect(options.map((o) => o.types)).toEqual([
      ["PLAYOFF", "CASUAL"],
      ["CASUAL"],
    ]);
    const next = { ...input, submissionId: randomUUID() };
    await expect(
      submitDestinations(
        next,
        [
          { id: a.id, type: "PLAYOFF", winner: "LOSS" },
          { id: b.id, type: "LEAGUE" },
        ],
        false,
      ),
    ).rejects.toThrow("pachanga");
    expect(
      await prisma.competitiveMatchReport.count({
        where: { submissionId: next.submissionId },
      }),
    ).toBe(0);
    const [play, casual] = await submitDestinations(
      next,
      [
        { id: a.id, type: "PLAYOFF", winner: "LOSS" },
        { id: b.id, type: "CASUAL" },
      ],
      false,
    );
    const result = await approveCompetitiveMatchReport(play.id, users[1].id);
    expect(
      (
        await prisma.competitiveMatchReport.findUniqueOrThrow({
          where: { id: casual.id },
        })
      ).status,
    ).toBe("PENDING");
    expect(
      (
        await prisma.competitiveMatchPlayer.findFirstOrThrow({
          where: { matchId: result.id, outcome: "WIN" },
        })
      ).userId,
    ).toBe(users[1].id);
    expect(
      (await listLeagueStandings(a.id, { anarka: true })).map(
        (r) => r.leaguePoints,
      ),
    ).toEqual([10, 10]);
    await voidApprovedCompetitiveMatch(result.id, users[0].id, "Corrección");
    await command("reopen");
  }, 20000);
});
