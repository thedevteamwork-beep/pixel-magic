"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { MAX_STYLE_NAME_LENGTH, styleNameRules } from "@/components/ai-influencer/constants";
import { listStyleReferences, saveStyleReference } from "@/lib/ai-influencer/styles";
import { api } from "@/lib/api/client";
import { isSessionEnded, messageForError } from "@/lib/generate/messages";
import { runValidators, trimContent } from "@/lib/validation/validators";
import type { StyleReference } from "@/types/ai-influencer";

export type LibraryStatus = "loading" | "ready" | "signed-out" | "error";

/** An image picked in the media library for a new style, before it is saved. It is already one of the user's uploads. */
export type StyleDraft = { uploadId: string; previewUrl: string };

/** The photo's name without its extension, as a starting name for the style. */
function nameFromPhoto(name: string): string {
  return name.replace(/\.[^.]+$/, "").slice(0, MAX_STYLE_NAME_LENGTH);
}

/** The user's saved styles, and a new one being added: pick a photo, name it, save. */
export function useStyleReferences() {
  const [styles, setStyles] = useState<StyleReference[]>([]);
  const [status, setStatus] = useState<LibraryStatus>("loading");
  const [loadError, setLoadError] = useState("");
  const [draft, setDraft] = useState<StyleDraft | null>(null);
  const [name, setName] = useState("");
  const [draftError, setDraftError] = useState("");
  const [saving, setSaving] = useState(false);
  const previewUrl = useRef<string | null>(null);

  const releasePreview = useCallback(() => {
    if (previewUrl.current) URL.revokeObjectURL(previewUrl.current);
    previewUrl.current = null;
  }, []);

  useEffect(() => releasePreview, [releasePreview]);

  /** Loads the list again, so every image link is fresh. */
  const load = useCallback(async () => {
    setStatus("loading");
    try {
      setStyles(await listStyleReferences(api));
      setStatus("ready");
    } catch (error) {
      setStatus(isSessionEnded(error) ? "signed-out" : "error");
      setLoadError(messageForError(error));
    }
  }, []);

  const pickPhoto = useCallback(
    (photo: { uploadId: string; url: string; name: string }) => {
      releasePreview();
      // A link made in this browser (a file just uploaded) is ours to revoke later; a signed link is not.
      if (photo.url.startsWith("blob:")) previewUrl.current = photo.url;
      setDraft({ uploadId: photo.uploadId, previewUrl: photo.url });
      setName(nameFromPhoto(photo.name));
      setDraftError("");
    },
    [releasePreview],
  );

  /** A new name clears the last error, which was about the old one. */
  const changeName = useCallback((value: string) => {
    setName(value);
    setDraftError("");
  }, []);

  const discardDraft = useCallback(() => {
    releasePreview();
    setDraft(null);
    setName("");
    setDraftError("");
  }, [releasePreview]);

  /** Saves the picked image as a named style. Resolves to the new style, or null when it failed. */
  const save = useCallback(async (): Promise<StyleReference | null> => {
    if (!draft || saving) return null;
    const nameError = runValidators(name, styleNameRules);
    if (nameError) {
      setDraftError(nameError);
      return null;
    }
    setSaving(true);
    setDraftError("");
    try {
      const style = await saveStyleReference(api, trimContent(name), draft.uploadId);
      setStyles((current) => [style, ...current]);
      discardDraft();
      return style;
    } catch (error) {
      setDraftError(messageForError(error));
      return null;
    } finally {
      setSaving(false);
    }
  }, [draft, saving, name, discardDraft]);

  return {
    styles,
    status,
    loadError,
    draft,
    name,
    changeName,
    draftError,
    saving,
    load,
    pickPhoto,
    discardDraft,
    save,
  };
}
