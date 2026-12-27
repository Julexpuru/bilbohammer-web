"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { saveBattleLore } from "../report-actions";

export default function BattleLore({ eventId, battleId, notes }: { eventId: string; battleId: string; notes: string }) {
  const [original, setOriginal] = useState(notes);
  const [text, setText] = useState(notes);
  const [editing, setEditing] = useState(!notes);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const router = useRouter();
  const button = "rounded-xl border border-white/25 px-3 py-2 hover:bg-white/10";
  if (!editing) return <div className="space-y-4">
    <p className="whitespace-pre-wrap [overflow-wrap:anywhere]">{original || "Sin descripción"}</p>
    <button className={button} onClick={() => setEditing(true)}>Editar descripción</button>
  </div>;
  return <form className="space-y-3" onSubmit={async e => {
    e.preventDefault();
    const dialog = e.currentTarget.closest("dialog");
    const form = new FormData();
    for (const [k,v] of Object.entries({ eventId, battleId, original, notes: text })) form.set(k,v);
    setBusy(true); setError("");
    try {
      const result = await saveBattleLore(form);
      if (result.error) return setError(result.error);
      setOriginal(text.trim()); setEditing(false); dialog?.close(); router.refresh();
    } catch { setError("No se pudo guardar el relato. Conserva el texto y vuelve a intentarlo."); }
    finally { setBusy(false); }
  }}>
    <label className="block">Descripción y relato de la partida
      <textarea className="mt-2 block w-full rounded-xl border border-white/25 bg-slate-900 p-3" rows={10} maxLength={30000}
        disabled={busy} value={text} onChange={e => setText(e.target.value)} />
    </label>
    <p className="text-xs text-slate-300">{text.length} / 30 000 · Texto compartido por ambos jugadores. Al aprobar la partida lo podrán leer quienes vean el evento.</p>
    {error && <p role="alert" className="text-red-300">{error}</p>}
    <button disabled={busy || text.trim() === original} className={button + " bg-emerald-800 disabled:opacity-50"}>Guardar descripción</button>
  </form>;
}
