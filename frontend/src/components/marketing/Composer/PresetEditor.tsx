"use client";

import { useState, type FormEvent } from "react";
import { messageForError } from "@/lib/generate/messages";
import { copyTitle, PRESET_DESCRIPTION_MAX, PRESET_PROMPT_MAX, PRESET_TITLE_MAX } from "@/lib/marketing/presets";
import type { PromptPreset } from "@/types/marketing";
import { Button } from "@/ui/Button";
import { Modal } from "@/ui/Modal";
import { useMarketing } from "../MarketingContext";
import type { PresetKind } from "../MarketingContext/usePresetActions";
import styles from "./main.module.css";

type PresetEditorProps = {
  open: boolean;
  onClose: () => void;
  kind: PresetKind;
  /** The preset being copied or changed; none for a blank one. */
  preset?: PresetEditorTarget;
  /** Called after a save, so the picker can close. */
  onSaved: () => void;
};

export type PresetEditorTarget = PromptPreset;

/** A blank preset, a copy of a built-in one, or one of the user's own to change or delete. */
export function PresetEditor({ open, onClose, kind, preset, onSaved }: PresetEditorProps) {
  const noun = kind === "hook" ? "hook" : "setting";
  const title = !preset ? `New ${noun}` : preset.mineId ? `Edit ${noun}` : `Make your own ${noun}`;
  return (
    <Modal open={open} onClose={onClose} title={title} className={styles.dialog}>
      <Form onClose={onClose} kind={kind} preset={preset} onSaved={onSaved} />
    </Modal>
  );
}

function Form({ onClose, kind, preset, onSaved }: Omit<PresetEditorProps, "open">) {
  const { myHooks, mySettings, saveMyPreset, updateMyPreset, deleteMyPreset } = useMarketing();
  const noun = kind === "hook" ? "hook" : "setting";
  const mine = Boolean(preset?.mineId);
  const taken = (kind === "hook" ? myHooks : mySettings).map((p) => p.title);
  const [name, setName] = useState(preset ? (mine ? preset.title : copyTitle(preset.title, taken)) : "");
  const [description, setDescription] = useState(preset?.description ?? "");
  const [prompt, setPrompt] = useState(preset?.prompt ?? "");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const draft = { title: name.trim(), description: description.trim(), prompt: prompt.trim() };
  const ready = Boolean(draft.title && draft.prompt);

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    if (!ready || saving) return;
    setSaving(true);
    setError("");
    try {
      if (preset && mine) await updateMyPreset(kind, preset, draft);
      else await saveMyPreset(kind, { ...draft, ...(preset && { sourceTitle: preset.title }) });
      onClose();
      onSaved();
    } catch (failure) {
      setError(messageForError(failure));
      setSaving(false);
    }
  }

  return (
    <form className={styles.form} onSubmit={(event) => void handleSubmit(event)}>
      <label className={styles.field}>
        Name
        <input
          value={name}
          maxLength={PRESET_TITLE_MAX}
          required
          autoFocus
          onChange={(event) => setName(event.target.value)}
        />
      </label>
      <label className={styles.field}>
        <span>
          Short description <small>(optional)</small>
        </span>
        <input
          value={description}
          maxLength={PRESET_DESCRIPTION_MAX}
          onChange={(event) => setDescription(event.target.value)}
        />
      </label>
      <label className={styles.field}>
        What should happen in the ad
        <textarea
          value={prompt}
          maxLength={PRESET_PROMPT_MAX}
          rows={6}
          required
          placeholder={`Describe the ${noun} in a few sentences.`}
          onChange={(event) => setPrompt(event.target.value)}
        />
        <small className={styles.count}>
          {prompt.length}/{PRESET_PROMPT_MAX}
        </small>
      </label>
      {error && (
        <p className={styles.error} role="alert">
          {error}
        </p>
      )}
      <div className={styles.actions}>
        {preset && mine && (
          <Button
            variant="ghost"
            onClick={() => {
              deleteMyPreset(kind, preset);
              onClose();
            }}
          >
            Delete
          </Button>
        )}
        <Button variant="ghost" onClick={onClose}>
          Cancel
        </Button>
        <Button type="submit" disabled={!ready || saving}>
          {saving ? "Saving…" : mine ? "Save changes" : `Save as my ${noun}`}
        </Button>
      </div>
    </form>
  );
}
