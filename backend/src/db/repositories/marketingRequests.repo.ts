import type { Knex } from "knex";
import { T } from "../tables.js";

type Db = Knex | Knex.Transaction;

export type MarketingRequestKind = "prompt" | "import";

export async function countRecentRequests(
  db: Db,
  userId: string,
  kind: MarketingRequestKind,
  since: Date,
): Promise<number> {
  const row = await db(T.marketingRequests)
    .where({ user_id: userId, kind })
    .where("created_at", ">", since)
    .count<{ count: string }[]>({ count: "*" })
    .first();
  return Number(row?.count ?? 0);
}

export async function recordRequest(
  db: Db,
  userId: string,
  kind: MarketingRequestKind,
  now: Date,
): Promise<void> {
  await db(T.marketingRequests).insert({
    user_id: userId,
    kind,
    created_at: now,
  });
}
