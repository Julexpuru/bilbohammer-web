import type { Session } from "next-auth";

export function extractRoles(session: Session | null | undefined): string[] {
  const rawRoles = Array.isArray((session?.user as any)?.roles)
    ? ((session?.user as any).roles as string[])
    : [];
  const mainRole = (session?.user as any)?.rol as string | undefined;
  const list = rawRoles.map((role) => String(role).toUpperCase());
  if (mainRole) {
    list.push(String(mainRole).toUpperCase());
  }
  return Array.from(new Set(list));
}
