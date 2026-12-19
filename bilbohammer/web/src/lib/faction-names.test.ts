import { existsSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { FaccionesAoS } from "@prisma/client";
import { canonicalFactionLabel } from "./faction-names";
import { enumFactionToUi, FACTIONS, factionIconPath, uiFactionToEnum } from "./games";
import { uiFactionToEnumAoS } from "./enum-map";
import { ptgOptions } from "./events/ptg-catalog";
import { emptyPtgRoster, ptgRosterSchema } from "./events/ptg-roster";

describe("Khazalite Holds", () => {
  it("muestra una única entrada y usa la nueva ruta del icono", () => {
    const id = "khazalite_holds";
    expect(FACTIONS.aos.filter(f => f.id === id || f.id === "fyreslayers")).toEqual([{ id, name: "Khazalite Holds" }]);
    expect(enumFactionToUi("aos", FaccionesAoS.KHAZALITE_HOLDS)).toBe(id);
    const icon = "/assets/icons/factions/aos/khazalite_holds.png";
    expect(factionIconPath("aos", id).endsWith(icon)).toBe(true);
    expect(factionIconPath("aos", "fyreslayers")).toBe(factionIconPath("aos", id));
    expect(existsSync("public" + icon)).toBe(true);
  });

  it.each(["FYRESLAYERS", "Fyre Slayers", "khazalite_holds", "Khazalid Holds", "Khazalite Holds"])(
    "admite el nombre %s en formularios e importaciones", value => {
      expect(uiFactionToEnum("aos", value)).toBe("KHAZALITE_HOLDS");
      expect(uiFactionToEnumAoS(value)).toBe("KHAZALITE_HOLDS");
      expect(canonicalFactionLabel(value)).toBe("Khazalite Holds");
      const roster = ptgRosterSchema.parse({ ...emptyPtgRoster(), faction: value, lore: "Fyreslayers" });
      expect(roster).toMatchObject({ faction: "Khazalite Holds", lore: "Fyreslayers" });
      expect(ptgOptions(value).url).toBe("https://wahapedia.ru/aos4/factions/khazalite-holds/");
      expect(ptgOptions(value).paths).toContain("Path of the Clanfolk");
    }
  );

  it("respeta otras facciones y nombres personalizados", () => {
    for (const value of ["Skaven", "Fyreslayers de la montaña", "Kharadron Overlords"]) {
      expect(canonicalFactionLabel(value)).toBe(value);
    }
  });
});
