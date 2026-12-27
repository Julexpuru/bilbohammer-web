import { randomUUID } from "node:crypto";
import { expect, it, vi } from "vitest";
import { prisma } from "@/lib/prisma";
import { emptyPtgRoster, ptgRosterSchema } from "@/lib/events/ptg-roster";
import { linkableAlbums, userCanEditAlbum, userCanEditEvent } from "@/lib/roles";
import { POST } from "@/app/api/gallery/route";
import { POST as upload } from "@/app/api/gallery/upload/route";
import { reviewBattle, savePostBattle, saveRoster } from "./actions";
import { rosterHistory } from "./history";
import { changeBattle, saveBattleLore } from "./report-actions";
import { reportVersion } from "./report";

const auth = vi.hoisted(() => vi.fn());
vi.mock("@/auth", () => ({ auth }));
vi.mock("server-only", () => ({}));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("@/lib/notifications", () => ({ createUserNotification: vi.fn() }));

// Ejecutar únicamente en un esquema PostgreSQL de pruebas local y desechable.
const enabled = process.env.PTG_INTEGRATION === "1" &&
  /^postgresql:\/\/[^/]*@127\.0\.0\.1:\d+\/postgres\?schema=ptg_test$/.test(process.env.DATABASE_URL ?? "");

it.skipIf(!enabled)("organizador socio, álbum y aplicación atómica de consecuencias", async () => {
  const title = randomUUID();
  const users = await Promise.all([0, 1, 2].map(n => prisma.user.create({ data: { email: title + n + "@example.test" } })));
  const [member, other, outsider] = users.map(u => ({ user: { id: u.id, roles: ["SOCIO"] }, expires: "" }));
  const admin = { user: { ...member.user, roles: ["ADMIN"] }, expires: "" };
  const event = await prisma.event.create({ data: {
    title, startsAt: new Date(), endsAt: new Date(), type: "NARRATIVE", format: "PATH_TO_GLORY_BLIGHTED_WILDS",
    organizers: { create: users.slice(0, 2).map(u => ({ userId: u.id })) },
  } });
  const eventId = event.id;
  const create = () => POST(new Request("http://localhost/api/gallery", { method: "POST", body: JSON.stringify({ eventId, title }) }));
  auth.mockResolvedValue(outsider);
  expect((await create()).status).toBe(403);
  auth.mockResolvedValue(member);
  expect(await userCanEditEvent(member, eventId)).toBe(true);
  expect(await userCanEditEvent(admin, eventId)).toBe(true);
  expect(await userCanEditEvent(member, "otro")).toBe(false);
  const response = await create();
  expect(response.status).toBe(201);
  const { album } = await response.json();
  expect((await create()).status).toBe(409);
  expect(await userCanEditAlbum(other, album.id)).toBe("edit");
  expect(await userCanEditAlbum(outsider, album.id)).toBe("none");
  const edit = () => upload(new Request("http://localhost/api/gallery/upload", { method: "POST", body: JSON.stringify({
    mode: "album", albumId: album.id, photos: [{ id: "cover", imageUrl: "https://example.test/cover.jpg" }],
    album: { title, tags: [], collaborators: [], coverPhotoId: "cover", game: "aos", format: "Otros" },
  }) }));
  auth.mockResolvedValue(outsider);
  expect((await edit()).status).toBe(403);
  auth.mockResolvedValue(other);
  expect((await edit()).status).toBe(201);
  expect(await prisma.galleryImage.count({ where: { albumId: album.id } })).toBe(1);
  auth.mockResolvedValue(member);
  expect(await prisma.galleryAlbum.count({ where: linkableAlbums(member, "otro") })).toBe(0);
  await prisma.event.update({ where: { id: eventId }, data: { albumId: null } });
  expect(await userCanEditAlbum(other, album.id)).toBe("none");
  expect(await userCanEditAlbum(member, album.id)).toBe("edit");

  const [a, b] = await Promise.all(["a", "b"].map(playerName => prisma.eventRegistration.create({ data: { playerName, eventId } })));
  const unit = { id: "unit", role: "UNIT", group: "GENERAL", name: "Guardia", points: 100, wounds: 0, renown: 0, warscroll: "", size: "", path: "", lore: "", scars: "", improvements: "", abilities: "" };
  const form = (fields: Record<string, string>) => {
    const f = new FormData();
    for (const [k,v] of Object.entries({ eventId, ...fields })) f.set(k,v);
    return f;
  };
  const read = async () => {
    const r = await prisma.ptgRoster.findUniqueOrThrow({ where: { registrationId: a.id } });
    return { army: ptgRosterSchema.parse(r.data), revision: String(r.revision) };
  };
  expect(await saveRoster(form({ registrationId: a.id, revision: "-1", data: JSON.stringify({ ...emptyPtgRoster(), units: [unit] }) }))).toEqual({ ok: true });
  const match = await prisma.ptgBattle.create({ data: { eventId, playerRegistrationId: a.id, rivalRegistrationId: b.id,
    battlePlan: title, playedAt: new Date(), submittedById: users[0].id, outcome: "DRAW", data: {} } });
  const battleId = match.id;
  const lore = (notes: string, original = "") => saveBattleLore(form({ battleId, notes, original, outcome: "MAJOR_WIN" }));
  await prisma.eventRegistration.create({ data: { eventId, playerName: "Tercero", userId: users[2].id } });
  auth.mockResolvedValue(outsider);
  expect((await lore("No autorizado")).error).toBeTruthy();
  const writer = await prisma.user.create({ data: { email: title + "-writer@example.test" } });
  await prisma.eventRegistration.update({ where: { id: b.id }, data: { userId: writer.id } });
  auth.mockResolvedValue({ user: { id: writer.id, roles: ["SOCIO"] } });
  expect((await lore("Historia".repeat(500))).error).toBe("");
  expect((await lore("Versión desfasada")).error).toContain("recarga");
  auth.mockResolvedValue(member);
  expect((await lore("Segunda versión", "Historia".repeat(500))).error).toBe("");
  expect(await prisma.ptgBattle.findUnique({ where: { id: battleId } })).toMatchObject({
    data: { notes: "Segunda versión" }, outcome: "DRAW", createdAt: match.createdAt, status: "PENDING",
  });
  const submit = (registrationId: string, cost: number, revision = "", bonus = 0) => savePostBattle(form({
    registrationId, battleId, action: "confirm", revision,
    data: JSON.stringify({ manual: 100, cost, expansion: "unit", units: [{ ...unit, condition: "destroyed", injuries: 2, bonus }] }),
  }));
  const approve = () => reviewBattle(form({ battleId, decision: "APPROVED" }));
  const first = await submit(a.id, 30), second = await submit(b.id, 120);
  expect(first).toMatchObject({ applied: false });
  expect((await rosterHistory(eventId, a.id)).posts).toHaveLength(0);
  expect((await approve())?.error).toContain("b · Saldo de gloria negativo");
  expect((await approve())?.error).toContain("Faltan 20 PG");
  expect((await read()).revision).toBe("0");
  if (!("revision" in second && "revision" in first)) throw Error("Falta revisión");
  await submit(b.id, 50, second.revision);
  expect(await approve()).toBeUndefined();
  expect(await approve()).toHaveProperty("error");
  const { army, revision } = await read();
  expect(army.units[0]).toMatchObject({ renown: 1, wounds: 2 });
  expect((await rosterHistory(eventId, a.id)).posts[0].totals).toMatchObject({ earned: 100, spent: 30 });
  army.units[0].wounds = 8;
  expect(await saveRoster(form({ registrationId: a.id, revision, data: JSON.stringify(army) }))).toEqual({ ok: true });
  expect(await submit(a.id, 30, first.revision, 4)).toMatchObject({ applied: true });
  expect((await read()).army.units[0]).toMatchObject({ renown: 5, wounds: 8 });
  const later = await prisma.ptgBattle.create({ data: {
    eventId, playerRegistrationId: a.id, rivalRegistrationId: b.id, battlePlan: "Descanso",
    playedAt: new Date(match.playedAt.getTime() + 86400000), submittedById: users[0].id, outcome: "DRAW", data: {},
  } });
  const consequences = { mode: "assisted", opponentPoints: 900, units: [{ ...unit, condition: "resting", rest: 2 }] };
  await savePostBattle(form({ registrationId: a.id, battleId: later.id, action: "confirm", data: JSON.stringify(consequences) }));
  await savePostBattle(form({ registrationId: b.id, battleId: later.id, action: "draft", data: JSON.stringify(consequences) }));
  expect(await reviewBattle(form({ battleId: later.id, decision: "APPROVED" }))).toBeUndefined();
  expect((await read()).army.units[0]).toMatchObject({ renown: 5, wounds: 6 });
  expect((await rosterHistory(eventId, b.id)).posts[1].totals).toBeNull();
  const version = async (id: string) => reportVersion(await prisma.ptgBattle.findUniqueOrThrow({
    where: { id }, include: { postBattle: true },
  }));
  const fields = { battleId: later.id, version: await version(later.id), action: "edit", playerId: a.id, rivalId: b.id,
    playedAt: later.playedAt.toISOString().slice(0, 10), battlePlan: "Fortaleza forestal", outcome: "MAJOR_WIN",
    playerPoints: "1200", rivalPoints: "1000", notes: "Corrección" };
  auth.mockResolvedValue(outsider);
  expect((await changeBattle(form(fields))).error).toBeTruthy();
  expect((await changeBattle(form({ ...fields, action: "delete" }))).error).toBeTruthy();
  auth.mockResolvedValue(other);
  expect((await changeBattle(form({ ...fields, playerId: b.id, rivalId: a.id }))).error).toContain("reasignar");
  expect((await changeBattle(form(fields))).error).toBe("");
  expect((await changeBattle(form({ ...fields, action: "delete" }))).error).toContain("cambiado");
  expect((await rosterHistory(eventId, a.id)).posts[1].data.opponentPoints).toBe(1000);
  expect((await rosterHistory(eventId, a.id)).posts[1].totals?.earned).toBe(150);
  expect((await rosterHistory(eventId, b.id)).posts[1].totals).toBeNull();
  expect((await read()).army.units[0]).toMatchObject({ wounds: 6, renown: 5 });
  const seq = await prisma.ptgPostBattle.findUniqueOrThrow({ where: { battleId_registrationId: { battleId: later.id, registrationId: a.id } } });
  expect(await savePostBattle(form({ registrationId: a.id, battleId: later.id, revision: seq.updatedAt.toISOString(), action: "confirm",
    data: JSON.stringify({ ...consequences, expansion: "unit", cost: 180 }) }))).toMatchObject({ applied: true });
  expect((await changeBattle(form({ ...fields, outcome: "MAJOR_LOSS", rivalPoints: "800", version: await version(later.id) }))).error).toContain("negativo");
  expect((await rosterHistory(eventId, a.id)).posts[1].totals?.earned).toBe(150);
  expect((await changeBattle(form({ battleId, action: "delete", version: await version(battleId) }))).error).toContain("negativo");
  expect((await changeBattle(form({ ...fields, action: "delete", version: await version(later.id) }))).error).toBe("");
  expect(await prisma.ptgPostBattle.count({ where: { battleId: later.id } })).toBe(0);
  expect((await read()).army.units[0]).toMatchObject({ wounds: 8, renown: 5 });
  auth.mockResolvedValue(admin);
  expect((await changeBattle(form({ battleId, action: "delete", version: await version(battleId) }))).error).toBe("");
  expect((await read()).army.units[0]).toMatchObject({ wounds: 8, renown: 0 });
}, 20000);
