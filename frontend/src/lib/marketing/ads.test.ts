import { describe, expect, it } from "vitest";
import type { JobStatus, JobView } from "@/lib/api/types";
import type { SavedAd } from "@/types/marketing";
import { RESUME_WINDOW_MS, adCards, adPollIds, isResumable, isRunningJob, settingsOfAd, withResuming } from "./ads";

const ad = (projectId: string, createdAt: string, aspectRatio = "9:16"): SavedAd => ({
  projectId,
  title: `Ad ${projectId}`,
  createdAt,
  data: {
    productProjectId: "p",
    productUploadId: "u",
    referenceUploadIds: [],
    userPrompt: "a prompt",
    model: "m",
    aspectRatio,
  },
});

const job = (projectId: string, status: JobStatus, extra: Partial<JobView> = {}): JobView => ({
  jobId: `job-${projectId}`,
  projectId,
  status,
  model: "m",
  input: {},
  creditCost: 1,
  createdAt: "2026-01-01T00:00:00Z",
  completedAt: null,
  outputs: [],
  ...extra,
});

describe("adCards", () => {
  it("makes a running card with the ad's aspect ratio for a running job", () => {
    const [card] = adCards([ad("a", "2026-01-01", "16:9")], new Map([["a", job("a", "submitted")]]));
    expect(card).toMatchObject({ projectId: "a", status: "running", aspectRatio: "16:9", title: "Ad a" });
    expect(card.videoUrl).toBeUndefined();
  });

  it("treats queued, submitting and finalizing as running", () => {
    for (const status of ["queued", "submitting", "finalizing"] as const) {
      expect(isRunningJob(job("a", status))).toBe(true);
    }
    expect(isRunningJob(job("a", "completed"))).toBe(false);
    expect(isRunningJob(undefined)).toBe(false);
  });

  it("makes a done card with the video url for a completed job", () => {
    const done = job("a", "completed", { outputs: [{ index: 0, mimeType: "video/mp4", url: "https://x/v.mp4" }] });
    const [card] = adCards([ad("a", "2026-01-01")], new Map([["a", done]]));
    expect(card).toMatchObject({ status: "done", videoUrl: "https://x/v.mp4" });
  });

  it("makes a failed card with the job's message", () => {
    const failed = job("a", "failed", { error: { code: "x", message: "Blocked by safety." } });
    const [card] = adCards([ad("a", "2026-01-01")], new Map([["a", failed]]));
    expect(card).toMatchObject({ status: "failed", error: "Blocked by safety." });
  });

  it("makes a failed card when the ad has no job", () => {
    const [card] = adCards([ad("a", "2026-01-01")], new Map());
    expect(card).toMatchObject({ status: "failed", error: "This ad didn't start. Try again." });
    expect(card.job).toBeUndefined();
  });

  it("orders newest first", () => {
    const cards = adCards([ad("old", "2026-01-01"), ad("new", "2026-03-01"), ad("mid", "2026-02-01")], new Map());
    expect(cards.map((c) => c.projectId)).toEqual(["new", "mid", "old"]);
  });
});

describe("adPollIds", () => {
  it("lists the job ids still running", () => {
    const jobs = new Map([
      ["a", job("a", "queued")],
      ["b", job("b", "completed")],
    ]);
    const cards = adCards([ad("a", "2026-01-02"), ad("b", "2026-01-01"), ad("c", "2026-01-03")], jobs);
    expect(adPollIds(cards)).toEqual(["job-a"]);
  });
});

describe("picking an ad up again", () => {
  const NOW = Date.parse("2026-06-10T12:00:00Z");
  const withPrompt = (createdAt: string, extra: Partial<SavedAd["data"]> = {}): SavedAd => {
    const saved = ad("p1", createdAt);
    return { ...saved, data: { ...saved.data, promptJobId: "prompt-1", ...extra } };
  };
  const cardOf = (saved: SavedAd, j?: JobView) => adCards([saved], new Map(j ? [[saved.projectId, j]] : []))[0];

  it("an ad saved a little while ago, with a prompt job and no video job, can be picked up", () => {
    expect(isResumable(cardOf(withPrompt("2026-06-10T11:00:00Z")), NOW)).toBe(true);
  });

  it("an ad past the window is left as one that didn't start", () => {
    const old = new Date(NOW - RESUME_WINDOW_MS - 1000).toISOString();
    expect(isResumable(cardOf(withPrompt(old)), NOW)).toBe(false);
    const edge = new Date(NOW - RESUME_WINDOW_MS + 1000).toISOString();
    expect(isResumable(cardOf(withPrompt(edge)), NOW)).toBe(true);
  });

  it("needs a prompt job to pick up, and no video job yet", () => {
    expect(isResumable(cardOf(ad("p1", "2026-06-10T11:00:00Z")), NOW)).toBe(false);
    const saved = withPrompt("2026-06-10T11:00:00Z");
    expect(isResumable(cardOf(saved, job("p1", "queued")), NOW)).toBe(false);
    expect(isResumable(cardOf(saved, job("p1", "failed")), NOW)).toBe(false);
  });

  it("treats a date it can't read as too old", () => {
    expect(isResumable(cardOf(withPrompt("not a date")), NOW)).toBe(false);
  });

  it("gives back the settings the ad was made with", () => {
    const saved = withPrompt("2026-06-10T11:00:00Z", { duration: "8", resolution: "720p", audio: false });
    expect(settingsOfAd(saved)).toEqual({
      modelKey: "m",
      duration: "8",
      aspectRatio: "9:16",
      resolution: "720p",
      audio: false,
    });
    expect(settingsOfAd(withPrompt("2026-06-10T11:00:00Z"))).toEqual({
      modelKey: "m",
      duration: "",
      aspectRatio: "9:16",
    });
  });

  it("shows an ad being picked up as being made, not as failed", () => {
    const cards = adCards([withPrompt("2026-06-10T11:00:00Z")], new Map());
    expect(cards[0].status).toBe("failed");
    const [card] = withResuming(cards, new Set(["p1"]));
    expect(card.status).toBe("running");
    expect(card.error).toBeUndefined();
    expect(withResuming(cards, new Set())[0].status).toBe("failed");
  });
});
