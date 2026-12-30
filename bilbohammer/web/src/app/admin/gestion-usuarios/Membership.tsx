"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import { actions, corrections, reasons, today, type Action } from "@/lib/membership";
import { formatClubDateTime } from "@/lib/date-format";
import { base, initial, numbered, post, results, role, title } from "./directory-model";
import type { Person } from "./table-config";

export type Period = {
  id: number; memberNumber: number; started: string | null; ended: string | null;
  legacy: boolean; voided: boolean; reason: string | null; note: string | null;
  movements: { id: number; action: string; actorId: number; recordedAt: string; effective: string | null;
    memberNumber: number; priorNumber: number | null; priorDate: string | null; detail: string | null; removed: string[] }[];
};
const num = (n: number | string) => String(n).padStart(3,"0");
const date = (d?: string | null, legacy = false) => !d ? "No consta" :
  formatClubDateTime(d, legacy ? { month: "long", year: "numeric" } : { dateStyle: "medium" });
export const operation = (p: Person) => numbered(p) ? "Tramitar baja" : p.former ? "Tramitar reingreso" : "Dar de alta como socio";

export function Membership({ p, periods, self, admin, open }: {
  p: Person; periods: Period[]; self: boolean; admin: boolean; open?: boolean;
}) {
  const valid = periods.filter(m => !m.voided);
  const primary = numbered(p) ? "leave" : p.former ? "return" : "join";
  const allowed = !self && !p.system && (!p.issue || p.issue === "Rol de socio sin número");
  const [dialog, show] = useState<{ action: Action; period?: Period } | null>(open && allowed ? { action: primary, period: primary === "return" ? valid[0] : undefined } : null);
  const movements = periods.flatMap(m => m.movements).sort((a,b) => b.id-a.id);
  if (p.system) return <p>Cuenta del sistema protegida.</p>;
  return <>
    <section className="card space-y-3">
      <div className="bar"><h2>{numbered(p) ? "Membresía vigente" : p.former ? "Antiguo socio" : "Sin membresía vigente"}</h2>
        {allowed && <button className={"btn " + (numbered(p) ? "danger" : "btn-accent")} onClick={() => show({ action: primary, period: primary === "return" ? valid[0] : undefined })}>{operation(p)}</button>}
      </div>
      {p.issue && <p role="alert">{p.issue}. Comprueba los datos antes de continuar.</p>}
      {self && <p>Otra persona de la junta debe gestionar tu membresía.</p>}
      {valid.length ? <p>{numbered(p) ? "N.º " : "Último número histórico · "}{num(valid[0].memberNumber)}
        {" · "}Primera alta registrada · {date(valid.at(-1)?.started,valid.at(-1)?.legacy)}</p> :
        <p>No constan periodos de membresía registrados.</p>}
    </section>
    {!!periods.length && <h2>Historial de membresías</h2>}
    {periods.map(m => <section key={m.id} className="card space-y-3">
      <div className="bar">
        <strong className="number text-xl">N.º {num(m.memberNumber)}</strong>
        <span>Alta · {date(m.started,m.legacy)}{m.legacy && m.started && " (heredada)"}</span>
        <span>{m.voided ? "Anulada" : m.ended ? "Baja · " + date(m.ended) : "● Vigente"}</span>
      </div>
      {(m.reason || m.note) && <details><summary>Datos privados de la baja</summary><p>{m.reason}</p><p>{m.note}</p></details>}
      {allowed && !m.voided && <div className="tools">
        <button className="btn" onClick={() => show({ action: "start", period:m })}>Corregir alta</button>
        {m.ended && <button className="btn" onClick={() => show({ action: "end", period:m })}>Corregir baja</button>}
        {admin && !m.ended && <button className="btn" onClick={() => show({ action: "number", period:m })}>Corregir número</button>}
        {admin && m === valid[0] && ["leave","join","return"].includes(m.movements[0]?.action) &&
          <button className="btn danger" onClick={() => show({ action:"undo", period:m })}>Anular último movimiento</button>}
      </div>}
    </section>)}
    {!!movements.length && <section className="card space-y-3"><h2>Movimientos administrativos</h2>
      {movements.map(m => <div key={m.id}>
        <strong>{actions[m.action as Action]} · {m.priorNumber && num(m.priorNumber) + " → "}N.º {num(m.memberNumber)}</strong>
        <p>{m.priorDate && date(m.priorDate) + " → "}{m.effective && date(m.effective)} {m.detail}</p>
        <p className="muted">{formatClubDateTime(m.recordedAt,{dateStyle:"medium",timeStyle:"short"})} · Gestor ID {m.actorId}
          {!!m.removed.length && " · Retirados " + m.removed.join(", ")}</p>
      </div>)}
    </section>}
    {dialog && <MovementForm {...dialog} person={p} close={() => show(null)} />}
  </>;
}

export function MovementForm({ person:p, period, action, rows, close, remember }: {
  person?: Person; period?: Period; action: Action; rows?: Person[]; close: () => void; remember?: () => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const oldNumber = action === "return" ? period?.memberNumber : null;
  const joining = action === "join" || action === "return";
  const leaving = action === "leave";
  const correcting = !joining && !leaving;
  const [review, setReview] = useState(false);
  const [busy, pending] = useState(false);
  const [error, fail] = useState("");
  const [email, setEmail] = useState(p?.email ?? "");
  const [first, setFirst] = useState(p?.firstName ?? "");
  const [last, setLast] = useState(p?.lastName ?? "");
  const [contact, setContact] = useState(p && !p.shared ? p.contactEmail : "");
  const [when, setWhen] = useState((action === "start" ? period?.started : action === "end" ? period?.ended : today())?.slice(0,10) ?? "");
  const [number, setNumber] = useState(p?.memberNumber ?? "");
  const [reason, setReason] = useState("");
  const [note, setNote] = useState("");
  const [keep, setKeep] = useState(false);
  const [requestId] = useState(() => crypto.randomUUID());
  useEffect(() => {
    const modal = ref.current!;
    modal.showModal();
    return () => modal.close();
  }, []);
  const exact = rows?.find(row => row.email.toLowerCase() === email.trim().toLowerCase());
  const matches = rows ? [...new Set([email,contact,[first,last].join(" ")].filter(q => q.trim().length >= 3)
    .flatMap(q => results(rows,{ ...initial, q })))].filter(row => row !== exact) : [];
  const hasDate = action !== "number" && action !== "undo";
  const label = actions[action];
  async function submit(event: FormEvent) {
    event.preventDefault();
    if (busy || exact) return;
    if (joining && (!first.trim() || !last.trim())) {
      fail("Indica nombre y apellidos.");
      return;
    }
    pending(true); fail("");
    try {
      if (!review) {
        if (joining) setNumber(String((await post("membership",{ preview:true })).number));
        ref.current?.scrollTo(0,0);
        setReview(true);
        return;
      }
      const operation = {
        action: p && action === "join" ? "admit" : action, userId: p ? Number(p.id) : null, version: p?.updatedAt ?? null,
        ...(hasDate && { date: when }), ...(!p && { email }),
        ...(joining && { firstName:first, lastName:last, contactEmail:contact.trim() || null }),
        ...(leaving && { reason:reason || null, note, keepEditor:keep }),
        ...(correcting && { periodId:period?.id, detail:reason }),
        ...(action === "number" && { number:Number(number) }),
      };
      const result = await post("membership",{ requestId, operation, expected: joining ? Number(number) : Number(p?.memberNumber) || null });
      remember?.();
      const destination = base + "/" + result.id + "?tab=membresia&saved=1";
      if (p) location.replace(destination);
      else location.assign(destination);
    } catch (e) { fail((e as Error).message); setReview(false); }
    finally { pending(false); }
  }
  return <dialog ref={ref} className="movement" aria-labelledby="movement-title" onCancel={e => { e.preventDefault(); if (!busy) close(); }}>
    <form className="space-y-4" onSubmit={submit}>
      <h2 id="movement-title">{review ? "Confirmar " + label.toLowerCase() : label} de socio</h2>
      {p && <p><strong>{title(p)} · ID {p.id}</strong> · {p.email}{p.memberNumber && " · N.º " + num(p.memberNumber)}</p>}
      {p?.issue && <p role="alert">{p.issue}. Verifica la pertenencia al censo.</p>}
      {p && !p.isActive && <p role="alert">La cuenta seguirá desactivada.</p>}
      {!!p?.keys.length && (leaving || joining || action === "undo") && <p className="card">
        Llaves · {p.keys.map(k => k.reference).join(", ")}. {leaving
          ? "Las llaves en custodia quedarán pendientes de devolución. Se conservan las incidencias."
          : "Revisa las custodias en Llaves. El reingreso no cancela las devoluciones pendientes."}
      </p>}
      {period && <p>{oldNumber ? "Último periodo" : "Periodo"} n.º {num(period.memberNumber)} · {date(period.started,period.legacy)} — {period.ended ? date(period.ended) : "vigente"}</p>}
      {joining && <>
        {!p && <label>Correo de acceso<input required type="email" readOnly={review} value={email} onChange={e => setEmail(e.target.value)} /></label>}
        <div className="panels">
          <label>Nombre administrativo<input required readOnly={review} maxLength={120} value={first} onChange={e => setFirst(e.target.value)} /></label>
          <label>Apellidos<input required readOnly={review} maxLength={180} value={last} onChange={e => setLast(e.target.value)} /></label>
        </div>
        <label>Correo de contacto (opcional)<input type="email" readOnly={review} placeholder="Usar el de acceso" value={contact} onChange={e => setContact(e.target.value)} /></label>
        {(exact || matches.length > 0) && <section className="card space-y-2">
          <strong>{exact ? "Este correo ya tiene cuenta" : "Revisa las posibles coincidencias"}</strong>
          {[...(exact ? [exact] : []), ...matches].slice(0,6).map(row =>
            <a className="link block" key={row.id} href={base+"/"+row.id+"?tab=membresia"} onClick={remember}>
              {title(row)} · ID {row.id} · {row.email} · Abrir ficha</a>)}
        </section>}
        {review && oldNumber && oldNumber !== Number(number) && <p>Se asignará el menor número libre, aunque sea diferente del anterior.</p>}
        {review && <p className="number text-xl">Número propuesto · {num(number)}</p>}
        <p>{p ? "Conservará su cuenta, credenciales y actividad." : "Se creará una cuenta activa sin contraseña. Desde Acceso podrás generar el enlace de activación."} No se enviará correo.</p>
      </>}
      {hasDate && <label>Fecha de {label.toLowerCase()}<input type="date" required readOnly={review} max={today()} value={when} onChange={e => setWhen(e.target.value)} /></label>}
      {action === "number" && <label>Nuevo número<input type="number" min="1" required readOnly={review} value={number} onChange={e => setNumber(e.target.value)} /></label>}
      {!joining && <label>Motivo {leaving && "(opcional)"}<select required={correcting} disabled={review} value={reason} onChange={e => setReason(e.target.value)}>
        <option value="">Seleccionar motivo</option>{(leaving ? reasons : corrections).map(r => <option key={r}>{r}</option>)}
      </select></label>}
      {leaving && p && <>
        <label>Observaciones privadas (opcional)<textarea maxLength={300} readOnly={review} value={note} onChange={e => setNote(e.target.value)} /></label>
        <small>Evita datos sensibles, económicos o disciplinarios. {note.length}/300</small>
        <p>Se libera el n.º {num(number)}. Pasará a AMIGO y conservará cuenta y actividad. Se anularán los enlaces de activación.</p>
        {role(p,"JUNTA") && <p role="alert">Perderá obligatoriamente el permiso de Junta.</p>}
        {role(p,"ADMIN") && <p role="alert">Conservará el acceso de Administración.</p>}
        {role(p,"REDACTOR") && <label><input type="checkbox" checked={keep} disabled={review} onChange={e => setKeep(e.target.checked)} /> Conservar permiso de redacción</label>}
      </>}
      {action === "undo" && <p role="alert">{period?.ended ? "Se reabrirá el periodo con su número original. Los permisos adicionales retirados no se restaurarán." :
        "Se anulará el periodo y se liberará su número. La cuenta quedará como AMIGO."}</p>}
      {error && <p role="alert">{error}</p>}
      <div className="tools">
        <button type="button" className="btn" disabled={busy} onClick={() => review ? setReview(false) : close()}>{review ? "Volver" : "Cancelar"}</button>
        <button className={"btn " + (review && (leaving || action === "undo") ? "danger" : "btn-accent")} disabled={busy || !!exact}>
          {busy ? "Procesando…" : (review ? "Confirmar " : "Revisar ") + label.toLowerCase()}
        </button>
      </div>
    </form>
  </dialog>;
}
