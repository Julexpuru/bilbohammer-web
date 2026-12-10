"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { ptgRosterSchema } from "@/lib/events/ptg-roster";
import { ptgAccess } from "./access";
import { createUserNotification } from "@/lib/notifications";
import { UserNotificationType } from "@prisma/client";
import { buildEventSlug } from "@/lib/events/slug";

const str = (f: FormData, key: string) => String(f.get(key) ?? "").trim();
const refresh = (slug: string) => { if (/^[a-zA-Z0-9-]+$/.test(slug)) { revalidatePath(`/eventos/${slug}`); revalidatePath(`/eventos/${slug}/ptg`, "layout"); } };

export async function saveRoster(form: FormData) {
  const eventId = str(form, "eventId"), registrationId = str(form, "registrationId");
  await ptgAccess(eventId, registrationId);
  const raw = str(form, "data");
  if (raw.length > 200000) throw new Error("El roster supera el tamaño permitido.");
  const data = ptgRosterSchema.parse(JSON.parse(raw));
  const revision = Number(str(form, "revision"));
  if (!Number.isInteger(revision) || revision < -1) throw new Error("Revisión no válida.");
  if (revision === -1) {
    try { await prisma.ptgRoster.create({ data: { eventId, registrationId, data } }); }
    catch (error) { if (typeof error === "object" && error && "code" in error && error.code === "P2002") throw new Error("El roster ya ha sido creado. Recarga antes de guardar."); throw error; }
  } else {
    const updated = await prisma.ptgRoster.updateMany({ where: { eventId, registrationId, revision }, data: { data, revision: { increment: 1 } } });
    if (!updated.count) throw new Error("El roster ha cambiado en otra sesión. Recarga antes de guardar.");
  }
  refresh(str(form, "slug"));
}

export async function addGlory(form: FormData) {
  const eventId = str(form, "eventId"), registrationId = str(form, "registrationId");
  const { userId } = await ptgAccess(eventId, registrationId);
  const concept = str(form, "concept"), notes = str(form, "notes"), raw = str(form, "amount"), amount = Number(raw);
  if (!concept || concept.length > 200 || notes.length > 3000 || !raw || !Number.isInteger(amount) || !amount || Math.abs(amount) > 100000) throw new Error("Indica un concepto y una cantidad válida distinta de cero.");
  await prisma.$transaction(async (tx) => {
    const roster = await tx.ptgRoster.findUnique({ where: { registrationId }, select: { id: true, eventId: true } });
    if (!roster || roster.eventId !== eventId) throw new Error("Guarda primero el roster.");
    await tx.ptgRoster.update({ where: { id: roster.id }, data: { revision: { increment: 1 } } });
    const sums = await tx.ptgGloryEntry.aggregate({ where: { rosterId: roster.id }, _sum: { amount: true } });
    if ((sums._sum.amount ?? 0) + amount < 0) throw new Error("No hay suficientes puntos de gloria.");
    await tx.ptgGloryEntry.create({ data: { rosterId: roster.id, amount, concept, notes: notes || null, actorId: userId } });
  });
  refresh(str(form, "slug"));
}

export async function submitBattle(form: FormData) {
  const eventId = str(form, "eventId");
  const { userId, canManage, event } = await ptgAccess(eventId);
  const playerId = str(form, "playerId"), rivalId = str(form, "rivalId"), battlePlan = str(form, "battlePlan");
  const outcome = str(form, "outcome"), day = str(form, "playedAt"), notes = str(form, "notes"), rewards = str(form, "rewards");
  const pointInputs = [str(form, "playerPoints"), str(form, "rivalPoints")];
  if (!playerId || !rivalId || playerId === rivalId || !battlePlan || battlePlan.length > 200 || notes.length > 3000 || rewards.length > 3000 || !["MAJOR_WIN", "MINOR_WIN", "DRAW", "MINOR_LOSS", "MAJOR_LOSS"].includes(outcome) || !/^\d{4}-\d{2}-\d{2}$/.test(day)) throw new Error("Completa correctamente los datos de la partida.");
  const playedAt = new Date(`${day}T12:00:00.000Z`);
  if (Number.isNaN(playedAt.getTime()) || playedAt.toISOString().slice(0, 10) !== day) throw new Error("Fecha no válida.");
  const points = pointInputs.map((p) => p === "" ? null : Number(p));
  if (points.some((p) => p != null && (!Number.isInteger(p) || p < 0 || p > 100000))) throw new Error("Los puntos deben ser enteros no negativos.");
  const registrations = await prisma.eventRegistration.findMany({ where: { eventId, id: { in: [playerId, rivalId] }, status: { not: "CANCELLED" } }, select: { id: true, userId: true } });
  const player = registrations.find((r) => r.id === playerId), rival = registrations.find((r) => r.id === rivalId);
  if (!player || !rival || (!canManage && player.userId !== userId)) throw new Error("Participantes no válidos.");
  const autoApprove = canManage && player.userId !== userId && rival.userId !== userId;
  const battle = await prisma.ptgBattle.create({ data: { eventId, playerRegistrationId: playerId, rivalRegistrationId: rivalId, battlePlan, playedAt, outcome, data: { playerPoints: points[0], rivalPoints: points[1], notes, rewards }, submittedById: userId, status: autoApprove ? "APPROVED" : "PENDING", reviewedById: autoApprove ? userId : null, reviewedAt: autoApprove ? new Date() : null } });
  if (!autoApprove) {
    try {
      const organizers = await prisma.eventOrganizer.findMany({ where: { eventId, userId: { not: userId } }, select: { userId: true } });
      await Promise.all(organizers.map(({ userId: recipientUserId }) => createUserNotification({ recipientUserId, actorUserId: userId, type: UserNotificationType.COMPETITIVE_REPORT_PENDING, title: "Partida narrativa pendiente", body: `Hay una partida pendiente de revisión en ${event.title}.`, linkUrl: `/eventos/${buildEventSlug(event.id, event.title)}/ptg/partidas`, dedupeKey: `ptg-battle-pending:${battle.id}:${recipientUserId}` })));
    } catch (error) { console.error("[ptg] No se pudo enviar el aviso de revisión", error); }
  }
  refresh(str(form, "slug"));
}

export async function reviewBattle(form: FormData) {
  const eventId = str(form, "eventId"), id = str(form, "battleId"), decision = str(form, "decision"), reason = str(form, "reason");
  const { userId, canManage, event } = await ptgAccess(eventId);
  if (!canManage || !["APPROVED", "REJECTED"].includes(decision) || reason.length > 3000) throw new Error("No autorizado o decisión no válida.");
  const result = await prisma.ptgBattle.updateMany({ where: { id, eventId, status: "PENDING" }, data: { status: decision, reviewedById: userId, reviewedAt: new Date(), rejectionReason: decision === "REJECTED" ? reason || null : null } });
  if (!result.count) throw new Error("La partida ya no está pendiente.");
  try {
    const battle = await prisma.ptgBattle.findUnique({ where: { id }, select: { submittedById: true } });
    if (battle && battle.submittedById !== userId) await createUserNotification({ recipientUserId: battle.submittedById, actorUserId: userId, type: decision === "APPROVED" ? UserNotificationType.COMPETITIVE_REPORT_APPROVED : UserNotificationType.COMPETITIVE_REPORT_REJECTED, title: decision === "APPROVED" ? "Partida narrativa aprobada" : "Partida narrativa rechazada", body: `La organización ha ${decision === "APPROVED" ? "aprobado" : "rechazado"} tu partida en ${event.title}.`, linkUrl: `/eventos/${buildEventSlug(event.id, event.title)}/ptg/partidas`, dedupeKey: `ptg-battle-reviewed:${id}:${battle.submittedById}` });
  } catch (error) { console.error("[ptg] No se pudo enviar el aviso del resultado", error); }
  refresh(str(form, "slug"));
}

export async function savePostBattle(form: FormData) {
  const eventId = str(form, "eventId"), registrationId = str(form, "registrationId"), battleId = str(form, "battleId");
  await ptgAccess(eventId, registrationId);
  const battle = await prisma.ptgBattle.findFirst({ where: { id: battleId, eventId, OR: [{ playerRegistrationId: registrationId }, { rivalRegistrationId: registrationId }] }, select: { id: true } });
  if (!battle) throw new Error("Partida no encontrada.");
  const keys = ["mode", "glory", "renown", "management", "injuries", "rewards"] as const;
  const data = Object.fromEntries(keys.map((key) => [key, str(form, key)]));
  if (!['manual', 'assisted'].includes(data.mode) || keys.some((key) => data[key].length > 5000)) throw new Error("Datos de secuencia no válidos.");
  await prisma.ptgPostBattle.upsert({ where: { battleId_registrationId: { battleId, registrationId } }, create: { battleId, registrationId, data }, update: { data } });
  refresh(str(form, "slug"));
}
