import { Sparkles } from "lucide-react";
import type { Plan } from "@/lib/api/billingTypes";
import type { CheckoutSummary } from "@/lib/billing/checkoutSummary";
import { formatPlanDescription } from "@/lib/billing/pricing";
import { Skeleton } from "@/ui/Skeleton";
import styles from "./main.module.css";

type OrderSummaryProps = {
  plan: Plan | null;
  summary: CheckoutSummary | null;
};

export function OrderSummary({ plan, summary }: OrderSummaryProps) {
  const title = plan?.display ?? summary?.product;

  return (
    <aside className={styles.summary} aria-label="Order summary">
      <div className={styles.summaryHeader}>
        {title ? (
          <div className={styles.planRow}>
            <h2 className={styles.planName}>{title}</h2>
            {plan && (
              <span className={styles.creditsBadge}>
                <Sparkles aria-hidden="true" size={12} />
                {plan.credits.toLocaleString("en-US")} credits
              </span>
            )}
          </div>
        ) : (
          <Skeleton className="h-8 w-48" />
        )}
        {plan?.description && <p className={styles.planDescription}>{formatPlanDescription(plan.description)}</p>}
      </div>

      <dl className={styles.totals}>
        {summary ? (
          <>
            <div>
              <dt>Subtotal</dt>
              <dd>{summary.subtotal}</dd>
            </div>
            {summary.discount && (
              <div className={styles.discountRow}>
                <dt>
                  Discount
                  {summary.discountLabel && <span className={styles.discountBadge}>{summary.discountLabel}</span>}
                </dt>
                <dd className={styles.discountValue}>{summary.discount}</dd>
              </div>
            )}
            {summary.discountCode && <p className={styles.discountCode}>{summary.discountCode}</p>}
            <div>
              <dt>Tax</dt>
              <dd>{summary.tax}</dd>
            </div>
            <div className={styles.due}>
              <dt>Due today</dt>
              <dd>{summary.dueToday}</dd>
            </div>
            {summary.dueCycle && <p className={styles.dueCycle}>{summary.dueCycle}</p>}
          </>
        ) : (
          <div role="status" aria-label="Loading prices" className={styles.totalsLoading}>
            <Skeleton className="h-4 w-full" />
            <Skeleton className="h-4 w-full" />
            <Skeleton className="h-7 w-full" />
          </div>
        )}
      </dl>

      {summary?.discount && summary.discountLabel && (
        <div className={styles.savingsBanner}>
          <span className={styles.savingsIcon}>🎁</span>
          You save {summary.discount.replace("−", "")} with {summary.discountCode ?? "your discount"}
        </div>
      )}

      {summary?.renews && <p className={styles.renews}>{summary.renews}. Cancel any time from Pricing.</p>}
    </aside>
  );
}
