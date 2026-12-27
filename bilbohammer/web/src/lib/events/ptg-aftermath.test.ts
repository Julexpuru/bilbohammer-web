import { describe, expect, it } from "vitest";
import { FaccionesAoS } from "@prisma/client";
import { enumFactionToUi, FACTIONS } from "@/lib/games";
import { ptgOptions } from "./ptg-catalog";
import { calculateGlory, checkSequence, gloryHistory, perspective, recordedGlory, startAftermath, unitRecord, unitResult } from "./ptg-aftermath";
import { emptyPtgRoster, forRosterEditor, ptgRosterSchema, rosterHtml } from "./ptg-roster";

describe("evolución del roster", () => {
  it("recupera grupos y texto plano sin admitir contenido activo en las copias", () => {
    const data = forRosterEditor(ptgRosterSchema.parse({
      ...emptyPtgRoster(), lore: "A & B\n<texto>", groups: undefined, images: undefined,
      units: [{ id: "1", group: "GHYRAN", role: "UNIT", name: "", warscroll: "", size: "", points: 10,
        path: "", renown: 0, wounds: 0, scars: "", abilities: "", improvements: "", lore: "A < B" }],
    }));
    expect(data.groups).toEqual(["GENERAL", "GHYRAN"]);
    expect(data.lore).toBe("A &amp; B<br>&lt;texto&gt;");
    expect(forRosterEditor(data)).toEqual(data);
    expect(rosterHtml("<b>Hola</b><img src=x onerror=alert(1)>", true)).toBe("<b>Hola</b>&lt;img src=x onerror=alert(1)&gt;");
    expect(ptgRosterSchema.safeParse({ ...data, images: { anvil: ["https://example.org"] } }).success).toBe(false);
  });
  it("relaciona las facciones de AoS con su ficha y sus sugerencias", () => {
    for (const f of Object.values(FaccionesAoS)) {
      const match = FACTIONS.aos.find(item => item.id === enumFactionToUi("aos", f));
      expect(ptgOptions(match!.name).url).toBeTruthy();
    }
    expect(ptgOptions("Lumineth Realm-lords").paths).toContain("Path of the Luminary");
    expect(ptgOptions("Skaven").paths).not.toContain("Path of the Luminary");
  });
});

describe("consecuencias individuales", () => {
  it("invierte victoria y puntos para el rival", () => {
    const battle = { playerRegistrationId: "a", outcome: "MINOR_LOSS", data: { playerPoints: 1500, rivalPoints: 700 } };
    expect(perspective(battle, "a")).toEqual({ victory: "none", points: 700 });
    expect(perspective(battle, "b")).toEqual({ victory: "minor", points: 1500 });
    expect(perspective({ ...battle, outcome: "DRAW" }, "b").victory).toBe("none");
  });
  it("conserva notas antiguas sin inventar PG", () => {
    const old = { glory: "110 por jugar", management: "Refuerzos" };
    expect(startAftermath(old, [], null).glory).toBe(old.glory);
    expect(recordedGlory(old, true)).toBeNull();
  });
  it("separa retiradas, ganancias y gastos y excluye borradores", () => {
    const data = startAftermath({ mode: "assisted", alive: true, painted: true, expansion: "unit", cost: 150 }, [], 1000);
    data.units.push(unitRecord.parse({ id: "1", role: "UNIT", points: 100, wounds: 0, renown: 5, retire: true }));
    const totals = calculateGlory(data, "major");
    expect(totals).toEqual({ earned: 185, spent: 150, refund: 50 });
    expect(recordedGlory({ confirmed: false, totals }, true)).toBeNull();
    expect(recordedGlory({ confirmed: true, totals }, false)).toBeNull();
    expect(gloryHistory([{ amount: 50 }, { amount: -10 }], [{ totals }, { totals: null }])).toEqual({ balance: 125, earned: 235 });
  });
  it("identifica las laureadas, indica cómo retirar el D6 y permite la recompensa", () => {
    const data = startAftermath({}, [], null);
    data.units = ["Alas", "Sombras"].map(name => unitRecord.parse({
      id: name, name, role: "UNIT", renown: 0, wounds: 0, points: 90, condition: "survived", survival: 1, favoured: 4,
    }));
    expect(checkSequence(data)).toMatch(/Alas.*Sombras.*Sin tirada.*Segundo laureado/);
    data.rewardType = "Segundo laureado";
    expect(checkSequence(data)).toBeNull();
    data.units[1].survival = 0;
    expect(checkSequence(data)).toContain("D3 de supervivencia de Sombras");
  });
  it("determina la cicatriz antes de curar y limita los laureados y rituales", () => {
    const data = startAftermath({}, [], null);
    const u = unitRecord.parse({ id: "g", name: "General", role: "GENERAL", points: 210, wounds: 6, renown: 14,
      condition: "destroyed", injuries: 2, contamination: true, favoured: 2 });
    data.units.push(u);
    data.rituals = [{ hero: "g", target: "g", roll: 5 }];
    expect(checkSequence(data)).toContain("laureado");
    u.favoured = 0;
    expect(checkSequence(data)).toBeNull();
    expect(unitResult(u, data)).toMatchObject({ gain: 1, rank: "Élite", before: 9, severity: "Severa", wounds: 4 });
    data.rituals.push(data.rituals[0]);
    expect(checkSequence(data)).toContain("rituales");
  });
});
