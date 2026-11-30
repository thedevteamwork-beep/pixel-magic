import type { JobView } from "@/lib/api/types";
import type { SavedAd } from "@/types/marketing";

const NOT_STARTED = "This ad didn't start. Try again.";
const DEFAULT_RATIO = "9:16";

/** A saved ad; `sample` marks the stand-in ads shown in sample mode. */
export type AdInput = SavedAd & { sample?: boolean };

export type AdCard = {
  projectId: string;
  title: string;
  status: "running" | "done" | "failed";
  aspectRatio: string;
  videoUrl?: string;
  error?: string;
  ad: AdInput;
  job?: JobView;
};

/** True while a job has not finished or failed. */
export function isRunningJob(job: JobView | undefined): boolean {
  return !!job && job.status !== "completed" && job.status !== "failed";
}

function cardFor(ad: AdInput, job: JobView | undefined): AdCard {
  const card: AdCard = {
    projectId: ad.projectId,
    title: ad.title,
    status: "failed",
    aspectRatio: ad.data.aspectRatio ?? DEFAULT_RATIO,
    ad,
  };
  if (!job) return { ...card, error: NOT_STARTED };
  if (isRunningJob(job)) return { ...card, status: "running", job };
  if (job.status === "completed") return { ...card, status: "done", videoUrl: job.outputs[0]?.url, job };
  return { ...card, error: job.error?.message || NOT_STARTED, job };
}

/** One card per ad, newest first, from the ads and their latest job (keyed by project id). */
export function adCards(ads: AdInput[], jobs: ReadonlyMap<string, JobView>): AdCard[] {
  return [...ads]
    .sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt))
    .map((ad) => cardFor(ad, jobs.get(ad.projectId)));
}

/** The ids of the jobs still running, to poll. */
export function adPollIds(cards: AdCard[]): string[] {
  return cards.flatMap((card) => (card.status === "running" && card.job ? [card.job.jobId] : []));
}
