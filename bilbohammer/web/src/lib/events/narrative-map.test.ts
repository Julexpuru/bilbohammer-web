import { describe, expect, it } from "vitest";
import { emptyMap, mapSchema, readMap } from "./narrative-map";

describe("mapas narrativos", () => {
  it("conserva los mapas existentes sin datos de editor", () => {
    expect(readMap(null)).toEqual(emptyMap());
  });
  it("acepta regiones y nodos conectados con transiciones dirigidas", () => {
    const map = emptyMap();
    map.elements = [
      { id: "region", kind: "region", name: "Bosque", description: "", color: "#123456", opacity: 0.4, points: [{ x: 0, y: 0 }, { x: 20, y: 0 }, { x: 10, y: 30 }] },
      { id: "node", kind: "node", name: "Portal", description: "", color: "#ffffff", opacity: 1, points: [{ x: 45, y: 60 }] },
    ];
    map.connections = [{ id: "edge", from: "region", to: "node", name: "Portal", description: "Solo ida", icon: "portal", directed: true }];
    expect(mapSchema.safeParse(map).success).toBe(true);
    map.elements.pop();
    expect(mapSchema.safeParse(map).success).toBe(false);
  });
  it("rechaza geometrías y apariencias fuera de los límites", () => {
    const map = emptyMap();
    map.elements = [{ id: "x", kind: "region", name: "Zona", description: "", color: "#ffffff", opacity: 1, points: [{ x: 1, y: 2 }, { x: 3, y: 4 }] }];
    expect(mapSchema.safeParse(map).success).toBe(false);
    expect(mapSchema.safeParse({ ...emptyMap(), appearance: { opacity: 2, brightness: 1, contrast: 1 } }).success).toBe(false);
  });
});
