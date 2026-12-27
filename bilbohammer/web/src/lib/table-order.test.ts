import { describe, expect, it } from "vitest";
import { compareTableValues, compareUserFields } from "./table-order";

describe("orden de tablas", () => {
  it("ordena fechas entre meses y años y desempata por hora de alta en ambos sentidos", () => {
    const dates = [
      { label: "31 dic 2025", sortValue: Date.UTC(2025, 11, 31) },
      { label: "1 ene 2026", sortValue: Date.UTC(2026, 0, 1), tieBreak: 10 },
      { label: "1 ene 2026", sortValue: Date.UTC(2026, 0, 1), tieBreak: 12 },
      { label: "28 feb 2026", sortValue: Date.UTC(2026, 1, 28) },
      { label: "2 mar 2026", sortValue: Date.UTC(2026, 2, 2) },
    ];
    const rows = [dates[2], dates[4], dates[0], dates[1], dates[3]];
    expect([...rows].sort(compareTableValues)).toEqual(dates);
    expect([...rows].sort((a, b) => compareTableValues(b, a))).toEqual([...dates].reverse());
  });

  it("usa cifras reales incluso con decimales, porcentajes y marcadores", () => {
    expect(compareTableValues({ label: "9.8%", sortValue: 0.098 }, { label: "10%", sortValue: 0.1 })).toBeLessThan(0);
    expect(compareTableValues({ label: "12 - 9 VP", sortValue: 12, tieBreak: 9 },
      { label: "12 - 11 VP", sortValue: 12, tieBreak: 11 })).toBeLessThan(0);
    expect(compareTableValues(-3.5, -12)).toBeGreaterThan(0);
  });

  it("ordena enlaces por el nombre visible y respeta números dentro de nombres", () => {
    expect(compareTableValues({ label: "Álex 2", href: "/z" }, { label: "Alex 10", href: "/a" })).toBeLessThan(0);
  });

  it("ordena fechas ISO de usuarios por instante y deja vacíos al final", () => {
    expect(compareUserFields("2026-01-01T00:15:00+01:00", "2025-12-31T23:45:00Z", true, "desc")).toBeGreaterThan(0);
    for (const dir of ["asc", "desc"] as const) {
      expect(compareUserFields("", "2026-01-02", true, dir)).toBeGreaterThan(0);
    }
    expect(compareUserFields("Socio 2", "Socio 10", false, "asc")).toBeLessThan(0);
  });
});
