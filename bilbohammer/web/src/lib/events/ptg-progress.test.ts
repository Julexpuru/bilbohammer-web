import { describe, expect, it } from "vitest";
import { aftermathSchema, type PostEntry } from "./ptg-aftermath";
import { confirmedPosts, gloryConflict, manualUnit, progressUnit, timeline } from "./ptg-progress";
import { type PtgUnit } from "./ptg-roster";

const unit: PtgUnit = {
  id: "u", name: "Guardia", role: "UNIT", group: "GENERAL", renown: 0, wounds: 0,
  size: "", points: 100, warscroll: "", path: "", lore: "", scars: "", abilities: "", improvements: "",
};
function battle(day: number, earned: number, spent: number, rest = 0): PostEntry {
  return {
    battleId: String(day), date: "2026-12-0" + day, createdAt: "2026-12-10T00:00:00.000Z",
    plan: "Plan", totals: { earned, spent, refund: 0 },
    data: aftermathSchema.parse({ units: [{ ...unit, condition: rest ? "resting" : "destroyed", rest, injuries: 3 }] }),
  };
}

describe("progresión cronológica", () => {
  const injury = battle(1, 100, 0), rest = battle(2, 0, 80, 2);
  it("recalcula descansos tras una aprobación tardía sin duplicar la partida", () => {
    const next = confirmedPosts([rest, injury, { ...injury, totals: null }]);
    const old = progressUnit(unit, [], [rest]);
    const current = progressUnit(old, [rest], next);
    expect(current).toMatchObject({ renown: 1, wounds: 1 });
    expect(progressUnit(current, next, next)).toEqual(current);
    expect(timeline([], next).map(row => row.balance)).toEqual([100, 20]);
  });
  it("respeta el contador ajustado y continúa desde ese valor en partidas posteriores", () => {
    const old = progressUnit(unit, [], [injury]);
    const manual = manualUnit({ ...old, wounds: 7 }, old, [injury]);
    const correction = battle(1, 100, 0);
    correction.data.units[0].bonus = 4;
    expect(progressUnit(manual, [injury], [correction, rest])).toMatchObject({ wounds: 5, renown: 5 });
    expect(progressUnit({ ...unit, wounds: 9 }, [injury], [injury])).toMatchObject({ wounds: 9, renown: 1 });
  });
  it("detecta gastos anteriores al ingreso y desempata por fecha de alta", () => {
    const late = { ...injury, date: rest.date, createdAt: "2026-12-11T00:00:00.000Z" };
    const rows = timeline([{ amount: 10, concept: "Inicio", notes: null, createdAt: "2026-12-01T10:00:00.000Z" }], [late, rest]);
    expect(rows.map(r => r.balance)).toEqual([10, -70, 30]);
  });
  it("desempata dos altas del mismo día por hora aunque se aprueben al revés", () => {
    const early = { ...injury, date: rest.date, createdAt: "2026-12-10T09:00:00.000Z" };
    const late = { ...rest, createdAt: "2026-12-10T09:01:00.000Z" };
    expect(gloryConflict([], [late, early])).toBeNull();
    expect(gloryConflict([], [late])?.message).toMatch(/10:01:00.*Saldo previo 0.*gastados 80.*Faltan 80 PG/);
  });
});
