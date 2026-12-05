import { Skeleton } from "@/ui/Skeleton";
import styles from "./main.module.css";

/** The prices' shape while they load: tabs and three plan cards. The heading is already on the page. */
export function PricingSkeleton() {
  return (
    <div role="status" aria-label="Loading prices" className={styles.skeleton}>
      <Skeleton className="h-10 w-80 max-w-full rounded-full" />
      <div className={styles.skeletonCards}>
        {[0, 1, 2].map((i) => (
          <Skeleton key={i} className="h-[420px] w-full rounded-[var(--radius-panel)]" />
        ))}
      </div>
    </div>
  );
}
