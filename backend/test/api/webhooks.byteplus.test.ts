import request from "supertest";
import { beforeEach, describe, expect, it } from "vitest";
import { createApp } from "../../src/api/server.js";
import { bytePlusWebhookToken } from "../../src/clients/byteplusWebhook.js";
import type { JobStatus } from "../../src/db/rows.js";
import { T } from "../../src/db/tables.js";
import { makeDeps } from "../helpers/app.js";
import { seedTestCatalog } from "../helpers/catalog.js";
import { resetDb, testDb } from "../helpers/db.js";
import { createFundedUser, insertJob } from "../helpers/factories.js";

describe("BytePlus webhook route", () => {
  let ctx: ReturnType<typeof makeDeps>;
  let app: ReturnType<typeof createApp>;
  let userId: string;

  beforeEach(async () => {
    await resetDb();
    await seedTestCatalog(testDb);
    ctx = makeDeps();
    app = createApp(ctx.deps);
    userId = await createFundedUser(ctx.deps);
  });

  async function jobIn(status: JobStatus): Promise<string> {
    const job = await insertJob(testDb, userId);
    await testDb(T.jobs)
      .where({ id: job.id })
      .update({ status, fal_request_id: "task_1" });
    return job.id;
  }

  const callback = (jobId: string, token: string) =>
    request(app)
      .post(`/webhooks/byteplus?jobId=${jobId}&token=${token}`)
      .send({ id: "task_1", status: "succeeded" });

  it("rejects a bad token with 401", async () => {
    const id = await jobIn("submitted");
    const res = await callback(id, "bad");
    expect(res.status).toBe(401);
    expect(ctx.queue.tasks).toEqual([]);
  });

  it("rejects a call with no query with 401", async () => {
    const res = await request(app).post("/webhooks/byteplus").send({});
    expect(res.status).toBe(401);
  });

  it("queues finalize for a submitted job and ignores the body", async () => {
    const id = await jobIn("submitted");
    const res = await callback(id, bytePlusWebhookToken(ctx.deps.config, id));
    expect(res.status).toBe(200);
    expect(ctx.queue.tasks).toMatchObject([{ kind: "finalize", jobId: id }]);
    expect(ctx.byteplus.calls).toEqual([]);
  });

  it("answers 503 while the job is still submitting", async () => {
    const id = await jobIn("submitting");
    const res = await callback(id, bytePlusWebhookToken(ctx.deps.config, id));
    expect(res.status).toBe(503);
    expect(ctx.queue.tasks).toEqual([]);
  });

  it("answers 200 for a completed job", async () => {
    const id = await jobIn("completed");
    const res = await callback(id, bytePlusWebhookToken(ctx.deps.config, id));
    expect(res.status).toBe(200);
    expect(ctx.queue.tasks).toEqual([]);
  });
});
