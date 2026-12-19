import { unitResult, type Aftermath, type UnitRecord } from "@/lib/events/ptg-aftermath";
import { card, input } from "../RosterFields";
import { Dice } from "./Dice";

export default function Wounds({ data, heroes, update, change, children }: {
  data: Aftermath; heroes: UnitRecord[];
  update: (u: UnitRecord, patch: Partial<UnitRecord>) => void;
  change: (patch: Partial<Aftermath>) => void; children: React.ReactNode;
}) {
  type Ritual = Aftermath["rituals"][number];
  const rituals = [0, 1].map(i => data.rituals[i] ?? { hero: "", roll: 0, target: "" });
  const edit = (index: number, patch: Partial<Ritual>) =>
    change({ rituals: rituals.map((r, i) => i === index ? { ...r, ...patch } : r) });
  return <section className={card}>
    <h2 className="text-xl font-semibold">Heridas y cicatrices</h2>
    <p className="text-sm">Resuelve el descanso, las heridas y las cicatrices antes de los rituales. Anota las cicatrices nuevas aunque después se curen heridas.</p>
    {data.units.filter(u => u.condition !== "absent" || u.wounds || (u.role === "GENERAL" && data.replacement)).map(u => {
      const result = unitResult(u, data);
      return <details key={u.id} className={card}>
        <summary className="cursor-pointer">{u.name} · {u.wounds} → {result.before} heridas {result.severity && " · " + result.severity} · Tras rituales {result.wounds}</summary>
        {u.condition === "resting" && <Dice label="Curación por descanso" sides={6} value={u.rest} set={rest => update(u, { rest })} />}
        {u.condition === "destroyed" && <Dice label="Heridas por eliminación" sides={3} value={u.injuries} set={injuries => update(u, { injuries })} />}
        {["survived", "destroyed"].includes(u.condition) && <label className="block text-sm">
          <input type="checkbox" checked={u.contamination} onChange={e => update(u, { contamination: e.target.checked })} /> A 3″ o menos de terreno contaminado (+1)
        </label>}
        {result.severity && <p className="text-amber-200">{result.before >= 18 ? "La unidad sucumbe a sus heridas." : "Comprueba si ya tenía esta cicatriz antes de tirar."}</p>}
        <label className="block text-sm">Tirada y cicatriz<input value={u.scar} maxLength={200} className={input} onChange={e => update(u, { scar: e.target.value })} /></label>
      </details>;
    })}
    <h3 className="font-semibold">Rituales de curación</h3>
    {rituals.map((r, i) => <div key={i} className="grid gap-3 sm:grid-cols-3">
      <label className="min-w-0 text-sm">Héroe {i + 1}
        <select className={input} value={r.hero} onChange={e => edit(i, { hero: e.target.value, roll: 0, target: "" })}>
          <option value="">Sin ritual</option>
          {heroes.map(h => <option key={h.id} disabled={h.retire || unitResult(h, data).before >= 18} value={h.id}>{h.name}</option>)}
        </select>
      </label>
      {r.hero && <Dice label="Ritual" sides={6} value={r.roll} set={roll => edit(i, { roll, target: "" })} />}
      {r.roll === 1 && <p className="text-sm text-amber-200">Ritual fallido. En la próxima partida no puede purificar ni recibir el Don de vitalidad.</p>}
      {r.roll > 1 && <label className="min-w-0 text-sm">Unidad curada
        <select className={input} value={r.target} onChange={e => edit(i, { target: e.target.value })}>
          <option value="">Seleccionar</option>
          {data.units.filter(u => !u.retire && unitResult(u, data).before < 18).map(u => <option key={u.id} value={u.id}>{u.name}</option>)}
        </select>
      </label>}
    </div>)}
    {children}
  </section>;
}
