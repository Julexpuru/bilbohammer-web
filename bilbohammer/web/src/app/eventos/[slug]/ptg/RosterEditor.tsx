"use client";

import { useEffect, useState } from "react";
import { describePtgRosterIssue, emptyPtgRoster, forRosterEditor, MAX_PTG_ROSTER_BYTES, ptgRosterSchema, type PtgRosterData } from "@/lib/events/ptg-roster";
import { ptgOptions, wildsUrl } from "@/lib/events/ptg-catalog";
import type { LegacyEntry, PostEntry } from "@/lib/events/ptg-aftermath";
import { saveRoster } from "./actions";
import Regiments from "./Regiments";
import GloryHistory from "./GloryHistory";
import { BattleScrolls, button, card, Choice, input, Notes, ReadNotes, Sections } from "./RosterFields";

const tabs = ["Ejército", "BattleScrolls", "Personalización", "Puntos de gloria"] as const;
const armyTabs = ["Datos del ejército", "Regimientos y unidades", "Saberes"] as const;
const lores = [["spells", "Hechizos y saberes"], ["prayers", "Plegarias"], ["manifestations", "Manifestaciones"]] as const;

function ArmySummary({ roster }: { roster: PtgRosterData }) {
  const fields = [
    ["Facción", roster.faction], ["Gran alianza", roster.alliance],
    ["Formación de batalla", roster.formation], ["Lugar de Ghyran", roster.ghyranPlacePoints + " pts"],
  ];
  return <section className={card + " [overflow-wrap:anywhere]"}>
    <h2 className="text-xl font-semibold">{roster.armyName || "Ejército sin nombre"}</h2>
    <dl className="grid gap-4 sm:grid-cols-2">
      {fields.map(([label, value]) => <div key={label}>
        <dt className="text-xs uppercase tracking-widest text-[var(--muted)]">{label}</dt>
        <dd className="mt-1">{value || "—"}</dd>
      </div>)}
    </dl>
    <ReadNotes label="Terreno de facción" value={roster.factionTerrain} />
  </section>;
}

export default function RosterEditor({ initial, revision: initialRevision, entries, posts, factions, eventId, registrationId, slug, canEdit }: {
  initial: PtgRosterData | null; revision: number; entries: LegacyEntry[]; posts: PostEntry[];
  factions: string[]; eventId: string; registrationId: string; slug: string; canEdit: boolean;
}) {
  const [roster, setRoster] = useState(() => forRosterEditor(initial ?? emptyPtgRoster()));
  const [saved, setSaved] = useState(roster);
  const [editRequested, setEditRequested] = useState(false);
  const editing = canEdit && editRequested;
  const [revision, setRevision] = useState(initialRevision);
  const [tab, select] = useState<typeof tabs[number]>(tabs[0]);
  const [army, selectArmy] = useState<typeof armyTabs[number]>(armyTabs[0]);
  const options = ptgOptions(roster.faction);
  const [busy, setBusy] = useState(false), [error, setError] = useState(""), [message, setMessage] = useState("");
  const [dirty, setDirty] = useState(false);
  const base = () => { const f = new FormData(); f.set("eventId", eventId); f.set("registrationId", registrationId); f.set("slug", slug); return f; };
  const change = (patch: Partial<PtgRosterData>) => { setRoster((current) => ({ ...current, ...patch })); setDirty(true); setMessage(""); };
  const total = roster.units.reduce((sum, unit) => sum + unit.points, 0) + roster.ghyranPlacePoints;
  useEffect(() => {
    if (!dirty) return;
    const warn = (event: BeforeUnloadEvent) => { event.preventDefault(); event.returnValue = ""; };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);
  function cancel() {
    if (dirty && !window.confirm("¿Descartar los cambios sin guardar y volver a la vista de lectura?")) return;
    setRoster(saved);
    setDirty(false);
    setError("");
    setMessage("");
    setEditRequested(false);
  }
  async function save() {
    if (!editing || busy) return;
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
      setSaved(validation.data); setRoster(validation.data); setEditRequested(false);
      setDirty(false); setMessage("Roster guardado."); setRevision(v => v + 1);
    } catch {
      setError("No se pudo completar el guardado. Conserva una copia de los datos antes de recargar y consulta con la organización.");
    } finally { setBusy(false); }
  }
  function downloadDraft() {
    const url = URL.createObjectURL(new Blob([JSON.stringify(roster, null, 2)], { type: "application/json" }));
    const link = document.createElement("a"); link.href = url; link.download = "roster-bilbohammer.json"; link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
  return <fieldset disabled={busy} className="min-w-0 space-y-5">
    <div className="flex flex-wrap items-center gap-3">
      {!editing && canEdit && <button className={button + " border-sky-300/40 bg-sky-500/10 text-sky-100"} type="button"
        onClick={() => { setEditRequested(true); setMessage(""); }}>Editar roster</button>}
      {editing && <>
        <button className={button} type="button" disabled={busy || (!dirty && revision !== -1)} onClick={save}>Guardar roster</button>
        <button className={button} type="button" onClick={cancel}>Cancelar</button>
        <label className={`${button} cursor-pointer`}>Recuperar copia<input className="sr-only" type="file" accept="application/json,.json" onChange={async (event) => {
          const input = event.currentTarget, file = input.files?.[0];
          if (!file) return;
          setBusy(true);
          try {
            if (file.size > 1000000) throw new Error("La copia supera el tamaño permitido.");
            const parsed = ptgRosterSchema.safeParse(JSON.parse(await file.text()));
            if (!parsed.success) throw new Error(describePtgRosterIssue(parsed.error.issues[0]));
            if (!window.confirm("La copia sustituirá el contenido que estás editando. Al guardar reemplazará el roster actual. ¿Quieres cargarla?")) return;
            setRoster(forRosterEditor(parsed.data)); setDirty(true); setError(""); setMessage("Copia cargada. Revisa los datos y guarda el roster.");
          } catch (error) { setError(error instanceof Error && !(error instanceof SyntaxError) ? error.message : "No se pudo leer la copia del roster."); }
          finally { input.value = ""; setBusy(false); }
        }} /></label>
        {dirty && <span className="text-amber-200">Cambios sin guardar</span>}
      </>}
      <span className="text-sm">Puntos de unidades y Lugar de Ghyran: <strong>{total}</strong></span>
    </div>
    {error && <div role="alert" className="space-y-2 text-red-300"><p>{error}</p><button type="button" className={button} onClick={downloadDraft}>Descargar copia del roster</button></div>}{message && <p role="status" className="text-emerald-300">{message}</p>}
    {editing && <p className="text-sm text-[var(--muted)]">Al guardar, quienes puedan ver el evento podrán consultar este roster y sus imágenes. Si ajustas el renombre o las heridas a mano, ese valor prevalecerá hasta la última partida contabilizada. Las siguientes se sumarán desde ahí.</p>}
    <Sections labels={tabs} active={tab} select={select} />
    {tab === "Ejército" && <>
      <Sections labels={armyTabs} active={army} select={selectArmy} />
      {army === "Datos del ejército" && !editing && (revision === -1
        ? <p className="text-sm text-[var(--muted)]">Aún no se ha guardado este roster.</p>
        : <ArmySummary roster={roster} />)}
      {army === "Datos del ejército" && editing && <section className={card}>
        <h2 className="text-xl font-semibold">Ejército</h2>
        <div className="grid gap-3 sm:grid-cols-2">
          <label className="text-sm">Nombre del ejército<input className={input} value={roster.armyName} maxLength={200} onChange={e => change({ armyName: e.target.value })} /></label>
          <Choice label="Facción" value={roster.faction} options={factions} onChange={faction => change({ faction })} />
          <Choice label="Gran alianza" value={roster.alliance} options={["Orden", "Caos", "Muerte", "Destrucción"]} onChange={alliance => change({ alliance })} />
          <label className="text-sm">Formación de batalla<input className={input} value={roster.formation} maxLength={200} onChange={e => change({ formation: e.target.value })} /></label>
          <label className="text-sm">Coste del Lugar de Ghyran<input className={input} type="number" min="0" max="100000" value={roster.ghyranPlacePoints} onChange={e => change({ ghyranPlacePoints: Number(e.target.value) })} /></label>
        </div>
        <Notes label="Terreno de facción" disabled={busy} value={roster.factionTerrain} onChange={factionTerrain => change({ factionTerrain })} />
      </section>}
      {army === "Regimientos y unidades" && <Regiments roster={roster} change={change} busy={busy} editing={editing} />}
      {army === "Saberes" && <section className={card}>
        <h2 className="text-xl font-semibold">Saberes</h2>
        {editing && roster.initial && <p className="text-sm text-[var(--muted)]">Al inicio, hasta tres hechizos con mago y tres plegarias con sacerdote, uno sin límite de cada tipo. Las manifestaciones se adquieren más adelante.</p>}
        {!editing && !lores.some(([k]) => roster[k]) && <p className="text-sm text-[var(--muted)]">Aún no hay saberes registrados.</p>}
        {lores.map(([k, label]) => !editing ? <ReadNotes key={k} label={label} value={roster[k]} /> :
          <Notes key={k} label={label} disabled={busy} value={roster[k]} suggestions={options[k]} onChange={v => change({ [k]: v })} />)}
      </section>}
    </>}
    {tab === "BattleScrolls" && <BattleScrolls endpoint={`/api/ptg/${eventId}/${registrationId}/images`} roster={roster} change={change} busy={busy} setBusy={setBusy} editing={editing} />}
    {tab === "Personalización" && (editing
      ? <Notes label="Trasfondo del ejército" disabled={busy} value={roster.lore} onChange={lore => change({ lore })} />
      : <div className={card}><ReadNotes label="Trasfondo del ejército" value={roster.lore || "Aún no hay trasfondo."} /></div>)}
    {tab === "Puntos de gloria" && <GloryHistory {...{ entries, posts, registrationId, slug, canEdit }} />}
    {editing && tab !== "Puntos de gloria" && <>
      <p className="text-xs text-[var(--muted)]">Las sugerencias incluyen traducciones orientativas. Comprueba los requisitos en las bases y en tu tomo de facción.</p>
      <div className="flex flex-wrap gap-3 text-xs text-sky-200 underline">
        <a href={wildsUrl} target="_blank" rel="noreferrer">Blighted Wilds</a>
        {options.url && [["PATH-TO-GLORY", "Senderos y Yunque"], ["Heroic-Traits", "Rasgos"], ["Artefacts-of-Power", "Artefactos"], ["Spell-Lore", "Saberes"]].map(([anchor, label]) =>
          <a key={anchor} href={options.url + "#" + anchor} target="_blank" rel="noreferrer">{label}</a>)}
      </div>
      <button className={button} type="button" disabled={busy || (!dirty && revision !== -1)} onClick={save}>Guardar roster</button>
    </>}
  </fieldset>;
}
