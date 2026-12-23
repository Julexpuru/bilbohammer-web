import Link from "next/link";
import { notFound } from "next/navigation";
import { buildEventSlug, extractEventIdFromSlug } from "@/lib/events/slug";
import { ptgRosterSchema } from "@/lib/events/ptg-roster";
import { ptgRosterView } from "../../access";
import { FaccionesAoS } from "@prisma/client";
import { FACTIONS, enumFactionToUi } from "@/lib/games";
import { rosterHistory } from "../../history";
import { confirmedPosts, progressUnit } from "@/lib/events/ptg-progress";
import RosterEditor from "../../RosterEditor";

export const dynamic = "force-dynamic";
export default async function RosterPage({ params }: { params: { slug: string; registrationId: string } }) {
  const eventId = extractEventIdFromSlug(params.slug);
  let access: Awaited<ReturnType<typeof ptgRosterView>>;
  try { access = await ptgRosterView(eventId, params.registrationId); } catch { notFound(); }
  const slug = buildEventSlug(access.event.id, access.event.title);
  const { canEdit, roster } = access;
  const { entries, posts } = await rosterHistory(eventId, params.registrationId);
  const army = roster ? ptgRosterSchema.parse(roster.data) : null;
  const history = confirmedPosts(posts);
  if (army) army.units = army.units.map(u => progressUnit(u, history, history));
  const factions = Object.values(FaccionesAoS).map(value =>
    FACTIONS.aos.find(f => f.id === enumFactionToUi("aos", value))?.name ?? value
  ).sort((a, b) => a.localeCompare(b, "es"));
  return <main className="container mx-auto max-w-4xl space-y-6 px-4 py-8">
    <Link className="underline" href={`/eventos/${slug}/ptg`}>Volver a rosters</Link>
    <h1 className="text-3xl font-semibold">Roster de {access.name}</h1>
    <RosterEditor key={`${params.registrationId}-${canEdit}`} canEdit={canEdit} initial={army}
      revision={roster?.revision ?? -1} entries={entries} posts={canEdit ? posts : posts.filter(post => post.totals != null)}
      factions={canEdit ? factions : []}
      eventId={eventId} registrationId={params.registrationId} slug={slug} />
  </main>;
}
