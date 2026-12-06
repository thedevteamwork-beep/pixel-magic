import type { Knex } from "knex";
import { T } from "../tables.js";

type CatalogPlan = {
  name: string;
  display: string;
  description: string;
  priority: number;
  interval: "monthly" | "yearly";
  amount: string;
  currency?: string;
  /** Per month. A yearly plan is paid once a year and grants this every month. */
  credits: number;
  /** Display-only "was" price shown struck through next to `amount`. Omit to show no strikethrough. */
  compareAtAmount?: string;
};

type CatalogAddon = {
  name: string;
  display: string;
  description: string;
  amount: string;
  currency?: string;
  durationDays: number;
  credits: number;
};

export type Catalog = {
  features: readonly { name: string; display: string; description: string }[];
  plans: readonly CatalogPlan[];
  addons: readonly CatalogAddon[];
};

const DEFAULT_CURRENCY = "USD";

// Yearly amounts are the full year, charged once: $8 a month is $96 a year.
// A price change is a new row (new name); the old one is archived by seedCatalog.
export const CATALOG = {
  features: [
    { name: "credits", display: "Credits", description: "Generation credits" },
  ],
  plans: [
    {
      name: "free",
      display: "Free",
      description: "Try Pixel Magic for free",
      priority: 0,
      interval: "monthly",
      amount: "0.00",
      credits: 50,
    },
    {
      name: "starter_monthly_v2",
      display: "Starter",
      description: "For regular creators",
      priority: 1,
      interval: "monthly",
      amount: "9.00",
      credits: 200,
    },
    {
      name: "starter_yearly_v2",
      display: "Starter",
      description: "For regular creators, billed yearly",
      priority: 1,
      interval: "yearly",
      amount: "96.00",
      compareAtAmount: "134.40",
      credits: 200,
    },
    {
      name: "pro_monthly_v2",
      display: "Pro",
      description: "For power users",
      priority: 2,
      interval: "monthly",
      amount: "19.00",
      credits: 400,
    },
    {
      name: "pro_yearly_v2",
      display: "Pro",
      description: "For power users, billed yearly",
      priority: 2,
      interval: "yearly",
      amount: "204.00",
      compareAtAmount: "285.60",
      credits: 400,
    },
    {
      name: "max_monthly_v2",
      display: "Max",
      description: "For teams and heavy use",
      priority: 3,
      interval: "monthly",
      amount: "49.00",
      credits: 1050,
    },
    {
      name: "max_yearly_v2",
      display: "Max",
      description: "For teams and heavy use, billed yearly",
      priority: 3,
      interval: "yearly",
      amount: "504.00",
      compareAtAmount: "705.60",
      credits: 1050,
    },
  ],
  // No one-time packs for now. credits_1000 (1000 credits, $20, 30 days) is archived by
  // seedCatalog; add it back here to sell it again.
  addons: [],
} as const satisfies Catalog;

type PriceFields = { amount: string; currency: string; interval?: string };

/**
 * A row registered on Paddle has a Paddle price with its amount, currency and
 * interval fixed; changing them here would bill a different price than the
 * catalog shows. A price change is a new row (and the old one archived).
 */
async function assertSamePrice(
  trx: Knex.Transaction,
  table: string,
  name: string,
  wanted: PriceFields,
): Promise<void> {
  const row: (PriceFields & { paddle_price_id: string | null }) | undefined =
    await trx(table).where({ name }).forNoKeyUpdate().first();
  if (!row?.paddle_price_id) return;
  if (
    Number(row.amount) !== Number(wanted.amount) ||
    row.currency !== wanted.currency ||
    row.interval !== wanted.interval
  ) {
    throw new Error(
      `Price change for ${name} needs a new catalog row; archive the old one`,
    );
  }
}

/**
 * Upserts by name and archives plans and add-ons that are no longer listed (an add-on listed again is restored).
 * Never touches paddle_product_id / paddle_price_id, and refuses to re-price a row already registered on Paddle.
 */
export async function seedCatalog(
  db: Knex,
  now: Date = new Date(),
  catalog: Catalog = CATALOG,
): Promise<void> {
  await db.transaction(async (trx) => {
    const featureIds: Record<string, string> = {};
    for (const f of catalog.features) {
      const [row] = await trx(T.features)
        .insert({ ...f, created_at: now, updated_at: now })
        .onConflict("name")
        .merge(["display", "description", "updated_at"])
        .returning(["id", "name"]);
      featureIds[row.name] = row.id;
    }
    const creditsId = featureIds.credits;
    for (const p of catalog.plans) {
      const currency = p.currency ?? DEFAULT_CURRENCY;
      await assertSamePrice(trx, T.plans, p.name, {
        amount: p.amount,
        currency,
        interval: p.interval,
      });
      const [row] = await trx(T.plans)
        .insert({
          name: p.name,
          display: p.display,
          description: p.description,
          priority: p.priority,
          interval: p.interval,
          amount: p.amount,
          compare_at_amount: p.compareAtAmount ?? null,
          currency,
          created_at: now,
          updated_at: now,
        })
        .onConflict("name")
        .merge([
          "display",
          "description",
          "priority",
          "interval",
          "amount",
          "compare_at_amount",
          "currency",
          "updated_at",
        ])
        .returning("id");
      await trx(T.planFeatures)
        .insert({
          plan_id: row.id,
          feature_id: creditsId,
          quantity: p.credits,
          created_at: now,
        })
        .onConflict(["plan_id", "feature_id"])
        .merge(["quantity"]);
    }
    // Plans no longer in the catalog stay in the DB (subscriptions and invoices
    // point at them) but are hidden from new checkouts.
    await trx(T.plans)
      .where({ custom: false, archived: false })
      .whereNotIn(
        "name",
        catalog.plans.map((p) => p.name),
      )
      .update({ archived: true, updated_at: now });
    for (const a of catalog.addons) {
      const currency = a.currency ?? DEFAULT_CURRENCY;
      await assertSamePrice(trx, T.addons, a.name, {
        amount: a.amount,
        currency,
      });
      const [row] = await trx(T.addons)
        .insert({
          name: a.name,
          display: a.display,
          description: a.description,
          amount: a.amount,
          currency,
          duration_days: a.durationDays,
          // Listing an archived add-on again brings it back.
          archived: false,
          created_at: now,
          updated_at: now,
        })
        .onConflict("name")
        .merge([
          "display",
          "description",
          "amount",
          "currency",
          "duration_days",
          "archived",
          "updated_at",
        ])
        .returning("id");
      await trx(T.addonFeatures)
        .insert({
          addon_id: row.id,
          feature_id: creditsId,
          quantity: a.credits,
          created_at: now,
        })
        .onConflict(["addon_id", "feature_id"])
        .merge(["quantity"]);
    }
    await trx(T.addons)
      .where({ custom: false, archived: false })
      .whereNotIn(
        "name",
        catalog.addons.map((a) => a.name),
      )
      .update({ archived: true, updated_at: now });
  });
}
