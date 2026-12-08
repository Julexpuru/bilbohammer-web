"use server";

import { revalidatePath } from "next/cache";
import { auth } from "@/auth";
import { resolveSessionUserId } from "@/lib/event-registrations";
import { prisma } from "@/lib/prisma";
import { userCanEditEvent } from "@/lib/roles";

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
  if (/^[a-zA-Z0-9-]+$/.test(slug)) revalidatePath(`/eventos/${slug}/narrativa`);
}

export async function saveCampaign(form: FormData) {
  const { eventId, canManage } = await context(form);
  if (!canManage) throw new Error("No autorizado.");
  const data = {
    introduction: limited(form, "introduction", 30000) || null,
    mapImageUrl: imageUrl(form, "mapImageUrl"),
    showChapters: form.has("showChapters"), showGenerals: form.has("showGenerals"), showMap: form.has("showMap"),
  };
  await prisma.narrativeCampaign.upsert({ where: { eventId }, create: { eventId, ...data }, update: data });
  refresh(form);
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
  const existing = id ? await prisma.narrativeGeneral.findFirst({ where: { id, eventId }, include: { registration: true } }) : null;
  const userId = resolveSessionUserId(session);
  if (!canManage && (!existing || !userId || existing.registration?.userId !== userId || existing.registration.status === "CANCELLED")) throw new Error("No autorizado.");
  const name = limited(form, "name", 200);
  if (!name) throw new Error("El nombre del general es obligatorio.");
  const data = { name, faction: limited(form, "faction", 200) || null, imageUrl: imageUrl(form, "imageUrl"), background: limited(form, "background", 30000) || null, evolution: limited(form, "evolution", 30000) || null };
  let registrationId = existing?.registrationId ?? null;
  if (canManage) {
    registrationId = value(form, "registrationId") || null;
    if (registrationId && !(await prisma.eventRegistration.findFirst({ where: { id: registrationId, eventId, status: { not: "CANCELLED" } }, select: { id: true } }))) throw new Error("Inscripción no válida.");
  }
  await prisma.narrativeCampaign.upsert({ where: { eventId }, create: { eventId }, update: {} });
  if (id) {
    if (!existing) throw new Error("General no encontrado.");
    await prisma.narrativeGeneral.update({ where: { id }, data: { ...data, registrationId } });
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
  await prisma.narrativeGeneral.updateMany({ where: { id: value(form, "id"), eventId }, data: { mapX, mapY } });
  refresh(form);
}
