import Link from "next/link";
import { conditions, expansions, gloryHistory, netGlory, unitResult, type Aftermath, type PostEntry, type LegacyEntry } from "@/lib/events/ptg-aftermath";

export function SequenceDetails({ data }: { data: Aftermath }) {
  const name = (id: string) => data.units.find(u => u.id === id)?.name;
  const lines = [
    ["Recompensas", [data.rewardType, data.choice, data.rewards].filter(Boolean).join(" · ")],
    ["Gloria", [data.mode === "assisted" && `Rival: ${data.opponentPoints ?? "—"} pts`, data.mode === "assisted" && data.alive && "General vivo",
      data.mode === "assisted" && data.painted && "Pintado", data.bonus && `Extra: ${data.bonus} PG`, data.glory].filter(Boolean).join(" · ")],
    ["Renombre", data.renown],
    ["Expansión", data.expansion !== "none" && [expansions[data.expansion], data.purchase].filter(Boolean).join(" · ")],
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
        {u.favoured > 0 && " · Laureada"}{u.advancement && " · " + u.advancement}{u.scar && " · " + u.scar}
        {u.retire && " · Retirada (+" + u.points / 2 + " PG)"}</p>;
    })}
    {data.rituals.map((r, i) => r.hero && <p key={i}>Ritual de {name(r.hero)} · {r.roll === 1 ? "Fallido" : r.roll + " en " + name(r.target)}</p>)}
  </div>;
}

export default function GloryHistory({ entries, posts, slug, registrationId }: {
  entries: LegacyEntry[]; posts: PostEntry[]; slug: string; registrationId: string;
}) {
  const { balance, earned } = gloryHistory(entries, posts);
  return <section className="space-y-4">
    <h2 className="text-xl font-semibold">Puntos de gloria</h2>
    <p>Saldo disponible <strong>{balance} PG</strong> · Total ganado <strong>{earned} PG</strong></p>
    <p className="text-sm text-[var(--muted)]">Solo se suman las consecuencias confirmadas de partidas aprobadas y los movimientos anteriores.
      Puedes registrar o corregir los resultados en <Link className="underline" href={`/eventos/${slug}?tab=partidas`}>Partidas narrativas</Link>.</p>
    {!posts.length && !entries.length && <p>Todavía no hay movimientos.</p>}
    {posts.map(({ battleId, date, plan, data, totals }) => <details className="space-y-2 rounded-xl border border-white/10 p-3" key={battleId}>
      <summary className="cursor-pointer">{date} · {plan} · {totals ? (netGlory(totals) > 0 ? "+" : "") + netGlory(totals) + " PG" : "Sin confirmar"}</summary>
      {totals && <p>Ganados {totals.earned} · Recuperados {totals.refund} · Gastados {totals.spent}</p>}
      <SequenceDetails data={data} />
      <Link className="block text-sm underline" href={`/eventos/${slug}/ptg/partidas/${battleId}/${registrationId}`}>Ver secuencia de la partida</Link>
    </details>)}
    {!!entries.length && <h3 className="font-semibold">Movimientos anteriores</h3>}
    {entries.map((e, i) => <p key={i} className="border-t border-white/10 pt-2 text-sm">{e.createdAt.slice(0, 10)} · {e.concept} · {e.amount > 0 ? "+" : ""}{e.amount} PG{e.notes && " · " + e.notes}</p>)}
  </section>;
}
