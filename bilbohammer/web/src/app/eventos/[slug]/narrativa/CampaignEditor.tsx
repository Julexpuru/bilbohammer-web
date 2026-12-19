"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { ArticleBlocksEditor, serializeBlock, useArticleBlocks } from "@/app/novedades/ArticleBlocksEditor";
import type { ArticleBlock } from "@/app/novedades/data";
import { uploadBannerFile } from "@/lib/events/uploads";
import { campaignBlocks } from "@/lib/events/campaign-blocks";
import { saveCampaign } from "./actions";

type Props = {
  eventId: string; slug: string; initial: ArticleBlock[];
  showChapters: boolean; showGenerals: boolean; showMap: boolean;
};

export default function CampaignEditor({ eventId, slug, initial, showChapters, showGenerals, showMap }: Props) {
  const [blocks, setBlocks] = useArticleBlocks(initial);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");
  const router = useRouter();

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    const form = new FormData(event.currentTarget);
    form.set("eventId", eventId);
    form.set("slug", slug);
    const files = blocks.filter(b => b.file);
    if (files.some(b => b.file && (!/^image\/(jpeg|png|gif|webp)$/.test(b.file.type) || b.file.size > 6 * 1024 * 1024 || !b.file.size))) {
      setNotice("Selecciona imágenes JPG, PNG, GIF o WebP de hasta 6 MB cada una.");
      return;
    }
    const check = campaignBlocks.safeParse(blocks.map(b => b.file ? { ...b, src: "/uploads/preview" } : b));
    if (!check.success) {
      const issue = check.error.issues[0];
      setNotice(issue.path.length ? `Revisa el bloque ${Number(issue.path[0]) + 1}. Comprueba la dirección de la imagen y la longitud de los textos.` : issue.message);
      return;
    }
    setBusy(true);
    setNotice("Guardando campaña…");
    try {
      const body: ArticleBlock[] = [];
      let uploaded = 0;
      for (const block of blocks) {
        const saved = await serializeBlock(block, async file => {
          setNotice(`Subiendo imagen ${++uploaded} de ${files.length}…`);
          return uploadBannerFile(file, { eventId });
        });
        if (block.file && saved.type === "image") {
          setBlocks(prev => prev.map(b => b.id === block.id ? { ...saved, id: b.id } : b));
          if (block.previewUrl) URL.revokeObjectURL(block.previewUrl);
        }
        body.push(saved);
      }
      const raw = JSON.stringify(body);
      if (new TextEncoder().encode(raw).length > 500000) throw new Error("Reduce el tamaño del texto antes de guardar.");
      form.set("blocks", raw);
      const error = await saveCampaign(form);
      if (error) setNotice(error);
      else {
        setNotice("Campaña guardada.");
        router.refresh();
      }
    } catch (error) {
      setNotice(error instanceof Error ? error.message : "No se pudo guardar la campaña. Conserva los cambios e inténtalo de nuevo.");
    } finally { setBusy(false); }
  }

  return <form onSubmit={submit} className="space-y-4">
    <fieldset disabled={busy} className="min-w-0 space-y-4">
      <div aria-busy={busy} ref={element => { if (element) element.inert = busy; }}>
        <ArticleBlocksEditor blocks={blocks} setBlocks={setBlocks} title="Trasfondo principal" />
      </div>
      <p className="text-sm text-[var(--muted)]">Imágenes JPG, PNG, GIF o WebP de hasta 6 MB. Para rodear una imagen con texto, colócala junto a un párrafo y elige su alineación.</p>
      <div className="flex flex-wrap gap-4 text-sm">
        <label><input type="checkbox" name="showChapters" defaultChecked={showChapters} /> Capítulos</label>
        <label><input type="checkbox" name="showGenerals" defaultChecked={showGenerals} /> Generales</label>
        <label><input type="checkbox" name="showMap" defaultChecked={showMap} /> Mapa</label>
      </div>
      <button className="rounded-full border border-white/20 px-4 py-2 text-sm hover:bg-white/10">Guardar configuración</button>
    </fieldset>
    {notice && <p role="status" className="text-sm">{notice}</p>}
  </form>;
}
