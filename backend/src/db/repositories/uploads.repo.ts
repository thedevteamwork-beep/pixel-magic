import type { Knex } from "knex";
import {
  cursorAtSql,
  type PageCursor,
  type WithCursorAt,
} from "../../services/jobs/cursor.js";
import type { UploadRow } from "../rows.js";
import { T } from "../tables.js";

type Db = Knex | Knex.Transaction;

export async function insertUpload(
  db: Db,
  p: {
    id: string;
    user_id: string;
    bucket: string;
    path: string;
    mime_type: string;
    size_bytes: number;
    now: Date;
  },
): Promise<UploadRow> {
  const { now, ...fields } = p;
  const [row] = await db(T.uploads)
    .insert({ ...fields, status: "pending", created_at: now, updated_at: now })
    .returning("*");
  return row as UploadRow;
}

export async function getUserUploads(
  db: Db,
  userId: string,
  ids: string[],
): Promise<UploadRow[]> {
  return db(T.uploads).where({ user_id: userId }).whereIn("id", ids);
}

export async function markUploadReady(
  db: Db,
  id: string,
  p: { mime_type: string; size_bytes: number; now: Date },
): Promise<void> {
  await db(T.uploads).where({ id }).update({
    status: "ready",
    mime_type: p.mime_type,
    size_bytes: p.size_bytes,
    updated_at: p.now,
  });
}

/** One page of a user's image uploads ordered by `(created_at, id)`. */
export async function listUserUploads(
  db: Db,
  userId: string,
  p: {
    limit: number;
    before?: PageCursor;
    order: "asc" | "desc";
    since?: Date;
    mimeTypes: readonly string[];
  },
): Promise<WithCursorAt<UploadRow>[]> {
  const query = db(T.uploads)
    .select("*", db.raw(cursorAtSql("created_at")))
    .where("user_id", userId)
    .whereIn("mime_type", p.mimeTypes)
    .orderBy([
      { column: "created_at", order: p.order },
      { column: "id", order: p.order },
    ])
    .limit(p.limit);
  if (p.since) query.where("created_at", ">=", p.since);
  if (p.before) {
    const op = p.order === "asc" ? ">" : "<";
    query.whereRaw(`(created_at, id) ${op} (?::timestamptz, ?)`, [
      p.before.at,
      p.before.id,
    ]);
  }
  return query;
}
