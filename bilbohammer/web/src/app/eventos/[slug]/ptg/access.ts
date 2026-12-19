import "server-only";
import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import { resolveSessionUserId } from "@/lib/event-registrations";
import { userCanEditEvent } from "@/lib/roles";
import { canAccessPtgRoster, isShareablePtgEvent } from "@/lib/events/ptg-roster";

async function campaign(eventId: string) {
  if (!eventId) throw new Error("Falta el evento.");
  const session = await auth();
  const userId = resolveSessionUserId(session);
  const event = await prisma.event.findUnique({
    where: { id: eventId }, select: { id: true, title: true, type: true, format: true, status: true },
  });
  if (!event || event.type !== "NARRATIVE" || event.format !== "PATH_TO_GLORY_BLIGHTED_WILDS") throw new Error("Campaña no disponible.");
  const canManage = userId != null && await userCanEditEvent(session, eventId);
  return { event, userId, canManage };
}

export async function ptgViewAccess(eventId: string) {
  const context = await campaign(eventId);
  const { event, userId, canManage } = context;
  const own = userId == null ? null : await prisma.eventRegistration.findFirst({
    where: { eventId, userId, status: { not: "CANCELLED" } }, select: { id: true },
  });
  const shared = isShareablePtgEvent(event);
  if (!shared && !own && !canManage) throw new Error("Campaña no disponible.");
  return { ...context, own, shared };
}

export async function ptgRosterView(eventId: string, registrationId: string) {
  if (!registrationId) throw new Error("Falta la inscripción.");
  const { event, canManage, userId } = await campaign(eventId);
  const registration = await prisma.eventRegistration.findFirst({
    where: { eventId, id: registrationId },
    select: {
      userId: true, status: true, playerName: true, user: { select: { nick: true } },
      ptgRoster: { select: { eventId: true, data: true, revision: true } },
    },
  });
  const roster = registration?.ptgRoster;
  const canEdit = userId != null && canAccessPtgRoster(canManage, userId, registration);
  if (!registration || (roster && roster.eventId !== eventId) ||
      (!canEdit && (!isShareablePtgEvent(event) || registration.status === "CANCELLED" || !roster))) {
    throw new Error("Roster no disponible.");
  }
  return { event, canEdit, roster, name: registration.user?.nick?.trim() || registration.playerName };
}

// Las acciones de escritura y el editor de consecuencias siempre exigen sesión y permisos.
export async function ptgAccess(eventId: string, registrationId?: string) {
  if (registrationId !== undefined && !registrationId) throw new Error("Falta la inscripción.");
  const { userId, event, canManage } = await campaign(eventId);
  if (userId == null) throw new Error("Necesitas iniciar sesión.");
  const registration = registrationId ? await prisma.eventRegistration.findFirst({ where: { id: registrationId, eventId } }) : null;
  if (registrationId && !canAccessPtgRoster(canManage, userId, registration)) throw new Error("No tienes acceso a este roster.");
  if (!registrationId && !canManage && !(await prisma.eventRegistration.findFirst({ where: { eventId, userId, status: { not: "CANCELLED" } }, select: { id: true } }))) throw new Error("Debes participar en esta campaña.");
  return { event, userId, canManage, registration };
}
