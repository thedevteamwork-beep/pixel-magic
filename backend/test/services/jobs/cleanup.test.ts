import request from "supertest";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createApp } from "../../../src/api/server.js";
import { T } from "../../../src/db/tables.js";
import { addDays } from "../../../src/lib/time.js";
import { cleanExpiredJobs } from "../../../src/services/jobs/cleanup.js";
import { runFinalize } from "../../../src/services/jobs/finalize.js";
import { runGenerate } from "../../../src/services/jobs/generate.js";
import { FakeVertex } from "../../fakes/vertex.js";
import { makeDeps } from "../../helpers/app.js";
import { authHeader } from "../../helpers/auth.js";
import { seedTestCatalog } from "../../helpers/catalog.js";
import { resetDb, testDb } from "../../helpers/db.js";
import { createFundedUser } from "../../helpers/factories.js";

const DAY = 24 * 60 * 60_000;

describe("a job's retention and the wipe that follows it", () => {
  let h: ReturnType<typeof makeDeps>;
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
    h = makeDeps({ vertex: new FakeVertex() });
    userId = await createFundedUser(h.deps, 100);
    const up = await request(createApp(h.deps))
      .post("/v1/uploads")
      .set(await authHeader(userId))
      .send({ filename: "p.png", mimeType: "image/png", sizeBytes: 100 });
    h.storage.putBytes("inputs", up.body.path, Buffer.from("img"), "image/png");
    productId = up.body.uploadId;
  });
  afterEach(() => vi.unstubAllGlobals());

  const create = async (key: string, retentionDays?: number) =>
    request(createApp(h.deps))
      .post("/v1/jobs/marketingPrompt/adapt")
      .set(await authHeader(userId))
      .set("Idempotency-Key", key)
      .send({
        input: {
          prompt: "A private brief",
          characters_limit: 2000,
          product: [productId],
        },
        ...(retentionDays === undefined ? {} : { retentionDays }),
      });

  /** A finished prompt job, made the way the app makes one. */
  async function writtenPrompt(key: string, retentionDays?: number) {
    const res = await create(key, retentionDays);
    const jobId = res.body.jobId as string;
    await runGenerate(h.deps, jobId);
    await runFinalize(h.deps, jobId);
    return jobId;
  }

  const createImage = async (key: string, retentionDays?: number) =>
    request(createApp(h.deps))
      .post("/v1/jobs/fluxSchnell/generate")
      .set(await authHeader(userId))
      .set("Idempotency-Key", key)
      .send({
        input: { prompt: "a cat" },
        ...(retentionDays === undefined ? {} : { retentionDays }),
      });

  /** A finished image job, made the way the app makes one. */
  async function finishedImage(key: string, retentionDays?: number) {
    const jobId = (await createImage(key, retentionDays)).body.jobId as string;
    await runGenerate(h.deps, jobId);
    const requestId = (await row(jobId)).fal_request_id as string;
    h.fal.statuses.set(requestId, "COMPLETED");
    h.fal.results.set(requestId, {
      ok: true,
      data: {
        images: [
          { url: "https://fal.media/files/0.jpg", content_type: "image/jpeg" },
        ],
      },
    });
    await runFinalize(h.deps, jobId);
    return jobId;
  }

  const listedJobIds = async () =>
    (
      (
        await request(createApp(h.deps))
          .get("/v1/jobs")
          .set(await authHeader(userId))
      ).body.jobs as { jobId: string }[]
    ).map((job) => job.jobId);

  const row = (id: string) => testDb(T.jobs).where({ id }).first();
  const advanceDays = (n: number) => h.clock.advance(n * DAY);

  describe("what the request can ask for", () => {
    it("keeps a prompt job's content for 30 days when the request says nothing", async () => {
      const res = await create("a");
      expect(res.status).toBe(202);
      const saved = await row(res.body.jobId);
      expect(saved.scrub_after).toEqual(addDays(saved.created_at, 30));
    });

    it("takes the number of days from the request", async () => {
      const res = await create("a", 3);
      const saved = await row(res.body.jobId);
      expect(saved.scrub_after).toEqual(addDays(saved.created_at, 3));
    });

    it("takes the default from the server's setting", async () => {
      Object.assign(h.deps.config, { TEXT_JOB_RETENTION_DAYS: 7 });
      const saved = await row((await create("a")).body.jobId);
      expect(saved.scrub_after).toEqual(addDays(saved.created_at, 7));
    });

    it.each([0, -1, 366, 1.5, "30"])("refuses %j days", async (days) => {
      const res = await create("a", days as number);
      expect(res.status).toBe(422);
      expect(res.body.code).toBe("VALIDATION_FAILED");
    });

    it("takes a retention on an image too, for any plugin", async () => {
      const res = await createImage("img", 5);
      expect(res.status).toBe(202);
      const saved = await row(res.body.jobId);
      expect(saved.scrub_after).toEqual(addDays(saved.created_at, 5));
    });

    it("keeps an image for good when nothing asks for a retention", async () => {
      const res = await createImage("img2");
      expect(res.status).toBe(202);
      expect((await row(res.body.jobId)).scrub_after).toBeNull();
    });

    it("gives an image the server's media default when one is set", async () => {
      Object.assign(h.deps.config, { MEDIA_JOB_RETENTION_DAYS: 90 });
      const saved = await row((await createImage("img3")).body.jobId);
      expect(saved.scrub_after).toEqual(addDays(saved.created_at, 90));
      // The request's own number still wins.
      const own = await row((await createImage("img4", 2)).body.jobId);
      expect(own.scrub_after).toEqual(addDays(own.created_at, 2));
    });

    it("does not count the retention as a different request", async () => {
      expect((await create("same", 5)).status).toBe(202);
      expect((await create("same", 9)).status).toBe(200);
    });
  });

  describe("the wipe", () => {
    it("clears the brief, the written text and the file when the date comes", async () => {
      const id = await writtenPrompt("a");
      const before = await row(id);
      expect(before.provider_output.text).toBe("ok");
      const [file] = before.outputs;
      expect(h.storage.objects.has(`${file.bucket}/${file.path}`)).toBe(true);

      advanceDays(31);
      expect(await cleanExpiredJobs(h.deps)).toEqual({
        scrubbed: 1,
        filesRemoved: 1,
      });

      const after = await row(id);
      expect(after.input).toEqual({});
      expect(after.upload_ids).toEqual([]);
      expect(after.outputs).toBeNull();
      expect(after.provider_output).toBeNull();
      expect(after.scrub_after).toBeNull();
      expect(h.storage.objects.has(`${file.bucket}/${file.path}`)).toBe(false);
    });

    it("wipes each job on its own date", async () => {
      const short = await writtenPrompt("short", 2);
      const normal = await writtenPrompt("normal");
      advanceDays(3);
      expect((await cleanExpiredJobs(h.deps)).scrubbed).toBe(1);
      expect((await row(short)).provider_output).toBeNull();
      expect((await row(normal)).provider_output).not.toBeNull();
      advanceDays(28);
      expect((await cleanExpiredJobs(h.deps)).scrubbed).toBe(1);
      expect((await row(normal)).provider_output).toBeNull();
    });

    it("waits for the day, and wipes on it", async () => {
      const id = await writtenPrompt("a", 10);
      advanceDays(9);
      expect((await cleanExpiredJobs(h.deps)).scrubbed).toBe(0);
      expect((await row(id)).provider_output).not.toBeNull();
      advanceDays(1);
      expect((await cleanExpiredJobs(h.deps)).scrubbed).toBe(1);
    });

    it("keeps the row and the billing record that point at it", async () => {
      const id = await writtenPrompt("b");
      advanceDays(31);
      await cleanExpiredJobs(h.deps);

      const after = await row(id);
      expect(after.status).toBe("completed");
      expect(after.credit_cost).toBe(0.5);
      const allocations = await testDb(T.creditAllocations).where({
        job_id: id,
      });
      expect(allocations).toHaveLength(1);
      expect(allocations[0].status).toBe("captured");
    });

    it("leaves a job that has not finished, however late", async () => {
      const res = await create("d", 1);
      advanceDays(5);
      expect((await cleanExpiredJobs(h.deps)).scrubbed).toBe(0);
      expect((await row(res.body.jobId)).status).toBe("queued");
    });

    it("never touches an image that was not given a date, however old", async () => {
      const id = await finishedImage("keep");
      advanceDays(1000);
      expect((await cleanExpiredJobs(h.deps)).scrubbed).toBe(0);
      expect((await row(id)).outputs).not.toBeNull();
    });

    it("wipes an image on its date: the file goes, the lists leave it out, the record stays", async () => {
      const id = await finishedImage("gone", 2);
      const [file] = (await row(id)).outputs;
      expect(h.storage.objects.has(`${file.bucket}/${file.path}`)).toBe(true);
      expect(await listedJobIds()).toContain(id);

      advanceDays(3);
      expect(await cleanExpiredJobs(h.deps)).toEqual({
        scrubbed: 1,
        filesRemoved: 1,
      });

      const after = await row(id);
      expect(after.outputs).toBeNull();
      expect(after.scrubbed_at).not.toBeNull();
      expect(h.storage.objects.has(`${file.bucket}/${file.path}`)).toBe(false);
      // Gone from the list, so no empty card; asked for by id it says it expired.
      expect(await listedJobIds()).not.toContain(id);
      const one = await request(createApp(h.deps))
        .get(`/v1/jobs/${id}`)
        .set(await authHeader(userId));
      expect(one.status).toBe(200);
      expect(one.body.expired).toBe(true);
      expect(one.body.outputs).toEqual([]);
      // What the person was charged is still on record.
      expect(
        await testDb(T.creditAllocations).where({ job_id: id }),
      ).toHaveLength(1);
    });

    it("does not find a job it already wiped", async () => {
      await writtenPrompt("e");
      advanceDays(31);
      await cleanExpiredJobs(h.deps);
      expect(await cleanExpiredJobs(h.deps)).toEqual({
        scrubbed: 0,
        filesRemoved: 0,
      });
    });

    it("keeps the rows when the file removal fails, so the next run tries again", async () => {
      const id = await writtenPrompt("f");
      advanceDays(31);
      vi.spyOn(h.deps.storage, "deleteObjects").mockRejectedValueOnce(
        new Error("storage down"),
      );
      expect((await cleanExpiredJobs(h.deps)).scrubbed).toBe(0);
      expect((await row(id)).provider_output).not.toBeNull();
      expect((await cleanExpiredJobs(h.deps)).scrubbed).toBe(1);
    });
  });
});
