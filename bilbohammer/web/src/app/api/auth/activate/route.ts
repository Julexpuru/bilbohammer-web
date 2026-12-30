import { createHash } from "node:crypto";
import bcrypt from "bcryptjs";
import { prisma } from "@/lib/prisma";

function unavailable() {
  return Response.json({ error: "El enlace ha caducado o ya no está disponible." }, { status: 400 });
}

export async function POST(req: Request) {
  const data = await req.json().catch(() => null);
  if (typeof data?.token !== "string" || !/^[a-f0-9]{64}$/.test(data.token)) return unavailable();
  if (typeof data.password !== "string" || data.password.trim().length < 12 || Buffer.byteLength(data.password) > 72) {
    return Response.json({ error: "Usa al menos 12 caracteres y como máximo 72 bytes." }, { status: 400 });
  }
  const digest = createHash("sha256").update(data.token).digest("hex");
  const link = await prisma.passwordActivation.findUnique({ where: { digest } });
  if (!link || link.expiresAt <= new Date()) return unavailable();
  if (data.password.trim().toLowerCase() === link.email.toLowerCase()) {
    return Response.json({ error: "Elige una contraseña distinta de tu correo." }, { status: 400 });
  }
  const passwordHash = await bcrypt.hash(data.password, 12);
  const success = await prisma.$transaction(async tx => {
    await tx.$queryRaw`SELECT id FROM "User" WHERE id = ${link.userId} FOR UPDATE`;
    const used = await tx.passwordActivation.deleteMany({ where: { digest, expiresAt: { gt: new Date() } } });
    if (used.count !== 1) return false;
    const changed = await tx.user.updateMany({
      where: { id: link.userId, email: link.email, passwordHash: null, isActive: true, roles: { has: "SOCIO" }, memberRecord: { is: { memberNumber: { not: null } } } },
      data: { passwordHash },
    });
    return changed.count === 1;
  });
  return success ? Response.json({ ok: true }) : unavailable();
}
