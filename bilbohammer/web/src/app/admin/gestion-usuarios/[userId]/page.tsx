import { notFound } from "next/navigation";
import { auth } from "@/auth";
import { extractRoles } from "@/lib/roles";
import { isMailConfigured } from "@/lib/mailer";
import { ClubMail } from "../common";
import { prisma } from "@/lib/prisma";
import { keyManager } from "@/lib/club-key-service";
import { directorySelect, serializeUsers } from "../table-config";
import { Detail } from "../Detail";

export default async function PersonPage({ params, searchParams }: {
  params: { userId: string }; searchParams: { tab?: string };
}) {
  const session = await auth();
  if (!session?.user || !extractRoles(session).some(role => role === "ADMIN" || role === "JUNTA") || !await keyManager(prisma,Number(session.user.id))) {
    return <section className="card"><h1>Acceso restringido</h1></section>;
  }
  const id = Number(params.userId);
  if (!Number.isSafeInteger(id) || id < 1 || id > 2147483647) notFound();
  const person = await prisma.user.findUnique({
    where: { id },
    select: {
      ...directorySelect, descripcion: true, faccionesW40K: true, faccionesAoS: true, faccionesTOW: true,
      memberships: { orderBy: { id: "desc" }, include: { movements: {
        orderBy: { id: "desc" }, select: { id:true, actorId:true, action:true, recordedAt:true, effective:true,
          memberNumber:true, priorDate:true, priorNumber:true, detail:true, removed:true },
      } } },
      games: { select: { game: { select: { name: true } } } },
    },
  });
  if (!person) notFound();
  return <ClubMail available={isMailConfigured()}>
    <Detail key={id} p={serializeUsers([person]).rows[0]} self={Number(session.user.id) === id}
    isAdmin={extractRoles(session).includes("ADMIN")}
    periods={person.memberships.map(m => ({ ...m, started:m.started?.toISOString() ?? null, ended:m.ended?.toISOString() ?? null,
      movements:m.movements.map(item => ({ ...item, recordedAt:item.recordedAt.toISOString(),
        priorDate:item.priorDate?.toISOString() ?? null, effective:item.effective?.toISOString() ?? null })) }))}
    games={person.games.map(g => g.game.name)} factions={[...person.faccionesW40K,...person.faccionesAoS,...person.faccionesTOW]}
    initialTab={searchParams.tab ?? "resumen"} />
  </ClubMail>;
}
