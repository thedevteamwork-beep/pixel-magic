import type { CheckoutEventsData } from "@paddle/paddle-js";
import { describe, expect, it } from "vitest";
import { summarizeCheckout } from "@/lib/billing/checkoutSummary";

function data(p: {
  interval?: "month" | "year";
  frequency?: number;
  subtotal?: number;
  tax?: number;
  discount?: number;
  total?: number;
  recurring?: number;
  items?: boolean;
}): CheckoutEventsData {
  const totals = {
    subtotal: p.subtotal ?? 9,
    tax: p.tax ?? 0,
    discount: p.discount ?? 0,
    total: p.total ?? 9,
  };
  return {
    currency_code: "USD",
    transaction_id: "txn_01abc",
    items:
      p.items === false
        ? []
        : [
            {
              price_id: "pri_1",
              price_name: "Starter month",
              product: { id: "pro_1", name: "Starter" },
              quantity: 1,
              totals,
              billing_cycle: p.interval ? { interval: p.interval, frequency: p.frequency ?? 1 } : undefined,
            },
          ],
    totals,
    recurring_totals:
      p.recurring === undefined ? undefined : { subtotal: p.recurring, tax: 0, discount: 0, total: p.recurring },
  } as unknown as CheckoutEventsData;
}

describe("summarizeCheckout", () => {
  it("is null before Paddle sends the checkout", () => {
    expect(summarizeCheckout(undefined)).toBeNull();
    expect(summarizeCheckout(data({ items: false }))).toBeNull();
  });

  it("describes a monthly plan with tax", () => {
    expect(
      summarizeCheckout(data({ interval: "month", subtotal: 9, tax: 1.62, total: 10.62, recurring: 10.62 })),
    ).toEqual({
      product: "Starter",
      cycle: "Monthly",
      subtotal: "$9.00",
      tax: "$1.62",
      discount: null,
      discountCode: null,
      discountLabel: null,
      dueToday: "$10.62",
      renews: "Then $10.62/month",
      dueCycle: "$10.62/month",
    });
  });

  it("describes a yearly plan", () => {
    const summary = summarizeCheckout(data({ interval: "year", subtotal: 96, total: 96, recurring: 96 }));
    expect(summary?.cycle).toBe("Yearly");
    expect(summary?.renews).toBe("Then $96.00/year");
  });

  it("names an unusual cycle plainly", () => {
    expect(summarizeCheckout(data({ interval: "month", frequency: 3, recurring: 27 }))?.cycle).toBe("Every 3 months");
  });

  it("shows a discount only when there is one", () => {
    expect(summarizeCheckout(data({ interval: "month", discount: 2, total: 7 }))?.discount).toBe("−$2.00");
  });

  it("has no renewal for a one-time purchase", () => {
    const summary = summarizeCheckout(data({ subtotal: 20, total: 20 }));
    expect(summary?.cycle).toBeNull();
    expect(summary?.renews).toBeNull();
  });
});
