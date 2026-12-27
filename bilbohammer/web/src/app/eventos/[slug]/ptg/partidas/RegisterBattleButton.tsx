"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { submitBattle } from "../actions";
import { battlePlans } from "@/lib/events/ptg-catalog";

type Participant = { id: string; userId: number | null; name: string };
const field = "w-full rounded-xl border border-white/15 bg-black/40 px-3 py-2 text-sm text-white";
const outcomes = [["MAJOR_WIN", "Victoria mayor"], ["MINOR_WIN", "Victoria menor"], ["DRAW", "Empate"], ["MINOR_LOSS", "Derrota menor"], ["MAJOR_LOSS", "Derrota mayor"]];

export default function RegisterBattleButton({ eventId, slug, participants, currentUserId, canManage }: { eventId: string; slug: string; participants: Participant[]; currentUserId: number | null; canManage: boolean }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const router = useRouter();
  const [busy, setBusy] = useState(false), [error, setError] = useState("");
  const own = participants.find((participant) => participant.userId === currentUserId && currentUserId != null);
  const [playerId, setPlayerId] = useState(own?.id ?? "");
  return <>
    <button type="button" onClick={() => { setError(""); dialog.current?.showModal(); }} className="rounded-full border border-emerald-300/40 bg-emerald-500/10 px-5 py-2 text-xs font-semibold uppercase tracking-[0.3em] text-emerald-100 transition hover:bg-emerald-500/20">Registrar partida</button>
    <dialog ref={dialog} aria-labelledby="registrar-partida-title" className="max-h-[90vh] w-[min(94vw,48rem)] overflow-y-auto rounded-3xl border border-white/15 bg-[#11191d] p-6 text-white shadow-2xl backdrop:bg-black/70">
      <div className="mb-5 flex items-center justify-between gap-4"><h2 id="registrar-partida-title" className="text-xl font-semibold">Registrar partida narrativa</h2><button type="button" aria-label="Cerrar formulario" onClick={() => dialog.current?.close()} className="rounded-full border border-white/20 px-3 py-1 text-sm">Cerrar</button></div>
      <p className="mb-4 text-sm text-[var(--muted)]">Registra el resultado común. Después, cada jugador podrá anotar sus recompensas y calcular su gloria desde el historial. Las partidas propias requieren revisión.</p>
      {error && <p role="alert" className="mb-4 rounded-xl border border-red-400/30 bg-red-500/10 p-3 text-sm text-red-100">{error}</p>}
      <form className="grid gap-3 sm:grid-cols-2" onSubmit={async (event) => {
        event.preventDefault(); const form = event.currentTarget; const data = new FormData(form); setBusy(true); setError("");
        if (data.get("playerId") === data.get("rivalId")) { setError("Selecciona dos jugadores diferentes."); setBusy(false); return; }
        try {
          const result = await submitBattle(data);
          if (result?.error) return setError(result.error);
          form.reset(); setPlayerId(own?.id ?? ""); dialog.current?.close(); router.push(`/eventos/${slug}?tab=partidas#historial-partidas`); router.refresh();
        }
        catch { setError("No se pudo registrar la partida. Comprueba tu conexión y revisa el historial antes de repetir el envío."); }
        finally { setBusy(false); }
      }}>
        <input type="hidden" name="eventId" value={eventId} /><input type="hidden" name="slug" value={slug} />
        <label className="text-sm">Jugador<select name="playerId" className={field} required value={playerId} onChange={e => setPlayerId(e.target.value)} disabled={!canManage}><option value="">Seleccionar</option>{participants.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}</select>{!canManage && <input type="hidden" name="playerId" value={own?.id ?? ""} />}</label>
        <label className="text-sm">Rival<select name="rivalId" className={field} required defaultValue=""><option value="">Seleccionar</option>{participants.filter(p => p.id !== playerId).map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}</select></label>
        <label className="text-sm">Plan de batalla<input name="battlePlan" className={field} required maxLength={200} list="ptg-plans" /></label>
        <datalist id="ptg-plans">{battlePlans.map(plan => <option key={plan} value={plan} />)}</datalist>
        <label className="text-sm">Fecha<input name="playedAt" className={field} type="date" required /></label>
        <label className="text-sm">Resultado del jugador<select name="outcome" className={field}>{outcomes.map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select></label>
        <label className="text-sm">Puntos del ejército del jugador<input className={field} type="number" min="0" max="100000" name="playerPoints" /></label>
        <label className="text-sm">Puntos del ejército rival<input className={field} type="number" min="0" max="100000" name="rivalPoints" /></label>
        <label className="text-sm">Descripción y relato<textarea className={field} name="notes" maxLength={30000} /></label>
        <button disabled={busy} className="rounded-xl bg-emerald-600 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-500 disabled:opacity-50">{busy ? "Guardando…" : "Registrar partida"}</button>
      </form>
    </dialog>
  </>;
}
