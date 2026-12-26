"use client";

import type { CSSProperties } from "react";
import { durationMarks } from "@/helpers/studio";
import styles from "./main.module.css";

type DurationSliderProps = {
  /** Every selectable length, in seconds, ascending. */
  durations: readonly number[];
  value: number;
  onChange: (value: number) => void;
  /** Above the track; "Total duration" by default. */
  label?: string;
  /** Below the track, e.g. "Seedance 2.5 renders 4-30s clips. Longer clips cost more." */
  hint?: string;
};

/** A Higgsfield-style track: the fill and lime marker show the length, dots show the stops. */
export function DurationSlider({ durations, value, onChange, label = "Total duration", hint }: DurationSliderProps) {
  const marks = durationMarks(durations);
  const index = Math.max(0, durations.indexOf(value));
  const position = (stop: number) => (durations.length > 1 ? durations.indexOf(stop) / (durations.length - 1) : 0);
  return (
    <div className={styles.panel}>
      <div className={styles.head}>
        <p className={styles.label}>{label}</p>
        <p className={styles.value} aria-hidden="true">
          {value}s
        </p>
      </div>
      <div className={styles.track} style={{ "--p": position(value) } as CSSProperties}>
        <span className={styles.trackFill} aria-hidden="true" />
        {marks.map((mark) => (
          <span
            key={mark}
            className={styles.trackDot}
            style={{ "--p": position(mark) } as CSSProperties}
            data-past={mark <= value}
            aria-hidden="true"
          />
        ))}
        <span className={styles.trackThumb} aria-hidden="true" />
        <input
          type="range"
          min={0}
          max={durations.length - 1}
          step={1}
          value={index}
          aria-label={label}
          aria-valuetext={`${value} seconds`}
          data-autofocus
          onChange={(event) => onChange(durations[Number(event.target.value)])}
        />
      </div>
      <div className={styles.trackLabels} aria-hidden="true">
        {marks.map((mark) => (
          <button
            type="button"
            tabIndex={-1}
            key={mark}
            style={{ left: `${position(mark) * 100}%` }}
            onClick={() => onChange(mark)}
          >
            {mark}
          </button>
        ))}
      </div>
      {hint && <p className={styles.hint}>{hint}</p>}
    </div>
  );
}
