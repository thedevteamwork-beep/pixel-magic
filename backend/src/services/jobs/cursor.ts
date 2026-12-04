import { z } from "zod";
import { AppError } from "../../lib/errors.js";

/** Where a page ends: the sort timestamp and id of its last row. */
export type PageCursor = { at: string; id: string };

/** A repository row with its sort timestamp at full (microsecond) precision. */
export type WithCursorAt<T> = T & { cursor_at: string };

/** SQL for the `cursor_at` column: the timestamp as ISO text with microseconds. */
export function cursorAtSql(column: string): string {
  return `to_char(${column} at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.US"Z"') as cursor_at`;
}

/** The row without its helper `cursor_at` column. */
export function withoutCursorAt<T>(row: WithCursorAt<T>): T {
  const rest: Partial<WithCursorAt<T>> = { ...row };
  delete rest.cursor_at;
  return rest as T;
}

const payload = z.object({
  t: z.string().datetime(),
  id: z.string().uuid(),
});

/** The opaque page cursor: base64url of `{"t": <timestamp ISO, up to microseconds>, "id": <row id>}`. */
export function encodeCursor(c: { at: Date | string; id: string }): string {
  const at = typeof c.at === "string" ? c.at : c.at.toISOString();
  const json = JSON.stringify({ t: at, id: c.id });
  return Buffer.from(json).toString("base64url");
}

/** Throws 422 for anything that is not a cursor we issued. */
export function decodeCursor(cursor: string): PageCursor {
  try {
    const json = Buffer.from(cursor, "base64url").toString("utf8");
    const { t, id } = payload.parse(JSON.parse(json));
    return { at: t, id };
  } catch {
    throw new AppError(422, "VALIDATION_FAILED", "Invalid cursor");
  }
}
