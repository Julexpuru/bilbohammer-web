import { beforeEach, describe, expect, it, vi } from "vitest";
import { ptgAccess, ptgRosterView, ptgViewAccess } from "./access";

const mocks = vi.hoisted(() => ({
  event: vi.fn(), registration: vi.fn(), userId: vi.fn(), canManage: vi.fn(),
}));
vi.mock("server-only", () => ({}));
vi.mock("@/auth", () => ({ auth: async () => null }));
vi.mock("@/lib/event-registrations", () => ({ resolveSessionUserId: mocks.userId }));
vi.mock("@/lib/roles", () => ({ userCanEditEvent: mocks.canManage }));
vi.mock("@/lib/prisma", () => ({ prisma: {
  event: { findUnique: mocks.event }, eventRegistration: { findFirst: mocks.registration },
} }));

const event = { type: "NARRATIVE", format: "PATH_TO_GLORY_BLIGHTED_WILDS", status: "PUBLISHED" };
const registration = { status: "REGISTERED", userId: 1, user: { nick: "Nick" }, ptgRoster: { eventId: "e" } };

describe("visibilidad y edición del roster", () => {
  beforeEach(() => {
    mocks.event.mockResolvedValue(event);
    mocks.registration.mockResolvedValue(registration);
    mocks.userId.mockReturnValue(null);
    mocks.canManage.mockResolvedValue(false);
  });
  it.each([null, 2])("permite leer el roster guardado sin dar permiso de escritura a %s", async userId => {
    mocks.userId.mockReturnValue(userId);
    expect(await ptgRosterView("e", "r")).toMatchObject({ canEdit: false, name: "Nick" });
    expect(mocks.registration).toHaveBeenCalledWith(expect.objectContaining({ where: { id: "r", eventId: "e" } }));
    await expect(ptgAccess("e", "r")).rejects.toThrow();
  });
  it("no confunde una sesión anónima con una inscripción sin cuenta", async () => {
    mocks.registration.mockResolvedValue({ ...registration, userId: null });
    expect((await ptgRosterView("e", "r")).canEdit).toBe(false);
    expect((await ptgViewAccess("e")).own).toBeNull();
  });
  it.each(["DRAFT", "CANCELLED"])("no amplía la visibilidad de un evento %s", async status => {
    mocks.event.mockResolvedValue({ ...event, status });
    await expect(ptgViewAccess("e")).rejects.toThrow();
    await expect(ptgRosterView("e", "r")).rejects.toThrow();
  });
  it("excluye rosters inexistentes, ajenos al evento o de inscripciones canceladas", async () => {
    for (const row of [null, { ...registration, ptgRoster: null }, { ...registration, ptgRoster: { eventId: "otro" } },
      { ...registration, status: "CANCELLED" }]) {
      mocks.registration.mockResolvedValueOnce(row);
      await expect(ptgRosterView("e", "r")).rejects.toThrow();
    }
  });
  it.each([[1, false], [2, true]])("permite a participante u organización crear y editar", async (id, manager) => {
    mocks.userId.mockReturnValue(id);
    mocks.canManage.mockResolvedValue(manager);
    mocks.registration.mockResolvedValue({ ...registration, ptgRoster: null });
    expect((await ptgRosterView("e", "r")).canEdit).toBe(true);
    await expect(ptgAccess("e", "r")).resolves.toMatchObject({ userId: id });
  });
});
