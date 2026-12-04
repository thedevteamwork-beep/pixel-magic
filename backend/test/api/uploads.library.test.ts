import { randomUUID } from "node:crypto";
import request from "supertest";
import { beforeEach, describe, expect, it } from "vitest";
import { createApp } from "../../src/api/server.js";
import { T } from "../../src/db/tables.js";
import { makeDeps } from "../helpers/app.js";
import { authHeader } from "../helpers/auth.js";
import { seedTestCatalog } from "../helpers/catalog.js";
import { resetDb, testDb } from "../helpers/db.js";
import { insertProfile } from "../helpers/factories.js";

const BASE = new Date("2026-03-10T12:00:00Z").getTime();

describe("GET /v1/uploads", () => {
  let h: ReturnType<typeof makeDeps>;
  let userId: string;
  beforeEach(async () => {
    await resetDb();
    await seedTestCatalog(testDb);
    h = makeDeps();
    userId = await insertProfile(testDb);
  });

  /** Inserts an upload `minutes` after BASE. */
  async function addUpload(
    minutes: number,
    o: {
      owner?: string;
      mimeType?: string;
      status?: "pending" | "ready";
    } = {},
  ): Promise<string> {
    const id = randomUUID();
    const owner = o.owner ?? userId;
    await testDb(T.uploads).insert({
      id,
      user_id: owner,
      bucket: "inputs",
      path: `${owner}/${id}`,
      mime_type: o.mimeType ?? "image/png",
      size_bytes: 1000,
      status: o.status ?? "ready",
      created_at: new Date(BASE + minutes * 60_000),
      updated_at: new Date(BASE + minutes * 60_000),
    });
    return id;
  }

  async function list(query = "", uid = userId) {
    return request(createApp(h.deps))
      .get(`/v1/uploads${query}`)
      .set(await authHeader(uid));
  }

  const ids = (res: request.Response) =>
    res.body.items.map((i: { uploadId: string }) => i.uploadId);

  it("lists your image uploads, newest first, with a signed url", async () => {
    const a = await addUpload(1);
    const b = await addUpload(2);
    const res = await list();
    expect(res.status).toBe(200);
    expect(ids(res)).toEqual([b, a]);
    expect(res.body.nextCursor).toBeNull();
    expect(res.body.items[0]).toMatchObject({
      uploadId: b,
      mimeType: "image/png",
      url: `https://storage.test/inputs/${userId}/${b}?mode=read&expires=${h.deps.config.PROJECT_UPLOAD_URL_TTL_SECONDS}`,
      createdAt: new Date(BASE + 2 * 60_000).toISOString(),
    });
    expect(typeof res.body.items[0].expiresAt).toBe("string");
  });

  it("leaves out other users' uploads and videos", async () => {
    const mine = await addUpload(1);
    const other = await insertProfile(testDb);
    await addUpload(2, { owner: other });
    await addUpload(3, { mimeType: "video/mp4" });
    expect(ids(await list())).toEqual([mine]);
  });

  it("lists a pending upload whose file exists and marks it ready", async () => {
    const id = await addUpload(1, { status: "pending" });
    h.storage.put("inputs", `${userId}/${id}`, {
      sizeBytes: 1000,
      mimeType: "image/png",
    });
    const res = await list();
    expect(ids(res)).toEqual([id]);
    const row = await testDb(T.uploads).where({ id }).first();
    expect(row.status).toBe("ready");
  });

  it("skips a pending upload without a file", async () => {
    const id = await addUpload(1, { status: "pending" });
    const res = await list();
    expect(ids(res)).toEqual([]);
    const row = await testDb(T.uploads).where({ id }).first();
    expect(row.status).toBe("pending");
  });

  it("order=asc reverses the list", async () => {
    const a = await addUpload(1);
    const b = await addUpload(2);
    expect(ids(await list("?order=asc"))).toEqual([a, b]);
  });

  it("since leaves out older rows", async () => {
    await addUpload(1);
    const b = await addUpload(5);
    const since = new Date(BASE + 3 * 60_000).toISOString();
    expect(ids(await list(`?since=${since}`))).toEqual([b]);
  });

  it("pages with a cursor", async () => {
    const a = await addUpload(1);
    const b = await addUpload(2);
    const first = await list("?limit=1");
    expect(ids(first)).toEqual([b]);
    expect(first.body.nextCursor).toEqual(expect.any(String));
    const second = await list(`?limit=1&cursor=${first.body.nextCursor}`);
    expect(ids(second)).toEqual([a]);
    expect(second.body.nextCursor).toBeNull();
  });

  it("rejects a bad limit with 422", async () => {
    expect((await list("?limit=51")).status).toBe(422);
  });

  it("needs a login", async () => {
    const res = await request(createApp(h.deps)).get("/v1/uploads");
    expect(res.status).toBe(401);
  });
});

describe("GET /v1/uploads paging with microsecond timestamps", () => {
  it.each(["asc", "desc"] as const)(
    "pages each row once, order=%s",
    async (order) => {
      await resetDb();
      await seedTestCatalog(testDb);
      const h = makeDeps();
      const userId = await insertProfile(testDb);
      const made: string[] = [];
      for (const us of ["123456", "123457", "123458"]) {
        const id = randomUUID();
        made.push(id);
        await testDb(T.uploads).insert({
          id,
          user_id: userId,
          bucket: "inputs",
          path: `${userId}/${id}`,
          mime_type: "image/png",
          size_bytes: 1,
          status: "ready",
          created_at: `2026-03-10 12:00:00.${us}+00`,
          updated_at: `2026-03-10 12:00:00.${us}+00`,
        });
      }
      const seen: string[] = [];
      let query = `?limit=1&order=${order}`;
      for (let i = 0; i < 5; i++) {
        const res = await request(createApp(h.deps))
          .get(`/v1/uploads${query}`)
          .set(await authHeader(userId));
        seen.push(
          ...res.body.items.map((x: { uploadId: string }) => x.uploadId),
        );
        if (!res.body.nextCursor) break;
        query = `?limit=1&order=${order}&cursor=${res.body.nextCursor}`;
      }
      expect(seen).toEqual(order === "asc" ? made : [...made].reverse());
    },
  );
});
