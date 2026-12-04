import { afterEach, describe, expect, it, vi } from "vitest";
import { fileFromUrl } from "./files";

function stubFetch(response: Response) {
  vi.stubGlobal("fetch", vi.fn().mockResolvedValue(response));
}

afterEach(() => vi.unstubAllGlobals());

describe("fileFromUrl", () => {
  it("returns a file with the response's type and the given name", async () => {
    stubFetch(new Response(new Blob(["x"], { type: "image/png" })));
    const file = await fileFromUrl("https://storage.test/a.png", "Portrait");
    expect(file.name).toBe("Portrait");
    expect(file.type).toBe("image/png");
    expect(file.size).toBe(1);
  });

  it("falls back to image/jpeg when the response has no type", async () => {
    stubFetch(new Response(new Blob(["x"])));
    const file = await fileFromUrl("https://storage.test/a", "Photo");
    expect(file.type).toBe("image/jpeg");
  });

  it("throws when the image can't be downloaded", async () => {
    stubFetch(new Response("missing", { status: 404 }));
    await expect(fileFromUrl("https://storage.test/gone.png", "Photo")).rejects.toThrow("Image unavailable (404)");
  });
});
