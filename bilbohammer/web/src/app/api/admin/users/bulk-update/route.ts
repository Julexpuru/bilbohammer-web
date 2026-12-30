import { NextResponse } from "next/server";
import { z } from "zod";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { extractRoles } from "@/lib/roles";
import { isSystemAccount } from "@/constants/system-users";

const text = z.string().trim().max(250);
const email = text.email().toLowerCase();
const changes = z.object({
  name: text, nick: text, descripcion: z.string().trim().max(10000),
  etiquetas: z.string().max(2000), redactor: z.boolean(),
  firstName: text.min(1), lastName: text.min(1), contactEmail: email.nullable(),
  email, isActive: z.boolean(), admin: z.boolean(), junta: z.boolean(),
}).partial().strict();
const schema = z.object({
  updates: z.array(z.object({
    userId: z.number().int().positive(), updatedAt: z.string().datetime(), changes,
  })).min(1).max(100),
});
const batchFields = new Set(["name", "nick", "etiquetas", "redactor"]);
class Conflict extends Error {}

export async function POST(request: Request) {
  const session = await auth();
  if (!session?.user) return NextResponse.json({ error: "No autorizado" }, { status: 401 });
  if (!extractRoles(session).some(role => role === "ADMIN" || role === "JUNTA")) {
    return NextResponse.json({ error: "Permisos insuficientes" }, { status: 403 });
  }
  const input = schema.safeParse(await request.json().catch(() => null));
  if (!input.success) {
    const issue = input.error.issues[0];
    return NextResponse.json({ error: "Revisa los datos de la fila " + (Number(issue.path[1] ?? 0) + 1) + ". Comprueba los campos obligatorios y los correos." }, { status: 400 });
  }
  const { updates } = input.data;
  const adminId = Number(session.user.id);
  const adminEmail = session.user.email;
  let target = 0;
  try {
    await prisma.$transaction(async tx => {
      for (const { userId, updatedAt, changes: patch } of updates) {
        target = userId;
        const fields = Object.keys(patch);
        if (!fields.length || (updates.length > 1 && fields.some(key => !batchFields.has(key)))) {
          throw new Conflict("Operación de lote no permitida.");
        }
        const current = await tx.user.findUnique({
          where: { id: userId },
          select: { email: true, roles: true, memberRecord: true, memberships: { where: { ended: null, voided: false }, select: { memberNumber: true } }, updatedAt: true, name: true, nick: true, etiquetas: true, isActive: true },
        });
        if (!current || current.updatedAt.toISOString() !== updatedAt) {
          throw new Conflict("La ficha ha cambiado. Recarga antes de editar.");
        }
        if (isSystemAccount(current.email) || (patch.email && isSystemAccount(patch.email))) {
          throw new Conflict("Cuenta del sistema protegida.");
        }
        if (adminId === userId && patch.isActive === false) {
          throw new Conflict("No puedes desactivar tu propia cuenta.");
        }
        if (adminId === userId && (patch.admin === true || patch.junta === true)) {
          throw new Conflict("No puedes concederte permisos de gestión.");
        }
        const { firstName, lastName, contactEmail, redactor, admin, junta, etiquetas, name, nick, ...account } = patch;
        const census = firstName !== undefined || lastName !== undefined || contactEmail !== undefined;
        if (census && !current.memberRecord) throw new Conflict("La cuenta carece de ficha censal.");
        if (junta && (current.roles.includes("AMIGO") || !current.roles.includes("SOCIO") || !current.memberRecord?.memberNumber ||
          current.memberships[0]?.memberNumber !== current.memberRecord.memberNumber)) {
          throw new Conflict("Junta requiere una membresía vigente.");
        }
        const roles = new Set(current.roles);
        const permissions = { REDACTOR: redactor, ADMIN: admin, JUNTA: junta };
        for (const key of ["REDACTOR", "ADMIN", "JUNTA"] as const) {
          if (permissions[key] === true) roles.add(key);
          if (permissions[key] === false) roles.delete(key);
        }
        if (patch.email && await tx.user.findFirst({
          where: { id: { not: userId }, email: { equals: patch.email, mode: "insensitive" } }, select: { id: true },
        })) throw new Conflict("El correo de acceso ya está en uso.");
        const previous = { ...current, redactor: current.roles.includes("REDACTOR"),
          admin: current.roles.includes("ADMIN"), junta: current.roles.includes("JUNTA") };
        // Los cambios censales y de contacto se auditan sin duplicar sus valores.
        const history = fields.map(field => {
          if (field === "email" || field === "descripcion" || !(field in previous)) return { field, before: null, after: null };
          return { field, before: String(previous[field as keyof typeof previous] ?? ""), after: String(patch[field as keyof typeof patch] ?? "") };
        });
        await tx.user.update({
          where: { id: userId, updatedAt: current.updatedAt },
          data: {
            ...account, updatedAt: new Date(), roles: [...roles],
            ...(patch.email ? { emailVerified: null } : {}),
            name: name === "" ? null : name, nick: nick === "" ? null : nick,
            etiquetas: etiquetas?.split(",").map(tag => tag.trim()).filter(Boolean),
            memberRecord: census ? { update: { firstName, lastName, contactEmail } } : undefined,
            receivedChangeLogs: { create: { adminId, adminEmail, changes: history } },
          },
        });
        if (patch.email || patch.isActive === false) await tx.passwordActivation.deleteMany({ where: { userId } });
      }
    }, { timeout: 20000 });
    return NextResponse.json({ ok: true });
  } catch (error) {
    const code = (error as { code?: string }).code;
    const message = error instanceof Conflict ? error.message :
      code === "P2002" ? "El correo o el nick ya están en uso." :
      code === "P2025" ? "La ficha ha cambiado. Recarga antes de editar." : null;
    return NextResponse.json({ error: "ID " + target + " · " + (message ?? "No se pudo guardar el lote.") },
      { status: message ? 409 : 500 });
  }
}
