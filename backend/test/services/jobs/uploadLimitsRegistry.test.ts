import { randomUUID } from "node:crypto";
import { beforeEach, describe, expect, it } from "vitest";
import { getOperation, listModels } from "../../../src/models/registry.js";
import { isUploadField } from "../../../src/models/schemaGenerator.js";
import type { ModelDefinition } from "../../../src/models/types.js";
import { createJob } from "../../../src/services/jobs/jobs.js";
import { createUpload } from "../../../src/services/uploads.js";
import { wav } from "../../helpers/audio.js";
import { makeDeps } from "../../helpers/app.js";
import { seedTestCatalog } from "../../helpers/catalog.js";
import { resetDb, testDb } from "../../helpers/db.js";
import { createFundedUser } from "../../helpers/factories.js";

// Every real model's own per-file cap, driven from the registry so a model added
// later is covered without a new test. Only caps below the global cap can be
// tested: a bigger file is refused when it is uploaded, before any model is asked.
const IMAGE_CAP = 30 * 1024 * 1024;
const CLIP_CAP = 100 * 1024 * 1024;
const AUDIO_CAP = 15 * 1024 * 1024;

type Case = { model: ModelDefinition; field: string; maxFileBytes: number };

const cases: Case[] = listModels().flatMap((model) =>
  model.uploads.flatMap((rule) => {
    const globalCap =
      rule.kind === "video"
        ? CLIP_CAP
        : rule.kind === "audio"
          ? AUDIO_CAP
          : IMAGE_CAP;
    const maxFileBytes = rule.limits?.maxFileBytes;
    if (maxFileBytes === undefined || maxFileBytes >= globalCap) return [];
    return [{ model, field: rule.field, maxFileBytes }];
  }),
);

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

describe("createJob: every model's own maxFileBytes", () => {
  it("finds the fields to test", () => {
    expect(cases.length).toBeGreaterThan(0);
  });

  let h: ReturnType<typeof makeDeps>;
  let userId: string;
  beforeEach(async () => {
    await resetDb();
    await seedTestCatalog(testDb);
    h = makeDeps();
    userId = await createFundedUser(h.deps, 100_000);
  });

  /** A file the storage reports with this size (the bytes are only a header). */
  async function put(kind: "image" | "video" | "audio", sizeBytes: number) {
    const mimeType =
      kind === "video"
        ? "video/mp4"
        : kind === "audio"
          ? "audio/wav"
          : "image/png";
    const bytes =
      kind === "video"
        ? mp4(5)
        : kind === "audio"
          ? wav(5)
          : pngHeader(1024, 1024);
    const created = await createUpload(h.deps, userId, {
      filename: "f",
      mimeType,
      sizeBytes: bytes.length,
    });
    h.storage.putBytes("inputs", created.path, bytes, mimeType);
    h.storage.objects.set(`inputs/${created.path}`, { sizeBytes, mimeType });
    return created.uploadId;
  }

  /** The smallest valid input: required fields filled, the field under test holding one file of this size. */
  async function inputFor(c: Case, sizeBytes: number) {
    const schemaInput = getOperation(c.model.plugin, c.model.operation)!.schema
      .input;
    const input: Record<string, unknown> = {};
    if ("prompt" in schemaInput) input.prompt = "x";
    for (const [name, field] of Object.entries(schemaInput)) {
      if (name === "prompt") continue;
      // Veo takes reference images only for an 8 second video.
      if (name === "duration" && c.model.plugin.startsWith("veo")) {
        input[name] = "8";
        continue;
      }
      if (isUploadField(field)) {
        if (name === c.field) input[name] = [await put(field.type, sizeBytes)];
        else if (field.required) input[name] = [await put(field.type, 1000)];
      } else if (field.type === "string" && field.required) {
        input[name] = field.enum?.[0] ?? "x";
      }
    }
    return input;
  }

  const run = (c: Case, input: Record<string, unknown>) =>
    createJob(
      h.deps,
      userId,
      { plugin: c.model.plugin, operation: c.model.operation, input },
      randomUUID(),
    );

  it("accepts a 25 MB image where the model allows 30 MB (seedance2 image)", async () => {
    const model = listModels().find((m) => m.key === "seedance2_generate")!;
    const c: Case = { model, field: "image", maxFileBytes: 30 * 1024 * 1024 };
    const res = await run(c, await inputFor(c, 25 * 1024 * 1024));
    expect(res.status).toBe(202);
  });

  it.each(cases.map((c) => [`${c.model.key} ${c.field}`, c] as const))(
    "%s: one byte over the cap is a 422, exactly the cap is accepted",
    async (_name, c) => {
      // 1. One byte over the model's cap, still under the global cap.
      await expect(
        run(c, await inputFor(c, c.maxFileBytes + 1)),
      ).rejects.toMatchObject({
        status: 422,
        code: "VALIDATION_FAILED",
        message: expect.stringMatching(/Each file must be \d+ MB or smaller/),
      });

      // 2. Exactly the cap gets past the limits check.
      const res = await run(c, await inputFor(c, c.maxFileBytes));
      expect(res.status).toBe(202);
    },
  );
});
