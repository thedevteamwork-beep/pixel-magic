import { describe, expect, it } from "vitest";
import { faq } from "./constants";

const answer = (id: string) => faq.items.find((item) => item.id === id)?.answer ?? "";

// The answers must match backend/src/services/billing/: carryover happens only between paid plans,
// and one-time credits expire.
describe("faq", () => {
  it("promises leftover credits only for a switch between paid plans", () => {
    expect(answer("change")).toMatch(/one paid plan to another/);
  });

  it("does not suggest one-time credits last forever", () => {
    expect(answer("run-out")).not.toMatch(/never/);
    expect(answer("run-out")).toMatch(/how long/);
  });
});
