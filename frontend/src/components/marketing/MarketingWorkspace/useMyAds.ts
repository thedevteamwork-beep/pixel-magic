import { useCallback, useEffect, useMemo, useRef, useState, type Dispatch } from "react";
import { api } from "@/lib/api/client";
import type { JobList, JobView } from "@/lib/api/types";
import { downloadFile } from "@/lib/download";
import { messageForError } from "@/lib/generate/messages";
import { adCards, adPollIds, isResumable, settingsOfAd, withResuming, type AdCard } from "@/lib/marketing/ads";
import { adFromView, adJobInput, createAdJob, listMarketing } from "@/lib/marketing/api";
import { composerFromAd, type ComposerState } from "@/lib/marketing/composer";
import { adUploadIds } from "@/lib/marketing/generate";
import { notifyCreditsChanged } from "@/lib/balance";
import { pollJob } from "@/lib/generate/pollJob";
import { useMarketing, type Action, type MarketingAd, type State } from "../MarketingContext";
import type { SavedAd } from "@/types/marketing";

const POLL_MS = 4000;
const PROMPT_POLL_MS = 2000;
const LOAD_FAILED = "Couldn't load your ads. Try again.";

/** Loads the user's saved ads and their jobs, polls running jobs, and gives My ads its cards and actions. */
export function useMyAds(
  state: State,
  dispatch: Dispatch<Action>,
  removeLater: (id: string, text: string) => void,
  retryAd: (ad: SavedAd, prompt?: string) => Promise<void>,
  openInputs: () => void,
) {
  const { sample, ads, hidden, products, avatars, models, modelsStatus } = state;
  const { ensureAssets } = useMarketing();
  const [jobs, setJobs] = useState<ReadonlyMap<string, JobView>>(new Map());
  const [loading, setLoading] = useState(!sample);
  const [error, setError] = useState<string | null>(null);
  const [cursor, setCursor] = useState<string | null>(null);
  const alive = useRef(true);
  const retryComposer = useRef<{ composer: ComposerState; ad: SavedAd; prompt?: string } | null>(null);

  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
    };
  }, []);

  /** One page of ads and their jobs. */
  const load = useCallback(
    async (from?: string) => {
      setLoading(true);
      setError(null);
      try {
        const page = await listMarketing(api, "marketing-ad", from);
        const loaded: MarketingAd[] = page.projects.flatMap((v) => adFromView(v) ?? []);
        const jobsPage = await api.get<JobList>("/v1/jobs?projectType=marketing-ad&limit=50&order=desc");
        const latestByProject = new Map<string, JobView>();
        for (const job of jobsPage.jobs) {
          if (job.projectId && !latestByProject.has(job.projectId)) latestByProject.set(job.projectId, job);
        }
        if (!alive.current) return;
        setJobs((prev) => {
          const next = new Map(prev);
          for (const ad of loaded) {
            const job = latestByProject.get(ad.projectId);
            if (job) next.set(ad.projectId, job);
          }
          return next;
        });
        dispatch({ type: "ads-loaded", ads: loaded });
        setCursor(page.nextCursor);
      } catch (e) {
        if (alive.current) setError(messageForError(e) || LOAD_FAILED);
      } finally {
        if (alive.current) setLoading(false);
      }
    },
    [dispatch],
  );

  useEffect(() => {
    if (sample) return;
    // Deferred, so the loading flags are not set inside the effect body.
    const timer = setTimeout(() => void load(), 0);
    return () => clearTimeout(timer);
  }, [sample, load]);

  const visible = useMemo(() => ads.filter((ad) => !hidden.includes(ad.projectId)), [ads, hidden]);
  const loadedCards = useMemo(() => {
    // An ad made here carries its own job; a polled one replaces it when it is that same job.
    const merged = new Map(jobs);
    for (const ad of visible) {
      if (ad.job && merged.get(ad.projectId)?.jobId !== ad.job.jobId) merged.set(ad.projectId, ad.job);
    }
    return adCards(visible, merged);
  }, [visible, jobs]);

  // Ads the user left before their prompt was written. Coming back picks each one up where it stopped: it waits for
  // the prompt job, then starts the video. Ads being picked up show as being made, not as failed.
  const [resuming, setResuming] = useState<ReadonlySet<string>>(new Set());
  const tried = useRef(new Set<string>());
  const stop = useRef<AbortController | null>(null);
  const modelsRef = useRef(models);
  useEffect(() => {
    modelsRef.current = models;
  });
  useEffect(() => {
    // A new visit starts afresh: whatever was stopped when the studio closed is picked up again.
    stop.current = new AbortController();
    const asked = tried.current;
    return () => {
      stop.current?.abort();
      asked.clear();
    };
  }, []);

  const resumeAd = useCallback(
    async (card: AdCard, signal: AbortSignal) => {
      const { ad } = card;
      const promptJobId = ad.data.promptJobId;
      const model = modelsRef.current.find((item) => item.key === ad.data.model);
      if (!promptJobId || !model) return;
      setResuming((now) => new Set(now).add(ad.projectId));
      try {
        const written = await pollJob(promptJobId, {
          get: (path, opts) => api.get<JobView>(path, opts),
          intervalMs: PROMPT_POLL_MS,
          signal,
        });
        if (!written.text) return;
        const input = adJobInput(model, {
          prompt: written.text,
          uploadIds: adUploadIds(ad.data),
          settings: settingsOfAd(ad),
        });
        // One key per ad, so two tabs picking it up start one video.
        const job = await createAdJob(api, {
          model,
          projectId: ad.projectId,
          input,
          idempotencyKey: `resume-${ad.projectId}`,
        });
        if (signal.aborted) return;
        dispatch({ type: "ad-job", projectId: ad.projectId, job });
        notifyCreditsChanged();
      } catch {
        // The prompt failed, is gone, or credits ran out: the card stays an ad that didn't start, with its Retry.
      } finally {
        if (alive.current) {
          setResuming((now) => {
            const next = new Set(now);
            next.delete(ad.projectId);
            return next;
          });
        }
      }
    },
    [dispatch],
  );

  useEffect(() => {
    if (sample || modelsStatus !== "ready") return;
    // Deferred, so the pick-up's own state changes are not made inside the effect body.
    const timer = setTimeout(() => {
      const signal = stop.current?.signal;
      if (!signal || signal.aborted) return;
      const now = Date.now();
      for (const card of loadedCards) {
        if (!isResumable(card, now) || tried.current.has(card.projectId)) continue;
        tried.current.add(card.projectId);
        void resumeAd(card, signal);
      }
    }, 0);
    return () => clearTimeout(timer);
  }, [sample, modelsStatus, loadedCards, resumeAd]);

  const cards = useMemo(() => withResuming(loadedCards, resuming), [loadedCards, resuming]);

  const pollKey = sample ? "" : adPollIds(cards).join(",");
  useEffect(() => {
    if (!pollKey) return;
    const timer = setInterval(() => {
      for (const id of pollKey.split(",")) {
        api.get<JobView>(`/v1/jobs/${encodeURIComponent(id)}`).then(
          (job) => {
            if (alive.current && job.projectId) setJobs((prev) => new Map(prev).set(job.projectId as string, job));
          },
          () => undefined,
        );
      }
    }, POLL_MS);
    return () => clearInterval(timer);
  }, [pollKey]);

  // Putting an ad back in the composer needs the saved products and avatars, for its own product tile and avatar
  // image. The pickers load them when they open, which may not have happened, so they are asked for first and read
  // after the wait. The composer is on this tab too, so the user stays with their ads.
  const saved = useRef({ products, avatars });
  useEffect(() => {
    saved.current = { products, avatars };
  });

  const restore = useCallback(
    async (card: AdCard, before?: (composer: ComposerState) => void) => {
      await ensureAssets().catch(() => undefined);
      const assets = saved.current;
      const product = assets.products.find((p) => p.projectId === card.ad.data.productProjectId);
      const composer = composerFromAd(card.ad, product, assets.avatars);
      before?.(composer);
      dispatch({ type: "composer", composer });
      openInputs();
    },
    [dispatch, ensureAssets, openInputs],
  );

  const reuse = useCallback((card: AdCard) => void restore(card), [restore]);
  // The composer is marked for Generate before it is dispatched, so the effect below sees it on the next render.
  const retry = useCallback(
    (card: AdCard) =>
      void restore(card, (composer) => {
        const prompt = card.job?.input.prompt;
        retryComposer.current = {
          composer,
          ad: card.ad,
          ...(typeof prompt === "string" ? { prompt } : {}),
        };
      }),
    [restore],
  );

  // Retry: Generate runs once the restored composer is the studio's current one.
  const { composer } = state;
  useEffect(() => {
    const pending = retryComposer.current;
    if (!pending || pending.composer !== composer) return;
    retryComposer.current = null;
    setTimeout(() => void retryAd(pending.ad, pending.prompt), 0);
  }, [composer, retryAd]);

  const remove = useCallback((card: AdCard) => removeLater(card.projectId, "Ad removed."), [removeLater]);
  const download = useCallback(
    (card: AdCard) => card.videoUrl && void downloadFile(card.videoUrl, `${card.title || "ad"}.mp4`),
    [],
  );

  return {
    cards,
    count: visible.length,
    loading,
    error,
    hasMore: cursor !== null,
    loadMore: () => cursor && void load(cursor),
    retryLoad: () => void load(cursor ?? undefined),
    reuse,
    retry,
    remove,
    download,
  };
}
