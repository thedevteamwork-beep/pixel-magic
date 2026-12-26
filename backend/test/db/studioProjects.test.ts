import { randomUUID } from "node:crypto";
import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { up as backfillStudioProjects } from "../../src/db/migrations/20261226000100_studio_projects.js";
import { T } from "../../src/db/tables.js";
import { resetDb, testDb } from "../helpers/db.js";

afterAll(() => testDb.destroy());

const userId = randomUUID();
const uploadA = randomUUID();
const uploadB = randomUUID();

type JobSeed = {
  modelKey: string;
  input?: Record<string, unknown>;
  uploadIds?: string[];
  outputs?: { mimeType: string }[] | null;
  projectId?: string;
  scrubbedAt?: Date;
};

async function addJob(p: JobSeed): Promise<string> {
  const [row] = await testDb(T.jobs)
    .insert({
      user_id: userId,
      model_key: p.modelKey,
      input: p.input ?? {},
      upload_ids: p.uploadIds ?? [],
      // jsonb holding an array: knex would send a JS array as a Postgres array, so it goes as JSON text.
      outputs: JSON.stringify(
        p.outputs === undefined ? [{ mimeType: "image/png" }] : p.outputs,
      ),
      credit_cost: 1,
      status: "completed",
      idempotency_key: randomUUID(),
      request_hash: randomUUID(),
      project_id: p.projectId ?? null,
      scrubbed_at: p.scrubbedAt ?? null,
    })
    .returning("id");
  return row.id as string;
}

async function projectOf(jobId: string) {
  const job = await testDb(T.jobs).where({ id: jobId }).first();
  if (!job.project_id) return null;
  return testDb(T.projects).where({ id: job.project_id }).first();
}

describe("the studio projects backfill", () => {
  beforeEach(async () => {
    await resetDb();
    await testDb(T.profiles).insert({ id: userId });
  });

  it("gives an image job its own image project, with its prompt, options and uploads", async () => {
    const jobId = await addJob({
      modelKey: "seedream5_generate",
      input: {
        prompt: "a red bicycle",
        image_size: "square_hd",
        num_images: 2,
      },
      uploadIds: [uploadA, uploadB],
    });

    await backfillStudioProjects(testDb);

    const project = await projectOf(jobId);
    expect(project.type).toBe("image");
    expect(project.title).toBe("a red bicycle");
    expect(project.data).toEqual({
      prompt: "a red bicycle",
      model: "seedream5_generate",
      options: { image_size: "square_hd", num_images: 2 },
      imageUploadId: uploadA,
      referenceUploadIds: [uploadB],
    });
  });

  it("gives a video job a video project, keeping only what an old job can be trusted for", async () => {
    const jobId = await addJob({
      modelKey: "kling25_generate",
      input: { prompt: "a cat jumps", duration: "5" },
      uploadIds: [uploadA],
      outputs: [{ mimeType: "video/mp4" }],
    });

    await backfillStudioProjects(testDb);

    const project = await projectOf(jobId);
    expect(project.type).toBe("video");
    expect(project.data).toEqual({
      prompt: "a cat jumps",
      model: "kling25_generate",
      startImageUploadId: uploadA,
    });
  });

  it("names an idea that has no prompt after what it makes", async () => {
    const image = await addJob({ modelKey: "flux2Pro_generate", input: {} });
    const video = await addJob({
      modelKey: "veo31_generate",
      input: { prompt: "   " },
      outputs: [{ mimeType: "video/mp4" }],
    });

    await backfillStudioProjects(testDb);

    expect((await projectOf(image)).title).toBe("Image");
    expect((await projectOf(video)).title).toBe("Animated image");
  });

  it("places a job whose model is gone by what it made", async () => {
    const image = await addJob({ modelKey: "retired_generate" });
    const video = await addJob({
      modelKey: "retired_generate",
      outputs: [{ mimeType: "video/mp4" }],
    });

    await backfillStudioProjects(testDb);

    expect((await projectOf(image)).type).toBe("image");
    expect((await projectOf(video)).type).toBe("video");
  });

  it("leaves upscales, written prompts, wiped jobs and jobs already in a project alone", async () => {
    const [kept] = await testDb(T.projects)
      .insert({ user_id: userId, type: "ai-influencer", title: "Mia" })
      .returning("id");
    const upscale = await addJob({ modelKey: "topaz_upscale" });
    const text = await addJob({
      modelKey: "marketingPrompt_advertisement",
      outputs: [{ mimeType: "text/plain" }],
    });
    const wiped = await addJob({
      modelKey: "seedream5_generate",
      outputs: null,
      scrubbedAt: new Date(),
    });
    const inProject = await addJob({
      modelKey: "nanoBanana_generate",
      projectId: kept.id,
    });

    await backfillStudioProjects(testDb);

    expect(await projectOf(upscale)).toBeNull();
    expect(await projectOf(text)).toBeNull();
    expect(await projectOf(wiped)).toBeNull();
    expect((await projectOf(inProject)).id).toBe(kept.id);
  });

  it("gives each job its own project, dated as the job was, and runs again without making more", async () => {
    const made = new Date("2026-11-02T10:00:00.000Z");
    const first = await addJob({ modelKey: "flux2Pro_generate" });
    const second = await addJob({ modelKey: "flux2Pro_generate" });
    await testDb(T.jobs)
      .whereIn("id", [first, second])
      .update({ created_at: made });

    await backfillStudioProjects(testDb);
    const one = await projectOf(first);
    const two = await projectOf(second);
    expect(one.id).not.toBe(two.id);
    expect(new Date(one.created_at).toISOString()).toBe(made.toISOString());

    await backfillStudioProjects(testDb);
    const [{ count }] = await testDb(T.projects).count();
    expect(Number(count)).toBe(2);
  });
});
