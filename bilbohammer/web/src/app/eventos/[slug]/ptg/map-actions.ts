"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { buildEventSlug } from "@/lib/events/slug";
import { mayMoveGeneral, plans, unlockedPlans } from "@/lib/events/ptg-map";
import { ptgAccess } from "./access";

export async function movePtgGeneral(eventId: string, id: string, from: string | null, to: string | null) {
  if (typeof eventId !== "string" || typeof id !== "string" || (from !== null && typeof from !== "string")) {
    return "Movimiento no válido.";
  }
  const { event, userId, canManage } = await ptgAccess(eventId);
  const target = plans.find(plan => plan.id === to);
  if (!id || (!target && to !== null)) return "Destino no válido.";
  const general = await prisma.narrativeGeneral.findFirst({
    where: { id, eventId, campaign: { showMap: true } },
    select: { registrationId: true, registration: { select: { userId: true, status: true } } },
  });
  if (!general || !mayMoveGeneral(canManage, userId, general.registration)) return "No puedes mover este general.";
  const { registrationId } = general;
  if (target && !canManage) {
    if (!registrationId) return "Falta la inscripción.";
    const battles = await prisma.ptgBattle.findMany({
      where: { eventId, status: "APPROVED", OR: [{ playerRegistrationId: registrationId }, { rivalRegistrationId: registrationId }] },
      select: { status: true, battlePlan: true, outcome: true, playerRegistrationId: true, rivalRegistrationId: true },
    });
    if (!unlockedPlans(registrationId, battles).includes(target.id)) return "Este plan aún no está desbloqueado.";
  }
  const result = await prisma.narrativeGeneral.updateMany({
    where: {
      id, eventId, registrationId, ptgNode: from ?? null, campaign: { showMap: true },
      ...(canManage ? {} : { registration: { userId, status: { not: "CANCELLED" } } }),
    },
    data: { ptgNode: to },
  });
  if (!result.count) return "La posición o la inscripción ha cambiado. Actualiza el mapa.";
  revalidatePath(`/eventos/${buildEventSlug(eventId, event.title)}`);
  return null;
}
