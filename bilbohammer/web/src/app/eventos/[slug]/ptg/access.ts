import "server-only";
import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import { resolveSessionUserId } from "@/lib/event-registrations";
import { userCanEditEvent } from "@/lib/roles";
import { canAccessPtgRoster } from "@/lib/events/ptg-roster";

export async function ptgAccess(eventId: string, registrationId?: string) {
  if (!eventId || (registrationId !== undefined && !registrationId)) throw new Error("Falta la inscripción.");
  const session = await auth();
  const userId = resolveSessionUserId(session);
  if (userId == null) throw new Error("Necesitas iniciar sesión.");
  const event = await prisma.event.findUnique({ where: { id: eventId }, select: { id: true, title: true, type: true, format: true } });
  if (!event || event.type !== "NARRATIVE" || event.format !== "PATH_TO_GLORY_BLIGHTED_WILDS") throw new Error("Campaña no disponible.");
  const canManage = await userCanEditEvent(session, eventId);
  const registration = registrationId ? await prisma.eventRegistration.findFirst({ where: { id: registrationId, eventId } }) : null;
  if (registrationId && !canAccessPtgRoster(canManage, userId, registration)) throw new Error("No tienes acceso a este roster.");
  if (!registrationId && !canManage && !(await prisma.eventRegistration.findFirst({ where: { eventId, userId, status: { not: "CANCELLED" } }, select: { id: true } }))) throw new Error("Debes participar en esta campaña.");
  return { event, userId, canManage, registration };
}
