import Link from "next/link";
import { Zap } from "lucide-react";
import styles from "./main.module.css";

export function Logo() {
  return (
    <Link href="/" className={styles.logo} aria-label="openmatte home">
      <span className={styles.logoMark}>
        <Zap size={20} fill="currentColor" strokeWidth={1.5} aria-hidden="true" />
      </span>
      <span>openmatte</span>
    </Link>
  );
}
