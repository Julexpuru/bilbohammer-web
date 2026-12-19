"use server";

import { revalidatePath } from "next/cache";
import { auth } from "@/auth";
import { resolveSessionUserId } from "@/lib/event-registrations";
import { prisma } from "@/lib/prisma";
import { userCanEditEvent } from "@/lib/roles";
import { mapSchema, readMap } from "@/lib/events/narrative-map";
import { canonicalFactionLabel } from "@/lib/faction-names";
import { campaignBlocks } from "@/lib/events/campaign-blocks";
import { firstGeneralRegistration } from "@/lib/events/narrative-general";

const value = (form: FormData, key: string) => String(form.get(key) ?? "").trim();
const limited = (form: FormData, key: string, max: number) => {
  const result = value(form, key);
  if (result.length > max) throw new Error("El contenido es demasiado largo.");
  return result;
};
function imageUrl(form: FormData, key: string) {
  const url = limited(form, key, 2048);
  if (url && !/^https?:\/\//i.test(url) && !url.startsWith("/uploads/")) throw new Error("La imagen debe tener una dirección válida.");
  return url || null;
}
async function context(form: FormData) {
  const eventId = value(form, "eventId");
  const event = await prisma.event.findUnique({ where: { id: eventId }, select: { id: true, type: true } });
  if (!event || event.type !== "NARRATIVE") throw new Error("Campaña no encontrada.");
  const session = await auth();
  return { eventId, session, canManage: await userCanEditEvent(session, eventId) };
}
function refresh(form: FormData) {
  const slug = value(form, "slug");
  if (/^[a-zA-Z0-9-]+$/.test(slug)) revalidatePath(`/eventos/${slug}`);
}

export async function saveCampaign(form: FormData) {
  const { eventId, canManage } = await context(form);
  if (!canManage) return "No tienes permiso para editar la campaña.";
  const raw = value(form, "blocks");
  if (new TextEncoder().encode(raw).length > 500000) return "El trasfondo es demasiado largo.";
  let parsed: unknown;
  try { parsed = JSON.parse(raw); } catch { return "No se pudo leer el trasfondo."; }
  const result = campaignBlocks.safeParse(parsed);
  if (!result.success) return "Comprueba los bloques de texto y las imágenes.";
  const data = {
    introductionBlocks: result.data,
    showChapters: form.has("showChapters"), showGenerals: form.has("showGenerals"), showMap: form.has("showMap"),
  };
  await prisma.narrativeCampaign.upsert({ where: { eventId }, create: { eventId, ...data }, update: data });
  refresh(form);
  return null;
}

export async function saveChapter(form: FormData) {
  const { eventId, canManage } = await context(form);
  if (!canManage) throw new Error("No autorizado.");
  const title = limited(form, "title", 200);
  const body = limited(form, "body", 30000);
  const position = Number(value(form, "position"));
  if (!title || !body || !Number.isInteger(position) || position < 0 || position > 10000) throw new Error("Completa el capítulo y su orden.");
  const data = { title, body, position, published: form.has("published") };
  await prisma.narrativeCampaign.upsert({ where: { eventId }, create: { eventId }, update: {} });
  const id = value(form, "id");
  if (id) await prisma.narrativeChapter.updateMany({ where: { id, eventId }, data });
  else await prisma.narrativeChapter.create({ data: { eventId, ...data } });
  refresh(form);
}

export async function deleteChapter(form: FormData) {
  const { eventId, canManage } = await context(form);
  if (!canManage) throw new Error("No autorizado.");
  await prisma.narrativeChapter.deleteMany({ where: { id: value(form, "id"), eventId } });
  refresh(form);
}

export async function saveGeneral(form: FormData) {
  const { eventId, session, canManage } = await context(form);
  const id = value(form, "id");
  const name = limited(form, "name", 200);
  if (!name) throw new Error("El nombre del general es obligatorio.");
  const data = { name, faction: canonicalFactionLabel(limited(form, "faction", 200)) || null, imageUrl: imageUrl(form, "imageUrl"), background: limited(form, "background", 30000) || null, evolution: limited(form, "evolution", 30000) || null };
  if (!canManage) {
    const userId = resolveSessionUserId(session);
    if (userId == null) throw new Error("No autorizado.");
    if (id) {
      const result = await prisma.narrativeGeneral.updateMany({
        where: { id, eventId, registration: { eventId, userId, status: { not: "CANCELLED" } } },
        data,
      });
      if (!result.count) throw new Error("No autorizado.");
    } else {
      await prisma.$transaction(async tx => {
        // Serializar altas de la misma inscripción, también al guardar desde dos pestañas.
        await tx.$queryRaw`SELECT id FROM "EventRegistration" WHERE "eventId" = ${eventId} AND "userId" = ${userId} FOR UPDATE`;
        const registration = await firstGeneralRegistration(tx, eventId, userId);
        if (!registration) return;
        await tx.narrativeCampaign.upsert({ where: { eventId }, create: { eventId }, update: {} });
        await tx.narrativeGeneral.create({ data: { ...data, eventId, registrationId: registration.id } });
      });
    }
    refresh(form);
    return;
  }
  const registrationId = value(form, "registrationId") || null;
  if (registrationId && !(await prisma.eventRegistration.findFirst({ where: { id: registrationId, eventId, status: { not: "CANCELLED" } }, select: { id: true } }))) throw new Error("Inscripción no válida.");
  await prisma.narrativeCampaign.upsert({ where: { eventId }, create: { eventId }, update: {} });
  if (id) {
    const existing = await prisma.narrativeGeneral.findFirst({ where: { id, eventId }, select: { registrationId: true } });
    if (!existing) throw new Error("General no encontrado.");
    await prisma.narrativeGeneral.update({ where: { id }, data: {
      ...data, registrationId, ...(registrationId !== existing.registrationId ? { ptgNode: null } : {}),
    } });
  } else await prisma.narrativeGeneral.create({ data: { eventId, registrationId, ...data } });
  refresh(form);
}

export async function deleteGeneral(form: FormData) {
  const { eventId, canManage } = await context(form);
  if (!canManage) throw new Error("No autorizado.");
  await prisma.narrativeGeneral.deleteMany({ where: { id: value(form, "id"), eventId } });
  refresh(form);
}

export async function moveGeneral(form: FormData) {
  const { eventId, canManage } = await context(form);
  if (!canManage) throw new Error("No autorizado.");
  const x = value(form, "x"), y = value(form, "y");
  if ((!x || !y) && (x || y)) throw new Error("Indica ambas coordenadas.");
  const mapX = x ? Number(x) : null, mapY = y ? Number(y) : null;
  if ((mapX !== null && (!Number.isFinite(mapX) || mapX < 0 || mapX > 100)) || (mapY !== null && (!Number.isFinite(mapY) || mapY < 0 || mapY > 100))) throw new Error("Las coordenadas deben estar entre 0 y 100.");
  await prisma.$transaction(async (tx) => {
    await tx.narrativeCampaign.update({ where: { eventId }, data: { mapRevision: { increment: 1 } } });
    await tx.narrativeGeneral.updateMany({ where: { id: value(form, "id"), eventId }, data: { mapX, mapY } });
  });
  refresh(form);
}

export async function saveMap(form: FormData): Promise<number> {
  const { eventId, canManage } = await context(form);
  if (!canManage) throw new Error("No autorizado.");
  const raw = limited(form, "mapData", 250000);
  const data = mapSchema.parse(JSON.parse(raw));
  const url = imageUrl(form, "mapImageUrl");
  const revision = Number(value(form, "revision"));
  if (!Number.isInteger(revision) || revision < 0) throw new Error("Revisión no válida.");
  const result = await prisma.narrativeCampaign.updateMany({ where: { eventId, mapRevision: revision }, data: { mapData: data, mapImageUrl: url, mapRevision: { increment: 1 } } });
  if (!result.count) throw new Error("El mapa ha cambiado en otra sesión. Recarga la página antes de guardar.");
  refresh(form);
  return revision + 1;
}

export async function createMapSnapshot(form: FormData) {
  const { eventId, canManage } = await context(form);
  if (!canManage) throw new Error("No autorizado.");
  const title = limited(form, "title", 120);
  const chapterId = value(form, "chapterId") || null;
  if (!title) throw new Error("Indica un nombre para la instantánea.");
  await prisma.$transaction(async (tx) => {
    await tx.narrativeCampaign.update({ where: { eventId }, data: { mapRevision: { increment: 1 } } });
    const campaign = await tx.narrativeCampaign.findUniqueOrThrow({ where: { eventId }, include: { generals: { select: { id: true, name: true, imageUrl: true, mapX: true, mapY: true } } } });
    if (!campaign.mapImageUrl) throw new Error("Añade una imagen antes de guardar una instantánea.");
    if (chapterId && !(await tx.narrativeChapter.findFirst({ where: { id: chapterId, eventId, published: true }, select: { id: true } }))) throw new Error("El capítulo debe estar publicado en esta campaña.");
    await tx.narrativeMapSnapshot.create({ data: { eventId, chapterId, title, state: { imageUrl: campaign.mapImageUrl, map: readMap(campaign.mapData), generals: campaign.generals } } });
  });
  refresh(form);
}
