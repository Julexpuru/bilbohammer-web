import { randomUUID } from "crypto";
import { S3Client, PutObjectCommand } from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import { NextResponse } from "next/server";
import { auth } from "@/auth";
import { resolveSessionUserId } from "@/lib/event-registrations";
import { prisma } from "@/lib/prisma";
import { userCanEditEvent } from "@/lib/roles";
import { firstGeneralRegistration } from "@/lib/events/narrative-general";

const extensions: Record<string, string> = { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp", "image/gif": "gif" };
export async function POST(request: Request) {
  const session = await auth();
  const body = await request.json().catch(() => null);
  const eventId = typeof body?.eventId === "string" ? body.eventId : "";
  const generalId = typeof body?.generalId === "string" ? body.generalId : "";
  const contentType = typeof body?.contentType === "string" ? body.contentType : "";
  const userId = resolveSessionUserId(session);
  if (!eventId || userId == null) return NextResponse.json({ error: "No autorizado." }, { status: 403 });
  const canManage = await userCanEditEvent(session, eventId);
  const authorized = generalId
    ? await prisma.narrativeGeneral.findFirst({
        where: {
          id: generalId, eventId, campaign: { event: { type: "NARRATIVE" } },
          ...(canManage ? {} : { registration: { eventId, userId, status: { not: "CANCELLED" } } }),
        },
        select: { id: true },
      })
    : canManage
      ? await prisma.event.findFirst({ where: { id: eventId, type: "NARRATIVE" }, select: { id: true } })
      : await firstGeneralRegistration(prisma, eventId, userId);
  if (!authorized) return NextResponse.json({ error: "No autorizado." }, { status: 403 });
  if (!Object.hasOwn(extensions, contentType)) return NextResponse.json({ error: "Formato no permitido." }, { status: 415 });
  const { STORAGE_BUCKET, STORAGE_REGION, STORAGE_ENDPOINT, STORAGE_ACCESS_KEY, STORAGE_SECRET_KEY, STORAGE_PUBLIC_BASE } = process.env;
  if (!STORAGE_BUCKET || !STORAGE_REGION || !STORAGE_ENDPOINT || !STORAGE_ACCESS_KEY || !STORAGE_SECRET_KEY || !STORAGE_PUBLIC_BASE) return NextResponse.json({ error: "Almacenamiento no configurado." }, { status: 500 });
  const key = `uploads/narrative-generals/${randomUUID()}.${extensions[contentType]}`;
  const client = new S3Client({ region: STORAGE_REGION, endpoint: STORAGE_ENDPOINT, credentials: { accessKeyId: STORAGE_ACCESS_KEY, secretAccessKey: STORAGE_SECRET_KEY }, forcePathStyle: true });
  const uploadUrl = await getSignedUrl(client, new PutObjectCommand({ Bucket: STORAGE_BUCKET, Key: key, ContentType: contentType, CacheControl: "public, max-age=31536000, immutable" }), { expiresIn: 60 });
  const base = STORAGE_PUBLIC_BASE.replace(/\/+$/, "");
  const publicUrl = `${base}/${base.endsWith("/uploads") ? key.slice("uploads/".length) : key}`;
  return NextResponse.json({ uploadUrl, publicUrl });
}
