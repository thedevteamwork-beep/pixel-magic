import { beforeEach, describe, expect, it } from "vitest";
import {
  getAddonByName,
  getPlanByName,
} from "../../src/db/repositories/catalog.repo.js";
import { seedCatalog } from "../../src/db/seeds/catalog.js";
import { T } from "../../src/db/tables.js";
import { resetDb, testDb } from "../helpers/db.js";
import { TEST_CATALOG } from "../helpers/testCatalog.js";

describe("seedCatalog", () => {
  beforeEach(resetDb);

  it("seeds the sample catalog", async () => {
    await seedCatalog(testDb, undefined, TEST_CATALOG);
    expect(await getPlanByName(testDb, "pro_yearly")).toMatchObject({
      amount: "300.00",
      interval: "yearly",
      priority: 2,
      credits: 2000,
    });
    expect(await getAddonByName(testDb, "credits_1000")).toMatchObject({
      amount: "20.00",
      duration_days: 30,
      credits: 1000,
    });
  });

  it("is idempotent and keeps Paddle ids", async () => {
    await seedCatalog(testDb, undefined, TEST_CATALOG);
    await testDb(T.plans)
      .where({ name: "free" })
      .update({ paddle_product_id: "pro_1", paddle_price_id: "pri_1" });
    await seedCatalog(testDb, undefined, TEST_CATALOG);
    expect(await testDb(T.plans).count()).toEqual([{ count: "4" }]);
    expect(await testDb(T.addons).count()).toEqual([{ count: "1" }]);
    expect(await testDb(T.planFeatures).count()).toEqual([{ count: "4" }]);
    expect(await getPlanByName(testDb, "free")).toMatchObject({
      paddle_product_id: "pro_1",
      paddle_price_id: "pri_1",
      credits: 50,
    });
  });

  const NOW = new Date("2026-03-10T12:00:00Z");

  function withPlan(name: string, change: Record<string, unknown>) {
    return {
      ...TEST_CATALOG,
      plans: TEST_CATALOG.plans.map((p) =>
        p.name === name ? { ...p, ...change } : p,
      ),
    };
  }

  async function registerOnPaddle(table: string, name: string) {
    await testDb(table)
      .where({ name })
      .update({
        paddle_product_id: `pro_${name}`,
        paddle_price_id: `pri_${name}`,
      });
  }

  it.each([
    ["amount", { amount: "12.00" }],
    ["currency", { currency: "EUR" }],
    ["interval", { interval: "yearly" }],
  ])(
    "refuses to change a Paddle-registered plan's %s",
    async (_field, change) => {
      await seedCatalog(testDb, NOW, TEST_CATALOG);
      await registerOnPaddle(T.plans, "starter_monthly");
      await expect(
        seedCatalog(testDb, NOW, withPlan("starter_monthly", change)),
      ).rejects.toThrow(
        "Price change for starter_monthly needs a new catalog row; archive the old one",
      );
      expect(await getPlanByName(testDb, "starter_monthly")).toMatchObject({
        amount: "10.00",
        currency: "USD",
        interval: "monthly",
      });
    },
  );

  it("still merges other fields of a Paddle-registered plan at the same price", async () => {
    await seedCatalog(testDb, NOW, TEST_CATALOG);
    await registerOnPaddle(T.plans, "starter_monthly");
    await seedCatalog(
      testDb,
      NOW,
      withPlan("starter_monthly", {
        amount: "10",
        description: "New copy",
        credits: 600,
      }),
    );
    expect(await getPlanByName(testDb, "starter_monthly")).toMatchObject({
      amount: "10.00",
      description: "New copy",
      credits: 600,
      paddle_price_id: "pri_starter_monthly",
    });
  });

  it("re-prices a plan that is not registered on Paddle yet", async () => {
    await seedCatalog(testDb, NOW, TEST_CATALOG);
    await seedCatalog(
      testDb,
      NOW,
      withPlan("starter_monthly", { amount: "12.00" }),
    );
    expect((await getPlanByName(testDb, "starter_monthly"))!.amount).toBe(
      "12.00",
    );
  });

  it("refuses to re-price a Paddle-registered add-on", async () => {
    await seedCatalog(testDb, NOW, TEST_CATALOG);
    await registerOnPaddle(T.addons, "credits_1000");
    const repriced = {
      ...TEST_CATALOG,
      addons: TEST_CATALOG.addons.map((a) => ({ ...a, amount: "25.00" })),
    };
    await expect(seedCatalog(testDb, NOW, repriced)).rejects.toThrow(
      "Price change for credits_1000 needs a new catalog row; archive the old one",
    );
    expect((await getAddonByName(testDb, "credits_1000"))!.amount).toBe(
      "20.00",
    );
  });
  it("seeds the real catalog: monthly and yearly tiers, yearly billed once a year", async () => {
    await seedCatalog(testDb);
    const rows = await testDb(T.plans).orderBy("priority").orderBy("name");
    const byName = Object.fromEntries(rows.map((r) => [r.name, r]));
    expect(Object.keys(byName).sort()).toEqual(
      [
        "free",
        "max_monthly_v2",
        "max_yearly_v2",
        "pro_monthly_v2",
        "pro_yearly_v2",
        "starter_monthly_v2",
        "starter_yearly_v2",
      ].sort(),
    );
    expect(byName.starter_monthly_v2.amount).toBe("9.00");
    expect(byName.starter_yearly_v2.amount).toBe("96.00");
    expect(byName.pro_monthly_v2.amount).toBe("19.00");
    expect(byName.pro_yearly_v2.amount).toBe("204.00");
    expect(byName.max_monthly_v2.amount).toBe("49.00");
    expect(byName.max_yearly_v2.amount).toBe("504.00");
    expect((await getPlanByName(testDb, "max_yearly_v2"))!.credits).toBe(1050);
  });

  it("archives plans that are no longer in the catalog, but keeps free and custom ones", async () => {
    await seedCatalog(testDb, NOW, TEST_CATALOG);
    await testDb(T.plans).insert({
      name: "custom_deal",
      display: "Deal",
      priority: 3,
      interval: "monthly",
      amount: "99.00",
      custom: true,
    });
    await seedCatalog(testDb, NOW);
    const archived = await testDb(T.plans)
      .where("archived", true)
      .orderBy("name")
      .pluck("name");
    expect(archived).toEqual(["pro_monthly", "pro_yearly", "starter_monthly"]);
  });

  it("archives add-ons that are no longer in the catalog, but keeps custom ones", async () => {
    await seedCatalog(testDb, NOW, TEST_CATALOG);
    await testDb(T.addons).insert({
      name: "custom_pack",
      display: "Pack",
      amount: "5.00",
      duration_days: 30,
      custom: true,
    });
    await seedCatalog(testDb, NOW, { ...TEST_CATALOG, addons: [] });
    const archived = await testDb(T.addons)
      .where("archived", true)
      .orderBy("name")
      .pluck("name");
    expect(archived).toEqual(["credits_1000"]);
  });

  it("restores an archived add-on that is listed again", async () => {
    await seedCatalog(testDb, NOW, { ...TEST_CATALOG, addons: [] });
    await seedCatalog(testDb, NOW, TEST_CATALOG);
    await seedCatalog(testDb, NOW, { ...TEST_CATALOG, addons: [] });
    await seedCatalog(testDb, NOW, TEST_CATALOG);
    expect(
      await testDb(T.addons).where({ name: "credits_1000" }).first(),
    ).toMatchObject({ archived: false });
  });

  it("lists no add-ons in the real catalog for now", async () => {
    await seedCatalog(testDb, NOW, TEST_CATALOG);
    await seedCatalog(testDb, NOW);
    expect(
      await testDb(T.addons).where({ archived: false }).pluck("name"),
    ).toEqual([]);
  });
});
