import request from "supertest";
import { beforeEach, describe, expect, it } from "vitest";
import { createApp } from "../../src/api/server.js";
import { makeDeps } from "../helpers/app.js";
import { authHeader } from "../helpers/auth.js";
import { seedTestCatalog } from "../helpers/catalog.js";
import { resetDb, testDb } from "../helpers/db.js";
import { insertProfile } from "../helpers/factories.js";

describe("marketing projects API", () => {
  let h: ReturnType<typeof makeDeps>;
  let userId: string;
  beforeEach(async () => {
    await resetDb();
    await seedTestCatalog(testDb);
    h = makeDeps();
    userId = await insertProfile(testDb);
  });

  const app = () => createApp(h.deps);

  async function uploadImage(uid: string): Promise<string> {
    const up = await request(app())
      .post("/v1/uploads")
      .set(await authHeader(uid))
      .send({ filename: "p.png", mimeType: "image/png", sizeBytes: 100 });
    h.storage.put("inputs", up.body.path, {
      sizeBytes: 100,
      mimeType: "image/png",
    });
    return up.body.uploadId;
  }

  async function createProduct(uploadId: string) {
    return request(app())
      .post("/v1/projects")
      .set(await authHeader(userId))
      .send({
        type: "marketing-product",
        title: "Mug",
        data: { description: "A mug", uploadId },
      });
  }

  it("rejects another user's upload with 422", async () => {
    const otherUser = await insertProfile(testDb);
    const res = await createProduct(await uploadImage(otherUser));
    expect(res.status).toBe(422);
    expect(res.body.code).toBe("UPLOAD_NOT_READY");
  });

  it("saves a product with the user's upload, returned signed", async () => {
    const uploadId = await uploadImage(userId);
    const res = await createProduct(uploadId);
    expect(res.status).toBe(201);
    expect(res.body.upload.uploadId).toBe(uploadId);
    expect(res.body.upload.url).toContain(`inputs/${userId}/${uploadId}`);
  });
});
