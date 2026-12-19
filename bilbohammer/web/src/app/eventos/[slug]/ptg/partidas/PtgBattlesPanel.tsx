import Link from "next/link";
import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { buildEventSlug, extractEventIdFromSlug } from "@/lib/events/slug";
import { ptgViewAccess } from "../access";
import { aftermathSchema, netGlory, recordedGlory } from "@/lib/events/ptg-aftermath";
import { SequenceDetails } from "../GloryHistory";
import { reviewBattle } from "../actions";

const field = "w-full rounded-xl border border-white/15 bg-black/30 px-3 py-2 text-sm";
const button = "rounded-xl border border-white/20 px-4 py-2 text-sm hover:bg-white/10";
const labels: Record<string, string> = { MAJOR_WIN: "Victoria mayor", MINOR_WIN: "Victoria menor", DRAW: "Empate", MINOR_LOSS: "Derrota menor", MAJOR_LOSS: "Derrota mayor" };

export default async function PtgBattlesPanel({ eventSlug }: { eventSlug: string }) {
  const eventId = extractEventIdFromSlug(eventSlug);
  let access: Awaited<ReturnType<typeof ptgViewAccess>>;
  try { access = await ptgViewAccess(eventId); } catch { notFound(); }
  const slug = buildEventSlug(access.event.id, access.event.title);
  const { own, shared, canManage } = access;
  const player = { select: { playerName: true, user: { select: { nick: true } } } };
  const battles = await prisma.ptgBattle.findMany({
    where: {
      eventId, ...(canManage ? {} : { OR: [
        ...(shared ? [{ status: "APPROVED" as const }] : []),
        ...(own ? [{ playerRegistrationId: own.id }, { rivalRegistrationId: own.id }] : []),
      ] }),
    },
    include: {
      player, rival: player,
      postBattle: {
        select: { registrationId: true, data: true },
        where: canManage ? {} : { OR: [
          ...(own ? [{ registrationId: own.id }] : []),
          ...(shared ? [{ battle: { status: "APPROVED" as const }, data: { path: ["confirmed"], equals: true } }] : []),
        ] },
      },
    },
    orderBy: { createdAt: "desc" },
  });
  if (access.canManage) battles.sort((a, b) => Number(b.status === "PENDING") - Number(a.status === "PENDING"));
  const hidden = <><input type="hidden" name="eventId" value={eventId} /><input type="hidden" name="slug" value={slug} /></>;
  return <section id="revisar-partidas" className="scroll-mt-24 space-y-3">
    <h2 className="text-xl font-semibold">{canManage ? "Historial y revisión" : "Historial de partidas"}</h2>
    <p className="text-sm text-[var(--muted)]">Las partidas aprobadas y sus consecuencias confirmadas están disponibles para quienes puedan ver el evento.
      {own && " Puedes anotar tus consecuencias y confirmarlas cuando se apruebe la partida."}</p>
    {!battles.length && <p>Todavía no hay partidas.</p>}
    {battles.map(battle => {
      const data = battle.data as { playerPoints?: number | null; rivalPoints?: number | null; notes?: string; rewards?: string };
      const playerName = battle.player.user?.nick?.trim() || battle.player.playerName;
      const rivalName = battle.rival.user?.nick?.trim() || battle.rival.playerName;
      const players = [[battle.playerRegistrationId, playerName], [battle.rivalRegistrationId, rivalName]];
      return <article className="space-y-3 rounded-2xl border border-white/10 p-4" key={battle.id}>
        <h3 className="font-semibold">{playerName} · {rivalName}</h3>
        <p className="text-sm">{battle.battlePlan} · {battle.playedAt.toISOString().slice(0, 10)} · {playerName}: {labels[battle.outcome]} · {battle.status === "APPROVED" ? "Aprobada" : battle.status === "REJECTED" ? "Rechazada" : "Pendiente"}</p>
        <p className="text-sm">Puntos de ejército: {data.playerPoints ?? "—"} / {data.rivalPoints ?? "—"}</p>
        {data.rewards && <p className="whitespace-pre-wrap text-sm">Recompensas: {data.rewards}</p>}
        {data.notes && <p className="whitespace-pre-wrap text-sm">{data.notes}</p>}
        {battle.status === "REJECTED" && battle.rejectionReason && <p className="text-sm">Motivo: {battle.rejectionReason}</p>}
        {players.map(([id, name]) => {
          const canEdit = canManage || id === own?.id;
          const post = battle.postBattle.find(p => p.registrationId === id);
          const totals = recordedGlory(post?.data, battle.status === "APPROVED");
          if (!canEdit && !totals) return null;
          return <div className="space-y-2 border-t border-white/10 pt-2" key={id}>
            {post && <details className="space-y-2">
              <summary className="cursor-pointer text-sm">{name} · {totals ? "Confirmada · " + netGlory(totals) + " PG" : "Sin contabilizar"}</summary>
              {totals && <p className="text-sm">Ganados {totals.earned} · Recuperados {totals.refund} · Gastados {totals.spent}</p>}
              <SequenceDetails data={aftermathSchema.parse(post.data)} />
            </details>}
            {canEdit && battle.status !== "REJECTED" && <Link href={`/eventos/${slug}/ptg/partidas/${battle.id}/${id}`} className={button + " inline-block"}>
              {post ? "Editar" : "Anotar"} consecuencias de {name}
            </Link>}
          </div>;
        })}
        {access.canManage && battle.status === "PENDING" && <form action={reviewBattle} className="flex flex-wrap gap-2">
          {hidden}<input type="hidden" name="battleId" value={battle.id} />
          <input className={field} name="reason" maxLength={3000} placeholder="Motivo si se rechaza (opcional)" />
          <button name="decision" value="APPROVED" className={button}>Aprobar</button>
          <button name="decision" value="REJECTED" className={button}>Rechazar</button>
        </form>}
      </article>;
    })}
  </section>;
}
