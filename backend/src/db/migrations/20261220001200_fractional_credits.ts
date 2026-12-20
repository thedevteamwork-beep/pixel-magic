import type { Knex } from "knex";

/** Every column that holds an amount of credits. */
const CREDIT_COLUMNS: Array<[table: string, column: string]> = [
  ["credit_grants", "total"],
  ["credit_grants", "used"],
  ["credit_grants", "reserved"],
  ["credit_allocations", "amount"],
  ["credit_ledger", "amount"],
  ["jobs", "credit_cost"],
];

/**
 * Credits can be halves: a job is priced up to the next 0.5. `double precision`
 * keeps the value a JS number when it is read, and every multiple of 0.5 is
 * exact in it, so sums and the `used + reserved <= total` check never drift.
 * The values already stored are whole, and stay as they are.
 */
export async function up(knex: Knex): Promise<void> {
  for (const [table, column] of CREDIT_COLUMNS) {
    await knex.raw(
      `ALTER TABLE app.${table} ALTER COLUMN ${column} TYPE double precision`,
    );
  }
}

/** Halves are rounded up to the next whole credit. */
export async function down(knex: Knex): Promise<void> {
  for (const [table, column] of CREDIT_COLUMNS) {
    await knex.raw(
      `ALTER TABLE app.${table} ALTER COLUMN ${column} TYPE int USING ceil(${column})::int`,
    );
  }
}
