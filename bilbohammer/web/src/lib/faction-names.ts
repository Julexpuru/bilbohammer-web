// Acepta copias del roster, formularios abiertos y CSV anteriores a la migración.
export const khazaliteHolds = { id: "khazalite_holds", name: "Khazalite Holds" } as const;

export function isKhazaliteHolds(value: string) {
  return /^(fyre[\s_-]*slayers|khazali(?:te|d)[\s_-]*holds)$/i.test(value.trim());
}

export function canonicalFactionLabel(value: string) {
  return isKhazaliteHolds(value) ? khazaliteHolds.name : value;
}
