"use client";

import { finalSection, mosaicAssets } from "@/components/landing/constants";
import { useAuthDialog } from "@/lib/auth/useAuthDialog";
import { useSignedIn } from "@/lib/auth/useSignedIn";
import { AccentHeading } from "../AccentHeading";
import { ActionPill } from "../ActionPill";
import { Mosaic } from "./Mosaic";
import styles from "./main.module.css";

/** The closing banner: one last invitation, over a slowly drifting wall of results. */
export function ExploreBanner() {
  const signedIn = useSignedIn();
  const openAuth = useAuthDialog();

  return (
    <section className={`landing-section ${styles.banner}`} aria-labelledby="explore-title">
      <Mosaic assets={mosaicAssets} />
      <div className={styles.content}>
        <p className="section-eyebrow">{finalSection.eyebrow}</p>
        <AccentHeading heading={finalSection.heading} id="explore-title" className={styles.title} />
        <p className={styles.description}>{finalSection.description}</p>
        {signedIn === false ? (
          <ActionPill onClick={() => openAuth({ mode: "sign-up", reason: "Sign up to get 20% off your first month" })}>
            Sign up and start creating
          </ActionPill>
        ) : (
          <ActionPill href={finalSection.cta.href}>{finalSection.cta.label}</ActionPill>
        )}
      </div>
    </section>
  );
}
