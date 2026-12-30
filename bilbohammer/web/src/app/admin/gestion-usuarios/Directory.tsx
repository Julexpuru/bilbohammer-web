"use client";

import { useEffect, useState, type ReactNode } from "react";
import { base, canActivate, csv, filters, initial, method, metrics, numbered, quick, results, title } from "./directory-model";
import { Emails, History, Identity } from "./common";
import { MovementForm, operation } from "./Membership";
import { Batch } from "./Batch";
import type { Person } from "./table-config";

function download(rows: Person[]) {
  const url = URL.createObjectURL(new Blob(["\ufeff" + csv(rows)], { type: "text/csv;charset=utf-8" }));
  const link = document.createElement("a");
  link.download = "usuarios-" + new Date().toISOString().slice(0,10) + ".csv";
  link.href = url;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function Directory({ rows, actions }: { rows: Person[]; actions: ReactNode }) {
  const [state, set] = useState(initial);
  const [adding, add] = useState(false);
  const [mode, show] = useState("list");
  const [menu, open] = useState("");
  const [advanced, expand] = useState(false);
  const { q, scope, sort, desc, size } = state;
  function change(part: Partial<typeof state>) {
    set(old => ({ ...old, page: 1, ...part }));
    open("");
  }
  // La consulta puede contener un correo. Se conserva solo para el regreso en esta pestaña.
  function remember() {
    try { sessionStorage.setItem(base, JSON.stringify({ state, y: window.scrollY, advanced, time: Date.now() })); } catch {}
  }
  useEffect(() => {
    try {
      const raw = sessionStorage.getItem(base);
      if (!raw) return;
      sessionStorage.removeItem(base);
      const saved = JSON.parse(raw);
      if (!Object.prototype.hasOwnProperty.call(quick, saved.state.scope) || Date.now() - saved.time > 1800000) return;
      set(saved.state);
      expand(saved.advanced);
      requestAnimationFrame(() => window.scrollTo(0, saved.y));
    } catch {}
  }, []);
  const list = results(rows, state);
  const pageSize = size || list.length || 1;
  const pages = Math.ceil(list.length / pageSize) || 1;
  const page = Math.min(state.page, pages);
  const visible = list.slice((page-1)*pageSize,page*pageSize);
  const count = Object.values(state.filters).filter(Boolean).length;
  return <main className="people space-y-5">
    <header className="bar">
      <div><div className="caption">Administración del club</div><h1>Gestión de usuarios</h1></div>
      <div className="tools">{mode === "list" ? <><a href={base+"/llaves"} onClick={remember} className="btn">Llaves</a><button className="btn btn-accent" onClick={() => add(true)}>+ Alta de socio</button>{actions}</> : mode === "history" &&
        <button className="btn" onClick={() => show("list")}>← Directorio</button>}</div>
    </header>
    {adding && <MovementForm rows={rows} action="join" close={() => add(false)} remember={remember} />}
    {mode === "history" ? <History /> : mode === "batch" ?
      <Batch rows={list} back={() => show("list")} remember={remember} /> : <>
      <div className="metrics grid grid-cols-2 md:grid-cols-4 gap-3">
        {(Object.keys(metrics) as (keyof typeof metrics)[]).map((key,i) =>
          <button key={key} className="metric card" aria-pressed={scope === key} onClick={() => change({ ...initial, scope: key })}>
            <span>{key}</span><strong>{rows.filter(metrics[key]).length}</strong>
            <small>{["Censo vigente","Todas las cuentas","Dentro del censo","Acceso bloqueado"][i]}</small>
          </button>)}
      </div>
      <section className="searchbox card space-y-3">
        <div className="tools">
          <input className="grow min-w-0" type="search" aria-label="Buscar persona" value={q}
            placeholder="Buscar persona…" title="Nombre, nick, correo, #número o id:…" onChange={e => change({ q: e.target.value })} />
          <button className="btn" aria-expanded={advanced} onClick={() => expand(!advanced)}>Filtros {count || ""} ▾</button>
          {(q || count > 0 || scope !== initial.scope) && <button className="link" onClick={() => change(initial)}>Limpiar</button>}
        </div>
        <div className="tools shortcuts">
          {(Object.keys(quick) as (keyof typeof quick)[]).filter(key => key !== "Requiere revisión" || rows.some(p => p.issue)).map(key =>
            <button key={key} className="pill" aria-pressed={scope === key} onClick={() => change({ scope: key })}>
              {key === "Cuentas web" ? "Todos" : key}</button>)}
        </div>
        {advanced && <div className="grid grid-cols-2 md:grid-cols-3 gap-3">
          {Object.entries(filters).map(([key, options]) => <label key={key}>{key}
            <select className="w-full" value={state.filters[key] ?? ""} onChange={e => change({ filters: { ...state.filters, [key]: e.target.value } })}>
              <option value="">Cualquiera</option>{options.map(o => <option key={o}>{o}</option>)}
            </select></label>)}
        </div>}
      </section>
      <div className="bar options">
        <div className="tools"><strong aria-live="polite">{list.length} resultados</strong>
          <select aria-label="Ordenar por" value={sort} onChange={e => change({ sort: e.target.value })}>
            {["Número","Persona","ID","Contacto","Última conexión"].map(k => <option key={k}>{k}</option>)}
          </select>
          <button className="btn" aria-label="Invertir orden" onClick={() => change({ desc: !desc })}>{desc ? "↓" : "↑"}</button>
        </div>
        <div className="tools">
          <button className="btn" disabled={!list.some(p => !p.system)} onClick={() => show("batch")}>Edición masiva</button>
          <button className="btn" onClick={() => show("history")}>Historial</button>
          <button className="btn" onClick={() => download(rows)}>CSV · todas</button>
          {list.length > 0 && list.length < rows.length && <button className="btn" onClick={() => download(list)}>CSV · selección ({list.length})</button>}
        </div>
      </div>
      <div className="roster">
        <div className="line caption"><span>N.º</span><span>Persona</span><span>Correos</span><span>Acceso</span></div>
        {!list.length && <div className="card text-center">No hay coincidencias. <button className="link" onClick={() => change(initial)}>Restablecer filtros</button></div>}
        {visible.map(p => {
          const href = base + "/" + p.id;
          return <article className="line" key={p.id}>
            <a href={href} onClick={remember} className="number">{numbered(p) ? p.memberNumber.padStart(3,"0") : "—"}</a>
            <a href={href} onClick={remember} className="hover:underline"><Identity p={p} />
              {!!p.keys.length && <small>Llaves · {p.keys.some(k => k.state === "due") ? "Por devolver" : p.keys.length}</small>}
            </a>
            <div className="mail"><Emails p={p} /></div>
            <div className="access"><strong className={p.isActive ? "ok" : "muted"}>● {p.isActive ? "Activa" : "Desactivada"}</strong>
              <div className="muted text-xs">{method(p)}</div></div>
            <button className="btn menu" aria-label={"Acciones de " + title(p)} aria-expanded={menu === p.id}
              onClick={() => open(menu === p.id ? "" : p.id)}>•••</button>
            {menu === p.id && <nav className="tools col-span-full" onClick={remember}>
              <a className="btn" href={href}>Ver ficha</a>
              {!p.system && <a className="btn" href={href + "?tab=movimiento"}>{p.issue ? "Revisar membresía" : operation(p)}</a>}
              {!p.system && <a className="btn" href={href + "?tab=editar"}>Editar datos</a>}
              <a className="btn" href={href + "?tab=acceso"}>Gestionar acceso</a>
              {canActivate(p) && <a className="btn" href={href + "?tab=activar"}>Enlace de activación</a>}
              <a className="btn" href={href + "?tab=historial"}>Historial</a>
            </nav>}
          </article>;
        })}
      </div>
      <footer className="tools justify-end">
        <select aria-label="Resultados por página" value={size} onChange={e => change({ size: Number(e.target.value) })}>
          {[10,25,50,100].map(n => <option value={n} key={n}>{n} por página</option>)}
          <option value={0}>Todos</option>
        </select>
        <button className="btn" disabled={page === 1} onClick={() => change({ page: page-1 })}>Anterior</button>
        {page} / {pages}
        <button className="btn" disabled={page === pages} onClick={() => change({ page: page+1 })}>Siguiente</button>
      </footer>
    </>}
  </main>;
}
