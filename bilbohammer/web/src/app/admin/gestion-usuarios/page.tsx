import { auth } from "@/auth";
import { isMailConfigured } from "@/lib/mailer";
import { ClubMail } from "./common";
import { prisma } from "@/lib/prisma";
import { keyManager } from "@/lib/club-key-service";
import { extractRoles } from "@/lib/roles";
import { UserManagementView } from "./UserManagementView";
import { directorySelect, serializeUsers } from "./table-config";

export default async function GestionUsuariosPage() {
  const session = await auth();
  const roles = extractRoles(session);
  const canManage = roles.includes("ADMIN") || roles.includes("JUNTA");

  if (!session?.user || !canManage || !await keyManager(prisma,Number(session.user.id))) {
    return (
      <section className="card space-y-2">
        <h1 className="text-2xl font-semibold text-[var(--text)]">Acceso restringido</h1>
        <p className="text-sm text-[var(--muted)]">Necesitas permisos de administración del club para ver este panel.</p>
      </section>
    );
  }

  const users = await prisma.user.findMany({
    select: directorySelect,
    orderBy: { id: "asc" },
  });

  return <ClubMail available={isMailConfigured()}>
    <UserManagementView initialRows={serializeUsers(users).rows} />
  </ClubMail>;
}
