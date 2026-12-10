import { describe, expect, it } from "vitest";
import { shouldApproveOrganizerReport } from "./report-approval";

describe("aprobación de partidas registradas por organización", () => {
  it("aprueba partidas de otros jugadores, incluidos participantes sin cuenta", () => {
    expect(shouldApproveOrganizerReport(true, 1, [2, 3])).toBe(true);
    expect(shouldApproveOrganizerReport(true, 1, [null, 3])).toBe(true);
  });
  it("mantiene revisión para jugadores y para partidas propias de organizadores", () => {
    expect(shouldApproveOrganizerReport(false, 1, [2, 3])).toBe(false);
    expect(shouldApproveOrganizerReport(true, 1, [1, 3])).toBe(false);
    expect(shouldApproveOrganizerReport(true, 1, [2, 1])).toBe(false);
    expect(shouldApproveOrganizerReport(true, 1, [2])).toBe(false);
  });
});
