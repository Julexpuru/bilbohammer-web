"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { uploadBannerFile } from "@/lib/events/uploads";
import { emptyMap, type MapData, type MapElement, type MapConnection } from "@/lib/events/narrative-map";
import { createMapSnapshot, moveGeneral, saveMap } from "./actions";

type General = { id: string; name: string; imageUrl: string | null; mapX: number | null; mapY: number | null };
type Snapshot = { id: string; title: string; chapter: string | null; createdAt: string; state: { imageUrl: string; map: MapData; generals: General[] } };
type Props = { imageUrl: string | null; map: MapData; revision: number; generals: General[]; snapshots: Snapshot[]; chapters: { id: string; title: string }[]; canManage: boolean; eventId: string; slug: string };
const input = "rounded-lg border border-white/15 bg-black/40 px-2 py-1 text-sm text-white";
const button = "rounded-lg border border-white/20 px-3 py-1.5 text-sm hover:bg-white/10 disabled:opacity-50";
const icons: Record<MapConnection["icon"], string> = { route: "🛤", sea: "⛵", portal: "✦", mountain: "⛰", none: "" };
const center = (item: MapElement) => ({ x: item.points.reduce((n, p) => n + p.x, 0) / item.points.length, y: item.points.reduce((n, p) => n + p.y, 0) / item.points.length });
const newId = () => crypto.randomUUID();

export default function CampaignMap({ imageUrl, map, revision, generals, snapshots, chapters, canManage, eventId, slug }: Props) {
  const router = useRouter();
  const [data, setData] = useState<MapData>(map ?? emptyMap());
  const [background, setBackground] = useState(imageUrl ?? "");
  const [dirty, setDirty] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [snapshotId, setSnapshotId] = useState("");
  const [mode, setMode] = useState<"select" | "node" | "region" | "move-node" | "general">("select");
  const [selected, setSelected] = useState("");
  const [selectedGeneral, setSelectedGeneral] = useState("");
  const [points, setPoints] = useState<{ x: number; y: number }[]>([]);
  const [connectionFrom, setConnectionFrom] = useState("");
  const [connectionTo, setConnectionTo] = useState("");
  const [snapshotTitle, setSnapshotTitle] = useState("");
  const [chapterId, setChapterId] = useState("");
  const snapshot = snapshots.find((item) => item.id === snapshotId);
  const view = snapshot?.state.map ?? data;
  const viewBackground = snapshot?.state.imageUrl ?? background;
  const viewGenerals = snapshot?.state.generals ?? generals;
  const editable = canManage && !snapshot;
  const change = (next: MapData) => { setData(next); setDirty(true); setMessage(""); };
  const updateElement = (id: string, patch: Partial<MapElement>) => change({ ...data, elements: data.elements.map((item) => item.id === id ? { ...item, ...patch } : item) });
  const updateConnection = (id: string, patch: Partial<MapConnection>) => change({ ...data, connections: data.connections.map((item) => item.id === id ? { ...item, ...patch } : item) });
  const formBase = () => { const form = new FormData(); form.set("eventId", eventId); form.set("slug", slug); return form; };
  const selectedItem = data.elements.find((item) => item.id === selected);
  async function save() {
    setBusy(true); setError("");
    try { const form = formBase(); form.set("revision", String(revision)); form.set("mapData", JSON.stringify(data)); form.set("mapImageUrl", background); await saveMap(form); setDirty(false); setMessage("Mapa guardado."); router.refresh(); }
    catch (e) { setError(e instanceof Error ? e.message : "No se pudo guardar el mapa."); } finally { setBusy(false); }
  }
  async function mapClick(e: React.MouseEvent<HTMLDivElement>) {
    if (!editable || mode === "select") return;
    const rect = e.currentTarget.getBoundingClientRect();
    const point = { x: Math.max(0, Math.min(100, (e.clientX - rect.left) / rect.width * 100)), y: Math.max(0, Math.min(100, (e.clientY - rect.top) / rect.height * 100)) };
    if (mode === "region") { setPoints([...points, point]); return; }
    if (mode === "node") { const item: MapElement = { id: newId(), kind: "node", name: "Nuevo nodo", description: "", color: "#f59e0b", opacity: 0.6, points: [point] }; change({ ...data, elements: [...data.elements, item] }); setSelected(item.id); setMode("select"); }
    if (mode === "move-node" && selectedItem) { updateElement(selectedItem.id, { points: [point] }); setMode("select"); }
    if (mode === "general" && selectedGeneral) {
      if (dirty) { setError("Guarda primero los cambios del mapa."); return; }
      setBusy(true); setError("");
      try { const form = formBase(); form.set("id", selectedGeneral); form.set("x", String(point.x)); form.set("y", String(point.y)); await moveGeneral(form); setMode("select"); router.refresh(); } catch (e) { setError(e instanceof Error ? e.message : "No se pudo mover el general."); } finally { setBusy(false); }
    }
  }
  return <div className="space-y-4">
    {snapshots.length > 0 && <label className="block text-sm">Consultar estado <select className={input} value={snapshotId} onChange={(e) => { if (dirty && !window.confirm("Hay cambios sin guardar. ¿Descartarlos?")) return; if (dirty) { setData(map); setBackground(imageUrl ?? ""); setDirty(false); } setSnapshotId(e.target.value); setMode("select"); }}><option value="">Mapa actual</option>{snapshots.map((s) => <option key={s.id} value={s.id}>{s.title}{s.chapter ? ` · ${s.chapter}` : ""} · {new Date(s.createdAt).toLocaleDateString("es-ES")}</option>)}</select></label>}
    {snapshot && <p className="text-sm text-amber-200">Instantánea de solo lectura: {snapshot.title}</p>}
    {editable && <details open={!background} className="space-y-3 rounded-xl border border-white/10 p-3"><summary className="cursor-pointer font-semibold">Imagen y aspecto del mapa</summary>
      <label className="block text-sm">Dirección de la imagen <input className={`${input} w-full`} value={background} maxLength={2048} onChange={(e) => { setBackground(e.target.value); setDirty(true); }} placeholder="https://…" /></label>
      <label className="block text-sm">Subir imagen <input type="file" accept="image/jpeg,image/png,image/webp,image/gif" disabled={busy} onChange={async (e) => { const file = e.target.files?.[0]; if (!file) return; setBusy(true); setError(""); try { if (background && !window.confirm("Cambiar la imagen conserva las posiciones. ¿Continuar?")) return; setBackground(await uploadBannerFile(file, { eventId })); setDirty(true); } catch (err) { setError(err instanceof Error ? err.message : "Error al subir la imagen."); } finally { setBusy(false); e.target.value = ""; } }} /></label>
      <p className="text-xs text-[var(--muted)]">Al cambiar el fondo se conservan las posiciones; una imagen con distinto encuadre puede desalinearlas.</p>
      {([ ["opacity", "Opacidad", 0.1, 1], ["brightness", "Brillo", 0.2, 2], ["contrast", "Contraste", 0.2, 2] ] as const).map(([key, label, min, max]) => <label key={key} className="flex items-center gap-2 text-sm">{label}<input type="range" min={min} max={max} step="0.05" value={data.appearance[key]} onChange={(e) => change({ ...data, appearance: { ...data.appearance, [key]: Number(e.target.value) } })} />{Math.round(data.appearance[key] * 100)} %</label>)}
    </details>}
    {editable && <div className="flex flex-wrap gap-2"><button className={button} type="button" onClick={() => { setMode("select"); setPoints([]); }}>Seleccionar</button><button className={button} type="button" onClick={() => { setSelected(""); setMode("node"); }}>Añadir nodo</button><button className={button} type="button" onClick={() => { setSelected(""); setPoints([]); setMode("region"); }}>Dibujar región</button><button className={button} type="button" onClick={save} disabled={!dirty || busy || points.length > 0}>Guardar mapa</button>{dirty && <span className="text-sm text-amber-200">Cambios sin guardar</span>}</div>}
    {editable && mode === "node" && <p className="text-sm">Pulsa en el mapa para crear un nodo.</p>}
    {editable && mode === "move-node" && <p className="text-sm">Pulsa en el mapa para mover el nodo seleccionado.</p>}
    {editable && mode === "region" && <div className="flex flex-wrap items-center gap-2 text-sm"><span>Pulsa para añadir vértices: {points.length}.</span><button className={button} type="button" onClick={() => setPoints(points.slice(0, -1))} disabled={!points.length}>Deshacer vértice</button><button className={button} type="button" disabled={points.length < 3} onClick={() => { if (selectedItem?.kind === "region") updateElement(selectedItem.id, { points }); else { const item: MapElement = { id: newId(), kind: "region", name: "Nueva región", description: "", color: "#f59e0b", opacity: 0.4, points }; change({ ...data, elements: [...data.elements, item] }); setSelected(item.id); } setPoints([]); setMode("select"); }}>Terminar región</button></div>}
    {viewBackground ? <div className={`relative inline-block max-w-full overflow-hidden bg-black ${editable && mode !== "select" ? "cursor-crosshair" : ""}`} onClick={mapClick}>
      <img src={viewBackground} alt="Mapa de la campaña" className="block h-auto max-w-full" style={{ opacity: view.appearance.opacity, filter: `brightness(${view.appearance.brightness}) contrast(${view.appearance.contrast})` }} />
      <svg viewBox="0 0 100 100" preserveAspectRatio="none" className="absolute inset-0 h-full w-full" aria-label="Regiones, nodos y conexiones del mapa">
        <defs><marker id="narrative-map-arrow" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="4" markerHeight="4" orient="auto-start-reverse"><path d="M 0 0 L 10 5 L 0 10 z" fill="white" /></marker></defs>
        {view.elements.map((item) => item.kind === "region" ? <polygon key={item.id} points={item.points.map((p) => `${p.x},${p.y}`).join(" ")} fill={item.color} fillOpacity={item.opacity} stroke={item.color} strokeWidth="1.5" vectorEffect="non-scaling-stroke" onClick={(e) => { if (editable && mode === "select") { e.stopPropagation(); setSelected(item.id); } }}><title>{item.name}: {item.description}</title></polygon> : <circle key={item.id} cx={item.points[0].x} cy={item.points[0].y} r="1.5" fill={item.color} stroke="white" strokeWidth="1.5" vectorEffect="non-scaling-stroke" onClick={(e) => { if (editable && mode === "select") { e.stopPropagation(); setSelected(item.id); } }}><title>{item.name}: {item.description}</title></circle>)}
        {view.connections.map((edge) => { const from = view.elements.find((x) => x.id === edge.from), to = view.elements.find((x) => x.id === edge.to); if (!from || !to) return null; const a = center(from), b = center(to); return <g key={edge.id} className="pointer-events-none"><line x1={a.x} y1={a.y} x2={b.x} y2={b.y} stroke="white" strokeWidth="2" strokeDasharray="4 3" vectorEffect="non-scaling-stroke" markerEnd={edge.directed ? "url(#narrative-map-arrow)" : undefined} /><text x={(a.x+b.x)/2} y={(a.y+b.y)/2} fontSize="3" textAnchor="middle">{icons[edge.icon]}</text></g>; })}
        {points.length > 0 && <polyline points={points.map((p) => `${p.x},${p.y}`).join(" ")} fill="none" stroke="white" strokeWidth="2" vectorEffect="non-scaling-stroke" />}
      </svg>
      {viewGenerals.filter((g) => g.mapX != null && g.mapY != null).map((g) => <span key={g.id} title={g.name} style={{ left: `${g.mapX}%`, top: `${g.mapY}%` }} className="pointer-events-none absolute flex h-10 w-10 -translate-x-1/2 -translate-y-1/2 items-center justify-center overflow-hidden rounded-full border-2 border-white bg-black text-xs font-bold">{g.imageUrl ? <img src={g.imageUrl} alt={g.name} className="h-full w-full object-cover" /> : g.name.slice(0, 2)}</span>)}
    </div> : <p>Aún no se ha añadido una imagen al mapa.</p>}
    {editable && <div className="space-y-3"><div className="flex flex-wrap items-center gap-2"><label className="text-sm">General <select className={input} value={selectedGeneral} onChange={(e) => setSelectedGeneral(e.target.value)}><option value="">Seleccionar</option>{generals.map((g) => <option key={g.id} value={g.id}>{g.name}</option>)}</select></label><button type="button" className={button} disabled={!selectedGeneral || dirty || !background} onClick={() => setMode("general")}>Situar en el mapa</button>{mode === "general" && <span className="text-sm">Pulsa en el mapa para situarlo.</span>}</div>
      <label className="block text-sm">Elemento <select className={input} value={selected} onChange={(e) => { setSelected(e.target.value); setMode("select"); setPoints([]); }}><option value="">Seleccionar</option>{data.elements.map((item) => <option key={item.id} value={item.id}>{item.kind === "node" ? "Nodo" : "Región"}: {item.name}</option>)}</select></label>
      {selectedItem && <div className="space-y-2 rounded-xl border border-white/10 p-3"><label className="block text-sm">Nombre <input className={input} maxLength={120} value={selectedItem.name} onChange={(e) => updateElement(selected, { name: e.target.value })} /></label><label className="block text-sm">Descripción <textarea className={`${input} w-full`} maxLength={3000} value={selectedItem.description} onChange={(e) => updateElement(selected, { description: e.target.value })} /></label><label className="text-sm">Color <input type="color" value={selectedItem.color} onChange={(e) => updateElement(selected, { color: e.target.value })} /></label>{selectedItem.kind === "region" && <label className="ml-3 text-sm">Opacidad <input type="range" min="0" max="1" step="0.05" value={selectedItem.opacity} onChange={(e) => updateElement(selected, { opacity: Number(e.target.value) })} /></label>}<div className="flex gap-2"><button className={button} type="button" onClick={() => { setPoints([]); setMode(selectedItem.kind === "region" ? "region" : "move-node"); }}>{selectedItem.kind === "region" ? "Redibujar región" : "Mover nodo"}</button><button className={button} type="button" onClick={() => { if (!window.confirm("¿Eliminar el elemento y sus conexiones?")) return; change({ ...data, elements: data.elements.filter((e) => e.id !== selected), connections: data.connections.filter((e) => e.from !== selected && e.to !== selected) }); setSelected(""); }}>Eliminar</button></div></div>}
      <details className="space-y-2 rounded-xl border border-white/10 p-3"><summary className="cursor-pointer">Conexiones</summary><div className="flex flex-wrap gap-2"><select aria-label="Origen" className={input} value={connectionFrom} onChange={(e) => setConnectionFrom(e.target.value)}><option value="">Origen</option>{data.elements.map((e) => <option value={e.id} key={e.id}>{e.name}</option>)}</select><select aria-label="Destino" className={input} value={connectionTo} onChange={(e) => setConnectionTo(e.target.value)}><option value="">Destino</option>{data.elements.map((e) => <option value={e.id} key={e.id}>{e.name}</option>)}</select><button type="button" className={button} disabled={!connectionFrom || !connectionTo || connectionFrom === connectionTo} onClick={() => { change({ ...data, connections: [...data.connections, { id: newId(), from: connectionFrom, to: connectionTo, name: "", description: "", icon: "route", directed: false }] }); }}>Añadir conexión</button></div>
        {data.connections.map((edge) => <div key={edge.id} className="space-y-2 border-t border-white/10 pt-2"><p className="text-sm">{data.elements.find((e) => e.id === edge.from)?.name} → {data.elements.find((e) => e.id === edge.to)?.name}</p><label className="text-sm">Nombre <input className={input} maxLength={120} value={edge.name} onChange={(e) => updateConnection(edge.id, { name: e.target.value })} /></label><label className="ml-2 text-sm">Tipo <select className={input} value={edge.icon} onChange={(e) => updateConnection(edge.id, { icon: e.target.value as MapConnection["icon"] })}><option value="route">Camino</option><option value="sea">Mar</option><option value="portal">Portal</option><option value="mountain">Montaña</option><option value="none">Sin icono</option></select></label><label className="ml-2 text-sm"><input type="checkbox" checked={edge.directed} onChange={(e) => updateConnection(edge.id, { directed: e.target.checked })} /> Solo origen → destino</label><label className="block text-sm">Descripción <textarea className={`${input} w-full`} maxLength={3000} value={edge.description} onChange={(e) => updateConnection(edge.id, { description: e.target.value })} /></label><button type="button" className={button} onClick={() => change({ ...data, connections: data.connections.filter((e) => e.id !== edge.id) })}>Eliminar conexión</button></div>)}
      </details>
      <details className="space-y-2 rounded-xl border border-white/10 p-3"><summary className="cursor-pointer">Guardar instantánea</summary><p className="text-sm">Se guardará el último estado guardado del mapa y de los generales.</p><input className={input} value={snapshotTitle} maxLength={120} placeholder="Nombre de la instantánea" onChange={(e) => setSnapshotTitle(e.target.value)} /><select className={input} value={chapterId} onChange={(e) => setChapterId(e.target.value)}><option value="">Sin capítulo</option>{chapters.map((c) => <option key={c.id} value={c.id}>{c.title}</option>)}</select><button className={button} type="button" disabled={busy || dirty || !background || !snapshotTitle.trim()} onClick={async () => { setBusy(true); setError(""); try { const form = formBase(); form.set("title", snapshotTitle); form.set("chapterId", chapterId); await createMapSnapshot(form); setSnapshotTitle(""); setMessage("Instantánea guardada."); router.refresh(); } catch (e) { setError(e instanceof Error ? e.message : "No se pudo guardar la instantánea."); } finally { setBusy(false); } }}>Guardar instantánea</button>{dirty && <p className="text-sm">Guarda primero los cambios del mapa.</p>}</details>
    </div>}
    <div className="space-y-2"><h3 className="font-semibold">Lugares y conexiones</h3>{view.elements.length === 0 && <p className="text-sm text-[var(--muted)]">Todavía no hay regiones ni nodos.</p>}{view.elements.map((item) => <div key={item.id} className="text-sm"><strong>{item.name}</strong> ({item.kind === "region" ? "región" : "nodo"}){item.description && `: ${item.description}`}</div>)}{view.connections.map((edge) => <div key={edge.id} className="text-sm">{view.elements.find((e) => e.id === edge.from)?.name} {edge.directed ? "→" : "↔"} {view.elements.find((e) => e.id === edge.to)?.name} {icons[edge.icon]} {edge.name}{edge.description && `: ${edge.description}`}</div>)}</div>
    {error && <p role="alert" className="text-sm text-red-300">{error}</p>}{message && <p role="status" className="text-sm text-emerald-300">{message}</p>}
  </div>;
}
