import { randomUUID } from "node:crypto";
import { beforeEach, describe, expect, it } from "vitest";
import { bytePlusWebhookToken } from "../../src/clients/byteplusWebhook.js";
import type { JobStatus } from "../../src/db/rows.js";
import { T } from "../../src/db/tables.js";
import { handleBytePlusCallback } from "../../src/services/jobs/byteplusWebhook.js";
import { makeDeps } from "../helpers/app.js";
import { seedTestCatalog } from "../helpers/catalog.js";
import { resetDb, testDb } from "../helpers/db.js";
import { createFundedUser, insertJob } from "../helpers/factories.js";

describe("handleBytePlusCallback", () => {
  let h: ReturnType<typeof makeDeps>;
  let userId: string;
  beforeEach(async () => {
    await resetDb();
    await seedTestCatalog(testDb);
    h = makeDeps();
    userId = await createFundedUser(h.deps);
  });

  async function jobIn(status: JobStatus): Promise<string> {
    const job = await insertJob(testDb, userId);
    await testDb(T.jobs)
      .where({ id: job.id })
      .update({ status, fal_request_id: `task_${job.id}` });
    return job.id;
  }
  const token = (jobId: string) => bytePlusWebhookToken(h.deps.config, jobId);

  it("queues finalize for a submitted job", async () => {
    const id = await jobIn("submitted");
    expect(await handleBytePlusCallback(h.deps, id, token(id))).toBe(200);
    expect(h.queue.tasks).toMatchObject([{ kind: "finalize", jobId: id }]);
  });

  it.each([undefined, "", "bad", "0".repeat(64)])(
    "answers 401 for the token %j and queues nothing",
    async (bad) => {
      const id = await jobIn("submitted");
      expect(await handleBytePlusCallback(h.deps, id, bad)).toBe(401);
      expect(h.queue.tasks).toEqual([]);
    },
  );

  it("answers 401 for a token made for another job", async () => {
    const id = await jobIn("submitted");
    const other = await jobIn("submitted");
    expect(await handleBytePlusCallback(h.deps, id, token(other))).toBe(401);
    expect(h.queue.tasks).toEqual([]);
  });

  it.each([undefined, "not-a-uuid"])(
    "answers 401 for the job id %j",
    async (jobId) => {
      expect(await handleBytePlusCallback(h.deps, jobId, "x")).toBe(401);
    },
  );

  it("answers 503 while the task id isn't saved yet, so BytePlus calls again", async () => {
    const id = await jobIn("submitting");
    expect(await handleBytePlusCallback(h.deps, id, token(id))).toBe(503);
    expect(h.queue.tasks).toEqual([]);
  });

  it.each(["completed", "failed"] as const)(
    "answers 200 and does nothing for a %s job",
    async (status) => {
      const id = await jobIn(status);
      expect(await handleBytePlusCallback(h.deps, id, token(id))).toBe(200);
      expect(h.queue.tasks).toEqual([]);
    },
  );

  it("answers 200 for a job that doesn't exist", async () => {
    const id = randomUUID();
    expect(await handleBytePlusCallback(h.deps, id, token(id))).toBe(200);
    expect(h.queue.tasks).toEqual([]);
  });

  it("answers 503 when finalize can't be queued, so BytePlus calls again", async () => {
    const id = await jobIn("submitted");
    h.queue.failNext();
    expect(await handleBytePlusCallback(h.deps, id, token(id))).toBe(503);
  });
});
