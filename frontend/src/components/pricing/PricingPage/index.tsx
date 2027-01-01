import { Suspense } from "react";
import { loadCatalog } from "@/lib/api/catalog";
import { hero } from "../constants";
import { PricingFaq } from "../PricingFaq";
import { PricingSkeleton } from "../PricingSkeleton";
import { PricingView } from "../PricingView";
import styles from "./main.module.css";

/** The heading, FAQ and the plans' prices all render on the server; only the signed-in state loads in the browser. */
export async function PricingPage() {
  const catalog = await loadCatalog();
  return (
    <div className={styles.pricingPage}>
      <h1 className={styles.title}>{hero.title}</h1>
      <Suspense fallback={<PricingSkeleton />}>
        <PricingView initialCatalog={catalog} />
      </Suspense>
      <PricingFaq />
    </div>
  );
}
