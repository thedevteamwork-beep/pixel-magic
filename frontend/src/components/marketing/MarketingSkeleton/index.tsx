import { Skeleton } from "@/ui/Skeleton";
import styles from "./main.module.css";

const FAN = [styles.edge, styles.far, styles.near, styles.middle, styles.near, styles.far, styles.edge];
const COLUMNS = [
  [180, 260, 200],
  [260, 190, 230],
  [200, 240, 180],
  [240, 180, 260],
];

/** The marketing studio while it loads: the hero (fan, headline, composer), then the explore grid. */
export function MarketingSkeleton() {
  return (
    <div className={styles.page} role="status" aria-label="Opening the Marketing Studio">
      <h1 className={styles.srOnly}>Marketing Studio</h1>
      <div className={styles.hero}>
        <Skeleton className={styles.eyebrow} />
        <div className={styles.fan}>
          {FAN.map((size, index) => (
            <Skeleton key={index} className={`${styles.card} ${size}`} />
          ))}
        </div>
        <Skeleton className={styles.title} />
        <Skeleton className={styles.subtitle} />
        <Skeleton className={styles.composer} />
      </div>
      <div className={styles.explore}>
        <div className={styles.head}>
          <Skeleton className={styles.heading} />
          <Skeleton className={styles.chips} />
        </div>
        <div className={styles.grid}>
          {COLUMNS.map((column, index) => (
            <div key={index} className={styles.column}>
              {column.map((height, row) => (
                <Skeleton key={row} className={styles.tile} style={{ height }} />
              ))}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
