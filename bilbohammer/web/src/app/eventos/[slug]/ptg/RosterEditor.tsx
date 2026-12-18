"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { battleGlory, describePtgRosterIssue, emptyPtgRoster, MAX_PTG_ROSTER_BYTES, ptgRosterSchema, renownRank, rosterWarnings, type PtgRosterData, type PtgUnit } from "@/lib/events/ptg-roster";
import { saveRoster, addGlory } from "./actions";

const input = "w-full rounded-xl border border-white/15 bg-black/30 px-3 py-2 text-sm";
const button = "rounded-xl border border-white/20 px-4 py-2 text-sm hover:bg-white/10 disabled:opacity-50";
const groups: [PtgUnit["group"], string][] = [["GENERAL", "Regimiento del general"], ["REGIMENT_1", "Regimiento adicional 1"], ["REGIMENT_2", "Regimiento adicional 2"], ["REGIMENT_3", "Regimiento adicional 3"], ["REGIMENT_4", "Regimiento adicional 4"], ["AUXILIARY", "Auxiliares"], ["GHYRAN", "Regimiento de Ghyran"]];
type Entry = { id: string; amount: number; concept: string; notes: string | null; createdAt: string };

export default function RosterEditor({ initial, revision, entries, eventId, registrationId, slug }: { initial: PtgRosterData | null; revision: number; entries: Entry[]; eventId: string; registrationId: string; slug: string }) {
  const [roster, setRoster] = useState(initial ?? emptyPtgRoster());
  const [busy, setBusy] = useState(false), [error, setError] = useState(""), [message, setMessage] = useState("");
  const [dirty, setDirty] = useState(false);
  const [opponentPoints, setOpponentPoints] = useState(1000), [outcome, setOutcome] = useState<"none" | "major" | "minor">("none"), [alive, setAlive] = useState(false), [painted, setPainted] = useState(false);
  const router = useRouter();
  const base = () => { const f = new FormData(); f.set("eventId", eventId); f.set("registrationId", registrationId); f.set("slug", slug); return f; };
  const change = (patch: Partial<PtgRosterData>) => { setRoster((current) => ({ ...current, ...patch })); setDirty(true); setMessage(""); };
  const changeUnit = (id: string, patch: Partial<PtgUnit>) => change({ units: roster.units.map((unit) => unit.id === id ? { ...unit, ...patch } : unit) });
  const total = roster.units.reduce((sum, unit) => sum + unit.points, 0) + roster.ghyranPlacePoints;
  const balance = entries.reduce((sum, entry) => sum + entry.amount, 0);
  const earned = entries.reduce((sum, entry) => sum + Math.max(0, entry.amount), 0);
  const warnings = rosterWarnings(roster);
  useEffect(() => {
    if (!dirty) return;
    const warn = (event: BeforeUnloadEvent) => { event.preventDefault(); event.returnValue = ""; };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);
  async function save() {
    setError(""); setMessage("");
    const validation = ptgRosterSchema.safeParse(roster);
    if (!validation.success) { setError(describePtgRosterIssue(validation.error.issues[0])); return; }
    const serialized = JSON.stringify(validation.data);
    if (new TextEncoder().encode(serialized).byteLength > MAX_PTG_ROSTER_BYTES) { setError("El roster supera el tamaño permitido. Reduce su contenido antes de guardar."); return; }
    setBusy(true);
    try {
      const f = base(); f.set("revision", String(revision)); f.set("data", serialized);
      const result = await saveRoster(f);
      if (!result.ok) { setError(result.error); return; }
      setDirty(false); setMessage("Roster guardado."); router.refresh();
    } catch {
      setError("No se pudo completar el guardado. Conserva una copia de los datos antes de recargar y consulta con la organización.");
    } finally { setBusy(false); }
  }
  function downloadDraft() {
    const url = URL.createObjectURL(new Blob([JSON.stringify(roster, null, 2)], { type: "application/json" }));
    const link = document.createElement("a"); link.href = url; link.download = "roster-bilbohammer.json"; link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
  return <fieldset disabled={busy} className="space-y-5">
    <div className="flex flex-wrap items-center gap-3"><button className={button} type="button" disabled={busy || (!dirty && revision !== -1)} onClick={save}>Guardar roster</button><label className={`${button} cursor-pointer`}>Recuperar copia<input className="sr-only" type="file" accept="application/json,.json" onChange={async (event) => {
      const input = event.currentTarget, file = input.files?.[0];
      if (!file) return;
      try {
        if (file.size > 1000000) throw new Error("La copia supera el tamaño permitido.");
        const parsed = ptgRosterSchema.safeParse(JSON.parse(await file.text()));
        if (!parsed.success) throw new Error(describePtgRosterIssue(parsed.error.issues[0]));
        if (!window.confirm("La copia sustituirá el contenido que estás editando. Al guardar reemplazará el roster actual. ¿Quieres cargarla?")) return;
        setRoster(parsed.data); setDirty(true); setError(""); setMessage("Copia cargada. Revisa los datos y guarda el roster.");
      } catch (error) { setError(error instanceof Error && !(error instanceof SyntaxError) ? error.message : "No se pudo leer la copia del roster."); }
      finally { input.value = ""; }
    }} /></label>{dirty && <span className="text-amber-200">Cambios sin guardar</span>}<span className="text-sm">Puntos de unidades y Lugar de Ghyran: {total}</span></div>
    {error && <div role="alert" className="space-y-2 text-red-300"><p>{error}</p><button type="button" className={button} onClick={downloadDraft}>Descargar copia del roster</button></div>}{message && <p role="status" className="text-emerald-300">{message}</p>}
    <section className="space-y-3 rounded-2xl border border-white/10 p-4"><h2 className="text-xl font-semibold">Ejército</h2><div className="grid gap-3 sm:grid-cols-2">{([ ["armyName", "Nombre del ejército"], ["faction", "Facción"], ["alliance", "Gran alianza"], ["formation", "Formación de batalla"] ] as const).map(([key, label]) => <label key={key} className="text-sm">{label}<input className={input} value={roster[key]} maxLength={200} onChange={(e) => change({ [key]: e.target.value })} /></label>)}</div><label className="block text-sm">Terreno de facción<textarea className={input} value={roster.factionTerrain} onChange={(e) => change({ factionTerrain: e.target.value })} /></label></section>
    <section className="space-y-3 rounded-2xl border border-white/10 p-4"><h2 className="text-xl font-semibold">Regimientos y unidades</h2><label className="block text-sm"><input type="checkbox" checked={roster.initial} onChange={(e) => change({ initial: e.target.checked })} /> Estoy preparando el ejército inicial</label><p className="text-sm text-[var(--muted)]">Los avisos ayudan a revisar las bases; puedes guardar el roster mientras lo preparas.</p>{warnings.map((w) => <p key={w} className="text-sm text-amber-200">{w}</p>)}
      {roster.units.map((u) => <details key={u.id} className="rounded-xl border border-white/10 p-3"><summary className="cursor-pointer font-semibold">{u.name || u.warscroll || "Nueva unidad"} · {groups.find(([v]) => v === u.group)?.[1]} · {renownRank(u.renown)}</summary><div className="mt-3 grid gap-3 sm:grid-cols-2">
        {([ ["name", "Nombre propio"], ["warscroll", "Warscroll"], ["size", "Tamaño"], ["path", "Sendero"] ] as const).map(([key, label]) => <label key={key} className="text-sm">{label}<input className={input} value={u[key]} onChange={(e) => changeUnit(u.id, { [key]: e.target.value })} /></label>)}
        <label className="text-sm">Regimiento<select className={input} value={u.group} onChange={(e) => changeUnit(u.id, { group: e.target.value as PtgUnit["group"] })}>{groups.map(([v, label]) => <option key={v} value={v}>{label}</option>)}</select></label>
        <label className="text-sm">Tipo<select className={input} value={u.role} onChange={(e) => changeUnit(u.id, { role: e.target.value as PtgUnit["role"] })}><option value="GENERAL">General</option><option value="HERO">Héroe</option><option value="UNIT">Unidad</option></select></label>
        {([ ["points", "Coste en puntos"], ["renown", "Puntos de renombre"], ["wounds", "Heridas de batalla"] ] as const).map(([key, label]) => <label key={key} className="text-sm">{label}<input className={input} type="number" min="0" max="100000" value={u[key]} onChange={(e) => changeUnit(u.id, { [key]: Number(e.target.value) })} /></label>)}
        {([ ["scars", "Cicatrices"], ["abilities", "Habilidades"], ["improvements", "Mejoras"], ["lore", "Trasfondo"] ] as const).map(([key, label]) => <label key={key} className="text-sm">{label}<textarea className={input} rows={3} value={u[key]} onChange={(e) => changeUnit(u.id, { [key]: e.target.value })} /></label>)}
        <button type="button" className={button} onClick={() => { if (window.confirm("¿Retirar esta unidad del roster? Registra por separado los puntos de gloria que correspondan.")) change({ units: roster.units.filter((v) => v.id !== u.id) }); }}>Retirar unidad</button>
      </div></details>)}
      <button className={button} type="button" onClick={() => change({ units: [...roster.units, { id: crypto.randomUUID(), name: "", warscroll: "", group: "GENERAL", role: roster.units.some((u) => u.role === "GENERAL") ? "UNIT" : "GENERAL", size: "", points: 0, path: "", renown: roster.units.some((u) => u.role === "GENERAL") ? 0 : 5, wounds: 0, scars: "", abilities: "", improvements: "", lore: "" }] })}>Añadir unidad o héroe</button>
    </section>
    <section className="space-y-3 rounded-2xl border border-white/10 p-4"><h2 className="text-xl font-semibold">Puntos de gloria</h2><p>Saldo disponible: <strong>{balance}</strong> · Total ganado: <strong>{earned}</strong></p><p className="text-sm text-[var(--muted)]">Registra las ganancias con cantidad positiva y los gastos con cantidad negativa. Los movimientos se conservan en el historial.</p>
      {entries.map((entry) => <div key={entry.id} className="border-t border-white/10 pt-2 text-sm">{new Date(entry.createdAt).toLocaleDateString("es-ES")} · {entry.concept} · {entry.amount > 0 ? "+" : ""}{entry.amount}{entry.notes && ` · ${entry.notes}`}</div>)}
      {revision === -1 ? <p className="text-sm">Guarda el roster para registrar movimientos.</p> : <form className="grid gap-2 sm:grid-cols-2" onSubmit={async (e) => { e.preventDefault(); const f = base(); const fields = new FormData(e.currentTarget); for (const [key, value] of fields) f.set(key, value); setBusy(true); setError(""); try { await addGlory(f); setMessage("Movimiento registrado."); router.refresh(); } catch (err) { setError(err instanceof Error ? err.message : "No se pudo registrar."); } finally { setBusy(false); } }}><input className={input} name="concept" required maxLength={200} placeholder="Concepto" /><input className={input} name="amount" type="number" required placeholder="Cantidad: positiva o negativa" /><input className={input} name="notes" maxLength={3000} placeholder="Notas opcionales" /><button className={button} disabled={busy || dirty}>Registrar movimiento</button>{dirty && <p className="text-sm">Guarda primero el roster.</p>}</form>}
      <details className="rounded-xl border border-white/10 p-3"><summary className="cursor-pointer">Ayuda para calcular gloria tras una batalla</summary><div className="mt-3 space-y-3"><label className="block text-sm">Puntos del ejército rival<input className={input} type="number" min="0" max="100000" value={opponentPoints} onChange={(e) => setOpponentPoints(Math.max(0, Math.floor(Number(e.target.value))))} /></label><label className="block text-sm">Resultado<select className={input} value={outcome} onChange={(e) => setOutcome(e.target.value as typeof outcome)}><option value="none">Sin victoria</option><option value="minor">Victoria menor</option><option value="major">Victoria mayor</option></select></label><label className="block text-sm"><input type="checkbox" checked={alive} onChange={(e) => setAlive(e.target.checked)} /> El general no ha muerto</label><label className="block text-sm"><input type="checkbox" checked={painted} onChange={(e) => setPainted(e.target.checked)} /> Bonificación de pintado aplicable</label><p>Total orientativo: <strong>{battleGlory(opponentPoints, outcome, alive, painted)} PG</strong></p><p className="text-sm text-[var(--muted)]">Comprueba el resultado en mesa e introduce la cantidad en el historial; la calculadora no registra movimientos automáticamente.</p></div></details>
    </section>
    <section className="space-y-3 rounded-2xl border border-white/10 p-4"><h2 className="text-xl font-semibold">Saberes y personalización</h2>{([ ["spells", "Hechizos y saberes"], ["prayers", "Plegarias"], ["manifestations", "Manifestaciones"], ["anvil", "Yunque de la Apoteosis y puntos de destino"], ["ghyranPlace", "Lugar de Ghyran"], ["ghyranRegiment", "Regimiento de Ghyran y reglas"], ["lore", "Trasfondo del ejército"] ] as const).map(([key, label]) => <label key={key} className="block text-sm">{label}<textarea className={input} rows={3} value={roster[key]} onChange={(e) => change({ [key]: e.target.value })} /></label>)}<label className="block text-sm">Coste del Lugar de Ghyran<input className={input} type="number" min="0" max="100000" value={roster.ghyranPlacePoints} onChange={(e) => change({ ghyranPlacePoints: Number(e.target.value) })} /></label></section>
    <button className={button} type="button" disabled={busy || (!dirty && revision !== -1)} onClick={save}>Guardar roster</button>
  </fieldset>;
}
