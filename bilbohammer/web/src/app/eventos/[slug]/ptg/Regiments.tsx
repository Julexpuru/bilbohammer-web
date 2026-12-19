"use client";

import { useState } from "react";
import { ptgOptions } from "@/lib/events/ptg-catalog";
import { renownRank, rosterWarnings, type PtgRosterData, type PtgUnit } from "@/lib/events/ptg-roster";
import { card, button, input, Notes, ReadNotes, removeButton } from "./RosterFields";

type Group = PtgUnit["group"];
const groups: Record<Group, string> = {
  GENERAL: "Regimiento del general",
  REGIMENT_1: "Regimiento 1", REGIMENT_2: "Regimiento 2",
  REGIMENT_3: "Regimiento 3", REGIMENT_4: "Regimiento 4",
  AUXILIARY: "Auxiliares", GHYRAN: "Regimiento de Ghyran",
};
const roles = { GENERAL: "General", HERO: "Héroe", UNIT: "Unidad" };
const unitNotes = [["scars", "Cicatrices"], ["abilities", "Habilidades"], ["improvements", "Mejoras"], ["lore", "Trasfondo"]] as const;

export default function Regiments({ roster, change, busy, editing }: {
  roster: PtgRosterData; change: (patch: Partial<PtgRosterData>) => void; busy: boolean; editing: boolean;
}) {
  const [opened, setOpened] = useState<string | null>(null);
  const options = ptgOptions(roster.faction);
  const keys = Object.keys(groups) as Group[];
  const active = keys.filter(key => roster.groups.includes(key));
  const next = keys.find(k => k.startsWith("REGIMENT_") && !active.includes(k));
  function update(id: string, patch: Partial<PtgUnit>) {
    change({ units: roster.units.map(u => u.id === id ? { ...u, ...patch } : u) });
  }
  function addUnit(group: Group) {
    const general = group === "GENERAL" && !roster.units.some(u => u.role === "GENERAL");
    const hero = group.startsWith("REGIMENT_") && !roster.units.some(u => u.group === group && u.role === "HERO");
    const id = crypto.randomUUID();
    change({ units: [...roster.units, {
      id, group, role: general ? "GENERAL" : hero ? "HERO" : "UNIT",
      name: "", warscroll: "", size: "", points: 0, path: "", renown: general ? 5 : 0,
      wounds: 0, scars: "", abilities: "", improvements: "", lore: "",
    }] });
    setOpened(id);
  }
  return <section className="space-y-4">
    {editing ? <>
      <label className="block text-sm"><input type="checkbox" checked={roster.initial} onChange={e => change({ initial: e.target.checked })} /> Estoy preparando el ejército inicial</label>
      <p className="text-sm text-[var(--muted)]">Puedes guardar el roster aunque queden avisos.</p>
      {rosterWarnings(roster).map(w => <p key={w} className="text-sm text-amber-200">{w}</p>)}
      <datalist id="senderos">{options.paths.map(path => <option key={path} value={path} />)}</datalist>
    </> : !roster.units.length && <p className="text-sm text-[var(--muted)]">Aún no se han añadido unidades.</p>}
    {active.map(group => {
      const members = roster.units.filter(u => u.group === group);
      if (!editing && !members.length) return null;
      return <div key={group} className={card}>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-lg font-semibold">{groups[group]}</h3>
          <span className="text-sm text-sky-200">{members.length} uds. · {members.reduce((total, u) => total + u.points, 0)} pts</span>
        </div>
        {members.map(u => <details key={u.id} open={opened === u.id} className="rounded-xl border border-white/10 bg-black/10 p-3"
          onToggle={e => { if (e.currentTarget.open) setOpened(u.id); else setOpened(id => id === u.id ? null : id); }}>
          <summary className="cursor-pointer [overflow-wrap:anywhere]">
            <span className="font-semibold">{u.name || u.warscroll || "Unidad sin nombre"}</span>
            <span className="ml-2 whitespace-nowrap text-sm text-sky-200">{u.points} pts</span>
            <span className="mt-1 block pl-4 text-xs text-[var(--muted)]">{roles[u.role]} · {renownRank(u.renown)} · {u.renown} PR · {u.wounds} heridas</span>
          </summary>
          {opened === u.id && !editing && <div className="mt-4 space-y-4 border-t border-white/10 pt-4 text-sm [overflow-wrap:anywhere]">
            <dl className="grid gap-3 sm:grid-cols-3">
              {[["Warscroll", u.warscroll], ["Tamaño", u.size], ["Sendero", u.path]].map(([label, value]) =>
                <div key={label}><dt className="text-[var(--muted)]">{label}</dt><dd>{value || "—"}</dd></div>)}
            </dl>
            {unitNotes.map(([key, label]) => <ReadNotes key={key} label={label} value={u[key]} />)}
          </div>}
          {opened === u.id && editing && <div className="mt-4 grid min-w-0 gap-4 sm:grid-cols-2">
            {([["name", "Nombre propio"], ["warscroll", "Warscroll"], ["size", "Tamaño"], ["path", "Sendero"]] as const).map(([key, label]) =>
              <label key={key} className="min-w-0 text-sm">{label}<input className={input} value={u[key]} list={key === "path" ? "senderos" : undefined}
                maxLength={key === "size" ? 100 : 200} onChange={e => update(u.id, { [key]: e.target.value })} /></label>)}
            <label className="min-w-0 text-sm">Regimiento
              <select className={input} value={u.group} onChange={e => update(u.id, { group: e.target.value as Group })}>
                {active.map(k => <option key={k} value={k}>{groups[k]}</option>)}
              </select>
            </label>
            <label className="text-sm">Tipo
              <select className={input} value={u.role} onChange={e => update(u.id, { role: e.target.value as PtgUnit["role"] })}>
                {Object.entries(roles).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
              </select>
            </label>
            {([["points", "Coste en puntos"], ["renown", "Puntos de renombre"], ["wounds", "Heridas de batalla"]] as const).map(([key, label]) =>
              <label key={key} className="text-sm">{label}<input className={input} type="number" min="0" max="100000" value={u[key]}
                onChange={e => update(u.id, { [key]: Number(e.target.value) })} /></label>)}
            <div className="space-y-3 sm:col-span-2">
              {unitNotes.map(([key, label]) =>
                <Notes key={key} label={label} value={u[key]} disabled={busy} onChange={v => update(u.id, { [key]: v })}
                  suggestions={key === "improvements" ? options.improvements : undefined} />)}
              <button type="button" className={removeButton} onClick={() => {
                if (window.confirm("¿Retirar esta unidad? Si recuperas gloria, anótala en las consecuencias de la partida."))
                  change({ units: roster.units.filter(v => v.id !== u.id) });
              }}>Retirar unidad</button>
            </div>
          </div>}
        </details>)}
        {editing && <div className="flex flex-wrap gap-2">
          <button type="button" className={button} disabled={roster.units.length >= 100} onClick={() => addUnit(group)}>Añadir unidad o héroe</button>
          {group !== "GENERAL" && !members.length && <button type="button" className={removeButton}
            onClick={() => change({ groups: active.filter(k => k !== group) })}>Quitar grupo vacío</button>}
        </div>}
      </div>;
    })}
    {editing && <div className="flex flex-wrap gap-2">
      {(active.length ? [next, "GHYRAN", "AUXILIARY"] as const : ["GENERAL"] as const).map(k =>
        k && !active.includes(k) && <button key={k} className={button} type="button" onClick={() => change({ groups: [...active, k] })}>
          Añadir {groups[k].toLowerCase()}
        </button>)}
    </div>}
  </section>;
}
