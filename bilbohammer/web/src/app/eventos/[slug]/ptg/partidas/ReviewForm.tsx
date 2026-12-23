"use client";

import { useState } from "react";
import { reviewBattle } from "../actions";

export default function ReviewForm({ eventId, battleId, slug, version }: { eventId: string; battleId: string; slug: string; version: string }) {
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  return <form className="flex flex-wrap gap-2" action={async form => {
    setBusy(true);
    try {
      const result = await reviewBattle(form);
      setError(result?.error ?? "");
    } catch { setError("No se pudo revisar la partida. Vuelve a intentarlo."); }
    finally { setBusy(false); }
  }}>
    <input type="hidden" name="eventId" value={eventId} />
    <input type="hidden" name="battleId" value={battleId} />
    <input type="hidden" name="version" value={version} />
    <input type="hidden" name="slug" value={slug} />
    <input className="min-w-0 flex-auto rounded-xl border border-white/15 bg-black/30 px-3 py-2" name="reason" maxLength={3000} placeholder="Motivo si se rechaza (opcional)" />
    <button disabled={busy} name="decision" value="APPROVED" className="rounded-xl border border-emerald-500/50 px-4 py-2">Aprobar</button>
    <button disabled={busy} name="decision" value="REJECTED" className="rounded-xl border border-red-500/50 px-4 py-2">Rechazar</button>
    {error && <p role="alert" className="w-full text-red-300">{error}</p>}
  </form>;
}
