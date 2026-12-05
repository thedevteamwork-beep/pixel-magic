import { Suspense } from "react";
import { hero } from "../constants";
import { PricingFaq } from "../PricingFaq";
import { PricingSkeleton } from "../PricingSkeleton";
import { PricingView } from "../PricingView";
import styles from "./main.module.css";

/** The heading and FAQ render on the server; only the prices wait for the API. */
export function PricingPage() {
  return (
    <div className={styles.pricingPage}>
      <h1 className={styles.title}>{hero.title}</h1>
      <Suspense fallback={<PricingSkeleton />}>
        <PricingView />
      </Suspense>
      <PricingFaq />
    </div>
  );
}
