import { randomBytes, createHash } from "node:crypto";
import { auth } from "@/lib/auth";
import { extractRoles } from "@/lib/roles";
import { isSystemAccount } from "@/constants/system-users";
import { prisma } from "@/lib/prisma";

export async function POST(req: Request) {
  const session = await auth();
  if (!extractRoles(session).some(role => role === "ADMIN" || role === "JUNTA")) {
    return Response.json({ error: "Acceso restringido." }, { status: 403 });
  }
  const body = await req.json().catch(() => null);
  if (!Number.isSafeInteger(body?.userId)) return Response.json({ error: "Usuario incorrecto." }, { status: 400 });
  return prisma.$transaction(async tx => {
    await tx.$queryRaw`SELECT id FROM "User" WHERE id = ${body.userId} FOR UPDATE`;
    const user = await tx.user.findFirst({
      where: { id: body.userId, isActive: true, roles: { has: "SOCIO" }, passwordHash: null, memberRecord: { is: { memberNumber: { not: null } } } },
      select: { id: true, email: true },
    });
    if (!user || isSystemAccount(user.email)) return Response.json({ error: "Se necesita un socio activo del censo sin contraseña local." }, { status: 409 });
    if (body.email !== undefined && body.email !== user.email) {
      return Response.json({ error: "El correo ha cambiado. Recarga la ficha." }, { status: 409 });
    }
    const token = randomBytes(32).toString("hex");
    const data = {
      digest: createHash("sha256").update(token).digest("hex"),
      expiresAt: new Date(Date.now() + 86400000),
      email: user.email,
    };
    await tx.passwordActivation.upsert({
      where: { userId: user.id }, create: { userId: user.id, ...data }, update: data,
    });
    return Response.json({ token }, { headers: { "Cache-Control": "no-store" } });
  });
}
