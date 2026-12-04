import type { Knex } from "knex";
import { secureTable } from "../migrationHelpers.js";

export async function up(knex: Knex): Promise<void> {
  await knex.raw(`
    CREATE TABLE app.marketing_requests (
      id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
      user_id uuid NOT NULL REFERENCES app.profiles (id),
      kind text NOT NULL CHECK (kind IN ('prompt', 'import')),
      created_at timestamptz NOT NULL
    )`);
  await knex.raw(
    "CREATE INDEX marketing_requests_user_kind_created_at ON app.marketing_requests (user_id, kind, created_at)",
  );
  await secureTable(knex, "app.marketing_requests");
}

export async function down(knex: Knex): Promise<void> {
  await knex.raw("DROP TABLE IF EXISTS app.marketing_requests");
}
