import type { Knex } from "knex";
import type { JobRow, JobStatus } from "../rows.js";
import { ACTIVE_JOB_STATUSES } from "../rows.js";
import {
  cursorAtSql,
  type PageCursor,
  type WithCursorAt,
} from "../../services/jobs/cursor.js";
import { T } from "../tables.js";

type Db = Knex | Knex.Transaction;

export type NewJob = {
  user_id: string;
  model_key: string;
  input: unknown;
  upload_ids: string[];
  credit_cost: number;
  idempotency_key: string;
  request_hash: string;
  project_id: string | null;
  /** When the content is wiped; leave it out for a job that is kept. */
  scrub_after?: Date | null;
  now: Date;
};

/** Returns null when (user_id, idempotency_key) already exists. */
export async function insertJob(trx: Db, j: NewJob): Promise<JobRow | null> {
  const { now, input, ...fields } = j;
  const rows: JobRow[] = await trx(T.jobs)
    .insert({
      ...fields,
      input: JSON.stringify(input),
      status: "queued",
      created_at: now,
      updated_at: now,
    })
    .onConflict(["user_id", "idempotency_key"])
    .ignore()
    .returning("*");
  return rows[0] ?? null;
}

export async function getJobByIdempotencyKey(
  db: Db,
  userId: string,
  key: string,
): Promise<JobRow | null> {
  return (
    (await db(T.jobs)
      .where({ user_id: userId, idempotency_key: key })
      .first()) ?? null
  );
}

export async function getJob(db: Db, id: string): Promise<JobRow | null> {
  return (await db(T.jobs).where("id", id).first()) ?? null;
}

export async function getUserJob(
  db: Db,
  userId: string,
  id: string,
): Promise<JobRow | null> {
  return (await db(T.jobs).where({ id, user_id: userId }).first()) ?? null;
}

/**
 * One page of a user's jobs, newest first unless `order` is "asc". `before` is
 * the last row of the previous page.
 */
export async function listUserJobs(
  db: Db,
  userId: string,
  p: {
    limit: number;
    before?: PageCursor;
    projectId?: string;
    /** Only jobs of these models, for example every image model. */
    modelKeys?: readonly string[];
    order?: "asc" | "desc";
    /** Only jobs created at or after this time. */
    since?: Date;
    /** Only jobs in a project of this type. */
    projectType?: string;
  },
): Promise<WithCursorAt<JobRow>[]> {
  const order = p.order ?? "desc";
  const query = db(T.jobs)
    .select(`${T.jobs}.*`, db.raw(cursorAtSql(`${T.jobs}.created_at`)))
    .where(`${T.jobs}.user_id`, userId)
    // A wiped job has nothing left to show.
    .whereNull(`${T.jobs}.scrubbed_at`)
    .orderBy([
      { column: `${T.jobs}.created_at`, order },
      { column: `${T.jobs}.id`, order },
    ])
    .limit(p.limit);
  if (p.projectId) query.where(`${T.jobs}.project_id`, p.projectId);
  if (p.modelKeys) query.whereIn(`${T.jobs}.model_key`, p.modelKeys);
  if (p.since) query.where(`${T.jobs}.created_at`, ">=", p.since);
  if (p.projectType) {
    query
      .join(T.projects, `${T.projects}.id`, `${T.jobs}.project_id`)
      .where(`${T.projects}.type`, p.projectType);
  }
  if (p.before) {
    const op = order === "asc" ? ">" : "<";
    query.whereRaw(
      `(${T.jobs}.created_at, ${T.jobs}.id) ${op} (?::timestamptz, ?)`,
      [p.before.at, p.before.id],
    );
  }
  return query;
}

export async function getJobByFalRequestId(
  db: Db,
  requestId: string,
): Promise<JobRow | null> {
  return (await db(T.jobs).where("fal_request_id", requestId).first()) ?? null;
}

/** Compare-and-set: links a request to a job still `submitting` without one. */
export async function linkFalRequest(
  db: Db,
  jobId: string,
  requestId: string,
  now: Date,
): Promise<JobRow | null> {
  const rows: JobRow[] = await db(T.jobs)
    .where({ id: jobId, status: "submitting" })
    .whereNull("fal_request_id")
    .update({
      status: "submitted",
      fal_request_id: requestId,
      submitted_at: now,
      lease_expires_at: null,
      updated_at: now,
    })
    .returning("*");
  return rows[0] ?? null;
}

export async function countActiveJobs(db: Db, userId: string): Promise<number> {
  const r = await db(T.jobs)
    .where("user_id", userId)
    .whereIn("status", ACTIVE_JOB_STATUSES)
    .count({ n: "*" })
    .first();
  return Number(r?.n ?? 0);
}

/** Compare-and-set on status; always sets updated_at. Null when not applied. */
export async function transitionJob(
  db: Db,
  id: string,
  from: JobStatus[],
  patch: Partial<JobRow> & { status: JobStatus },
  now: Date,
): Promise<JobRow | null> {
  const values: Record<string, unknown> = { ...patch, updated_at: now };
  if (patch.outputs !== undefined && patch.outputs !== null) {
    values.outputs = JSON.stringify(patch.outputs);
  }
  if (patch.provider_output !== undefined && patch.provider_output !== null) {
    values.provider_output = JSON.stringify(patch.provider_output);
  }
  const rows: JobRow[] = await db(T.jobs)
    .where("id", id)
    .whereIn("status", from)
    .update(values)
    .returning("*");
  return rows[0] ?? null;
}

export async function claimJob(
  db: Db,
  id: string,
  p: {
    from: JobStatus;
    orExpiredLease: JobStatus;
    to: JobStatus;
    leaseUntil: Date;
    now: Date;
    incrementAttempts: boolean;
  },
): Promise<JobRow | null> {
  const update: Record<string, unknown> = {
    status: p.to,
    lease_expires_at: p.leaseUntil,
    updated_at: p.now,
  };
  if (p.incrementAttempts) update.attempts = db.raw("attempts + 1");
  const rows: JobRow[] = await db(T.jobs)
    .where("id", id)
    .andWhere((q) =>
      q
        .where("status", p.from)
        .orWhere((q2) =>
          q2
            .where("status", p.orExpiredLease)
            .andWhere("lease_expires_at", "<", p.now),
        ),
    )
    .update(update)
    .returning("*");
  return rows[0] ?? null;
}

/** Oldest first; each bound is exclusive and only applied when given. */
export async function listJobsForReconcile(
  db: Db,
  p: {
    status: JobStatus;
    updatedBefore?: Date;
    leaseExpiredBefore?: Date;
    submittedBefore?: Date;
    limit: number;
  },
): Promise<JobRow[]> {
  const q = db(T.jobs).where("status", p.status);
  if (p.updatedBefore) q.where("updated_at", "<", p.updatedBefore);
  if (p.leaseExpiredBefore)
    q.where("lease_expires_at", "<", p.leaseExpiredBefore);
  if (p.submittedBefore) {
    // Age by submission (updated_at when never stamped), oldest first.
    q.whereRaw("COALESCE(submitted_at, updated_at) < ?", [p.submittedBefore]);
    q.orderByRaw("COALESCE(submitted_at, updated_at) ASC");
  } else {
    q.orderBy("updated_at", "asc");
  }
  return q.orderBy("id", "asc").limit(p.limit);
}

/** Marks a still-submitted job as just polled so the poll window rotates. */
export async function touchSubmittedJob(
  db: Db,
  id: string,
  now: Date,
): Promise<void> {
  await db(T.jobs)
    .where({ id, status: "submitted" })
    .update({ updated_at: now });
}

/**
 * Finished jobs whose wipe date has come. A job that is still running waits, whatever its date, so the text a poll is
 * about to read is not taken away.
 */
export async function listJobsToScrub(
  db: Db,
  p: { now: Date; limit: number },
): Promise<Pick<JobRow, "id" | "outputs">[]> {
  return db(T.jobs)
    .select("id", "outputs")
    .whereNotNull("scrub_after")
    .where("scrub_after", "<=", p.now)
    .whereIn("status", ["completed", "failed"])
    .orderBy("scrub_after", "asc")
    .limit(p.limit);
}

/**
 * Clears what a job holds of the user's content, and its wipe date so it is not found again. The row stays: the
 * credit allocations and the ledger point at it, and they are the billing record.
 */
export async function scrubJobs(
  db: Db,
  ids: string[],
  now: Date,
): Promise<void> {
  if (ids.length === 0) return;
  await db(T.jobs)
    .whereIn("id", ids)
    .update({
      input: "{}",
      upload_ids: db.raw("'{}'::uuid[]"),
      outputs: null,
      provider_output: null,
      scrub_after: null,
      scrubbed_at: now,
    });
}
