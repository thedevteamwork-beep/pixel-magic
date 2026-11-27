import type { Deps } from "../../deps.js";
import {
  countRecentRequests,
  recordRequest,
  type MarketingRequestKind,
} from "../../db/repositories/marketingRequests.repo.js";
import { AppError } from "../../lib/errors.js";

const HOUR_MS = 60 * 60_000;

/** Counts the user's requests in the last hour, then records this one. */
export async function useMarketingAllowance(
  deps: Deps,
  userId: string,
  kind: MarketingRequestKind,
): Promise<void> {
  const now = deps.clock.now();
  const limit =
    kind === "prompt"
      ? deps.config.MARKETING_PROMPTS_PER_HOUR
      : deps.config.MARKETING_IMPORTS_PER_HOUR;
  const since = new Date(now.getTime() - HOUR_MS);
  const used = await countRecentRequests(deps.db, userId, kind, since);
  if (used >= limit) {
    throw new AppError(
      429,
      "RATE_LIMITED",
      "Too many requests. Try again in a few minutes.",
    );
  }
  await recordRequest(deps.db, userId, kind, now);
}
