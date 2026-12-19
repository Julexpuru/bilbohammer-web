import { z } from "zod";
import { canonicalFactionLabel } from "../faction-names";

export const MAX_PTG_ROSTER_BYTES = 500000;
const text = z.string().max(30000);
const groupSchema = z.enum(["GENERAL", "REGIMENT_1", "REGIMENT_2", "REGIMENT_3", "REGIMENT_4", "AUXILIARY", "GHYRAN"]);
const images = z.array(z.string().uuid()).max(12).default([]);
export const scrollKeys = ["anvil", "ghyranRegiment", "ghyranPlace"] as const;
export type ScrollKey = typeof scrollKeys[number];
export const ptgUnitSchema = z.object({
  id: z.string().min(1).max(100), name: z.string().max(200), warscroll: z.string().max(200),
  group: groupSchema,
  role: z.enum(["GENERAL", "HERO", "UNIT"]), size: z.string().max(100), points: z.number().int().min(0).max(100000),
  path: z.string().max(200), renown: z.number().int().min(0).max(100000), wounds: z.number().int().min(0).max(100000),
  scars: text, abilities: text, improvements: text, lore: text,
});
export const ptgRosterSchema = z.object({
  version: z.literal(1), armyName: z.string().max(200), faction: z.string().max(200).transform(canonicalFactionLabel), alliance: z.string().max(200),
  formation: z.string().max(200), factionTerrain: text, spells: text, prayers: text, manifestations: text,
  anvil: text, ghyranPlace: text, ghyranPlacePoints: z.number().int().min(0).max(100000).default(0), ghyranRegiment: text, lore: text, initial: z.boolean().default(true),
  units: z.array(ptgUnitSchema).max(100),
  groups: z.array(groupSchema).max(7).default([]),
  richText: z.boolean().default(false),
  images: z.object({ anvil: images, ghyranPlace: images, ghyranRegiment: images }).default({}),
}).superRefine((roster, ctx) => {
  if (new Set(roster.units.map((unit) => unit.id)).size !== roster.units.length) ctx.addIssue({ code: z.ZodIssueCode.custom, message: "Hay unidades duplicadas." });
});
export type PtgRosterData = z.infer<typeof ptgRosterSchema>;
export type PtgUnit = PtgRosterData["units"][number];
const rosterFieldLabels: Record<string, string> = {
  armyName: "Nombre del ejército", faction: "Facción", alliance: "Gran alianza", formation: "Formación de batalla",
  factionTerrain: "Terreno de facción", spells: "Hechizos y saberes", prayers: "Plegarias", manifestations: "Manifestaciones",
  anvil: "Yunque de la Apoteosis", ghyranPlace: "Lugar de Ghyran", ghyranPlacePoints: "Coste del Lugar de Ghyran",
  ghyranRegiment: "Regimiento de Ghyran", lore: "Trasfondo", name: "Nombre propio", warscroll: "Warscroll",
  size: "Tamaño", path: "Sendero", points: "Coste en puntos", renown: "Puntos de renombre", wounds: "Heridas de batalla",
  scars: "Cicatrices", abilities: "Habilidades", improvements: "Mejoras", units: "Unidades",
};
export function describePtgRosterIssue(issue: z.ZodIssue): string {
  const index = issue.path[0] === "units" && typeof issue.path[1] === "number" ? issue.path[1] + 1 : null;
  const key = String(issue.path[index == null ? 0 : 2] ?? "");
  const label = rosterFieldLabels[key] ?? "Datos del roster";
  const location = index == null ? label : `Unidad ${index}: ${label.toLowerCase()}`;
  if (issue.code === "too_big" && issue.type === "string") return `${location} supera el máximo de ${issue.maximum} caracteres.`;
  if (issue.code === "too_big" && issue.type === "array") return `${location}: el máximo es ${issue.maximum}.`;
  if (["points", "renown", "wounds", "ghyranPlacePoints"].includes(key)) return `${location} debe ser un número entero entre 0 y 100000.`;
  if (issue.code === "custom") return issue.message;
  return `${location}: revisa el valor introducido.`;
}
export function isShareablePtgEvent(event: { type: string; format: string; status: string }) {
  return event.type === "NARRATIVE" && event.format === "PATH_TO_GLORY_BLIGHTED_WILDS" &&
    event.status !== "DRAFT" && event.status !== "CANCELLED";
}
export function canAccessPtgRoster(canManage: boolean, userId: number, registration: { userId: number | null; status: string } | null) {
  return Boolean(registration && (canManage || (registration.userId === userId && registration.status !== "CANCELLED")));
}
export const emptyPtgRoster = (): PtgRosterData => ptgRosterSchema.parse({ version: 1, armyName: "", faction: "", alliance: "", formation: "", factionTerrain: "", spells: "", prayers: "", manifestations: "", anvil: "", ghyranPlace: "", ghyranPlacePoints: 0, ghyranRegiment: "", lore: "", initial: true, units: [] });

// Las copias antiguas contienen texto libre. Solo se reconocen etiquetas de
// formato sin atributos, también al recuperar una copia externa del editor.
export function rosterHtml(value: string, rich: boolean) {
  if (!rich) return value.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/\r?\n/g, "<br>");
  return value.split(/(<\/?(?:b|i|u|strong|em|div|p|ol|ul|li|br)>)/gi)
    .map((part, i) => i % 2 ? part : part.replace(/</g, "&lt;").replace(/>/g, "&gt;")).join("");
}

export function forRosterEditor(data: PtgRosterData): PtgRosterData {
  const roster = structuredClone(data);
  for (const key of ["factionTerrain", "spells", "prayers", "manifestations", ...scrollKeys, "lore"] as const)
    roster[key] = rosterHtml(roster[key], data.richText);
  for (const unit of roster.units) {
    for (const key of ["abilities", "scars", "improvements", "lore"] as const)
      unit[key] = rosterHtml(unit[key], data.richText);
  }
  const existing = new Set([...roster.groups, ...roster.units.map(u => u.group)]);
  if (existing.size) existing.add("GENERAL");
  roster.groups = groupSchema.options.filter(key => existing.has(key));
  roster.richText = true;
  return roster;
}
export function renownRank(points: number): string {
  return points >= 45 ? "Legendaria" : points >= 30 ? "Poderosa" : points >= 15 ? "Élite" : points >= 5 ? "Aspirante" : "Sin rango";
}
export function battleGlory(opponentPoints: number, outcome: "none" | "major" | "minor", generalAlive: boolean, painted: boolean) {
  if (!Number.isInteger(opponentPoints) || opponentPoints < 0) throw new Error("Los puntos del rival deben ser un entero no negativo.");
  const tier = opponentPoints < 1000 ? 0 : opponentPoints <= 1250 ? 1 : opponentPoints <= 1500 ? 2 : opponentPoints <= 2000 ? 3 : 4;
  return [60, 110, 150, 180, 200][tier] + (outcome === "major" ? [30, 40, 50, 55, 60][tier] : outcome === "minor" ? [20, 30, 40, 45, 50][tier] : 0) + (generalAlive ? [10, 15, 20, 25, 30][tier] : 0) + (painted ? 20 : 0);
}
export function rosterWarnings(roster: PtgRosterData): string[] {
  const issues: string[] = [];
  if (roster.initial && roster.units.reduce((sum, unit) => sum + unit.points, 0) + roster.ghyranPlacePoints > 1000) issues.push("El ejército inicial no debe superar 1000 puntos.");
  if (roster.initial && roster.ghyranPlacePoints > 0) issues.push("El Lugar de Ghyran se adquiere después del inicio de la campaña.");
  if (roster.initial && roster.units.some((u) => u.points > 350 && !(u.role !== "UNIT" && /sons of behemat/i.test(roster.faction)))) issues.push("En el ejército inicial ninguna unidad debe superar 350 puntos, salvo la excepción para héroes de Sons of Behemat.");
  const generals = roster.units.filter((u) => u.role === "GENERAL");
  if (generals.length !== 1) issues.push("El roster debe tener un general.");
  if (generals.some((u) => u.group !== "GENERAL")) issues.push("El general debe estar en su regimiento principal.");
  if (roster.units.filter((u) => u.group === "GENERAL" && u.role !== "GENERAL").length > 4) issues.push("El regimiento del general admite hasta cuatro unidades además del general.");
  for (const group of ["REGIMENT_1", "REGIMENT_2", "REGIMENT_3", "REGIMENT_4"] as const) {
    const members = roster.units.filter((u) => u.group === group);
    if (members.length && (members.filter((u) => u.role === "HERO").length !== 1 || members.filter((u) => u.role === "UNIT").length > 3 || members.some((u) => u.role === "GENERAL"))) issues.push(`${group.replace("REGIMENT_", "Regimiento ")}: debe tener un héroe y hasta tres unidades.`);
  }
  const ghyran = roster.units.filter((u) => u.group === "GHYRAN");
  if (ghyran.length && (ghyran.length < 2 || ghyran.length > 5 || ghyran.filter((u) => u.role === "HERO").length > 1 || ghyran.some((u) => u.role === "GENERAL"))) issues.push("El regimiento de Ghyran debe tener de dos a cinco unidades y hasta un héroe.");
  return issues;
}
