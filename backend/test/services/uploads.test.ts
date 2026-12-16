import { randomUUID } from "node:crypto";
import { beforeEach, describe, expect, it } from "vitest";
import { T } from "../../src/db/tables.js";
import { AppError } from "../../src/lib/errors.js";
import {
  createUpload,
  measureAudio,
  resolveUploads,
  secondsCap,
} from "../../src/services/uploads.js";
import { mp3, wav } from "../helpers/audio.js";
import { makeDeps } from "../helpers/app.js";
import { resetDb, testDb } from "../helpers/db.js";
import { insertProfile } from "../helpers/factories.js";

const body = { filename: "a.png", mimeType: "image/png", sizeBytes: 1000 };

describe("uploads service", () => {
  let userId: string;
  beforeEach(async () => {
    await resetDb();
    userId = await insertProfile(testDb);
  });

  async function make(
    h: ReturnType<typeof makeDeps>,
    uid = userId,
    mimeType = "image/png",
  ) {
    const u = await createUpload(h.deps, uid, { ...body, mimeType });
    return u;
  }

  async function reason(p: Promise<unknown>): Promise<unknown> {
    const err = await p.then(
      () => null,
      (e: unknown) => e,
    );
    expect(err).toBeInstanceOf(AppError);
    const e = err as AppError;
    expect(e.status).toBe(422);
    expect(e.code).toBe("UPLOAD_NOT_READY");
    return (e.meta as { reason: string }).reason;
  }

  it("resolveUploads marks ready with Storage's real size and type", async () => {
    const h = makeDeps();
    const u = await make(h);
    h.storage.put("inputs", u.path, { sizeBytes: 1234, mimeType: "image/png" });
    h.clock.advance(60_000);
    const rows = await resolveUploads(h.deps, userId, [u.uploadId]);
    expect(rows).toHaveLength(1);
    const row = await testDb(T.uploads).where({ id: u.uploadId }).first();
    expect(row).toMatchObject({
      status: "ready",
      size_bytes: "1234",
      mime_type: "image/png",
    });
    expect(row.updated_at).toEqual(h.clock.now());
  });

  it("rejects an upload that isn't in Storage yet", async () => {
    const h = makeDeps();
    const u = await make(h);
    expect(await reason(resolveUploads(h.deps, userId, [u.uploadId]))).toBe(
      "not_uploaded",
    );
  });

  it("rejects when the real object differs from what was declared", async () => {
    const h = makeDeps();
    const a = await make(h);
    h.storage.put("inputs", a.path, {
      sizeBytes: 10,
      mimeType: "application/pdf",
    });
    expect(await reason(resolveUploads(h.deps, userId, [a.uploadId]))).toBe(
      "mime_type",
    );
    const b = await make(h);
    h.storage.put("inputs", b.path, {
      sizeBytes: 31 * 1024 * 1024,
      mimeType: "image/png",
    });
    expect(await reason(resolveUploads(h.deps, userId, [b.uploadId]))).toBe(
      "too_large",
    );
    const row = await testDb(T.uploads).where({ id: b.uploadId }).first();
    expect(row.status).toBe("pending");
  });

  it("rejects another user's upload as not_found", async () => {
    const h = makeDeps();
    const u = await make(h);
    h.storage.put("inputs", u.path, { sizeBytes: 5, mimeType: "image/png" });
    const other = await insertProfile(testDb);
    expect(await reason(resolveUploads(h.deps, other, [u.uploadId]))).toBe(
      "not_found",
    );
    expect(await reason(resolveUploads(h.deps, userId, [randomUUID()]))).toBe(
      "not_found",
    );
  });

  it("rejects duplicate ids", async () => {
    const h = makeDeps();
    const u = await make(h);
    h.storage.put("inputs", u.path, { sizeBytes: 5, mimeType: "image/png" });
    const err = await resolveUploads(h.deps, userId, [
      u.uploadId,
      u.uploadId,
    ]).catch((e: unknown) => e);
    expect(err).toBeInstanceOf(AppError);
    expect((err as AppError).code).toBe("VALIDATION_FAILED");
  });

  it("keeps request order", async () => {
    const h = makeDeps();
    const a = await make(h);
    const b = await make(h);
    const c = await make(h);
    for (const u of [a, b, c])
      h.storage.put("inputs", u.path, { sizeBytes: 5, mimeType: "image/png" });
    const ids = [c.uploadId, a.uploadId, b.uploadId];
    const rows = await resolveUploads(h.deps, userId, ids);
    expect(rows.map((r) => r.id)).toEqual(ids);
  });

  describe("audio", () => {
    it("takes audio up to UPLOAD_AUDIO_MAX_BYTES and nothing larger", async () => {
      const h = makeDeps();
      for (const mimeType of ["audio/mpeg", "audio/wav", "audio/x-wav"]) {
        await expect(
          createUpload(h.deps, userId, {
            filename: "a",
            mimeType,
            sizeBytes: 15728640,
          }),
        ).resolves.toBeDefined();
      }
      await expect(
        createUpload(h.deps, userId, {
          filename: "a",
          mimeType: "audio/mpeg",
          sizeBytes: 15728641,
        }),
      ).rejects.toMatchObject({ code: "VALIDATION_FAILED" });
    });

    it("refuses audio types that are not allowed", async () => {
      const h = makeDeps();
      await expect(
        createUpload(h.deps, userId, {
          filename: "a",
          mimeType: "audio/ogg",
          sizeBytes: 10,
        }),
      ).rejects.toMatchObject({ message: "Unsupported file type" });
    });

    it("resolveUploads checks the stored audio against the audio cap", async () => {
      const h = makeDeps();
      const u = await make(h, userId, "audio/mpeg");
      h.storage.put("inputs", u.path, {
        sizeBytes: 15728641,
        mimeType: "audio/mpeg",
      });
      expect(await reason(resolveUploads(h.deps, userId, [u.uploadId]))).toBe(
        "too_large",
      );
    });
  });

  describe("measureAudio", () => {
    async function stored(bytes: Buffer, mimeType = "audio/wav") {
      const h = makeDeps();
      const u = await createUpload(h.deps, userId, {
        filename: "a",
        mimeType,
        sizeBytes: bytes.length,
      });
      h.storage.putBytes("inputs", u.path, bytes, mimeType);
      const [row] = await resolveUploads(h.deps, userId, [u.uploadId]);
      return { h, row: row! };
    }

    it("measures a WAV and an MP3", async () => {
      const w = await stored(wav(6));
      expect(await measureAudio(w.h.deps, w.row)).toBeCloseTo(6, 3);
      const m = await stored(mp3(100, { xing: true }), "audio/mpeg");
      expect(await measureAudio(m.h.deps, m.row)).toBeCloseTo(
        (100 * 1152) / 44100,
        3,
      );
    });

    it("says unreadable for a file it can't read", async () => {
      const x = await stored(Buffer.from("this is not audio, it is text"));
      expect(await reason(measureAudio(x.h.deps, x.row))).toBe("unreadable");
    });

    it("says too_long past the cap it is given, and not before", async () => {
      const x = await stored(wav(40));
      expect(await reason(measureAudio(x.h.deps, x.row))).toBe("too_long");
      expect(await measureAudio(x.h.deps, x.row, 60)).toBeCloseTo(40, 3);
    });
  });

  describe("secondsCap", () => {
    it("is 30 s unless a field limit is longer", () => {
      expect(secondsCap()).toBe(30);
      expect(secondsCap({ maxSeconds: 15 })).toBe(30);
      expect(secondsCap({ maxSeconds: 60 })).toBe(60);
      expect(secondsCap({ maxSeconds: 15, maxTotalSeconds: 90 })).toBe(90);
    });
  });
});
