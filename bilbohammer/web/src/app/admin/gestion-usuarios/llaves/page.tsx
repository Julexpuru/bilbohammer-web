import { auth } from "@/lib/auth";
import { extractRoles } from "@/lib/roles";
import { keyManager } from "@/lib/club-key-service";
import { prisma } from "@/lib/prisma";
import { KeyPanel } from "../KeyPanel";
import "../users.css";

export default async function KeysPage() {
  const session = await auth();
  if (!session?.user || !extractRoles(session).some(role => role === "ADMIN" || role === "JUNTA") ||
    !await keyManager(prisma,Number(session.user.id))) return <section className="card">Acceso restringido</section>;
  return <main className="people"><KeyPanel /></main>;
}
