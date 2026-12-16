import { randomUUID } from "node:crypto";
import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  modelBase,
  type ModelBaseConfig,
} from "../../../src/models/modelBase.js";
import type {
  FieldSchema,
  ModelDefinition,
  ModelSchema,
} from "../../../src/models/types.js";
import type { TieredCreditMapping } from "../../../src/credits/tieredCredits.js";
import { fluxSchnellGenerate as flux } from "../../../src/models/plugins/fluxSchnell/generate/index.js";

const upload = (
  type: "image" | "video" | "audio",
  types: string[],
  limits?: Record<string, number>,
): FieldSchema => ({
  type,
  description: type,
  required: false,
  maxItems: 3,
  supportedContentTypes: types,
  limits,
});

function fixture(
  units: ModelSchema["billing"]["units"],
  input: Record<string, FieldSchema>,
  extra: Partial<ModelBaseConfig> = {},
): ModelDefinition {
  const schema: ModelSchema = {
    info: {
      name: "refs_generate",
      displayName: "Refs",
      kind: "video",
      category: [],
      description: "test",
    },
    input: {
      prompt: { type: "string", description: "p", required: true },
      ...input,
    },
    output: { description: "video", mimeTypes: ["video/mp4"] },
    billing: { units },
  };
  // The prediction methods are never reached: only creation and pricing run.
  return {
    ...flux,
    ...modelBase(
      { plugin: "refs", operation: "generate", schema, ...extra },
      30,
    ),
  };
}

// Like Seedance and Kling 4: the model measures its reference videos and folds their seconds into `duration` (no output seconds here).
const foldSeconds: Partial<ModelBaseConfig> = {
  pricedByReferenceVideoLength: true,
  billing: ({ options, uploads, referenceVideoSeconds }) => ({
    ...options,
    duration:
      (uploads.reference_videos ?? 0) > 0 ? (referenceVideoSeconds ?? 0) : 0,
  }),
};

const priced = fixture(
  ["input_images", "duration", "input_megapixels"],
  {
    reference_images: upload("image", ["image/png"]),
    reference_videos: upload("video", ["video/mp4"]),
  },
  foldSeconds,
);
// Declares only input_images: counting needs no reads.
const countedOnly = fixture(["input_images"], {
  reference_images: upload("image", ["image/png"]),
  reference_videos: upload("video", ["video/mp4"]),
});
// A limited audio field: min 2 s, max 15 s.
const audioModel = fixture(["input_images"], {
  reference_audio: upload("audio", ["audio/wav", "audio/mpeg"], {
    minSeconds: 2,
    maxSeconds: 15,
  }),
});
// A video field that allows longer than the 30 s default.
const longVideo = fixture(
  ["duration"],
  {
    reference_videos: upload("video", ["video/mp4"], { maxSeconds: 60 }),
  },
  foldSeconds,
);

const fixtures: Record<string, ModelDefinition> = {
  refsPriced: { ...priced, plugin: "refsPriced" },
  refsCounted: { ...countedOnly, plugin: "refsCounted" },
  refsAudio: { ...audioModel, plugin: "refsAudio" },
  refsLong: { ...longVideo, plugin: "refsLong" },
};

vi.mock("../../../src/models/registry.js", async (importOriginal) => {
  const actual =
    await importOriginal<typeof import("../../../src/models/registry.js")>();
  return {
    ...actual,
    getOperation: (plugin: string, operation: string) =>
      fixtures[plugin] ?? actual.getOperation(plugin, operation),
  };
});

import { createJob } from "../../../src/services/jobs/jobs.js";
import { estimateCredits } from "../../../src/services/credits/estimate.js";
import { createUpload } from "../../../src/services/uploads.js";
import { makeDeps } from "../../helpers/app.js";
import { wav } from "../../helpers/audio.js";
import { seedTestCatalog } from "../../helpers/catalog.js";
import { resetDb, testDb } from "../../helpers/db.js";
import { createFundedUser } from "../../helpers/factories.js";

function pngHeader(width: number, height: number): Buffer {
  const bytes = Buffer.alloc(33);
  Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]).copy(bytes);
  bytes.writeUInt32BE(13, 8);
  bytes.write("IHDR", 12, "ascii");
  bytes.writeUInt32BE(width, 16);
  bytes.writeUInt32BE(height, 20);
  return bytes;
}

function mp4(seconds: number): Buffer {
  const body = Buffer.alloc(100);
  body.writeUInt32BE(1000, 12);
  body.writeUInt32BE(Math.round(seconds * 1000), 16);
  const head = Buffer.alloc(8);
  head.writeUInt32BE(108, 0);
  head.write("mvhd", 4, "ascii");
  return Buffer.concat([Buffer.from("....ftypisom"), head, body]);
}

// base 1 + 2 per input image + 1 per second (the reference videos' seconds, folded into `duration`) + 1 per input megapixel
// Every fixture shares the key refs_generate; its entry meters the units it declares.
const RATES = { input_images: 2, duration: 1, input_megapixels: 1 };
const mappingFor = (model: ModelDefinition): TieredCreditMapping => ({
  refs_generate: {
    tiers: [
      {
        name: "Basic",
        isDefault: true,
        credits: 1,
        meters: model.schema.billing.units.map((metric) => ({
          metric,
          unitSize: 1,
          rate: RATES[metric as keyof typeof RATES],
          round: "ceil" as const,
        })),
      },
    ],
  },
});

describe("createJob: billing on the job's own uploads", () => {
  let h: ReturnType<typeof makeDeps>;
  let userId: string;
  beforeEach(async () => {
    await resetDb();
    await seedTestCatalog(testDb);
    h = makeDeps();
    userId = await createFundedUser(h.deps, 1000);
  });

  async function put(bytes: Buffer, mimeType: string): Promise<string> {
    const created = await createUpload(h.deps, userId, {
      filename: "f",
      mimeType,
      sizeBytes: bytes.length,
    });
    h.storage.putBytes("inputs", created.path, bytes, mimeType);
    return created.uploadId;
  }
  const reads = () =>
    h.storage.calls.filter(
      (c) => c.method === "readObjectStart" || c.method === "readObjectEnd",
    );
  // The fixtures' own mapping entry, next to the real ones.
  const deps = (model: ModelDefinition) => ({
    ...h.deps,
    creditMapping: { ...h.deps.creditMapping, ...mappingFor(model) },
  });
  const run = (plugin: string, input: Record<string, unknown>) =>
    createJob(
      deps(fixtures[plugin]!),
      userId,
      { plugin, operation: "generate", input: { prompt: "x", ...input } },
      randomUUID(),
    );

  it("charges for the stored clips and images, never for the client's estimate", async () => {
    const a = await put(mp4(5), "video/mp4");
    const b = await put(mp4(7), "video/mp4");
    const i1 = await put(pngHeader(1000, 1000), "image/png");
    const i2 = await put(pngHeader(1000, 1000), "image/png");
    const input = {
      reference_videos: [a, b],
      reference_images: [i1, i2],
    };
    // The client says 1 second; the stored clips are 5 + 7 = 12.
    const estimate = estimateCredits(
      deps(priced),
      priced,
      { prompt: "x", ...input },
      {
        referenceVideoSeconds: 1,
        inputMegapixels: 1,
      },
    );
    expect(estimate.creditsPerJob).toBe(1 + 4 + 1 + 1);
    const res = await run("refsPriced", input);
    // 1 base + 2 images x 2 + 12 seconds + 2 megapixels
    expect(res.job.creditCost).toBe(1 + 4 + 12 + 2);
  });

  it("reads each file once", async () => {
    const a = await put(mp4(5), "video/mp4");
    const i1 = await put(pngHeader(1000, 1000), "image/png");
    await run("refsPriced", { reference_videos: [a], reference_images: [i1] });
    expect(reads()).toHaveLength(2);
  });

  it("a model without the reference-video flag reads nothing", async () => {
    const a = await put(mp4(5), "video/mp4");
    const i1 = await put(pngHeader(1000, 1000), "image/png");
    const res = await run("refsCounted", {
      reference_videos: [a],
      reference_images: [i1],
    });
    expect(res.job.creditCost).toBe(1 + 2);
    expect(reads()).toHaveLength(0);
  });

  it("measures a clip longer than 30 s when its field allows it", async () => {
    const a = await put(mp4(45), "video/mp4");
    const res = await run("refsLong", { reference_videos: [a] });
    expect(res.job.creditCost).toBe(1 + 45);
  });
});

describe("createJob: audio fields", () => {
  let h: ReturnType<typeof makeDeps>;
  let userId: string;
  beforeEach(async () => {
    await resetDb();
    await seedTestCatalog(testDb);
    h = makeDeps();
    userId = await createFundedUser(h.deps, 1000);
  });
  async function put(bytes: Buffer, mimeType: string): Promise<string> {
    const created = await createUpload(h.deps, userId, {
      filename: "f",
      mimeType,
      sizeBytes: bytes.length,
    });
    h.storage.putBytes("inputs", created.path, bytes, mimeType);
    return created.uploadId;
  }
  const run = (input: Record<string, unknown>) =>
    createJob(
      {
        ...h.deps,
        creditMapping: {
          ...h.deps.creditMapping,
          ...mappingFor(audioModel),
        },
      },
      userId,
      {
        plugin: "refsAudio",
        operation: "generate",
        input: { prompt: "x", ...input },
      },
      randomUUID(),
    );

  it("accepts audio inside its limits", async () => {
    const a = await put(wav(6), "audio/wav");
    expect((await run({ reference_audio: [a] })).status).toBe(202);
  });

  it("says a clip is too short, with the fix", async () => {
    const a = await put(wav(1), "audio/wav");
    await expect(run({ reference_audio: [a] })).rejects.toMatchObject({
      status: 422,
      code: "VALIDATION_FAILED",
      message: expect.stringContaining("at least 2 seconds"),
    });
  });

  it("says a clip is too long", async () => {
    const a = await put(wav(20), "audio/wav");
    await expect(run({ reference_audio: [a] })).rejects.toMatchObject({
      message: expect.stringContaining("15 seconds or shorter"),
    });
  });

  it("answers an unreadable file with UPLOAD_NOT_READY/unreadable", async () => {
    const a = await put(Buffer.from("not audio, just text"), "audio/wav");
    await expect(run({ reference_audio: [a] })).rejects.toMatchObject({
      code: "UPLOAD_NOT_READY",
      meta: { reason: "unreadable" },
    });
  });

  it("refuses an audio type the field does not list", async () => {
    const a = await put(wav(6), "audio/x-wav");
    await expect(run({ reference_audio: [a] })).rejects.toMatchObject({
      code: "UPLOAD_NOT_READY",
      meta: { reason: "mime_type" },
    });
  });
});
