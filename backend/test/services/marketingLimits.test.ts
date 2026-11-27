import { beforeEach, describe, expect, it } from "vitest";
import { AppError } from "../../src/lib/errors.js";
import { useMarketingAllowance } from "../../src/services/marketing/limits.js";
import { makeDeps } from "../helpers/app.js";
import { resetDb, testDb } from "../helpers/db.js";
import { insertProfile } from "../helpers/factories.js";

describe("marketing request limit", () => {
  let userId: string;
  beforeEach(async () => {
    await resetDb();
    userId = await insertProfile(testDb);
  });

  function make() {
    const h = makeDeps();
    h.deps.config = {
      ...h.deps.config,
      MARKETING_PROMPTS_PER_HOUR: 2,
      MARKETING_IMPORTS_PER_HOUR: 2,
    };
    return h;
  }

  async function failure(p: Promise<unknown>): Promise<unknown> {
    return p.then(
      () => null,
      (e: unknown) => e,
    );
  }

  it("rejects the call over the limit with 429 RATE_LIMITED", async () => {
    const { deps } = make();
    await useMarketingAllowance(deps, userId, "prompt");
    await useMarketingAllowance(deps, userId, "prompt");
    const err = await failure(useMarketingAllowance(deps, userId, "prompt"));
    expect(err).toBeInstanceOf(AppError);
    expect((err as AppError).status).toBe(429);
    expect((err as AppError).code).toBe("RATE_LIMITED");
  });

  it("allows again after an hour", async () => {
    const { deps, clock } = make();
    await useMarketingAllowance(deps, userId, "prompt");
    await useMarketingAllowance(deps, userId, "prompt");
    clock.advance(60 * 60_000 + 1);
    await expect(
      useMarketingAllowance(deps, userId, "prompt"),
    ).resolves.toBeUndefined();
  });

  it("counts prompt and import separately", async () => {
    const { deps } = make();
    await useMarketingAllowance(deps, userId, "prompt");
    await useMarketingAllowance(deps, userId, "prompt");
    await expect(
      useMarketingAllowance(deps, userId, "import"),
    ).resolves.toBeUndefined();
  });

  it("does not affect another user", async () => {
    const { deps } = make();
    const other = await insertProfile(testDb);
    await useMarketingAllowance(deps, userId, "prompt");
    await useMarketingAllowance(deps, userId, "prompt");
    await expect(
      useMarketingAllowance(deps, other, "prompt"),
    ).resolves.toBeUndefined();
  });
});
