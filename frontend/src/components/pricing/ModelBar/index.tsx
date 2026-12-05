import type { PublicModel } from "@/lib/api/types";
import { modelBarLabel } from "../constants";
import styles from "./main.module.css";

type ModelBarProps = {
  /** `null` until models load; the bar then shows only its label. */
  models: PublicModel[] | null;
};

/** One line: every plan opens every model, with the model names drifting past. */
export function ModelBar({ models }: ModelBarProps) {
  const names = [...new Set((models ?? []).map((m) => m.name))];

  return (
    <div className={styles.bar}>
      <p className={styles.barLabel}>{modelBarLabel}</p>
      {names.length > 0 && (
        <div className={styles.barNames}>
          <ul className={styles.barTrack} aria-label="Models">
            {[false, true].map((copy) =>
              names.map((name) => (
                <li key={`${copy}-${name}`} aria-hidden={copy || undefined}>
                  {name}
                </li>
              )),
            )}
          </ul>
        </div>
      )}
    </div>
  );
}
