import request from "supertest";
import { beforeEach, describe, expect, it } from "vitest";
import { createApp } from "../../src/api/server.js";
import { WebFetchError } from "../../src/clients/web.js";
import { makeDeps } from "../helpers/app.js";
import { authHeader } from "../helpers/auth.js";
import { seedTestCatalog } from "../helpers/catalog.js";
import { resetDb, testDb } from "../helpers/db.js";
import { insertProfile } from "../helpers/factories.js";

const pageUrl = "https://www.shop.test/mug";
const imgA = "https://www.shop.test/a.jpg";
const imgB = "https://www.shop.test/b.jpg";

function page(extra = "", name = "Blue Mug") {
  const ld = JSON.stringify({
    "@type": "Product",
    name,
    description: "A mug",
    image: [imgA, imgB],
  });
  return Buffer.from(
    `<html><head><script type="application/ld+json">${ld}</script>${extra}</head></html>`,
  );
}

describe("POST /v1/marketing/products/import", () => {
  let h: ReturnType<typeof makeDeps>;
  let userId: string;
  beforeEach(async () => {
    await resetDb();
    await seedTestCatalog(testDb);
    h = makeDeps();
    userId = await insertProfile(testDb);
  });

  const app = () => createApp(h.deps);
  const html = (body: Buffer, url = pageUrl) => ({
    url,
    contentType: "text/html; charset=utf-8",
    body,
  });
  const jpeg = (body = "jpgbytes") => ({
    url: imgA,
    contentType: "image/jpeg",
    body: Buffer.from(body),
  });

  async function post(body: unknown, uid = userId) {
    return request(app())
      .post("/v1/marketing/products/import")
      .set(await authHeader(uid))
      .send(body as object);
  }

  it("401 without a token", async () => {
    const res = await request(app())
      .post("/v1/marketing/products/import")
      .send({ url: pageUrl });
    expect(res.status).toBe(401);
  });

  it("imports a product and stores its photo", async () => {
    h.web.routes.set(pageUrl, html(page()));
    h.web.routes.set(imgA, jpeg());
    const res = await post({ url: pageUrl });
    expect(res.status).toBe(201);
    expect(res.body.type).toBe("marketing-product");
    expect(res.body.title).toBe("Blue Mug");
    expect(res.body.data.description).toBe("A mug");
    expect(res.body.data.sourceUrl).toBe(pageUrl);
    expect(res.body.upload.url).toBeTruthy();
    const key = `inputs/${userId}/${res.body.data.uploadId}`;
    expect(h.storage.objects.get(key)).toEqual({
      sizeBytes: 8,
      mimeType: "image/jpeg",
    });
    const row = await testDb("app.uploads")
      .where({ id: res.body.data.uploadId })
      .first();
    expect(row.status).toBe("ready");
    expect(Number(row.size_bytes)).toBe(8);
  });

  it("uses the second photo when the first is not an image", async () => {
    h.web.routes.set(pageUrl, html(page()));
    h.web.routes.set(imgA, {
      url: imgA,
      contentType: "text/html",
      body: Buffer.from("<html>"),
    });
    h.web.routes.set(imgB, {
      url: imgB,
      contentType: "image/jpeg; foo=bar",
      body: Buffer.from("two"),
    });
    const res = await post({ url: pageUrl });
    expect(res.status).toBe(201);
    expect(
      h.storage.contents.get(`inputs/${userId}/${res.body.data.uploadId}`),
    ).toEqual(Buffer.from("two"));
  });

  it("422 no_photo when the page has no usable photo", async () => {
    h.web.routes.set(
      pageUrl,
      html(Buffer.from("<html><title>X</title></html>")),
    );
    const res = await post({ url: pageUrl });
    expect(res.status).toBe(422);
    expect(res.body.code).toBe("PRODUCT_IMPORT_FAILED");
    expect(res.body.meta.reason).toBe("no_photo");
  });

  it("422 not_a_page for a JSON response", async () => {
    h.web.routes.set(pageUrl, {
      url: pageUrl,
      contentType: "application/json",
      body: Buffer.from("{}"),
    });
    const res = await post({ url: pageUrl });
    expect(res.status).toBe(422);
    expect(res.body.meta.reason).toBe("not_a_page");
  });

  it("422 blocked_address", async () => {
    h.web.routes.set(pageUrl, new WebFetchError("blocked_address"));
    const res = await post({ url: pageUrl });
    expect(res.status).toBe(422);
    expect(res.body.meta.reason).toBe("blocked_address");
  });

  it("422 unreachable for other fetch failures", async () => {
    const res = await post({ url: pageUrl });
    expect(res.status).toBe(422);
    expect(res.body.meta.reason).toBe("unreachable");
  });

  it("422 VALIDATION_FAILED for a bad url, without using the allowance", async () => {
    h.deps.config.MARKETING_IMPORTS_PER_HOUR = 1;
    const bad = await post({ url: "notaurl" });
    expect(bad.status).toBe(422);
    expect(bad.body.code).toBe("VALIDATION_FAILED");
    h.web.routes.set(pageUrl, html(page()));
    h.web.routes.set(imgA, jpeg());
    expect((await post({ url: pageUrl })).status).toBe(201);
  });

  it("strips userinfo and fragment from the saved link", async () => {
    const final = "https://shop.test/mug";
    h.web.routes.set(
      "https://u:p@shop.test/mug#top",
      html(page(), "https://u:p@shop.test/mug#top"),
    );
    h.web.routes.set(imgA, jpeg());
    const res = await post({ url: "https://u:p@shop.test/mug#top" });
    expect(res.status).toBe(201);
    expect(res.body.data.sourceUrl).toBe(final);
  });

  it("titles by hostname without www when the page has no name", async () => {
    h.web.routes.set(
      pageUrl,
      html(
        Buffer.from(
          `<html><head><meta property="og:image" content="${imgA}"></head></html>`,
        ),
      ),
    );
    h.web.routes.set(imgA, jpeg());
    const res = await post({ url: pageUrl });
    expect(res.status).toBe(201);
    expect(res.body.title).toBe("shop.test");
  });

  it("429 on the second import over the hourly limit", async () => {
    h.deps.config.MARKETING_IMPORTS_PER_HOUR = 1;
    h.web.routes.set(pageUrl, html(page()));
    h.web.routes.set(imgA, jpeg());
    expect((await post({ url: pageUrl })).status).toBe(201);
    expect((await post({ url: pageUrl })).status).toBe(429);
  });
});
