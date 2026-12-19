// Diagrama de las bases de Bilbohammer, página 8. Los identificadores son estables
// aunque cambie la traducción del plan. El orden coincide con las recompensas.
export const plans = [
  { id: "thyria", name: "Dádivas de Thyria", row: 0, x: 325 },
  { id: "fortress", name: "Fortaleza forestal", row: 0, x: 675 },
  { id: "maze", name: "Un laberinto asfixiante", row: 1, x: 175, previous: "Laberinto asfixiante" },
  { id: "seeds", name: "Semillas malditas", row: 1, x: 500, previous: "Semilla maldita" },
  { id: "escort", name: "Escolta hasta el manantial", row: 1, x: 825, previous: "Escolta a la arboleda del manantial" },
  { id: "nexuses", name: "Nexos de contaminación", row: 2, x: 240 },
  { id: "crossing", name: "Un cruce precario", row: 2, x: 760, previous: "Cruce precario" },
  { id: "forage", name: "Búsqueda de alimentos", row: 3, x: 195, previous: "Forrajeo de emergencia" },
  { id: "sacrifice", name: "Llamada al sacrificio", row: 3, x: 805, previous: "La llamada del sacrificio" },
  { id: "alignment", name: "Alineación vital", row: 4, x: 195 },
  { id: "roots", name: "Raíces traidoras", row: 4, x: 805, previous: "Raíces rastreras" },
  { id: "purity", name: "Pureza o putrescencia", row: 5, x: 500 },
] as const;
export type PlanId = typeof plans[number]["id"];
export type Route = { from: PlanId; to: PlanId; victory?: boolean; both?: boolean };
export const routes: Route[] = [
  { from: "thyria", to: "maze" }, { from: "thyria", to: "seeds" },
  { from: "fortress", to: "seeds" }, { from: "fortress", to: "escort" },
  { from: "maze", to: "nexuses" }, { from: "escort", to: "crossing" },
  { from: "seeds", to: "nexuses", victory: true }, { from: "seeds", to: "crossing", victory: true },
  { from: "nexuses", to: "crossing", both: true },
  { from: "nexuses", to: "forage" }, { from: "nexuses", to: "sacrifice" },
  { from: "crossing", to: "forage" }, { from: "crossing", to: "sacrifice" },
  { from: "forage", to: "sacrifice", both: true },
  { from: "forage", to: "alignment" }, { from: "sacrifice", to: "roots" },
  { from: "alignment", to: "roots", both: true },
  { from: "alignment", to: "purity", victory: true }, { from: "roots", to: "purity", victory: true },
];

const normalize = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").trim().toLowerCase().replace(/\s+/g, " ");
export function planIndex(name: string) {
  const key = normalize(name);
  return plans.findIndex(p => normalize(p.name) === key || ("previous" in p && normalize(p.previous) === key));
}
type Battle = {
  status: string; battlePlan: string; playerRegistrationId: string; rivalRegistrationId: string; outcome: string;
};
export function unlockedPlans(registrationId: string | null, battles: Battle[]): PlanId[] {
  const open = new Set<PlanId>(["thyria", "fortress"]);
  for (const battle of battles) {
    const first = battle.playerRegistrationId === registrationId;
    if (battle.status !== "APPROVED" || (!first && battle.rivalRegistrationId !== registrationId)) continue;
    const source = plans[planIndex(battle.battlePlan)]?.id;
    if (!source) continue;
    // Un reporte histórico aprobado acredita el plan jugado, incluso si faltan partidas anteriores.
    open.add(source);
    const won = first ? battle.outcome.endsWith("_WIN") : battle.outcome.endsWith("_LOSS");
    for (const route of routes) {
      if (route.victory && !won) continue;
      if (route.from === source) open.add(route.to);
      if (route.both && route.to === source) open.add(route.from);
    }
  }
  return [...open];
}

export function mayMoveGeneral(manager: boolean, userId: number | null, registration: { userId: number | null; status: string } | null) {
  return manager || (userId != null && userId === registration?.userId && registration.status !== "CANCELLED");
}
