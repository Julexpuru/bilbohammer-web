import { beforeEach, describe, expect, it, vi } from "vitest";
import { emptyPtgRoster } from "@/lib/events/ptg-roster";

const mocks = vi.hoisted(() => ({ access: vi.fn(), create: vi.fn(), updateMany: vi.fn(), revalidate: vi.fn(), transaction: vi.fn(), history: vi.fn() }));
vi.mock("./access", () => ({ ptgAccess: mocks.access }));
vi.mock("./history", async (original) => ({ ...await original<typeof import("./history")>(), rosterHistory: mocks.history }));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/prisma", () => ({ prisma: { $transaction: mocks.transaction, ptgRoster: { create: mocks.create, updateMany: mocks.updateMany } } }));
vi.mock("@/lib/notifications", () => ({ createUserNotification: vi.fn() }));
vi.mock("next/cache", () => ({ revalidatePath: mocks.revalidate }));

import { savePostBattle, saveRoster } from "./actions";

function submission(data: unknown, revision = "-1") {
  const form = new FormData();
  form.set("eventId", "evento"); form.set("registrationId", "inscripcion"); form.set("revision", revision);
  form.set("slug", "evento-123"); form.set("data", JSON.stringify(data));
  return form;
}

describe("consecuencias privadas", () => {
  const findFirst = vi.fn(), findUnique = vi.fn(), upsert = vi.fn();
  const form = (data: unknown, action = "confirm") => {
    const f = submission(data, "");
    f.set("action", action);
    f.set("battleId", "b");
    return f;
  };
  beforeEach(() => {
    vi.resetAllMocks();
    mocks.access.mockResolvedValue({ event: { title: "Test" }, userId: 7 });
    mocks.transaction.mockImplementation(fn => fn({ $queryRaw: vi.fn(), ptgBattle: { findFirst }, ptgGloryEntry: { findMany: async () => [] },
      ptgPostBattle: { findUnique, upsert, findMany: async () => (await mocks.history()).posts } }));
    findFirst.mockResolvedValue({ id: "b", playedAt: new Date(), createdAt: new Date(), status: "APPROVED", playerRegistrationId: "rival", outcome: "MAJOR_LOSS", data: { playerPoints: 1000 } });
    upsert.mockResolvedValue({ updatedAt: new Date() });
    mocks.history.mockResolvedValue({ entries: [], posts: [] });
  });
  it("rechaza accesos ajenos y partidas externas a la inscripción", async () => {
    mocks.access.mockRejectedValueOnce(new Error());
    expect(await savePostBattle(form({}))).toHaveProperty("error");
    expect(mocks.transaction).not.toHaveBeenCalled();
    findFirst.mockResolvedValueOnce(null);
    expect(await savePostBattle(form({}))).toHaveProperty("error");
    expect(findFirst.mock.calls[0][0].where).toMatchObject({ eventId: "evento", OR: [{ playerRegistrationId: "inscripcion" }, { rivalRegistrationId: "inscripcion" }] });
    expect(upsert).not.toHaveBeenCalled();
  });
  it("permite dejar lista o en borrador una pendiente y bloquea las rechazadas", async () => {
    findFirst.mockResolvedValue({ status: "PENDING", outcome: "DRAW" });
    expect(await savePostBattle(form({}))).toMatchObject({ applied: false });
    expect(upsert.mock.calls[0][0].update.data.confirmed).toBe(true);
    expect(await savePostBattle(form({}, "draft"))).toHaveProperty("revision");
    findFirst.mockResolvedValue({ status: "REJECTED" });
    expect(await savePostBattle(form({}, "draft"))).toHaveProperty("error");
    expect(upsert).toHaveBeenCalledTimes(2);
  });
  it("recalcula con el rival real y evita contabilizar dos veces una corrección", async () => {
    mocks.history.mockResolvedValue({ entries: [], posts: [{ battle: { id: "b", playedAt: new Date(), createdAt: new Date() }, data: { confirmed: true, totals: { earned: 100, refund: 0, spent: 0 } } }] });
    const data = { mode: "assisted", opponentPoints: 3000, totals: { earned: 800 }, expansion: "unit", cost: 170 };
    expect(await savePostBattle(form(data))).toHaveProperty("error");
    expect(await savePostBattle(form({ ...data, cost: 100 }))).toHaveProperty("revision");
    expect(upsert.mock.calls[0][0].update.data).toMatchObject({ totals: { earned: 150, spent: 100 }, confirmed: true, actorId: 7 });
    findUnique.mockResolvedValueOnce({ updatedAt: new Date() });
    expect(await savePostBattle(form(data))).toHaveProperty("error");
    expect(upsert).toHaveBeenCalledOnce();
  });
});

describe("guardado del roster", () => {
  beforeEach(() => { vi.clearAllMocks(); mocks.access.mockResolvedValue({}); mocks.create.mockResolvedValue({}); mocks.updateMany.mockResolvedValue({ count: 1 }); });
  it("crea un roster con trasfondo largo y confirma su guardado", async () => {
    const result = await saveRoster(submission({ ...emptyPtgRoster(), lore: "a".repeat(6000) }));
    expect(result).toEqual({ ok: true });
    expect(mocks.create).toHaveBeenCalledOnce();
  });
  it("devuelve una validación legible sin guardar el roster", async () => {
    const result = await saveRoster(submission({ ...emptyPtgRoster(), ghyranPlacePoints: 1.5 }));
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error).toContain("número entero");
    expect(mocks.create).not.toHaveBeenCalled();
  });
  it("limita el tamaño UTF-8 antes de guardar aunque cada campo sea válido", async () => {
    const text = "á".repeat(30000);
    const result = await saveRoster(submission({ ...emptyPtgRoster(), lore: text, anvil: text, spells: text, prayers: text, manifestations: text, factionTerrain: text, ghyranPlace: text, ghyranRegiment: text, units: [] }));
    expect(result.ok).toBe(true);
    const tooLarge = await saveRoster(submission({ ...emptyPtgRoster(), lore: text, anvil: text, spells: text, prayers: text, manifestations: text, factionTerrain: text, ghyranPlace: text, ghyranRegiment: text, units: [{ id: "1", name: "", warscroll: "", size: "", group: "GENERAL", role: "GENERAL", points: 0, path: "", renown: 0, wounds: 0, scars: text, abilities: "", improvements: "", lore: "" }] }));
    expect(tooLarge.ok).toBe(false);
    if (!tooLarge.ok) expect(tooLarge.error).toContain("tamaño permitido");
  });
  it("comunica un conflicto sin sobrescribir los datos existentes", async () => {
    mocks.updateMany.mockResolvedValue({ count: 0 });
    const result = await saveRoster(submission(emptyPtgRoster(), "2"));
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error).toContain("otra sesión");
  });
  it("no informa de fallo si se ha guardado y falla la actualización de caché", async () => {
    mocks.revalidate.mockImplementation(() => { throw new Error("cache"); });
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    try { expect(await saveRoster(submission(emptyPtgRoster()))).toEqual({ ok: true }); }
    finally { log.mockRestore(); }
  });
  it("identifica un fallo inesperado sin exponer los datos introducidos", async () => {
    mocks.create.mockRejectedValue(new Error("dato privado de ejemplo"));
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    try {
      const result = await saveRoster(submission(emptyPtgRoster()));
      expect(result.ok).toBe(false);
      if (!result.ok) { expect(result.error).toContain("código"); expect(result.error).not.toContain("dato privado"); }
      expect(JSON.stringify(log.mock.calls)).not.toContain("dato privado");
    } finally { log.mockRestore(); }
  });
});
