"use client";

import { useRef, useState, type ClipboardEvent } from "react";
import { MediaLibrary } from "@/components/media-library";
import { useInfluencer } from "../InfluencerContext";
import { AttachedPhoto } from "./AttachedPhoto";
import { UploadDropzone } from "./UploadDropzone";
import styles from "./main.module.css";

/** Optional face photo, chosen from the media library or dropped on the box. A dropped file is uploaded with the next Generate, if the selected model takes one. */
export function ReferenceUpload() {
  const { state, attachReference, attachLibraryPhoto, removeReference, selectedModel, modelTakesReference } =
    useInfluencer();
  const [error, setError] = useState("");
  const [open, setOpen] = useState(false);
  const fileInput = useRef<HTMLInputElement>(null);
  // The library needs a session; signed-out visitors pick a file, which is uploaded with Generate after sign-in.
  const signedOut = state.projectsStatus === "signed-out";
  const busy = state.status === "generating";
  // Shown inside the box, which keeps its height: the models load after the first paint, so a line below it would
  // push the whole panel down.
  const note = selectedModel && !modelTakesReference ? "Not used by the current model yet." : undefined;

  function pick(files: FileList | null) {
    const file = files?.[0];
    if (file) setError(attachReference(file) ?? "");
  }

  function paste(event: ClipboardEvent<HTMLDivElement>) {
    if (busy) return;
    const image = Array.from(event.clipboardData.items)
      .filter((item) => item.kind === "file" && item.type.startsWith("image/"))
      .map((item) => item.getAsFile())
      .find((file): file is File => file !== null);
    if (!image) return;
    event.preventDefault();
    const file = image.name ? image : new File([image], "pasted-photo.png", { type: image.type });
    setError(attachReference(file) ?? "");
  }

  return (
    <div onPaste={paste}>
      {state.reference ? (
        <AttachedPhoto photo={state.reference} note={note} disabled={busy} onRemove={removeReference} />
      ) : (
        <UploadDropzone
          note={note}
          disabled={busy}
          onBrowse={() => (signedOut ? fileInput.current?.click() : setOpen(true))}
          onFiles={pick}
        />
      )}
      <input
        ref={fileInput}
        type="file"
        accept="image/jpeg,image/png,image/webp"
        hidden
        onChange={(event) => {
          pick(event.target.files);
          event.target.value = "";
        }}
      />
      <MediaLibrary
        open={open && !signedOut}
        title="Choose your photo"
        onClose={() => setOpen(false)}
        onPick={(media) => {
          if (!media.uploadId) return;
          setError("");
          attachLibraryPhoto({ uploadId: media.uploadId, url: media.url, name: media.name });
        }}
      />
      {error && (
        <p className={styles.error} role="alert">
          {error}
        </p>
      )}
    </div>
  );
}
