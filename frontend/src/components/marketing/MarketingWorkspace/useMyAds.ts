import { useCallback, useEffect, useMemo, useRef, useState, type Dispatch } from "react";
import { api } from "@/lib/api/client";
import type { JobView } from "@/lib/api/types";
import { listProjectJobs } from "@/lib/ai-influencer/projects";
import { downloadFile } from "@/lib/download";
import { messageForError } from "@/lib/generate/messages";
import { adCards, adPollIds, type AdCard } from "@/lib/marketing/ads";
import { adFromView, listMarketing } from "@/lib/marketing/api";
import { composerFromAd } from "@/lib/marketing/composer";
import type { Action, MarketingAd, State } from "../MarketingContext";

const POLL_MS = 4000;
const LOAD_FAILED = "Couldn't load your ads. Try again.";

/** Loads the user's saved ads and their jobs, polls running jobs, and gives My ads its cards and actions. */
export function useMyAds(
  state: State,
  dispatch: Dispatch<Action>,
  removeLater: (id: string, text: string) => void,
  generate: () => Promise<void>,
) {
  const { sample, ads, hidden, products, avatars } = state;
  const [jobs, setJobs] = useState<ReadonlyMap<string, JobView>>(new Map());
  const [loading, setLoading] = useState(!sample);
  const [error, setError] = useState<string | null>(null);
  const [cursor, setCursor] = useState<string | null>(null);
  const alive = useRef(true);
  const retryComposer = useRef<unknown>(null);

  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
    };
  }, []);

  /** One page of ads, then each one's latest job in parallel. */
  const load = useCallback(
    async (from?: string) => {
      setLoading(true);
      setError(null);
      try {
        const page = await listMarketing(api, "marketing-ad", from);
        const loaded: MarketingAd[] = page.projects.flatMap((v) => adFromView(v) ?? []);
        const lists = await Promise.all(
          loaded.map((ad) => listProjectJobs(api, ad.projectId).then((l) => [ad.projectId, l.jobs[0]] as const)),
        );
        if (!alive.current) return;
        setJobs((prev) => {
          const next = new Map(prev);
          for (const [id, job] of lists) if (job) next.set(id, job);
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
  const cards = useMemo(() => {
    // An ad made here carries its own job; a polled one replaces it when it is that same job.
    const merged = new Map(jobs);
    for (const ad of visible) {
      if (ad.job && merged.get(ad.projectId)?.jobId !== ad.job.jobId) merged.set(ad.projectId, ad.job);
    }
    return adCards(visible, merged);
  }, [visible, jobs]);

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

  const restore = useCallback(
    (card: AdCard) => {
      const product = products.find((p) => p.projectId === card.ad.data.productProjectId);
      const composer = composerFromAd(card.ad, product, avatars);
      dispatch({ type: "composer", composer });
      dispatch({ type: "view", view: "templates" });
      return composer;
    },
    [dispatch, products, avatars],
  );

  const reuse = useCallback((card: AdCard) => void restore(card), [restore]);
  const retry = useCallback(
    (card: AdCard) => {
      retryComposer.current = restore(card);
    },
    [restore],
  );

  // Retry: Generate runs once the restored composer is the studio's current one.
  const { composer } = state;
  useEffect(() => {
    if (!retryComposer.current || retryComposer.current !== composer) return;
    retryComposer.current = null;
    setTimeout(() => void generate(), 0);
  }, [composer, generate]);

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
