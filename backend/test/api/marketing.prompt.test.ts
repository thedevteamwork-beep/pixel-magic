import request from "supertest";
import { beforeEach, describe, expect, it } from "vitest";
import { createApp } from "../../src/api/server.js";
import { WebFetchError } from "../../src/clients/web.js";
import {
  TEMPLATE_MEDIA_PREFIX,
  templateOriginUrl,
} from "../../src/services/marketing/writePrompt.js";
import {
  getAdaptPrompt,
  getAdaptShorteningPrompt,
} from "../../src/services/marketing/prompts/adapt.js";
import {
  getAdvertisementPrompt,
  getAdvertisementShorteningPrompt,
} from "../../src/services/marketing/prompts/advertisement.js";
import { GeminiError, type GeminiPart } from "../../src/clients/gemini.js";
import { FakeGemini } from "../fakes/gemini.js";
import { makeDeps } from "../helpers/app.js";
import { authHeader } from "../helpers/auth.js";
import { seedTestCatalog } from "../helpers/catalog.js";
import { resetDb, testDb } from "../helpers/db.js";
import { insertProfile } from "../helpers/factories.js";

const templateUrl = `${TEMPLATE_MEDIA_PREFIX}__marketing-studio/a.mp4`;
const templateFetchUrl = templateOriginUrl(templateUrl);

describe("POST /v1/marketing/prompt", () => {
  let h: ReturnType<typeof makeDeps>;
  let gemini: FakeGemini;
  let userId: string;
  beforeEach(async () => {
    await resetDb();
    await seedTestCatalog(testDb);
    h = makeDeps();
    gemini = h.deps.gemini as FakeGemini;
    userId = await insertProfile(testDb);
  });

  const app = () => createApp(h.deps);

  async function uploadImage(uid: string, sizeBytes = 100): Promise<string> {
    const up = await request(app())
      .post("/v1/uploads")
      .set(await authHeader(uid))
      .send({ filename: "p.png", mimeType: "image/png", sizeBytes });
    h.storage.putBytes(
      "inputs",
      up.body.path,
      sizeBytes > 100 ? Buffer.alloc(sizeBytes) : Buffer.from("img"),
      "image/png",
    );
    return up.body.uploadId;
  }

  async function post(body: unknown, uid = userId) {
    return request(app())
      .post("/v1/marketing/prompt")
      .set(await authHeader(uid))
      .send(body as object);
  }

  async function adBody(extra: Record<string, unknown> = {}) {
    return {
      mode: "advertisement",
      brief: "A mug ad",
      duration: "8",
      charactersLimit: 4800,
      productUploadId: await uploadImage(userId),
      ...extra,
    };
  }

  const labels = (parts: GeminiPart[]) =>
    parts
      .slice(1)
      .filter(
        (p): p is { text: string } => "text" in p && p.text.includes(": use"),
      )
      .map((p) => p.text.split(":")[0]);

  it("401 without a token", async () => {
    const res = await request(app())
      .post("/v1/marketing/prompt")
      .send({ mode: "adapt", prompt: "x", charactersLimit: 100 });
    expect(res.status).toBe(401);
  });

  it("503 when Gemini is not configured", async () => {
    h = makeDeps({ gemini: null });
    const res = await post({
      mode: "adapt",
      prompt: "x",
      charactersLimit: 100,
    });
    expect(res.status).toBe(503);
    expect(res.body.code).toBe("MARKETING_UNAVAILABLE");
  });

  it("422 for an unknown field, a foreign template url and 5 references", async () => {
    const unknown = await post(await adBody({ extra: 1 }));
    expect(unknown.status).toBe(422);
    expect(unknown.body.code).toBe("VALIDATION_FAILED");
    const evil = await post(
      await adBody({ templateVideoUrl: "https://evil.test/a.mp4" }),
    );
    expect(evil.status).toBe(422);
    expect(evil.body.code).toBe("VALIDATION_FAILED");
    const ids = await Promise.all(
      [1, 2, 3, 4, 5].map(() => uploadImage(userId)),
    );
    const many = await post(await adBody({ referenceUploadIds: ids }));
    expect(many.status).toBe(422);
    expect(many.body.code).toBe("VALIDATION_FAILED");
    expect(gemini.calls).toHaveLength(0);
  });

  it("422 for template urls that escape the folder", async () => {
    const bad = [
      `${TEMPLATE_MEDIA_PREFIX}../x`,
      `${TEMPLATE_MEDIA_PREFIX}%2e%2e/x`,
      `${TEMPLATE_MEDIA_PREFIX}%2E%2E/x`,
      "https://cdn.pixelmagic.io/assets/a.mp4",
      "//evil.test/media/assets/a.mp4",
      `${TEMPLATE_MEDIA_PREFIX}a.mp4?x=1`,
      `${TEMPLATE_MEDIA_PREFIX}/a.mp4`,
    ];
    for (const templateVideoUrl of bad) {
      const res = await post(await adBody({ templateVideoUrl }));
      expect(res.status).toBe(422);
      expect(res.body.code).toBe("VALIDATION_FAILED");
    }
    expect(h.web.calls).toHaveLength(0);
  });

  it("422 for a video as the product, without using the allowance", async () => {
    const up = await request(app())
      .post("/v1/uploads")
      .set(await authHeader(userId))
      .send({ filename: "v.mp4", mimeType: "video/mp4", sizeBytes: 100 });
    h.storage.putBytes("inputs", up.body.path, Buffer.from("vid"), "video/mp4");
    const res = await post(await adBody({ productUploadId: up.body.uploadId }));
    expect(res.status).toBe(422);
    expect(res.body.code).toBe("VALIDATION_FAILED");
    const count = await testDb.raw(
      "select count(*)::int as n from app.marketing_requests",
    );
    expect(count.rows[0].n).toBe(0);
  });

  it("422 UPLOAD_NOT_READY for another user's product, without using the allowance", async () => {
    const other = await insertProfile(testDb);
    const res = await post({
      ...(await adBody()),
      productUploadId: await uploadImage(other),
    });
    expect(res.status).toBe(422);
    expect(res.body.code).toBe("UPLOAD_NOT_READY");
    const count = await testDb.raw(
      "select count(*)::int as n from app.marketing_requests",
    );
    expect(count.rows[0].n).toBe(0);
  });

  it("writes an advertisement prompt with labelled media", async () => {
    h.web.routes.set(templateFetchUrl, {
      url: templateFetchUrl,
      contentType: "video/mp4",
      body: Buffer.from("vid"),
    });
    const body = await adBody({
      avatarUploadId: await uploadImage(userId),
      referenceUploadIds: [await uploadImage(userId)],
      templateVideoUrl: templateUrl,
    });
    const res = await post(body);
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ prompt: "ok" });
    const parts = gemini.calls[0];
    expect((parts[0] as { text: string }).text).toBe(
      getAdvertisementPrompt({
        prompt: "A mug ad",
        duration: "8",
        hasAvatarImage: true,
        charactersLimit: 4800,
      }),
    );
    expect(labels(parts)).toEqual([
      "@Image1",
      "@Image2",
      "@Image3",
      "Reference video 1",
    ]);
    expect(h.web.calls[0].url).toBe(templateFetchUrl);
    // Quick cuts in a short ad need more than Gemini's default 1 frame a second.
    const video = parts.at(-1) as {
      inlineData?: unknown;
      videoMetadata?: { fps?: number };
    };
    expect(video.inlineData).toBeDefined();
    expect(video.videoMetadata).toEqual({ fps: 2 });
  });

  it("numbers the first reference @Image2 without an avatar", async () => {
    const res = await post(
      await adBody({ referenceUploadIds: [await uploadImage(userId)] }),
    );
    expect(res.status).toBe(200);
    expect(labels(gemini.calls[0])).toEqual(["@Image1", "@Image2"]);
  });

  it("leaves the template video out when it can't be fetched", async () => {
    h.web.routes.set(templateFetchUrl, new WebFetchError("timeout"));
    const res = await post(await adBody({ templateVideoUrl: templateUrl }));
    expect(res.status).toBe(200);
    expect(labels(gemini.calls[0])).toEqual(["@Image1"]);
  });

  it("leaves the template video out when photos and video are over the size cap", async () => {
    h.web.routes.set(templateFetchUrl, {
      url: templateFetchUrl,
      contentType: "video/mp4",
      body: Buffer.alloc(6 * 1024 * 1024),
    });
    const res = await post(
      await adBody({
        productUploadId: await uploadImage(userId, 10 * 1024 * 1024),
        templateVideoUrl: templateUrl,
      }),
    );
    expect(res.status).toBe(200);
    expect(labels(gemini.calls[0])).toEqual(["@Image1"]);
  });

  it("422 when the photos alone are over the size cap, without using the allowance", async () => {
    const res = await post(
      await adBody({
        productUploadId: await uploadImage(userId, 10 * 1024 * 1024),
        referenceUploadIds: [await uploadImage(userId, 6 * 1024 * 1024)],
      }),
    );
    expect(res.status).toBe(422);
    expect(res.body.code).toBe("VALIDATION_FAILED");
    expect(res.body.message).toBe(
      "Your photos are too large together. Use smaller photos or fewer reference photos.",
    );
    expect(gemini.calls).toHaveLength(0);
    const count = await testDb.raw(
      "select count(*)::int as n from app.marketing_requests",
    );
    expect(count.rows[0].n).toBe(0);
  });

  it("reads a JSON reply", async () => {
    gemini.replies = [JSON.stringify({ enhanced_prompt: "short" })];
    const res = await post(await adBody());
    expect(res.body.prompt).toBe("short");
  });

  it("shortens a reply over the limit once", async () => {
    gemini.replies = ["a".repeat(5000), "b".repeat(100)];
    const res = await post(await adBody({ charactersLimit: 3000 }));
    expect(res.status).toBe(200);
    expect(res.body.prompt).toBe("b".repeat(100));
    expect(gemini.calls).toHaveLength(2);
    const expected = getAdvertisementShorteningPrompt({
      prompt: "a".repeat(5000),
      originalPrompt: "A mug ad",
      charactersLimit: 3000,
    });
    expect((gemini.calls[1][0] as { text: string }).text).toBe(expected);
    expect(gemini.calls[1]).toHaveLength(1);
  });

  it("502 PROMPT_FAILED when still too long", async () => {
    gemini.replies = ["a".repeat(5000), "b".repeat(4000)];
    const res = await post(await adBody({ charactersLimit: 3000 }));
    expect(res.status).toBe(502);
    expect(res.body.code).toBe("PROMPT_FAILED");
  });

  it("502 PROMPT_FAILED when Gemini fails", async () => {
    gemini.replies = [new GeminiError("boom")];
    const res = await post(await adBody());
    expect(res.status).toBe(502);
    expect(res.body.code).toBe("PROMPT_FAILED");
  });

  it("adapts a prompt to the product", async () => {
    const res = await post({
      mode: "adapt",
      prompt: "Show the thing",
      charactersLimit: 1500,
      productUploadId: await uploadImage(userId),
      productName: "Blue Mug",
    });
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ prompt: "ok" });
    const text = (gemini.calls[0][0] as { text: string }).text;
    expect(text).toBe(
      getAdaptPrompt({
        prompt: "Show the thing",
        productName: "Blue Mug",
        hasProductImage: true,
        hasAvatarImage: false,
        charactersLimit: 1500,
      }),
    );
    expect(text).toContain("Blue Mug");
    expect(labels(gemini.calls[0])).toEqual(["@Image1"]);
  });

  it("adapt shortens once, then fails when still too long", async () => {
    gemini.replies = ["a".repeat(900), "b".repeat(80)];
    const ok = await post({ mode: "adapt", prompt: "p", charactersLimit: 500 });
    expect(ok.body.prompt).toBe("b".repeat(80));
    expect((gemini.calls[1][0] as { text: string }).text).toBe(
      getAdaptShorteningPrompt({
        prompt: "a".repeat(900),
        originalPrompt: "p",
        charactersLimit: 500,
      }),
    );
    gemini.replies = ["a".repeat(900), "b".repeat(800)];
    const bad = await post({
      mode: "adapt",
      prompt: "p",
      charactersLimit: 500,
    });
    expect(bad.status).toBe(502);
    expect(bad.body.code).toBe("PROMPT_FAILED");
  });

  it("429 RATE_LIMITED on the second call over the hourly limit", async () => {
    h = makeDeps();
    h.deps.config.MARKETING_PROMPTS_PER_HOUR = 1;
    gemini = h.deps.gemini as FakeGemini;
    const body = { mode: "adapt", prompt: "p", charactersLimit: 500 };
    expect((await post(body)).status).toBe(200);
    const res = await post(body);
    expect(res.status).toBe(429);
    expect(res.body.code).toBe("RATE_LIMITED");
  });
});
