import { useCallback, useMemo, useRef, type Dispatch } from "react";
import { api } from "@/lib/api/client";
import { createMarketing, listMarketing, presetFromView, updateMarketing } from "@/lib/marketing/api";
import type { AdFormat, PromptPreset } from "@/types/marketing";
import { sampleId } from "./useAssetActions";
import type { Action } from "./index";

export type PresetKind = "hook" | "setting";

/** What the editor saves. `sourceTitle` is the built-in a copy came from. */
export type PresetDraft = { title: string; description: string; prompt: string; sourceTitle?: string };

function projectType(kind: PresetKind) {
  return kind === "hook" ? "marketing-hook" : "marketing-setting";
}

function presetData(draft: PresetDraft): Record<string, unknown> {
  const data: Record<string, unknown> = { description: draft.description, prompt: draft.prompt };
  if (draft.sourceTitle) data.sourceTitle = draft.sourceTitle.slice(0, 120);
  return data;
}

/** The format, hook and setting actions, and the user's own hooks and settings. All are stable. */
export function usePresetActions(
  dispatch: Dispatch<Action>,
  sample: boolean,
  removeLater: (id: string, text: string) => void,
) {
  const loaded = useRef<Promise<void> | null>(null);

  const selectFormat = useCallback((format?: AdFormat) => dispatch({ type: "format", format }), [dispatch]);
  const selectHook = useCallback((hook?: PromptPreset) => dispatch({ type: "hook", hook }), [dispatch]);
  const selectSetting = useCallback((setting?: PromptPreset) => dispatch({ type: "setting", setting }), [dispatch]);

  /** Loads the first page of the user's hooks and settings once; a failed load can be asked for again. */
  const ensurePresets = useCallback((): Promise<void> => {
    if (loaded.current) return loaded.current;
    dispatch({ type: "presets-loading" });
    if (sample) {
      dispatch({ type: "presets-loaded", hooks: [], settings: [] });
      return (loaded.current = Promise.resolve());
    }
    const load = Promise.all([listMarketing(api, "marketing-hook"), listMarketing(api, "marketing-setting")]).then(
      ([hooks, settings]) => {
        dispatch({
          type: "presets-loaded",
          hooks: hooks.projects.flatMap((v) => presetFromView(v, "hook") ?? []),
          settings: settings.projects.flatMap((v) => presetFromView(v, "setting") ?? []),
        });
      },
      (error: unknown) => {
        loaded.current = null;
        dispatch({ type: "presets-failed" });
        throw error;
      },
    );
    return (loaded.current = load);
  }, [dispatch, sample]);

  /** Saves a new hook or setting of the user's and selects it. Throws a message the editor can show. */
  const saveMyPreset = useCallback(
    async (kind: PresetKind, draft: PresetDraft): Promise<void> => {
      if (sample) {
        const id = sampleId();
        const preset: PromptPreset = {
          title: draft.title,
          category: "Mine",
          description: draft.description,
          prompt: draft.prompt,
          slug: `mine-${kind}-${id}`,
          mineId: id,
        };
        dispatch({ type: "preset-saved", kind, preset, select: true });
        return;
      }
      const view = await createMarketing(api, projectType(kind), draft.title, presetData(draft));
      const preset = presetFromView(view, kind);
      if (!preset) throw new Error("Couldn't save this. Try again.");
      dispatch({ type: "preset-saved", kind, preset, select: true });
    },
    [dispatch, sample],
  );

  /** Saves changes to one of the user's own presets; a selected one stays selected with the new text. */
  const updateMyPreset = useCallback(
    async (kind: PresetKind, preset: PromptPreset, draft: PresetDraft): Promise<void> => {
      const id = preset.mineId;
      if (!id) throw new Error("Couldn't save this. Try again.");
      if (sample) {
        const next: PromptPreset = {
          ...preset,
          title: draft.title,
          description: draft.description,
          prompt: draft.prompt,
        };
        dispatch({ type: "preset-saved", kind, preset: next, select: false });
        return;
      }
      const view = await updateMarketing(api, id, { title: draft.title, data: presetData(draft) });
      const saved = presetFromView(view, kind);
      if (!saved) throw new Error("Couldn't save this. Try again.");
      dispatch({ type: "preset-saved", kind, preset: saved, select: false });
    },
    [dispatch, sample],
  );

  const deleteMyPreset = useCallback(
    (kind: PresetKind, preset: PromptPreset) => {
      if (preset.mineId) removeLater(preset.mineId, `${kind === "hook" ? "Hook" : "Setting"} deleted.`);
    },
    [removeLater],
  );

  return useMemo(
    () => ({ selectFormat, selectHook, selectSetting, ensurePresets, saveMyPreset, updateMyPreset, deleteMyPreset }),
    [selectFormat, selectHook, selectSetting, ensurePresets, saveMyPreset, updateMyPreset, deleteMyPreset],
  );
}
