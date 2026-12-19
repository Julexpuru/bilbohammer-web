import Link from "next/link";
import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { buildEventSlug, extractEventIdFromSlug } from "@/lib/events/slug";
import { ptgViewAccess } from "./access";

export const dynamic = "force-dynamic";
export default async function PtgPage({ params }: { params: { slug: string } }) {
  const eventId = extractEventIdFromSlug(params.slug);
  let access: Awaited<ReturnType<typeof ptgViewAccess>>;
  try { access = await ptgViewAccess(eventId); } catch { notFound(); }
  const slug = buildEventSlug(access.event.id, access.event.title);
  const { own, canManage, shared } = access;
  const registrations = await prisma.eventRegistration.findMany({
    where: {
      eventId, ...(canManage ? {} : {
        status: { not: "CANCELLED" },
        OR: [...(own ? [{ id: own.id }] : []), ...(shared ? [{ ptgRoster: { is: { eventId } } }] : [])],
      }),
    },
    select: {
      id: true, playerName: true, status: true, user: { select: { nick: true } },
      ptgRoster: { select: { id: true } },
    },
  });
  const players = registrations.map(r => ({
    ...r, name: r.user?.nick?.trim() || r.playerName, mine: r.id === own?.id,
  })).sort((a, b) => Number(b.mine) - Number(a.mine) || a.name.localeCompare(b.name, "es"));
  return <main className="container mx-auto max-w-4xl space-y-6 px-4 py-8">
    <Link className="underline" href={`/eventos/${slug}`}>Volver al evento</Link>
    <h1 className="text-3xl font-semibold">Army roster</h1>
    <Link className="inline-block rounded-xl border border-white/20 px-4 py-2 hover:bg-white/10" href={`/eventos/${slug}?tab=partidas`}>Partidas narrativas</Link>
    <p className="text-sm text-[var(--muted)]">Los rosters se abren en modo lectura. Cada jugador puede editar el suyo y la organización puede editar todos.</p>
    {!players.length && <p>Todavía no hay rosters guardados.</p>}
    <div className="space-y-2">{players.map(r =>
      <Link className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-white/10 p-4 hover:bg-white/10" key={r.id} href={`/eventos/${slug}/ptg/roster/${r.id}`}>
        <span className="font-semibold [overflow-wrap:anywhere]">{r.name}{r.mine && " · Tu roster"}</span>
        {r.status === "CANCELLED" ? <span className="text-sm">Inscripción cancelada</span> :
          !r.ptgRoster && <span className="text-sm text-[var(--muted)]">Sin guardar</span>}
      </Link>
    )}</div>
  </main>;
}
