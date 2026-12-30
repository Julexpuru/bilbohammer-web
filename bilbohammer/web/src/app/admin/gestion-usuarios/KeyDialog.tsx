"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import { inCustody, operations, states, type KeyPerson, type KeyRow, type Operation } from "@/lib/club-keys";
import { today } from "@/lib/membership";
import { post } from "./directory-model";

import type { BookEntry } from "@/lib/club-keys";
export function KeyDialog({action,row,person,people,keys,entry,onClose}:{
  entry?:BookEntry;
  action:Operation;row?:KeyRow;person?:KeyPerson;people:KeyPerson[];keys:KeyRow[];onClose:()=>void;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const [requestId] = useState(()=>crypto.randomUUID());
  const [op,choose] = useState(action);
  const [keyId,setKey] = useState(row?.id);
  const key = keys.find(k=>k.id===keyId);
  const [reference,setReference] = useState(action==="replace"?"":entry?.reference || row?.reference || "");
  const [id,select] = useState(entry?.userId || person?.id || row?.holderId);
  const target = people.find(p=>p.id===id);
  const [reason,explain] = useState("");
  const [external,identify] = useState(row?.external || "");
  const [state,status] = useState(action==="correct" && row && !["notified","replaced"].includes(row.state) ? row.state : "available");
  const [extra,authorize] = useState(false);
  const [date,when] = useState(action==="initial"?"":action==="correct"?row?.since?.slice(0,10)||"":today());
  const [review,confirm] = useState(false);
  const [busy,saving] = useState(false);
  const [error,fail] = useState("");
  const correcting = op==="correct";
  const choosing = op==="deliver" || op==="initial" || correcting && inCustody(state);
  const service = op==="external" || correcting && state==="external";
  const additional = (choosing || op==="replace" || op==="keep") && !!id && keys.some(k=>k.holderId===id && inCustody(k.state) && k.id!==keyId);
  const editable = !key && op!=="none" && op!=="deliver" && op!=="dismiss" || correcting || op==="replace";
  const reasonRequired = additional || service || correcting || op==="retire" || op==="claim" || op==="dismiss";
  const historical = correcting || op==="initial" || op==="register";
  useEffect(()=>{ref.current?.showModal();},[]);
  async function submit(e:FormEvent) {
    e.preventDefault();
    if (busy) return;
    if (!review) {fail("");confirm(true);ref.current?.scrollTo(0,0);return;}
    saving(true);
    try {
      await post("keys",{requestId,sourceRow:entry?.sourceRow,action:op,keyId:key?.id??null,version:key?.version??null,
        userId:target?.id??null,userVersion:target?.version??null,reference,reason,external,extra,date:date||null,state});
      if (person) location.replace(location.pathname+"?tab=llaves");
      else location.reload();
    } catch (e) {fail((e as Error).message);confirm(false);saving(false);}
  }
  return <dialog ref={ref} className="movement" aria-labelledby="key-title" onCancel={e=>{e.preventDefault();if(!busy)onClose();}}>
    <form className="space-y-4" onSubmit={submit}>
      <h2 id="key-title">{review?"Confirmar · ":""}{operations[op]}</h2>
      {entry && <p>Libro · fila {entry.sourceRow} · {entry.reference}</p>}
      {op==="dismiss" && <p>Se conservará la anotación original sin crear ni modificar una custodia.</p>}
      {entry && op==="initial" && <label><input required disabled={review} type="checkbox"/> He comprobado la referencia y el titular.</label>}
      {row && <p>Llave <strong>{row.reference}</strong> · {states[row.state]} {row.external}</p>}
      {action==="register" && <label>Tipo de registro<select disabled={review} value={op} onChange={e=>{
        choose(e.target.value as Operation);status("available");when(e.target.value==="initial"?"":today());authorize(false);
      }}>{(["register","initial","external"] as const).map(a=><option key={a} value={a}>{operations[a]}</option>)}</select></label>}
      {editable && <label>{op==="replace"?"Nueva referencia":"Referencia del reverso"}
        <input required maxLength={64} readOnly={review} placeholder="Ej. 004/0123456789" value={reference} onChange={e=>setReference(e.target.value)}/>
        <small>Conserva los ceros y separadores. Si hay dudas, marca la llave en revisión.</small></label>}
      {op==="deliver" && !row && <label>Llave disponible<select required disabled={review} value={keyId??""} onChange={e=>setKey(Number(e.target.value))}>
        <option value="">Selecciona una llave</option>{keys.filter(k=>k.state==="available").map(k=><option key={k.id} value={k.id}>{k.reference}</option>)}
      </select></label>}
      {(correcting||op==="register") && <label>Situación comprobada<select disabled={review} value={state} onChange={e=>status(e.target.value as KeyRow["state"])}>
        {(["available","review","lost","retired","held","due","external"] as const).filter(s=>correcting||!["held","due","external"].includes(s))
          .map(s=><option key={s} value={s}>{states[s]}</option>)}</select></label>}
      {choosing && !person && !entry ? <label>Titular<select disabled={review} required value={id??""} onChange={e=>{select(Number(e.target.value));authorize(false);}}>
        <option value="">Selecciona una persona</option>
        {people.filter(p=>p.eligible || p.former && (op==="initial" || state==="due")).sort((a,b)=>a.label.localeCompare(b.label,"es")).map(p=>
          <option value={p.id} key={p.id}>{p.label} · {p.number?"#"+p.number:"Sin número"} · ID {p.id}</option>)}
      </select></label> : target && <p>{target.label} · ID {target.id}{target.number && " · #"+target.number}</p>}
      {op==="initial" && target && !target.number && <p>Si consta una baja quedará pendiente de devolución.</p>}
      {service && <label>Servicio responsable<input required maxLength={100} readOnly={review} value={external} onChange={e=>identify(e.target.value)}/></label>}
      {additional && <label><input required disabled={review} checked={extra} type="checkbox" onChange={e=>authorize(e.target.checked)}/> Autorizo excepcionalmente una llave adicional.</label>}
      {op==="notify" && <p>Registra una comunicación ya realizada. La web no envía avisos al edificio.</p>}
      {op==="receive" && <label><input type="checkbox" disabled={review} required/> Confirmo la recepción física. La llave quedará disponible.</label>}
      {op==="keep" && <p>Se mantendrá la fecha de entrega original y se cerrará la devolución pendiente.</p>}
      {op==="recover" && <p>Quedará en revisión hasta comprobar que se puede volver a utilizar.</p>}
      {correcting && <p>Se guardará un movimiento de rectificación. Comprueba el titular y la situación física.</p>}
      {op!=="dismiss" && <label>{correcting?"Fecha original de custodia":"Fecha efectiva"}{historical && " · dejar vacía si se desconoce"}
        <input type="date" readOnly={review} required={!historical} max={today()} value={date} onChange={e=>when(e.target.value)}/></label>}
      {reasonRequired && <label>Motivo breve, sin datos sensibles<textarea required maxLength={240} readOnly={review} value={reason} onChange={e=>explain(e.target.value)}/></label>}
      {error && <p role="alert">{error}</p>}
      <div className="tools">
        <button type="button" className="btn" disabled={busy} onClick={()=>review?confirm(false):onClose()}>{review?"Volver":"Cancelar"}</button>
        <button className="btn btn-accent" disabled={busy}>{busy?"Guardando…":review?"Confirmar operación":"Revisar operación"}</button>
      </div>
    </form>
  </dialog>;
}
