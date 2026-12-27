import { describe, expect, it } from "vitest";
import { getEventFormats, isEventFormatValid, isPaladinEvent, LEGACY_PALADIN_EVENT_ID } from "./formats";

describe("formatos de evento", () => {
  it("ofrece General sin juego y en cualquier combinación", () => {
    expect(getEventFormats("SOCIAL", null)).toEqual([{ value: "GENERAL", label: "General" }]);
    expect(isEventFormatValid("GENERAL", "TOURNAMENT", "w40k")).toBe(true);
  });
  it("ofrece AoS Anarka 26/27 solo en ligas de AoS", () => {
    expect(isEventFormatValid("AOS_ANARKA_26_27", "LEAGUE", "AOS")).toBe(true);
    expect(isEventFormatValid("AOS_ANARKA_26_27", "LEAGUE", "w40k")).toBe(false);
    expect(isEventFormatValid("AOS_ANARKA_26_27", "TOURNAMENT", "aos")).toBe(false);
  });
  it("limita Liga Paladín a ligas de 40K", () => {
    expect(isEventFormatValid("PALADIN", "LEAGUE", "W40K")).toBe(true);
    expect(isEventFormatValid("PALADIN", "LEAGUE", "aos")).toBe(false);
    expect(isEventFormatValid("PALADIN", "TOURNAMENT", "w40k")).toBe(false);
  });
  it("limita Blighted Wilds a eventos narrativos de AoS", () => {
    expect(isEventFormatValid("PATH_TO_GLORY_BLIGHTED_WILDS", "NARRATIVE", "AOS")).toBe(true);
    expect(isEventFormatValid("PATH_TO_GLORY_BLIGHTED_WILDS", "LEAGUE", "aos")).toBe(false);
    expect(isEventFormatValid("PATH_TO_GLORY_BLIGHTED_WILDS", "NARRATIVE", null)).toBe(false);
  });
  it("conserva Paladín para la liga en curso mientras el resto de ligas generales no lo incluyen", () => {
    const liga = { id: LEGACY_PALADIN_EVENT_ID, type: "LEAGUE", format: "GENERAL", game: { slug: "w40k" } };
    expect(isPaladinEvent(liga)).toBe(true);
    expect(isPaladinEvent({ ...liga, id: "otra-liga" })).toBe(false);
    expect(isPaladinEvent({ ...liga, id: "otra-liga", format: "PALADIN" })).toBe(true);
    expect(isPaladinEvent({ ...liga, game: { slug: "aos" } })).toBe(false);
    expect(isPaladinEvent({ ...liga, type: "TOURNAMENT" })).toBe(false);
    expect(isPaladinEvent({ ...liga, game: { slug: "warhammer", legacyEnumKey: "W40K" } })).toBe(true);
  });
});
