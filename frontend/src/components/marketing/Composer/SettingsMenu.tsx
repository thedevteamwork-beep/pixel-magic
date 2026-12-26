"use client";

import { Settings2 } from "lucide-react";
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
import { OptionMenu } from "@/ui/OptionMenu";
import { RatioIcon } from "@/ui/RatioIcon";
import { DurationMenu } from "./DurationMenu";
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
// Past this many options a menu chip lays its options out in four columns.
const GRID_FROM = 6;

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

/**
 * The model's video settings as chips: aspect ratio and duration, then "More settings" (resolution and sound), each
 * from the model's own schema. A setting the model doesn't offer isn't shown.
 */
export function SettingsMenu({ model, settings, onChange }: SettingsMenuProps) {
  const ratios = offered(model.input.aspect_ratio);
  return (
    <>
      {ratios.length > 0 && (
        <OptionMenu
          label="Aspect ratio"
          icon={<RatioIcon ratio={settings.aspectRatio || ratios[0]} />}
          value={settings.aspectRatio}
          options={ratios.map((ratio) => ({ value: ratio, label: ratio, icon: <RatioIcon ratio={ratio} size={22} /> }))}
          columns={ratios.length > GRID_FROM ? 4 : 3}
          onChange={(aspectRatio) => onChange({ aspectRatio })}
        />
      )}
      <DurationMenu model={model} value={settings.duration} onChange={(duration) => onChange({ duration })} />
      <MoreSettings model={model} settings={settings} onChange={onChange} />
    </>
  );
}

/** "⚙": the model's resolution and sound, in a small panel above the button. */
function MoreSettings({ model, settings, onChange }: SettingsMenuProps) {
  const [open, setOpen] = useState(false);
  const [anchor, setAnchor] = useState<DOMRect | null>(null);
  const [left, setLeft] = useState(0);
  const button = useRef<HTMLButtonElement>(null);
  const panel = useRef<HTMLDivElement>(null);
  const panelId = useId();
  const resolutions = offered(model.input.resolution);
  const hasAudio = model.input.audio?.type === "boolean";
  const spoken = [settings.resolution, hasAudio && (settings.audio ? "sound on" : "sound off")]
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
    // Only close when the button the panel is anchored to actually moved under it: scrolling the
    // panel's own content doesn't move it, and neither does a trackpad's trailing momentum scroll
    // still firing after the gesture that opened this panel already ended.
    const scrolled = () => {
      const rect = button.current?.getBoundingClientRect();
      if (rect && anchor && Math.abs(rect.top - anchor.top) < 1 && Math.abs(rect.left - anchor.left) < 1) return;
      close(false);
    };
    document.addEventListener("pointerdown", outside);
    window.addEventListener("resize", away);
    window.addEventListener("scroll", scrolled, true);
    return () => {
      document.removeEventListener("pointerdown", outside);
      window.removeEventListener("resize", away);
      window.removeEventListener("scroll", scrolled, true);
    };
  }, [open, close, anchor]);

  function onPanelKey(event: KeyboardEvent<HTMLDivElement>) {
    if (event.key !== "Escape") return;
    event.preventDefault();
    close(true);
  }

  if (resolutions.length === 0 && !hasAudio) return null;
  return (
    <>
      <button
        ref={button}
        type="button"
        className={styles.iconChip}
        aria-expanded={open}
        aria-controls={open ? panelId : undefined}
        aria-label={`More settings: ${spoken}`}
        title="More settings"
        onClick={toggle}
      >
        <Settings2 size={16} aria-hidden="true" />
      </button>
      {open && anchor && (
        <div
          ref={panel}
          id={panelId}
          role="dialog"
          aria-label="More settings"
          className={styles.settingsPanel}
          style={{ left, bottom: window.innerHeight - anchor.top + GAP }}
          onKeyDown={onPanelKey}
        >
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
