"use client";

import { ChevronDown, Settings2 } from "lucide-react";
import {
  useCallback,
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
  type KeyboardEvent,
  type ReactNode,
} from "react";
import type { FieldSchema, PublicModel } from "@/lib/api/types";
import type { AdSettings } from "@/types/marketing";
import { RatioIcon } from "@/ui/RatioIcon";
import styles from "./main.module.css";

type SettingsMenuProps = {
  model: PublicModel;
  settings: AdSettings;
  onChange: (patch: Partial<AdSettings>) => void;
};

type ChoiceProps = {
  label: string;
  options: readonly string[];
  value: string | undefined;
  text: (option: string) => string;
  icon?: (option: string) => ReactNode;
  onPick: (option: string) => void;
};

const GAP = 8;
const EDGE = 12;
// Past this many options the choice is laid out as a grid of small tiles.
const DENSE_FROM = 8;

/** The values a string field offers; none when it is free text or missing. */
function offered(field: FieldSchema | undefined): string[] {
  return field?.type === "string" && field.enum ? field.enum : [];
}

function Choice({ label, options, value, text, icon, onPick }: ChoiceProps) {
  if (options.length === 0) return null;
  return (
    <div className={styles.settingRow} role="group" aria-label={label}>
      <span className={styles.settingLabel}>{label}</span>
      <div className={styles.pills} data-dense={options.length > DENSE_FROM}>
        {options.map((option) => (
          <button
            key={option}
            type="button"
            className={styles.pill}
            aria-pressed={option === value}
            onClick={() => onPick(option)}
          >
            {icon?.(option)}
            {text(option)}
          </button>
        ))}
      </div>
    </div>
  );
}

/** "8s · 9:16": opens the model's duration, aspect ratio, resolution and sound, each from its own schema. */
export function SettingsMenu({ model, settings, onChange }: SettingsMenuProps) {
  const [open, setOpen] = useState(false);
  const [anchor, setAnchor] = useState<DOMRect | null>(null);
  const [left, setLeft] = useState(0);
  const button = useRef<HTMLButtonElement>(null);
  const panel = useRef<HTMLDivElement>(null);
  const panelId = useId();
  const durations = offered(model.input.duration);
  const ratios = offered(model.input.aspect_ratio);
  const resolutions = offered(model.input.resolution);
  const hasAudio = model.input.audio?.type === "boolean";
  const summary = [settings.duration && `${settings.duration}s`, settings.aspectRatio].filter(Boolean).join(" · ");
  const spoken = [
    settings.duration && `${settings.duration} seconds`,
    settings.aspectRatio,
    settings.resolution,
    hasAudio && (settings.audio ? "sound on" : "sound off"),
  ]
    .filter(Boolean)
    .join(", ");

  const close = useCallback((restoreFocus: boolean) => {
    setOpen(false);
    if (restoreFocus) button.current?.focus();
  }, []);

  function toggle() {
    if (open) return close(false);
    setAnchor(button.current?.getBoundingClientRect() ?? null);
    setOpen(true);
  }

  // Keep the panel on screen, then put focus on the first chosen value.
  useLayoutEffect(() => {
    if (!open || !anchor || !panel.current) return;
    const width = panel.current.offsetWidth;
    setLeft(Math.max(EDGE, Math.min(anchor.left, window.innerWidth - width - EDGE)));
    panel.current.querySelector<HTMLButtonElement>('[aria-pressed="true"]')?.focus({ preventScroll: true });
  }, [open, anchor]);

  useEffect(() => {
    if (!open) return;
    const outside = (event: PointerEvent) => {
      const target = event.target as Node;
      if (!panel.current?.contains(target) && !button.current?.contains(target)) close(false);
    };
    const away = () => close(false);
    document.addEventListener("pointerdown", outside);
    window.addEventListener("resize", away);
    return () => {
      document.removeEventListener("pointerdown", outside);
      window.removeEventListener("resize", away);
    };
  }, [open, close]);

  function onPanelKey(event: KeyboardEvent<HTMLDivElement>) {
    if (event.key !== "Escape") return;
    event.preventDefault();
    close(true);
  }

  return (
    <>
      <button
        ref={button}
        type="button"
        className={styles.settingsButton}
        aria-expanded={open}
        aria-controls={open ? panelId : undefined}
        aria-label={`Settings: ${spoken}`}
        title="Settings"
        onClick={toggle}
      >
        <Settings2 size={15} aria-hidden="true" />
        {summary}
        <ChevronDown size={13} aria-hidden="true" />
      </button>
      {open && anchor && (
        <div
          ref={panel}
          id={panelId}
          role="dialog"
          aria-label="Video settings"
          className={styles.settingsPanel}
          style={{ left, bottom: window.innerHeight - anchor.top + GAP }}
          onKeyDown={onPanelKey}
        >
          <Choice
            label="Duration"
            options={durations}
            value={settings.duration}
            text={(option) => `${option}s`}
            onPick={(duration) => onChange({ duration })}
          />
          <Choice
            label="Aspect ratio"
            options={ratios}
            value={settings.aspectRatio}
            text={(option) => option}
            icon={(option) => <RatioIcon ratio={option} />}
            onPick={(aspectRatio) => onChange({ aspectRatio })}
          />
          <Choice
            label="Resolution"
            options={resolutions}
            value={settings.resolution}
            text={(option) => option}
            onPick={(resolution) => onChange({ resolution })}
          />
          {hasAudio && (
            <Choice
              label="Sound"
              options={["on", "off"]}
              value={settings.audio ? "on" : "off"}
              text={(option) => (option === "on" ? "On" : "Off")}
              onPick={(option) => onChange({ audio: option === "on" })}
            />
          )}
        </div>
      )}
    </>
  );
}
