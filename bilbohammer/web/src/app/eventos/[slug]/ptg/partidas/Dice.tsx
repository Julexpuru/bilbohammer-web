import { input } from "../RosterFields";

export function Dice({ label, value, set, sides }: { label: string; value: number; set: (n: number) => void; sides: number }) {
  return <label className="block text-sm">{label} · D{sides}
    <select value={value} onChange={e => set(Number(e.target.value))} className={input}>
      <option value={0}>Sin tirada</option>
      {Array.from({ length: sides }, (_, i) => <option key={i}>{i + 1}</option>)}
    </select>
  </label>;
}
