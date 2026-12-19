import Link from "next/link";
import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { buildEventSlug, extractEventIdFromSlug } from "@/lib/events/slug";
import { ptgRosterSchema } from "@/lib/events/ptg-roster";
import { ptgAccess } from "../../access";
import { FaccionesAoS } from "@prisma/client";
import { FACTIONS, enumFactionToUi } from "@/lib/games";
import { rosterHistory } from "../../history";
import RosterEditor from "../../RosterEditor";

export const dynamic = "force-dynamic";
export default async function RosterPage({ params }: { params: { slug: string; registrationId: string } }) {
  const eventId = extractEventIdFromSlug(params.slug);
  let access: Awaited<ReturnType<typeof ptgAccess>>;
  try { access = await ptgAccess(eventId, params.registrationId); } catch { notFound(); }
  const slug = buildEventSlug(access.event.id, access.event.title);
  const [roster, history] = await Promise.all([
    prisma.ptgRoster.findUnique({ where: { registrationId: params.registrationId } }),
    rosterHistory(eventId, params.registrationId),
  ]);
  if (roster && roster.eventId !== eventId) notFound();
  const factions = Object.values(FaccionesAoS).map(value =>
    FACTIONS.aos.find(f => f.id === enumFactionToUi("aos", value))?.name ?? value
  ).sort((a, b) => a.localeCompare(b, "es"));
  return <main className="container mx-auto max-w-4xl space-y-6 px-4 py-8">
    <Link className="underline" href={`/eventos/${slug}/ptg`}>Volver a rosters</Link>
    <h1 className="text-3xl font-semibold">Roster de {access.registration?.playerName}</h1>
    <RosterEditor key={params.registrationId} initial={roster ? ptgRosterSchema.parse(roster.data) : null}
      revision={roster?.revision ?? -1} {...history} factions={factions}
      eventId={eventId} registrationId={params.registrationId} slug={slug} />
  </main>;
}
