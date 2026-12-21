"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useReducer,
  type Dispatch,
  type ReactNode,
} from "react";
import { clearImage, imageFile, peekImage } from "@/lib/handoff/image";
import { uploadImage } from "@/lib/ai-influencer/upload";
import { handoffAvatar } from "@/lib/marketing/handoff";
import { fetchModels } from "@/lib/api/models";
import type { JobView, PublicModel } from "@/lib/api/types";
import { messageForError } from "@/lib/generate/messages";
import { referenceCap, referenceLimitMessage } from "@/lib/marketing/assets";
import type { PickedMedia } from "@/lib/media-library/api";
import {
  applyTemplate as applyTemplateToComposer,
  changeFormat,
  fitReferences,
  initialComposer,
  renumberTokens,
  restoreTemplateAvatar,
  templateAvatar,
  uploadInUse,
  type ComposerState,
  type TemplateAvatar,
} from "@/lib/marketing/composer";
import { fitSettings, referenceVideoModels } from "@/lib/marketing/api";
import type { Blocker } from "@/lib/marketing/blockers";
import { SAMPLE_VIDEO_MODEL, withSampleModel } from "@/lib/marketing/samples";
import type { PresetKind } from "./usePresetActions";
import type {
  AdAvatar,
  AdFormat,
  AdProduct,
  AdSettings,
  GalleryTemplate,
  PresetAvatar,
  PromptPreset,
  SavedAd,
} from "@/types/marketing";
import { useAssetActions } from "./useAssetActions";
import { blockerOf, useGenerateActions } from "./useGenerateActions";
import { usePresetActions } from "./usePresetActions";

export type MarketingView = "templates" | "ads";
export type ModelsStatus = "loading" | "ready" | "error";

export type Notice = { id: number; text: string; action?: { label: string; run: () => void } };
export type AssetsStatus = "idle" | "loading" | "ready" | "error";

/** An ad made here: its project, and its job once started (none when it didn't start). My ads shows these. */
export type MarketingAd = SavedAd & { job?: JobView; sample?: boolean };

/** Where an avatar choice comes from; the template's character is set by the template itself. */
export type AvatarChoice =
  | { source: "influencer"; media: PickedMedia }
  | { source: "saved"; avatar: AdAvatar }
  | { source: "preset"; preset: PresetAvatar };

export type State = {
  view: MarketingView;
  // Whether the user (or a Generate) has picked a view. Until then the studio opens on My ads when the user has ads.
  viewChosen: boolean;
  composer: ComposerState;
  models: PublicModel[];
  modelsStatus: ModelsStatus;
  modelsError: string;
  sample: boolean;
  // The user's saved products and avatars (first page), and ones hidden while their delete can still be undone.
  products: AdProduct[];
  avatars: AdAvatar[];
  hidden: string[];
  assetsStatus: AssetsStatus;
  productLoading: boolean;
  productError: string;
  avatarBusy: boolean;
  // The user's saved hooks and settings (first page).
  myHooks: PromptPreset[];
  mySettings: PromptPreset[];
  presetsStatus: AssetsStatus;
  // The prompt is being adapted to the product, or written for Review or Generate; an ad is being started; a
  // Recreate is on its way to Generate.
  adapting: boolean;
  writing: boolean;
  starting: boolean;
  recreating: boolean;
  // Ads made in this visit, newest first.
  ads: MarketingAd[];
  notice: Notice | null;
};

export type Action =
  | { type: "view"; view: MarketingView }
  | { type: "models-loading" }
  | { type: "models-loaded"; models: PublicModel[] }
  | { type: "models-failed"; message: string }
  | { type: "composer"; composer: ComposerState }
  | { type: "template"; template: GalleryTemplate }
  | { type: "product"; product?: AdProduct }
  | { type: "avatar"; avatar?: ComposerState["avatar"] }
  | { type: "format"; format?: AdFormat }
  | { type: "hook"; hook?: PromptPreset }
  | { type: "setting"; setting?: PromptPreset }
  | { type: "presets-loading" }
  | { type: "presets-loaded"; hooks: PromptPreset[]; settings: PromptPreset[] }
  | { type: "presets-failed" }
  | { type: "preset-saved"; kind: PresetKind; preset: PromptPreset; select: boolean }
  | { type: "references"; references: ComposerState["references"] }
  | { type: "add-reference"; reference: ComposerState["references"][number] }
  | { type: "remove-reference"; index: number }
  | { type: "assets-loading" }
  | { type: "assets-loaded"; products: AdProduct[]; avatars: AdAvatar[] }
  | { type: "assets-failed" }
  | { type: "product-saved"; product: AdProduct; use: boolean }
  | { type: "avatar-saved"; avatar: SavedAvatar; use: boolean }
  | { type: "hide"; id: string }
  | { type: "unhide"; id: string }
  | { type: "forget"; id: string }
  | { type: "product-loading"; loading: boolean; error?: string }
  | { type: "avatar-busy"; busy: boolean }
  | { type: "settings"; patch: Partial<AdSettings> }
  | { type: "prompt"; prompt: string }
  | { type: "adapted"; prompt: string }
  | { type: "adapting"; busy: boolean }
  | { type: "writing"; busy: boolean }
  | { type: "starting"; busy: boolean }
  | { type: "recreating"; busy: boolean }
  | { type: "template-avatar"; url: string; avatar?: AdAvatar }
  | { type: "restore-template-avatar" }
  | { type: "ad-added"; ad: MarketingAd }
  | { type: "ads-loaded"; ads: MarketingAd[] }
  | { type: "ad-job"; projectId: string; job: JobView }
  | { type: "notice"; text: string; action?: Notice["action"] }
  | { type: "dismiss-notice" };

const AVATAR_FAILED = "Couldn't use this avatar. Upload one instead.";
const PREFERRED_MODEL = "seedance25_generate";
const DEFAULT_DURATION = "8";
const DEFAULT_ASPECT_RATIO = "9:16";

/** The first settings: Seedance 2.5 when listed, else the first reference video model; the rest from its defaults. */
export function defaultSettings(models: PublicModel[]): AdSettings {
  const list = referenceVideoModels(models);
  const model = list.find((m) => m.key === PREFERRED_MODEL) ?? list[0];
  if (!model) return { modelKey: "", duration: DEFAULT_DURATION, aspectRatio: DEFAULT_ASPECT_RATIO };
  const settings: AdSettings = { modelKey: model.key, duration: DEFAULT_DURATION, aspectRatio: DEFAULT_ASPECT_RATIO };
  const resolution = model.input.resolution;
  if (resolution?.type === "string" && resolution.default !== undefined) settings.resolution = resolution.default;
  const audio = model.input.audio;
  if (audio?.type === "boolean") settings.audio = audio.default;
  return settings;
}

function initialState(sample: boolean): State {
  return {
    view: "templates",
    viewChosen: false,
    composer: initialComposer(defaultSettings([])),
    models: [],
    modelsStatus: "loading",
    modelsError: "",
    sample,
    products: [],
    avatars: [],
    hidden: [],
    assetsStatus: "idle",
    productLoading: false,
    productError: "",
    avatarBusy: false,
    myHooks: [],
    mySettings: [],
    presetsStatus: "idle",
    adapting: false,
    writing: false,
    starting: false,
    recreating: false,
    ads: [],
    notice: null,
  };
}

function withNotice(state: State, text: string, action?: Notice["action"]): State {
  return { ...state, notice: { id: (state.notice?.id ?? 0) + 1, text, action } };
}

function replaceOrAdd<T extends { projectId?: string }>(list: T[], item: T & { projectId: string }): T[] {
  return list.some((x) => x.projectId === item.projectId)
    ? list.map((x) => (x.projectId === item.projectId ? item : x))
    : [item, ...list];
}

function replaceMine(list: PromptPreset[], preset: PromptPreset): PromptPreset[] {
  return list.some((x) => x.mineId === preset.mineId)
    ? list.map((x) => (x.mineId === preset.mineId ? preset : x))
    : [preset, ...list];
}

/** Sets the composer; photos past the model's reference cap (newest first) are dropped with a message. */
function withComposer(state: State, composer: ComposerState): State {
  const model = state.models.find((m) => m.key === composer.settings.modelKey);
  const fitted = fitReferences(composer, model);
  const next = { ...state, composer: fitted.composer };
  return fitted.cap === undefined ? next : withNotice(next, referenceLimitMessage(fitted.cap));
}

/** A flag set to `busy`; the same state when it already is, so typing doesn't re-render for nothing. */
function withFlag(state: State, key: "adapting" | "writing" | "starting" | "recreating", busy: boolean): State {
  return state[key] === busy ? state : { ...state, [key]: busy };
}

const PHOTO_IN_AD = "This photo is already in your ad.";

/** The slot still holds the template's character, not yet uploaded. */
function holdsTemplateAvatar(composer: ComposerState, url: string): boolean {
  const { avatar } = composer;
  return Boolean(avatar && avatar.source === "template" && !("uploadId" in avatar) && avatar.url === url);
}

// After photos are added, removed or replaced, the prompt's @ImageN mentions are renumbered to keep their photos.
// A template or a whole new composer brings its own prompt, which is left as it is.
function reducer(state: State, action: Action): State {
  const next = update(state, action);
  if (next.composer === state.composer || action.type === "template" || action.type === "composer") return next;
  const composer = renumberTokens(state.composer, next.composer);
  return composer === next.composer ? next : { ...next, composer };
}

function update(state: State, action: Action): State {
  if (action.type === "view") return { ...state, view: action.view, viewChosen: true };
  if (action.type === "models-loading") return { ...state, modelsStatus: "loading", modelsError: "" };
  if (action.type === "models-failed") return { ...state, modelsStatus: "error", modelsError: action.message };
  if (action.type === "composer") return { ...state, composer: action.composer };
  if (action.type === "template") return withComposer(state, applyTemplateToComposer(state.composer, action.template));
  if (action.type === "product") {
    const id = action.product?.uploadId;
    if (id && uploadInUse(state.composer, id, "product")) return withNotice(state, PHOTO_IN_AD);
    return { ...state, composer: { ...state.composer, product: action.product } };
  }
  if (action.type === "avatar") {
    const id = action.avatar && "uploadId" in action.avatar ? action.avatar.uploadId : undefined;
    if (id && uploadInUse(state.composer, id, "avatar")) return withNotice(state, PHOTO_IN_AD);
    return withComposer(state, { ...state.composer, avatar: action.avatar });
  }
  if (action.type === "format") return { ...state, composer: changeFormat(state.composer, action.format) };
  if (action.type === "hook") return { ...state, composer: { ...state.composer, hook: action.hook } };
  if (action.type === "setting") return { ...state, composer: { ...state.composer, setting: action.setting } };
  if (action.type === "presets-loading") return { ...state, presetsStatus: "loading" };
  if (action.type === "presets-failed") return { ...state, presetsStatus: "error" };
  if (action.type === "presets-loaded") {
    return { ...state, presetsStatus: "ready", myHooks: action.hooks, mySettings: action.settings };
  }
  if (action.type === "preset-saved") {
    const { kind, preset, select } = action;
    const key = kind === "hook" ? "hook" : "setting";
    const listKey = kind === "hook" ? "myHooks" : "mySettings";
    const inSlot = state.composer[key]?.mineId === preset.mineId;
    return {
      ...state,
      [listKey]: replaceMine(state[listKey], preset),
      composer: select || inSlot ? { ...state.composer, [key]: preset } : state.composer,
    };
  }
  if (action.type === "references") return withComposer(state, { ...state.composer, references: action.references });
  if (action.type === "add-reference") {
    const { uploadId } = action.reference;
    if (uploadId && uploadInUse(state.composer, uploadId, "reference")) return withNotice(state, PHOTO_IN_AD);
    const model = state.models.find((m) => m.key === state.composer.settings.modelKey);
    const cap = model ? referenceCap(model, Boolean(state.composer.avatar)) : 0;
    if (state.composer.references.length >= cap) return withNotice(state, referenceLimitMessage(cap));
    return { ...state, composer: { ...state.composer, references: [...state.composer.references, action.reference] } };
  }
  if (action.type === "remove-reference") {
    const references = state.composer.references.filter((_, i) => i !== action.index);
    return { ...state, composer: { ...state.composer, references } };
  }
  if (action.type === "assets-loading") return { ...state, assetsStatus: "loading" };
  if (action.type === "assets-failed") return { ...state, assetsStatus: "error" };
  if (action.type === "assets-loaded") {
    return { ...state, assetsStatus: "ready", products: action.products, avatars: action.avatars };
  }
  if (action.type === "product-saved") {
    const { product } = action;
    const inSlot = state.composer.product?.projectId === product.projectId;
    const slot = action.use || inSlot ? product : state.composer.product;
    return {
      ...state,
      products: replaceOrAdd(state.products, product),
      composer: { ...state.composer, product: slot },
    };
  }
  if (action.type === "avatar-saved") {
    const { avatar } = action;
    const avatars = replaceOrAdd(state.avatars, avatar);
    const current = state.composer.avatar;
    const inSlot = current && "projectId" in current && current.projectId === avatar.projectId;
    const next = { ...state, avatars };
    return action.use || inSlot ? withComposer(next, { ...state.composer, avatar }) : next;
  }
  if (action.type === "hide") {
    const { composer } = state;
    return {
      ...state,
      hidden: [...state.hidden, action.id],
      composer: {
        ...composer,
        product: composer.product?.projectId === action.id ? undefined : composer.product,
        hook: composer.hook?.mineId === action.id ? undefined : composer.hook,
        setting: composer.setting?.mineId === action.id ? undefined : composer.setting,
      },
    };
  }
  if (action.type === "unhide") return { ...state, hidden: state.hidden.filter((id) => id !== action.id) };
  if (action.type === "forget") {
    return {
      ...state,
      hidden: state.hidden.filter((id) => id !== action.id),
      ads: state.ads.filter((ad) => ad.projectId !== action.id),
      products: state.products.filter((p) => p.projectId !== action.id),
      avatars: state.avatars.filter((a) => a.projectId !== action.id),
      myHooks: state.myHooks.filter((p) => p.mineId !== action.id),
      mySettings: state.mySettings.filter((p) => p.mineId !== action.id),
    };
  }
  if (action.type === "product-loading") {
    return { ...state, productLoading: action.loading, productError: action.error ?? "" };
  }
  if (action.type === "avatar-busy") return { ...state, avatarBusy: action.busy };
  if (action.type === "settings") {
    const settings = { ...state.composer.settings, ...action.patch };
    const model = state.models.find((m) => m.key === settings.modelKey);
    // A new model keeps the settings it offers, and takes fewer photos maybe.
    return withComposer(state, { ...state.composer, settings: model ? fitSettings(model, settings) : settings });
  }
  if (action.type === "prompt") return { ...state, composer: { ...state.composer, userPrompt: action.prompt } };
  if (action.type === "adapted") {
    return { ...state, composer: { ...state.composer, userPrompt: action.prompt, lastAdapted: action.prompt } };
  }
  if (
    action.type === "adapting" ||
    action.type === "writing" ||
    action.type === "starting" ||
    action.type === "recreating"
  ) {
    return withFlag(state, action.type, action.busy);
  }
  if (action.type === "template-avatar") {
    if (!holdsTemplateAvatar(state.composer, action.url)) return state;
    return withComposer(state, { ...state.composer, avatar: action.avatar });
  }
  if (action.type === "restore-template-avatar") return withComposer(state, restoreTemplateAvatar(state.composer));
  if (action.type === "ad-added") {
    // A Retry adds the same project again, now with its job.
    const known = state.ads.some((ad) => ad.projectId === action.ad.projectId);
    const ads = known
      ? state.ads.map((ad) => (ad.projectId === action.ad.projectId ? action.ad : ad))
      : [action.ad, ...state.ads];
    return { ...state, ads };
  }
  if (action.type === "ads-loaded") {
    // Ads made in this visit are newer than the loaded ones, so they win.
    const known = new Set(state.ads.map((ad) => ad.projectId));
    return { ...state, ads: [...state.ads, ...action.ads.filter((ad) => !known.has(ad.projectId))] };
  }
  if (action.type === "ad-job") {
    const ads = state.ads.map((ad) => (ad.projectId === action.projectId ? { ...ad, job: action.job } : ad));
    return { ...state, ads };
  }
  if (action.type === "notice") return withNotice(state, action.text, action.action);
  if (action.type === "dismiss-notice") return { ...state, notice: null };
  // models-loaded: set the first settings, but keep any the user already chose.
  const settings = state.composer.settings.modelKey ? state.composer.settings : defaultSettings(action.models);
  return {
    ...state,
    models: action.models,
    modelsStatus: "ready",
    modelsError: "",
    composer: { ...state.composer, settings },
  };
}

export type SavedAvatar = AdAvatar & { projectId: string };

/** What a Recreate puts in the composer with the template: the product, the avatar (none to leave it out), the edit. */
export type RecreateParts = { product: AdProduct; avatar?: ComposerState["avatar"]; edit: string };

type AssetActions = ReturnType<typeof useAssetActions>;

type PresetActions = ReturnType<typeof usePresetActions>;

type GenerateActions = ReturnType<typeof useGenerateActions>;

type MarketingValue = AssetActions &
  PresetActions &
  GenerateActions & {
    state: State;
    dispatch: Dispatch<Action>;
    /** Saved products and avatars, without the ones whose removal can still be undone. */
    products: AdProduct[];
    avatars: SavedAvatar[];
    /** Saved hooks and settings, without the ones whose deletion can still be undone. */
    myHooks: PromptPreset[];
    mySettings: PromptPreset[];
    applyTemplate: (template: GalleryTemplate) => void;
    /** Applies the template with these parts and generates, once the recipe is adapted to the product. */
    recreateTemplate: (template: GalleryTemplate, parts: RecreateParts) => void;
    /** The applied template's character, while another avatar (or none) is in the slot. */
    templateAvatarOffer: TemplateAvatar | undefined;
    retryModels: () => void;
    selectedModel: PublicModel | undefined;
    /** Why Generate and Review prompt can't run now, or null. */
    blocker: Blocker | null;
  };

const MarketingContext = createContext<MarketingValue | null>(null);

export function MarketingProvider({ sample, children }: { sample: boolean; children: ReactNode }) {
  const [state, dispatch] = useReducer(reducer, sample, initialState);

  // Sample mode always has a video model to try the studio with, even when the backend lists none or can't be reached.
  const loadModels = useCallback(() => {
    let current = true;
    fetchModels().then(
      (models) => current && dispatch({ type: "models-loaded", models: sample ? withSampleModel(models) : models }),
      (error: unknown) => {
        if (!current) return;
        if (sample) dispatch({ type: "models-loaded", models: [SAMPLE_VIDEO_MODEL] });
        else dispatch({ type: "models-failed", message: messageForError(error) });
      },
    );
    return () => {
      current = false;
    };
  }, [sample]);

  useEffect(() => loadModels(), [loadModels]);

  const retryModels = useCallback(() => {
    dispatch({ type: "models-loading" });
    loadModels();
  }, [loadModels]);

  const applyTemplate = useCallback((template: GalleryTemplate) => dispatch({ type: "template", template }), []);
  const assetActions = useAssetActions(dispatch, sample);
  const presetActions = usePresetActions(dispatch, sample, assetActions.removeLater);
  const generateActions = useGenerateActions(dispatch, state);

  const products = useMemo(
    () => state.products.filter((p) => !state.hidden.includes(p.projectId)),
    [state.products, state.hidden],
  );
  const avatars = useMemo(
    () => state.avatars.filter((a): a is SavedAvatar => !!a.projectId && !state.hidden.includes(a.projectId)),
    [state.avatars, state.hidden],
  );

  const myHooks = useMemo(
    () => state.myHooks.filter((p) => !p.mineId || !state.hidden.includes(p.mineId)),
    [state.myHooks, state.hidden],
  );
  const mySettings = useMemo(
    () => state.mySettings.filter((p) => !p.mineId || !state.hidden.includes(p.mineId)),
    [state.mySettings, state.hidden],
  );

  const selectedModel = useMemo(
    () => state.models.find((m) => m.key === state.composer.settings.modelKey),
    [state.models, state.composer.settings.modelKey],
  );

  const blocker = useMemo(() => blockerOf(state), [state]);

  const { pickProduct, placeAvatar } = assetActions;

  // An image sent from the influencer studio becomes the avatar, once copied into the user's uploads.
  useEffect(() => {
    const handoff = peekImage("marketing");
    if (!handoff) return;
    clearImage();
    if (sample) return placeAvatar(handoffAvatar(handoff, "sample-upload"));
    // Not cancelled on cleanup: the handoff is already cleared, so a second run (Strict Mode) would find nothing.
    imageFile(handoff)
      .then(uploadImage)
      .then(
        (uploadId) => placeAvatar(handoffAvatar(handoff, uploadId)),
        () => dispatch({ type: "notice", text: AVATAR_FAILED }),
      );
  }, [sample, placeAvatar]);
  const { runRecreate } = generateActions;
  const recreateTemplate = useCallback(
    (template: GalleryTemplate, { product, avatar, edit }: RecreateParts) =>
      runRecreate(edit, () => {
        dispatch({ type: "template", template });
        pickProduct(product);
        placeAvatar(avatar);
      }),
    [runRecreate, pickProduct, placeAvatar],
  );

  const { galleryTemplate, avatar: slotAvatar } = state.composer;
  const templateAvatarOffer = useMemo(() => {
    const character = galleryTemplate && templateAvatar(galleryTemplate);
    // A restored ad's avatar may have no link yet: judge by its source, not its url.
    return character && slotAvatar?.source !== "template" ? character : undefined;
  }, [galleryTemplate, slotAvatar]);

  const value = useMemo(
    () => ({
      ...assetActions,
      ...presetActions,
      ...generateActions,
      state,
      dispatch,
      products,
      avatars,
      myHooks,
      mySettings,
      applyTemplate,
      recreateTemplate,
      templateAvatarOffer,
      retryModels,
      selectedModel,
      blocker,
    }),
    [
      assetActions,
      presetActions,
      generateActions,
      state,
      products,
      avatars,
      myHooks,
      mySettings,
      applyTemplate,
      recreateTemplate,
      templateAvatarOffer,
      retryModels,
      selectedModel,
      blocker,
    ],
  );

  return <MarketingContext value={value}>{children}</MarketingContext>;
}

export function useMarketing(): MarketingValue {
  const value = useContext(MarketingContext);
  if (!value) throw new Error("useMarketing must be used inside MarketingProvider");
  return value;
}
