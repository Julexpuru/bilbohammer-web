import { it, expect } from "vitest";
import { parseEventPayload } from "./payload";

it("conserva las descripciones y la visibilidad de archivos y enlaces antiguos y nuevos", async () => {
  const event = await parseEventPayload({
    title: "Test", startsAt: "2026-03-01", endsAt: "2026-03-02",
    attachments: [{ title: "Bases", fileUrl: "https://example.org/pdf", description: "Guía" }],
    links: [{ label: "Web", url: "https://example.org", description: " Detalles ", visible: false },
      { label: "Anterior", url: "https://example.org/2" }],
  });
  expect(event.attachments[0].description).toBe("Guía");
  expect(event.links[0]).toMatchObject({ description: "Detalles", visible: false });
  expect(event.links[1].description).toBeNull();
});
