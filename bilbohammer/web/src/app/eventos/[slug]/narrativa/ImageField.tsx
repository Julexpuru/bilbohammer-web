"use client";

import { useEffect, useRef, useState } from "react";
import { uploadBannerFile } from "@/lib/events/uploads";
import { uploadToPresignedUrl } from "@/lib/uploads/presign-client";

export default function ImageField({ name, initial, eventId, canUpload, generalId }: { name: string; initial?: string | null; eventId: string; canUpload: boolean; generalId?: string }) {
  const [url, setUrl] = useState(initial ?? "");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const inputRef = useRef<HTMLInputElement>(null);
  useEffect(() => { inputRef.current?.setCustomValidity(busy ? "Espera a que termine la subida de la imagen." : ""); }, [busy]);
  return <div className="space-y-2">
    <label className="block text-sm">Dirección de la imagen<input ref={inputRef} className="mt-1 w-full rounded-lg bg-black/40 p-2" name={name} value={url} onChange={(e) => setUrl(e.target.value)} placeholder="https://…" /></label>
    {canUpload && <label className="block text-sm">Subir imagen <input type="file" accept="image/jpeg,image/png,image/webp,image/gif" disabled={busy} onChange={async (e) => {
      const file = e.target.files?.[0]; if (!file) return;
      setBusy(true); setError("");
      try {
        if (file.size === 0 || file.size > 6 * 1024 * 1024) throw new Error("La imagen debe ocupar entre 1 byte y 6 MB.");
        if (generalId) {
          const response = await fetch("/api/uploads/narrative-general", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ eventId, generalId, contentType: file.type }) });
          const result = await response.json();
          if (!response.ok) throw new Error(result.error ?? "No se pudo preparar la subida.");
          await uploadToPresignedUrl(file, result.uploadUrl, file.type);
          setUrl(result.publicUrl);
        } else setUrl(await uploadBannerFile(file, { eventId }));
      } catch (err) { setError(err instanceof Error ? err.message : "No se pudo subir la imagen."); } finally { setBusy(false); }
    }} /></label>}
    {busy && <p>Subiendo imagen; espera antes de guardar.</p>}{error && <p role="alert">{error}</p>}
  </div>;
}
