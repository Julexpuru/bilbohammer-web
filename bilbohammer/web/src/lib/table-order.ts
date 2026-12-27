const textOrder = new Intl.Collator("es", { numeric: true, sensitivity: "base" });

export type TableValue = string | number | boolean | null
  | { label: string; href: string }
  | { label: string; sortValue: number; tieBreak?: number };

export function compareTableValues(a: TableValue, b: TableValue) {
  const left = a != null && typeof a === "object" ? ("sortValue" in a ? a.sortValue : a.label) : a;
  const right = b != null && typeof b === "object" ? ("sortValue" in b ? b.sortValue : b.label) : b;
  if (typeof left === "number" && typeof right === "number") {
    const secondary = (v: TableValue) => v && typeof v === "object" && "tieBreak" in v ? v.tieBreak ?? 0 : 0;
    return left - right || secondary(a) - secondary(b);
  }
  return textOrder.compare(String(left ?? ""), String(right ?? ""));
}

// La administración recibe las fechas ISO de Prisma, no el texto que se muestra en pantalla.
export function compareUserFields(a: string, b: string, date: boolean, direction: "asc" | "desc") {
  const left = date ? Date.parse(a) : a.trim();
  const right = date ? Date.parse(b) : b.trim();
  const emptyA = left === "" || Number.isNaN(left);
  const emptyB = right === "" || Number.isNaN(right);
  if (emptyA || emptyB) return Number(emptyA) - Number(emptyB);
  return compareTableValues(left, right) * (direction === "asc" ? 1 : -1);
}
