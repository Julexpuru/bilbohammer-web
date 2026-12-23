import { netGlory, unitResult, type LegacyEntry, type PostEntry } from "./ptg-aftermath";
import type { PtgUnit } from "./ptg-roster";

export function battleTime(battle: { id: string; createdAt: Date; playedAt: Date }) {
  return { battleId: battle.id, date: battle.playedAt.toISOString().slice(0, 10), createdAt: battle.createdAt.toISOString() };
}

export function orderKey(p: Pick<PostEntry, "date" | "createdAt" | "battleId">) {
  return [p.date, p.createdAt, p.battleId].join("/");
}

export function timeline(entries: LegacyEntry[], posts: PostEntry[]) {
  const rows = [
    ...entries.map((entry, i) => ({
      key: [entry.createdAt.slice(0, 10), entry.createdAt, String(entries.length - i).padStart(10, "0")].join("/"),
      amount: entry.amount, entry, post: null,
    })),
    ...posts.map(post => ({
      key: orderKey(post), amount: post.totals ? netGlory(post.totals) : 0, post, entry: null,
    })),
  ];
  let balance = 0;
  return rows.sort((a, b) => a.key < b.key ? -1 : a.key > b.key ? 1 : 0)
    .map(row => ({ ...row, balance: balance += row.amount }));
}

export function confirmedPosts(posts: PostEntry[]) {
  return posts.filter(p => p.totals).sort((a, b) => orderKey(a) < orderKey(b) ? -1 : orderKey(a) > orderKey(b) ? 1 : 0);
}

// Un ajuste manual fija solo ese contador tras la última partida contabilizada.
// Antes de la automatización el jugador podía haber aplicado los resultados en mesa.
export function progressUnit(unit: PtgUnit, previous: PostEntry[], next: PostEntry[], before?: string) {
  const history = previous.filter(p => p.data.units.some(u => u.id === unit.id));
  const first = history[0]?.data.units.find(u => u.id === unit.id);
  const base = (field: "renown" | "wounds") => {
    const saved = unit.progression?.[field];
    if (saved) return saved;
    const manual = first && first[field] !== unit[field];
    return { base: unit[field], after: manual ? orderKey(history[history.length - 1]) : "" };
  };
  const progression = { renown: base("renown"), wounds: base("wounds") };
  let renown = progression.renown.base, wounds = progression.wounds.base;
  for (const post of next) {
    const key = orderKey(post);
    const record = post.data.units.find(u => u.id === unit.id);
    if (!record || (before && key >= before)) continue;
    const result = unitResult({ ...record, renown, wounds }, post.data);
    if (key > progression.renown.after) renown += result.gain;
    if (key > progression.wounds.after) wounds = result.wounds;
  }
  return { ...unit, progression, renown, wounds };
}

export function manualUnit(unit: PtgUnit, saved: PtgUnit | undefined, previous: PostEntry[]) {
  if (!saved) {
    const { progression: _ignored, ...newUnit } = unit;
    return newUnit;
  }
  const { progression } = progressUnit(saved, previous, []);
  const last = previous.filter(p => p.data.units.some(u => u.id === unit.id)).at(-1);
  const after = last ? orderKey(last) : "";
  for (const field of ["renown", "wounds"] as const) {
    if (unit[field] !== saved[field]) progression[field] = { base: unit[field], after };
  }
  return { ...unit, progression };
}
