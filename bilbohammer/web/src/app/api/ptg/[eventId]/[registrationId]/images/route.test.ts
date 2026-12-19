import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ptgAccess, ptgRosterView } from "@/app/eventos/[slug]/ptg/access";
import { emptyPtgRoster } from "@/lib/events/ptg-roster";
import { POST, GET } from "./route";

vi.mock("@/app/eventos/[slug]/ptg/access", () => ({ ptgAccess: vi.fn(), ptgRosterView: vi.fn() }));
const send = vi.hoisted(() => vi.fn());
vi.mock("@/lib/uploads/r2", async importOriginal => ({
  ...await importOriginal<typeof import("@/lib/uploads/r2")>(),
  getR2Client: () => ({ send }),
}));

const context = { params: { eventId: "e", registrationId: "r" } };
function request(type = "image/png", size = 123) {
  return new Request("https://example.org", { method: "POST", body: JSON.stringify({ type, size }) });
}

describe("imágenes privadas del roster", () => {
  beforeEach(() => {
    vi.stubEnv("STORAGE_PTG_PRIVATE_BUCKET", "private-test");
    vi.stubEnv("STORAGE_BUCKET", "public-test");
    vi.stubEnv("STORAGE_REGION", "auto");
    vi.stubEnv("STORAGE_ENDPOINT", "http://localhost:9000");
    vi.stubEnv("STORAGE_ACCESS_KEY", "fixture");
    vi.stubEnv("STORAGE_SECRET_KEY", "fixture");
  });
  afterEach(() => { vi.unstubAllEnvs(); vi.clearAllMocks(); });
  it("autoriza cada lectura y escritura por evento e inscripción", async () => {
    vi.mocked(ptgAccess).mockRejectedValueOnce(new Error());
    vi.mocked(ptgRosterView).mockRejectedValueOnce(new Error());
    expect((await POST(request(), context)).status).toBe(403);
    expect((await GET(new Request("https://example.org"), context)).status).toBe(403);
    expect(ptgAccess).toHaveBeenCalledWith("e", "r");
    expect(ptgRosterView).toHaveBeenCalledWith("e", "r");
  });
  it("solo sirve al visitante imágenes guardadas y permite previsualizar al editor", async () => {
    const id = "33e64eb8-1689-4c8f-a835-7e7899d36459";
    const url = new Request("https://example.org?id=" + id);
    const data = emptyPtgRoster();
    const view: Awaited<ReturnType<typeof ptgRosterView>> = {
      event: { id: "e", type: "NARRATIVE", format: "PATH_TO_GLORY_BLIGHTED_WILDS", title: "PtG", status: "PUBLISHED" },
      name: "Prueba", roster: { data, eventId: "e", revision: 1 }, canEdit: false,
    };
    vi.mocked(ptgRosterView).mockResolvedValue(view);
    expect((await GET(url, context)).status).toBe(404);
    expect(send).not.toHaveBeenCalled();
    send.mockResolvedValue({ Body: { transformToWebStream: () => new ReadableStream() }, ContentType: "image/png" });
    data.images.ghyranPlace.push(id);
    const result = await GET(url, context);
    expect(result.status).toBe(200);
    expect(result.headers.get("cache-control")).toContain("no-store");
    expect(send.mock.calls[0][0].input.Key).toBe("ptg/e/r/" + id);
    data.images.ghyranPlace.pop();
    expect((await GET(url, context)).status).toBe(404);
    vi.mocked(ptgRosterView).mockResolvedValueOnce({ ...view, canEdit: true });
    expect((await GET(url, context)).status).toBe(200);
  });
  it("rechaza el bucket público, tipos activos e imágenes demasiado grandes", async () => {
    expect((await POST(request("image/svg+xml"), context)).status).toBe(400);
    expect((await POST(request("image/jpeg", 9000000), context)).status).toBe(400);
    vi.stubEnv("STORAGE_PTG_PRIVATE_BUCKET", "public-test");
    expect((await POST(request(), context)).status).toBe(503);
  });
  it("firma el tamaño y tipo para una clave privada sin checksum de cuerpo vacío", async () => {
    const response = await POST(request(), context);
    const { id, uploadUrl } = await response.json();
    const url = new URL(uploadUrl);
    expect(url.pathname).toBe("/private-test/ptg/e/r/" + id);
    expect(url.searchParams.get("X-Amz-SignedHeaders")).toContain("content-length;content-type");
    expect(url.searchParams.has("x-amz-checksum-crc32")).toBe(false);
  });
});
