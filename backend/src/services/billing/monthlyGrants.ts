import { insertMonthlyGrant } from "../../db/repositories/credits.repo.js";
import { lockProfile } from "../../db/repositories/profiles.repo.js";
import { listActiveYearlyRows } from "../../db/repositories/subscriptions.repo.js";
import type { Deps } from "../../deps.js";
import { addMonths } from "../../lib/time.js";
import { monthIndex, planGrantExpiry } from "./rules.js";

const BATCH = 500;

/**
 * A yearly plan is paid once, but its credits arrive every month. The first
 * month is granted when the subscription opens; this grants each later month
 * once it starts. Unused credits expire with their month. Safe to run twice.
 */
export async function grantMonthlyCredits(deps: Deps): Promise<number> {
  const now = deps.clock.now();
  const rows = await listActiveYearlyRows(deps.db, now, BATCH);
  let granted = 0;
  for (const sub of rows) {
    const month = monthIndex(sub.current_period_start, now);
    if (month === 0) continue;
    const startsAt = addMonths(sub.current_period_start, month);
    try {
      const row = await deps.db.transaction(async (trx) => {
        await lockProfile(trx, sub.user_id);
        return insertMonthlyGrant(trx, {
          user_id: sub.user_id,
          kind: "plan",
          subscription_id: sub.id,
          total: sub.plan.credits,
          starts_at: startsAt,
          expires_at: planGrantExpiry(
            sub.plan,
            sub.current_period_start,
            sub.current_period_end,
            deps.config.RENEWAL_GRACE_MINUTES,
            startsAt,
          ),
          invoice_id: sub.invoice_id ?? undefined,
          note: `${sub.plan.name} plan grant, month ${month + 1}`,
          created_at: now,
        });
      });
      if (row) granted += 1;
    } catch (err) {
      deps.logger.error("Monthly credit grant failed", {
        subscriptionId: sub.id,
        month,
        err,
      });
    }
  }
  return granted;
}
