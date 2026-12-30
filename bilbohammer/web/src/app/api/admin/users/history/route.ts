import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import type { Session } from "next-auth";

export const runtime = "nodejs";

type AppSession =
  | (Session & {
      user?: Session["user"] & {
        roles?: string[] | null;
        rol?: string | null;
      };
    })
  | null;

function canManageUsers(session: AppSession): boolean {
  if (!session?.user) return false;
  const roles = Array.isArray(session.user.roles)
    ? session.user.roles
    : session.user.rol
    ? [session.user.rol]
    : [];
  return roles.includes("ADMIN") || roles.includes("JUNTA");
}

export async function GET(request: Request) {
  const session = (await auth()) as AppSession;
  if (!session?.user) {
    return NextResponse.json({ error: "No autorizado" }, { status: 401 });
  }
  if (!canManageUsers(session)) {
    return NextResponse.json({ error: "Permisos insuficientes" }, { status: 403 });
  }

  const params = new URL(request.url).searchParams;
  const userId = params.has("userId") ? Number(params.get("userId")) : undefined;
  const cursor = params.has("before") ? Number(params.get("before")) : undefined;
  if ([userId, cursor].some(id => id !== undefined && (!Number.isSafeInteger(id) || id < 1))) {
    return NextResponse.json({ error: "Identificador inválido." }, { status: 400 });
  }
  const entries = await prisma.userChangeLog.findMany({
    where: { userId, id: cursor ? { lt: cursor } : undefined },
    orderBy: { id: "desc" },
    take: params.get("preview") === "1" ? 3 : 100,
    include: {
      user: { select: { id: true, email: true, name: true, nick: true } },
      admin: { select: { id: true, email: true, name: true, nick: true } },
    },
  });

  const result = entries.map((entry) => ({
    id: entry.id,
    createdAt: entry.createdAt.toISOString(),
    userId: entry.userId,
    userLabel: entry.user?.nick ?? entry.user?.name ?? entry.user?.email ?? `Usuario ${entry.userId}`,
    adminId: entry.adminId,
    adminLabel:
      entry.admin?.nick ??
      entry.admin?.name ??
      entry.admin?.email ??
      entry.adminEmail ??
      "Administrador",
    changes: Array.isArray(entry.changes) ? entry.changes.flatMap(change => {
      if (!change || typeof change !== "object" || !("field" in change) || typeof change.field !== "string") return [];
      const { field } = change;
      if (["passwordHash", "email", "contactEmail", "firstName", "lastName", "descripcion", "membership", "membershipSince", "membershipUntil"].includes(field)) return [{ field }];
      if (!["name", "nick", "roles", "etiquetas", "admin", "junta", "redactor", "isActive"].includes(field)) return [];
      return [{ field, before: change.before, after: change.after }];
    }) : [],
  }));

  return NextResponse.json({ ok: true, entries: result });
}
