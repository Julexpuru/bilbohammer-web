import { isSystemAccount } from "@/constants/system-users";

export const directorySelect = {
  id: true, email: true, name: true, nick: true, roles: true, etiquetas: true,
  avatarUrl: true, oauthAvatarUrl: true, image: true, passwordHash: true,
  isActive: true, lastLoginAt: true, createdAt: true, updatedAt: true,
  membershipSince: true, membershipUntil: true, memberRecord: true,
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
    return {
      id: value("id"), name: value("name"), nick: value("nick"), email,
      avatar: value("avatarUrl") || value("oauthAvatarUrl") || value("image"),
      roles: value("roles"), etiquetas: value("etiquetas"), descripcion: value("descripcion"),
      isActive: !!user.isActive, system: isSystemAccount(email), local: !!user.passwordHash,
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
