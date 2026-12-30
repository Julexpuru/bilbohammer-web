"use client";

import { useEffect, useState, type FormEvent } from "react";
import { formatClubDateTime } from "@/lib/date-format";
import { base, canActivate, display, labels, numbered, post, role, title, update, type Changes } from "./directory-model";
import { Copy, Emails, History, Identity, useUnsaved } from "./common";
import { Membership, type Period } from "./Membership";
import type { Person } from "./table-config";

import { states } from "@/lib/club-keys";
import { KeyPanel } from "./KeyPanel";
const tabs = { resumen: "Resumen", datos: "Datos administrativos", membresia: "Membresía", llaves:"Llaves", perfil: "Perfil público", acceso: "Acceso y permisos", historial: "Historial" };
const date = (value: string) => value ? formatClubDateTime(value, { dateStyle: "medium" }) : "Sin registrar";

function Activation({ p }: { p: Person }) {
  const [verified, check] = useState(false);
  const [busy, pending] = useState(false);
  const [error, fail] = useState("");
  const [link, set] = useState("");
  async function generate() {
    pending(true);
    fail("");
    try {
      const data = await post("activation", { userId: Number(p.id), email: p.email });
      set(location.origin + "/register/activar#" + data.token);
    } catch (e) { fail((e as Error).message); }
    finally { pending(false); }
  }
  return <section className="card space-y-3">
    <h2>Activación de contraseña local</h2>
    <p>{p.google && "La cuenta ya tiene Google vinculado. "}El enlace es de un solo uso, caduca en 24 horas y sustituye al anterior. No se envía automáticamente.</p>
    {link ? <>
      <p>Compártelo únicamente por el correo de acceso verificado <strong>{p.email}</strong>.</p>
      <div className="tools"><input className="grow" readOnly aria-label="Enlace de activación" value={link} onFocus={e => e.target.select()} />
        <Copy label="enlace de activación" value={link} /></div>
      <button className="btn" onClick={() => { set(""); check(false); }}>Ocultar enlace</button>
    </> : <>
      <label className="block"><input type="checkbox" checked={verified} onChange={e => check(e.target.checked)} /> He verificado el correo de acceso de {title(p)} · <strong>{p.email}</strong></label>
      <button className="btn btn-accent" disabled={busy || !verified} onClick={generate}>Generar enlace de activación</button>
    </>}
    {error && <p role="alert">{error}</p>}
  </section>;
}

export function Detail({ p, self, games, factions, initialTab, periods = [], isAdmin = false }: {
  p: Person; self: boolean; games: string[]; factions: string[]; initialTab: string; periods?: Period[]; isAdmin?: boolean;
}) {
  const [tab, select] = useState(initialTab === "movimiento" ? "membresia" : initialTab === "editar" ? (p.hasRecord ? "datos" : "perfil") : initialTab === "activar" ? "acceso" : Object.keys(tabs).includes(initialTab) ? initialTab : "resumen");
  const [autoOpen, setAutoOpen] = useState(initialTab === "movimiento");
  const [editing, edit] = useState(initialTab === "editar" && !p.system ? (p.hasRecord ? "datos" : "perfil") : "");
  const [draft, set] = useState<Changes>({});
  const [busy, pending] = useState(false);
  const [error, fail] = useState("");
  const [review, preview] = useState(false);
  const [password, secret] = useState("");
  const [repeat, again] = useState("");
  const [success, notify] = useState(false);
  useEffect(() => {
    if (new URLSearchParams(location.search).has("saved")) {
      notify(true);
      history.replaceState(history.state, "", location.pathname + "?tab=" + tab);
    }
  }, [tab]);
  const original: Changes = {
    name: p.name, nick: p.nick, descripcion: p.descripcion, firstName: p.firstName, lastName: p.lastName,
    contactEmail: p.shared ? null : p.contactEmail, email: p.email, etiquetas: p.etiquetas, isActive: p.isActive,
    redactor: role(p,"REDACTOR"), admin: role(p,"ADMIN"), junta: role(p,"JUNTA"),
  };
  const fields = { ...original, ...draft };
  const changes = Object.fromEntries(Object.entries(draft).filter(([k,v]) => v !== original[k]));
  const revoking = self && (changes.admin === false || changes.junta === false);
  const leaving = revoking && !fields.admin && !fields.junta;
  const dirty = Object.keys(changes).length > 0 || !!password || !!repeat;
  useUnsaved(dirty && !busy);
  function go(next: string, action = "") {
    if (busy || (dirty && !confirm("¿Descartar los cambios sin guardar?"))) return;
    setAutoOpen(false); select(next); edit(action); fail(""); set({}); preview(false); secret(""); again(""); notify(false);
  }
  async function save(e: FormEvent) {
    e.preventDefault();
    fail("");
    if (editing === "password" && password !== repeat) { fail("Las contraseñas no coinciden."); return; }
    if (!review) { preview(true); return; }
    pending(true);
    try {
      if (editing === "password") await post(p.id + "/password", { password, confirm: repeat });
      else await post("bulk-update", { updates: [update(p,changes)] });
      window.location.replace(leaving ? "/mi-perfil" : base + "/" + p.id + "?tab=" + tab + "&saved=1");
    } catch (err) { fail((err as Error).message); pending(false); }
  }
  function input(k: string, type = "text") {
    const props = { value: String(fields[k] ?? ""), onChange: (e: { target: { value: string } }) => set({ ...draft, [k]: e.target.value }) };
    return <label className="block" key={k}>{labels[k]}
      {k === "descripcion" ? <textarea className="block w-full" rows={5} {...props} /> :
        <input type={type} className="block w-full" required={type === "email" || ["firstName","lastName"].includes(k)} {...props} />}
    </label>;
  }
  function button(action: string, label: string) {
    return !p.system && <button className="btn" onClick={() => go(tab,action)}>{label}</button>;
  }
  const access = <section className="card space-y-3">
    <h2>Acceso a la web</h2>
    <dl><dt>Cuenta</dt><dd>{p.isActive ? "Activa" : "Desactivada"}</dd>
      <dt>Contraseña local</dt><dd>{p.local ? "Configurada" : "Sin configurar"}</dd>
      <dt>Google</dt><dd>{p.google ? "Vinculado" : "Sin vincular"}</dd>
      <dt>Último inicio de sesión</dt><dd>{p.lastLoginAt ? formatClubDateTime(p.lastLoginAt,{ dateStyle:"medium", timeStyle:"short" }) : "Sin registrar"}</dd>
      <dt>Creación</dt><dd>{date(p.createdAt)}</dd></dl>
    {tab === "resumen" ? <button className="btn" onClick={() => go("acceso")}>{canActivate(p) ? "Activar contraseña" : "Gestionar acceso"}</button> :
      <div className="tools">{button("email","Modificar correo de acceso")}{button("password","Cambiar contraseña")}</div>}
  </section>;
  const admin = <section className="card space-y-3">
    <h2>Datos administrativos</h2>
    {!p.hasRecord ? <p>Sin ficha censal.</p> : <dl>
      <dt>Nombre</dt><dd>{p.firstName}</dd><dt>Apellidos</dt><dd>{p.lastName}</dd>
    </dl>}
    <p>ID permanente · {p.id}</p>
    {p.hasRecord && button("datos","Editar datos administrativos")}
  </section>;
  const latest = periods.find(m => !m.voided);
  const membership = !p.system && <section className="card space-y-3">
    <h2>Membresía</h2>
    <p>{numbered(p) ? "Socio vigente" : p.former ? "Antiguo socio" : "Sin membresía vigente"}</p>
    {p.issue && <p role="alert">{p.issue}</p>}
    {latest && <dl>
      <dt>{latest.ended ? "Último número" : "N.º reutilizable"}</dt><dd>{latest.memberNumber}</dd>
      <dt>Alta</dt><dd>{!latest.started ? "No consta" : latest.legacy ?
        formatClubDateTime(latest.started,{month:"long",year:"numeric"}) : date(latest.started)}</dd>
      {latest.ended && <><dt>Baja</dt><dd>{date(latest.ended)}</dd></>}
    </dl>}
    <button className="btn" onClick={() => go("membresia")}>Gestionar membresía</button>
  </section>;
  const profile = <section className="card space-y-3">
    <h2>Perfil público</h2>
    <dl><dt>Nombre de perfil</dt><dd>{p.name || "—"}</dd><dt>Nick</dt><dd>{p.nick || "—"}</dd></dl>
    {tab === "perfil" && <>
      <p className="whitespace-pre-line">{p.descripcion || "Sin descripción"}</p>
      <p>Juegos · {games.join(", ") || "—"}</p><p>Facciones · {factions.join(", ") || "—"}</p>
    </>}
    <div className="tools">{button("perfil","Editar perfil")}{p.isActive && numbered(p) && <a className="link" href={"/sobre-nosotros/tablon-de-socios/" + p.id}>Ver en el tablón ↗</a>}</div>
  </section>;
  const contact = <section className="card space-y-3"><h2>Correos</h2><Emails p={p} />
    <p className="muted">Contacto para comunicaciones del club. Acceso para iniciar sesión y activar la contraseña.</p>
    {p.shared && <p>El contacto utiliza el correo de acceso.</p>}
  </section>;
  return <main className="people space-y-5">
    <a className="link" href={base}>← Volver a Gestión de usuarios</a>
    <header className="card bar"><div role="heading" aria-level={1}><Identity p={p} large /></div>
      <div><div className="number text-2xl">{p.system ? "Sistema" : numbered(p) ? "Socio n.º " + p.memberNumber.padStart(3,"0") : p.former ? "Antiguo socio" : "Sin número de socio"}</div>
        <div>{p.isActive ? "● Cuenta activa" : "Cuenta desactivada"}</div></div>
    </header>
    {p.system && <p>Cuenta del sistema protegida. Solo consulta.</p>}
    <nav className="tools">{Object.entries(tabs).filter(([k]) => k !== "llaves" || !p.system).map(([k,v]) =>
      <button className="pill" key={k} aria-pressed={tab === k} onClick={() => go(k)}>{v}</button>)}</nav>
    {success && <p role="status">Cambios guardados.</p>}
    {editing ? <form onSubmit={save} className="card space-y-4">
      <h2>{review ? "Confirmar cambios" : "Editar"} · {title(p)}</h2>
      {review ? <>
        {editing === "password" && <p>Se sustituirá la contraseña local y se invalidará cualquier enlace de activación.</p>}
        {Object.entries(changes).map(([key,v]) => <p key={key}><strong>{labels[key]}</strong> · {display(original[key])} → {key === "contactEmail" && v === null ? "Usar correo de acceso" : display(v)}</p>)}
      </> : <>
        {editing === "datos" && <>
          {input("firstName")}{input("lastName")}
          <label><input type="checkbox" checked={fields.contactEmail === null} onChange={e => set({ ...draft, contactEmail: e.target.checked ? null : p.contactEmail })} /> Usar el correo de acceso para el contacto</label>
          {fields.contactEmail !== null && input("contactEmail","email")}
        </>}
        {editing === "perfil" && ["name","nick","descripcion"].map(k => input(k))}
        {editing === "email" && input("email","email")}
        {editing === "password" && <>
          <label className="block">Nueva contraseña<input className="block w-full" type="password" autoComplete="new-password" minLength={8} required value={password} onChange={e => secret(e.target.value)} /></label>
          <label className="block">Confirmar contraseña<input className="block w-full" type="password" autoComplete="new-password" minLength={8} required value={repeat} onChange={e => again(e.target.value)} /></label>
        </>}
        {editing === "roles" && <>
          {["redactor","junta","admin"].map(k => <label key={k} className="block"><input type="checkbox" disabled={!original[k] && ((self && k !== "redactor") || (k === "junta" && (!numbered(p) || !!p.issue)))} checked={!!fields[k]} onChange={e => set({ ...draft,[k]:e.target.checked })} /> {labels[k]}</label>)}
          {input("etiquetas")}
        </>}
      </>}
      {review && revoking && <p role="alert">{leaving
        ? "Perderás el acceso a Gestión de usuarios. Tras guardar volverás a Mi perfil. Otra persona autorizada tendrá que devolverte los permisos."
        : "Retirarás tus permisos de ese rol. Conservarás el acceso a Gestión de usuarios por tu otro rol."}</p>}
      {editing === "email" && <p>Comprueba el nuevo correo. Se anularán los enlaces de activación y se conservará la vinculación con Google. {p.shared && "También cambiará el correo de contacto."}</p>}
      {editing === "estado" && <p>Se {p.isActive ? "bloqueará" : "habilitará"} el acceso a la web. El censo, el número y la actividad se conservarán.</p>}
      {error && <p role="alert">{error}</p>}
      <div className="tools">
        <button type="button" className="btn" disabled={busy} onClick={() => review && editing !== "estado" ? preview(false) : go(tab)}>{review && editing !== "estado" ? "Seguir editando" : "Cancelar"}</button>
        <button className="btn btn-accent" disabled={!dirty || busy}>{busy ? "Guardando…" : review ? "Confirmar cambios" : "Revisar cambios"}</button>
      </div>
    </form> : <>
      {tab === "resumen" && <><div className="panels">{membership}{!p.system && <section className="card space-y-3">
        <h2>Llaves</h2>{p.keys.map(k => <p key={k.reference}>{k.reference} · {states[k.state]}</p>)}
        {!p.keys.length && <p>Sin custodias registradas</p>}
        <button className="btn" onClick={() => go("llaves")}>Consultar llaves</button>
      </section>}{access}{admin}{contact}{profile}</div><History id={p.id} preview /></>}
      {tab === "llaves" && !p.system && <KeyPanel personId={Number(p.id)} />}
      {tab === "membresia" && <Membership p={p} periods={periods} self={self} admin={isAdmin} open={autoOpen} />}
      {tab === "datos" && <div className="panels">{admin}{contact}</div>}
      {tab === "perfil" && profile}
      {tab === "historial" && <History id={p.id} />}
      {tab === "acceso" && <>
        {canActivate(p) && <Activation p={p} />}
        <div className="panels">{access}{contact}</div>
        <section className="card space-y-3"><h2>Permisos y etiquetas</h2><p>{p.roles || "Sin roles"}</p>
          <p>Etiquetas · {p.etiquetas || "—"}</p>{button("roles","Modificar permisos y etiquetas")}</section>
        {!self && !p.system && <section className="card space-y-3"><h2>Estado de la cuenta</h2>
          <p>Esta acción solo afecta al acceso a la web.</p>
          <button className="btn danger" onClick={() => { edit("estado"); set({ isActive: !p.isActive }); preview(true); }}>{p.isActive ? "Desactivar cuenta" : "Reactivar cuenta"}</button>
        </section>}
      </>}
    </>}
  </main>;
}
