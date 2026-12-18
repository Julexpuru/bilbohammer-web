import { describe, expect, it } from "vitest";
import { battleGlory, canAccessPtgRoster, describePtgRosterIssue, emptyPtgRoster, ptgRosterSchema, renownRank, rosterWarnings, type PtgUnit } from "./ptg-roster";

const unit = (id: string, role: PtgUnit["role"], group: PtgUnit["group"]): PtgUnit => ({ id, role, group, name: "", warscroll: "", size: "", points: 100, path: "", renown: 0, wounds: 0, scars: "", abilities: "", improvements: "", lore: "" });
describe("reglas de roster de Tierras Arruinadas", () => {
  it("permite cuatro unidades junto al general y hasta tres con otro héroe", () => {
    const roster = emptyPtgRoster();
    roster.units = [unit("general", "GENERAL", "GENERAL"), ...[1, 2, 3, 4].map((n) => unit(`g${n}`, "UNIT", "GENERAL")), unit("hero", "HERO", "REGIMENT_1"), ...[1, 2, 3].map((n) => unit(`r${n}`, "UNIT", "REGIMENT_1"))];
    expect(rosterWarnings(roster)).toEqual([]);
    roster.units.push(unit("extra", "UNIT", "REGIMENT_1"));
    expect(rosterWarnings(roster).join(" ")).toContain("hasta tres unidades");
  });
  it("distingue el rango y los límites de recompensa", () => {
    expect([4, 5, 15, 30, 45].map(renownRank)).toEqual(["Sin rango", "Aspirante", "Élite", "Poderosa", "Legendaria"]);
    expect(battleGlory(999, "major", true, true)).toBe(120);
    expect(battleGlory(1000, "minor", false, false)).toBe(140);
    expect(battleGlory(2001, "major", true, false)).toBe(290);
  });
  it("rechaza unidades duplicadas y admite campos incorporados con valores por defecto", () => {
    const roster = emptyPtgRoster();
    roster.units = [unit("1", "GENERAL", "GENERAL"), unit("1", "UNIT", "GENERAL")];
    expect(ptgRosterSchema.safeParse(roster).success).toBe(false);
    expect(ptgRosterSchema.parse({ ...emptyPtgRoster(), initial: undefined, ghyranPlacePoints: undefined }).initial).toBe(true);
  });
  it("restringe el roster a su dueño activo y a la organización", () => {
    expect(canAccessPtgRoster(false, 1, { userId: 1, status: "INSCRITO" })).toBe(true);
    expect(canAccessPtgRoster(false, 2, { userId: 1, status: "INSCRITO" })).toBe(false);
    expect(canAccessPtgRoster(false, 1, { userId: 1, status: "CANCELLED" })).toBe(false);
    expect(canAccessPtgRoster(true, 2, { userId: 1, status: "CANCELLED" })).toBe(true);
    expect(canAccessPtgRoster(true, 2, null)).toBe(false);
  });
  it("admite trasfondos extensos e identifica los campos que superan el límite", () => {
    expect(ptgRosterSchema.safeParse({ ...emptyPtgRoster(), lore: "a".repeat(6000) }).success).toBe(true);
    const invalid = ptgRosterSchema.safeParse({ ...emptyPtgRoster(), units: [{ ...unit("1", "UNIT", "GENERAL"), size: "a".repeat(101) }] });
    expect(invalid.success).toBe(false);
    if (!invalid.success) expect(describePtgRosterIssue(invalid.error.issues[0])).toBe("Unidad 1: tamaño supera el máximo de 100 caracteres.");
  });
});
