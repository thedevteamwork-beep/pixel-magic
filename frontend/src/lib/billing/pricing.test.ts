import { describe, expect, it } from "vitest";
import type { Plan } from "@/lib/api/billingTypes";
import type { ModelKind, PublicModel } from "@/lib/api/types";
import {
  costLabel,
  costRows,
  creditLabel,
  formatPlanDescription,
  monthlyAmount,
  perCreditLabel,
  planExamples,
  savingsLabel,
  yearlySavingsPercent,
} from "@/lib/billing/pricing";

function plan(p: Partial<Plan>): Plan {
  return {
    name: "plan",
    display: "Plan",
    description: "",
    interval: "monthly",
    amount: "0.00",
    compareAtAmount: null,
    currency: "USD",
    credits: 0,
    creditValidityDays: null,
    priority: 0,
    ...p,
  };
}

function model(m: { key: string; name?: string; kind?: ModelKind; min: number; max?: number }): PublicModel {
  return {
    key: m.key,
    plugin: m.key,
    operation: "generate",
    name: m.name ?? m.key,
    kind: m.kind ?? "image",
    category: [],
    description: "",
    credits: { min: m.min, max: m.max ?? m.min },
    input: {},
  };
}

const free = plan({ name: "free", priority: 0, amount: "0.00", credits: 50 });
const starterM = plan({ name: "starter_m", priority: 1, interval: "monthly", amount: "9.00" });
const starterY = plan({ name: "starter_y", priority: 1, interval: "yearly", amount: "96.00" });
const maxM = plan({ name: "max_m", priority: 3, interval: "monthly", amount: "49.00" });
const maxY = plan({ name: "max_y", priority: 3, interval: "yearly", amount: "504.00" });

it("displays the site brand in catalog descriptions", () => {
  expect(formatPlanDescription("Try Pixel Magic for free")).toBe("Try openmatte for free");
  expect(formatPlanDescription("For regular creators")).toBe("For regular creators");
});

describe("monthlyAmount", () => {
  it("keeps a monthly price", () => {
    expect(monthlyAmount(plan({ interval: "monthly", amount: "9.00" }))).toBe("9.00");
  });

  it("divides a yearly price by 12", () => {
    expect(monthlyAmount(plan({ interval: "yearly", amount: "96.00" }))).toBe("8.00");
    expect(monthlyAmount(plan({ interval: "yearly", amount: "100.00" }))).toBe("8.33");
  });
});

describe("yearlySavingsPercent", () => {
  it("returns the best saving across paid plans", () => {
    // Starter 9/96 saves 11%, Max 49/504 saves 14%.
    expect(yearlySavingsPercent([free, starterM, starterY, maxM, maxY])).toBe(14);
  });

  it("is null with no yearly plans", () => {
    expect(yearlySavingsPercent([free, starterM])).toBeNull();
  });

  it("is null when yearly costs the same as twelve months", () => {
    const monthly = plan({ priority: 1, interval: "monthly", amount: "10.00" });
    const yearly = plan({ priority: 1, interval: "yearly", amount: "120.00" });
    expect(yearlySavingsPercent([monthly, yearly])).toBeNull();
  });
});

describe("creditLabel", () => {
  it("uses the singular for one credit", () => {
    expect(creditLabel(1)).toBe("1 credit");
  });

  it("keeps fractions and whole numbers readable", () => {
    expect(creditLabel(1.5)).toBe("1.5 credits");
    expect(creditLabel(30)).toBe("30 credits");
  });
});

describe("costLabel", () => {
  it("shows one price when the range is a single value", () => {
    expect(costLabel({ min: 2, max: 2 })).toBe("2 credits");
  });

  it("shows a starting price when the price varies", () => {
    expect(costLabel({ min: 30, max: 90 })).toBe("from 30 credits");
  });
});

describe("planExamples", () => {
  const examples = [
    { key: "nanoBananaPro_generate", noun: "images" },
    { key: "seedance25Flash_generate", noun: "videos" },
  ];
  const image = model({ key: "nanoBananaPro_generate", name: "Nano Banana Pro", min: 2 });
  const video = model({ key: "seedance25Flash_generate", name: "Seedance 2.5 Flash", kind: "video", min: 10 });

  it("counts what the credits buy", () => {
    expect(planExamples(200, [image, video], examples)).toEqual([
      { key: "nanoBananaPro_generate", text: "≈ 100 Nano Banana Pro images" },
      { key: "seedance25Flash_generate", text: "≈ 20 Seedance 2.5 Flash videos" },
    ]);
  });

  it("skips a missing model", () => {
    expect(planExamples(200, [image], examples)).toEqual([
      { key: "nanoBananaPro_generate", text: "≈ 100 Nano Banana Pro images" },
    ]);
  });

  it("skips a model priced at zero", () => {
    expect(planExamples(200, [model({ key: "nanoBananaPro_generate", min: 0 })], examples)).toEqual([]);
  });

  it("skips a count under one", () => {
    expect(planExamples(5, [video], examples)).toEqual([]);
  });
});

describe("costRows", () => {
  it("keeps one kind, sorted by price and then by name", () => {
    const rows = costRows(
      [
        model({ key: "b", name: "B", min: 3 }),
        model({ key: "a", name: "A", min: 3 }),
        model({ key: "c", name: "C", min: 1 }),
        model({ key: "v", kind: "video", min: 1 }),
      ],
      "image",
    );
    expect(rows.map((r) => r.key)).toEqual(["c", "a", "b"]);
    expect(rows[0]).toEqual({ key: "c", name: "C", label: "1 credit" });
  });
});

describe("perCreditLabel", () => {
  it("shows the price of one credit", () => {
    expect(perCreditLabel("20.00", 1000, "USD")).toBe("$0.02/credit");
    expect(perCreditLabel("7.00", 36, "USD")).toBe("$0.1944/credit");
  });

  it("is empty when there are no credits", () => {
    expect(perCreditLabel("20.00", 0, "USD")).toBe("");
  });
});

describe("savingsLabel", () => {
  it("says the best saving is an upper bound", () => {
    expect(savingsLabel(14)).toBe("Save up to 14%");
  });
});
