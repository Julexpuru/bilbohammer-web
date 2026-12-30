"use client";

import { useEffect, useState } from "react";
import { formatClubDateTime } from "@/lib/date-format";
import { inCustody, openLoss, operations, states, transitions, type KeyLog, type KeyPerson, type KeyRow, type Operation } from "@/lib/club-keys";
import { base } from "./directory-model";
import { KeyDialog } from "./KeyDialog";

import type { BookEntry } from "@/lib/club-keys";
type Inventory = {keys:KeyRow[];people:KeyPerson[];logs:KeyLog[];entries:BookEntry[]};
const plain = (s:string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase();
const day = (s:string|null) => s ? s.slice(0,10).split("-").reverse().join("/") : "Fecha desconocida";
const name = (p:KeyPerson) => p.label+(p.number ? " · #"+p.number : "")+" · ID "+p.id;
const href = (id:number) => base+"/"+id+"?tab=llaves";

export function KeyPanel({personId}:{personId?:number}) {
  const [inventory,load] = useState<Inventory>();
  const [failed,fail] = useState(false);
  const [mode,setMode] = useState("Inventario");
  const [query,search] = useState("");
  const [scope,filter] = useState("Todas");
  const [selected,expand] = useState<number>();
  const [dialog,open] = useState<{action:Operation;row?:KeyRow;entry?:BookEntry}>();
  useEffect(() => {
    const controller = new AbortController();
    fetch("/api/admin/users/keys"+(personId ? "?user="+personId : ""), {signal:controller.signal,cache:"no-store"})
      .then(async r => { if (!r.ok) throw Error(); load(await r.json()); })
      .catch(() => { if (!controller.signal.aborted) fail(true); });
    return () => controller.abort();
  },[personId]);
  if (failed) return <p role="alert">No se pudo consultar el inventario. <button className="link" onClick={() => location.reload()}>Recargar</button></p>;
  if (!inventory) return <p role="status">Consultando llaves…</p>;
  const {keys,people,logs,entries} = inventory;
  const person = people.find(p => p.id === personId);
  const byId = new Map(people.map(p => [p.id,p]));
  const rows = keys.filter(k => !personId || k.holderId === personId && k.state !== "replaced")
    .sort((a,b) => a.reference.localeCompare(b.reference,"es",{numeric:true}));
  const available = keys.filter(k => k.state === "available");
  const q = plain(query.trim());
  function matches(ref:string|null,id:number|null,other:string|null) {
    const p = id ? byId.get(id) : null;
    if (/^#\d+$/.test(q)) return p?.number === Number(q.slice(1));
    if (/^id:\d+$/.test(q)) return id === Number(q.slice(3));
    if (q.startsWith("llave:")) return plain(ref || "") === q.slice(6).trim();
    const text = plain([ref,p && name(p),other].join(" "));
    return q.split(/\s+/).every(word => text.includes(word));
  }
  const filters:Record<string,(k:KeyRow)=>boolean> = {
    Todas:()=>true, Disponibles:k=>k.state==="available", Entregadas:k=>inCustody(k.state),
    "Por devolver":k=>k.state==="due", Externas:k=>k.state==="external", Incidencias:k=>openLoss(k.state)||k.state==="review",
    "Por notificar":k=>k.state==="lost", "Reposición":k=>k.state==="notified", Retiradas:k=>k.state==="retired"||k.state==="replaced",
  };
  const visible = rows.filter(k => filters[scope](k) && matches(k.reference,k.holderId,k.external));
  const pending = people.filter(p => p.eligible && !p.checked && !keys.some(k => k.holderId===p.id && (inCustody(k.state)||openLoss(k.state))));
  function history(items:KeyLog[]) {
    return <div className="divide-y divide-[var(--hairline)]">
      {!items.length && <p className="py-3">Sin movimientos para esta consulta.</p>}
      {items.map(l => <article key={l.id} className="py-3">
        <strong>{l.reference && l.reference+" · "}{l.action}</strong> · {day(l.effective)}
        <p>{l.userId && <a className="link" href={href(l.userId)}>{byId.get(l.userId)?.label} · ID {l.userId} </a>}
          {l.external && l.external+" · "}{l.state && states[l.state]} {l.reason && " · "+l.reason}</p>
        <small>Gestor ID {l.actorId} · Registro {formatClubDateTime(l.recordedAt,{dateStyle:"short",timeStyle:"short"})}</small>
      </article>)}
    </div>;
  }
  return <section className="space-y-4">
    <header className="bar">
      {personId ? <a className="link" href={base+"/llaves"}>Ver inventario completo →</a> :
        <div><a className="link" href={base}>← Gestión de usuarios</a><h1>Llaves del club</h1></div>}
      <div className="tools">
        {person?.eligible && !!available.length && !rows.some(k=>openLoss(k.state)) && <button className="btn btn-accent" onClick={()=>open({action:"deliver"})}>Entregar llave</button>}
        {person?.eligible && !entries.length && pending.length>0 && <button className="btn" onClick={()=>open({action:"none"})}>Confirmar sin llave</button>}
        {(!personId || !entries.length && (person?.eligible || person?.former)) && <button className="btn btn-accent" onClick={()=>open({action:personId?"initial":"register"})}>
          {personId ? "Registrar custodia existente" : "+ Registrar llave"}</button>}
      </div>
    </header>
    {!personId && <div className="metrics grid grid-cols-2 md:grid-cols-4 gap-3">
      {Object.keys(filters).slice(0,4).map(s => <button key={s} className="card metric" aria-pressed={mode==="Inventario" && scope===s}
        onClick={()=>{filter(s);setMode("Inventario");search("");}}>
        <span>{s==="Todas"?"Registradas":s}</span><strong>{rows.filter(filters[s]).length}</strong>
        <small>{s==="Por devolver"?"Incluidas en entregadas":s==="Entregadas"?"Custodias de usuarios":s==="Todas"?"Inventario del club":"Listas para entregar"}</small>
      </button>)}
    </div>}
    {!!entries.length && <section className="card space-y-3">
      <header className="bar"><h2>Libro de socios · {entries.length} por revisar</h2>
        {!personId && <button className="btn" aria-pressed={mode==="Libro"} onClick={()=>{setMode(mode==="Libro"?"Inventario":"Libro");search("");}}>
          {mode==="Libro"?"Volver al inventario":"Revisar anotaciones"}</button>}</header>
      <p>Comprueba el reverso con el titular antes de confirmar. Estas anotaciones aún no cuentan como custodias.</p>
    </section>}
    <nav className="tools">
      {(personId?["Inventario","Movimientos"]:["Inventario","Movimientos","Sin verificar"]).map(m=>
        <button key={m} className="pill" aria-pressed={mode===m} onClick={()=>{setMode(m);search("");filter("Todas");}}>
          {m==="Sin verificar"?m+" · "+pending.length:m}</button>)}
    </nav>
    {!personId && <div className="card searchbox space-y-3">
      <div className="tools"><input type="search" className="grow" aria-label="Buscar en llaves" placeholder="Referencia, nombre, #socio o id:42" value={query} onChange={e=>search(e.target.value)}/>
        {query && <button className="link" onClick={()=>search("")}>Limpiar</button>}</div>
      {mode==="Inventario" && <div className="tools key-filters">{Object.keys(filters).map(s=>
        <button key={s} className="pill" aria-pressed={scope===s} onClick={()=>filter(s)}>{s}</button>)}</div>}
      {mode==="Inventario" && <select className="key-mobile w-full" aria-label="Filtrar por estado" value={scope} onChange={e=>filter(e.target.value)}>
        {Object.keys(filters).map(s=><option key={s} value={s}>{s} · {rows.filter(filters[s]).length}</option>)}
      </select>}
    </div>}
    {(mode==="Libro" || personId && mode==="Inventario") && entries.filter(e=>matches(e.reference,e.userId,null)).map(e=>{
      const owner = byId.get(e.userId);
      return <article className="card space-y-2" key={e.sourceRow}>
        <div className="bar"><strong className="number text-lg">{e.reference}</strong><small>Libro · fila {e.sourceRow}</small></div>
        <a className="link" href={href(e.userId)}>{owner ? name(owner) : "ID "+e.userId}</a>
        {e.duplicate && <p role="alert">La referencia aparece en dos fichas. Contrasta ambas antes de decidir.</p>}
        <div className="tools">
          <button className="btn btn-accent" onClick={()=>open({action:"initial",entry:e})}>Validar custodia</button>
          <button className="btn" onClick={()=>open({action:"dismiss",entry:e})}>Archivar con motivo</button>
        </div>
      </article>;
    })}
    {mode==="Libro" ? null : mode==="Sin verificar" ? <section className="card space-y-3">
      <h2>Revisión inicial del censo</h2>
      <p>Abre cada ficha para registrar una custodia o confirmar que la persona no tiene llave.</p>
      {pending.filter(p=>matches(null,p.id,null)).map(p=><a className="link block" key={p.id} href={href(p.id)}>{name(p)} →</a>)}
    </section> : mode==="Movimientos" ? <section className="card">{history(logs.filter(l=>matches(l.reference,l.userId,l.external)))}</section> :
    <div className="roster">
      {!visible.length && <div className="card">{personId ? person?.checked?"Sin llave · confirmado":"Sin custodias registradas" :
        !rows.length?"Empieza registrando las referencias que hayas comprobado en el reverso de cada llave.":"Sin coincidencias."}</div>}
      {visible.map(k=>{
        const p = k.holderId ? byId.get(k.holderId) : null;
        const actions = (Object.keys(transitions[k.state]) as Operation[]).filter(a=>
          (a!=="keep" || p?.eligible) && (a!=="replace" || p?.eligible || k.external));
        const active = selected === k.id;
        return <article className="key-entry" key={k.id}>
          <div className="key-row">
            <button className="number text-left text-lg" aria-expanded={active} onClick={()=>expand(active?undefined:k.id)}>{k.reference}</button>
            <span className="key-state" data-state={k.state}>{states[k.state]}</span>
            <div>{p ? <a className="link" href={href(p.id)}>{name(p)}</a> : k.external}
              {(p||k.external) && <small className="block">{k.since?"Desde "+day(k.since):day(null)}</small>}</div>
            <button className="btn" aria-expanded={active} onClick={()=>expand(active?undefined:k.id)}>{active?"Cerrar":"Gestionar"}</button>
          </div>
          {active && <div className="p-4 space-y-3 bg-[var(--tint)]">
            <div className="tools">{[...actions,"correct" as const].map(a=>
              <button className="btn" key={a} onClick={()=>open({action:a,row:k})}>{operations[a]}</button>)}</div>
            <h2>Movimientos de la llave</h2>{history(logs.filter(l=>l.keyId===k.id))}
          </div>}
        </article>;
      })}
    </div>}
    {dialog && <KeyDialog {...dialog} person={person} {...inventory} onClose={()=>open(undefined)} />}
  </section>;
}
