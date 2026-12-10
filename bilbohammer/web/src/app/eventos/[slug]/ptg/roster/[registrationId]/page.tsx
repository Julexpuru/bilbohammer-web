import Link from "next/link";
import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { buildEventSlug, extractEventIdFromSlug } from "@/lib/events/slug";
import { ptgRosterSchema } from "@/lib/events/ptg-roster";
import { ptgAccess } from "../../access";
import RosterEditor from "../../RosterEditor";

export const dynamic = "force-dynamic";
export default async function RosterPage({ params }: { params: { slug: string; registrationId: string } }) {
  const eventId = extractEventIdFromSlug(params.slug);
  let access: Awaited<ReturnType<typeof ptgAccess>>;
  try { access = await ptgAccess(eventId, params.registrationId); } catch { notFound(); }
  const slug = buildEventSlug(access.event.id, access.event.title);
  const roster = await prisma.ptgRoster.findUnique({ where: { registrationId: params.registrationId }, include: { gloryEntries: { orderBy: [{ createdAt: "desc" }, { id: "desc" }] } } });
  if (roster && roster.eventId !== eventId) notFound();
  return <main className="container mx-auto max-w-4xl space-y-6 px-4 py-8"><Link className="underline" href={`/eventos/${slug}/ptg`}>Volver a rosters</Link><h1 className="text-3xl font-semibold">Roster de {access.registration?.playerName}</h1><RosterEditor key={roster?.revision ?? -1} initial={roster ? ptgRosterSchema.parse(roster.data) : null} revision={roster?.revision ?? -1} entries={(roster?.gloryEntries ?? []).map(({ id, amount, concept, notes, createdAt }) => ({ id, amount, concept, notes, createdAt: createdAt.toISOString() }))} eventId={eventId} registrationId={params.registrationId} slug={slug} /></main>;
}
