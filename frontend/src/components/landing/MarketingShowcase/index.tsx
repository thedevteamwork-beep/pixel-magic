"use client";

import { marketingSection, marketingStudioLink } from "@/components/landing/constants";
import { AccentHeading } from "../AccentHeading";
import { ActionPill } from "../ActionPill";
import { LandingMedia } from "../LandingMedia";
import { useLandingMotion, useTemplateFilters } from "../LandingProvider";
import styles from "./main.module.css";

export function MarketingShowcase() {
  const { motionEnabled } = useLandingMotion();
  const { setFilters } = useTemplateFilters();
  const { photo, video } = marketingSection.preview;

  return (
    <section className={`landing-section ${styles.section}`} id="marketing" aria-labelledby="marketing-heading">
      <div className={styles.copy}>
        <p className="section-eyebrow">{marketingSection.eyebrow}</p>
        <AccentHeading heading={marketingSection.heading} id="marketing-heading" className={styles.title} />
        <p className={styles.description}>{marketingSection.description}</p>
        <ul className={styles.points}>
          {marketingSection.points.map((point) => (
            <li key={point}>{point}</li>
          ))}
        </ul>
        <ActionPill
          href={marketingStudioLink.href}
          onClick={() => marketingStudioLink.filters && setFilters(marketingStudioLink.filters)}
        >
          {marketingSection.cta}
        </ActionPill>
      </div>
      <div className={styles.visual} aria-hidden="true">
        <div className={`${styles.card} ${styles.video}`}>
          <LandingMedia asset={video.asset} alt="" sizes="260px" behavior={motionEnabled ? "ambient" : "still"} />
          <span className={styles.label}>{video.label}</span>
        </div>
        <div className={`${styles.card} ${styles.photo}`}>
          <LandingMedia asset={photo.asset} alt="" sizes="185px" />
          <span className={styles.label}>{photo.label}</span>
        </div>
      </div>
    </section>
  );
}
