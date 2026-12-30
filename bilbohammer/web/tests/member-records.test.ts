import { beforeEach, expect, it, vi } from "vitest";
import { serializeUsers } from "@/app/admin/gestion-usuarios/table-config";
import { POST as issue } from "@/app/api/admin/users/activation/route";
import { POST as redeem } from "@/app/api/auth/activate/route";

const fake = vi.hoisted(() => ({
  auth: vi.fn(), $queryRaw: vi.fn(),
  user: { findFirst: vi.fn(), updateMany: vi.fn() },
  passwordActivation: { findUnique: vi.fn(), upsert: vi.fn(), deleteMany: vi.fn() },
}));
vi.mock("@/lib/prisma", () => ({
  prisma: { ...fake, $transaction: (fn: (tx: typeof fake) => Promise<boolean>) => fn(fake) },
}));
vi.mock("@/lib/auth", () => ({ auth: fake.auth }));
vi.mock("bcryptjs", () => ({ default: { hash: async () => "digest" } }));
const req = (body: object) => new Request("https://example.org", { method: "POST", body: JSON.stringify(body) });
const user = { id: 8, email: "example@example.org" };
const password = "testing-only-password";
beforeEach(() => {
  vi.resetAllMocks();
  fake.auth.mockResolvedValue({ user: { roles: ["JUNTA"] } });
  fake.user.findFirst.mockResolvedValue(user);
});

it("separa la ficha del perfil y excluye credenciales", () => {
  const { rows } = serializeUsers([{ ...user, passwordHash: "secret", memberRecord: {
    memberNumber: 5, firstName: "Prueba", lastName: "Ejemplo", contactEmail: null,
  } }]);
  expect(rows[0]).toMatchObject({ memberNumber: "5", contactEmail: user.email });
  expect(rows[0]).not.toHaveProperty("passwordHash");
  expect(rows[0]).not.toHaveProperty("memberRecord");
});

it("impide generar enlaces a un socio sin permisos", async () => {
  fake.auth.mockResolvedValue({ user: { roles: ["SOCIO"] } });
  expect((await issue(req({ userId: 8 }))).status).toBe(403);
  expect(fake.passwordActivation.upsert).not.toHaveBeenCalled();
});

it("vincula el enlace a una cuenta sin contraseña y admite un solo canje", async () => {
  const { token } = await (await issue(req({ userId: 8 }))).json();
  const link = fake.passwordActivation.upsert.mock.calls[0][0].create;
  expect(link.digest).not.toEqual(token);
  fake.passwordActivation.findUnique.mockResolvedValue(link);
  fake.passwordActivation.deleteMany.mockResolvedValueOnce({ count: 1 }).mockResolvedValue({ count: 0 });
  fake.user.updateMany.mockResolvedValue({ count: 1 });
  expect((await redeem(req({ token, password }))).status).toBe(200);
  expect(fake.passwordActivation.findUnique).toHaveBeenCalledWith({ where: { digest: link.digest } });
  expect(fake.user.updateMany.mock.calls[0][0].where).toMatchObject({ ...user, passwordHash: null, isActive: true });
  expect((await redeem(req({ token, password }))).status).toBe(400);
  expect(fake.user.updateMany).toHaveBeenCalledTimes(1);
});

it("rechaza enlaces caducados sin cambiar contraseñas", async () => {
  fake.passwordActivation.findUnique.mockResolvedValue({ expiresAt: new Date(0) });
  expect((await redeem(req({ token: "a".repeat(64), password }))).status).toBe(400);
  expect(fake.user.updateMany).not.toHaveBeenCalled();
});
