import type { ReactNode } from "react";
import { HeroFan, type HeroFanItem } from "@/components/ai-influencer/ExploreView";
import { galleryTemplates } from "@/components/marketing/templates";
import { galleryVideoUrl } from "@/lib/marketing/gallery";
import { heroSamples } from "@/lib/marketing/heroSamples";
import styles from "./main.module.css";

const fanItems: HeroFanItem[] = heroSamples(galleryTemplates).map((template) => ({
  key: template.templateKey,
  media: { kind: "video", src: galleryVideoUrl(template), alt: "" },
  label: template.category,
}));

/** The studio's opening: sample ads fanned out, the headline, and the composer (`children`) right under it. */
export function Hero({ children }: { children: ReactNode }) {
  return (
    <section className={styles.hero} aria-labelledby="marketing-hero-title">
      <p className={styles.eyebrow}>Marketing Studio</p>
      <HeroFan items={fanItems} className={styles.fan} />
      <h2 id="marketing-hero-title" className={styles.title}>
        Turn any product into a video ad
      </h2>
      <p className={styles.subtitle}>
        Pick a template or describe your own, add your product, and get a ready-to-post video.
      </p>
      <div className={styles.composer}>{children}</div>
    </section>
  );
}
