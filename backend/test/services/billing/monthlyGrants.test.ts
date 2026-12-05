import { beforeEach, describe, expect, it } from "vitest";
import type { Deps } from "../../../src/deps.js";
import { T } from "../../../src/db/tables.js";
import { runBillingSweep } from "../../../src/services/billing/sweep.js";
import { makeDeps, type TestClock } from "../../helpers/app.js";
import { seedTestCatalog } from "../../helpers/catalog.js";
import { resetDb, testDb } from "../../helpers/db.js";
import { createUserOnPlan } from "../../helpers/factories.js";

const start = new Date("2026-03-10T12:00:00Z");
const end = new Date("2027-03-10T12:00:00Z");

describe("monthly credits on a yearly plan", () => {
  let deps: Deps;
  let clock: TestClock;
  let userId: string;

  const grants = () =>
    testDb(T.creditGrants).where("user_id", userId).orderBy("starts_at");

  beforeEach(async () => {
    await resetDb();
    await seedTestCatalog(testDb);
    ({ deps, clock } = makeDeps());
    clock.set(start);
    ({ userId } = await createUserOnPlan(deps, {
      planName: "pro_yearly",
      periodStart: start,
      periodEnd: end,
    }));
  });

  it("grants only the first month when the plan opens", async () => {
    const rows = await grants();
    expect(rows).toHaveLength(1);
    expect(rows[0].total).toBe(2000);
    expect(rows[0].expires_at.getTime()).toBeLessThan(
      new Date("2026-04-11T00:00:00Z").getTime(),
    );
  });

  it("grants nothing during the first month", async () => {
    clock.set(new Date("2026-04-09T12:00:00Z"));
    expect((await runBillingSweep(deps)).monthlyGranted).toBe(0);
    expect(await grants()).toHaveLength(1);
  });

  it("grants a new month once, and a repeated sweep adds nothing", async () => {
    clock.set(new Date("2026-04-10T13:00:00Z"));
    expect((await runBillingSweep(deps)).monthlyGranted).toBe(1);
    expect((await runBillingSweep(deps)).monthlyGranted).toBe(0);
    const rows = await grants();
    expect(rows).toHaveLength(2);
    expect(rows[1]).toMatchObject({ kind: "plan", total: 2000 });
    expect(rows[1].starts_at).toEqual(new Date("2026-04-10T12:00:00Z"));
    expect(rows[1].expires_at.getTime()).toBeLessThan(
      new Date("2026-05-11T00:00:00Z").getTime(),
    );
    const ledger = await testDb(T.creditLedger)
      .where({ user_id: userId, type: "grant" })
      .count<{ count: string }[]>();
    expect(Number(ledger[0].count)).toBe(2);
  });

  it("unused credits of a month expire; the next month starts fresh", async () => {
    clock.set(new Date("2026-04-10T13:00:00Z"));
    await runBillingSweep(deps);
    const [first, second] = await grants();
    expect(first.expires_at.getTime()).toBeLessThan(
      second.expires_at.getTime(),
    );
    clock.set(new Date("2026-04-12T00:00:00Z"));
    const live = await testDb(T.creditGrants)
      .where("user_id", userId)
      .andWhere("expires_at", ">", clock.now());
    expect(live).toHaveLength(1);
    expect(live[0].id).toBe(second.id);
  });

  it("the last month ends with the period, and nothing is granted after it", async () => {
    clock.set(new Date("2027-02-10T13:00:00Z"));
    await runBillingSweep(deps);
    const rows = await grants();
    expect(rows).toHaveLength(2);
    expect(rows[1].starts_at).toEqual(new Date("2027-02-10T12:00:00Z"));
    expect(rows[1].expires_at.getTime()).toBeLessThanOrEqual(
      new Date("2027-03-10T13:00:00Z").getTime(),
    );
    clock.set(new Date("2027-03-11T00:00:00Z"));
    expect((await runBillingSweep(deps)).monthlyGranted).toBe(0);
  });

  it("does not touch monthly plans", async () => {
    const other = await createUserOnPlan(deps, {
      planName: "pro_monthly",
      periodStart: start,
      periodEnd: new Date("2026-04-10T12:00:00Z"),
    });
    clock.set(new Date("2026-04-10T13:00:00Z"));
    await runBillingSweep(deps);
    const rows = await testDb(T.creditGrants).where("user_id", other.userId);
    expect(rows).toHaveLength(1);
  });
});
