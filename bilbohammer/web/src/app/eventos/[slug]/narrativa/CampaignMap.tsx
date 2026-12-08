"use client";

import { useState } from "react";
import { moveGeneral } from "./actions";

type General = { id: string; name: string; imageUrl: string | null; mapX: number | null; mapY: number | null };

export default function CampaignMap({ imageUrl, generals, canManage, eventId, slug }: { imageUrl: string; generals: General[]; canManage: boolean; eventId: string; slug: string }) {
  const [selected, setSelected] = useState("");
  const [point, setPoint] = useState<{ x: number; y: number } | null>(null);
  return <div className="space-y-3">
    {canManage && <><label className="block text-sm">Selecciona un general y pulsa sobre el mapa para situarlo
      <select value={selected} onChange={(e) => { setSelected(e.target.value); setPoint(null); }} className="ml-2 rounded-lg bg-black/40 p-2"><option value="">Seleccionar general</option>{generals.map((g) => <option key={g.id} value={g.id}>{g.name}</option>)}</select>
    </label></>}
    <div className={`relative inline-block max-w-full ${selected ? "cursor-crosshair" : ""}`} onClick={(e) => {
      if (!canManage || !selected) return;
      const rect = e.currentTarget.getBoundingClientRect();
      setPoint({ x: Math.max(0, Math.min(100, (e.clientX - rect.left) / rect.width * 100)), y: Math.max(0, Math.min(100, (e.clientY - rect.top) / rect.height * 100)) });
    }}>
      <img src={imageUrl} alt="Mapa de la campaña" className="block h-auto max-w-full" />
      {generals.filter((g) => g.mapX != null && g.mapY != null && !(point && g.id === selected)).map((g) => <span key={g.id} title={g.name} style={{ left: `${g.mapX}%`, top: `${g.mapY}%` }} className="absolute flex h-10 w-10 -translate-x-1/2 -translate-y-1/2 items-center justify-center overflow-hidden rounded-full border-2 border-white bg-black text-xs font-bold">{g.imageUrl ? <img src={g.imageUrl} alt={g.name} className="h-full w-full object-cover" /> : g.name.slice(0, 2)}</span>)}
      {point && <span style={{ left: `${point.x}%`, top: `${point.y}%` }} className="absolute h-6 w-6 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-white bg-amber-500" />}
    </div>
    {point && selected && <form action={async (form) => { await moveGeneral(form); setPoint(null); }}>{[ ["eventId", eventId], ["slug", slug], ["id", selected], ["x", String(point.x)], ["y", String(point.y)] ].map(([name, value]) => <input key={name} type="hidden" name={name} value={value} />)}<button className="rounded-full border border-white/20 px-4 py-2 text-sm hover:bg-white/10">Guardar posición seleccionada</button></form>}
  </div>;
}
