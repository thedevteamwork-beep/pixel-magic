import type { Plan } from "@/lib/api/billingTypes";
import type { ModelKind, PublicModel } from "@/lib/api/types";

/** A model the plan cards count in ("≈ 100 Nano Banana Pro images"). */
export type ExampleModel = { key: string; noun: string };

/** One line of the "What each generation costs" table. */
export type CostRow = { key: string; name: string; label: string };

export function formatPlanDescription(description: string): string {
  return description.replace(/\bPixel Magic\b/gi, "openmatte");
}

function toCents(amount: string): number {
  return Math.round(Number(amount) * 100);
}

/** The price per month, as "8.00". A yearly plan's price is spread over 12 months. */
export function monthlyAmount(plan: Plan): string {
  const cents = toCents(plan.amount);
  return ((plan.interval === "yearly" ? cents / 12 : cents) / 100).toFixed(2);
}

/** The struck-through "was" price per month, or `null` when the plan has none. */
export function compareAtMonthlyAmount(plan: Plan): string | null {
  if (!plan.compareAtAmount) return null;
  const cents = toCents(plan.compareAtAmount);
  return ((plan.interval === "yearly" ? cents / 12 : cents) / 100).toFixed(2);
}

/** The best whole-percent saving of yearly over monthly billing, or `null` when yearly saves nothing. */
export function yearlySavingsPercent(plans: Plan[]): number | null {
  let best = 0;
  for (const yearly of plans) {
    if (yearly.interval !== "yearly") continue;
    const monthly = plans.find((p) => p.interval === "monthly" && p.priority === yearly.priority);
    if (!monthly || toCents(monthly.amount) === 0) continue;
    const saving = Math.round((1 - toCents(yearly.amount) / (toCents(monthly.amount) * 12)) * 100);
    best = Math.max(best, saving);
  }
  return best > 0 ? best : null;
}

/** The Yearly tab's badge. The saving is the best across plans, so it is an upper bound. */
export function savingsLabel(percent: number): string {
  return `Save up to ${percent}%`;
}

/** "1 credit", "1.5 credits", "30 credits". */
export function creditLabel(n: number): string {
  const value = n.toLocaleString("en-US", { maximumFractionDigits: 2 });
  return `${value} ${n === 1 ? "credit" : "credits"}`;
}

/** One price, or the lowest one when the price depends on settings. */
export function costLabel(range: { min: number; max: number }): string {
  return range.min === range.max ? creditLabel(range.min) : `from ${creditLabel(range.min)}`;
}

/** One "what your credits buy" line, with the example model it counts. */
export type PlanExample = { key: string; text: string };

/** What a month of credits buys with each example model, at its lowest price. */
export function planExamples(credits: number, models: PublicModel[], examples: readonly ExampleModel[]): PlanExample[] {
  const lines: PlanExample[] = [];
  for (const example of examples) {
    const model = models.find((m) => m.key === example.key);
    if (!model || model.credits.min <= 0) continue;
    const count = Math.floor(credits / model.credits.min);
    if (count < 1) continue;
    lines.push({ key: example.key, text: `≈ ${count.toLocaleString("en-US")} ${model.name} ${example.noun}` });
  }
  return lines;
}

/** The models of one kind, cheapest first. */
export function costRows(models: PublicModel[], kind: ModelKind): CostRow[] {
  return models
    .filter((m) => m.kind === kind)
    .sort((a, b) => a.credits.min - b.credits.min || a.name.localeCompare(b.name))
    .map((m) => ({ key: m.key, name: m.name, label: costLabel(m.credits) }));
}

/** "$0.02/credit": what one credit costs in a pack. Empty when the pack has no credits. */
export function perCreditLabel(amount: string, credits: number, currency: string): string {
  if (credits <= 0) return "";
  const price = new Intl.NumberFormat("en-US", {
    style: "currency",
    currency,
    minimumFractionDigits: 2,
    maximumFractionDigits: 4,
  }).format(Number(amount) / credits);
  return `${price}/credit`;
}
