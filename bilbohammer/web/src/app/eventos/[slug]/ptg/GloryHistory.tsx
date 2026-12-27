import { timeline, uploadTime } from "@/lib/events/ptg-progress";
import Link from "next/link";
import { conditions, expansions, gloryHistory, unitResult, type Aftermath, type PostEntry, type LegacyEntry } from "@/lib/events/ptg-aftermath";

export function SequenceDetails({ data }: { data: Aftermath }) {
  const name = (id: string) => data.units.find(u => u.id === id)?.name;
  const lines = [
    ["Recompensas", [data.rewardType, data.choice, data.rewards].filter(Boolean).join(" · ")],
    ["Gloria", [
      data.mode === "manual" ? `En mesa: ${data.manual} PG` : `Rival: ${data.opponentPoints ?? "—"} pts`,
      data.mode === "assisted" && data.alive && "General vivo", data.mode === "assisted" && data.painted && "Pintado",
      data.bonus && `Extra: ${data.bonus} PG`, data.refund && `Reintegro manual: ${data.refund} PG`, data.glory,
    ].filter(Boolean).join(" · ")],
    ["Renombre", data.renown],
    ["Expansión", data.expansion !== "none" && [expansions[data.expansion], data.purchase, data.cost + " PG"].filter(Boolean).join(" · ")],
    ["Ascenso", data.promotion], ["Nuevo general", data.replacement && data.replacement + " · " + data.generalWounds + " heridas al anterior"],
    ["Cambio de sendero", data.pathChange], ["Mejoras", data.enhancements],
    ["Gestión", data.management], ["Heridas y cicatrices", data.injuries],
  ];
  return <div className="space-y-2 whitespace-pre-wrap text-sm [overflow-wrap:anywhere]">
    {lines.map(([k, v]) => v ? <p key={String(k)}><strong>{k}</strong> · {v}</p> : null)}
    {data.units.map(u => {
      if (u.condition === "absent" && !u.retire && !u.advancement && !u.scar) return null;
      const result = unitResult(u, data);
      return <p key={u.id}>{u.name} · {conditions[u.condition]} · +{result.gain} PR · {result.rank} · {result.wounds} heridas
        {u.survival > 0 && " · Supervivencia D3: " + u.survival}
        {u.favoured > 0 && " · Laureada D6: " + u.favoured}
        {u.bonus > 0 && " · Bonificación: " + u.bonus + " PR"}
        {u.injuries > 0 && " · Heridas D3: " + u.injuries}
        {u.rest > 0 && " · Descanso D6: " + u.rest}
        {u.contamination && " · Contaminación"}
        {u.advancement && " · " + u.advancement}{u.scar && " · " + u.scar}
        {u.retire && " · Retirada (+" + u.points / 2 + " PG)"}</p>;
    })}
    {data.rituals.map((r, i) => r.hero && <p key={i}>Ritual de {name(r.hero)} · {r.roll === 1 ? "Fallido" : r.roll + " en " + name(r.target)}</p>)}
  </div>;
}

export default function GloryHistory({ entries, posts, slug, registrationId, canEdit }: {
  entries: LegacyEntry[]; posts: PostEntry[]; slug: string; registrationId: string; canEdit: boolean;
}) {
  const { balance, earned } = gloryHistory(entries, posts);
  return <section className="space-y-4">
    <h2 className="text-xl font-semibold">Puntos de gloria</h2>
    <p>Saldo disponible <strong>{balance} PG</strong> · Total ganado <strong>{earned} PG</strong></p>
    <p className="text-sm text-[var(--muted)]">Solo se suman las consecuencias confirmadas de partidas aprobadas y los movimientos anteriores.
      {" "}<Link className="underline" href={`/eventos/${slug}?tab=partidas`}>Ver partidas narrativas</Link>.</p>
    {!posts.length && !entries.length && <p>Todavía no hay movimientos.</p>}
    {timeline(entries, posts).map(({ key, amount, balance, post, entry }) => {
      const movement = (amount > 0 ? "+" : "") + amount + " PG · Saldo " + balance + " PG";
      if (entry) return <p key={key} className="border-t border-white/10 pt-2 text-sm">{entry.createdAt.slice(0, 10)} · {entry.concept} · {movement}{entry.notes && " · " + entry.notes}</p>;
      const { totals, plan, date, data, battleId } = post;
      return <details className="space-y-2 rounded-xl border border-white/10 p-3" key={key}>
        <summary className="cursor-pointer">{date} · {plan} · {totals ? movement : "Borrador sin contabilizar"}</summary>
        <p className="text-sm">Registrada el {uploadTime(post.createdAt)} (Madrid)</p>
        {totals && <p>Ganados {totals.earned} · Recuperados {totals.refund} · Gastados {totals.spent}</p>}
        <SequenceDetails data={data} />
        {canEdit && <Link className="block text-sm underline" href={`/eventos/${slug}/ptg/partidas/${battleId}/${registrationId}`}>Editar consecuencias de la partida</Link>}
      </details>;
    })}
  </section>;
}
