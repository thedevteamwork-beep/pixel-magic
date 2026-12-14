import { randomUUID } from "node:crypto";
import { beforeEach, describe, expect, it } from "vitest";
import { createJob } from "../../../src/services/jobs/jobs.js";
import { makeDeps } from "../../helpers/app.js";
import { seedTestCatalog } from "../../helpers/catalog.js";
import { resetDb, testDb } from "../../helpers/db.js";
import { createFundedUser } from "../../helpers/factories.js";

describe("createJob: Veo 3.1 reference images", () => {
  let h: ReturnType<typeof makeDeps>;
  let userId: string;
  beforeEach(async () => {
    await resetDb();
    await seedTestCatalog(testDb);
    h = makeDeps();
    userId = await createFundedUser(h.deps, 100);
  });

  const body = (input: Record<string, unknown>) => ({
    plugin: "veo31Fast",
    operation: "generate",
    input: { prompt: "a bag", reference_images: [randomUUID()], ...input },
  });

  it("answers 422 with what to change when the video is not 8 seconds", async () => {
    await expect(
      createJob(h.deps, userId, body({ duration: "4" }), "k-ref-4"),
    ).rejects.toMatchObject({
      status: 422,
      code: "VALIDATION_FAILED",
      message: expect.stringContaining("8 second"),
    });
  });

  it("answers 422 when a start frame comes with the references", async () => {
    await expect(
      createJob(
        h.deps,
        userId,
        body({ duration: "8", image: [randomUUID()] }),
        "k-ref-frame",
      ),
    ).rejects.toMatchObject({
      status: 422,
      code: "VALIDATION_FAILED",
      message: expect.stringContaining("start or end frame"),
    });
  });
});
