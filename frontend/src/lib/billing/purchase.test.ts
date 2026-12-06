import { describe, expect, it } from "vitest";
import type { Plan, PlanChangePreview } from "@/lib/api/billingTypes";
import {
  checkoutPath,
  finishPath,
  goesToCheckout,
  intentPlan,
  nextStep,
  parsePlanName,
  parseTransactionId,
  runOnce,
} from "@/lib/billing/purchase";

describe("nextStep", () => {
  it("sends a checkout result to the checkout page", () => {
    expect(nextStep({ action: "checkout", transactionId: "txn_01abc", checkoutUrl: null })).toEqual({
      kind: "checkout",
      path: "/checkout?_ptxn=txn_01abc",
    });
  });

  it("describes a scheduled change", () => {
    expect(nextStep({ action: "scheduled", effectiveAt: "2026-12-01T12:00:00.000Z" })).toEqual({
      kind: "done",
      message: "Your plan changes on Dec 1, 2026.",
    });
  });

  it("describes a reverted change", () => {
    expect(nextStep({ action: "reverted" })).toEqual({
      kind: "done",
      message: "Your scheduled change was undone.",
    });
  });

  it("describes a canceled plan", () => {
    expect(nextStep({ action: "canceled" })).toEqual({
      kind: "done",
      message: "Your plan was canceled.",
    });
  });
});

describe("paths", () => {
  it("builds checkout and finish paths", () => {
    expect(checkoutPath("txn_01abc")).toBe("/checkout?_ptxn=txn_01abc");
    expect(finishPath("txn_01abc")).toBe("/checkout/finish?txn=txn_01abc");
  });
});

describe("parseTransactionId", () => {
  it("keeps a valid id", () => {
    expect(parseTransactionId("txn_01h2abc")).toBe("txn_01h2abc");
  });

  it.each([null, undefined, "", "abc", "txn_", "txn_01/../x", "txn_" + "a".repeat(196)])("rejects %s", (value) => {
    expect(parseTransactionId(value)).toBeNull();
  });
});

describe("runOnce", () => {
  it("ignores calls while one is in flight", async () => {
    let release!: (v: string) => void;
    let calls = 0;
    const guarded = runOnce(() => {
      calls += 1;
      return new Promise<string>((resolve) => (release = resolve));
    });
    const first = guarded();
    expect(await guarded()).toBeUndefined();
    release("ok");
    expect(await first).toBe("ok");
    expect(calls).toBe(1);
  });

  it("runs again after success or failure", async () => {
    let calls = 0;
    const ok = runOnce(async () => ++calls);
    await ok();
    await ok();
    expect(calls).toBe(2);

    let failures = 0;
    const bad = runOnce(async () => {
      failures += 1;
      throw new Error("x");
    });
    await expect(bad()).rejects.toThrow("x");
    await expect(bad()).rejects.toThrow("x");
    expect(failures).toBe(2);
  });
});

describe("checkout with a plan", () => {
  it("carries the plan to checkout and to the finish page", () => {
    expect(checkoutPath("txn_01abc", "starter_monthly_v2")).toBe("/checkout?_ptxn=txn_01abc&plan=starter_monthly_v2");
    expect(finishPath("txn_01abc", "starter_monthly_v2")).toBe(
      "/checkout/finish?txn=txn_01abc&plan=starter_monthly_v2",
    );
  });

  it("leaves the plan out when there is none", () => {
    expect(checkoutPath("txn_01abc", null)).toBe("/checkout?_ptxn=txn_01abc");
    expect(finishPath("txn_01abc", undefined)).toBe("/checkout/finish?txn=txn_01abc");
  });

  it("passes the plan through nextStep", () => {
    expect(nextStep({ action: "checkout", transactionId: "txn_01abc", checkoutUrl: null }, "pro_yearly_v2")).toEqual({
      kind: "checkout",
      path: "/checkout?_ptxn=txn_01abc&plan=pro_yearly_v2",
    });
  });
});

describe("parsePlanName", () => {
  it("keeps a catalog name", () => {
    expect(parsePlanName("starter_monthly_v2")).toBe("starter_monthly_v2");
  });

  it.each([null, undefined, "", "Starter", "a b", "x/../y", "a".repeat(65)])("rejects %s", (value) => {
    expect(parsePlanName(value)).toBeNull();
  });
});

describe("goesToCheckout", () => {
  const preview = (p: Pick<PlanChangePreview, "changeType" | "action">): PlanChangePreview => ({
    ...p,
    effectiveAt: "2026-12-06T00:00:00.000Z",
    description: "",
  });

  it("goes to checkout for a new plan or an upgrade that starts now", () => {
    expect(goesToCheckout(preview({ changeType: "new", action: "now" }))).toBe(true);
    expect(goesToCheckout(preview({ changeType: "upgrade", action: "now" }))).toBe(true);
    expect(goesToCheckout(preview({ changeType: "downgrade", action: "now" }))).toBe(true);
  });

  it("keeps the confirm step for a scheduled change or a cancel", () => {
    expect(goesToCheckout(preview({ changeType: "downgrade", action: "period_end" }))).toBe(false);
    expect(goesToCheckout(preview({ changeType: "cancel", action: "period_end" }))).toBe(false);
    expect(goesToCheckout(preview({ changeType: "cancel", action: "now" }))).toBe(false);
  });
});

describe("intentPlan", () => {
  const plan = (name: string, amount: string): Plan => ({
    name,
    display: name,
    description: "",
    interval: "monthly",
    amount,
    compareAtAmount: null,
    currency: "USD",
    credits: 100,
    creditValidityDays: null,
    priority: 1,
  });
  const plans = [plan("free", "0.00"), plan("starter_monthly_v2", "9.00"), plan("pro_monthly_v2", "29.00")];

  it("opens a paid plan they are not on", () => {
    expect(intentPlan("pro_monthly_v2", plans, "starter_monthly_v2")?.name).toBe("pro_monthly_v2");
    expect(intentPlan("starter_monthly_v2", plans, null)?.name).toBe("starter_monthly_v2");
  });

  it("drops their current plan, the free plan, an unknown plan and no plan", () => {
    expect(intentPlan("starter_monthly_v2", plans, "starter_monthly_v2")).toBeNull();
    expect(intentPlan("free", plans, null)).toBeNull();
    expect(intentPlan("gone_plan", plans, null)).toBeNull();
    expect(intentPlan(null, plans, null)).toBeNull();
  });
});
