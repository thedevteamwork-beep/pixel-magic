import type { JobView } from "@/lib/api/types";
import type { AdSettings, SavedAd } from "@/types/marketing";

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

/**
 * How long after an ad was saved its prompt can still be picked up. Past it the card stays as an ad that didn't start,
 * with a Retry, so an old ad never starts a video by itself long after the user stopped expecting it.
 */
export const RESUME_WINDOW_MS = 24 * 60 * 60 * 1000;

/** An ad that was saved and had its prompt started, but has no video job: the user left before it finished. */
export function isResumable(card: AdCard, now: number): boolean {
  if (card.job || !card.ad.data.promptJobId) return false;
  const saved = Date.parse(card.ad.createdAt);
  return Number.isFinite(saved) && now - saved < RESUME_WINDOW_MS;
}

/** The settings the ad was made with, to start its video the way it was asked for. */
export function settingsOfAd(ad: AdInput): AdSettings {
  const { data } = ad;
  const settings: AdSettings = {
    modelKey: data.model,
    duration: data.duration ?? "",
    aspectRatio: data.aspectRatio ?? DEFAULT_RATIO,
  };
  if (data.resolution) settings.resolution = data.resolution;
  if (data.audio !== undefined) settings.audio = data.audio;
  return settings;
}

/** `resuming` ads show as being made, not as failed, while their prompt is picked up. */
export function withResuming(cards: AdCard[], resuming: ReadonlySet<string>): AdCard[] {
  return cards.map((card) => (resuming.has(card.projectId) ? { ...card, status: "running", error: undefined } : card));
}
