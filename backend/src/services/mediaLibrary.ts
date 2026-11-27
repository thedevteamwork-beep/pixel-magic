import type { Deps } from "../deps.js";
import {
  listUserUploads,
  markUploadReady,
} from "../db/repositories/uploads.repo.js";
import type { UploadRow } from "../db/rows.js";
import { decodeCursor, encodeCursor, withoutCursorAt } from "./jobs/cursor.js";
import { signObjects } from "./signing.js";

export type UploadView = {
  uploadId: string;
  mimeType: string;
  url: string;
  expiresAt: string;
  createdAt: string;
};

/** One page of the user's image uploads; a pending one is listed once its file exists. */
export async function listLibraryUploads(
  deps: Deps,
  userId: string,
  q: {
    limit: number;
    cursor?: string;
    order: "asc" | "desc";
    since?: Date;
  },
): Promise<{ items: UploadView[]; nextCursor: string | null }> {
  // One extra row tells us whether another page exists.
  const rows = await listUserUploads(deps.db, userId, {
    limit: q.limit + 1,
    before: q.cursor ? decodeCursor(q.cursor) : undefined,
    order: q.order,
    since: q.since,
    mimeTypes: deps.config.UPLOAD_MIME_TYPES,
  });
  const fetched = rows.slice(0, q.limit);
  const last = fetched[fetched.length - 1];
  const page = fetched.map(withoutCursorAt);

  const listed: UploadRow[] = [];
  for (const row of page) {
    if (row.status === "ready") {
      listed.push(row);
      continue;
    }
    const info = await deps.storage.getObjectInfo(row.bucket, row.path);
    if (!info) continue;
    await markUploadReady(deps.db, row.id, {
      mime_type: info.mimeType,
      size_bytes: info.sizeBytes,
      now: deps.clock.now(),
    });
    listed.push({ ...row, status: "ready", mime_type: info.mimeType });
  }

  const signed = await signObjects(
    deps,
    listed,
    deps.config.PROJECT_UPLOAD_URL_TTL_SECONDS,
  );
  return {
    items: listed.map((row) => ({
      uploadId: row.id,
      mimeType: row.mime_type,
      url: signed.urlFor(row),
      expiresAt: signed.expiresAt.toISOString(),
      createdAt: row.created_at.toISOString(),
    })),
    nextCursor:
      rows.length > q.limit
        ? encodeCursor({ at: last.cursor_at, id: last.id })
        : null,
  };
}
