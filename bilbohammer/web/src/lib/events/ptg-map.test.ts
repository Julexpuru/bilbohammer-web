import { describe, expect, it } from "vitest";
import { mayMoveGeneral, planIndex, plans, routes, unlockedPlans } from "./ptg-map";

const battle = {
  status: "APPROVED", playerRegistrationId: "a", rivalRegistrationId: "b",
  outcome: "MAJOR_WIN", battlePlan: "Semilla maldita",
};

describe("Sendas de Thyria", () => {
  it("reconoce los doce planes y los nombres anteriores sin duplicar nodos", () => {
    expect(new Set(plans.map(p => p.id)).size).toBe(12);
    expect(routes.filter(r => r.victory)).toHaveLength(4);
    expect(routes.filter(r => r.both)).toHaveLength(3);
    for (const [i, plan] of plans.entries()) {
      expect(planIndex(plan.name)).toBe(i);
      if ("previous" in plan) expect(planIndex(plan.previous)).toBe(i);
    }
    expect(planIndex(" dadivas   de THYRIA ")).toBe(0);
    expect(planIndex("Una batalla distinta")).toBe(-1);
  });
  it("parte de dos destinos y solo cuenta partidas propias aprobadas", () => {
    expect(unlockedPlans("a", [{ ...battle, status: "PENDING" }, { ...battle, status: "REJECTED" },
      { ...battle, battlePlan: "Sin identificar" }])).toEqual(["thyria", "fortress"]);
    expect(unlockedPlans("c", [battle])).toEqual(["thyria", "fortress"]);
  });
  it("jugar abre las sendas normales para ambos sin encadenar nuevas sendas", () => {
    const played = { ...battle, battlePlan: "Dádivas de Thyria", outcome: "DRAW" };
    for (const id of ["a", "b"]) {
      expect(unlockedPlans(id, [played, played])).toEqual(["thyria", "fortress", "maze", "seeds"]);
    }
  });
  it("solo el ganador obtiene los caminos ocultos en ambas perspectivas", () => {
    expect(unlockedPlans("a", [battle])).toContain("nexuses");
    expect(unlockedPlans("a", [battle])).toContain("crossing");
    expect(unlockedPlans("b", [battle])).not.toContain("crossing");
    const final = { ...battle, battlePlan: "Raíces rastreras", outcome: "MINOR_LOSS" };
    expect(unlockedPlans("a", [final])).toContain("alignment");
    expect(unlockedPlans("a", [final])).not.toContain("purity");
    expect(unlockedPlans("b", [final])).toContain("purity");
    expect(unlockedPlans("a", [{ ...final, outcome: "DRAW" }])).not.toContain("purity");
  });
  it("reserva los movimientos a la organización o al propietario activo", () => {
    const player = { userId: 2, status: "REGISTERED" };
    expect(mayMoveGeneral(false, 2, player)).toBe(true);
    expect(mayMoveGeneral(false, 1, player)).toBe(false);
    expect(mayMoveGeneral(false, 2, { ...player, status: "CANCELLED" })).toBe(false);
    expect(mayMoveGeneral(false, null, { ...player, userId: null })).toBe(false);
    expect(mayMoveGeneral(true, 1, null)).toBe(true);
  });
});
