import { netGlory, unitResult, type LegacyEntry, type PostEntry } from "./ptg-aftermath";
import type { PtgUnit } from "./ptg-roster";

export function battleTime(battle: { id: string; createdAt: Date; playedAt: Date }) {
  return { battleId: battle.id, date: battle.playedAt.toISOString().slice(0, 10), createdAt: battle.createdAt.toISOString() };
}

export function orderKey(p: Pick<PostEntry, "date" | "createdAt" | "battleId">) {
  return [p.date, p.createdAt, p.battleId].join("/");
}

const madrid = new Intl.DateTimeFormat("es-ES", {
  timeZone: "Europe/Madrid", day: "2-digit", month: "2-digit", year: "numeric",
  hour: "2-digit", minute: "2-digit", second: "2-digit", hourCycle: "h23",
});

export function uploadTime(value: Date | string) {
  return madrid.format(new Date(value));
}

export function gloryConflict(entries: LegacyEntry[], posts: PostEntry[]) {
  const rows = timeline(entries, posts);
  const row = rows.find(r => r.balance < 0);
  if (!row) return null;
  const previous = row.balance - row.amount;
  const detail = row.post?.totals
    ? `${row.post.plan} del ${row.post.date} (alta ${uploadTime(row.post.createdAt)}). Saldo previo ${previous} PG, ganados ${row.post.totals.earned}, recuperados ${row.post.totals.refund}, gastados ${row.post.totals.spent}.`
    : `Movimiento «${row.entry?.concept}» del ${row.key.slice(0, 10)}. Saldo previo ${previous} PG, movimiento ${row.amount} PG.`;
  return { key: row.key, message: `Saldo de gloria negativo en ${detail} Faltan ${-row.balance} PG. Revisa el gasto y las consecuencias anteriores. Solo cuentan las confirmadas de partidas aprobadas.` };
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
