import { listJobsToScrub, scrubJobs } from "../../db/repositories/jobs.repo.js";
import type { JobOutput } from "../../db/rows.js";
import type { Deps } from "../../deps.js";

const BATCH = 200;

export type CleanupCounts = { scrubbed: number; filesRemoved: number };

/**
 * Wipes the content of finished jobs whose date has come (each job carries its own, from the retention the request gave
 * or the server's default for its kind): the input and anything written in the row, and the output files in storage.
 * Only a job that was given a date is touched; an image or a video has one only when someone asked for it. The row stays, because the credit allocations and the ledger point at it. A failure is logged and the next
 * run goes on, since the rows are only cleared after their files are gone.
 */
export async function cleanExpiredJobs(deps: Deps): Promise<CleanupCounts> {
  const counts: CleanupCounts = { scrubbed: 0, filesRemoved: 0 };
  const now = deps.clock.now();
  try {
    const rows = await listJobsToScrub(deps.db, {
      now,
      limit: BATCH,
    });
    const byBucket = new Map<string, string[]>();
    for (const row of rows) {
      for (const output of (row.outputs ?? []) as JobOutput[]) {
        byBucket.set(output.bucket, [
          ...(byBucket.get(output.bucket) ?? []),
          output.path,
        ]);
      }
    }
    for (const [bucket, paths] of byBucket) {
      await deps.storage.deleteObjects(bucket, paths);
      counts.filesRemoved += paths.length;
    }
    await scrubJobs(
      deps.db,
      rows.map((row) => row.id),
      now,
    );
    counts.scrubbed = rows.length;
  } catch (err) {
    deps.logger.error("Text job cleanup failed", { err });
  }
  return counts;
}
