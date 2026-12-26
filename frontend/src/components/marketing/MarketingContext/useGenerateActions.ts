import { useCallback, useEffect, useMemo, useRef, type Dispatch } from "react";
import { api, newIdempotencyKey } from "@/lib/api/client";
import type { PublicModel } from "@/lib/api/types";
import { notifyCreditsChanged } from "@/lib/balance";
import { useOutOfCreditsAlert } from "@/lib/billing/useOutOfCreditsAlert";
import { isOutOfCredits } from "@/lib/generate/messages";
import {
  adaptAdPrompt,
  adJobInput,
  createAdJob,
  createMarketing,
  updateMarketing,
  writeAdPrompt,
} from "@/lib/marketing/api";
import { createLatest } from "@/lib/marketing/assets";
import { adBlocker, NO_VIDEO_MODELS, type Blocker } from "@/lib/marketing/blockers";
import { adData, needsAdapt, type ComposerState } from "@/lib/marketing/composer";
import {
  PROMPT_FAILED,
  adErrorMessage,
  adRequest,
  adTitle,
  adUploadIds,
  adaptBody,
  advertisementBody,
  briefFor,
  continueAttempt,
  keepAfterFailure,
  type AdAttempt,
} from "@/lib/marketing/generate";
import { SAMPLE_RENDER_MS, finishedSampleJob, sampleAdJob, sampleAdaptedPrompt } from "@/lib/marketing/samples";
import { uploadFromUrl } from "@/lib/media-library/files";
import type { AdAvatar, AdSettings, SavedAd } from "@/types/marketing";
import { ADAPT_DELAY_MS, NOTES_LIMIT, SAMPLE_ADAPT_MS } from "../constants";
import { sampleId } from "./useAssetActions";
import type { Action, Notice, State } from "./index";

const AVATAR_FAILED = "Couldn't use this avatar. Upload one instead.";
const TEMPLATE_AVATAR_BACK = "The template's avatar is back, with its prompt.";
const NOTES_REPLACED = "Your notes were replaced by the template's prompt.";
const ADAPT_FAILED = "Couldn't adapt the prompt to your product. Try again.";

/** What an automatic adapt was last run for: the applied template, the product and the avatar. */
type Trigger = { baseline: ComposerState["baseline"]; productId?: string; avatarUrl?: string };

type Adapt = {
  timer: ReturnType<typeof setTimeout> | null;
  call: AbortController | null;
  latest: ReturnType<typeof createLatest>;
  last: Trigger | null;
};

/**
 * A Recreate on its way to Generate: "apply" until the template is in the composer, "adapt" while its recipe is adapted
 * to the product, "edit" once the user's edit has been added to the prompt.
 */
type Recreation = {
  phase: "apply" | "adapt" | "edit";
  before: ComposerState["baseline"];
  edit: string;
  prompt?: string;
  /** Notes the user had typed, which the template's prompt replaced; Undo brings them back. */
  replacedNotes?: string;
};

/** The notes are the user's own typing: not empty, not the template's recipe and not its adapted text. */
function typedNotes(composer: ComposerState): string | undefined {
  const { userPrompt, baseline, lastAdapted } = composer;
  const typed = userPrompt.trim() !== "" && userPrompt !== baseline?.prompt && userPrompt !== lastAdapted;
  return typed ? userPrompt : undefined;
}

/** The template's character couldn't be copied into the user's uploads. */
class AvatarUploadError extends Error {
  constructor() {
    super(AVATAR_FAILED);
    this.name = "AvatarUploadError";
  }
}

function wait(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export function selectedModelOf(state: State): PublicModel | undefined {
  return state.models.find((m) => m.key === state.composer.settings.modelKey);
}

/** Why Generate and Review prompt can't run now, or null when they can. */
export function blockerOf(state: State): Blocker | null {
  return adBlocker({
    hasModel: Boolean(selectedModelOf(state)),
    hasProduct: Boolean(state.composer.product),
    productLoading: state.productLoading,
    avatarLoading: state.avatarBusy,
    adapting: state.adapting,
    writing: state.writing,
    promptTooLong: state.composer.userPrompt.length > NOTES_LIMIT,
  });
}

/**
 * The prompt and Generate actions: typing, model and settings, adapting a template to the product, Review prompt and
 * Generate. All are stable; they read the latest state from a ref.
 */
export function useGenerateActions(dispatch: Dispatch<Action>, state: State) {
  const alertOutOfCredits = useOutOfCreditsAlert();
  const current = useRef(state);
  const adapt = useRef<Adapt>({ timer: null, call: null, latest: createLatest(), last: null });
  const starting = useRef(false);
  /** The Generate on its way; aborted when the studio closes, which stops the ad prompt's poll. */
  const generating = useRef<{ call: AbortController | null }>({ call: null });
  const recreation = useRef<Recreation | null>(null);
  // The last Generate that didn't finish starting, so a Retry of the same request reuses what it made.
  const attempts = useRef<AdAttempt | null>(null);
  const sampleTimers = useRef(new Set<ReturnType<typeof setTimeout>>());
  // A notice's Retry runs the latest action through this, since a callback can't name itself.
  const retries = useRef<{ adapt: () => void; generate: (reviewed?: string) => void }>({
    adapt: () => undefined,
    generate: () => undefined,
  });
  type RetryAd = { ad: SavedAd; prompt?: string };

  useEffect(() => {
    current.current = state;
  });

  // Nothing keeps running once the studio closes.
  useEffect(() => {
    const a = adapt.current;
    const timers = sampleTimers.current;
    const running = generating.current;
    return () => {
      if (a.timer) clearTimeout(a.timer);
      a.call?.abort();
      running.call?.abort();
      a.latest.cancel();
      for (const timer of timers) clearTimeout(timer);
      timers.clear();
    };
  }, []);

  const notify = useCallback(
    (text: string, action?: Notice["action"]) => dispatch({ type: "notice", text, action }),
    [dispatch],
  );

  const stopAdapt = useCallback(() => {
    const a = adapt.current;
    if (a.timer) clearTimeout(a.timer);
    a.timer = null;
    a.call?.abort();
    a.call = null;
    a.latest.cancel();
    dispatch({ type: "adapting", busy: false });
  }, [dispatch]);

  /** Adapts the template's recipe to the product and avatar now. An automatic run stops if a hand edit came first. */
  const runAdapt = useCallback(
    async (auto: boolean): Promise<void> => {
      const a = adapt.current;
      const s = current.current;
      const model = selectedModelOf(s);
      const body = model ? adaptBody(s.composer, model) : null;
      if (!body || (auto && !needsAdapt(s.composer))) return stopAdapt();
      a.call?.abort();
      const call = new AbortController();
      a.call = call;
      const token = a.latest.start();
      dispatch({ type: "adapting", busy: true });
      try {
        const prompt = s.sample
          ? await wait(SAMPLE_ADAPT_MS).then(() => sampleAdaptedPrompt(body.prompt, body.productName))
          : await adaptAdPrompt(api, body, call.signal);
        if (a.latest.isCurrent(token)) dispatch({ type: "adapted", prompt });
      } catch (error) {
        if (!a.latest.isCurrent(token)) return;
        const { text, retry } = adErrorMessage(error, ADAPT_FAILED);
        notify(text, retry ? { label: "Retry", run: () => retries.current.adapt() } : undefined);
      } finally {
        if (a.latest.isCurrent(token)) {
          a.call = null;
          dispatch({ type: "adapting", busy: false });
        }
      }
    },
    [dispatch, notify, stopAdapt],
  );

  /** Adapts after a short pause; a newer trigger makes the older call stale at once. Generate waits meanwhile. */
  const scheduleAdapt = useCallback(() => {
    const a = adapt.current;
    if (a.timer) clearTimeout(a.timer);
    a.call?.abort();
    a.call = null;
    a.latest.cancel();
    dispatch({ type: "adapting", busy: true });
    a.timer = setTimeout(() => {
      a.timer = null;
      void runAdapt(true);
    }, ADAPT_DELAY_MS);
  }, [dispatch, runAdapt]);

  /** "Adapt to my product": runs at once, even after a hand edit. */
  const adaptNow = useCallback(() => {
    const a = adapt.current;
    if (a.timer) clearTimeout(a.timer);
    a.timer = null;
    const { baseline, product, avatar } = current.current.composer;
    a.last = { baseline, productId: product?.projectId, avatarUrl: avatar?.url };
    void runAdapt(false);
  }, [runAdapt]);

  // A template applied, or the product or avatar changed while the prompt is still the recipe (or the last adapted
  // text): adapt once for that change. A hand edit makes `needsAdapt` false, which stops it.
  const { composer, adapting } = state;
  const needs = needsAdapt(composer);
  const { baseline } = composer;
  const productId = composer.product?.projectId;
  const avatarUrl = composer.avatar?.url;
  useEffect(() => {
    if (!needs) return;
    const a = adapt.current;
    const last = a.last;
    if (last && last.baseline === baseline && last.productId === productId && last.avatarUrl === avatarUrl) return;
    a.last = { baseline, productId, avatarUrl };
    scheduleAdapt();
  }, [needs, baseline, productId, avatarUrl, scheduleAdapt]);

  /**
   * Recreate: `apply` puts the template, product and avatar in the composer. Once the recipe has been adapted to the
   * product, the user's edit goes on a new line under it and the ad is generated. An adapt that fails (its notice offers
   * Retry) or a hand edit meanwhile stops it there, with the composer showing everything that was applied.
   */
  const runRecreate = useCallback(
    (edit: string, apply: () => void) => {
      const now = current.current.composer;
      recreation.current = {
        phase: "apply",
        before: now.baseline,
        edit: edit.trim(),
        replacedNotes: typedNotes(now),
      };
      dispatch({ type: "recreating", busy: true });
      apply();
    },
    [dispatch],
  );

  // Runs after the adapt trigger above, so a newly applied template's adapt is already scheduled when it looks.
  useEffect(() => {
    const r = recreation.current;
    if (!r) return;
    const a = adapt.current;
    const finish = () => {
      recreation.current = null;
      dispatch({ type: "recreating", busy: false });
    };
    if (r.phase === "apply") {
      if (composer.baseline === r.before) return;
      r.phase = "adapt";
    }
    if (r.phase === "adapt") {
      if (a.timer || a.call || adapting) return;
      if (composer.userPrompt !== composer.lastAdapted) return finish();
      if (r.edit) {
        r.phase = "edit";
        r.prompt = `${composer.userPrompt}\n${r.edit}`;
        dispatch({ type: "prompt", prompt: r.prompt });
        return;
      }
    } else if (r.phase === "edit" && composer.userPrompt !== r.prompt) {
      return finish();
    }
    finish();
    void retries.current.generate();
    const notes = r.replacedNotes;
    if (notes) {
      notify(NOTES_REPLACED, {
        label: "Undo",
        run: () => {
          stopAdapt();
          dispatch({ type: "prompt", prompt: notes });
        },
      });
    }
  });

  /** The user's own typing: a hand edit stops any adapting. */
  const setPrompt = useCallback(
    (prompt: string) => {
      stopAdapt();
      dispatch({ type: "prompt", prompt });
    },
    [dispatch, stopAdapt],
  );

  const setSettings = useCallback((patch: Partial<AdSettings>) => dispatch({ type: "settings", patch }), [dispatch]);

  /** "Use the template's avatar": the recipe comes back with it. Notes typed over the recipe can be had back with Undo. */
  const restoreTemplateAvatar = useCallback(() => {
    const before = current.current.composer;
    dispatch({ type: "restore-template-avatar" });
    if (!typedNotes(before)) return;
    notify(TEMPLATE_AVATAR_BACK, {
      label: "Undo",
      run: () => {
        stopAdapt();
        dispatch({ type: "composer", composer: before });
      },
    });
  }, [dispatch, notify, stopAdapt]);

  /** The template's character is copied into the user's uploads before it goes to the backend. */
  const withUploadedAvatar = useCallback(
    async (composer: ComposerState): Promise<ComposerState> => {
      const { avatar } = composer;
      if (!avatar || "uploadId" in avatar) return composer;
      try {
        const uploadId = await uploadFromUrl(avatar.url, `${avatar.name}.jpg`);
        const uploaded: AdAvatar = { url: avatar.url, name: avatar.name, uploadId, source: "template" };
        dispatch({ type: "template-avatar", url: avatar.url, avatar: uploaded });
        return { ...composer, avatar: uploaded };
      } catch {
        dispatch({ type: "template-avatar", url: avatar.url });
        throw new AvatarUploadError();
      }
    },
    [dispatch],
  );

  /** Writes the ad prompt for the Review dialog. Rejects with a message to show; sample mode returns the brief. */
  const reviewPrompt = useCallback(
    async (signal?: AbortSignal): Promise<string> => {
      const s = current.current;
      const model = selectedModelOf(s);
      const blocked = blockerOf(s);
      if (blocked || !model) throw new Error(blocked?.text ?? NO_VIDEO_MODELS);
      if (s.sample) return briefFor(s.composer);
      dispatch({ type: "writing", busy: true });
      try {
        const composer = await withUploadedAvatar(s.composer);
        return await writeAdPrompt(api, advertisementBody(composer, model), signal);
      } catch (error) {
        if (signal?.aborted) throw error;
        throw new Error(error instanceof AvatarUploadError ? error.message : adErrorMessage(error, PROMPT_FAILED).text);
      } finally {
        dispatch({ type: "writing", busy: false });
      }
    },
    [dispatch, withUploadedAvatar],
  );

  /** A sample ad: no calls; it "renders" for a few seconds, then shows the template's preview video. */
  const addSampleAd = useCallback(
    (composer: ComposerState, model: PublicModel, reviewed?: string) => {
      const projectId = sampleId();
      const createdAt = new Date().toISOString();
      const data = adData(composer);
      const prompt = reviewed ?? briefFor(composer);
      const input = adJobInput(model, { prompt, uploadIds: adUploadIds(data), settings: composer.settings });
      const job = sampleAdJob({ projectId, model: model.key, input, createdAt });
      dispatch({ type: "ad-added", ad: { projectId, title: adTitle(composer), data, createdAt, job, sample: true } });
      dispatch({ type: "view", view: "ads" });
      const timers = sampleTimers.current;
      const timer = setTimeout(() => {
        timers.delete(timer);
        dispatch({
          type: "ad-job",
          projectId,
          job: finishedSampleJob(job, data.templateKey, new Date().toISOString()),
        });
      }, SAMPLE_RENDER_MS);
      timers.add(timer);
    },
    [dispatch],
  );

  /**
   * Generate: write the prompt (unless reviewed), save the ad as a `marketing-ad` project, start its job, then show it
   * in My ads. The composer keeps its inputs. A Retry, or Generate again with nothing changed, goes on with the failed
   * attempt: the same project, prompt and job key, so it can't make a second ad or charge twice.
   */
  const generate = useCallback(
    async (reviewed?: string, retryAd?: RetryAd): Promise<void> => {
      if (starting.current) return;
      const s = current.current;
      const model = selectedModelOf(s);
      const blocked = blockerOf(s);
      if (blocked || !model) return notify(blocked?.text ?? NO_VIDEO_MODELS);
      if (s.sample) return addSampleAd(s.composer, model, reviewed);

      starting.current = true;
      dispatch({ type: "starting", busy: true });
      let attempt: AdAttempt | null = null;
      try {
        const composer = await withUploadedAvatar(s.composer);
        const request = adRequest(composer, model, reviewed);
        let next = retryAd
          ? { request, key: newIdempotencyKey(), prompt: retryAd.prompt, ad: retryAd.ad }
          : continueAttempt(attempts.current, request, newIdempotencyKey);
        attempt = attempts.current = next;
        // The ad is saved before its prompt is written, so leaving the studio or failing here leaves
        // a card in My ads to retry from, rather than a charge for a prompt with nothing to show.
        const data = retryAd?.ad.data ?? adData(composer);
        let ad = next.ad;
        if (!ad) {
          const project = await createMarketing(api, "marketing-ad", adTitle(composer), data);
          ad = { projectId: project.projectId, title: project.title, data, createdAt: project.createdAt };
          attempt = attempts.current = next = { ...next, ad };
        }
        let prompt = reviewed ?? next.prompt;
        if (prompt === undefined) {
          const call = new AbortController();
          generating.current.call = call;
          dispatch({ type: "writing", busy: true });
          const projectId = ad.projectId;
          try {
            prompt = await writeAdPrompt(api, advertisementBody(composer, model), call.signal, (promptJobId) => {
              // Kept on the ad, so one left before its prompt is written can be picked up again. Best effort:
              // without it the ad is still there, as one that didn't start.
              void updateMarketing(api, projectId, { data: { ...data, promptJobId } }).catch(() => undefined);
            });
          } finally {
            generating.current.call = null;
            dispatch({ type: "writing", busy: false });
          }
          attempt = attempts.current = next = { ...next, prompt };
        }
        const input = adJobInput(model, { prompt, uploadIds: adUploadIds(data), settings: composer.settings });
        const job = await createAdJob(api, { model, projectId: ad.projectId, input, idempotencyKey: next.key });
        attempts.current = null;
        notifyCreditsChanged();
        dispatch({ type: "ad-added", ad: { ...ad, job } });
        dispatch({ type: "view", view: "ads" });
      } catch (error) {
        // The studio closed: the ad is saved, and My ads offers it with a Retry.
        if (error instanceof Error && error.name === "AbortError") return;
        if (error instanceof AvatarUploadError) return notify(error.message);
        if (attempt) attempts.current = keepAfterFailure(attempt, error);
        // The project stays: My ads shows it as an ad that didn't start, until a Retry starts its job.
        if (attempt?.ad) dispatch({ type: "ad-added", ad: attempt.ad });
        if (isOutOfCredits(error)) notifyCreditsChanged();
        alertOutOfCredits(error);
        const { text, retry } = adErrorMessage(error);
        notify(text, retry ? { label: "Retry", run: () => retries.current.generate(reviewed) } : undefined);
      } finally {
        starting.current = false;
        dispatch({ type: "starting", busy: false });
      }
    },
    [addSampleAd, alertOutOfCredits, dispatch, notify, withUploadedAvatar],
  );

  /** Retries one saved ad with a fresh job key, keeping its project and written prompt. */
  const retryAd = useCallback((ad: SavedAd, prompt?: string) => generate(undefined, { ad, prompt }), [generate]);

  useEffect(() => {
    retries.current = { adapt: adaptNow, generate: (reviewed) => void generate(reviewed) };
  }, [adaptNow, generate]);

  return useMemo(
    () => ({ generate, retryAd, reviewPrompt, adaptNow, setPrompt, setSettings, restoreTemplateAvatar, runRecreate }),
    [generate, retryAd, reviewPrompt, adaptNow, setPrompt, setSettings, restoreTemplateAvatar, runRecreate],
  );
}
