import { beforeEach, expect, it, vi } from "vitest";
import { serializeUsers } from "@/app/admin/gestion-usuarios/table-config";
import { canActivate, csv, initial, metrics, results, update } from "@/app/admin/gestion-usuarios/directory-model";
import { POST } from "@/app/api/admin/users/bulk-update/route";
import { GET } from "@/app/api/admin/users/history/route";
import { DELETE } from "@/app/api/admin/users/[userId]/route";
import { POST as password } from "@/app/api/admin/users/[userId]/password/route";
import { POST as message } from "@/app/api/admin/users/[userId]/message/route";
import { POST as activate } from "@/app/api/admin/users/activation/route";

const db = vi.hoisted(() => ({
  send: vi.fn(), auth: vi.fn(), user: { findUnique: vi.fn(), findFirst: vi.fn(), update: vi.fn() },
  userChangeLog: { findMany: vi.fn() }, passwordActivation: { deleteMany: vi.fn() },
}));
vi.mock("@/lib/prisma", () => ({ prisma: { ...db, $transaction: (fn: (tx: typeof db) => Promise<void>) => fn(db) } }));
vi.mock("@/lib/mailer", () => ({ sendMail: db.send, isMailConfigured: () => true }));
vi.mock("@/lib/auth", () => ({ auth: db.auth }));

const record = { memberNumber: 42, firstName: "Ane", lastName: "Pérez", contactEmail: "club@example.org" };
const person = { id: 8, email: "login@example.org", roles: ["SOCIO"], isActive: true, nick: "Elfo", name: "Prueba",
  memberRecord: record, updatedAt: new Date("2026-12-01T10:00:00Z") };
const system = { ...person, id: 1, email: "admin@bilbohammer.es", memberRecord: null };
const { rows } = serializeUsers([
  person, system,
  { id: 42, roles: ["AMIGO"], email: "friend@example.org", passwordHash: "secret" },
  { ...person, id: 9, nick: "Otro", name: "Otra", email: "google@example.org", accounts: [{ provider:"google", access_token: "secret" }],
    memberRecord: { ...record, memberNumber: 14, firstName: "Otra", contactEmail: null } },
]);
const search = (q: string) => results(rows,{ ...initial,q }).map(p => p.id);
const req = (changes: object) => new Request("https://example.org", {
  method: "POST", body: JSON.stringify({ updates: [update(rows[0],changes as Record<string,string>)] }),
});
beforeEach(() => {
  vi.resetAllMocks();
  db.auth.mockResolvedValue({ user: { id: "99", roles: ["JUNTA"] } });
  db.user.findUnique.mockResolvedValue(person);
});

it("cuenta fichas numeradas independientemente del rol, sistema o acceso", () => {
  expect(rows.filter(metrics.Socios)).toHaveLength(2);
  expect(metrics.Socios({ ...rows[0], system:true })).toBe(false);
  expect(metrics.Socios({ ...rows[0], isActive:false, roles:"" })).toBe(true);
  expect(rows[2].hasRecord).toBe(false);
  expect(rows[3]).toMatchObject({ google:true, local:false, shared:true, contactEmail:"google@example.org" });
  expect(canActivate(rows[0])).toBe(true);
  expect(canActivate(rows[1])).toBe(false);
  expect(canActivate(rows[2])).toBe(false);
  expect(JSON.stringify(rows)).not.toContain("secret");
});

it("solo permite conceder Junta cuando coinciden rol, número y periodo vigente", async () => {
  for (const memberships of [[],[{memberNumber:5}]]) {
    db.user.findUnique.mockResolvedValueOnce({ ...person, memberships });
    expect((await POST(req({junta:true}))).status).toBe(409);
  }
  expect(db.user.update).not.toHaveBeenCalled();
  db.user.findUnique.mockResolvedValueOnce({ ...person, memberships:[{memberNumber:42}] });
  expect((await POST(req({junta:true}))).status).toBe(200);
});

it("busca por identificadores, nombre compuesto, nick y ambos correos", () => {
  expect(search("#042")).toEqual(["8"]);
  expect(search("id:42")).toEqual(["42"]);
  for (const q of ["ane perez","club@example.org","login@example.org"]) expect(search(q)).toContain("8");
  expect(search("elfo")).toContain("8");
  expect(search("inexistente")).toEqual([]);
  expect(results(rows,{ ...initial, filters: { Rol:"SOCIO", Acceso:"Google" } }).map(p => p.id)).toEqual(["9"]);
});

it("excluye el censo del CSV y neutraliza fórmulas", () => {
  const file = csv([{ ...rows[0], name:"=texto" }]);
  expect(file).not.toMatch(/Ane|Pérez|club@|42|memberNumber/);
  expect(file).toContain("'=texto");
  expect(file).toContain("login@example.org");
});

it.each([null, { user: { roles:["SOCIO"] } }, { user: { roles:["REDACTOR"] } }])("deniega lectura y escritura sin permisos %j", async session => {
  db.auth.mockResolvedValue(session);
  const target = { params: { userId:"8" } };
  for (const response of await Promise.all([POST(req({ name:"Test" })), GET(req({})), DELETE(req({}),target), password(req({}),target), message(req({}),target), activate(req({}))])) {
    expect([401,403]).toContain(response.status);
  }
  expect(db.user.findUnique).not.toHaveBeenCalled();
  expect(db.userChangeLog.findMany).not.toHaveBeenCalled();
});

it("actualiza solo la ficha censal y omite valores privados en el registro", async () => {
  expect((await POST(req({ firstName:"Nueva", contactEmail:null }))).status).toBe(200);
  const { data } = db.user.update.mock.calls[0][0];
  expect(data.memberRecord.update).toMatchObject({ firstName:"Nueva", contactEmail:null });
  expect(data.name).toBeUndefined();
  expect(JSON.stringify(data.receivedChangeLogs)).not.toContain("Nueva");
});

it("bloquea números, roles censales, cuentas protegidas, versiones antiguas y duplicados", async () => {
  for (const changes of [{ memberNumber:2 },{ roles:"SOCIO" },{ contactEmail:"incorrecto" }]) expect((await POST(req(changes))).status).toBe(400);
  db.user.findUnique.mockResolvedValueOnce(system).mockResolvedValueOnce({ ...person, updatedAt:new Date(0) });
  for (let i=0;i<2;i++) expect((await POST(req({ name:"Cambio" }))).status).toBe(409);
  db.user.findFirst.mockResolvedValue({ id:3 });
  expect((await POST(req({ email:"repetido@example.org" }))).status).toBe(409);
  expect(db.user.update).not.toHaveBeenCalled();
});

it("filtra historial en servidor y oculta los valores privados antiguos", async () => {
  db.userChangeLog.findMany.mockResolvedValue([{ createdAt: new Date(), changes: [{ field:"email", after:"privado" },{ field:"passwordHash", before:"privado" }] }]);
  const response = await GET(new Request("https://example.org?userId=8&before=27"));
  expect(db.userChangeLog.findMany.mock.calls[0][0].where).toEqual({ userId:8, id:{ lt:27 } });
  expect(await response.text()).not.toContain("privado");
});

it("envía solo a la dirección elegida y rechaza direcciones ajenas o desactualizadas", async () => {
  const send = (purpose: string, expected: string) => message(new Request("https://example.org", {
    method: "POST", headers: { "Content-Type":"application/json" },
    body: JSON.stringify({ purpose, expected, subject:"Prueba", text:"Hola <club>" }),
  }), { params: { userId:"8" } });
  expect((await send("contact", "club@example.org")).status).toBe(200);
  expect((await send("access", person.email)).status).toBe(200);
  expect((await send("contact", "other@example.org")).status).toBe(409);
  expect((await send("access", "club@example.org")).status).toBe(409);
  expect(db.send.mock.calls.map(([m]) => m.to)).toEqual(["club@example.org",person.email]);
  expect(db.send.mock.calls[0][0].html).toContain("&lt;club&gt;");
});

it("conserva los roles censales y anula la activación cuando cambia el correo", async () => {
  const result = await POST(req({ email:"Otra@example.org", redactor:true }));
  expect(result.status).toBe(200);
  expect(db.user.update.mock.calls[0][0].data).toMatchObject({ email:"otra@example.org", roles:["SOCIO","REDACTOR"] });
  expect(db.passwordActivation.deleteMany).toHaveBeenCalledWith({ where: { userId:8 } });
});

it.each([
  [{ admin:false }, ["SOCIO","JUNTA"]],
  [{ junta:false }, ["SOCIO","ADMIN"]],
  [{ junta:false, admin:false }, ["SOCIO"]],
])("permite revocar permisos propios y conserva los demás roles %j", async (changes, expected) => {
  const roles = ["SOCIO","JUNTA","ADMIN"];
  db.auth.mockResolvedValue({ user: { id:"8", roles } });
  db.user.findUnique.mockResolvedValue({ ...person, roles });
  expect((await POST(req(changes))).status).toBe(200);
  expect(db.user.update.mock.calls[0][0].data.roles).toEqual(expected);
});

it("impide concederse permisos de gestión y desactivar la propia cuenta", async () => {
  db.auth.mockResolvedValue({ user: { id:"8", roles:["JUNTA"] } });
  db.user.findUnique.mockResolvedValue({ ...person, roles:["JUNTA"] });
  expect((await POST(req({ admin:true, junta:false }))).status).toBe(409);
  expect((await POST(req({ isActive:false }))).status).toBe(409);
  expect(db.user.update).not.toHaveBeenCalled();
});
