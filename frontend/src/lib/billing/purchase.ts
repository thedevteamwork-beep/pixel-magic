import type { CheckoutResult, Plan, PlanChangePreview, PlanChangeResult } from "@/lib/api/billingTypes";

export type PurchaseStep = { kind: "checkout"; path: string } | { kind: "done"; message: string };

const TRANSACTION_ID = /^txn_[a-z0-9]{1,64}$/;
const PLAN_NAME = /^[a-z0-9_]{1,64}$/;

/** `plan` lets checkout show what is being bought; Paddle's own links come without it. */
export function checkoutPath(transactionId: string, plan?: string | null): string {
  return `/checkout?_ptxn=${transactionId}${plan ? `&plan=${plan}` : ""}`;
}

export function finishPath(transactionId: string, plan?: string | null): string {
  return `/checkout/finish?txn=${transactionId}${plan ? `&plan=${plan}` : ""}`;
}

/** A catalog plan name from a URL, or `null` for anything else. */
export function parsePlanName(value: string | null | undefined): string | null {
  if (!value) return null;
  return PLAN_NAME.test(value) ? value : null;
}

/**
 * A change that is paid now goes straight to checkout: Paddle's form shows the price, so it is the confirmation.
 * Scheduled changes and cancels have no payment page, so they keep the confirm step.
 */
export function goesToCheckout(preview: PlanChangePreview): boolean {
  return preview.action === "now" && preview.changeType !== "cancel";
}

/**
 * The plan that a choice made before sign-in (`?plan=`) opens checkout for: a paid plan they are not on yet. `null` for
 * their current plan, the free plan or an unknown name, so the choice can be dropped.
 */
export function intentPlan(name: string | null, plans: Plan[], currentPlan: string | null): Plan | null {
  if (!name) return null;
  return plans.find((p) => p.name === name && Number(p.amount) > 0 && p.name !== currentPlan) ?? null;
}

export function parseTransactionId(value: string | null | undefined): string | null {
  if (!value) return null;
  return TRANSACTION_ID.test(value) ? value : null;
}

export function nextStep(result: PlanChangeResult | CheckoutResult, plan?: string | null): PurchaseStep {
  switch (result.action) {
    case "checkout":
      return { kind: "checkout", path: checkoutPath(result.transactionId, plan) };
    case "scheduled": {
      const date = new Date(result.effectiveAt).toLocaleDateString("en-US", {
        dateStyle: "medium",
      });
      return { kind: "done", message: `Your plan changes on ${date}.` };
    }
    case "reverted":
      return { kind: "done", message: "Your scheduled change was undone." };
    case "canceled":
      return { kind: "done", message: "Your plan was canceled." };
  }
}

/** While a call is in flight, further calls resolve undefined without calling fn. */
export function runOnce<A extends unknown[], R>(fn: (...a: A) => Promise<R>): (...a: A) => Promise<R | undefined> {
  let running = false;
  return async (...args: A) => {
    if (running) return undefined;
    running = true;
    try {
      return await fn(...args);
    } finally {
      running = false;
    }
  };
}
