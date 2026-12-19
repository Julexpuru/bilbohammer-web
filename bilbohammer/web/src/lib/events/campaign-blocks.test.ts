import { describe, expect, it } from "vitest";
import { campaignBlocks, readCampaignBlocks } from "./campaign-blocks";

describe("Trasfondo por bloques", () => {
  it("conserva texto anterior, saltos y caracteres literales sin interpretar HTML", () => {
    const legacy = "Bosques & ríos\n<b>Thyria</b>";
    const converted = readCampaignBlocks(null, legacy);
    expect(converted).toEqual([{ type: "paragraph", text: "Bosques &amp; ríos<br>&lt;b&gt;Thyria&lt;/b&gt;" }]);
    expect(readCampaignBlocks(converted, legacy)).toEqual(converted);
    expect(readCampaignBlocks([], legacy)).toEqual([]);
  });
  it("conserva los bloques de crónica y sus opciones", () => {
    const blocks = [{ type: "heading", level: 2, text: "Acto" }, { type: "paragraph", text: "<ul><li><b>Avance</b></li></ul>" },
      { type: "image", layout: "float-right", alt: "Costa", src: "https://example.org/costa.png", caption: "Llegada" },
      { type: "quote", text: "En marcha", attribution: "General" }];
    expect(readCampaignBlocks(blocks)).toEqual(blocks);
  });
  it("no interpreta atributos ni admite imágenes con protocolos activos o temporales", () => {
    const blocks = readCampaignBlocks([{ type: "paragraph", text: '<img src="x"><b onclick="alert(1)">Hola</b>' }]);
    expect(JSON.stringify(blocks)).not.toContain("<img");
    expect(JSON.stringify(blocks)).not.toContain("<b ");
    for (const src of ["", "javascript:alert(1)", "blob:local", "data:image/svg+xml,test"]) {
      expect(campaignBlocks.safeParse([{ type: "image", src, alt: "" }]).success).toBe(false);
    }
  });
});
