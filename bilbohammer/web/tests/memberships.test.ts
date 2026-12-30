import { beforeEach, expect, it, vi } from "vitest";
import { firstFree, membershipIssue, today } from "@/lib/membership";
import { input } from "@/lib/membership-service";
import { POST } from "@/app/api/admin/users/membership/route";
import { serializeUsers } from "@/app/admin/gestion-usuarios/table-config";
import { csv, quick } from "@/app/admin/gestion-usuarios/directory-model";

const db = vi.hoisted(() => ({
  auth: vi.fn(), $executeRaw: vi.fn(), $queryRaw: vi.fn(),
  user: { findUnique: vi.fn(), update: vi.fn() },
  memberRecord: { findMany: vi.fn(), update: vi.fn(), upsert: vi.fn() },
  membershipPeriod: { create: vi.fn(), update: vi.fn(), findMany: vi.fn() },
  membershipMovement: { findUnique: vi.fn(), create: vi.fn() },
  passwordActivation: { deleteMany: vi.fn() },
}));
vi.mock("@/lib/auth", () => ({ auth: db.auth }));
vi.mock("@/lib/prisma", () => ({ prisma: { $transaction: (fn: (tx: typeof db) => unknown) => fn(db) } }));

const actor = { id: 8, roles: ["JUNTA"], isActive: true };
const period = { id: 7, memberNumber: 3, started: null, ended: null };
const user = { id: 5, email: "example@example.org", roles: ["SOCIO","JUNTA","ADMIN","REDACTOR"],
  updatedAt: new Date(), memberships: [period], memberRecord: { memberNumber: 3 }, clubKeys: [] };
const leave = { action: "leave", date: today(), keepEditor: true, reason: null, note: "", userId: 5, version: user.updatedAt.toISOString() };
const body = { requestId: crypto.randomUUID(), expected: 3, operation: leave };
const send = (payload: object) => POST(new Request("https://example.org", { method:"POST", body:JSON.stringify(payload) }));

beforeEach(() => {
  vi.resetAllMocks();
  db.auth.mockResolvedValue({ user: actor });
  db.user.findUnique.mockResolvedValueOnce(actor).mockResolvedValue(user);
  db.membershipPeriod.update.mockResolvedValue(period);
});

it("elige siempre el menor número positivo libre", () => {
  expect(firstFree([])).toBe(1);
  expect(firstFree([4,1,3])).toBe(2);
  expect(firstFree([1,2,3])).toBe(4);
});
it("solo avisa de incoherencias entre censo, rol, baja y periodo", () => {
  expect(membershipIssue(["SOCIO"], 1, false, 1)).toBe("");
  expect(membershipIssue(["AMIGO","ADMIN"], null, true, null)).toBe("");
  expect(membershipIssue(["AMIGO","JUNTA"], null, true, null)).toBeTruthy();
  expect(membershipIssue(["SOCIO"], 1, true, 1)).toBeTruthy();
  expect(membershipIssue(["SOCIO"], 1, false, 2)).toBeTruthy();
});
it("no exporta fechas, observaciones ni números históricos", () => {
  const [p] = serializeUsers([{ ...user, roles:["AMIGO"], memberRecord: null, membershipUntil: "private-date",
    memberships:[{ ...period, ended:new Date(), note:"private-note", memberNumber:876543 }] }]).rows;
  expect(quick["Antiguos socios"](p)).toBe(true);
  expect(JSON.stringify(p)).not.toContain("private-note");
  expect(csv([p])).not.toMatch(/private-date|private-note|876543/);
});
it.each([null, {user:{id:5,roles:["SOCIO"]}}])("deniega el acceso sin privilegios", async session => {
  db.auth.mockResolvedValue(session);
  expect((await send(body)).status).toBe(403);
  expect(db.$executeRaw).not.toHaveBeenCalled();
});
it("rechaza fechas imposibles, información excesiva y permisos inyectados", () => {
  for (const patch of [{date:"2026-02-29"},{date:"2999-01-01"},{note:"a".repeat(301)},{roles:["ADMIN"]}]) {
    expect(input.safeParse({ ...body, operation:{ ...leave,...patch } }).success).toBe(false);
  }
});
it("preserva ADMIN y el permiso funcional elegido, retira JUNTA e invalida enlaces", async () => {
  expect((await send(body)).status).toBe(200);
  const changes = db.user.update.mock.calls[0][0].data;
  expect(changes.roles).toEqual(["ADMIN","REDACTOR","AMIGO"]);
  expect(changes).not.toHaveProperty("isActive");
  expect(db.memberRecord.update.mock.calls[0][0].data.memberNumber).toBeNull();
  expect(db.passwordActivation.deleteMany).toHaveBeenCalledWith({where:{userId:5}});
  expect(db.membershipMovement.create.mock.calls[0][0].data).toMatchObject({actorId:8,action:"leave",periodId:7});
});
it("impide editar la propia membresía y protege la versión revisada", async () => {
  expect((await send({...body,operation:{...leave,userId:8}})).status).toBe(409);
  expect(db.user.update).not.toHaveBeenCalled();
});
it("rechaza una versión obsoleta", async () => {
  expect((await send({...body,operation:{...leave,version:new Date(0).toISOString()}})).status).toBe(409);
  expect(db.user.update).not.toHaveBeenCalled();
});
const admission = { userId: 5, version: user.updatedAt.toISOString(), firstName:"Ane", lastName:"Ejemplo",
  date:today(), contactEmail:null, action:"admit" };
it("incorpora al amigo sin alterar la identidad ni el acceso", async () => {
  db.user.findUnique.mockResolvedValue({ ...user, roles:["AMIGO"], memberRecord:null, memberships:[] });
  db.memberRecord.findMany.mockResolvedValue([{memberNumber:2}]);
  db.membershipPeriod.findMany.mockResolvedValue([]);
  db.membershipPeriod.create.mockResolvedValue({id:9,memberNumber:1});
  expect((await send({...body,expected:1,operation:admission})).status).toBe(200);
  expect(db.memberRecord.upsert.mock.calls[0][0].create).toMatchObject({userId:5,memberNumber:1});
  const data = db.user.update.mock.calls[0][0].data;
  expect(data.roles).toEqual(["SOCIO"]);
  for (const key of ["name","email","nick","passwordHash","isActive","accounts"]) expect(data).not.toHaveProperty(key);
});

it("solicita una nueva confirmación si se ocupó el número propuesto", async () => {
  db.user.findUnique.mockResolvedValue({ ...user, roles:["AMIGO"], memberRecord:null, memberships:[] });
  db.memberRecord.findMany.mockResolvedValue([{memberNumber:1}]);
  expect((await send({...body,expected:1,operation:admission})).status).toBe(409);
  expect(db.memberRecord.upsert).not.toHaveBeenCalled();
});

it("protege la cuenta del sistema y la numeración histórica", async () => {
  db.user.findUnique.mockResolvedValue({ ...user, email:"admin@bilbohammer.es" });
  expect((await send(body)).status).toBe(409);
  expect(db.membershipPeriod.update).not.toHaveBeenCalled();
});

it("rechaza solapamientos por número aunque el número esté libre hoy", async () => {
  db.user.findUnique.mockResolvedValue({ ...user, roles:["AMIGO"], memberRecord:null, memberships:[] });
  db.memberRecord.findMany.mockResolvedValue([]);
  db.membershipPeriod.findMany.mockResolvedValue([{ userId:42, started:null, ended:new Date("2025-01-01") }]);
  expect((await send({...body,expected:1,operation:{...admission,date:"2024-01-01"}})).status).toBe(409);
});

it("reconoce solicitudes repetidas sin volver a modificar datos", async () => {
  db.membershipMovement.findUnique.mockResolvedValue({actorId:8,period:{userId:5}});
  expect(await (await send(body)).json()).toEqual({id:5});
  expect(db.user.update).not.toHaveBeenCalled();
});
