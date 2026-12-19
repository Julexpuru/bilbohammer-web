import Link from "next/link";
import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { buildEventSlug, extractEventIdFromSlug } from "@/lib/events/slug";
import { ptgAccess } from "../../../access";
import { ptgRosterSchema } from "@/lib/events/ptg-roster";
import { gloryHistory, perspective, startAftermath } from "@/lib/events/ptg-aftermath";
import { rosterHistory } from "../../../history";
import AftermathEditor from "../../AftermathEditor";

export const dynamic = "force-dynamic";
export default async function PostBattlePage({ params }: { params: { slug: string; battleId: string; registrationId: string } }) {
  const eventId = extractEventIdFromSlug(params.slug);
  let access: Awaited<ReturnType<typeof ptgAccess>>;
  try { access = await ptgAccess(eventId, params.registrationId); } catch { notFound(); }
  const registrationId = params.registrationId;
  const battle = await prisma.ptgBattle.findFirst({
    where: { id: params.battleId, eventId, OR: [{ playerRegistrationId: registrationId }, { rivalRegistrationId: registrationId }] },
  });
  if (!battle) notFound();
  const [record, roster, history] = await Promise.all([
    prisma.ptgPostBattle.findUnique({ where: { battleId_registrationId: { battleId: battle.id, registrationId } } }),
    prisma.ptgRoster.findFirst({ where: { registrationId, eventId }, select: { data: true } }),
    rosterHistory(eventId, registrationId),
  ]);
  const { balance } = gloryHistory(history.entries, history.posts.filter(p => p.battleId !== battle.id));
  const army = roster && ptgRosterSchema.parse(roster.data);
  const { points, victory } = perspective(battle, registrationId);
  const initial = startAftermath(record?.data, army?.units ?? [], points);
  const slug = buildEventSlug(eventId, access.event.title);
  return <main className="container mx-auto max-w-3xl space-y-5 px-4 py-8">
    <Link className="underline" href={`/eventos/${slug}?tab=partidas#revisar-partidas`}>Volver a partidas</Link>
    <h1 className="text-2xl font-semibold">Consecuencias de {access.registration?.playerName}</h1>
    <p>{battle.battlePlan} · {battle.playedAt.toISOString().slice(0, 10)} · {battle.status === "APPROVED" ? "Aprobada" : battle.status === "PENDING" ? "Pendiente" : "Rechazada"}</p>
    <AftermathEditor key={battle.id + registrationId} {...{ initial, eventId, registrationId, balance, victory, points }}
      faction={army?.faction ?? ""} battleId={battle.id} status={battle.status} plan={battle.battlePlan}
      revision={record?.updatedAt.toISOString() ?? ""} confirmed={Boolean((record?.data as { confirmed?: boolean })?.confirmed)} />
    <Link className="block underline" href={`/eventos/${slug}/ptg/roster/${registrationId}`}>Ir al roster</Link>
  </main>;
}
