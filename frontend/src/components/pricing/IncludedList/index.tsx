import { Check } from "lucide-react";
import { included } from "../constants";
import styles from "./main.module.css";

/** The tinted box every plan and pack shows: what is open to everyone. */
export function IncludedList() {
  return (
    <div className={styles.included}>
      <span className={styles.includedBadge}>{included.label}</span>
      <ul className={styles.includedLines}>
        {included.lines.map((line) => (
          <li key={line}>
            <Check aria-hidden="true" size={14} className={styles.includedCheck} />
            {line}
          </li>
        ))}
      </ul>
    </div>
  );
}
