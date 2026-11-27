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
import {
  applyTemplate as applyTemplateToComposer,
  initialComposer,
  type ComposerState,
} from "@/lib/marketing/composer";
import { referenceVideoModels } from "@/lib/marketing/api";
import type { AdSettings, GalleryTemplate } from "@/types/marketing";

export type MarketingView = "templates" | "ads";
export type ModelsStatus = "loading" | "ready" | "error";

type State = {
  view: MarketingView;
  composer: ComposerState;
  models: PublicModel[];
  modelsStatus: ModelsStatus;
  modelsError: string;
  sample: boolean;
};

type Action =
  | { type: "view"; view: MarketingView }
  | { type: "models-loading" }
  | { type: "models-loaded"; models: PublicModel[] }
  | { type: "models-failed"; message: string }
  | { type: "composer"; composer: ComposerState };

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
  };
}

function reducer(state: State, action: Action): State {
  if (action.type === "view") return { ...state, view: action.view };
  if (action.type === "models-loading") return { ...state, modelsStatus: "loading", modelsError: "" };
  if (action.type === "models-failed") return { ...state, modelsStatus: "error", modelsError: action.message };
  if (action.type === "composer") return { ...state, composer: action.composer };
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

type MarketingValue = {
  state: State;
  dispatch: Dispatch<Action>;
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

  const applyTemplate = useCallback(
    (template: GalleryTemplate) => {
      dispatch({ type: "composer", composer: applyTemplateToComposer(state.composer, template) });
    },
    [state.composer],
  );

  const selectedModel = useMemo(
    () => state.models.find((m) => m.key === state.composer.settings.modelKey),
    [state.models, state.composer.settings.modelKey],
  );

  const value = useMemo(
    () => ({ state, dispatch, applyTemplate, retryModels, selectedModel }),
    [state, applyTemplate, retryModels, selectedModel],
  );

  return <MarketingContext value={value}>{children}</MarketingContext>;
}

export function useMarketing(): MarketingValue {
  const value = useContext(MarketingContext);
  if (!value) throw new Error("useMarketing must be used inside MarketingProvider");
  return value;
}
