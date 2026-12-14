"use client";

import { Check, ChevronDown, Plus, X } from "lucide-react";
import type { VideoShot } from "@/types/video-generator";
import { Flyout } from "../Flyout";
import styles from "./main.module.css";

type ShotTabsProps = {
  shots: readonly VideoShot[];
  activeIndex: number;
  canAdd: boolean;
  durations: readonly number[];
  onSelect: (index: number) => void;
  onAdd: () => void;
  onRemove: (index: number) => void;
  onDurationChange: (index: number, duration: number) => void;
};

export function ShotTabs({ shots, activeIndex, canAdd, durations, onSelect, onAdd, onRemove, onDurationChange }: ShotTabsProps) {
  return (
    <div className={styles.tabs} role="tablist" aria-label="Video shots">
      {shots.map((shot, index) => (
        <div
          key={shot.id}
          role="tab"
          className={styles.tab}
          aria-selected={index === activeIndex}
          onClick={() => onSelect(index)}
        >
          <span className={styles.shotLabel}>Shot {index + 1}</span>
          <Flyout
            label={`Shot ${index + 1} duration: ${shot.duration} seconds. Change`}
            placement="below"
            width={120}
            role="listbox"
            panelLabel="Duration"
            triggerClassName={styles.durationTrigger}
            trigger={
              <>
                {shot.duration}s
                <ChevronDown size={10} aria-hidden="true" />
              </>
            }
          >
            {(close) =>
              durations.map((d) => (
                <button
                  type="button"
                  role="option"
                  key={d}
                  aria-selected={d === shot.duration}
                  className={styles.durationOption}
                  onClick={(event) => {
                    event.stopPropagation();
                    onDurationChange(index, d);
                    close();
                  }}
                >
                  {d}s
                  {d === shot.duration && <Check size={13} aria-hidden="true" />}
                </button>
              ))
            }
          </Flyout>
          {shots.length > 1 && (
            <span
              className={styles.remove}
              role="button"
              tabIndex={-1}
              aria-label={`Remove shot ${index + 1}`}
              onClick={(event) => {
                event.stopPropagation();
                onRemove(index);
              }}
            >
              <X size={10} aria-hidden="true" />
            </span>
          )}
        </div>
      ))}
      {canAdd && (
        <button type="button" className={styles.add} onClick={onAdd} aria-label="Add shot">
          <Plus size={13} aria-hidden="true" />
        </button>
      )}
    </div>
  );
}
