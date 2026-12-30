import { beforeEach, expect, it, vi } from "vitest";
import { changeKey, keyInput, markDue } from "@/lib/club-key-service";
import { cleanRef, transitions } from "@/lib/club-keys";
import { today } from "@/lib/membership";
import { GET, POST } from "@/app/api/admin/users/keys/route";
import { serializeUsers } from "@/app/admin/gestion-usuarios/table-config";
import { csv } from "@/app/admin/gestion-usuarios/directory-model";

const db = vi.hoisted(()=>({
  auth:vi.fn(),$queryRaw:vi.fn(),$executeRaw:vi.fn(),user:{findUnique:vi.fn(),update:vi.fn()},
  clubKey:{findUnique:vi.fn(),update:vi.fn(),create:vi.fn()},
  keyMovement:{findUnique:vi.fn(),findFirst:vi.fn(),create:vi.fn()},
}));
vi.mock("@/lib/auth",()=>({auth:db.auth}));
vi.mock("@/lib/prisma",()=>({prisma:db}));
const tx = db as unknown as Parameters<typeof changeKey>[0];
const key = {id:4,reference:"004/01234",holderId:null,state:"available" as const,version:2,external:null,since:null};
const member = {email:"test@example.invalid",updatedAt:new Date(),roles:["SOCIO"],memberRecord:{memberNumber:5},
  memberships:[{memberNumber:5,ended:null}],clubKeys:[]};
const form = {requestId:crypto.randomUUID(),action:"deliver",date:today(),userId:1,keyId:4,version:2,
  userVersion:member.updatedAt.toISOString(),state:"available",reference:"",external:"",reason:"",extra:false};
const run = (change:object={})=>changeKey(tx,1,keyInput.parse({...form,...change}));
beforeEach(()=>{
  vi.resetAllMocks();
  db.user.findUnique.mockResolvedValueOnce({roles:["JUNTA"],isActive:true}).mockResolvedValue(member);
  db.clubKey.findUnique.mockResolvedValue(key);
  db.clubKey.update.mockImplementation(({data})=>({...key,...data}));
});

it("conserva los ceros y la referencia compuesta",()=>{
  expect(cleanRef(" 004 / 01234 ")).toBe(key.reference);
  expect(keyInput.safeParse({...form,date:"9999-12-31"}).success).toBe(false);
  expect(keyInput.safeParse({...form,actorId:7}).success).toBe(false);
});
it("deniega consultas y operaciones a un socio",async()=>{
  db.auth.mockResolvedValue({user:{id:"1",roles:["SOCIO"]}});
  const req = new Request("https://example.invalid/api/admin/users/keys");
  expect((await GET(req)).status).toBe(403);
  expect((await POST(req)).status).toBe(403);
});
it("comprueba la vigencia del permiso dentro de la transacción",async()=>{
  db.user.findUnique.mockReset().mockResolvedValue({roles:["ADMIN"],isActive:false});
  expect(await run()).toBe(false);
  expect(db.clubKey.update).not.toHaveBeenCalled();
});
it("permite registrar la propia entrega y conserva el actor",async()=>{
  await run();
  expect(db.keyMovement.create.mock.calls[0][0].data).toMatchObject({userId:1,actorId:1,state:"held",reference:key.reference});
});
it("frena la entrega si cambió la versión",async()=>{
  await expect(run({version:1})).rejects.toThrow(/cambiado/);
  expect(db.clubKey.update).not.toHaveBeenCalled();
});
it("no repite un movimiento confirmado",async()=>{
  db.keyMovement.findUnique.mockResolvedValue({actorId:1,action:"Entregar"});
  expect(await run()).toBe(true);
  expect(db.keyMovement.create).not.toHaveBeenCalled();
});
it("exige autorización y motivo para la segunda llave",async()=>{
  db.user.findUnique.mockResolvedValue({...member,clubKeys:[{id:7,state:"held"}]});
  await expect(run({extra:true})).rejects.toThrow(/adicional/);
  expect(db.clubKey.update).not.toHaveBeenCalled();
});
it("rechaza un rol sin ficha numerada",async()=>{
  db.user.findUnique.mockResolvedValue({...member,memberRecord:null,memberships:[]});
  await expect(run()).rejects.toThrow(/membresía/);
});
it("al causar baja conserva el titular y las incidencias",async()=>{
  await markDue(tx,[{...key,state:"held",holderId:2},{...key,id:7,state:"lost",holderId:2}],1,"baja",new Date());
  expect(db.clubKey.update).toHaveBeenCalledTimes(1);
  expect(db.keyMovement.create.mock.calls[0][0].data).toMatchObject({userId:2,state:"due"});
  expect(transitions.due.keep).toBe("held");
  expect(transitions.lost.recover).toBe("review");
});
it("el CSV no incluye referencias privadas",()=>{
  const {rows}=serializeUsers([{...member,id:1,clubKeys:[{...key,state:"held"}]}]);
  expect(rows[0].keys).toHaveLength(1);
  expect(csv(rows)).not.toContain(key.reference);
});
