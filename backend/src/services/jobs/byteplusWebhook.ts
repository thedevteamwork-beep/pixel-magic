import { z } from "zod";
import { isValidBytePlusWebhookToken } from "../../clients/byteplusWebhook.js";
import type { Deps } from "../../deps.js";
import { getJob } from "../../db/repositories/jobs.repo.js";

const uuid = z.string().uuid();

/**
 * BytePlus calls back when a Seedance task ends. The body is ignored: the
 * token in the URL proves the call is ours to act on, and finalize asks
 * BytePlus for the task's real state.
 */
export async function handleBytePlusCallback(
  deps: Deps,
  jobIdParam: string | undefined,
  token: string | undefined,
): Promise<200 | 401 | 503> {
  const jobId = uuid.safeParse(jobIdParam);
  if (
    !jobId.success ||
    !token ||
    !isValidBytePlusWebhookToken(deps.config, jobId.data, token)
  ) {
    return 401;
  }

  const job = await getJob(deps.db, jobId.data);
  if (!job || job.status === "completed" || job.status === "failed") return 200;
  if (job.status !== "submitted") {
    // The task id isn't saved yet; ask BytePlus to call again.
    return 503;
  }

  try {
    await deps.queue.enqueue("finalize", job.id, "0");
  } catch (err) {
    deps.logger.error("Failed to enqueue finalize task", {
      jobId: job.id,
      err,
    });
    return 503;
  }
  return 200;
}
