"use client";

import { createContext, useContext, useEffect, useRef, useState } from "react";
import { formatClubDateTime } from "@/lib/date-format";
import { Avatar } from "@/components/profile/Avatar";
import { display, labels, post, title } from "./directory-model";
import type { Person } from "./table-config";
import "./users.css";

export function Identity({ p, large = false }: { p: Person; large?: boolean }) {
  return <div className="flex items-center gap-3 min-w-0">
    <div className="shrink-0"><Avatar avatarUrl={p.avatar} displayName={title(p)} size={large ? 72 : 40} /></div>
    <div className="min-w-0">
      <strong className={large ? "text-2xl" : "text-base"}>{title(p)}</strong>
      <div className="muted text-sm">{p.nick && "@" + p.nick + " · "}ID {p.id}</div>
      <div className="flex flex-wrap gap-1 mt-1">
        {p.former && <span className="tag">Antiguo socio</span>}
        {p.issue && <span className="tag" title={p.issue}>Requiere revisión</span>}
        {p.system && <span className="tag">Sistema</span>}
        {p.roles.split(", ").filter(r => r && r !== "SOCIO").map(r => <span key={r} className="tag">{r}</span>)}
      </div>
    </div>
  </div>;
}

export function Copy({ value, label }: { value: string; label: string }) {
  const [status, set] = useState("");
  useEffect(() => {
    if (!status) return;
    const timer = setTimeout(() => set(""), 2400);
    return () => clearTimeout(timer);
  }, [status]);
  return <button type="button" className="copy" title={"Copiar " + label} aria-label={"Copiar " + label}
    onClick={async () => {
      try { await navigator.clipboard.writeText(value); set("Copiado"); }
      catch { set("Copia manualmente"); }
    }}><span aria-live="polite">{status || "⧉"}</span></button>;
}

const MailAvailable = createContext(false);

export function ClubMail({ available, children }: { available: boolean; children: React.ReactNode }) {
  return <MailAvailable.Provider value={available}>
    {!available && <p className="mb-4 text-sm text-[var(--muted)]">
      El correo del club está sin configurar. Pulsa una dirección para abrir tu aplicación de correo o copia la dirección.
    </p>}
    {children}
  </MailAvailable.Provider>;
}

function Compose({ p, label, email }: { p: Person; label: string; email: string }) {
  const available = useContext(MailAvailable);
  const modal = useRef<HTMLDialogElement>(null);
  const [subject, setSubject] = useState("");
  const [text, setText] = useState("");
  const [stage, setStage] = useState("draft");
  const [error, fail] = useState("");
  useUnsaved(!!(subject || text));
  function close() {
    if (stage === "sending" || ((subject || text) && !confirm("¿Descartar el mensaje?"))) return;
    modal.current?.close();
    setSubject(""); setText(""); setStage("draft"); fail("");
  }
  async function send() {
    setStage("sending");
    fail("");
    try {
      await post(p.id + "/message", { purpose: label === "Acceso" ? "access" : "contact", expected: email, subject, text });
      setText(""); setSubject(""); setStage("sent");
    } catch (e) { fail((e as Error).message); setStage("draft"); }
  }
  if (!available) return null;
  return <>
    <button className="copy inline-flex items-center justify-center" aria-label={"Escribir a " + email} title="Escribir desde la web" onClick={() => modal.current?.showModal()}>
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" aria-hidden="true">
        <rect x="2" y="4" width="20" height="16" rx="3" /><path d="m3 6 9 7 9-7" />
      </svg>
    </button>
    <dialog ref={modal} aria-label="Correo del club" className="card w-[min(92vw,32rem)] text-[var(--text)] backdrop:bg-black/60"
      onCancel={e => { e.preventDefault(); close(); }}>
      <form className="space-y-4" onSubmit={e => { e.preventDefault(); if (stage === "draft") setStage("review"); }}>
        <h2>Correo del club · {title(p)}</h2>
        <p>{label} · <strong>{email}</strong></p>
        {stage === "sent" ? <p role="status">Mensaje enviado al servidor de correo.</p> : stage === "draft" ? <>
          <label className="block">Asunto<input className="block w-full" required maxLength={150} value={subject} onChange={e => setSubject(e.target.value)} /></label>
          <label className="block">Mensaje<textarea className="block w-full" rows={6} required maxLength={5000} value={text} onChange={e => setText(e.target.value)} /></label>
        </> : <><strong>{subject}</strong><p className="whitespace-pre-line">{text}</p></>}
        {error && <p role="alert">{error}</p>}
        <div className="tools">
          <button type="button" className="btn" disabled={stage === "sending"} onClick={close}>Cerrar</button>
          {stage === "draft" && <button className="btn btn-accent" disabled={!subject.trim() || !text.trim()}>Revisar mensaje</button>}
          {stage === "review" && <>
            <button type="button" className="btn" onClick={() => setStage("draft")}>Editar</button>
            <button type="button" className="btn btn-accent" onClick={send}>Confirmar envío</button>
          </>}
          {stage === "sending" && "Enviando…"}
        </div>
      </form>
    </dialog>
  </>;
}

export function Emails({ p }: { p: Person }) {
  const same = p.email === p.contactEmail;
  return <div className="grid gap-1 min-w-0">
    {(same ? [["Contacto y acceso", p.email]] : [["Contacto", p.contactEmail], ["Acceso", p.email]]).map(([label,email]) =>
      <div className="flex items-center gap-2 justify-between" key={label}>
        <div className="min-w-0"><div className="caption">{label}</div>
          <a className="hover:underline" href={"mailto:" + encodeURIComponent(email).replace("%40","@")}>{email}</a></div>
        <div className="flex items-center"><Copy label={"correo de " + label.toLowerCase()} value={email} />{!p.system && <Compose p={p} label={label} email={email} />}</div>
      </div>)}
  </div>;
}

type Entry = { id: number; userLabel: string; adminLabel: string; createdAt: string; changes: { field: string; before?: string; after?: string }[] };
export function History({ id, preview = false }: { id?: string; preview?: boolean }) {
  const [entries, set] = useState<Entry[]>([]);
  const [cursor, more] = useState(0);
  const [next, setNext] = useState(0);
  const [status, message] = useState("Cargando…");
  useEffect(() => {
    const controller = new AbortController();
    const params = new URLSearchParams();
    if (id) params.set("userId", id);
    if (preview) params.set("preview","1");
    if (cursor) params.set("before",String(cursor));
    message("Cargando…");
    fetch("/api/admin/users/history?" + params, { signal: controller.signal, cache: "no-store" })
      .then(async r => {
        if (!r.ok) throw new Error();
        const { entries: data } = await r.json();
        if (controller.signal.aborted) return;
        set(old => cursor ? [...old, ...data] : data);
        setNext(data.length === 100 ? data[99].id : 0);
        message("");
      }).catch(() => { if (!controller.signal.aborted) message("No se pudo consultar el historial."); });
    return () => controller.abort();
  }, [id, preview, cursor]);
  return <section className="card space-y-3">
    <h2>{preview ? "Últimos cambios" : "Historial de cambios"}</h2>
    {entries.map(e => <article key={e.id} className="border-t border-[var(--hairline)] pt-3">
      <div className="muted">{formatClubDateTime(e.createdAt, { dateStyle: "medium", timeStyle: "short" })} · {e.adminLabel}</div>
      {!id && <strong>{e.userLabel}</strong>}
      {e.changes.map((c,i) => <div key={i}>{labels[c.field] ?? c.field} · {"before" in c ? display(c.before) + " → " + display(c.after) : "Modificación registrada"}</div>)}
    </article>)}
    <p role="status">{status || (!entries.length && "Sin cambios registrados.")}</p>
    {!!next && !status && <button className="btn" onClick={() => more(next)}>Ver anteriores</button>}
  </section>;
}

export function useUnsaved(dirty: boolean) {
  useEffect(() => {
    if (!dirty) return;
    const warn = (e: BeforeUnloadEvent) => { e.preventDefault(); e.returnValue = true; };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);
}
