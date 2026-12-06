import type { Knex } from "knex";

/**
 * Display-only: the crossed-out "was" price shown next to a plan's amount.
 * Never billed, never sent to Paddle. Null means no strikethrough is shown.
 */
export async function up(knex: Knex): Promise<void> {
  await knex.raw(`
    ALTER TABLE app.plans
    ADD COLUMN compare_at_amount numeric(12,2) NULL CHECK (compare_at_amount >= 0)
  `);
}

export async function down(knex: Knex): Promise<void> {
  await knex.raw(`ALTER TABLE app.plans DROP COLUMN compare_at_amount`);
}
