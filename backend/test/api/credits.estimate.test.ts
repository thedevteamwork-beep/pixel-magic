import { randomUUID } from "node:crypto";
import request from "supertest";
import { describe, expect, it } from "vitest";
import { createApp } from "../../src/api/server.js";
import { DEFAULT_TIERED_CREDIT_MAPPING } from "../../src/credits/defaultTieredCreditMapping.js";
import type { TieredCreditMapping } from "../../src/credits/tieredCredits.js";
import { makeDeps } from "../helpers/app.js";
import { authHeader } from "../helpers/auth.js";
import { T } from "../../src/db/tables.js";
import { resetDb, testDb } from "../helpers/db.js";
import { seedTestCatalog } from "../helpers/catalog.js";
import { createFundedUser } from "../helpers/factories.js";
import { readmeExampleMapping } from "../helpers/creditMappings.js";

const app = () => createApp(makeDeps().deps);

describe("POST /v1/credits/estimate", () => {
  it("estimates kling21 text-to-video 10 s", async () => {
    const res = await request(app())
      .post("/v1/credits/estimate")
      .send({
        plugin: "kling21",
        operation: "generate",
        input: { prompt: "waves", duration: "10" },
      });
    expect(res.status).toBe(200);
    expect(res.body).toEqual({
      model: "kling21_generate",
      count: 1,
      tier: "Basic",
      creditsPerJob: 80,
      totalCredits: 80,
      images: 1,
      baseCredits: 0,
      breakdown: [
        {
          unit: "duration",
          label: "seconds",
          quantity: 10,
          rate: 8,
          credits: 80,
        },
      ],
    });
  });

  it("multiplies by count", async () => {
    const res = await request(app())
      .post("/v1/credits/estimate")
      .send({
        plugin: "kling21",
        operation: "generate",
        input: { prompt: "waves", duration: "5" },
        count: 3,
      });
    expect(res.body).toMatchObject({
      creditsPerJob: 40,
      totalCredits: 120,
      count: 3,
    });
  });

  it("charges a model priced per image for each image it makes", async () => {
    const one = await request(app())
      .post("/v1/credits/estimate")
      .send({
        plugin: "gpt2",
        operation: "generate",
        input: { prompt: "a cat", output_resolution: "2K", quality: "high" },
      });
    const three = await request(app())
      .post("/v1/credits/estimate")
      .send({
        plugin: "gpt2",
        operation: "generate",
        input: {
          prompt: "a cat",
          output_resolution: "2K",
          quality: "high",
          num_images: 3,
        },
      });
    expect(one.body.images).toBe(1);
    expect(three.body).toMatchObject({
      images: 3,
      creditsPerJob: one.body.creditsPerJob * 3,
    });
  });

  it("rounds a fractional total up once", async () => {
    const creditMapping: TieredCreditMapping = {
      ...DEFAULT_TIERED_CREDIT_MAPPING,
      kling21_generate: {
        tiers: [
          {
            name: "Basic",
            isDefault: true,
            meters: [{ metric: "duration", unitSize: 1, rate: 2.5 }],
          },
        ],
      },
    };
    const { deps } = makeDeps({ creditMapping });
    const res = await request(createApp(deps))
      .post("/v1/credits/estimate")
      .send({
        plugin: "kling21",
        operation: "generate",
        input: { prompt: "waves", duration: "5" },
      });
    expect(res.body.creditsPerJob).toBe(12.5); // 12.5 is already a half
  });

  it("rounds once per job, not once per meter", async () => {
    const creditMapping: TieredCreditMapping = {
      ...DEFAULT_TIERED_CREDIT_MAPPING,
      kling21_generate: {
        tiers: [
          {
            name: "Basic",
            isDefault: true,
            meters: [
              { metric: "duration", unitSize: 1, rate: 1.25 },
              { metric: "duration", unitSize: 1, rate: 1.25 },
            ],
          },
        ],
      },
    };
    const { deps } = makeDeps({ creditMapping });
    const res = await request(createApp(deps))
      .post("/v1/credits/estimate")
      .send({
        plugin: "kling21",
        operation: "generate",
        input: { prompt: "waves", duration: "5" },
      });
    // 6.25 + 6.25 = 12.5 (rounding each meter up to a half would give 13).
    expect(res.body.creditsPerJob).toBe(12.5);
  });

  it("reserves the per-image price for each image a job asks for", async () => {
    const { deps } = makeDeps();
    const api = createApp(deps);
    const input = {
      prompt: "a cat",
      output_resolution: "1K",
      quality: "low",
      num_images: 4,
    };
    const estimate = await request(api)
      .post("/v1/credits/estimate")
      .send({ plugin: "gpt2", operation: "generate", input });
    await resetDb();
    await seedTestCatalog(testDb);
    const userId = await createFundedUser(deps, 500);
    const job = await request(api)
      .post("/v1/jobs/gpt2/generate")
      .set(await authHeader(userId))
      .set("Idempotency-Key", "count-4")
      .send({ input });
    expect(job.status).toBe(202);
    expect(estimate.body.images).toBe(4);
    expect(job.body.creditCost).toBe(estimate.body.creditsPerJob);
  });

  it("matches what createJob reserves", async () => {
    const creditMapping: TieredCreditMapping = {
      ...DEFAULT_TIERED_CREDIT_MAPPING,
      kling21_generate: {
        tiers: [
          {
            name: "Basic",
            isDefault: true,
            meters: [{ metric: "duration", unitSize: 1, rate: 2.5 }],
          },
        ],
      },
    };
    const { deps } = makeDeps({ creditMapping });
    const api = createApp(deps);
    const body = { input: { prompt: "a cat", duration: "5" } };
    const estimate = await request(api)
      .post("/v1/credits/estimate")
      .send({ plugin: "kling21", operation: "generate", ...body });
    await resetDb();
    await seedTestCatalog(testDb);
    const userId = await createFundedUser(deps, 100);
    const job = await request(api)
      .post("/v1/jobs/kling21/generate")
      .set(await authHeader(userId))
      .set("Idempotency-Key", "est-1")
      .send(body);
    expect(job.status).toBe(202);
    expect(job.body.creditCost).toBe(estimate.body.creditsPerJob);
    expect(job.body.creditCost).toBe(12.5);
  });

  describe.each([
    ["a floor tier that prices 1 image at 0", { unitSize: 10, round: "floor" }],
    ["a huge rate", { unitSize: 1, rate: 1e12 }],
  ] as const)("with %s", (_name, meter) => {
    it("refuses to start, naming the model and the tier", () => {
      const creditMapping: TieredCreditMapping = {
        ...DEFAULT_TIERED_CREDIT_MAPPING,
        fluxSchnell_generate: {
          tiers: [
            {
              name: "Basic",
              isDefault: true,
              meters: [{ metric: "images", rate: 1, ...meter }],
            },
          ],
        },
      };
      expect(() => makeDeps({ creditMapping })).toThrow(
        /^TIERED_CREDIT_MAPPING invalid \(fluxSchnell_generate, tier Basic\): /,
      );
    });
  });

  it("explains creditsPerJob: base credits plus the breakdown, rounded up once", async () => {
    const { deps } = makeDeps({ creditMapping: readmeExampleMapping() });
    const res = await request(createApp(deps))
      .post("/v1/credits/estimate")
      .send({
        plugin: "kling21",
        operation: "generate",
        input: { prompt: "waves", duration: "5", image: [randomUUID()] },
      });
    expect(res.status).toBe(200);
    expect(res.body).toEqual({
      model: "kling21_generate",
      count: 1,
      tier: "Image to video",
      creditsPerJob: 40,
      totalCredits: 40,
      images: 1,
      baseCredits: 5,
      breakdown: [
        {
          unit: "duration",
          label: "seconds",
          quantity: 5,
          rate: 7,
          credits: 35,
        },
      ],
    });
  });

  it.each([
    [{ credits: 0.25, rate: 2.5 }, 13], // 0.25 + 12.5 = 12.75 -> 13
    [{ credits: 3, rate: 6 }, 33], // 3 + 30 = 33
  ])(
    "baseCredits + the breakdown credits, rounded up, is creditsPerJob (%j)",
    async (tier, expected) => {
      const creditMapping: TieredCreditMapping = {
        ...DEFAULT_TIERED_CREDIT_MAPPING,
        kling21_generate: {
          tiers: [
            {
              name: "Basic",
              isDefault: true,
              credits: tier.credits,
              meters: [{ metric: "duration", unitSize: 1, rate: tier.rate }],
            },
          ],
        },
      };
      const { deps } = makeDeps({ creditMapping });
      const res = await request(createApp(deps))
        .post("/v1/credits/estimate")
        .send({
          plugin: "kling21",
          operation: "generate",
          input: { prompt: "waves", duration: "5" },
        });
      const sum = res.body.breakdown.reduce(
        (n: number, b: { credits: number }) => n + b.credits,
        res.body.baseCredits,
      );
      expect(res.body.baseCredits).toBe(tier.credits);
      expect(Math.ceil(sum)).toBe(res.body.creditsPerJob);
      expect(res.body.creditsPerJob).toBe(expected);
    },
  );

  it("matches what createJob reserves for an image job in a conditional tier", async () => {
    const { deps, storage } = makeDeps({
      creditMapping: readmeExampleMapping(),
    });
    const api = createApp(deps);
    const estimate = await request(api)
      .post("/v1/credits/estimate")
      .send({
        plugin: "kling21",
        operation: "generate",
        input: { prompt: "waves", duration: "5", image: [randomUUID()] },
      });
    expect(estimate.body.tier).toBe("Image to video");

    await resetDb();
    await seedTestCatalog(testDb);
    const userId = await createFundedUser(deps, 100);
    const auth = await authHeader(userId);
    const up = await request(api)
      .post("/v1/uploads")
      .set(auth)
      .send({ filename: "a.png", mimeType: "image/png", sizeBytes: 100 });
    storage.put("inputs", up.body.path, {
      sizeBytes: 100,
      mimeType: "image/png",
    });
    const job = await request(api)
      .post("/v1/jobs/kling21/generate")
      .set(auth)
      .set("Idempotency-Key", "est-image")
      .send({
        input: { prompt: "move", duration: "5", image: [up.body.uploadId] },
      });
    expect(job.status).toBe(202);
    expect(job.body.creditCost).toBe(estimate.body.creditsPerJob);
    expect(job.body.creditCost).toBe(40); // 5 + 5 s x 7
    const reserved = await testDb(T.creditAllocations).where({
      job_id: job.body.jobId,
      status: "reserved",
    });
    expect(reserved.reduce((n, r) => n + r.amount, 0)).toBe(40);
  });

  it.each([
    ["missing input", {}],
    ["unknown option", { input: { prompt: "waves", durtion: "5" } }],
    [
      "more uploads than the model takes",
      { input: { prompt: "waves", image: [randomUUID(), randomUUID()] } },
    ],
    ["extra body key", { input: { prompt: "waves" }, extra: 1 }],
  ])("422 for %s", async (_name, body) => {
    const res = await request(app())
      .post("/v1/credits/estimate")
      .send({ plugin: "kling21", operation: "generate", ...body });
    expect(res.status).toBe(422);
    expect(res.body.code).toBe("VALIDATION_FAILED");
  });

  it("returns 404 NOT_FOUND for an unknown plugin or operation", async () => {
    for (const [plugin, operation] of [
      ["nope", "generate"],
      ["kling21", "nope"],
    ]) {
      const res = await request(app())
        .post("/v1/credits/estimate")
        .send({ plugin, operation, input: { prompt: "waves" } });
      expect(res.status).toBe(404);
      expect(res.body.code).toBe("NOT_FOUND");
    }
  });

  it.each([
    ["no plugin", { operation: "generate" }],
    ["no operation", { plugin: "kling21" }],
    ["an empty plugin", { plugin: "", operation: "generate" }],
    ["a plugin that is not a string", { plugin: 1, operation: "generate" }],
  ])("422 naming the field for %s", async (_name, model) => {
    const res = await request(app())
      .post("/v1/credits/estimate")
      .send({ ...model, input: { prompt: "waves" } });
    expect(res.status).toBe(422);
    expect(res.body.code).toBe("VALIDATION_FAILED");
    expect(JSON.stringify(res.body)).toMatch(/plugin|operation/);
  });

  it("no longer serves the model in the path", async () => {
    const res = await request(app())
      .post("/v1/credits/estimate/kling21/generate")
      .send({ input: { prompt: "waves" } });
    expect(res.status).toBe(404);
  });

  it("names the unknown option", async () => {
    const res = await request(app())
      .post("/v1/credits/estimate")
      .send({
        plugin: "kling21",
        operation: "generate",
        input: { prompt: "waves", durtion: "5" },
      });
    expect(JSON.stringify(res.body)).toContain("durtion");
  });

  it("GET /v1/models shows the credit range", async () => {
    const res = await request(app()).get("/v1/models");
    const byKey = Object.fromEntries(
      res.body.map((m: { key: string }) => [m.key, m]),
    );
    expect(byKey.kling21_generate.credits).toEqual({ min: 40, max: 80 });
    expect(byKey["fluxSchnell_generate"].credits).toEqual({ min: 1, max: 4 });
    expect(byKey.kling21_generate.creditCost).toBeUndefined();
  });

  it("takes optional referenceVideoSeconds, inputMegapixels and inputImages, ignored by a model not priced on them", async () => {
    const send = (extra: Record<string, unknown>) =>
      request(app())
        .post("/v1/credits/estimate")
        .send({
          plugin: "kling21",
          operation: "generate",
          input: { prompt: "waves", duration: "10" },
          ...extra,
        });
    const plain = await send({});
    const measured = await send({
      referenceVideoSeconds: 12.5,
      inputMegapixels: 3.2,
      inputImages: 2,
    });
    expect(measured.status).toBe(200);
    expect(measured.body.creditsPerJob).toBe(plain.body.creditsPerJob);
  });

  it("rejects negative or fractional new measures with 422", async () => {
    for (const extra of [
      { referenceVideoSeconds: -1 },
      { inputMegapixels: -0.5 },
      { inputImages: 1.5 },
      { inputImages: -1 },
    ]) {
      const res = await request(app())
        .post("/v1/credits/estimate")
        .send({
          plugin: "kling21",
          operation: "generate",
          input: { prompt: "waves", duration: "10" },
          ...extra,
        });
      expect(res.status).toBe(422);
    }
  });

  it("GET /v1/models counts image jobs in the range", async () => {
    const { deps } = makeDeps({ creditMapping: readmeExampleMapping() });
    const res = await request(createApp(deps)).get("/v1/models");
    const byKey = Object.fromEntries(
      res.body.map((m: { key: string }) => [m.key, m]),
    );
    // The dearest kling21 job is 10 s from an image: 5 + 10 x 7 = 75.
    expect(byKey.kling21_generate.credits).toEqual({ min: 30, max: 75 });
    expect(byKey["fluxSchnell_generate"].credits).toEqual({ min: 1, max: 4 });
  });
});
