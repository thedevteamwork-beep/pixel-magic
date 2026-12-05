import type { Knex } from "knex";

/**
 * A yearly plan gets one credit grant per month, so a subscription can have
 * several plan grants. They differ by `starts_at`; the same month can't be
 * granted twice.
 */
export async function up(knex: Knex): Promise<void> {
  await knex.raw("DROP INDEX app.credit_grants_subscription");
  await knex.raw(
    "CREATE UNIQUE INDEX credit_grants_subscription_start ON app.credit_grants (subscription_id, starts_at) WHERE subscription_id IS NOT NULL",
  );
}

export async function down(knex: Knex): Promise<void> {
  await knex.raw("DROP INDEX app.credit_grants_subscription_start");
  await knex.raw(
    "CREATE UNIQUE INDEX credit_grants_subscription ON app.credit_grants (subscription_id) WHERE subscription_id IS NOT NULL",
  );
}
