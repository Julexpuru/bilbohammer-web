"use client";

import { useEffect, useId, useRef, useState, type PointerEvent } from "react";
import { useRouter } from "next/navigation";
import { Avatar } from "@/components/profile/Avatar";
import { plans, routes, type PlanId } from "@/lib/events/ptg-map";
import { movePtgGeneral } from "./map-actions";
import styles from "./PtgMap.module.css";

type General = {
  id: string; name: string; imageUrl: string | null; node: string | null;
  mine: boolean; movable: boolean; unlocked: PlanId[];
};
type Props = { eventId: string; generals: General[]; canManage: boolean; unmatched: string[] };
const button = "rounded-xl border border-white/20 px-3 py-2 text-sm hover:bg-white/10 disabled:opacity-50";
const label = (id: string | null) => plans.find(p => p.id === id)?.name ?? "Sin situar";
function planAt(x: number, y: number) {
  const id = document.elementFromPoint(x, y)?.closest<HTMLElement>("[data-plan]")?.dataset.plan;
  return plans.find(p => p.id === id)?.id;
}

function edgeSpeed(position: number, min: number, max: number) {
  const edge = 44;
  if (position < min - edge || position > max + edge) return 0;
  if (position < min + edge) return -Math.min(12, (min + edge - position) / 4);
  if (position > max - edge) return Math.min(12, (position - max + edge) / 4);
  return 0;
}

export default function PtgMap({ eventId, generals, canManage, unmatched }: Props) {
  const router = useRouter();
  const uid = useId().replace(/:/g, "");
  const [picked, pick] = useState(generals.find(g => g.mine)?.id ?? "");
  const [rival, compare] = useState("");
  const [detail, inspect] = useState<PlanId | null>(null);
  const [busy, setBusy] = useState(false);
  const [notice, notify] = useState("");
  const [drag, setDrag] = useState<{ general: General; x: number; y: number; over?: PlanId } | null>(null);
  const board = useRef<HTMLDivElement>(null);
  const suppressClick = useRef(false);
  const start = useRef<{ id: number; x: number; y: number } | null>(null);
  const selected = generals.find(g => g.id === picked);
  const opponent = generals.find(g => g.id === rival && g.id !== picked);
  const available = (id: PlanId) => !selected || (selected.unlocked.includes(id) && (!opponent || opponent.unlocked.includes(id)));
  const marked = (id: PlanId) => drag ? drag.general.unlocked.includes(id) : available(id);
  const occupants = (id: PlanId | null) => generals.filter(g => g.node === id);
  const [compact, toggle] = useState(false);
  const nodeHeight = (id: PlanId) => 56 + Math.ceil(occupants(id).length / 4) * 46;
  const rows = [0, 1, 2, 3, 4, 5].map(row => Math.max(...plans.filter(p => p.row === row).map(p => nodeHeight(p.id))));
  const top = (row: number) => 26 + rows.slice(0, row).reduce((sum, h) => sum + h + 62, 0);
  const height = top(rows.length) - 36;
  const nodes = plans.map(p => ({ ...p, top: top(p.row) + (rows[p.row] - nodeHeight(p.id)) / 2, height: nodeHeight(p.id) }));
  const current = plans.find(p => p.id === detail);

  // Mantener la captura del retrato al alcanzar un destino que queda fuera de pantalla.
  useEffect(() => {
    const viewport = board.current;
    if (!drag || !viewport) return;
    const { x, y } = drag;
    let frame: number;
    function scroll() {
      if (!viewport) return;
      const rect = viewport.getBoundingClientRect();
      const dx = !compact && y >= rect.top && y <= rect.bottom ? edgeSpeed(x, rect.left, rect.right) : 0;
      const dy = edgeSpeed(y, 0, window.innerHeight);
      if (!dx && !dy) return;
      const left = viewport.scrollLeft, top = window.scrollY;
      if (dx) viewport.scrollLeft += dx;
      if (dy) window.scrollBy({ top: dy, behavior: "instant" });
      if (left === viewport.scrollLeft && top === window.scrollY) return;
      const over = planAt(x, y);
      setDrag(previous => previous && previous.over !== over ? { ...previous, over } : previous);
      frame = requestAnimationFrame(scroll);
    }
    frame = requestAnimationFrame(scroll);
    return () => cancelAnimationFrame(frame);
  }, [drag, compact]);

  function choose(id: string) {
    pick(id);
    if (!id || id === rival) compare("");
    inspect(null);
    notify("");
  }

  async function move(g: General, to: PlanId | null) {
    if (busy || !g.movable || g.node === to) return;
    if (to && !g.unlocked.includes(to)) {
      if (!canManage) return notify("Este plan todavía no está desbloqueado.");
      if (!window.confirm("Este plan sigue bloqueado. ¿Corregir la posición sin desbloquearlo?")) return;
    }
    setBusy(true);
    notify("Guardando posición…");
    try {
      const error = await movePtgGeneral(eventId, g.id, g.node, to);
      notify(error ?? `${g.name} · ${label(to)}`);
      router.refresh();
    } catch { notify("No se pudo mover el general. Revisa tu sesión y vuelve a intentarlo."); }
    finally { setBusy(false); }
  }

  function pointerDown(e: PointerEvent<HTMLButtonElement>, g: General) {
    suppressClick.current = false;
    if (!g.movable || busy || e.button !== 0 || !e.isPrimary) return;
    start.current = { id: e.pointerId, x: e.clientX, y: e.clientY };
    e.currentTarget.setPointerCapture(e.pointerId);
  }
  function pointerMove(e: PointerEvent<HTMLButtonElement>, g: General) {
    const origin = start.current;
    if (!origin || origin.id !== e.pointerId) return;
    if (!drag && Math.hypot(e.clientX - origin.x, e.clientY - origin.y) < 6) return;
    const over = planAt(e.clientX, e.clientY);
    setDrag({ general: g, x: e.clientX, y: e.clientY, over });
  }
  function release() { start.current = null; setDrag(null); }
  function portrait(g: General) {
    return <button key={g.id} type="button" className={styles.portrait} aria-pressed={g.id === picked}
      aria-label={g.name + " · " + label(g.node) + (g.movable ? " · Puedes moverlo" : " · Solo consulta")} title={g.name} disabled={busy}
      draggable={false} data-movable={g.movable} data-dragging={drag?.general.id === g.id}
      onClick={e => { if (!suppressClick.current || !e.detail) choose(g.id); }} onPointerDown={e => pointerDown(e, g)} onPointerMove={e => pointerMove(e, g)}
      onPointerCancel={release} onLostPointerCapture={release} onPointerUp={e => {
        const origin = start.current;
        if (origin?.id !== e.pointerId) return;
        const to = planAt(e.clientX, e.clientY);
        release();
        if (drag || Math.hypot(e.clientX - origin.x, e.clientY - origin.y) >= 6) {
          suppressClick.current = true;
          choose(g.id);
          if (to) void move(g, to);
          else notify("Suelta la ficha sobre un plan de batalla para moverla.");
        }
      }}>
      <Avatar size={38} displayName={g.name} avatarUrl={g.imageUrl} />
      {g.movable && <span className={styles.handle} aria-hidden="true">✥</span>}
    </button>;
  }
  return <div className="min-w-0 space-y-4">
    <p className="text-sm text-[var(--muted)]">Elige un general para ver sus planes disponibles. Añade un rival para ver los que ambos podéis jugar.
      {generals.some(g => g.movable) && " Puedes arrastrar las fichas marcadas con ✥ desde cualquier nodo o elegir un destino y pulsar «Situar aquí»."}</p>
    <div className="grid gap-3 sm:grid-cols-2">
      <label className="min-w-0 text-sm">General
        <select aria-label="General" className="mt-1 w-full rounded-xl border border-white/20 bg-[var(--card)] p-2" value={selected?.id ?? ""} onChange={e => choose(e.target.value)}>
          <option value="">Todos los generales</option>
          {generals.map(g => <option key={g.id} value={g.id}>{g.name}{g.mine ? " · Tu general" : ""}</option>)}
        </select>
      </label>
      <label className="min-w-0 text-sm">Rival
        <select aria-label="Rival" disabled={!selected} className="mt-1 w-full rounded-xl border border-white/20 bg-[var(--card)] p-2 disabled:opacity-60" value={opponent?.id ?? ""} onChange={e => compare(e.target.value)}>
          <option value="">Sin comparar</option>
          {generals.filter(g => g !== selected).map(g => <option key={g.id} value={g.id}>{g.name}</option>)}
        </select>
      </label>
    </div>
    {selected && <div className="space-y-2 text-sm [overflow-wrap:anywhere]">
      <p><strong>{selected.name}</strong> · {label(selected.node)}{!selected.movable && " · Solo consulta"}</p>
      <p>{opponent ? "Planes en común" : "Planes disponibles"} · {plans.filter(p => available(p.id)).map(p => p.name).join(" · ")}</p>
      {selected.movable && <div className="flex flex-wrap items-center gap-2">
        <select aria-label="Destino del general" className="max-w-full rounded-xl border border-white/20 bg-[var(--card)] p-2" value={detail ?? ""} onChange={e => inspect((e.target.value || null) as PlanId | null)}>
          <option value="">Elegir destino</option>
          {plans.filter(p => canManage || selected.unlocked.includes(p.id)).map(p => <option key={p.id} value={p.id}>{p.name}{!selected.unlocked.includes(p.id) ? " · Bloqueado" : ""}</option>)}
        </select>
        <button type="button" className={button} disabled={busy || !detail || selected.node === detail || (!canManage && !selected.unlocked.includes(detail))} onClick={() => void move(selected, detail)}>Situar aquí</button>
        {selected.node && <button type="button" className={button} disabled={busy} onClick={() => void move(selected, null)}>Quitar del mapa</button>}
      </div>}
    </div>}
    {!!occupants(null).length && <div className="flex flex-wrap items-center gap-2 rounded-xl border border-white/10 p-3">
      <span className="mr-2 text-sm">Sin situar</span>{occupants(null).map(portrait)}
    </div>}
    {!generals.length && <p className="text-sm">Todavía no hay generales en esta campaña.</p>}
    {!!unmatched.length && <p className="text-sm text-amber-300">Hay planes sin identificar en partidas aprobadas. Revisa estos nombres con la organización · {unmatched.join(" · ")}</p>}
    <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
      <span className="flex items-center gap-2"><span className="w-8 border-t-2 border-[#b39847]" />Senda de Thyria · Jugar</span>
      <span className="flex items-center gap-2"><span className="w-8 border-t-2 border-dashed border-red-500" />Camino oculto · Ganar</span>
      <button type="button" className={button} onClick={() => toggle(!compact)}>{compact ? "Ver diagrama" : "Ver lista"}</button>
    </div>
    <div role="status" className="sticky top-2 z-20 rounded-lg bg-[var(--card)] text-sm empty:hidden">{notice}</div>
    <div ref={board} className={compact ? "space-y-2" : styles.window} aria-label="Sendas de Thyria">
      <div className={compact ? "space-y-2" : styles.sheet} style={compact ? undefined : { height }}>
        {!compact && <svg aria-hidden="true" className={styles.routes} viewBox={`0 0 1000 ${height}`} preserveAspectRatio="none">
          <defs>{["#645017", "#a32226"].map((color, i) =>
            <marker key={color} id={uid + i} markerWidth="7" markerHeight="7" refX="6" refY="3" orient="auto-start-reverse">
              <path d="M0 0 L6 3 L0 6 L1.6 3 Z" fill={color} />
            </marker>)}</defs>
          {routes.map(({ from, to, victory, both }) => {
            const a = nodes.find(n => n.id === from)!, b = nodes.find(n => n.id === to)!;
            const x1 = a.x + (both ? 146 : Math.sign(b.x - a.x) * 46);
            const x2 = b.x - (both ? 146 : Math.sign(b.x - a.x) * (Math.abs(b.x - a.x) > 400 ? 94 : 38));
            const y1 = a.top + (both ? a.height / 2 : a.height + 2);
            const y2 = b.top + (both ? b.height / 2 : -2);
            const marker = `url(#${uid}${victory ? 1 : 0})`;
            return <g key={from + to} stroke={victory ? "#a32226" : "#645017"} strokeWidth={2.6}>
              <line x1={x1} x2={x2} y1={y1} y2={y2} strokeDasharray={victory ? "7 4" : undefined} markerEnd={marker} markerStart={both ? marker : undefined} />
              {(victory ? [.24, .38, .62, .76] : [.3, .7]).map(t =>
                <circle key={t} cx={x1 + (x2 - x1) * t} cy={y1 + (y2 - y1) * t} r={4.5} fill="#efe2be" />)}
            </g>;
          })}
        </svg>}
        {nodes.map(node => {
          const members = occupants(node.id);
          return <div key={node.id} data-plan={node.id} data-compact={compact} data-active={drag ? drag.over === node.id : detail === node.id}
            data-drop={drag && node.id !== drag.general.node ? (marked(node.id) ? "open" : canManage ? "override" : "locked") : undefined}
            className={styles.node} style={compact ? undefined : { position: "absolute", left: node.x / 10 + "%", top: node.top, width: "28%", height: node.height, transform: "translateX(-50%)" }}>
            <button type="button" className={styles.title} aria-pressed={detail === node.id} onClick={() => inspect(node.id)}>
              {node.name}
              {(selected || drag) && <span aria-label={marked(node.id) ? "Disponible" : "Bloqueado"}>{marked(node.id) ? "✓" : "–"}</span>}
            </button>
            {!!members.length && <div className={styles.troops}>{members.map(portrait)}</div>}
            {compact && <p className="px-3 pb-2 text-xs [overflow-wrap:anywhere]">{members.map(g => g.name).join(" · ")}</p>}
            {detail === node.id && selected?.movable && selected.node !== node.id &&
              <button type="button" className={styles.place} disabled={busy || (!canManage && !selected.unlocked.includes(node.id))} onClick={() => void move(selected, node.id)}>
                {canManage || selected.unlocked.includes(node.id) ? "Situar aquí" : "Plan bloqueado"}
              </button>}
          </div>;
        })}
      </div>
    </div>
    {current && <section className="space-y-2 rounded-xl border border-white/15 p-4 text-sm [overflow-wrap:anywhere]">
      <h3 className="text-lg font-semibold">{current.name}</h3>
      <p>Generales · {occupants(current.id).map(g => g.name).join(" · ") || "Ninguno"}</p>
      {routes.filter(r => r.from === current.id || (r.both && r.to === current.id)).map(r =>
        <p key={r.from + r.to}>{r.victory ? "Al ganar" : "Al jugar"} → {label(r.from === current.id ? r.to : r.from)}</p>)}
      {current.id === "purity" && <p>Ganar este plan da la victoria en la campaña.</p>}
    </section>}
    {drag && <div className={styles.ghost} style={{ left: drag.x, top: drag.y }}>
      <Avatar size={48} displayName={drag.general.name} avatarUrl={drag.general.imageUrl} />
      {drag.over && drag.over !== drag.general.node && <span>
        {marked(drag.over) ? "Soltar aquí" : canManage ? "Corregir posición" : "Plan bloqueado"}
      </span>}
    </div>}
  </div>;
}
