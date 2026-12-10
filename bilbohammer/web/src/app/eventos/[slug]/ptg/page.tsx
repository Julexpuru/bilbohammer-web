import Link from "next/link";
import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { buildEventSlug, extractEventIdFromSlug } from "@/lib/events/slug";
import { ptgAccess } from "./access";

export const dynamic = "force-dynamic";
export default async function PtgPage({ params }: { params: { slug: string } }) {
  const eventId = extractEventIdFromSlug(params.slug);
  let access: Awaited<ReturnType<typeof ptgAccess>>;
  try { access = await ptgAccess(eventId); } catch { notFound(); }
  const slug = buildEventSlug(access.event.id, access.event.title);
  const registrations = await prisma.eventRegistration.findMany({ where: { eventId, ...(access.canManage ? {} : { userId: access.userId, status: { not: "CANCELLED" } }) }, orderBy: { playerName: "asc" }, select: { id: true, playerName: true, status: true, user: { select: { nick: true } } } });
  return <main className="container mx-auto max-w-4xl space-y-6 px-4 py-8"><Link className="underline" href={`/eventos/${slug}`}>Volver al evento</Link><h1 className="text-3xl font-semibold">Army roster</h1><Link className="inline-block rounded-xl border border-white/20 px-4 py-2 hover:bg-white/10" href={`/eventos/${slug}/ptg/partidas`}>Partidas narrativas</Link><p className="text-sm text-[var(--muted)]">{access.canManage ? "Selecciona un participante para consultar o editar su roster." : "Tu roster es privado. La organización también puede consultarlo y editarlo."}</p><div className="space-y-2">{registrations.map((r) => <Link className="block rounded-xl border border-white/10 p-4 hover:bg-white/10" key={r.id} href={`/eventos/${slug}/ptg/roster/${r.id}`}>{r.user?.nick || r.playerName}{r.status === "CANCELLED" && " · Inscripción cancelada"}</Link>)}</div></main>;
}
