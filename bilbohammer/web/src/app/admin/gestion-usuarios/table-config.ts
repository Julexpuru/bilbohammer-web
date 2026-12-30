import { membershipIssue } from "@/lib/membership";
import { isSystemAccount } from "@/constants/system-users";
import { inCustody, openLoss } from "@/lib/club-keys";
import type { KeyState } from "@prisma/client";

export const directorySelect = {
  clubKeys:{select:{reference:true,state:true}},
  id: true, email: true, name: true, nick: true, roles: true, etiquetas: true,
  avatarUrl: true, oauthAvatarUrl: true, image: true, passwordHash: true,
  isActive: true, lastLoginAt: true, createdAt: true, updatedAt: true,
  membershipSince: true, membershipUntil: true, memberRecord: true,
  memberships: { where: { voided: false }, select: { memberNumber: true, ended: true } },
  accounts: { where: { provider: "google" }, select: { provider: true } },
} as const;

export function serializeUsers(users: Record<string, unknown>[]) {
  return { rows: users.map(user => {
    const member = user.memberRecord as { memberNumber: number | null; firstName: string; lastName: string; contactEmail: string | null } | null;
    const value = (key: string) => {
      const field = user[key];
      return field instanceof Date ? field.toISOString() : Array.isArray(field) ? field.join(", ") : String(field ?? "");
    };
    const email = value("email");
    const periods = user.memberships as { memberNumber: number; ended: Date | null }[] | undefined;
    const current = periods?.find(m => !m.ended);
    const system = isSystemAccount(email);
    const keys = (user.clubKeys ?? []) as {reference:string;state:KeyState}[];
    return {
      keys: keys.filter(k => inCustody(k.state) || openLoss(k.state)),
      id: value("id"), name: value("name"), nick: value("nick"), email,
      avatar: value("avatarUrl") || value("oauthAvatarUrl") || value("image"),
      roles: value("roles"), etiquetas: value("etiquetas"), descripcion: value("descripcion"),
      isActive: !!user.isActive, system,
      former: !system && !member?.memberNumber && !!periods?.some(m => m.ended),
      issue: system ? "" : membershipIssue(value("roles").split(", "), member?.memberNumber ?? null,
        !!user.membershipUntil, periods ? current?.memberNumber ?? null : undefined),
      local: !!user.passwordHash,
      google: Array.isArray(user.accounts) && user.accounts.some(account => account.provider === "google"),
      lastLoginAt: value("lastLoginAt"), createdAt: value("createdAt"), updatedAt: value("updatedAt"),
      membershipSince: value("membershipSince"), membershipUntil: value("membershipUntil"),
      hasRecord: !!member, memberNumber: String(member?.memberNumber ?? ""),
      firstName: member?.firstName ?? "", lastName: member?.lastName ?? "",
      contactEmail: member?.contactEmail || email, shared: !member?.contactEmail,
    };
  }) };
}

export type Person = ReturnType<typeof serializeUsers>["rows"][number];
