"use server";

import { revalidatePath } from "next/cache";
import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { aftermathSchema, calculateGlory, perspective, recordedGlory } from "@/lib/events/ptg-aftermath";
import { battleTime } from "@/lib/events/ptg-progress";
import { buildEventSlug } from "@/lib/events/slug";
import { ptgAccess } from "./access";
import { applySequence } from "./history";
import { parseReport, reportVersion } from "./report";

class ReportError extends Error {}

export async function saveBattleLore(form: FormData) {
  const eventId = String(form.get("eventId") ?? "");
  const id = String(form.get("battleId") ?? "");
  const value = form.get("notes");
  if (!eventId || !id || typeof value !== "string" || value.length > 30000)
    return { error: "Indica la partida y un relato de hasta 30 000 caracteres." };
  const access = await ptgAccess(eventId).catch(() => null);
  if (!access) return { error: "Solo los dos jugadores y la organización pueden editar la descripción." };
  const own = { userId: access.userId, status: { not: "CANCELLED" as const } };
  const where = { id, eventId, ...(access.canManage ? {} : { OR: [{ player: own }, { rival: own }] }) };
  const battle = await prisma.ptgBattle.findFirst({ where, select: { data: true } });
  if (!battle) return { error: "La partida no existe o no eres uno de sus jugadores." };
  const data = battle.data as Prisma.JsonObject;
  const conflict = "Otra persona ha cambiado la partida. Copia tu texto y recarga para revisar la última versión.";
  if ((data.notes ?? "") !== form.get("original")) return { error: conflict };
  const saved = await prisma.ptgBattle.updateMany({
    where: { ...where, data: { equals: data } }, data: { data: { ...data, notes: value.trim() } },
  });
  if (!saved.count) return { error: conflict };
  revalidatePath("/eventos/" + buildEventSlug(eventId, access.event.title));
  return { error: "" };
}

export async function changeBattle(form: FormData) {
  const eventId = String(form.get("eventId") ?? "");
  const id = String(form.get("battleId") ?? "");
  const action = form.get("action");
  const access = await ptgAccess(eventId).catch(() => null);
  if (!access?.canManage || !id || (action !== "delete" && action !== "edit"))
    return { error: "No tienes permiso para modificar esta partida." };
  let report: ReturnType<typeof parseReport> | null;
  try { report = action === "edit" ? parseReport(form) : null; }
  catch (error) { return { error: error instanceof Error ? error.message : "Revisa los datos de la partida." }; }
  try {
    await prisma.$transaction(async tx => {
      const conflict = "La partida o sus consecuencias han cambiado. Recarga antes de continuar.";
      const original = await tx.ptgBattle.findFirst({ where: { id, eventId } });
      if (!original) throw new ReportError(conflict);
      const participants = [original.playerRegistrationId, original.rivalRegistrationId];
      // Mismo orden de bloqueo que al aprobar. Comprobar la versión después de adquirirlos.
      const ids = new Set([...participants, ...(report ? [report.playerId, report.rivalId] : [])]);
      for (const registrationId of Array.from(ids).sort()) {
        await tx.$queryRaw`SELECT id FROM "EventRegistration" WHERE id = ${registrationId} AND "eventId" = ${eventId} FOR UPDATE`;
      }
      const battle = await tx.ptgBattle.findFirst({ where: { id, eventId }, include: { postBattle: true } });
      if (!battle || reportVersion(battle) !== form.get("version") ||
          participants[0] !== battle.playerRegistrationId || participants[1] !== battle.rivalRegistrationId)
        throw new ReportError(conflict);

      if (report && (report.playerId !== participants[0] || report.rivalId !== participants[1])) {
        if (battle.postBattle.length) throw new ReportError("Ya hay consecuencias guardadas. No se pueden reasignar los jugadores.");
        const count = await tx.eventRegistration.count({ where: {
          eventId, id: { in: [report.playerId, report.rivalId] }, status: { not: "CANCELLED" },
        } });
        if (count !== 2) throw new ReportError("Selecciona dos participantes activos del evento.");
      }
      const updated = report && {
        playerRegistrationId: report.playerId, rivalRegistrationId: report.rivalId,
        battlePlan: report.battlePlan, playedAt: report.playedAt, outcome: report.outcome,
        data: { ...(battle.data as Prisma.JsonObject), playerPoints: report.points[0], rivalPoints: report.points[1], notes: report.notes },
      };
      for (const row of battle.postBattle) {
        const { registrationId } = row;
        if (updated && updated.playedAt.getTime() === battle.playedAt.getTime() &&
            updated.outcome === battle.outcome && perspective(updated, registrationId).points === perspective(battle, registrationId).points) continue;
        const confirmed = recordedGlory(row.data, true);
        if (!updated && (!confirmed || battle.status !== "APPROVED")) continue;
        const data = aftermathSchema.parse(row.data);
        let totals = null;
        if (updated) {
          const { points, victory } = perspective(updated, registrationId);
          const oldPoints = perspective(battle, registrationId).points;
          if (points != null || oldPoints != null) data.opponentPoints = points;
          if (confirmed && data.mode === "assisted" && data.opponentPoints == null)
            throw new ReportError("Faltan puntos de ejército para calcular la gloria de una secuencia asistida.");
          totals = calculateGlory(data, victory);
        }
        if (confirmed && battle.status === "APPROVED") {
          const error = await applySequence(tx, eventId, registrationId, {
            ...battleTime({ ...battle, ...updated }), plan: updated?.battlePlan ?? battle.battlePlan, data, totals,
          });
          if (error) throw new ReportError((registrationId === participants[0] ? "Jugador 1. " : "Jugador 2. ") + error);
        }
        if (updated) await tx.ptgPostBattle.update({ where: { id: row.id }, data: {
          data: { ...(row.data as Prisma.JsonObject), opponentPoints: data.opponentPoints, totals },
        } });
      }
      const where = { id, eventId, data: { equals: battle.data as Prisma.JsonObject } };
      const result = updated ? await tx.ptgBattle.updateMany({ where, data: updated }) : await tx.ptgBattle.deleteMany({ where });
      if (!result.count) throw new ReportError(conflict);
    });
  } catch (error) {
    return { error: error instanceof ReportError ? error.message : "No se pudo modificar la partida. Recarga e inténtalo de nuevo." };
  }
  const path = "/eventos/" + buildEventSlug(eventId, access.event.title);
  revalidatePath(path);
  revalidatePath(path + "/ptg", "layout");
  return { error: "" };
}
