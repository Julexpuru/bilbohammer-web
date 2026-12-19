import { randomUUID } from "crypto";
import { GetObjectCommand, PutObjectCommand } from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import { z } from "zod";
import { ptgAccess } from "@/app/eventos/[slug]/ptg/access";
import { getR2Client, getR2Bucket, getR2UploadSigner } from "@/lib/uploads/r2";

type Context = { params: { eventId: string; registrationId: string } };
const fail = (error: string, status: number) => Response.json({ error }, { status });

async function storage({ params }: Context) {
  const { eventId, registrationId } = params;
  try { await ptgAccess(eventId, registrationId); }
  catch { return fail("No tienes acceso a este roster.", 403); }
  const bucket = process.env.STORAGE_PTG_PRIVATE_BUCKET?.trim();
  if (!bucket || bucket === getR2Bucket()) return fail("La organización debe configurar el almacenamiento privado de BattleScrolls.", 503);
  return { bucket, prefix: `ptg/${eventId}/${registrationId}/` };
}

export async function POST(request: Request, context: Context) {
  const config = await storage(context);
  if (config instanceof Response) return config;
  const parsed = z.object({
    size: z.number().int().positive().max(8 * 1024 * 1024),
    type: z.enum(["image/png", "image/jpeg", "image/webp"]),
  }).safeParse(await request.json().catch(() => null));
  if (!parsed.success) return fail("Usa una imagen JPG, PNG o WebP de hasta 8 MB.", 400);
  const id = randomUUID();
  const command = new PutObjectCommand({
    Bucket: config.bucket, Key: config.prefix + id,
    ContentType: parsed.data.type, ContentLength: parsed.data.size,
  });
  const uploadUrl = await getSignedUrl(getR2UploadSigner(), command, { expiresIn: 90, signableHeaders: new Set(["content-type", "content-length"]) });
  return Response.json({ id, uploadUrl }, { headers: { "Cache-Control": "no-store" } });
}

export async function GET(request: Request, context: Context) {
  const config = await storage(context);
  if (config instanceof Response) return config;
  const id = z.string().uuid().safeParse(new URL(request.url).searchParams.get("id"));
  if (!id.success) return fail("Imagen no válida.", 400);
  try {
    const file = await getR2Client().send(new GetObjectCommand({ Bucket: config.bucket, Key: config.prefix + id.data }));
    if (!file.Body || !file.ContentType || !["image/png", "image/jpeg", "image/webp"].includes(file.ContentType)) return fail("Imagen no disponible.", 404);
    return new Response(file.Body.transformToWebStream(), { headers: {
      "Content-Type": file.ContentType, "Cache-Control": "private, no-store",
      "X-Content-Type-Options": "nosniff", "Content-Security-Policy": "default-src 'none'; sandbox",
    } });
  } catch { return fail("No se pudo recuperar la imagen.", 404); }
}
