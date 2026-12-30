import { CLUB_TIMEZONE } from "./date-format";

export const reasons = ["Baja voluntaria", "Falta de tiempo", "Cambio de residencia", "Pérdida de interés", "Otro"] as const;
export const corrections = ["Fecha acreditada posteriormente", "Error de transcripción", "Error administrativo", "Regularización"] as const;
export const actions = {
  join: "Alta", return: "Reingreso", leave: "Baja", start: "Corrección de alta",
  end: "Corrección de baja", number: "Corrección de número", undo: "Anulación",
} as const;
export type Action = keyof typeof actions;
export function today() {
  return new Intl.DateTimeFormat("sv-SE", { timeZone: CLUB_TIMEZONE }).format(new Date());
}

export function firstFree(numbers: number[]) {
  const occupied = new Set(numbers);
  let candidate = 1;
  while (occupied.has(candidate)) candidate++;
  return candidate;
}

export function membershipIssue(roles: string[], number: number | null, until: boolean, current?: number | null) {
  if (number && until) return "Número vigente con fecha de baja";
  if (number && (!roles.includes("SOCIO") || roles.includes("AMIGO"))) return "El rol no coincide con el censo";
  if (!number && roles.includes("JUNTA")) return "Junta sin membresía";
  if (current !== undefined && current !== number) return "El periodo vigente no coincide con el censo";
  if (!number && roles.includes("SOCIO")) return "Rol de socio sin número";
  return "";
}
