import type { Catalog } from "../../src/db/seeds/catalog.js";

/** A fixed catalog for tests, so they don't change when the real prices do. */
export const TEST_CATALOG = {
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
      name: "starter_monthly",
      display: "Starter",
      description: "For regular creators",
      priority: 1,
      interval: "monthly",
      amount: "10.00",
      credits: 500,
    },
    {
      name: "pro_monthly",
      display: "Pro",
      description: "For power users",
      priority: 2,
      interval: "monthly",
      amount: "30.00",
      credits: 2000,
    },
    {
      name: "pro_yearly",
      display: "Pro",
      description: "For power users, billed yearly",
      priority: 2,
      interval: "yearly",
      amount: "300.00",
      credits: 2000,
    },
  ],
  addons: [
    {
      name: "credits_1000",
      display: "1000 credits",
      description: "Extra credits, valid for 30 days",
      amount: "20.00",
      durationDays: 30,
      credits: 1000,
    },
  ],
} as const satisfies Catalog;
