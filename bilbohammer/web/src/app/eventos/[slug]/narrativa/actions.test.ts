import { beforeEach, describe, expect, it, vi } from "vitest";
import { saveGeneral } from "./actions";

const mocks = vi.hoisted(() => ({
  auth: vi.fn(), canManage: vi.fn(), findFirst: vi.fn(), lock: vi.fn(), create: vi.fn(), updateMany: vi.fn(),
}));
vi.mock("@/auth", () => ({ auth: mocks.auth }));
vi.mock("@/lib/roles", () => ({ userCanEditEvent: mocks.canManage }));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("@/lib/prisma", () => {
  const db = {
    event: { findUnique: async () => ({ type: "NARRATIVE" }) },
    eventRegistration: { findFirst: mocks.findFirst },
    narrativeCampaign: { upsert: vi.fn() },
    narrativeGeneral: { create: mocks.create, updateMany: mocks.updateMany },
    $queryRaw: mocks.lock,
  };
  return { prisma: { ...db, $transaction: (run: (tx: typeof db) => unknown) => run(db) } };
});

function form() {
  const data = new FormData();
  data.set("eventId", "campaña");
  data.set("name", "General");
  data.set("registrationId", "ajena");
  return data;
}

describe("Alta de generales", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    mocks.auth.mockResolvedValue({ user: { id: "7" } });
    mocks.canManage.mockResolvedValue(false);
  });

  it("consulta la inscripción de la sesión y no acepta una vinculación enviada por el jugador", async () => {
    mocks.findFirst.mockResolvedValue({ id: "propia" });
    await saveGeneral(form());
    expect(mocks.lock).toHaveBeenCalledBefore(mocks.findFirst);
    expect(mocks.findFirst).toHaveBeenCalledWith(expect.objectContaining({
      where: expect.objectContaining({
        eventId: "campaña", userId: 7, status: { in: ["INSCRITO", "PAGADO"] },
        narrativeGenerals: { none: { eventId: "campaña" } },
      }),
    }));
    expect(mocks.create).toHaveBeenCalledWith({ data: expect.objectContaining({ registrationId: "propia" }) });
  });

  it("no crea una segunda ficha si ya no hay una inscripción elegible", async () => {
    mocks.findFirst.mockResolvedValue(null);
    await saveGeneral(form());
    expect(mocks.create).not.toHaveBeenCalled();
  });

  it("rechaza el alta anónima", async () => {
    mocks.auth.mockResolvedValue(null);
    await expect(saveGeneral(form())).rejects.toThrow("No autorizado");
    expect(mocks.create).not.toHaveBeenCalled();
  });

  it("mantiene la vinculación manual de la organización", async () => {
    mocks.canManage.mockResolvedValue(true);
    mocks.findFirst.mockResolvedValue({ id: "ajena" });
    await saveGeneral(form());
    expect(mocks.create).toHaveBeenCalledWith({ data: expect.objectContaining({ registrationId: "ajena" }) });
  });
});
