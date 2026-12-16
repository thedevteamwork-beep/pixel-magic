"use client";

import { Dices, Film, Info, Layers, LoaderCircle, Sparkles, Volume2, VolumeX, WandSparkles, X } from "lucide-react";
import { useId, type FormEvent, type RefObject } from "react";
import { MAX_ACTIVE_RENDERS, MAX_SHOT_PROMPT_LENGTH } from "@/components/video-generator/constants";
import { hasStandaloneAudio } from "@/lib/video-generator/models";
import { effectiveDuration, sendMode } from "@/lib/video-generator/settings";
import { promptLimit } from "@/lib/video-generator/validate";
import { totalDuration as shotsTotalDuration } from "@/lib/video-generator/multiShot";
import type { VideoInputs, VideoMode, VideoModel, VideoSettings, VideoShot } from "@/types/video-generator";
import { AudioOnlySection, InputsSection, type InputTarget } from "../InputsSection";
import { ShotTabs } from "../ShotTabs";
import { ChoiceTile, CountTile, DurationTile, ModelMenu, RatioShape } from "../PanelMenus";
import styles from "./main.module.css";

const resolutionHints: Record<string, string> = {
  "360p": "Draft",
  "480p": "Draft",
  "540p": "Draft",
  "720p": "HD",
  "1080p": "Full HD",
  "1440p": "2K",
  "2160p": "4K",
  "4K": "Ultra HD",
  "4k": "Ultra HD",
};
const placeholders: Record<VideoMode, string> = {
  text: "Describe your video: the scene, the subject, what happens and how the camera moves…",
  image: "Describe how the scene should move…",
  reference: "Describe the scene, e.g. the person in image 1 walks through the place in image 2…",
  motion: "Optional: describe the setting, outfit or mood…",
};

type DirectorPanelProps = {
  models: readonly VideoModel[];
  /** The selected model. */
  model: VideoModel;
  settings: VideoSettings;
  /** Credits for one video with these settings, from the backend; null while it loads. */
  creditsPerVideo: number | null;
  /** Why the price is what it is when the files change it ("Includes 10 s of reference video."). */
  creditNote?: string | null;
  /** What stops Generate: files or a prompt outside the model's limits, each with its fix. */
  blockers?: readonly string[];
  /** Upload fields the model's schema hides for these inputs: kept, not sent. */
  hiddenFields?: readonly string[];
  /** The schema's rule and required-field messages, shown next to the inputs. */
  schemaNotes?: readonly string[];
  /** False when signed out: Generate asks to sign in first. */
  signedIn: boolean | null;
  /** The video idea Generate adds a take to, by title; null when it starts a new one. */
  continuing: string | null;
  onNewIdea: () => void;
  inputs: VideoInputs;
  inputBusy: InputTarget | null;
  inputError: string;
  activeRenders: number;
  error: string | null;
  promptRef: RefObject<HTMLTextAreaElement | null>;
  onChange: (patch: Partial<VideoSettings>) => void;
  onModeChange: (mode: VideoMode) => void;
  onModelChange: (model: string) => void;
  onFiles: (target: InputTarget, files: readonly File[]) => void;
  onRemove: (target: InputTarget, id?: string) => void;
  onSwap: () => void;
  onClearInputs: () => void;
  onSurprise: () => void;
  onSubmit: (event: FormEvent<HTMLFormElement>) => void;
  multiShotEnabled?: boolean;
  shots?: readonly VideoShot[];
  activeShotIndex?: number;
  canAddShot?: boolean;
  onMultiShotToggle?: () => void;
  onShotSelect?: (index: number) => void;
  onShotAdd?: () => void;
  onShotRemove?: (index: number) => void;
  onShotChange?: (index: number, patch: Partial<VideoShot>) => void;
};

export function DirectorPanel(props: DirectorPanelProps) {
  const { model, settings, inputs, activeRenders, error, promptRef, onChange } = props;
  const id = useId();
  const duration = effectiveDuration(settings, inputs.clip, model);
  const credits = props.creditsPerVideo === null ? null : props.creditsPerVideo * settings.count;
  const queueFull = activeRenders >= MAX_ACTIVE_RENDERS;
  const panel = settings.mode;
  const mode = sendMode(model, panel, inputs);
  const promptOptional = mode === "image" || mode === "motion";
  const sound = settings.audio && model.audio;
  const msOn = Boolean(props.multiShotEnabled && props.shots && props.shots.length >= 1);
  const activeShot = msOn ? props.shots![props.activeShotIndex ?? 0] : undefined;
  const promptValue = msOn && activeShot ? activeShot.prompt : settings.prompt;
  const limit = msOn ? MAX_SHOT_PROMPT_LENGTH : promptLimit(model);
  const blockers = props.blockers ?? [];
  const blocked = blockers.length > 0;
  // A model with its own optional sound (Wan) shows one audio box with the text and frame inputs.
  const standaloneAudio = hasStandaloneAudio(model) && (panel === "text" || panel === "image");

  return (
    <form className={styles.panel} onSubmit={props.onSubmit} aria-label="Video direction" noValidate>
      <div className={styles.scroll}>
        <ModelMenu models={props.models} value={settings.model} model={model} onChange={props.onModelChange} />

        {panel !== "text" && (
          <InputsSection
            mode={panel}
            model={model}
            inputs={inputs}
            busy={props.inputBusy}
            aspectRatio={settings.aspectRatio}
            error={props.inputError}
            onModeChange={props.onModeChange}
            onFiles={props.onFiles}
            onRemove={props.onRemove}
            onSwap={props.onSwap}
            onClear={props.onClearInputs}
            onMatchRatio={(aspectRatio) => onChange({ aspectRatio })}
            hidden={props.hiddenFields}
            notes={props.schemaNotes}
          />
        )}

        {standaloneAudio && model.referenceAudio && (
          <AudioOnlySection
            model={model}
            audio={inputs.referenceAudio}
            busy={props.inputBusy === "referenceAudio"}
            error={panel === "text" ? props.inputError : ""}
            hidden={props.hiddenFields?.includes("reference_audio")}
            onFiles={(files) => props.onFiles("referenceAudio", files)}
            onRemove={(audioId) => props.onRemove("referenceAudio", audioId)}
          />
        )}

        <section className={styles.section}>
          <div className={styles.labelRow}>
            <label className={styles.label} htmlFor={`${id}-prompt`}>
              Prompt{promptOptional && <span className={styles.optional}>(optional)</span>}
            </label>
            <button type="button" className={styles.ghost} onClick={props.onSurprise} title="Load a random idea">
              <Dices size={13} aria-hidden="true" />
              Surprise me
            </button>
          </div>
          {msOn && props.shots && (
            <ShotTabs
              shots={props.shots}
              activeIndex={props.activeShotIndex ?? 0}
              canAdd={props.canAddShot ?? false}
              durations={model.durations}
              onSelect={props.onShotSelect!}
              onAdd={props.onShotAdd!}
              onRemove={props.onShotRemove!}
              onDurationChange={(index, duration) => props.onShotChange?.(index, { duration })}
            />
          )}
          <div className={styles.promptBox} data-invalid={Boolean(error)}>
            <textarea
              ref={promptRef}
              id={`${id}-prompt`}
              value={promptValue}
              maxLength={limit}
              rows={4}
              placeholder={
                msOn ? `Describe what happens in shot ${(props.activeShotIndex ?? 0) + 1}…` : placeholders[mode]
              }
              aria-invalid={Boolean(error)}
              aria-describedby={error ? `${id}-error` : undefined}
              onChange={(event) => {
                if (msOn) props.onShotChange?.(props.activeShotIndex ?? 0, { prompt: event.target.value });
                else onChange({ prompt: event.target.value });
              }}
            />
            <div className={styles.promptFooter}>
              {model.multiShot && (
                <button
                  type="button"
                  className={styles.chip}
                  aria-pressed={msOn}
                  onClick={props.onMultiShotToggle}
                  title="Break the video into multiple shots, each with its own prompt and duration"
                >
                  <Film size={13} aria-hidden="true" />
                  Multi-shot
                </button>
              )}
              <button
                type="button"
                className={styles.chip}
                aria-pressed={settings.enhancePrompt}
                onClick={() => onChange({ enhancePrompt: !settings.enhancePrompt })}
                title="Let the model expand your prompt with cinematic detail"
              >
                <WandSparkles size={13} aria-hidden="true" />
                Enhance
              </button>
              <button
                type="button"
                className={styles.chip}
                aria-pressed={sound}
                aria-label={model.audio ? (sound ? "Sound on" : "Sound off") : "No sound"}
                disabled={!model.audio}
                onClick={() => onChange({ audio: !settings.audio })}
                title={
                  model.audio
                    ? sound
                      ? "Sound on: generates synced sound and ambience"
                      : "Sound off: click to add synced sound"
                    : `${model.name} renders silent clips`
                }
              >
                {sound ? <Volume2 size={14} aria-hidden="true" /> : <VolumeX size={14} aria-hidden="true" />}
                {model.audio ? (sound ? "On" : "Off") : "Off"}
              </button>
              <span className={styles.count}>
                {promptValue.length}
                <span>/{limit}</span>
              </span>
              {promptValue && (
                <button
                  type="button"
                  className={styles.clear}
                  onClick={() => {
                    if (msOn) props.onShotChange?.(props.activeShotIndex ?? 0, { prompt: "" });
                    else onChange({ prompt: "" });
                    promptRef.current?.focus();
                  }}
                  aria-label="Clear prompt"
                >
                  <X size={13} aria-hidden="true" />
                </button>
              )}
            </div>
          </div>
          {error && (
            <p className={styles.error} id={`${id}-error`} role="alert">
              <Info size={13} aria-hidden="true" />
              {error}
            </p>
          )}
        </section>

        <div className={styles.tiles}>
          <DurationTile
            model={model}
            value={settings.duration}
            onChange={(value) => onChange({ duration: value })}
            lockedTo={
              msOn ? shotsTotalDuration(props.shots!) : panel === "motion" && inputs.clip ? duration : undefined
            }
          />
          {model.aspectRatios.length > 0 && (
            <ChoiceTile
              label="Aspect ratio"
              value={settings.aspectRatio}
              options={model.aspectRatios}
              onChange={(aspectRatio) => onChange({ aspectRatio })}
              render={(ratio) => (
                <>
                  <RatioShape ratio={ratio} />
                  {ratio}
                </>
              )}
            />
          )}
          {model.resolutions.length > 0 && (
            <ChoiceTile
              label="Resolution"
              value={settings.resolution}
              options={model.resolutions}
              onChange={(resolution) => onChange({ resolution })}
              hint={(resolution) => resolutionHints[resolution] ?? ""}
            />
          )}
          <CountTile value={settings.count} onChange={(count) => onChange({ count })} />
        </div>
      </div>

      <div className={styles.footer}>
        {props.continuing && (
          <p className={styles.continuing}>
            <Layers size={12} aria-hidden="true" />
            <span>
              Adding a take to <strong title={props.continuing}>{props.continuing}</strong>
            </span>
            <button type="button" onClick={props.onNewIdea}>
              Start new
            </button>
          </p>
        )}
        {blocked && (
          <p className={styles.blocked} id={`${id}-blocked`} role="alert">
            <Info size={12} aria-hidden="true" />
            <span>{blockers.join(" ")}</span>
          </p>
        )}
        <button
          type="submit"
          className={styles.generate}
          disabled={queueFull || blocked}
          aria-describedby={
            blocked ? `${id}-blocked` : queueFull || activeRenders > 0 ? `${id}-generate-note` : undefined
          }
        >
          <span>
            {queueFull
              ? "Queue full"
              : props.signedIn === false
                ? "Sign in to generate"
                : activeRenders
                  ? "Generate another"
                  : "Generate"}
          </span>
          {!queueFull && props.signedIn === true && (
            <span className={styles.price} aria-label={credits === null ? "Price loading" : `${credits} credits`}>
              <Sparkles size={15} fill="currentColor" aria-hidden="true" />
              {credits ?? "…"}
            </span>
          )}
        </button>
        {props.creditNote && credits !== null && !blocked && <p className={styles.priceNote}>{props.creditNote}</p>}
        {(queueFull || activeRenders > 0) && (
          <p className={styles.summary} id={`${id}-generate-note`}>
            {queueFull && <span>Up to {MAX_ACTIVE_RENDERS} videos can render at once.</span>}
            {activeRenders > 0 && (
              <span className={styles.rendering}>
                <LoaderCircle size={12} className={styles.spinner} aria-hidden="true" />
                {activeRenders} rendering
              </span>
            )}
          </p>
        )}
      </div>
    </form>
  );
}
