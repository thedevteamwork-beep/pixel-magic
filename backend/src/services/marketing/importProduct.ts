import { randomUUID } from "node:crypto";
import type { Deps } from "../../deps.js";
import { WebFetchError, type WebResponse } from "../../clients/web.js";
import {
  insertUpload,
  markUploadReady,
} from "../../db/repositories/uploads.repo.js";
import type { ProjectRow } from "../../db/rows.js";
import { AppError } from "../../lib/errors.js";
import { createProject } from "../projects.js";
import { useMarketingAllowance } from "./limits.js";
import { readProductPage } from "./productPage.js";

const MAX_PAGE_BYTES = 3 * 1024 * 1024;
const MAX_IMAGES_TRIED = 3;
const MAX_TITLE = 120;

type FailReason = "blocked_address" | "unreachable" | "not_a_page" | "no_photo";

function importFailed(reason: FailReason): AppError {
  return new AppError(
    422,
    "PRODUCT_IMPORT_FAILED",
    "Couldn't load this product. Upload a photo instead.",
    { reason },
  );
}

function mimeOf(contentType: string): string {
  return contentType.split(";")[0].trim().toLowerCase();
}

/** Loads a product page, saves its main photo as the user's upload and creates a `marketing-product` project. */
export async function importProduct(
  deps: Deps,
  userId: string,
  url: string,
): Promise<ProjectRow> {
  const { config, logger, web, storage } = deps;
  // 1. The allowance (the caller has already checked that the link is a URL).
  await useMarketingAllowance(deps, userId, "import");

  // 2. The page.
  let page: WebResponse;
  try {
    page = await web.get(url, {
      maxBytes: MAX_PAGE_BYTES,
      accept: "text/html,application/xhtml+xml",
    });
  } catch (err) {
    const reason: FailReason =
      err instanceof WebFetchError && err.reason === "blocked_address"
        ? "blocked_address"
        : "unreachable";
    logger.warn("marketing import page failed", {
      host: new URL(url).hostname,
      reason,
      error: err instanceof Error ? err.message : String(err),
    });
    throw importFailed(reason);
  }
  if (!mimeOf(page.contentType).includes("html")) {
    throw importFailed("not_a_page");
  }

  // 3. The product's name, description and photos.
  const product = readProductPage(page.body.toString("utf8"), page.url);

  // 4. The first photo that downloads as an allowed image type.
  let photo: { body: Buffer; mimeType: string } | undefined;
  for (const imageUrl of product.imageUrls.slice(0, MAX_IMAGES_TRIED)) {
    try {
      const image = await web.get(imageUrl, {
        maxBytes: config.UPLOAD_MAX_BYTES,
        accept: "image/*",
      });
      const mimeType = mimeOf(image.contentType);
      if (config.UPLOAD_MIME_TYPES.includes(mimeType)) {
        photo = { body: image.body, mimeType };
        break;
      }
    } catch (err) {
      logger.warn("marketing import photo failed", {
        host: new URL(imageUrl).hostname,
        error: err instanceof Error ? err.message : String(err),
      });
    }
  }
  if (!photo) throw importFailed("no_photo");

  // 5. Store the photo and its upload row, then the project.
  const uploadId = randomUUID();
  const path = `${userId}/${uploadId}`;
  const bucket = config.STORAGE_BUCKET_INPUTS;
  await storage.putObject(bucket, path, photo.body, photo.mimeType);
  const now = deps.clock.now();
  await insertUpload(deps.db, {
    id: uploadId,
    user_id: userId,
    bucket,
    path,
    mime_type: photo.mimeType,
    size_bytes: photo.body.length,
    now,
  });
  await markUploadReady(deps.db, uploadId, {
    mime_type: photo.mimeType,
    size_bytes: photo.body.length,
    now,
  });

  // The saved link never keeps a password or a fragment.
  const source = new URL(page.url);
  source.username = source.password = source.hash = "";
  const title = (product.name ?? source.hostname.replace(/^www\./, "")).slice(
    0,
    MAX_TITLE,
  );
  return createProject(deps, userId, {
    type: "marketing-product",
    title,
    data: {
      description: product.description ?? "",
      uploadId,
      sourceUrl: source.href,
    },
  });
}
