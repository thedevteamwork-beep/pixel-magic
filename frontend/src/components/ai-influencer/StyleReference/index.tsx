"use client";

import { ImagePlus } from "lucide-react";
import { useState } from "react";
import { MediaLibrary } from "@/components/media-library";
import { useAuthDialog } from "@/lib/auth/useAuthDialog";
import { useSignedIn } from "@/lib/auth/useSignedIn";
import { Modal } from "@/ui/Modal";
import type { StyleReference as SavedStyle } from "@/types/ai-influencer";
import { useInfluencer } from "../InfluencerContext";
import { PickedStyle } from "./PickedStyle";
import { StyleLibrary } from "./StyleLibrary";
import { useStyleReferences } from "./useStyleReferences";
import styles from "./main.module.css";

/**
 * The style reference in the Style section. Opens a library of the user's saved styles, where they can pick one or
 * upload a new image and name it. The picked style's image is sent with each Generate, after the face photo.
 */
export function StyleReference() {
  const { state, selectStyle, selectedModel, referencesUsed } = useInfluencer();
  const library = useStyleReferences();
  const signedIn = useSignedIn();
  const openAuth = useAuthDialog();
  const [open, setOpen] = useState(false);
  const [choosing, setChoosing] = useState(false);
  const busy = state.status === "generating";
  const picked = state.style;

  function showLibrary() {
    setOpen(true);
    void library.load();
  }

  /** Saved styles belong to an account: sign in over the page first, then the library opens. */
  function signIn() {
    openAuth({
      mode: signedIn === false ? "sign-up" : "sign-in",
      reason: "Create an account or log in to save and reuse style references.",
      onSignedIn: showLibrary,
    });
  }

  function openLibrary() {
    if (signedIn === false) signIn();
    else showLibrary();
  }

  function close() {
    setOpen(false);
    library.discardDraft();
  }

  function choose(style: SavedStyle) {
    selectStyle(style);
    close();
  }

  async function saveAndChoose() {
    const saved = await library.save();
    if (saved) choose(saved);
  }

  return (
    <div className={styles.reference}>
      {picked ? (
        <PickedStyle style={picked} disabled={busy} onChange={openLibrary} onRemove={() => selectStyle(null)} />
      ) : (
        <button type="button" className={styles.add} disabled={busy} onClick={openLibrary}>
          <span className={styles.addIcon} aria-hidden="true">
            <ImagePlus size={18} />
          </span>
          <strong>Add style reference</strong>
        </button>
      )}
      {picked && selectedModel && !referencesUsed.style && (
        <p className={styles.note}>
          {referencesUsed.photo
            ? "The current model takes one reference image, so it uses your photo instead of this style."
            : "Style references aren't used by the current model."}
        </p>
      )}
      <Modal open={open} onClose={close} title="Style references" className={styles.modal}>
        <StyleLibrary
          styles={library.styles}
          status={library.status}
          loadError={library.loadError}
          pickedId={picked?.id ?? null}
          draft={library.draft}
          name={library.name}
          draftError={library.draftError}
          saving={library.saving}
          onRetry={() => void library.load()}
          onSignIn={() => {
            close();
            signIn();
          }}
          onAdd={() => setChoosing(true)}
          onNameChange={library.changeName}
          onSave={() => void saveAndChoose()}
          onDiscard={library.discardDraft}
          onChoose={choose}
        />
      </Modal>
      <MediaLibrary
        open={choosing}
        title="Choose a style image"
        onClose={() => setChoosing(false)}
        onPick={(media) => {
          if (media.uploadId) library.pickPhoto({ uploadId: media.uploadId, url: media.url, name: media.name });
        }}
      />
    </div>
  );
}
