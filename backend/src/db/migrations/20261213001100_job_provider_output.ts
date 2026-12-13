import type { Knex } from "knex";

/**
 * A Seedream request answers with the finished images, with no task to ask
 * about later. The answer is kept here until finalize copies the images out.
 * `fal_request_id` now holds whichever provider's request or task id.
 */
export async function up(knex: Knex): Promise<void> {
  await knex.raw("ALTER TABLE app.jobs ADD COLUMN provider_output jsonb NULL");
}

export async function down(knex: Knex): Promise<void> {
  await knex.raw("ALTER TABLE app.jobs DROP COLUMN provider_output");
}
