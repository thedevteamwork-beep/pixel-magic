import { Skeleton } from "@/ui/Skeleton";
import styles from "./main.module.css";

/** The marketing studio's canvas and composer while it loads. */
export function MarketingSkeleton() {
  return (
    <div className={styles.page} role="status" aria-label="Opening the Marketing Studio">
      <Skeleton className={styles.title} />
      <Skeleton className={styles.tabs} />
      <div className={styles.grid}>
        {Array.from({ length: 6 }, (_, index) => (
          <Skeleton key={index} className={styles.card} />
        ))}
      </div>
      <Skeleton className={styles.composer} />
    </div>
  );
}
