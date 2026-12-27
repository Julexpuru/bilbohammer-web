"use server";

import { revalidatePath } from "next/cache";
import { randomUUID } from "crypto";
import { prisma } from "@/lib/prisma";
import { describePtgRosterIssue, MAX_PTG_ROSTER_BYTES, ptgRosterSchema } from "@/lib/events/ptg-roster";
import { aftermathSchema, calculateGlory, checkSequence, perspective, recordedGlory } from "@/lib/events/ptg-aftermath";
import { battleTime, confirmedPosts, manualUnit, progressUnit } from "@/lib/events/ptg-progress";
import { applySequence, rosterHistory } from "./history";
import { ptgAccess } from "./access";
import { parseReport, reportVersion } from "./report";
import { createUserNotification } from "@/lib/notifications";
import { UserNotificationType } from "@prisma/client";
import { buildEventSlug } from "@/lib/events/slug";

const str = (f: FormData, key: string) => String(f.get(key) ?? "").trim();
const refresh = (slug: string) => { if (/^[a-zA-Z0-9-]+$/.test(slug)) { revalidatePath(`/eventos/${slug}`); revalidatePath(`/eventos/${slug}/ptg`, "layout"); } };

export async function saveRoster(form: FormData) {
  const eventId = str(form, "eventId"), registrationId = str(form, "registrationId");
  try {
    await ptgAccess(eventId, registrationId);
  } catch (error) {
    const incidentId = randomUUID();
    console.error("[ptg] No se pudo comprobar el acceso al roster", { incidentId, errorName: error instanceof Error ? error.name : "unknown" });
    return { ok: false as const, error: `No se pudo comprobar tu acceso. Comprueba tu sesión y tus permisos. Código: ${incidentId}` };
  }
  const raw = str(form, "data");
  if (new TextEncoder().encode(raw).byteLength > MAX_PTG_ROSTER_BYTES) return { ok: false as const, error: "El roster supera el tamaño permitido. Reduce su contenido antes de guardar." };
  let parsed: unknown;
  try { parsed = JSON.parse(raw); } catch { return { ok: false as const, error: "No se han podido leer los datos del roster. Conserva una copia de los textos e inténtalo de nuevo." }; }
  const validation = ptgRosterSchema.safeParse(parsed);
  if (!validation.success) return { ok: false as const, error: describePtgRosterIssue(validation.error.issues[0]) };
  const revisionRaw = str(form, "revision"), revision = Number(revisionRaw);
  if (!revisionRaw || !Number.isInteger(revision) || revision < -1) return { ok: false as const, error: "No se ha podido comprobar la versión del roster. Copia los cambios antes de recargar." };
  try {
    const army = validation.data;
    if (army.units.length) {
      const saved = revision < 0 ? null : await prisma.ptgRoster.findFirst({ where: { eventId, registrationId, revision } });
      const previous = saved ? confirmedPosts((await rosterHistory(eventId, registrationId)).posts) : [];
      const existing = saved ? ptgRosterSchema.parse(saved.data).units.map(u => progressUnit(u, previous, previous)) : [];
      army.units = army.units.map(u => manualUnit(u, existing.find(old => old.id === u.id), previous));
    }
    if (revision === -1) {
      await prisma.ptgRoster.create({ data: { eventId, registrationId, data: validation.data } });
    } else {
      const updated = await prisma.ptgRoster.updateMany({ where: { eventId, registrationId, revision }, data: { data: validation.data, revision: { increment: 1 } } });
      if (!updated.count) return { ok: false as const, error: "El roster ha cambiado en otra sesión. Copia los cambios antes de recargar para no perderlos." };
    }
  } catch (error) {
    if (typeof error === "object" && error && "code" in error && error.code === "P2002") return { ok: false as const, error: "El roster ya existe. Copia los cambios antes de recargar para no perderlos." };
    const incidentId = randomUUID();
    const code = typeof error === "object" && error && "code" in error && typeof error.code === "string" ? error.code : undefined;
    console.error("[ptg] No se pudo guardar el roster", { incidentId, code, errorName: error instanceof Error ? error.name : "unknown" });
    return { ok: false as const, error: `No se pudo guardar el roster. Conserva esta página y comunica el código ${incidentId} a la organización.` };
  }
  try { refresh(str(form, "slug")); }
  catch { console.error("[ptg] Roster guardado; no se pudo actualizar la caché"); }
  return { ok: true as const };
}

export async function submitBattle(form: FormData) {
  const eventId = str(form, "eventId");
  const access = await ptgAccess(eventId).catch(() => null);
  if (!access) return { error: "No se pudo verificar tu inscripción. Comprueba tu sesión y el evento." };
  const { userId, canManage, event } = access;
  let report;
  try { report = parseReport(form); }
  catch (error) { return { error: error instanceof Error ? error.message : "Revisa los datos de la partida." }; }
  const { playerId, rivalId, battlePlan, playedAt, outcome, notes, points } = report;
  const registrations = await prisma.eventRegistration.findMany({ where: { eventId, id: { in: [playerId, rivalId] }, status: { not: "CANCELLED" } }, select: { id: true, userId: true } });
  const player = registrations.find((r) => r.id === playerId), rival = registrations.find((r) => r.id === rivalId);
  if (!player || !rival) return { error: `El jugador ${!player ? 1 : 2} no tiene una inscripción activa en este evento.` };
  if (!canManage && player.userId !== userId) return { error: "Debes figurar como primer jugador para registrar tu partida." };
  const autoApprove = canManage && player.userId !== userId && rival.userId !== userId;
  const battle = await prisma.ptgBattle.create({ data: { eventId, playerRegistrationId: playerId, rivalRegistrationId: rivalId, battlePlan, playedAt, outcome, data: { playerPoints: points[0], rivalPoints: points[1], notes }, submittedById: userId, status: autoApprove ? "APPROVED" : "PENDING", reviewedById: autoApprove ? userId : null, reviewedAt: autoApprove ? new Date() : null } });
  if (!autoApprove) {
    try {
      const organizers = await prisma.eventOrganizer.findMany({ where: { eventId, userId: { not: userId } }, select: { userId: true } });
      await Promise.all(organizers.map(({ userId: recipientUserId }) => createUserNotification({ recipientUserId, actorUserId: userId, type: UserNotificationType.COMPETITIVE_REPORT_PENDING, title: "Partida narrativa pendiente", body: `Hay una partida pendiente de revisión en ${event.title}.`, linkUrl: `/eventos/${buildEventSlug(event.id, event.title)}?tab=partidas#revisar-partidas`, dedupeKey: `ptg-battle-pending:${battle.id}:${recipientUserId}` })));
    } catch (error) { console.error("[ptg] No se pudo enviar el aviso de revisión", error); }
  }
  refresh(str(form, "slug"));
}

export async function reviewBattle(form: FormData) {
  const eventId = str(form, "eventId"), id = str(form, "battleId"), decision = str(form, "decision"), reason = str(form, "reason");
  const { userId, canManage, event } = await ptgAccess(eventId);
  if (!canManage) return { error: "Solo la organización puede revisar partidas." };
  if (!["APPROVED", "REJECTED"].includes(decision)) return { error: "Selecciona Aprobar o Rechazar." };
  if (reason.length > 3000) return { error: "El motivo del rechazo supera los 3000 caracteres." };
  try {
    await prisma.$transaction(async tx => {
      const player = { select: { playerName: true, user: { select: { nick: true } } } };
      const match = await tx.ptgBattle.findFirst({ where: { id, eventId, status: "PENDING" }, include: { player, rival: player } });
      if (!match) throw new ReviewError("La partida ya no está pendiente.");
      const ids = [match.playerRegistrationId, match.rivalRegistrationId].sort();
      for (const registrationId of ids) {
        await tx.$queryRaw`SELECT id FROM "EventRegistration" WHERE id = ${registrationId} AND "eventId" = ${eventId} FOR UPDATE`;
      }
      const current = await tx.ptgBattle.findFirst({ where: { id, eventId, status: "PENDING" }, include: { postBattle: true } });
      if (!current || current.playerRegistrationId !== match.playerRegistrationId || current.rivalRegistrationId !== match.rivalRegistrationId ||
          (form.has("version") && form.get("version") !== reportVersion(current)))
        throw new ReviewError("El reporte ha cambiado. Recarga antes de revisar la partida.");
      if (decision === "APPROVED") {
        for (const row of current.postBattle.filter(p => ids.includes(p.registrationId))) {
          const totals = recordedGlory(row.data, true);
          if (!totals) continue;
          const data = aftermathSchema.parse(row.data);
          const error = await applySequence(tx, eventId, row.registrationId, {
            ...battleTime(current), plan: current.battlePlan, data, totals,
          });
          if (error) {
            const participant = row.registrationId === match.playerRegistrationId ? match.player : match.rival;
            throw new ReviewError((participant.user?.nick?.trim() || participant.playerName) + " · " + error);
          }
        }
      }
      const result = await tx.ptgBattle.updateMany({ where: { id, eventId, status: "PENDING" }, data: { status: decision, reviewedById: userId, reviewedAt: new Date(), rejectionReason: decision === "REJECTED" ? reason || null : null } });
      if (!result.count) throw new ReviewError("La partida ya no está pendiente.");
    });
  } catch (error) {
    return { error: error instanceof ReviewError ? error.message : "No se pudo revisar la partida. Inténtalo de nuevo." };
  }
  try {
    const battle = await prisma.ptgBattle.findUnique({ where: { id }, select: { submittedById: true } });
    if (battle && battle.submittedById !== userId) await createUserNotification({ recipientUserId: battle.submittedById, actorUserId: userId, type: decision === "APPROVED" ? UserNotificationType.COMPETITIVE_REPORT_APPROVED : UserNotificationType.COMPETITIVE_REPORT_REJECTED, title: decision === "APPROVED" ? "Partida narrativa aprobada" : "Partida narrativa rechazada", body: `La organización ha ${decision === "APPROVED" ? "aprobado" : "rechazado"} tu partida en ${event.title}.`, linkUrl: `/eventos/${buildEventSlug(event.id, event.title)}/ptg/partidas`, dedupeKey: `ptg-battle-reviewed:${id}:${battle.submittedById}` });
  } catch (error) { console.error("[ptg] No se pudo enviar el aviso del resultado", error); }
  refresh(str(form, "slug"));
}

class ReviewError extends Error {}

export async function savePostBattle(form: FormData) {
  const eventId = str(form, "eventId"), registrationId = str(form, "registrationId"), battleId = str(form, "battleId");
  const action = str(form, "action");
  if (!["draft", "confirm"].includes(action)) return { error: "Recarga la página para usar el nuevo formulario de consecuencias." };
  const confirm = action === "confirm";
  const revision = str(form, "revision");
  if (!registrationId || !battleId) return { error: "Falta la partida o la inscripción." };
  let access: Awaited<ReturnType<typeof ptgAccess>>;
  try { access = await ptgAccess(eventId, registrationId); }
  catch { return { error: "No tienes acceso a esta secuencia." }; }
  let raw: unknown;
  try { raw = JSON.parse(str(form, "data")); }
  catch { return { error: "No se pudo leer la secuencia." }; }
  const parsed = aftermathSchema.safeParse(raw);
  if (!parsed.success) {
    const issue = parsed.error.issues[0];
    const labels: Record<string, string> = {
      manual: "Gloria en mesa", bonus: "Bonificación", opponentPoints: "Puntos del rival", refund: "Reintegro",
      cost: "Coste en PG", favoured: "D6 de laureados", survival: "Supervivencia", injuries: "Heridas",
      rest: "Descanso", roll: "D6 del ritual", advancement: "Sendero o habilidad", rewards: "Recompensas",
      glory: "Gloria", management: "Gestión", renown: "Renombre", pathChange: "Cambio de sendero",
    };
    const field = String(issue.path.at(-1));
    const location = issue.path.length > 1 ? (issue.path[0] === "units" ? "Unidad " : "Ritual ") + (Number(issue.path[1]) + 1) + " · " : "";
    const reason = issue.code === "too_big" && issue.type === "string" ? `Máximo de ${issue.maximum} caracteres.`
      : issue.code === "too_big" ? `El máximo es ${issue.maximum}.` : "Comprueba el valor. Los números deben ser enteros y no negativos.";
    return { error: location + (labels[field] ?? field) + ". " + reason };
  }
  const data = parsed.data;
  const conflict = "La secuencia ha cambiado. Recarga antes de guardar de nuevo.";
  try {
    const result = await prisma.$transaction(async tx => {
      // Serializa también las correcciones de distintas partidas que comparten saldo.
      await tx.$queryRaw`SELECT id FROM "EventRegistration" WHERE id = ${registrationId} AND "eventId" = ${eventId} FOR UPDATE`;
      const battle = await tx.ptgBattle.findFirst({
        where: { id: battleId, eventId, OR: [{ playerRegistrationId: registrationId }, { rivalRegistrationId: registrationId }] },
        select: { id: true, playedAt: true, createdAt: true, battlePlan: true, playerRegistrationId: true, outcome: true, data: true, status: true },
      });
      if (!battle || battle.status === "REJECTED") return { error: "Esta partida no admite cambios." };
      const key = { battleId, registrationId };
      const current = await tx.ptgPostBattle.findUnique({ where: { battleId_registrationId: key } });
      if ((current?.updatedAt.toISOString() ?? "") !== revision) return { error: conflict };
      if (!confirm && battle.status === "APPROVED" && (current?.data as { confirmed?: boolean } | undefined)?.confirmed)
        return { error: "Guarda la corrección como confirmada para conservar el historial." };
      const { points, victory } = perspective(battle, registrationId);
      data.opponentPoints = points ?? data.opponentPoints;
      const totals = calculateGlory(data, victory);
      if (confirm) {
        const error = checkSequence(data);
        if (error) return { error };
        if (battle.status === "APPROVED") {
          const issue = await applySequence(tx, eventId, registrationId, {
            ...battleTime(battle), plan: battle.battlePlan, data, totals,
          });
          if (issue) return { error: issue };
        }
      }
      const payload = { ...data, confirmed: confirm, totals, actorId: access.userId };
      const saved = await tx.ptgPostBattle.upsert({
        where: { battleId_registrationId: key }, create: { ...key, data: payload }, update: { data: payload },
      });
      return { revision: saved.updatedAt.toISOString(), applied: confirm && battle.status === "APPROVED" };
    });
    if ("revision" in result) {
      try { refresh(buildEventSlug(eventId, access.event.title)); }
      catch { console.error("[ptg] Secuencia guardada sin actualizar la caché"); }
    }
    return result;
  } catch {
    return { error: "No se pudo guardar la secuencia. Conserva los cambios e inténtalo de nuevo." };
  }
}
