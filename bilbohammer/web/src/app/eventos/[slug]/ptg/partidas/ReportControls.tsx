"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { battlePlans } from "@/lib/events/ptg-catalog";
import { changeBattle } from "../report-actions";

const field = "mt-1 block w-full min-w-0 rounded-xl border border-white/20 bg-slate-900 p-2 disabled:opacity-70";
const button = "rounded-xl border border-white/20 px-3 py-2 hover:bg-white/10";
const outcomes = [["MAJOR_WIN", "Victoria mayor"], ["MINOR_WIN", "Victoria menor"], ["DRAW", "Empate"], ["MINOR_LOSS", "Derrota menor"], ["MAJOR_LOSS", "Derrota mayor"]];

type Props = {
  eventId: string; battleId: string; version: string; locked: boolean;
  players: { id: string; name: string }[]; playerId: string; rivalId: string;
  playedAt: string; battlePlan: string; outcome: string; notes?: string;
  playerPoints?: number | null; rivalPoints?: number | null;
};

export default function ReportControls(p: Props) {
  const [mode, setMode] = useState<"edit" | "delete" | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const router = useRouter();
  if (!mode) return <div className="mt-5 flex flex-wrap gap-3 border-t border-white/15 pt-4">
    <button className={button} onClick={() => setMode("edit")}>Corregir partida</button>
    <button className={button + " text-red-300"} onClick={() => setMode("delete")}>Eliminar partida</button>
  </div>;
  return <form className="mt-5 space-y-4 border-t border-white/15 pt-4" onSubmit={async e => {
    e.preventDefault();
    const dialog = e.currentTarget.closest("dialog");
    const form = new FormData(e.currentTarget);
    for (const k of ["eventId", "battleId", "version"] as const) form.set(k, p[k]);
    form.set("action", mode);
    if (p.locked) { form.set("playerId", p.playerId); form.set("rivalId", p.rivalId); }
    setBusy(true); setError("");
    try {
      const result = await changeBattle(form);
      if (result.error) return setError(result.error);
      dialog?.close(); setMode(null); router.refresh();
    } catch { setError("No se pudo completar la operación. Recarga para comprobar el estado."); }
    finally { setBusy(false); }
  }}>
    {mode === "delete" ? <p className="rounded-xl border border-red-400/40 bg-red-950/40 p-3 text-red-100">
      ¿Eliminar definitivamente esta partida y todas sus consecuencias, incluidos los borradores? Se recalcularán ambos historiales. Esta acción no se puede deshacer.
    </p> : <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
      {(["playerId", "rivalId"] as const).map((key, index) => <label key={key}>Jugador {index + 1}
        <select className={field} name={key} disabled={p.locked} defaultValue={p[key]}>
          {p.players.map(u => <option key={u.id} value={u.id}>{u.name}</option>)}
        </select>
      </label>)}
      {p.locked && <p className="text-xs text-amber-200 sm:col-span-2">Los jugadores no se pueden cambiar porque ya hay consecuencias guardadas.</p>}
      <label>Fecha<input className={field} type="date" name="playedAt" required defaultValue={p.playedAt} /></label>
      <label>Mapa<input className={field} name="battlePlan" list={"plans-" + p.battleId} required maxLength={200} defaultValue={p.battlePlan} /></label>
      <datalist id={"plans-" + p.battleId}>{battlePlans.map(plan => <option key={plan} value={plan} />)}</datalist>
      {(["playerPoints", "rivalPoints"] as const).map((key, index) => <label key={key}>Puntos del jugador {index + 1}
        <input className={field} name={key} type="number" min={0} max={100000} defaultValue={p[key] ?? ""} />
      </label>)}
      <label className="sm:col-span-2">Resultado del jugador 1<select className={field} name="outcome" defaultValue={p.outcome}>
        {outcomes.map(([value, name]) => <option key={value} value={value}>{name}</option>)}
      </select></label>
      <label className="sm:col-span-2">Descripción y relato<textarea className={field} name="notes" maxLength={30000} defaultValue={p.notes ?? ""} /></label>
    </div>}
    <p className="text-xs text-slate-300">Si está aprobada, se recalcularán los puntos, el progreso y las rutas disponibles. Las posiciones de los generales se mantienen.</p>
    {error && <p role="alert" className="text-red-300">{error}</p>}
    <div className="flex flex-wrap gap-3">
      <button disabled={busy} className={button + (mode === "edit" ? " bg-emerald-800" : " bg-red-800")}>{busy ? "Procesando…" : mode === "edit" ? "Guardar corrección" : "Sí, eliminar partida"}</button>
      <button disabled={busy} type="button" className={button} onClick={() => {setMode(null); setError("");}}>Cancelar</button>
    </div>
  </form>;
}
