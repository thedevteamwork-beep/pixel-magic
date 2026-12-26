import type { Knex } from "knex";
import * as appSchema from "./20261101000100_app_schema.js";
import * as catalog from "./20261101000200_catalog.js";
import * as purchases from "./20261101000300_purchases.js";
import * as generation from "./20261101000400_generation.js";
import * as credits from "./20261101000500_credits.js";
import * as generationConstraints from "./20261103000600_generation_constraints.js";
import * as projects from "./20261114000700_projects.js";
import * as marketingRequests from "./20261127000800_marketing_requests.js";
import * as monthlyPlanGrants from "./20261205000900_monthly_plan_grants.js";
import * as planCompareAtAmount from "./20261207001000_plan_compare_at_amount.js";
import * as jobProviderOutput from "./20261213001100_job_provider_output.js";
import * as fractionalCredits from "./20261220001200_fractional_credits.js";
import * as jobScrubAfter from "./20261221001300_job_scrub_after.js";
import * as jobScrubbedAt from "./20261221001400_job_scrubbed_at.js";
import * as studioProjects from "./20261226000100_studio_projects.js";

export interface MigrationEntry {
  name: string;
  up: (knex: Knex) => Promise<void>;
  down: (knex: Knex) => Promise<void>;
}

/** Static, ordered list: works identically under tsx, vitest and compiled dist. */
export const migrations: readonly MigrationEntry[] = [
  { name: "20261101000100_app_schema", ...appSchema },
  { name: "20261101000200_catalog", ...catalog },
  { name: "20261101000300_purchases", ...purchases },
  { name: "20261101000400_generation", ...generation },
  { name: "20261101000500_credits", ...credits },
  { name: "20261103000600_generation_constraints", ...generationConstraints },
  { name: "20261114000700_projects", ...projects },
  { name: "20261127000800_marketing_requests", ...marketingRequests },
  { name: "20261205000900_monthly_plan_grants", ...monthlyPlanGrants },
  { name: "20261207001000_plan_compare_at_amount", ...planCompareAtAmount },
  { name: "20261213001100_job_provider_output", ...jobProviderOutput },
  { name: "20261220001200_fractional_credits", ...fractionalCredits },
  { name: "20261221001300_job_scrub_after", ...jobScrubAfter },
  { name: "20261221001400_job_scrubbed_at", ...jobScrubbedAt },
  { name: "20261226000100_studio_projects", ...studioProjects },
];
