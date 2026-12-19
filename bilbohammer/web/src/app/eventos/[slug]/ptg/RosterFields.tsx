"use client";

import { useEffect, useState } from "react";
import { RichTextEditor } from "@/components/ui/RichTextEditor";
import { rosterHtml, scrollKeys, type PtgRosterData, type ScrollKey } from "@/lib/events/ptg-roster";

export const input = "mt-1 w-full min-w-0 rounded-xl border border-white/15 bg-black/30 px-3 py-2 text-sm";
export const button = "rounded-xl border border-white/20 px-4 py-2 text-sm hover:bg-white/10 disabled:opacity-50";
export const removeButton = "rounded-xl border border-red-400/40 bg-red-500/10 px-4 py-2 text-sm text-red-200 hover:bg-red-500/20";
export const card = "min-w-0 space-y-3 rounded-2xl border border-white/10 p-3 sm:p-5";

export function Sections<T extends string>({ labels, active, select }: {
  labels: readonly T[]; active: T; select: (key: T) => void;
}) {
  return <div className="flex flex-wrap gap-2">
    {labels.map(label => <button key={label} type="button" aria-pressed={label === active}
      className={`rounded-full border px-3 py-2 text-xs uppercase tracking-widest ${label === active
        ? "border-white/80 bg-white/10 text-white" : "border-white/10 text-[var(--muted)] hover:border-white/40"}`}
      onClick={() => select(label)}>{label}</button>)}
  </div>;
}

export function Choice({ label, value, options, onChange }: {
  label: string; value: string; options: string[]; onChange: (value: string) => void;
}) {
  return <label className="block min-w-0 text-sm">{label}
    <select className={input} value={value} onChange={e => onChange(e.target.value)}>
      <option value="">Seleccionar</option>
      {value && !options.includes(value) && <option value={value}>{value} (anterior)</option>}
      {options.map(v => <option key={v}>{v}</option>)}
    </select>
  </label>;
}

export function Notes({ label, value, disabled, onChange, suggestions }: {
  label: string; value: string; disabled: boolean; onChange: (html: string) => void; suggestions?: string[];
}) {
  return <div className="min-w-0 space-y-2 text-sm">
    <p>{label}</p>
    {!!suggestions?.length && <select aria-label={`Añadir referencia a ${label}`} className={input} value=""
      onChange={e => { if (e.target.value) onChange(value + "<div>" + rosterHtml(e.target.value, false) + "</div>"); }}>
      <option value="">Añadir referencia…</option>
      {suggestions.map(v => <option key={v}>{v}</option>)}
    </select>}
    <RichTextEditor ariaLabel={label} preserveWhitespace disabled={disabled} value={value} className="[&_[role=textbox]]:min-h-28 [overflow-wrap:anywhere] [&_ol]:list-decimal [&_ul]:list-disc [&_ol]:pl-5 [&_ul]:pl-5"
      onChange={html => { if (!disabled && value !== html) onChange(rosterHtml(html, true)); }} />
  </div>;
}

export function ReadNotes({ label, value }: { label: string; value: string }) {
  const html = rosterHtml(value, true);
  if (!html.replace(/<[^>]*>|&nbsp;/g, "").trim()) return null;
  return <section className="min-w-0 space-y-2 [overflow-wrap:anywhere]">
    <h3 className="text-xs font-semibold uppercase tracking-widest text-[var(--muted)]">{label}</h3>
    <div className="text-sm leading-6 [&_ol]:list-decimal [&_ul]:list-disc [&_ol]:pl-5 [&_ul]:pl-5"
      dangerouslySetInnerHTML={{ __html: html }} />
  </section>;
}

const scrolls: Record<ScrollKey, string> = {
  anvil: "Yunque de la Apoteosis y puntos de destino",
  ghyranRegiment: "Regimiento de Ghyran y reglas",
  ghyranPlace: "Lugar de Ghyran",
};

export function BattleScrolls({ roster, change, endpoint, busy, setBusy, editing }: {
  roster: PtgRosterData; change: (patch: Partial<PtgRosterData>) => void;
  endpoint: string; busy: boolean; setBusy: (busy: boolean) => void; editing: boolean;
}) {
  const [notice, setNotice] = useState("");
  useEffect(() => { if (!editing) setNotice(""); }, [editing]);
  const [active, select] = useState(scrolls.anvil);
  const key = scrollKeys.find(k => scrolls[k] === active)!;
  const images = roster.images[key];
  const setImages = (ids: string[]) => change({ images: { ...roster.images, [key]: ids } });
  async function upload(files: File[]) {
    if (files.length + images.length > 12) return setNotice("Máximo de 12 imágenes por sección.");
    setBusy(true);
    const ids = [...images];
    try {
      for (const file of files) {
        setNotice("Subiendo " + file.name + "…");
        const response = await fetch(endpoint, { method: "POST", headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ type: file.type, size: file.size }) });
        const result = await response.json();
        if (!response.ok) return setNotice(result.error);
        const put = await fetch(result.uploadUrl, { method: "PUT", headers: { "Content-Type": file.type }, body: file });
        if (!put.ok) throw new Error();
        ids.push(result.id);
        setImages([...ids]);
      }
      setNotice("Imágenes subidas. Guarda el roster para conservar los cambios.");
    } catch { setNotice("No se pudo subir la imagen. Revisa la conexión y los permisos del almacenamiento privado."); }
    finally { setBusy(false); }
  }
  return <section className={card}>
    <Sections labels={scrollKeys.map(k => scrolls[k])} active={active} select={label => { select(label); setNotice(""); }} />
    <h2 className="text-xl font-semibold">{active}</h2>
    {images.map((id, i) => <div key={id} className="space-y-2">
      <a target="_blank" rel="noreferrer" href={endpoint + "?id=" + id}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img className="mx-auto max-h-[75vh] max-w-full rounded-xl object-contain" src={endpoint + "?id=" + id} alt={active + " · " + (i + 1)} />
      </a>
      {editing && <button type="button" className={removeButton} onClick={() => setImages(images.filter(v => v !== id))}>Quitar imagen {i + 1}</button>}
    </div>)}
    {editing ? <>
      <label className="block text-sm">Añadir imágenes · JPG, PNG o WebP · 8 MB por imagen
        <input className={input} type="file" accept="image/png,image/jpeg,image/webp" multiple onChange={e => {
          const files = Array.from(e.target.files ?? []);
          e.target.value = "";
          if (files.length) void upload(files);
        }} />
      </label>
      {notice && <p role="status" className="text-sm">{notice}</p>}
      <Notes key={key} label="Aclaraciones" value={roster[key]} disabled={busy} onChange={v => change({ [key]: v })} />
    </> : <>
      <ReadNotes label="Aclaraciones" value={roster[key]} />
      {!images.length && !roster[key] && <p className="text-sm text-[var(--muted)]">Aún no hay imágenes ni aclaraciones.</p>}
    </>}
  </section>;
}
