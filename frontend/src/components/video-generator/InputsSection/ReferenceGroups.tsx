"use client";

import { Info, LoaderCircle, Music, Plus, X } from "lucide-react";
import { useRef } from "react";
import { limitsHint, totalSeconds } from "@/lib/generate/uploadLimits";
import { uploadLimitsOf, VIDEO_FIELDS } from "@/lib/video-generator/models";
import type { AudioClip, MotionClip, VideoModel } from "@/types/video-generator";
import styles from "./main.module.css";

const secondsText = (seconds: number) => `${Number(seconds.toFixed(1))} s`;

/** "2 of 3 files · 12 of 30 s": what is used against what the model allows. */
function runningTotal(count: number, max: number, seconds: number, maxSeconds?: number): string {
  const parts = [`${count} of ${max} ${max === 1 ? "file" : "files"}`];
  if (maxSeconds !== undefined) parts.push(`${Math.ceil(seconds)} of ${maxSeconds} s`);
  return parts.join(" · ");
}

function AddButton({
  label,
  accept,
  disabled,
  busy,
  onFiles,
}: {
  label: string;
  accept: string;
  disabled: boolean;
  busy: boolean;
  onFiles: (files: readonly File[]) => void;
}) {
  const input = useRef<HTMLInputElement>(null);
  return (
    <>
      <button
        type="button"
        className={styles.addRow}
        disabled={disabled || busy}
        onClick={() => input.current?.click()}
      >
        {busy ? (
          <LoaderCircle size={14} className={styles.spinner} aria-hidden="true" />
        ) : (
          <Plus size={14} aria-hidden="true" />
        )}
        {label}
      </button>
      <input
        ref={input}
        type="file"
        accept={accept}
        multiple
        hidden
        aria-label={label}
        onChange={(event) => {
          onFiles(Array.from(event.target.files ?? []));
          event.currentTarget.value = "";
        }}
      />
    </>
  );
}

type GroupProps = {
  model: VideoModel;
  busy: boolean;
  onFiles: (files: readonly File[]) => void;
  onRemove: (id: string) => void;
};

/** The reference videos: a tile each with its length, a running total, and what the model accepts. */
export function VideoGroup({ model, videos, busy, onFiles, onRemove }: GroupProps & { videos: MotionClip[] }) {
  const field = model.referenceVideos;
  if (!field) return null;
  const limits = uploadLimitsOf(model, VIDEO_FIELDS.referenceVideos);
  const used = videos.slice(0, field.max);
  const seconds = totalSeconds(used.map((video) => ({ seconds: video.duration })));
  const over = limits?.maxTotalSeconds !== undefined && seconds > limits.maxTotalSeconds;
  return (
    <div className={styles.group} aria-label="Reference videos" role="group">
      <div className={styles.groupHead}>
        <span>Videos</span>
        <span className={styles.total} data-over={over}>
          {runningTotal(used.length, field.max, seconds, limits?.maxTotalSeconds)}
        </span>
      </div>
      <div className={styles.grid}>
        {videos.map((video, index) => (
          <div key={video.id} className={styles.thumb} data-unused={index >= field.max}>
            <video src={`${video.url}#t=0.1`} preload="metadata" muted playsInline aria-hidden="true" />
            <span className={styles.index}>{`V${index + 1}`}</span>
            <span className={styles.caption}>{secondsText(video.duration)}</span>
            <button
              type="button"
              className={styles.remove}
              onClick={() => onRemove(video.id)}
              aria-label={`Remove video ${index + 1}: ${video.name}`}
            >
              <X size={12} aria-hidden="true" />
            </button>
          </div>
        ))}
      </div>
      <AddButton
        label="Add videos"
        accept={field.types.join(",")}
        disabled={videos.length >= field.max}
        busy={busy}
        onFiles={onFiles}
      />
      <p className={styles.hint}>
        <Info size={12} aria-hidden="true" />
        <span>
          {limitsHint(field.types, limits)}.
          {model.source.input[VIDEO_FIELDS.referenceVideos]?.description
            ? ` ${model.source.input[VIDEO_FIELDS.referenceVideos]?.description}`
            : ""}
        </span>
      </p>
    </div>
  );
}

/** The reference audio: a row each with its name, length and a player, a running total, and what is accepted. */
export function AudioGroup({ model, audio, busy, onFiles, onRemove }: GroupProps & { audio: AudioClip[] }) {
  const field = model.referenceAudio;
  if (!field) return null;
  const limits = uploadLimitsOf(model, VIDEO_FIELDS.referenceAudio);
  const used = audio.slice(0, field.max);
  const seconds = totalSeconds(used.map((file) => ({ seconds: file.duration })));
  const over = limits?.maxTotalSeconds !== undefined && seconds > limits.maxTotalSeconds;
  const about = model.source.input[VIDEO_FIELDS.referenceAudio]?.description;
  return (
    <div className={styles.group} aria-label="Reference audio" role="group">
      <div className={styles.groupHead}>
        <span>Audio</span>
        <span className={styles.total} data-over={over}>
          {runningTotal(used.length, field.max, seconds, limits?.maxTotalSeconds)}
        </span>
      </div>
      {audio.length > 0 && (
        <ul className={styles.rows}>
          {audio.map((file, index) => (
            <li key={file.id} className={styles.row} data-unused={index >= field.max}>
              <Music size={14} aria-hidden="true" />
              <span className={styles.rowName} title={file.name}>
                {file.name}
              </span>
              {file.duration > 0 && <span className={styles.rowLength}>{secondsText(file.duration)}</span>}
              <audio controls preload="none" src={file.url} aria-label={`Play ${file.name}`} />
              <button
                type="button"
                className={styles.rowRemove}
                onClick={() => onRemove(file.id)}
                aria-label={`Remove audio ${index + 1}: ${file.name}`}
              >
                <X size={12} aria-hidden="true" />
              </button>
            </li>
          ))}
        </ul>
      )}
      <AddButton
        label="Add audio"
        accept={field.types.join(",")}
        disabled={audio.length >= field.max}
        busy={busy}
        onFiles={onFiles}
      />
      <p className={styles.hint}>
        <Info size={12} aria-hidden="true" />
        <span>
          {limitsHint(field.types, limits)}.{about ? ` ${about}` : ""}
        </span>
      </p>
    </div>
  );
}
