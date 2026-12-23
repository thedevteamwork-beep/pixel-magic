import type { Knex } from "knex";

/**
 * When a job's content was wiped (see `scrub_after`). A job with a date here has no input, no text and no output
 * file left, so the lists leave it out instead of showing an empty card. Its row stays for the credit records.
 */
export async function up(knex: Knex): Promise<void> {
  await knex.raw(
    "ALTER TABLE app.jobs ADD COLUMN scrubbed_at timestamptz NULL",
  );
}

export async function down(knex: Knex): Promise<void> {
  await knex.raw("ALTER TABLE app.jobs DROP COLUMN scrubbed_at");
}
