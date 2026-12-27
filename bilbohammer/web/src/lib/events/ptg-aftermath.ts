import { z } from "zod";
import { battleGlory, renownRank, type PtgUnit } from "./ptg-roster";

const points = z.number().int().min(0).max(100000);
const note = z.string().max(5000).default("");
const short = z.string().max(200).default("");
const die = (max: number) => z.number().int().min(0).max(max).default(0);
export const expansions = {
  none: "Sin expansión", unit: "Unidad nueva", reinforce: "Reforzar unidad",
  place: "Lugar de Ghyran", regiment: "Regimiento de Ghyran",
};
export const conditions = {
  absent: "No participó", survived: "Sobrevivió", destroyed: "Eliminada", resting: "Descansó",
};
export const unitRecord = z.object({
  id: z.string().min(1).max(100), name: short, role: z.enum(["GENERAL", "HERO", "UNIT"]),
  renown: points, wounds: points, points,
  condition: z.enum(["absent", "survived", "destroyed", "resting"]).default("absent"),
  survival: die(3), favoured: die(6), bonus: points.default(0),
  rest: die(6), injuries: die(3), contamination: z.boolean().default(false),
  scar: short, advancement: short, retire: z.boolean().default(false),
});
export const aftermathSchema = z.object({
  mode: z.enum(["manual", "assisted"]).default("manual"),
  rewards: note, glory: note, renown: note, management: note, injuries: note,
  rewardType: short, choice: short,
  opponentPoints: points.nullable().default(null),
  alive: z.boolean().default(false), painted: z.boolean().default(false),
  manual: points.default(0), bonus: points.default(0), refund: points.default(0),
  expansion: z.enum(["none", "unit", "reinforce", "place", "regiment"]).default("none"),
  purchase: short, cost: points.default(0),
  promotion: short, replacement: short, generalWounds: die(3), pathChange: short, enhancements: short,
  units: z.array(unitRecord).max(100).default([]),
  rituals: z.array(z.object({ hero: short, roll: die(6), target: short })).max(2).default([]),
});
export type Aftermath = z.infer<typeof aftermathSchema>;
export type UnitRecord = Aftermath["units"][number];
export type Glory = { earned: number; refund: number; spent: number };
export type Battle = { playerRegistrationId: string; outcome: string; data: unknown };
export type LegacyEntry = { amount: number; concept: string; notes: string | null; createdAt: string };
export type PostEntry = { battleId: string; date: string; createdAt: string; plan: string; data: Aftermath; totals: Glory | null };

export function perspective(battle: Battle, registrationId: string) {
  const first = battle.playerRegistrationId === registrationId;
  const won = battle.outcome.endsWith(first ? "_WIN" : "_LOSS");
  const victory = !won ? "none" : battle.outcome.startsWith("MAJOR") ? "major" : "minor";
  const values = battle.data as { playerPoints?: number; rivalPoints?: number } | null;
  return { victory, points: (first ? values?.rivalPoints : values?.playerPoints) ?? null } as const;
}

export function startAftermath(raw: unknown, units: PtgUnit[], points: number | null) {
  const data = aftermathSchema.parse(raw ?? {});
  data.opponentPoints ??= points;
  if (!data.units.length && !(raw as { confirmed?: boolean } | null)?.confirmed) {
    data.units = units.map((u, i) => unitRecord.parse({
      id: u.id, name: u.name || u.warscroll || "Unidad " + (i + 1),
      role: u.role, renown: u.renown, points: u.points, wounds: u.wounds,
    }));
  }
  return data;
}

export function calculateGlory(data: Aftermath, victory: ReturnType<typeof perspective>["victory"]): Glory {
  const base = data.mode === "manual" ? data.manual : data.opponentPoints === null ? 0
    : battleGlory(data.opponentPoints, victory, data.alive, data.painted);
  const refund = data.units.reduce((total, u) => total + (u.retire ? u.points / 2 : 0), data.refund);
  return { earned: base + data.bonus, refund, spent: data.expansion === "none" ? 0 : data.cost };
}

export function unitResult(u: UnitRecord, data: Aftermath) {
  const fought = u.condition === "survived" || u.condition === "destroyed";
  const gain = fought ? (u.condition === "destroyed" ? 1 : u.survival) + u.favoured + u.bonus : 0;
  const before = Math.max(0, u.wounds - (u.condition === "resting" ? u.rest : 0))
    + (u.condition === "destroyed" ? u.injuries : 0) + Number(fought && u.contamination)
    + (u.role === "GENERAL" && data.replacement ? data.generalWounds : 0);
  const severity = before >= 18 ? "Sucumbe" : before >= 13 ? "Crítica" : before >= 9 ? "Severa" : before >= 5 ? "Grave" : "";
  const heals = data.rituals.reduce((sum, r) => sum + (r.hero && r.target === u.id && r.roll > 1 ? r.roll : 0), 0);
  return { gain, rank: renownRank(u.renown + gain), before, severity, wounds: before >= 18 ? before : Math.max(0, before - heals) };
}

export function laureates(data: Aftermath) {
  const selected = data.units.filter(u => u.favoured && ["survived", "destroyed"].includes(u.condition));
  const limit = data.rewardType === "Segundo laureado" ? 2 : 1;
  const names = selected.map(u => (u.name || "Unidad " + (data.units.indexOf(u) + 1)) + " (D6 = " + u.favoured + ")").join(", ");
  return { selected, limit, names };
}

export function checkSequence(data: Aftermath) {
  if (data.mode === "assisted" && data.opponentPoints === null) return "Indica los puntos del rival.";
  if (data.expansion !== "none" && !data.cost) return "Indica el coste de la expansión.";
  if (data.replacement && !data.generalWounds) return "Anota el D3 de heridas del antiguo general.";
  if (new Set(data.units.map(u => u.id)).size !== data.units.length) return "Hay unidades duplicadas.";
  const resting = data.units.filter(u => u.condition === "resting");
  if (resting.length > 1) return "Renombre · Solo puede descansar una unidad. Has marcado " + resting.map(u => u.name).join(", ") + ".";
  const { selected, limit, names } = laureates(data);
  const general = selected.find(u => u.role === "GENERAL");
  if (general) return "Renombre · " + general.name + " es el general y no puede ser guerrero laureado.";
  if (selected.length > limit) return `Renombre · Has marcado ${selected.length} unidades laureadas de un máximo de ${limit}. ${names}. En «Guerreros laureados» elige «Sin tirada» en las sobrantes.`
    + (limit === 1 ? " Si obtuviste «Segundo laureado», selecciónalo en Recompensas." : "");
  for (const u of data.units) {
    if (u.condition === "survived" && !u.survival) return "Renombre · Falta el D3 de supervivencia de " + u.name + ".";
    if (u.condition === "destroyed" && !u.injuries) return "Heridas · Falta el D3 de heridas por eliminación de " + u.name + ".";
    if (u.condition === "resting" && !u.rest) return "Heridas · Falta el D6 de curación por descanso de " + u.name + ".";
    if (u.retire && u.points % 2) return "Indica el reintegro de " + u.name + " manualmente y desmarca su retirada para evitar redondeos.";
  }
  const heroes = new Set<string>();
  for (const r of data.rituals) {
    if (!r.hero && !r.roll && !r.target) continue;
    const eligible = (u: UnitRecord) => !u.retire && unitResult(u, data).before < 18;
    const prefix = "Heridas · Ritual " + (data.rituals.indexOf(r) + 1) + ". ";
    const hero = data.units.find(u => u.id === r.hero && u.role !== "UNIT");
    if (!hero) return prefix + "Selecciona un héroe.";
    if (!eligible(hero)) return prefix + hero.name + " está retirado o acumula 18 heridas o más.";
    if (heroes.has(r.hero)) return prefix + hero.name + " no puede realizar dos rituales. Elige otro héroe.";
    if (!r.roll) return prefix + "Falta el D6 del ritual de " + hero.name + ".";
    if (r.roll > 1 && !data.units.some(u => u.id === r.target && eligible(u)))
      return prefix + "Elige una unidad para curar que no esté retirada y tenga menos de 18 heridas.";
    heroes.add(r.hero);
  }
  return null;
}

export function netGlory({ earned, refund, spent }: Glory) { return earned + refund - spent; }

// Solo se contabiliza una secuencia confirmada por inscripción y partida aprobada.
// Las secuencias antiguas son notas, sin importes inferidos de texto libre.
export function recordedGlory(raw: unknown, approved: boolean): Glory | null {
  const row = raw as { confirmed?: boolean; totals?: Glory } | null;
  return approved && row?.confirmed && row.totals ? row.totals : null;
}

export function gloryHistory(entries: { amount: number }[], posts: { totals: Glory | null }[]) {
  let balance = 0, earned = 0;
  for (const entry of entries) { balance += entry.amount; earned += Math.max(0, entry.amount); }
  for (const { totals } of posts) if (totals) { balance += netGlory(totals); earned += totals.earned; }
  return { balance, earned };
}
