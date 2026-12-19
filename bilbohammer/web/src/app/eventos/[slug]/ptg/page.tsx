import Link from "next/link";
import { notFound } from "next/navigation";
import { Avatar } from "@/components/profile/Avatar";
import { ptgRosterSchema } from "@/lib/events/ptg-roster";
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
      ptgRoster: { select: { data: true } },
      narrativeGenerals: {
        where: { eventId, campaign: { showGenerals: true } },
        orderBy: [{ name: "asc" }, { id: "asc" }],
        select: { name: true, imageUrl: true },
      },
    },
  });
  const players = registrations.map(r => {
    const roster = ptgRosterSchema.safeParse(r.ptgRoster?.data).data;
    const generalName = roster?.units.find(unit => unit.role === "GENERAL")?.name.trim();
    const general = r.narrativeGenerals.find(g => generalName && g.name.trim().localeCompare(generalName, "es", { sensitivity: "base" }) === 0)
      ?? r.narrativeGenerals.find(g => g.imageUrl) ?? r.narrativeGenerals[0];
    return {
      id: r.id, name: r.user?.nick?.trim() || r.playerName, mine: r.id === own?.id,
      general, armyName: roster?.armyName.trim(), saved: Boolean(r.ptgRoster), status: r.status,
    };
  }).sort((a, b) => Number(b.mine) - Number(a.mine) || a.name.localeCompare(b.name, "es"));
  return <main className="container mx-auto max-w-4xl space-y-6 px-4 py-8">
    <Link className="underline" href={`/eventos/${slug}`}>Volver al evento</Link>
    <h1 className="text-3xl font-semibold">Army roster</h1>
    <Link className="inline-block rounded-xl border border-white/20 px-4 py-2 hover:bg-white/10" href={`/eventos/${slug}?tab=partidas`}>Partidas narrativas</Link>
    <p className="text-sm text-[var(--muted)]">Los rosters se abren en modo lectura. Cada jugador puede editar el suyo y la organización puede editar todos.</p>
    {!players.length && <p>Todavía no hay rosters guardados.</p>}
    <div className="space-y-2">{players.map(r =>
      <Link className="flex items-center gap-3 rounded-xl border border-white/10 p-3 hover:bg-white/10 sm:gap-4 sm:p-4" key={r.id} href={`/eventos/${slug}/ptg/roster/${r.id}`}>
        <div className="shrink-0" title={r.general?.name}>
          <Avatar avatarUrl={r.general?.imageUrl} displayName={r.general?.name || r.name} size={48} />
        </div>
        <div className="flex min-w-0 flex-1 flex-col gap-1 sm:flex-row sm:items-center sm:justify-between sm:gap-3">
          <div className="min-w-0 [overflow-wrap:anywhere]">
            <div className="font-semibold">{r.name}{r.mine && " · Tu roster"}</div>
            {r.saved && <div className="mt-0.5 text-sm text-[var(--muted)]">{r.armyName || "Ejército sin nombre"}</div>}
          </div>
          {r.status === "CANCELLED" ? <span className="shrink-0 text-sm">Inscripción cancelada</span> :
            !r.saved && <span className="shrink-0 text-sm text-[var(--muted)]">Sin guardar</span>}
        </div>
      </Link>
    )}</div>
  </main>;
}
