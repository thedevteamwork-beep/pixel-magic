import { describe, expect, it } from "vitest";
import { faq } from "./constants";

const answer = (id: string) => faq.items.find((item) => item.id === id)?.answer ?? "";

// The answers must match backend/src/services/billing/: carryover happens only between paid plans.
describe("faq", () => {
  it("promises leftover credits only for a switch between paid plans", () => {
    expect(answer("change")).toMatch(/one paid plan to another/);
  });

  // One-time packs are archived for now (backend CATALOG.addons is empty), so the answer can't point to them.
  it("answers running out without one-time credits", () => {
    expect(answer("run-out")).not.toMatch(/one-time/i);
    expect(answer("run-out")).toMatch(/bigger plan/);
  });
});
