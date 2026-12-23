import type { Knex } from "knex";

/**
 * The day a job's content is wiped, set when the job is made (so changing the default later does not move it). Only
 * jobs with content nobody needs after a while have one: the prompt jobs, whose brief and written text are the
 * user's own words. An image or a video is never given one.
 */
export async function up(knex: Knex): Promise<void> {
  await knex.raw(
    "ALTER TABLE app.jobs ADD COLUMN scrub_after timestamptz NULL",
  );
  // Only the rows waiting to be wiped, so the daily look for due ones stays small however many jobs there are.
  await knex.raw(
    "CREATE INDEX jobs_scrub_after ON app.jobs (scrub_after) WHERE scrub_after IS NOT NULL",
  );
  // Prompt jobs made before this get the 30 days the default gives a new one.
  await knex.raw(`
    UPDATE app.jobs
    SET scrub_after = created_at + interval '30 days'
    WHERE model_key LIKE 'marketingPrompt\\_%'
      AND (outputs IS NOT NULL OR provider_output IS NOT NULL OR input <> '{}'::jsonb)`);
}

export async function down(knex: Knex): Promise<void> {
  await knex.raw("DROP INDEX app.jobs_scrub_after");
  await knex.raw("ALTER TABLE app.jobs DROP COLUMN scrub_after");
}
