import Link from "next/link";
import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { buildEventSlug, extractEventIdFromSlug } from "@/lib/events/slug";
import { ptgAccess } from "../../../access";
import { savePostBattle } from "../../../actions";

export const dynamic = "force-dynamic";
export default async function PostBattlePage({ params }: { params: { slug: string; battleId: string; registrationId: string } }) {
  const eventId = extractEventIdFromSlug(params.slug);
  let access: Awaited<ReturnType<typeof ptgAccess>>;
  try { access = await ptgAccess(eventId, params.registrationId); } catch { notFound(); }
  const battle = await prisma.ptgBattle.findFirst({ where: { id: params.battleId, eventId, OR: [{ playerRegistrationId: params.registrationId }, { rivalRegistrationId: params.registrationId }] }, select: { id: true, battlePlan: true, status: true } });
  if (!battle) notFound();
  const record = await prisma.ptgPostBattle.findUnique({ where: { battleId_registrationId: { battleId: battle.id, registrationId: params.registrationId } } });
  const data = (record?.data ?? {}) as Record<string, string>;
  const slug = buildEventSlug(eventId, access.event.title);
  return <main className="container mx-auto max-w-3xl space-y-6 px-4 py-8"><Link className="underline" href={`/eventos/${slug}/ptg/partidas`}>Volver a partidas</Link><h1 className="text-3xl font-semibold">Secuencia posterior · {access.registration?.playerName}</h1><p className="text-sm text-[var(--muted)]">{battle.battlePlan} · {battle.status === "APPROVED" ? "Partida aprobada" : battle.status === "REJECTED" ? "Partida rechazada" : "Partida pendiente"}. Este registro es privado y no modifica automáticamente el roster ni los puntos de gloria.</p><form action={savePostBattle} className="space-y-4 rounded-2xl border border-white/10 p-4"><input type="hidden" name="eventId" value={eventId} /><input type="hidden" name="slug" value={slug} /><input type="hidden" name="registrationId" value={params.registrationId} /><input type="hidden" name="battleId" value={battle.id} /><label className="block">Forma de registro<select name="mode" defaultValue={data.mode || "manual"} className="w-full rounded-xl bg-black/30 p-2"><option value="manual">Registrar lo resuelto en mesa</option><option value="assisted">Usar ayuda de cálculo de gloria en el roster</option></select></label>{([ ["rewards", "Recompensas elegidas"], ["glory", "Paso 1 · Gloria ganada y detalles"], ["renown", "Paso 2 · Renombre por unidad y tiradas"], ["management", "Paso 3 · Cambios de ejército y gasto"], ["injuries", "Paso 4 · Descanso, heridas, cicatrices y curación"] ] as const).map(([key, label]) => <label key={key} className="block">{label}<textarea className="w-full rounded-xl border border-white/15 bg-black/30 p-2" rows={4} maxLength={5000} name={key} defaultValue={data[key] ?? ""} /></label>)}<button className="rounded-xl border border-white/20 px-4 py-2">Guardar secuencia</button></form></main>;
}
