# Plan Checkout Flow Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Turn "Get {plan}" into a direct path to Paddle checkout, with a checkout page that shows what is being bought and a finish page that confirms the plan is active.

**Architecture:**
- **Pure logic** goes in `src/lib/billing/` and is unit-tested: paths with `plan`, the "goes to checkout" rule, and turning Paddle's checkout data into a summary.
- **UI** goes in `src/components/pricing/`.
- **Pages:** `src/app/checkout/page.tsx` and `src/app/checkout/finish/page.tsx` become thin shells.

**Tech Stack:** Next.js 16, React, CSS modules with tokens, `@paddle/paddle-js` 1.6.6, Vitest (node environment).

**Spec:** `docs/superpowers/specs/2026-12-06-plan-checkout-flow-design.md`

## Global Constraints

- No backend changes.
- Paddle stays in sandbox, with no real payment in this session.
- Don't commit or push; the user commits.
- Frontend rules: `frontend/docs/folder-structure-and-css.md`, which means component folders, CSS modules, tokens, no loading text (use skeletons), and reduced motion respected.
- CLAUDE.md UX rules: one primary action per view, a next step in every state, and errors that say what to do.

## Review Focus

1. **A preview that is a scheduled downgrade or a cancel never skips the confirm box.** (Task 1 test)
2. **A `plan` URL param that is junk or unknown.** Checkout still works using Paddle's data only. (Task 1 test, Task 3)
3. **A `?plan=` intent for the user's current plan, or for a plan that doesn't exist.** Nothing starts, and the param is cleared. (Task 2)
4. **Paddle events before `checkout.loaded`, or with no items.** The summary shows its skeleton, not "undefined". (Task 1 test)
5. **Phone at 375px.** The checkout summary sits above the form, with no sideways scroll. (Task 4)

---

### Task 1: Purchase and checkout-summary logic

**Files:**
- Modify: `frontend/src/lib/billing/purchase.ts`, `frontend/src/lib/billing/purchase.test.ts`
- Create: `frontend/src/lib/billing/checkoutSummary.ts`, `frontend/src/lib/billing/checkoutSummary.test.ts`

**Interfaces (produces):**
- `checkoutPath(transactionId: string, plan?: string | null): string` returns `/checkout?_ptxn=…` and adds `&plan=…` when a plan is given.
- `finishPath(transactionId: string, plan?: string | null): string`, the same pattern with `txn`.
- `nextStep(result, plan?: string | null): PurchaseStep` passes the plan into `checkoutPath`.
- `parsePlanName(value: string | null | undefined): string | null` accepts only `^[a-z0-9_]{1,64}$`.
- `goesToCheckout(preview: PlanChangePreview): boolean` is true when `action === "now"` and `changeType !== "cancel"`.
- `type CheckoutSummary = { product: string; cycle: string | null; subtotal: string; tax: string; discount: string | null; dueToday: string; renews: string | null }`
- `summarizeCheckout(data: CheckoutEventsData | undefined): CheckoutSummary | null`. It returns null with no data or no items.
  - Money uses `formatMoney(String(n), currency_code)`.
  - `cycle` is "Monthly" or "Yearly" for a frequency of 1, and "Every N months" otherwise.
  - `renews` is "Then $9.00/month" from `recurring_totals.total` and the cycle, or null when there is no billing cycle.

- [ ] **Step 1:** Write the tests listed above, with exact strings. Run them and watch them fail.
- [ ] **Step 2:** Implement until they pass, then run the full frontend suite.

### Task 2: Pricing goes straight to checkout, and carries on after sign-in

**Files:** `components/pricing/usePlanChange.ts`, `PlanCard/index.tsx`, `FreeRow/index.tsx` (keeps its confirm box, because cancel is never paid), `PricingView/index.tsx`, `OneTimePanel/index.tsx` (passes no plan).

- [ ] **`usePlanChange(planName, onDone)`** gains `start()`. It loads the preview. If `goesToCheckout(preview)`, it posts and calls `router.push(nextStep(result, planName).path)` without showing the preview; otherwise it shows the preview as today. It also gains `opening: boolean`, which is true from the start of the request until the page changes or an error occurs.
- [ ] **`PlanCard`:**
  - The button calls `start()`, and its label is "Opening checkout…" while `opening` is true.
  - A new prop `autoStart: boolean` calls `start()` once, through an effect, when it is true and the user is signed in and not on this plan. It then calls `onAutoStarted()`.
- [ ] **`PricingView`:**
  - `intent` state starts from `parsePlanName(searchParams.get("plan"))`.
  - Signed out, the button uses `useSignInToContinue(signedIn)` with `next: "/pricing?plan={name}"` and `resume: () => setIntent(name)`.
  - When `intent` matches a paid plan, the tab switches to that plan's interval, and its card gets `autoStart` once `account` has loaded. If the plan is unknown, current or free, clear the intent.
  - Clearing the intent also runs `router.replace("/pricing", { scroll: false })` when the param was in the URL.
- [ ] Run `tsc`, `eslint` and the pricing tests.

### Task 3: Checkout page

**Files:**
- Create: `components/pricing/CheckoutView/{index.tsx, OrderSummary.tsx, main.module.css}` and `components/pricing/InvalidLink/{index.tsx, main.module.css}`
- Modify: `app/checkout/page.tsx` (thin)
- Delete: `app/checkout/PaddleCheckout.tsx`, `app/checkout/InvalidLink.tsx`

- [ ] **`CheckoutView`** keeps the Paddle open logic from the old `PaddleCheckout` (`frameTarget`, the events ref, retry, and the unconfigured/unavailable/error states). It also stores `summarizeCheckout(e.data)` on `checkout.loaded` and `checkout.updated`, and passes `plan` to `finishPath`.
- [ ] **Layout:** "← Back to plans" at the top, then a two-column grid with `OrderSummary` (360px) on the left and the Paddle frame on the right. Below 900px it becomes one column with the summary first.
- [ ] **`OrderSummary({ plan, models, summary })`:**
  - The plan name with a cycle chip, its description, "{credits} credits every month", the example lines, and `IncludedList`.
  - Then the totals rows (Subtotal, Tax, Discount if any, **Due today**) and the `renews` line. Skeleton rows show until `summary` arrives.
  - Footer: "Secure payment by Paddle · Cancel any time from Pricing".
  - Without a plan, it shows `summary.product` and `summary.cycle` as the title.
- [ ] Run `tsc` and `eslint`.

### Task 4: Finish page, then check everything

**Files:**
- Create: `components/pricing/PaymentStatus/{index.tsx, main.module.css}`
- Modify: `app/checkout/finish/page.tsx`
- Delete: `app/checkout/finish/CheckoutFinish.tsx`

- [ ] **Waiting:** a card with two steps. "Payment received by Paddle" shows a check, and "Activating your {plan|purchase}" shows a spinner, with the line "This usually takes a few seconds." It keeps the same `waitForPayment` call.
- [ ] **Paid:**
  - A check mark that animates in (no animation with reduced motion).
  - The heading "You're on {invoice.item}", or "Credits added" for an add-on.
  - "{credits.available} credits ready to use", from `/v1/me`; the line is hidden if that call fails.
  - Primary button "Start creating" → `/image`; secondary button "View account".
- [ ] **Still pending:** the same text as today, with "Check again" and "View account".
- [ ] **Check everything:** `npm test` (pricing and billing), `tsc`, `eslint`, `prettier --check`. In the browser:
  - Pricing → Get Starter goes straight to `/checkout` with the summary and Paddle form, and the Paddle totals fill in.
  - Back to plans works.
  - The finish page renders in its waiting state for a made-up transaction.
  - The phone width is 375px.
  - Do not pay.
