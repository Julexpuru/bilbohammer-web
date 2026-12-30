import type { ClubKey, KeyState, Prisma } from "@prisma/client";
import { z } from "zod";
import { isSystemAccount } from "@/constants/system-users";
import { membershipIssue, today } from "./membership";
import { cleanRef, inCustody, openLoss, operations, transitions, type Operation } from "./club-keys";

type Tx = Prisma.TransactionClient;
const id = z.number().int().positive().max(2147483647);
export const keyInput = z.object({
  sourceRow:id.optional(),
  requestId:z.string().uuid(), action:z.enum(Object.keys(operations) as [Operation,...Operation[]]),
  keyId:id.nullable(), version:id.nullable(), userId:id.nullable(), userVersion:z.string().datetime().nullable(),
  reference:z.string().max(64).transform(cleanRef), external:z.string().trim().max(100),
  reason:z.string().trim().max(240), extra:z.boolean(), date:z.string().date().refine(d => d >= "0001-01-01" && d <= today()).nullable(),
  state:z.enum(["available","review","retired","lost","held","due","external"]),
}).strict();

export class KeyConflict extends Error {}
function check(ok:unknown, message:string): asserts ok {
  if (!ok) throw new KeyConflict(message);
}
export async function keyManager(tx:Tx, id:number) {
  if (!Number.isSafeInteger(id) || id < 1 || id > 2147483647) return false;
  const account = await tx.user.findUnique({where:{id},select:{isActive:true, roles:true}});
  return !!account?.isActive && account.roles.some(role => role === "ADMIN" || role === "JUNTA");
}

export async function markDue(tx:Tx, keys:ClubKey[], actorId:number, requestId:string, effective:Date|null) {
  for (const key of keys.filter(k => k.state === "held")) {
    await tx.clubKey.update({where:{id:key.id}, data:{state:"due",version:{increment:1}}});
    await tx.keyMovement.create({data:{requestId:requestId+"-"+key.id,actorId,keyId:key.id,userId:key.holderId,
      reference:key.reference,state:"due",action:"Baja · devolución pendiente",effective}});
  }
}

export async function changeKey(tx:Tx, actorId:number, input:z.infer<typeof keyInput>) {
  // La misma exclusión que BH-032 cubre altas, bajas y operaciones en varias llaves.
  await tx.$executeRaw`SELECT pg_advisory_xact_lock(320032)`;
  await tx.$queryRaw`SELECT id FROM "User" WHERE id = ${actorId} FOR SHARE`;
  if (!await keyManager(tx,actorId)) return false;
  const {requestId,action,keyId,userId,reason} = input;
  const prior = await tx.keyMovement.findUnique({where:{requestId}});
  if (prior) {
    check(prior.actorId === actorId && prior.action === operations[action], "Solicitud ya utilizada.");
    return true;
  }
  const entry = input.sourceRow ? await tx.keyBookEntry.findUnique({where:{sourceRow:input.sourceRow}}) : null;
  if (input.sourceRow || action === "dismiss") {
    check(entry && !entry.resolutionId && entry.userId === userId && !keyId &&
      (action === "initial" || action === "dismiss"),"La anotación ya se revisó o no corresponde a esta ficha.");
    if (action === "dismiss") {
      check(reason,"Explica por qué se archiva la anotación.");
      const movement = await tx.keyMovement.create({data:{requestId,actorId,userId,action:operations.dismiss,
        reference:entry.reference,reason,effective:new Date(today())}});
      await tx.keyBookEntry.update({where:{sourceRow:entry.sourceRow},data:{resolutionId:movement.id}});
      return true;
    }
    check(!/[?¿]/.test(input.reference) && !/^pendiente/i.test(input.reference),"Comprueba la referencia física y retira las notas de duda.");
  }
  const key = keyId ? await tx.clubKey.findUnique({where:{id:keyId}}) : null;
  check((!keyId || key) && (key?.version ?? null) === input.version,"La llave ha cambiado. Recarga el inventario.");
  const effective = input.date ? new Date(input.date) : null;
  check(effective || action === "initial" || action === "register" || action === "correct","Indica la fecha efectiva.");
  const log = {requestId, actorId, action:operations[action], reason:reason || null, effective};
  const correcting = action === "correct";
  const replacing = action === "replace";
  const creating = !key && ["register","initial","external"].includes(action);
  const event = key && transitions[key.state][action];
  const stale = "La situación ha cambiado. Revisa la operación.";
  check(action === "none" ? !key : creating || (key && (correcting || event)), stale);
  if (correcting || action === "external" || action === "retire" || action === "claim") check(reason,"Indica el motivo.");
  if (key && !correcting && effective) {
    const last = await tx.keyMovement.findFirst({where:{keyId:key.id,effective:{not:null}},orderBy:{id:"desc"}});
    check(!last?.effective || last.effective <= effective || key.state === "review" && action === "initial",
      "La fecha es anterior al último movimiento.");
  }
  let state:KeyState = correcting ? input.state : action === "initial" || replacing ? "held" :
    action === "external" ? "external" : event || input.state;
  if (action === "register") check(["available","review","lost","retired"].includes(state),stale);
  const externalReplacement = replacing && !!key?.external;
  if (externalReplacement) state = "external";
  const assign = action === "initial" || action === "deliver" || replacing && !externalReplacement || correcting && inCustody(state);
  const target = assign || action === "none" ? userId : key?.holderId ?? null;
  if (assign || action === "none") check(target,"Selecciona un titular.");
  if (replacing) check(externalReplacement || target && target === key?.holderId,"Comprueba el titular de la llave perdida.");
  const reference = creating || correcting || replacing ? input.reference : key?.reference;
  if (action !== "none") check(reference && /[A-Z0-9]/i.test(reference) && !/[\x00-\x1f]/.test(reference),"Copia la referencia del reverso.");
  if (creating || replacing || correcting) {
    const duplicate = await tx.clubKey.findFirst({where:{reference:{equals:reference,mode:"insensitive"},
      id:correcting ? {not:key!.id} : undefined},select:{id:true}});
    check(!duplicate,"La referencia ya existe. Consulta el inventario.");
  }
  for (const uid of new Set([target,key?.holderId])) {
    if (!uid) continue;
    await tx.$queryRaw`SELECT id FROM "User" WHERE id = ${uid} FOR UPDATE`;
    const user = await tx.user.findUnique({where:{id:uid},select:{updatedAt:true,email:true,roles:true,membershipUntil:true,
      memberRecord:{select:{memberNumber:true}}, memberships:{where:{voided:false},select:{memberNumber:true,ended:true,started:true}},
      clubKeys:{select:{state:true,id:true}}}});
    check(user && !isSystemAccount(user.email),"Titular incorrecto.");
    if (uid === target && (assign || action === "keep" || action === "none")) {
      check(user.updatedAt.toISOString() === input.userVersion,stale);
      const number = user.memberRecord?.memberNumber ?? null;
      const current = user.memberships.find(m => !m.ended);
      const former = !number && user.memberships.some(m => m.ended);
      check(!membershipIssue(user.roles,number,!!user.membershipUntil,current?.memberNumber ?? null) &&
        (number || former && (action === "initial" || correcting && state === "due")), "Revisa la membresía del titular.");
      if (["deliver","replace","keep"].includes(action)) check(!current?.started || current.started <= effective!,"Fecha anterior al alta.");
      const others = user.clubKeys.filter(k => k.id !== keyId);
      const held = others.some(k => inCustody(k.state));
      if (action === "none") check(!held && !others.some(k => openLoss(k.state)), "Hay llaves o pérdidas pendientes.");
      else if (held && (assign || action === "keep")) check(input.extra && reason, "Autoriza la llave adicional e indica el motivo.");
      if (action === "deliver") check(!others.some(k => openLoss(k.state)), "Tramita la reposición desde la llave extraviada.");
      if (former && action === "initial") state = "due";
    }
    await tx.user.update({where:{id:uid},data:{updatedAt:new Date(Math.max(Date.now(),user.updatedAt.getTime()+1))}});
  }
  if (action === "none") {
    await tx.keyMovement.create({data:{...log,userId}});
    return true;
  }
  const external = externalReplacement || openLoss(state) ? key?.external ?? null : state === "external" ? input.external : null;
  if (state === "external" && !externalReplacement) check(external && reason,"Identifica al servicio y el motivo.");
  const holderId = inCustody(state) || openLoss(state) ? target : null;
  const newCustody = assign || action === "external" || correcting || replacing;
  const since = newCustody ? effective : key?.since ?? null;
  const data = {state,reference:reference!,holderId,external,since:holderId || external ? since : null};
  const saved = creating || replacing ? await tx.clubKey.create({data}) :
    await tx.clubKey.update({where:{id:key!.id}, data:{...data,version:{increment:1}}});
  if (replacing && key) {
    await tx.clubKey.update({where:{id:key.id}, data:{state:"replaced",version:{increment:1}}});
    await tx.keyMovement.create({data:{...log,requestId:requestId+"-old",keyId:key.id,userId:target,
      reference:key.reference,state:"replaced",reason:"Reposición · "+saved.reference}});
  }
  if (correcting && key?.holderId && key.holderId !== target) {
    await tx.keyMovement.create({data:{...log,requestId:requestId+"-prior",keyId:key.id,userId:key.holderId,
      reference:key.reference,action:"Rectificar titular anterior"}});
  }
  const movement = await tx.keyMovement.create({data:{...log,keyId:saved.id,userId:target,reference:saved.reference,state:saved.state,
    external:external ?? key?.external,reason:replacing ? ["Sustituye a "+key?.reference,log.reason].filter(Boolean).join(" · ") : log.reason}});
  if (entry) await tx.keyBookEntry.update({where:{sourceRow:entry.sourceRow},data:{resolutionId:movement.id}});
  return true;
}
