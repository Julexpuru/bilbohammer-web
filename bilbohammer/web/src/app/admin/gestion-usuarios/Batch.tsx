"use client";

import { useState } from "react";
import { display, labels, post, role, title, update, type Changes } from "./directory-model";
import { useUnsaved } from "./common";
import type { Person } from "./table-config";

const keys = ["name","nick","redactor","etiquetas"] as const;
function original(p: Person, key: typeof keys[number]) {
  return key === "redactor" ? role(p,"REDACTOR") : p[key];
}

export function Batch({ rows, back, remember }: { rows: Person[]; back: () => void; remember: () => void }) {
  const [drafts, set] = useState<Record<string,Changes>>({});
  const [selected, select] = useState<string[]>([]);
  const [hidden, hide] = useState<string[]>([]);
  const [tag, setTag] = useState("");
  const [review, preview] = useState(false);
  const [busy, saving] = useState(false);
  const [error, fail] = useState("");
  const people = rows.filter(p => !p.system);
  const changed = people.filter(p => Object.keys(drafts[p.id] ?? {}).length);
  useUnsaved(!!changed.length && !busy);
  function edit(p: Person, key: typeof keys[number], value: string | boolean) {
    set(old => {
      const fields = { ...old[p.id], [key]: value };
      if (value === original(p,key)) delete fields[key];
      return { ...old, [p.id]: fields };
    });
  }
  async function save() {
    saving(true);
    fail("");
    try {
      await post("bulk-update", { updates: changed.map(p => update(p,drafts[p.id])) });
      remember();
      window.location.reload();
    } catch (e) { fail((e as Error).message); saving(false); }
  }
  return <section className="space-y-4">
    <div className="bar">
      <h2>{review ? "Revisar cambios" : "Edición masiva"} · {changed.length} cuentas modificadas</h2>
      <div className="tools">
        <button className="btn" disabled={busy} onClick={() => {
          if (review) preview(false);
          else if (!changed.length || confirm("¿Descartar los cambios pendientes?")) back();
        }}>{review ? "Seguir editando" : changed.length ? "Descartar" : "← Directorio"}</button>
        <button className="btn btn-accent" disabled={busy || !changed.length || changed.length > 100}
          onClick={() => review ? save() : preview(true)}>{review ? "Confirmar cambios" : "Revisar cambios"}</button>
      </div>
    </div>
    {changed.length > 100 && <p role="alert">El máximo es de 100 cuentas por lote. Deshaz algunas filas antes de guardar.</p>}
    {error && <p role="alert">{error} Se conservan tus cambios.</p>}
    {review ? changed.map(p => <article key={p.id} className="card">
      <strong>{title(p)} · ID {p.id}</strong>
      {keys.filter(k => k in drafts[p.id]).map(k => <div key={k}>{labels[k]} · {display(original(p,k))} → {display(drafts[p.id][k])}</div>)}
    </article>) : <>
      <div className="card space-y-3">
        <div className="tools">Columnas
          {keys.map(k => <label key={k}><input type="checkbox" checked={!hidden.includes(k)}
            onChange={e => hide(e.target.checked ? hidden.filter(s => s !== k) : [...hidden,k])} /> {labels[k]}</label>)}
        </div>
        <div className="tools">
          <label><input type="checkbox" checked={selected.length === people.length}
            onChange={e => select(e.target.checked ? people.map(p => p.id) : [])} /> Seleccionar todas ({people.length})</label>
          <input placeholder="Etiqueta común" aria-label="Etiqueta común" value={tag} onChange={e => setTag(e.target.value)} />
          <button className="btn" disabled={!selected.length || !tag.trim() || selected.length > 100} onClick={() => {
            people.filter(p => selected.includes(p.id)).forEach(p => {
              const tags = String(drafts[p.id]?.etiquetas ?? p.etiquetas).split(",").map(t => t.trim()).filter(Boolean);
              edit(p,"etiquetas",[...new Set([...tags,tag.trim()])].join(", "));
            });
            setTag("");
          }}>Añadir a {selected.length}</button>
        </div>
        <p className="muted">Se incluyen todos los resultados del filtro salvo las cuentas del sistema. Máximo de 100 cambios de cuenta por lote.</p>
      </div>
      {people.map(p => <article key={p.id} className="batch card">
        <div><label><input type="checkbox" checked={selected.includes(p.id)}
          onChange={e => select(e.target.checked ? [...selected,p.id] : selected.filter(id => id !== p.id))} /> {title(p)}</label>
          <div className="muted">ID {p.id} {p.memberNumber && "· Nº " + p.memberNumber}</div>
          {!!Object.keys(drafts[p.id] ?? {}).length && <button className="link" onClick={() => set({ ...drafts, [p.id]: {} })}>Deshacer</button>}
        </div>
        {keys.filter(k => !hidden.includes(k)).map(k => <label key={k} className={k in (drafts[p.id] ?? {}) ? "changed" : ""}>{labels[k]}
          {k === "redactor" ? <input type="checkbox" checked={Boolean(drafts[p.id]?.[k] ?? original(p,k))}
            onChange={e => edit(p,k,e.target.checked)} /> : <input className="w-full" value={String(drafts[p.id]?.[k] ?? p[k])}
              onChange={e => edit(p,k,e.target.value)} />}
        </label>)}
      </article>)}
    </>}
  </section>;
}
