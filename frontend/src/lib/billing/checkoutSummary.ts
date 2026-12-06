import type { CheckoutEventsData, CheckoutEventsTimePeriod } from "@paddle/paddle-js";
import { formatMoney } from "@/lib/billing/money";

/** What Paddle will charge, ready to show next to its form. */
export type CheckoutSummary = {
  product: string;
  /** "Monthly", "Yearly", "Every 3 months"; `null` for a one-time purchase. */
  cycle: string | null;
  subtotal: string;
  tax: string;
  /** "−$2.00", or `null` with no discount. */
  discount: string | null;
  /** The coupon code, e.g. "tush_personal_promo"; `null` with no discount. */
  discountCode: string | null;
  /** "50% OFF", "20% OFF"; `null` when the discount is a flat amount or absent. */
  discountLabel: string | null;
  dueToday: string;
  /** "Then $9.00/month", or `null` for a one-time purchase. */
  renews: string | null;
  /** The raw due-today amount for the per-cycle label, e.g. "$49.00/year". */
  dueCycle: string | null;
};

function cycleLabel(cycle: CheckoutEventsTimePeriod): string {
  if (cycle.frequency === 1) {
    if (cycle.interval === "month") return "Monthly";
    if (cycle.interval === "year") return "Yearly";
    if (cycle.interval === "week") return "Weekly";
    return "Daily";
  }
  return `Every ${cycle.frequency} ${cycle.interval}s`;
}

function per(cycle: CheckoutEventsTimePeriod): string {
  return cycle.frequency === 1 ? cycle.interval : `${cycle.frequency} ${cycle.interval}s`;
}

/** Paddle's checkout event data (amounts in major units) as display strings; `null` until it has an item. */
export function summarizeCheckout(data: CheckoutEventsData | undefined): CheckoutSummary | null {
  const item = data?.items?.[0];
  if (!data || !item) return null;
  const money = (n: number) => formatMoney(String(n), data.currency_code);
  const cycle = item.billing_cycle ?? null;
  const recurring = data.recurring_totals?.total;
  const hasDiscount = data.totals.discount > 0;
  const discountPct =
    hasDiscount && data.totals.subtotal > 0 ? Math.round((data.totals.discount / data.totals.subtotal) * 100) : null;
  return {
    product: item.product.name,
    cycle: cycle ? cycleLabel(cycle) : null,
    subtotal: money(data.totals.subtotal),
    tax: money(data.totals.tax),
    discount: hasDiscount ? `−${money(data.totals.discount)}` : null,
    discountCode: data.discount?.code ?? null,
    discountLabel: discountPct ? `${discountPct}% OFF` : null,
    dueToday: money(data.totals.total),
    renews: cycle && recurring !== undefined ? `Then ${money(recurring)}/${per(cycle)}` : null,
    dueCycle: cycle ? `${money(data.totals.total)}/${per(cycle)}` : null,
  };
}
