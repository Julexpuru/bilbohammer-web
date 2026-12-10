import Link from "next/link";
import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { buildEventSlug, extractEventIdFromSlug } from "@/lib/events/slug";
import { ptgAccess } from "../access";
import { reviewBattle } from "../actions";

const field = "w-full rounded-xl border border-white/15 bg-black/30 px-3 py-2 text-sm";
const button = "rounded-xl border border-white/20 px-4 py-2 text-sm hover:bg-white/10";
const labels: Record<string, string> = { MAJOR_WIN: "Victoria mayor", MINOR_WIN: "Victoria menor", DRAW: "Empate", MINOR_LOSS: "Derrota menor", MAJOR_LOSS: "Derrota mayor" };

export default async function PtgBattlesPanel({ eventSlug }: { eventSlug: string }) {
  const eventId = extractEventIdFromSlug(eventSlug);
  let access: Awaited<ReturnType<typeof ptgAccess>>;
  try { access = await ptgAccess(eventId); } catch { notFound(); }
  const slug = buildEventSlug(access.event.id, access.event.title);
  const registrations = await prisma.eventRegistration.findMany({ where: { eventId, status: { not: "CANCELLED" } }, orderBy: { playerName: "asc" }, select: { id: true, userId: true, playerName: true } });
  const own = registrations.find((r) => r.userId === access.userId);
  const battles = await prisma.ptgBattle.findMany({ where: { eventId, ...(access.canManage ? {} : { OR: [{ player: { userId: access.userId } }, { rival: { userId: access.userId } }] }) }, include: { player: { select: { playerName: true } }, rival: { select: { playerName: true } } }, orderBy: { createdAt: "desc" } });
  if (access.canManage) battles.sort((a, b) => Number(b.status === "PENDING") - Number(a.status === "PENDING"));
  const hidden = <><input type="hidden" name="eventId" value={eventId} /><input type="hidden" name="slug" value={slug} /></>;
  return <div className="space-y-6"><p className="text-sm text-[var(--muted)]">Se pueden repetir rivales y planes. La aprobación registra la partida; los cambios del roster se anotan por separado.</p>
    <section id="revisar-partidas" className="space-y-3 scroll-mt-24"><h2 className="text-xl font-semibold">Historial y revisión</h2>{battles.length === 0 && <p>Todavía no hay partidas.</p>}{battles.map((battle) => { const data = battle.data as { playerPoints?: number | null; rivalPoints?: number | null; notes?: string; rewards?: string }; return <article className="space-y-2 rounded-2xl border border-white/10 p-4" key={battle.id}><h3 className="font-semibold">{battle.player.playerName} · {battle.rival.playerName}</h3><p className="text-sm">{battle.battlePlan} · {battle.playedAt.toISOString().slice(0, 10)} · {labels[battle.outcome]} · {battle.status === "APPROVED" ? "Aprobada" : battle.status === "REJECTED" ? "Rechazada" : "Pendiente"}</p><p className="text-sm">Puntos de ejército: {data.playerPoints ?? "—"} / {data.rivalPoints ?? "—"}</p>{data.rewards && <p className="whitespace-pre-wrap text-sm">Recompensas: {data.rewards}</p>}{data.notes && <p className="whitespace-pre-wrap text-sm">{data.notes}</p>}{battle.rejectionReason && <p className="text-sm">Motivo: {battle.rejectionReason}</p>}<div className="flex flex-wrap gap-2">{[ [battle.playerRegistrationId, battle.player.playerName], [battle.rivalRegistrationId, battle.rival.playerName] ].filter(([id]) => access.canManage || id === own?.id).map(([id, name]) => <Link key={id} href={`/eventos/${slug}/ptg/partidas/${battle.id}/${id}`} className={button}>Secuencia de {name}</Link>)}</div>{access.canManage && battle.status === "PENDING" && <form action={reviewBattle} className="flex flex-wrap gap-2">{hidden}<input type="hidden" name="battleId" value={battle.id} /><input className={field} name="reason" maxLength={3000} placeholder="Motivo si se rechaza (opcional)" /><button name="decision" value="APPROVED" className={button}>Aprobar</button><button name="decision" value="REJECTED" className={button}>Rechazar</button></form>}</article>; })}</section>
  </div>;
}
