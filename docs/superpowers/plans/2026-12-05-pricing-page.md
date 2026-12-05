# Pricing Page (Pixelbin-style) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Rebuild `/pricing` in the style of pixelbin.io/pricing (hero, tabs, plan cards that say what the credits buy, a model strip, a live cost table, and an FAQ), showing only what Pixel Magic offers.

**Architecture:**
- **Data:** everything comes from three live endpoints: `/v1/plans`, `/v1/addons`, and `/v1/models` (through the existing cached `fetchModels()`).
- **Logic:** the pure calculations live in `src/lib/billing/pricing.ts`, which is unit-tested: per-month price, yearly saving, "≈ N images", and cost rows.
- **Components:** these live in `src/app/pricing/`. The existing billing actions are kept unchanged: auth, preview/confirm, and checkout redirect.

**Tech Stack:** Next.js 16 (app router, client components), React, Tailwind, Vitest (node environment, pure functions only).

**Spec:** `docs/superpowers/specs/2026-12-05-pricing-page-design.md`

## Global Constraints

- **Numbers:** every price, credit count and saving comes from live API data. The FAQ's "30 days" text is the only exception.
- **What not to add:** Enterprise, strikethrough prices, generation times, a "Most popular" badge, and testimonials.
- **Scope:** no backend changes. Don't touch the uncommitted `backend/src/db/seeds/catalog.ts`.
- **Keep the existing behaviour** of PlanCard:
  - the signed-out "Get started" button opens the auth dialog with `next: "/pricing"`
  - "Current plan" is disabled, with the "Changes to … on …" note
  - "Switch to {display}" leads to ConfirmChange, then checkout redirect or `onDone`
  - errors are shown in `role="alert"`
- **Copy:** use short, plain words, per CLAUDE.md principles. Every state (loading, error, empty) has a next action.
- **Don't commit or push.** The user commits on their own; skip commit steps unless they ask.
- **Next.js version:** read `node_modules/next/dist/docs/` before using any Next API not already used in `src/app/pricing/`.

## Review Focus

1. **`/v1/models` fails while plans load fine.** The plan cards still render and can be bought, and the example lines are hidden. The cost table shows "Couldn't load model prices." with a **Try again** button. (Task 3)
2. **A signed-in user on a yearly plan.** The Yearly tab is selected by default, so their "Current plan" card is visible. (Task 2)
3. **A catalog with no yearly plans or no add-ons.** Those tabs are not shown, and the selected tab falls back to Monthly. (Task 2)
4. **Fractional or odd numbers.** 1.5 credits shows as "1.5 credits" and 1 credit as "1 credit". A yearly price of 100 shows "$8.33" a month. A model whose `credits.min` is 0 or below never produces "≈ Infinity". (Task 1 tests)
5. **Phone width (375px).** The tabs, cards, cost table and FAQ stack in one column, with no sideways page scrolling. (Task 4 check)

---

### Task 1: Pricing calculations

**Files:**
- Create: `frontend/src/lib/billing/pricing.ts`
- Test: `frontend/src/lib/billing/pricing.test.ts`

**Interfaces:**
- Consumes: `Plan` from `@/lib/api/billingTypes`, and `PublicModel` and `ModelKind` from `@/lib/api/types`.
- Produces:
  - `monthlyAmount(plan: Plan): string`: a decimal string with 2 places. Yearly prices are divided by 12.
  - `yearlySavingsPercent(plans: Plan[]): number | null`: the largest whole-percent saving across paid plans that have both a monthly and a yearly row with the same `priority`. Returns `null` when no plan saves anything.
  - `creditLabel(n: number): string`, for example "1 credit" or "1.5 credits". Uses at most 2 decimal places.
  - `costLabel(range: { min: number; max: number }): string`: `creditLabel(min)` when min equals max, otherwise `"from " + creditLabel(min)`.
  - `EXAMPLE_MODELS: readonly { key: string; noun: string }[]`, which is `[{ key: "nanoBananaPro_generate", noun: "images" }, { key: "seedance25Flash_generate", noun: "videos" }]`.
  - `planExamples(credits: number, models: PublicModel[]): string[]`: for each example model, `"≈ {floor(credits / model.credits.min)} {model.name} {noun}"`. A model is skipped if it is missing, if `credits.min <= 0`, or if the count is below 1.
  - `type CostRow = { key: string; name: string; label: string }`
  - `costRows(models: PublicModel[], kind: ModelKind): CostRow[]`: only models of that kind, sorted by `credits.min` ascending and then by name.

- [ ] **Step 1: Write the failing tests.** Build the fixtures with small `plan()`/`model()` factory helpers.

```ts
describe("monthlyAmount", () => {
  it("keeps a monthly price", () => expect(monthlyAmount(plan({ interval: "monthly", amount: "9.00" }))).toBe("9.00"));
  it("divides a yearly price by 12", () => {
    expect(monthlyAmount(plan({ interval: "yearly", amount: "96.00" }))).toBe("8.00");
    expect(monthlyAmount(plan({ interval: "yearly", amount: "100.00" }))).toBe("8.33");
  });
});

describe("yearlySavingsPercent", () => {
  it("returns the best saving across paid plans", () => {
    // starter 9/96 → 11%, max 49/504 → 14%
    expect(yearlySavingsPercent([free, starterM, starterY, maxM, maxY])).toBe(14);
  });
  it("is null with no yearly plans", () => expect(yearlySavingsPercent([free, starterM])).toBeNull());
  it("is null when yearly costs the same", () =>
    expect(yearlySavingsPercent([plan({ priority: 1, interval: "monthly", amount: "10.00" }), plan({ priority: 1, interval: "yearly", amount: "120.00" })])).toBeNull());
});

describe("creditLabel / costLabel", () => {
  it("singular and fractions", () => {
    expect(creditLabel(1)).toBe("1 credit");
    expect(creditLabel(1.5)).toBe("1.5 credits");
    expect(creditLabel(30)).toBe("30 credits");
  });
  it("ranges", () => {
    expect(costLabel({ min: 2, max: 2 })).toBe("2 credits");
    expect(costLabel({ min: 30, max: 90 })).toBe("from 30 credits");
  });
});

describe("planExamples", () => {
  const models = [model({ key: "nanoBananaPro_generate", name: "Nano Banana Pro", min: 2 }), model({ key: "seedance25Flash_generate", name: "Seedance 2.5 Flash", kind: "video", min: 10 })];
  it("counts what the credits buy", () =>
    expect(planExamples(200, models)).toEqual(["≈ 100 Nano Banana Pro images", "≈ 20 Seedance 2.5 Flash videos"]));
  it("skips missing models, zero prices and counts under 1", () => {
    expect(planExamples(200, [models[0]])).toEqual(["≈ 100 Nano Banana Pro images"]);
    expect(planExamples(200, [model({ key: "nanoBananaPro_generate", min: 0 })])).toEqual([]);
    expect(planExamples(5, [models[1]])).toEqual([]);
  });
});

describe("costRows", () => {
  it("filters by kind and sorts by price, then name", () => {
    const rows = costRows([model({ key: "b", name: "B", min: 3 }), model({ key: "a", name: "A", min: 3 }), model({ key: "c", name: "C", min: 1 }), model({ key: "v", kind: "video", min: 1 })], "image");
    expect(rows.map((r) => r.key)).toEqual(["c", "a", "b"]);
    expect(rows[0].label).toBe("1 credit");
  });
});
```

- [ ] **Step 2: Run the tests and check that they fail.** Run `npx vitest run src/lib/billing/pricing.test.ts`. Expected: FAIL, because the module `@/lib/billing/pricing` is not found.
- [ ] **Step 3: Implement `pricing.ts`** with the signatures above. To do the money maths, convert to cents with `Math.round(Number(amount) * 100)`, divide, then use `toFixed(2)`. The saving is `Math.round((1 - yearly / (monthly * 12)) * 100)`, and only values above 0 count.
- [ ] **Step 4: Run the tests and check that they pass.** Run `npx vitest run src/lib/billing/pricing.test.ts`. Expected: all tests PASS.

---

### Task 2: Hero, tabs, plan cards, Free row

**Files:**
- Modify: `frontend/src/app/pricing/page.tsx`. Make the hero centred: an `h1` reading "Pay only for what you create", using the existing `font-display` heading classes. Drop the old "Pricing" title and subline.
- Modify: `frontend/src/app/pricing/PricingView.tsx`
- Modify: `frontend/src/app/pricing/PlanCard.tsx`
- Create: `frontend/src/app/pricing/PricingTabs.tsx`
- Create: `frontend/src/app/pricing/FreeRow.tsx`

**Interfaces:**
- Consumes: from Task 1, `monthlyAmount`, `yearlySavingsPercent`, `planExamples`, and `creditLabel`; also `fetchModels()` from `@/lib/api/models`.
- Produces:
  - `type PricingTab = "monthly" | "yearly" | "one-time"`
  - `PricingTabs({ tab, onChange, showYearly, showOneTime, savings }: { tab: PricingTab; onChange: (t: PricingTab) => void; showYearly: boolean; showOneTime: boolean; savings: number | null })`
  - `PlanCard` gains `examples: string[]`.
  - `FreeRow({ plan, plans, account, onDone })`: the same change logic as `PlanCard`.
  - `PricingView` keeps `models: PublicModel[] | null` and `modelsFailed: boolean` in state, for Task 3.

- [ ] **Step 1: Write the `PricingView` changes.**
  - **The free-credits line.** Signed-out visitors (`signedIn === false`) see, under the hero, "Start free with {free.credits} credits a month · Try free". Clicking **Try free** calls `openAuth({ reason: "Create an account to start with free credits.", next: "/pricing" })`.
  - **The tabs.** `PricingTabs` sits centred under the hero.
    - Yearly is shown when a yearly plan exists, and One-time when there are add-ons.
    - The Yearly label adds "Save up to {savings}%" when `savings` is not null.
    - The tabs use `role="tablist"`/`role="tab"` with `aria-selected`, styled like the current interval switch.
  - **The default tab.** The default is `account?.subscription.interval` when that user is on a paid plan, otherwise `"monthly"`. If the selected tab is hidden, fall back to `"monthly"`.
  - **What each tab shows.**
    - Monthly and Yearly: a grid of paid plans for that interval (`amount > 0`), sorted as today, with `lg:grid-cols-3`.
    - One-time: the existing `AddonCard` grid, with one line above it: "Extra credits on top of any plan. Valid for {durationDays} days."
    - Remove the old `SectionHeading` "Plans" and "Add-ons" blocks.
  - **The models request.** Call `fetchModels()` in its own effect, separate from the catalog load. If it fails, set `modelsFailed` and don't block the plans.
  - **The Free row.** Render `FreeRow` under the grid only when `signedIn` and a Free plan exists.
- [ ] **Step 2: Update `PlanCard`.**
  - **Price.** `formatMoney(monthlyAmount(plan), plan.currency)` + "/month". For yearly plans, add a line under it: "{formatMoney(plan.amount)} billed yearly".
  - **Lines.** Show "{credits} credits a month" first, then the `examples` lines, then two fixed lines: "All image and video models" and "Every studio: image, video, upscale, influencer, ads". Mark each line with a `Check` icon from `lucide-react`.
  - **Signed-out button.** The label becomes "Get {display}".
  - **Unchanged.** Everything else (current plan, switch, confirm, errors) stays as it is.
- [ ] **Step 3: Write `FreeRow`.**
  - **Layout.** One slim bordered row: "Free · {credits} credits a month · All models" on the left and the action on the right.
  - **The action.** Show a "Current plan" badge if the user is on Free. Otherwise show a "Switch to Free" outline button that runs the same preview → `ConfirmChange` → `onDone` flow as `PlanCard`.
  - **Shared code.** Pull the preview/confirm hook out of `PlanCard` into `src/app/pricing/usePlanChange.ts`, as `usePlanChange(planName: string, onDone: (m: string) => void)`. It returns `{ preview, pending, error, loadPreview, confirm, back }`, so `PlanCard` and `FreeRow` share one copy.
- [ ] **Step 4: Check the types, lint and tests.** Run `npx tsc --noEmit && npm run lint && npm test`. Expected: no errors, and all tests pass.

---

### Task 3: Model strip, cost table, FAQ

**Files:**
- Modify: `frontend/src/components/landing/ModelMarquee/index.tsx`. Add an optional `intro?: { eyebrow: string; heading: AccentTitle; description?: string }` prop, which defaults to `modelSection`. The landing page stays unchanged.
- Create: `frontend/src/app/pricing/CostTable.tsx`
- Create: `frontend/src/app/pricing/PricingFaq.tsx`
- Modify: `frontend/src/app/pricing/PricingView.tsx`. After the plans, render these in order: `ModelMarquee`, then `CostTable`, then `PricingFaq`.

**Interfaces:**
- Consumes: from Task 1, `costRows` and `CostRow`; from Task 2, `PricingView`'s `models`/`modelsFailed` state; and `Accordion`/`AccordionItem` from `@/ui/Accordion`.
- Produces:
  - `CostTable({ models, failed, onRetry }: { models: PublicModel[] | null; failed: boolean; onRetry: () => void })`
  - `PricingFaq()`

- [ ] **Step 1: Model strip.** Use `ModelMarquee` with `intro={{ eyebrow: "Every plan", heading: { title: "All models,", accent: "every plan." }, description: "Use any model in any studio. Credits are the only limit." }}`.
- [ ] **Step 2: `CostTable`.**
  - **Heading.** "What each generation costs", with the subline "Credits depend on the model and its settings."
  - **Tabs.** Image, Video and Upscale, showing only the kinds that have rows.
  - **Rows.** A plain two-column list: model name on the left, `label` on the right. Show the first 8 rows, then a "Show all ({n})" / "Show less" toggle. Reset the toggle when the tab changes.
  - **States.**
    - Loading (`models === null && !failed`): skeleton rows.
    - Failed: "Couldn't load model prices." with a **Try again** button that calls `onRetry`. `onRetry` clears `modelsFailed` and calls `fetchModels()` again; the cache clears itself on failure.
- [ ] **Step 3: `PricingFaq`.** Under the heading "Questions?", add one `Accordion` with these items. Write the copy in plain words, using only these facts:
  1. **What is a credit?** A credit pays for one run. The cost depends on the model and settings; see the table above.
  2. **What happens to unused credits?** Plan credits expire at the end of each month and don't roll over.
  3. **Can I upgrade or downgrade?** Yes. Upgrades start right away. A downgrade on a monthly plan starts at the end of the billing cycle. Unused plan credits stay usable for 30 days after a switch.
  4. **How do I cancel?** Switch to Free on this page. Your plan stays active until the end of the billing cycle.
  5. **How does yearly billing work?** You pay once a year, and your credits arrive every month.
  6. **What if I run out of credits?** Buy one-time credits, which are valid for 30 days, or upgrade your plan.
  7. **Do all plans include every model?** Yes. Every model and studio is on every plan, including Free.
- [ ] **Step 4: Check the types, lint and tests.** Run `npx tsc --noEmit && npm run lint && npm test`. Expected: no errors, and all tests pass.

---

### Task 4: Check it in the browser

- [ ] **Step 1:** Ask the user before starting the dev server; they may already have one running. Open `/pricing` in the browser and check each of these:
  - signed out
  - Monthly → Yearly → One-time
  - the cost table tabs and "Show all"
  - the FAQ opening and closing
  - the 375px width, which is Review Focus #5
- [ ] **Step 2:** Block `/v1/models` (from devtools, or by stopping the backend after the plans load) and confirm Review Focus #1.
- [ ] **Step 3:** Report back with screenshots and anything that didn't match the spec.
