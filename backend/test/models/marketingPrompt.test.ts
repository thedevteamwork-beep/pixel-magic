import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import request from "supertest";
import { createApp } from "../../src/api/server.js";
import { VertexError, type VertexTextPart } from "../../src/clients/vertex.js";
import { templateOriginUrl } from "../../src/lib/templateMedia.js";
import { marketingPromptAdapt } from "../../src/models/plugins/marketingPrompt/adapt/index.js";
import { marketingPromptAdvertisement } from "../../src/models/plugins/marketingPrompt/advertisement/index.js";
import { runFinalize } from "../../src/services/jobs/finalize.js";
import { runGenerate } from "../../src/services/jobs/generate.js";
import { getAdaptShorteningPrompt } from "../../src/services/marketing/prompts/adapt.js";
import {
  getAdvertisementPrompt,
  getAdvertisementShorteningPrompt,
} from "../../src/services/marketing/prompts/advertisement.js";
import { FakeFal } from "../fakes/fal.js";
import { FakeVertex } from "../fakes/vertex.js";
import { makeDeps } from "../helpers/app.js";
import { authHeader } from "../helpers/auth.js";
import { seedTestCatalog } from "../helpers/catalog.js";
import { resetDb, testDb } from "../helpers/db.js";
import { createFundedUser } from "../helpers/factories.js";
import { bytePlusStubs } from "../helpers/prediction.js";

const PHOTO = "https://signed/product.png";
const AVATAR = "https://signed/avatar.png";
const TEMPLATE = "/media/assets/__marketing-studio/a.mp4";

const labels = (parts: VertexTextPart[]) =>
  parts
    .slice(1)
    .filter(
      (p): p is { text: string } => "text" in p && p.text.includes(": use"),
    )
    .map((p) => p.text.split(":")[0]);

describe("marketingPrompt models", () => {
  beforeEach(() => {
    vi.stubGlobal(
      "fetch",
      vi.fn(
        async (url: string) =>
          new Response(Buffer.from(url), {
            headers: { "content-type": "image/png" },
          }),
      ),
    );
  });
  afterEach(() => vi.unstubAllGlobals());

  async function advertise(
    extra: Record<string, unknown> = {},
    replies: Array<string | Error> = [],
  ) {
    const vertex = new FakeVertex();
    vertex.textReplies = replies;
    const result = await marketingPromptAdvertisement.requestPrediction({
      fal: new FakeFal(),
      vertex,
      input: {
        brief: "A mug ad",
        duration: "8",
        characters_limit: 4800,
        product: PHOTO,
        ...extra,
      },
      webhook: "https://hook/x",
      ...bytePlusStubs(),
    });
    return { vertex, result };
  }

  it("is a text model", () => {
    for (const model of [marketingPromptAdvertisement, marketingPromptAdapt]) {
      expect(model.kind).toBe("text");
    }
  });

  it("writes an ad prompt from the brief, labelled photos and the template video", async () => {
    const { vertex, result } = await advertise(
      {
        avatar: AVATAR,
        references: ["https://signed/r.png"],
        template_video_url: TEMPLATE,
      },
      ["  the prompt  "],
    );
    expect(result.requestId).toMatch(/^vertex:text:/);
    expect(result.output).toEqual({ text: "the prompt" });
    const call = vertex.textCalls[0]!;
    expect(call.model).toBe("gemini-3-flash-preview");
    expect((call.parts[0] as { text: string }).text).toBe(
      getAdvertisementPrompt({
        prompt: "A mug ad",
        duration: "8",
        hasAvatarImage: true,
        charactersLimit: 4800,
      }),
    );
    expect(labels(call.parts)).toEqual([
      "@Image1",
      "@Image2",
      "@Image3",
      "Reference video 1",
    ]);
    // Gemini downloads the video itself; quick cuts need more than 1 frame a second.
    expect(call.parts.at(-1)).toEqual({
      fileData: { mimeType: "video/mp4", fileUri: templateOriginUrl(TEMPLATE) },
      videoMetadata: { fps: 2 },
    });
  });

  it("numbers the first reference @Image2 without a character", async () => {
    const { vertex } = await advertise({
      references: ["https://signed/r.png"],
    });
    expect(labels(vertex.textCalls[0]!.parts)).toEqual(["@Image1", "@Image2"]);
  });

  it("unwraps a JSON reply", async () => {
    const { result } = await advertise({}, [
      JSON.stringify({ enhanced_prompt: "wrapped" }),
    ]);
    expect(result.output).toEqual({ text: "wrapped" });
  });

  it("asks once for a shorter text when the first is over the limit", async () => {
    const long = "x".repeat(60);
    const { vertex, result } = await advertise({ characters_limit: 50 }, [
      long,
      "short",
    ]);
    expect(result.output).toEqual({ text: "short" });
    expect(vertex.textCalls).toHaveLength(2);
    expect(vertex.textCalls[1]!.parts).toEqual([
      {
        text: getAdvertisementShorteningPrompt({
          prompt: long,
          originalPrompt: "A mug ad",
          charactersLimit: 50,
        }),
      },
    ]);
  });

  it("fails, without retrying, when the shorter text is still over the limit or empty", async () => {
    await expect(
      advertise({ characters_limit: 50 }, ["x".repeat(60), "y".repeat(60)]),
    ).rejects.toMatchObject({ retryable: false });
    await expect(advertise({}, ["   "])).rejects.toMatchObject({
      retryable: false,
    });
  });

  it("lets a Vertex error through, as the job runner expects", async () => {
    await expect(
      advertise({}, [new VertexError("down", true, 503)]),
    ).rejects.toMatchObject({ retryable: true });
  });

  it("checks the duration and the template path", () => {
    const check = marketingPromptAdvertisement.checkInput!;
    expect(check({ duration: "8" })).toBeUndefined();
    expect(
      check({ duration: "8", template_video_url: TEMPLATE }),
    ).toBeUndefined();
    for (const bad of [
      "https://evil.test/a.mp4",
      "/media/assets/../x",
      "/media/assets/%2e%2e/x",
      "/media/assets/a.mp4?x=1",
      "/media/assets//a.mp4",
    ]) {
      expect(check({ duration: "8", template_video_url: bad })).toMatch(
        /template/,
      );
    }
  });

  it("adapts a recipe for the user's product", async () => {
    const vertex = new FakeVertex();
    vertex.textReplies = ["adapted"];
    const result = await marketingPromptAdapt.requestPrediction({
      fal: new FakeFal(),
      vertex,
      input: {
        prompt: "the recipe",
        characters_limit: 2000,
        product: PHOTO,
        product_name: "Mug",
      },
      webhook: "https://hook/x",
      ...bytePlusStubs(),
    });
    expect(result.output).toEqual({ text: "adapted" });
    expect(labels(vertex.textCalls[0]!.parts)).toEqual(["@Image1"]);
    expect(getAdaptShorteningPrompt).toBeTypeOf("function");
  });

  it("turns the text into a text/plain output", () => {
    expect(marketingPromptAdvertisement.parseOutput({ text: "hello" })).toEqual(
      {
        outputs: [{ bytes: Buffer.from("hello"), mimeType: "text/plain" }],
        blockedCount: 0,
      },
    );
    expect(() => marketingPromptAdvertisement.parseOutput({})).toThrow();
  });
});

describe("a marketingPrompt job", () => {
  let h: ReturnType<typeof makeDeps>;
  let vertex: FakeVertex;
  let userId: string;
  let productId: string;

  beforeEach(async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(
        async () =>
          new Response(Buffer.from("img"), {
            headers: { "content-type": "image/png" },
          }),
      ),
    );
    await resetDb();
    await seedTestCatalog(testDb);
    vertex = new FakeVertex();
    h = makeDeps({ vertex });
    userId = await createFundedUser(h.deps, 100);
    const up = await request(createApp(h.deps))
      .post("/v1/uploads")
      .set(await authHeader(userId))
      .send({ filename: "p.png", mimeType: "image/png", sizeBytes: 100 });
    h.storage.putBytes("inputs", up.body.path, Buffer.from("img"), "image/png");
    productId = up.body.uploadId;
  });
  afterEach(() => vi.unstubAllGlobals());

  const app = () => createApp(h.deps);
  async function create(key = "k1") {
    return request(app())
      .post("/v1/jobs/marketingPrompt/advertisement")
      .set(await authHeader(userId))
      .set("Idempotency-Key", key)
      .send({
        input: {
          brief: "A mug ad",
          duration: "8",
          characters_limit: 4800,
          product: [productId],
        },
      });
  }
  const credits = async () =>
    (
      await request(app())
        .get("/v1/me")
        .set(await authHeader(userId))
    ).body;

  it("costs half a credit, writes the text and shows it on the finished job", async () => {
    vertex.textReplies = ["the written prompt"];
    const created = await create();
    expect(created.body, JSON.stringify(created.body)).toBeDefined();
    expect(created.status, JSON.stringify(created.body)).toBe(202);
    expect(created.body.creditCost).toBe(0.5);
    const jobId = created.body.jobId as string;
    // Held while it is written.
    expect((await credits()).credits).toMatchObject({
      available: 149.5,
      reserved: 0.5,
    });

    await runGenerate(h.deps, jobId);
    await runFinalize(h.deps, jobId);

    const done = await request(app())
      .get(`/v1/jobs/${jobId}`)
      .set(await authHeader(userId));
    expect(done.body.status).toBe("completed");
    expect(done.body.text).toBe("the written prompt");
    expect(done.body.outputs).toHaveLength(1);
    expect(done.body.outputs[0].mimeType).toBe("text/plain");
    // Spent once it is written.
    expect((await credits()).credits).toMatchObject({
      available: 149.5,
      reserved: 0,
    });
  });

  it("fails the job and gives the half credit back when Gemini says no", async () => {
    vertex.textReplies = [new VertexError("rejected", false, 400)];
    const created = await create();
    const jobId = created.body.jobId as string;
    await runGenerate(h.deps, jobId);
    const res = await request(app())
      .get(`/v1/jobs/${jobId}`)
      .set(await authHeader(userId));
    expect(res.body.status).toBe("failed");
    expect(res.body.text).toBeUndefined();
    expect((await credits()).credits).toMatchObject({
      available: 150,
      reserved: 0,
    });
  });

  it("is left out of the job list unless asked for", async () => {
    const created = await create();
    const all = await request(app())
      .get("/v1/jobs")
      .set(await authHeader(userId));
    expect(all.body.jobs).toEqual([]);
    const texts = await request(app())
      .get("/v1/jobs?kind=text")
      .set(await authHeader(userId));
    expect(texts.body.jobs.map((j: { jobId: string }) => j.jobId)).toEqual([
      created.body.jobId,
    ]);
  });

  it("is limited by the hour, like the old prompt route", async () => {
    Object.assign(h.deps.config, { MARKETING_PROMPTS_PER_HOUR: 1 });
    expect((await create("a")).status).toBe(202);
    const second = await create("b");
    expect(second.status).toBe(429);
    expect(second.body.code).toBe("RATE_LIMITED");
  });

  it("422 for a template path that escapes the folder", async () => {
    const res = await request(app())
      .post("/v1/jobs/marketingPrompt/advertisement")
      .set(await authHeader(userId))
      .set("Idempotency-Key", "k2")
      .send({
        input: {
          brief: "A mug ad",
          duration: "8",
          characters_limit: 4800,
          product: [productId],
          template_video_url: "/media/assets/../x",
        },
      });
    expect(res.status).toBe(422);
    expect(res.body.code).toBe("VALIDATION_FAILED");
  });
});
