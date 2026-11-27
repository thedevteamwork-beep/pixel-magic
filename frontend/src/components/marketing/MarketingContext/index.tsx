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
import { fetchModels } from "@/lib/api/models";
import type { PublicModel } from "@/lib/api/types";
import { messageForError } from "@/lib/generate/messages";
import { referenceCap, referenceLimitMessage } from "@/lib/marketing/assets";
import type { PickedMedia } from "@/lib/media-library/api";
import {
  applyTemplate as applyTemplateToComposer,
  initialComposer,
  type ComposerState,
} from "@/lib/marketing/composer";
import { referenceVideoModels } from "@/lib/marketing/api";
import type { AdAvatar, AdProduct, AdSettings, GalleryTemplate, PresetAvatar } from "@/types/marketing";
import { useAssetActions } from "./useAssetActions";

export type MarketingView = "templates" | "ads";
export type ModelsStatus = "loading" | "ready" | "error";

export type Notice = { id: number; text: string; action?: { label: string; run: () => void } };
export type AssetsStatus = "idle" | "loading" | "ready" | "error";

/** Where an avatar choice comes from; the template's character is set by the template itself. */
export type AvatarChoice =
  | { source: "influencer"; media: PickedMedia }
  | { source: "saved"; avatar: AdAvatar }
  | { source: "preset"; preset: PresetAvatar };

export type State = {
  view: MarketingView;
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
  | { type: "notice"; text: string; action?: Notice["action"] }
  | { type: "dismiss-notice" };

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

/** Sets the composer; photos past the model's reference cap (newest first) are dropped with a message. */
function withComposer(state: State, composer: ComposerState): State {
  const model = state.models.find((m) => m.key === composer.settings.modelKey);
  if (!model) return { ...state, composer };
  const cap = referenceCap(model, Boolean(composer.avatar));
  if (composer.references.length <= cap) return { ...state, composer };
  const next = { ...state, composer: { ...composer, references: composer.references.slice(0, cap) } };
  return withNotice(next, referenceLimitMessage(cap));
}

function reducer(state: State, action: Action): State {
  if (action.type === "view") return { ...state, view: action.view };
  if (action.type === "models-loading") return { ...state, modelsStatus: "loading", modelsError: "" };
  if (action.type === "models-failed") return { ...state, modelsStatus: "error", modelsError: action.message };
  if (action.type === "composer") return { ...state, composer: action.composer };
  if (action.type === "template") return withComposer(state, applyTemplateToComposer(state.composer, action.template));
  if (action.type === "product") return { ...state, composer: { ...state.composer, product: action.product } };
  if (action.type === "avatar") return withComposer(state, { ...state.composer, avatar: action.avatar });
  if (action.type === "references") return withComposer(state, { ...state.composer, references: action.references });
  if (action.type === "add-reference") {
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
    const inSlot = state.composer.product?.projectId === action.id;
    return {
      ...state,
      hidden: [...state.hidden, action.id],
      composer: inSlot ? { ...state.composer, product: undefined } : state.composer,
    };
  }
  if (action.type === "unhide") return { ...state, hidden: state.hidden.filter((id) => id !== action.id) };
  if (action.type === "forget") {
    return {
      ...state,
      hidden: state.hidden.filter((id) => id !== action.id),
      products: state.products.filter((p) => p.projectId !== action.id),
      avatars: state.avatars.filter((a) => a.projectId !== action.id),
    };
  }
  if (action.type === "product-loading") {
    return { ...state, productLoading: action.loading, productError: action.error ?? "" };
  }
  if (action.type === "avatar-busy") return { ...state, avatarBusy: action.busy };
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

type AssetActions = ReturnType<typeof useAssetActions>;

type MarketingValue = AssetActions & {
  state: State;
  dispatch: Dispatch<Action>;
  /** Saved products and avatars, without the ones whose removal can still be undone. */
  products: AdProduct[];
  avatars: SavedAvatar[];
  applyTemplate: (template: GalleryTemplate) => void;
  retryModels: () => void;
  selectedModel: PublicModel | undefined;
};

const MarketingContext = createContext<MarketingValue | null>(null);

export function MarketingProvider({ sample, children }: { sample: boolean; children: ReactNode }) {
  const [state, dispatch] = useReducer(reducer, sample, initialState);

  const loadModels = useCallback(() => {
    let current = true;
    fetchModels().then(
      (models) => current && dispatch({ type: "models-loaded", models }),
      (error: unknown) => current && dispatch({ type: "models-failed", message: messageForError(error) }),
    );
    return () => {
      current = false;
    };
  }, []);

  useEffect(() => loadModels(), [loadModels]);

  const retryModels = useCallback(() => {
    dispatch({ type: "models-loading" });
    loadModels();
  }, [loadModels]);

  const applyTemplate = useCallback((template: GalleryTemplate) => dispatch({ type: "template", template }), []);
  const assetActions = useAssetActions(dispatch, sample);

  const products = useMemo(
    () => state.products.filter((p) => !state.hidden.includes(p.projectId)),
    [state.products, state.hidden],
  );
  const avatars = useMemo(
    () => state.avatars.filter((a): a is SavedAvatar => !!a.projectId && !state.hidden.includes(a.projectId)),
    [state.avatars, state.hidden],
  );

  const selectedModel = useMemo(
    () => state.models.find((m) => m.key === state.composer.settings.modelKey),
    [state.models, state.composer.settings.modelKey],
  );

  const value = useMemo(
    () => ({ ...assetActions, state, dispatch, products, avatars, applyTemplate, retryModels, selectedModel }),
    [assetActions, state, products, avatars, applyTemplate, retryModels, selectedModel],
  );

  return <MarketingContext value={value}>{children}</MarketingContext>;
}

export function useMarketing(): MarketingValue {
  const value = useContext(MarketingContext);
  if (!value) throw new Error("useMarketing must be used inside MarketingProvider");
  return value;
}
