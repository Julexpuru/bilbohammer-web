import Link from "next/link";
import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { buildEventSlug, extractEventIdFromSlug } from "@/lib/events/slug";
import { ptgViewAccess } from "../access";
import { aftermathSchema, netGlory, recordedGlory } from "@/lib/events/ptg-aftermath";
import { SequenceDetails } from "../GloryHistory";
import ReviewForm from "./ReviewForm";
import BattleDetails from "./BattleDetails";
import ReportControls from "./ReportControls";
import BattleLore from "./BattleLore";
import { uploadTime } from "@/lib/events/ptg-progress";
import { reportVersion } from "../report";

const button = "inline-block rounded-xl border px-3 py-2 text-sm";
const nick = (p: { playerName: string; user: { nick: string | null } | null }) => p.user?.nick?.trim() || p.playerName;

export default async function PtgBattlesPanel({ eventSlug, ascending = false }: { eventSlug: string; ascending?: boolean }) {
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
        select: { registrationId: true, data: true, updatedAt: true },
        where: canManage ? {} : { OR: [
          ...(own ? [{ registrationId: own.id }] : []),
          ...(shared ? [{ battle: { status: "APPROVED" as const }, data: { path: ["confirmed"], equals: true } }] : []),
        ] },
      },
    },
    orderBy: [{ playedAt: "desc" }, { createdAt: "desc" }, { id: "desc" }],
  });
  const pending = battles.filter(b => b.status === "PENDING");
  const registrations = canManage && battles.length ? await prisma.eventRegistration.findMany({
    where: { eventId, status: { not: "CANCELLED" } },
    select: { id: true, ...player.select }, orderBy: { playerName: "asc" },
  }) : [];
  const info = (b: typeof battles[number]) => {
    const data = b.data as { playerPoints?: number; rivalPoints?: number; rewards?: string; notes?: string };
    const winner = b.outcome === "DRAW" ? "Empate" : nick(b.outcome.endsWith("_WIN") ? b.player : b.rival)
      + (b.outcome.startsWith("MAJOR") ? " · Mayor" : " · Menor");
    const description = [data.notes, data.rewards && "Recompensas · " + data.rewards].filter(s => s?.trim()).join("\n\n");
    return { data, winner, description, date: b.playedAt.toISOString().slice(0, 10), points: (data.playerPoints ?? "—") + " / " + (data.rivalPoints ?? "—") };
  };
  return <section id="historial-partidas" className="min-w-0 scroll-mt-24 space-y-3">
    <h2 className="text-xl font-semibold">Historial de partidas</h2>
    <p className="text-sm text-[var(--muted)]">Pulsa un nombre para consultar o anotar consecuencias. Solo se contabilizan al estar listas y la partida aprobada.</p>
    {!battles.length ? <p>Todavía no hay partidas.</p> : <div className="overflow-x-auto rounded-2xl border border-white/10">
      <table className="w-full text-left text-sm [&_td]:p-3 [&_th]:p-3">
        <thead className="bg-white/5 text-xs uppercase tracking-wider"><tr>
          <th scope="col" aria-sort={ascending ? "ascending" : "descending"}>
            <Link href={`/eventos/${slug}?tab=partidas&ordenFecha=${ascending ? "desc" : "asc"}#historial-partidas`}
              className="whitespace-nowrap hover:underline" aria-label={ascending ? "Fecha, mostrar recientes primero" : "Fecha, mostrar antiguas primero"}>
              Fecha {ascending ? "↑" : "↓"}
            </Link>
          </th>
          {["Mapa", "Jugador 1", "Jugador 2", "Puntos de ejército", "Ganador", "Descripción", "Estado"].map(h => <th scope="col" key={h}>{h}</th>)}
        </tr></thead>
        <tbody>{(ascending ? [...battles].reverse() : battles).map(b => {
          const { data, winner, date, points, description } = info(b);
          const version = canManage ? reportVersion(b) : "";
          const canWrite = canManage || own?.id === b.playerRegistrationId || own?.id === b.rivalRegistrationId;
          const approved = b.status === "APPROVED", rejected = b.status === "REJECTED";
          return <tr key={b.id} className="border-t border-white/10 hover:bg-white/5">
            <td className="whitespace-nowrap">
              <time dateTime={date}>{date}</time>
              <BattleDetails label="Ver partida" title={nick(b.player) + " · " + nick(b.rival)}
                className="mt-1 block text-sky-300 underline underline-offset-4 hover:text-sky-100">
                <div className="space-y-2 whitespace-normal [overflow-wrap:anywhere]">
                  <p>{date} · {b.battlePlan} · {approved ? "Aprobada" : rejected ? "Rechazada" : "Pendiente"}</p>
                  <p>Registrada el {uploadTime(b.createdAt)} (Madrid)</p>
                  <p>Jugador 1 · <strong>{nick(b.player)}</strong> · {data.playerPoints ?? "—"} pts</p>
                  <p>Jugador 2 · <strong>{nick(b.rival)}</strong> · {data.rivalPoints ?? "—"} pts</p>
                  <p>Resultado · <strong>{winner}</strong></p>
                  <p className="whitespace-pre-wrap">{description || "Sin descripción"}</p>
                  {rejected && b.rejectionReason && <p>Motivo del rechazo · {b.rejectionReason}</p>}
                  {canManage && <ReportControls key={version} version={version} eventId={eventId}
                    battleId={b.id} locked={!!b.postBattle.length} playedAt={date} battlePlan={b.battlePlan} outcome={b.outcome}
                    playerId={b.playerRegistrationId} rivalId={b.rivalRegistrationId}
                    players={[{ id: b.playerRegistrationId, name: nick(b.player) }, { id: b.rivalRegistrationId, name: nick(b.rival) },
                      ...registrations.filter(r => r.id !== b.playerRegistrationId && r.id !== b.rivalRegistrationId).map(r => ({ id: r.id, name: nick(r) }))]}
                    notes={data.notes} playerPoints={data.playerPoints} rivalPoints={data.rivalPoints} />}
                </div>
              </BattleDetails>
            </td><td>{b.battlePlan}</td>
            {[[b.playerRegistrationId, nick(b.player)], [b.rivalRegistrationId, nick(b.rival)]].map(([id, name]) => {
              const post = b.postBattle.find(p => p.registrationId === id);
              const ready = recordedGlory(post?.data, true);
              const editable = (canManage || id === own?.id) && !rejected;
              const style = button + " w-full min-w-24 text-center [overflow-wrap:anywhere] " + (ready ? "border-emerald-500/40 bg-emerald-800/35 text-emerald-100" : "border-red-500/40 bg-red-900/35 text-red-100");
              const label = <><strong>{name}</strong><span className="block text-xs">{ready ? approved ? netGlory(ready) + " PG" : rejected ? "Sin aplicar" : "Lista" : post ? "Borrador" : "Sin confirmar"}</span></>;
              return <td key={id}>{post ? <BattleDetails className={style} title={name + " · " + date} label={label}>
                {ready && approved && <p>Ganados {ready.earned} · Recuperados {ready.refund} · Gastados {ready.spent}</p>}
                <SequenceDetails data={aftermathSchema.parse(post.data)} />
                {editable && <Link className={button + " mt-4"} href={`/eventos/${slug}/ptg/partidas/${b.id}/${id}`}>Editar consecuencias</Link>}
              </BattleDetails> : editable ? <Link className={style} href={`/eventos/${slug}/ptg/partidas/${b.id}/${id}`}>{label}</Link>
                : <button disabled className={style}>{label}</button>}</td>;
            })}
            <td className="whitespace-nowrap">{points}</td><td>{winner}</td>
            <td>{description || canWrite ? <BattleDetails label={description ? "Ver descripción" : "Añadir relato"} title={b.battlePlan} className={button + " border-white/20 hover:bg-white/10"}>
              {canWrite ? <BattleLore eventId={eventId} battleId={b.id} notes={data.notes ?? ""} /> :
                <p className="whitespace-pre-wrap [overflow-wrap:anywhere]">{data.notes}</p>}
              {data.rewards && <p className="mt-4 whitespace-pre-wrap [overflow-wrap:anywhere]">Recompensas · {data.rewards}</p>}
            </BattleDetails> : <button disabled className={button + " border-gray-500/30 text-gray-500"}>Ver descripción</button>}</td>
            <td>{approved ? "Aprobada" : rejected ? "Rechazada" : "Pendiente"}
              {rejected && b.rejectionReason && <p className="text-xs [overflow-wrap:anywhere]">{b.rejectionReason}</p>}</td>
          </tr>;
        })}</tbody>
      </table>
    </div>}
    {canManage && <section id="revisar-partidas" className="scroll-mt-24 space-y-3 pt-5">
      <h2 className="text-xl font-semibold">Revisión de partidas · {pending.length} pendientes</h2>
      {pending.map(b => {
        const { winner, date, points, description } = info(b);
        return <article className="space-y-3 rounded-xl border border-amber-400/30 p-4 text-sm" key={b.id}>
          <h3 className="font-semibold">{nick(b.player)} · {nick(b.rival)} · {date}</h3>
          <p>Registrada el {uploadTime(b.createdAt)} (Madrid)</p>
          <p>{b.battlePlan} · {points} puntos · Resultado · {winner}</p>
          {description && <p className="max-h-48 overflow-y-auto whitespace-pre-wrap [overflow-wrap:anywhere]">{description}</p>}
          <ReviewForm eventId={eventId} battleId={b.id} slug={slug} version={reportVersion(b)} />
        </article>;
      })}
    </section>}
  </section>;
}
