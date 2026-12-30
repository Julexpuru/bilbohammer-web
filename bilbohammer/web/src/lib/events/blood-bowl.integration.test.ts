import { expect, test } from "vitest";
import { randomUUID } from "node:crypto";
import { prisma } from "@/lib/prisma";
import { command, isLeague, leagueTabsFor, type Action } from "./blood-bowl";
import { leagueRequest } from "./blood-bowl-service";

test("Solo la liga general de Blood Bowl y los permisos previstos", () => {
  const base = { game: { slug: "bb" }, type: "LEAGUE", format: "GENERAL" };
  expect(isLeague(base)).toBe(true);
  for (const other of [
    { type: "TOURNAMENT" },
    { game: { slug: "aos" } },
    { format: "PALADIN" },
  ])
    expect(isLeague({ ...base, ...other })).toBe(false);
  expect(leagueTabsFor(false, false).map((t) => t.id)).toEqual(["bb-reglas"]);
  expect(leagueTabsFor(false, true)).toHaveLength(6);
  expect(leagueTabsFor(true, false)).toHaveLength(8);
  expect(
    command.safeParse({ revision: 0, action: { op: "iniciar", actor: -1 } })
      .success,
  ).toBe(false);
  expect(
    command.safeParse({
      revision: 0,
      action: { op: "mesa", g: 0, kind: "block", mode: "auto", inputs: {} },
    }).success,
  ).toBe(false);
});

const local = /^postgresql:\/\/[^/]*@127\.0\.0\.1:\d+\/tourgame(?:\?.*)?$/.test(
  process.env.DATABASE_URL ?? "",
);
test.skipIf(!local || process.env.TOURGAME_TEST_DB !== "1")(
  "Dos entrenadores, permisos, concurrencia, acta y aislamiento por evento",
  async () => {
    const nonce = randomUUID();
    const ids: number[] = [];
    const eventIds: string[] = [];
    let createdGame: string | undefined;
    try {
      let game = await prisma.game.findUnique({ where: { slug: "bb" } });
      if (!game) {
        game = await prisma.game.create({
          data: { slug: "bb", name: "BB " + nonce },
        });
        createdGame = game.id;
      }
      for (const n of [0, 1, 2, 3]) {
        const u = await prisma.user.create({
          data: {
            email: nonce + n + "@example.invalid",
            roles: [n === 0 ? "ADMIN" : "AMIGO"],
            etiquetas: [],
          },
        });
        ids.push(u.id);
      }
      for (let i = 0; i < 2; i++) {
        const e = await prisma.event.create({
          data: {
            title: "Test " + nonce,
            type: "LEAGUE",
            status: "PUBLISHED",
            gameId: game.id,
            startsAt: new Date(),
            endsAt: new Date(Date.now() + 86400000),
            registrations: {
              create: [1, 2].map((n) => ({
                userId: ids[n],
                playerName: "Coach " + n,
              })),
            },
          },
        });
        eventIds.push(e.id);
      }
      const request = (n: number, revision = 0, action?: Action, event = 0) =>
        leagueRequest(
          eventIds[event],
          { user: { id: ids[n], roles: ["ADMIN"] }, expires: "2099-01-01" },
          action ? command.parse({ revision, action }) : undefined,
        );
      const roster = {
        op: "alta",
        race: "Skaven",
        name: "Ratas",
        counts: [11, 0, 0, 0, 0],
        rr: 3,
        apo: 0,
        assistants: 0,
        cheers: 0,
        fans: 1,
      } as const;
      await expect(leagueRequest(eventIds[0], null)).rejects.toMatchObject({
        status: 401,
      });
      await expect(request(3)).rejects.toMatchObject({ status: 403 });
      await expect(request(1, 0, { op: "calendario" })).rejects.toMatchObject({
        status: 403,
      });
      const add = (name: string): Action => ({
        ...roster,
        name,
        counts: [...roster.counts],
      });
      await expect(
        request(1, 0, { ...roster, counts: [16, 0, 0, 0, 0], rr: 8 }),
      ).rejects.toMatchObject({ status: 422 });
      expect((await request(1, 0, add("Ratas"))).mine).toBe(0);
      expect((await request(2)).teams[0].name).toBe("Ratas");
      expect((await request(2, 0, undefined, 1)).teams).toHaveLength(0);
      await expect(request(2, 0, add("Otros"))).rejects.toMatchObject({
        status: 409,
      });
      await request(2, 1, add("Otros"));
      await request(0, 2, { op: "calendario" });
      await request(0, 3, { op: "iniciar" });
      const td: Action = { op: "evento", g: 0, t: 0, p: 0, k: "TD", note: "" };
      await expect(request(2, 4, td)).rejects.toMatchObject({ status: 403 });
      const race = await Promise.allSettled([
        request(1, 4, td),
        request(1, 4, td),
      ]);
      expect(race.filter((r) => r.status === "fulfilled")).toHaveLength(1);
      expect(race.find((r) => r.status === "rejected")).toMatchObject({
        reason: { status: 409 },
      });
      expect((await request(2)).games[0].events).toHaveLength(1);
      await request(1, 5, { op: "firma", g: 0, t: 0 });
      const result = await request(2, 6, { op: "firma", g: 0, t: 1 });
      expect(result.ranking[0].pts).toBe(3);
      expect(result.stats[0].pe).toBe(3);
      expect(
        await prisma.bloodBowlChange.count({ where: { eventId: eventIds[0] } }),
      ).toBe(7);
      await expect(
        request(1, 7, { op: "reabrir", g: 0, reason: "prueba" }),
      ).rejects.toMatchObject({ status: 403 });
      const reopened = await request(0, 7, {
        op: "reabrir",
        g: 0,
        reason: "prueba",
      });
      expect(reopened.games[0].signed).toHaveLength(0);
      expect(reopened.ranking[0].pts).toBe(0);
      await request(1, 8, {
        op: "mesa",
        g: 0,
        kind: "pre",
        mode: "manual",
        inputs: { fans: "1 2", climate: "3 4" },
      });
      await expect(
        request(1, 9, {
          op: "mesa",
          g: 0,
          kind: "patadaMesa",
          mode: "auto",
          inputs: {},
          receiver: 1,
          kick: 6,
        }),
      ).rejects.toMatchObject({ status: 422 });
      await request(2, 9, {
        op: "mesa",
        g: 0,
        kind: "patadaMesa",
        mode: "manual",
        inputs: {},
        receiver: 1,
        kick: 6,
      });
      expect((await request(1)).games[0].events.at(-1)?.k).toContain("Patada");
      await prisma.eventRegistration.updateMany({
        where: { eventId: eventIds[0], userId: ids[1] },
        data: { status: "CANCELLED" },
      });
      await expect(request(1)).rejects.toMatchObject({ status: 403 });
    } finally {
      await prisma.event.deleteMany({ where: { id: { in: eventIds } } });
      await prisma.user.deleteMany({ where: { id: { in: ids } } });
      if (createdGame) await prisma.game.delete({ where: { id: createdGame } });
    }
  },
  30000,
);
