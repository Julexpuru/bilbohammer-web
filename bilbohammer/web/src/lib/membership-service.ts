import type { Prisma, Rol } from "@prisma/client";
import { z } from "zod";
import { isSystemAccount } from "@/constants/system-users";
import { markDue } from "./club-key-service";
import { corrections, firstFree, membershipIssue, reasons, today } from "./membership";

type Tx = Prisma.TransactionClient;
const id = z.number().int().positive().max(2147483647);
const day = z.string().date().refine(value => value >= "0001-01-01" && value <= today());
const email = z.string().trim().email().max(254).toLowerCase();
const target = { userId: id, version: z.string().datetime() };
const change = { ...target, periodId: id, detail: z.enum(corrections) };
const join = {
  firstName: z.string().trim().min(1).max(120), lastName: z.string().trim().min(1).max(180),
  contactEmail: email.nullable(), date: day,
};
export const input = z.object({
  requestId: z.string().uuid(),
  expected: id.nullable(),
  operation: z.discriminatedUnion("action", [
    z.object({ action: z.literal("join"), ...join, email, userId: z.null(), version: z.null() }).strict(),
    z.object({ action: z.enum(["admit","return"]), ...join, ...target }).strict(),
    z.object({ action: z.literal("leave"), ...target, date: day, keepEditor: z.boolean(),
      reason: z.enum(reasons).nullable(), note: z.string().trim().max(300) }).strict(),
    z.object({ action: z.enum(["start","end"]), ...change, date: day }).strict(),
    z.object({ action: z.literal("number"), ...change, number: id }).strict(),
    z.object({ action: z.literal("undo"), ...change }).strict(),
  ]),
}).strict();

export class Conflict extends Error {}
function check(ok: unknown, message: string): asserts ok {
  if (!ok) throw new Conflict(message);
}

export async function nextNumber(tx: Tx) {
  const rows = await tx.memberRecord.findMany({ where: { memberNumber: { not: null } }, select: { memberNumber: true } });
  return firstFree(rows.map(r => r.memberNumber!));
}

// Los periodos terminan el día de la baja. Se permite reutilizar el número ese día.
async function validateRange(tx: Tx, userId: number, number: number, start: Date | null, end: Date | null, except?: number) {
  check(!start || !end || start <= end, "La baja no puede ser anterior al alta.");
  const others = await tx.membershipPeriod.findMany({
    where: { voided: false, id: except ? { not: except } : undefined, OR: [{ userId }, { memberNumber: number }] },
  });
  for (const other of others) {
    const before = end && other.started && end <= other.started;
    const after = start && other.ended && start >= other.ended;
    check(other.userId === userId ? (except && other.id > except ? before : after) : before || after,
      "Las fechas se solapan con otra membresía de la persona o del número. Revisa los periodos.");
  }
}

export async function move(tx: Tx, actorId: number, data: z.infer<typeof input>) {
  const op = data.operation;
  // Serializa la elección y liberación de números hasta el fin de esta transacción.
  await tx.$executeRaw`SELECT pg_advisory_xact_lock(320032)`;
  await tx.$queryRaw`SELECT id FROM "User" WHERE id = ${actorId} FOR SHARE`;
  const actor = await tx.user.findUnique({ where: { id: actorId }, select: { roles: true, isActive: true } });
  const admin = actor?.roles.includes("ADMIN");
  check(actor?.isActive && (admin || actor.roles.includes("JUNTA")), "Ya no tienes permisos de gestión.");
  const previous = await tx.membershipMovement.findUnique({ where: { requestId: data.requestId }, include: { period: true } });
  if (previous) {
    check(previous.actorId === actorId, "Operación ya procesada.");
    return { id: previous.period.userId };
  }
  check(op.userId !== actorId, "Otra persona debe gestionar tu membresía.");
  let userId = op.userId;
  if (op.action === "join") {
    check(!isSystemAccount(op.email), "Dirección reservada al sistema.");
    check(!await tx.user.findFirst({ where: { email: { equals: op.email, mode: "insensitive" } } }),
      "Ya existe esa cuenta. Abre su ficha para continuar.");
    const created = await tx.user.create({ data: { email: op.email, roles: ["AMIGO"], name: op.firstName }, select: { id: true } });
    userId = created.id;
  }
  check(userId, "Cuenta incorrecta.");
  await tx.$queryRaw`SELECT id FROM "User" WHERE id = ${userId} FOR UPDATE`;
  const user = await tx.user.findUnique({ where: { id: userId }, select: {
    memberRecord: true, updatedAt: true, membershipUntil: true, roles: true, email: true, clubKeys:true,
    memberships: { where: { voided: false }, orderBy: { id: "desc" } },
  } });
  check(user && !isSystemAccount(user.email), "Cuenta inexistente o protegida.");
  check(!op.version || user.updatedAt.toISOString() === op.version, "La ficha ha cambiado. Recarga antes de continuar.");
  const current = user.memberships.find(m => !m.ended);
  const last = user.memberships[0];
  const number = user.memberRecord?.memberNumber ?? null;
  const issue = membershipIssue(user.roles, number, !!user.membershipUntil, current?.memberNumber ?? null);
  const joining = "firstName" in op;
  check(!issue || (joining && issue === "Rol de socio sin número"), issue + ". Revisa la ficha antes de continuar.");
  const roles = new Set<Rol>(user.roles);
  const effective = "date" in op ? new Date(op.date) : null;
  let period = current;
  let priorDate: Date | null = null;
  let priorNumber: number | null = null;
  let activeNumber = number;
  let since = last?.started ?? null;
  let until = last?.ended ?? user.membershipUntil;
  if ("firstName" in op) {
    check(!number && !current && (op.action === "return") === !!last, "Comprueba si corresponde un alta o un reingreso.");
    check(!until || until.toISOString().slice(0,10) <= op.date, "La nueva alta debe ser posterior a la última baja.");
    activeNumber = await nextNumber(tx);
    if (activeNumber !== data.expected) throw new Conflict("El número disponible ha cambiado. Revisa de nuevo la operación.");
    await validateRange(tx, userId, activeNumber, effective, null);
    period = await tx.membershipPeriod.create({ data: { userId, memberNumber: activeNumber, started: effective } });
    since = effective;
    until = null;
    roles.delete("AMIGO");
    roles.add("SOCIO");
    const record = { memberNumber: activeNumber, firstName: op.firstName, lastName: op.lastName, contactEmail: op.contactEmail };
    await tx.memberRecord.upsert({ where: { userId }, create: { userId, ...record }, update: record });
  } else {
    check(data.expected === number, "Ha cambiado el número vigente.");
    if (op.action === "leave") {
      check(current && (!current.started || current.started <= effective!), "Revisa la fecha de alta y el periodo vigente.");
      period = await tx.membershipPeriod.update({ where: { id: current.id },
        data: { ended: effective, reason: op.reason, note: op.note || null } });
      activeNumber = null;
      until = effective;
      roles.delete("SOCIO");
      roles.delete("JUNTA");
      if (!op.keepEditor) roles.delete("REDACTOR");
      roles.add("AMIGO");
    } else {
      period = user.memberships.find(m => m.id === op.periodId);
      check(period, "Periodo inexistente.");
      const record = { started: period.started, ended: period.ended, memberNumber: period.memberNumber,
        legacy: period.legacy, voided: false };
      if (op.action === "start") {
        priorDate = record.started;
        record.started = effective;
        record.legacy = false;
      } else if (op.action === "end") {
        check(record.ended, "Tramita la baja desde la membresía vigente.");
        priorDate = record.ended;
        record.ended = effective;
      } else if (op.action === "number") {
        check(admin && period.id === current?.id && op.number !== number, "Solo Administración puede corregir el número vigente.");
        priorNumber = number;
        record.memberNumber = op.number;
        activeNumber = op.number;
      } else {
        check(admin && period.id === last.id, "Solo Administración puede anular el último movimiento.");
        const movement = await tx.membershipMovement.findFirst({ where: { periodId: period.id }, orderBy: { id: "desc" } });
        check(movement && ["join","return","leave"].includes(movement.action), "Solo se puede anular un alta, reingreso o baja sin correcciones posteriores.");
        if (movement.action === "leave") {
          priorDate = record.ended;
          record.ended = null;
          activeNumber = record.memberNumber;
          roles.add("SOCIO");
          roles.delete("AMIGO");
        } else {
          check(!roles.has("JUNTA"), "Retira primero el permiso de Junta.");
          priorDate = record.started;
          record.voided = true;
          activeNumber = null;
          roles.delete("SOCIO");
          roles.add("AMIGO");
        }
      }
      if (activeNumber !== null && activeNumber !== number) {
        check(!await tx.memberRecord.findUnique({ where: { memberNumber: activeNumber } }), "El número ya está ocupado.");
      }
      if (!record.voided) await validateRange(tx, userId, record.memberNumber, record.started, record.ended, period.id);
      period = await tx.membershipPeriod.update({ where: { id: period.id }, data: record });
      if (period.id === last.id) {
        const latest = record.voided ? user.memberships[1] : period;
        since = latest?.started ?? null;
        until = latest?.ended ?? null;
      }
    }
    if (number !== activeNumber) await tx.memberRecord.update({ where: { userId }, data: { memberNumber: activeNumber } });
    if (!activeNumber) await tx.passwordActivation.deleteMany({ where: { userId } });
  }
  if (number && !activeNumber) await markDue(tx,user.clubKeys,actorId,data.requestId,effective);
  await tx.user.update({ where: { id: userId }, data: {
    receivedChangeLogs: { create: { adminId: actorId, changes: [{ field: "membership" }] } },
    roles: [...roles], membershipSince: since, membershipUntil: until, updatedAt: new Date(Math.max(Date.now(), user.updatedAt.getTime()+1)),
  } });
  await tx.membershipMovement.create({ data: {
    requestId: data.requestId, actorId, periodId: period.id, effective, priorDate, priorNumber,
    memberNumber: period.memberNumber,
    action: op.action === "admit" ? "join" : op.action, detail: "detail" in op ? op.detail : null,
    removed: user.roles.filter(r => !roles.has(r)),
  } });
  return { id: userId };
}
