import { ButtonWithLink } from "@/ui/Button";
import styles from "./main.module.css";

/** A checkout or payment link without a valid transaction: send them back to the plans. */
export function InvalidLink() {
  return (
    <div className={styles.invalid}>
      <p>This checkout link isn&apos;t valid. Pick a plan again to get a fresh one.</p>
      <ButtonWithLink href="/pricing">See plans</ButtonWithLink>
    </div>
  );
}
