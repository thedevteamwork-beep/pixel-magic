import { randomUUID } from "node:crypto";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type {
  FieldSchema,
  ModelDefinition,
  ModelSchema,
  UploadLimits,
} from "../../../src/models/types.js";
import { fluxSchnellGenerate as flux } from "../../../src/models/plugins/fluxSchnell/generate/index.js";
import {
  inputValidator,
  optionsValidator,
  uploadRules,
} from "../../../src/models/schemaGenerator.js";

const MB = 1024 * 1024;

const image = (limits?: UploadLimits): FieldSchema => ({
  type: "image",
  description: "images",
  required: false,
  maxItems: 4,
  supportedContentTypes: ["image/png"],
  limits,
});

/** A flux-priced model with these upload fields. */
function variant(
  input: Record<string, FieldSchema>,
  flags: Partial<ModelDefinition> = {},
): ModelDefinition {
  const schema: ModelSchema = {
    ...flux.schema,
    info: { ...flux.schema.info, name: "limits_test" },
    input: { ...flux.schema.input, ...input },
  };
  return {
    ...flux,
    ...flags,
    plugin: "limitsTest",
    operation: "generate",
    key: flux.key, // priced with flux's credit mapping
    schema,
    input: inputValidator(schema),
    uploads: uploadRules(schema),
    options: optionsValidator(schema),
    checkInput: undefined,
  };
}

const pixelLimits = { minWidth: 512, minHeight: 512 };
const fixtures: Record<string, ModelDefinition> = {
  limitsTest: variant({
    photos: image({ maxTotalBytes: 1 * MB, ...pixelLimits }),
    clips: {
      type: "video",
      description: "clips",
      required: false,
      maxItems: 3,
      supportedContentTypes: ["video/mp4"],
      limits: { maxTotalSeconds: 10 },
    },
  }),
  noLimits: variant({ plain: image() }),
  bytesOnly: variant({ photos: image({ maxTotalBytes: 1 * MB }) }),
  fileOnly: variant({ photos: image({ maxFileBytes: 1 * MB }) }),
  // Limits on an empty field; the file is in another field with none.
  emptyLimited: variant({ photos: image(pixelLimits), plain: image() }),
  // Priced on the first image, which a pixel limit also measures.
  priced: variant({ photos: image(pixelLimits) }, { pricedByImageSize: true }),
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
import { createUpload } from "../../../src/services/uploads.js";
import { makeDeps } from "../../helpers/app.js";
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

describe("createJob: per-field upload limits", () => {
  let h: ReturnType<typeof makeDeps>;
  let userId: string;
  beforeEach(async () => {
    await resetDb();
    await seedTestCatalog(testDb);
    h = makeDeps();
    userId = await createFundedUser(h.deps, 100);
  });

  /** Stores a file; `sizeBytes` overrides what storage reports for it. */
  async function put(
    bytes: Buffer,
    mimeType: string,
    sizeBytes = bytes.length,
  ): Promise<string> {
    const created = await createUpload(h.deps, userId, {
      filename: "f",
      mimeType,
      sizeBytes: Math.max(1, bytes.length),
    });
    h.storage.putBytes("inputs", created.path, bytes, mimeType);
    h.storage.objects.set(`inputs/${created.path}`, { sizeBytes, mimeType });
    return created.uploadId;
  }

  const png = (w: number, h2: number, size?: number) =>
    put(pngHeader(w, h2), "image/png", size);
  const reads = () =>
    h.storage.calls.filter(
      (c) => c.method === "readObjectStart" || c.method === "readObjectEnd",
    );
  const run = (
    input: Record<string, unknown>,
    plugin = "limitsTest",
    key = randomUUID(),
  ) =>
    createJob(
      h.deps,
      userId,
      {
        plugin,
        operation: "generate",
        input: { prompt: "x", ...input },
      },
      key,
    );

  it("rejects a field over maxTotalBytes with a 422 VALIDATION_FAILED", async () => {
    const a = await png(800, 800, 700_000);
    const b = await png(800, 800, 700_000);
    await expect(run({ photos: [a, b] })).rejects.toMatchObject({
      status: 422,
      code: "VALIDATION_FAILED",
      message: expect.stringContaining("Photos"),
    });
  });

  it("rejects an image under minWidth with a 422", async () => {
    const a = await png(100, 800);
    await expect(run({ photos: [a] })).rejects.toMatchObject({
      status: 422,
      code: "VALIDATION_FAILED",
      message: expect.stringContaining("at least 512x512"),
    });
  });

  it("rejects clips over maxTotalSeconds with a 422", async () => {
    const a = await put(mp4(6), "video/mp4");
    const b = await put(mp4(6), "video/mp4");
    await expect(run({ clips: [a, b] })).rejects.toMatchObject({
      status: 422,
      code: "VALIDATION_FAILED",
      message: expect.stringContaining("10 seconds"),
    });
  });

  it("accepts a set inside every limit", async () => {
    const a = await png(800, 800);
    const c = await put(mp4(4), "video/mp4");
    const res = await run({ photos: [a], clips: [c] });
    expect(res.status).toBe(202);
  });

  it("measures nothing for an empty limits field, even with a file in another field", async () => {
    const plain = await png(100, 100);
    const res = await run({ plain: [plain] }, "emptyLimited");
    expect(res.status).toBe(202);
    expect(reads()).toHaveLength(0);
  });

  it("makes no storage read for a model with no limits, even with a file", async () => {
    const plain = await png(100, 100);
    const res = await run({ plain: [plain] }, "noLimits");
    expect(res.status).toBe(202);
    expect(reads()).toHaveLength(0);
  });

  it("checks a bytes-only limit from the stored size, with no storage read", async () => {
    const a = await png(10, 10, 700_000);
    const b = await png(10, 10, 700_000);
    await expect(run({ photos: [a, b] }, "bytesOnly")).rejects.toMatchObject({
      status: 422,
      code: "VALIDATION_FAILED",
    });
    expect(reads()).toHaveLength(0);
  });

  it("checks a maxFileBytes limit from the stored size, with no storage read", async () => {
    const ok = await png(10, 10, 900_000);
    const big = await png(10, 10, 1_500_000);
    await expect(run({ photos: [ok, big] }, "fileOnly")).rejects.toMatchObject({
      status: 422,
      code: "VALIDATION_FAILED",
      message:
        "A file in Photos is 2 MB. Each file must be 1 MB or smaller. Choose a smaller file.",
    });
    expect(reads()).toHaveLength(0);
    const fine = await png(10, 10, 900_000);
    expect((await run({ photos: [fine] }, "fileOnly")).status).toBe(202);
    expect(reads()).toHaveLength(0);
  });

  it("reads a file once when both a limit and the price need its size", async () => {
    const a = await png(800, 800);
    const res = await run({ photos: [a] }, "priced");
    expect(res.status).toBe(202);
    expect(
      h.storage.calls.filter((c) => c.method === "readObjectStart"),
    ).toHaveLength(1);
  });

  it("names the first problem in schema order when several fields fail", async () => {
    const small = await png(100, 100);
    const a = await put(mp4(6), "video/mp4");
    const b = await put(mp4(6), "video/mp4");
    await expect(run({ photos: [small], clips: [a, b] })).rejects.toMatchObject(
      { message: expect.stringContaining("Photos") },
    );
  });

  it("passes an unreadable image through as UPLOAD_NOT_READY/unreadable", async () => {
    const a = await put(Buffer.from("not an image at all"), "image/png");
    await expect(run({ photos: [a] })).rejects.toMatchObject({
      status: 422,
      code: "UPLOAD_NOT_READY",
      meta: { reason: "unreadable" },
    });
  });
});
