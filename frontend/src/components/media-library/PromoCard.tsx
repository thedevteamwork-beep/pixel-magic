import type { StaticImageData } from "next/image";
import Image from "next/image";
import Link from "next/link";
import beautyPortrait from "@/assets/images/ai-influencer/templates/duplicate/beauty.jpg";
import fashionPortrait from "@/assets/images/ai-influencer/templates/duplicate/fashion.jpg";
import luxuryPortrait from "@/assets/images/ai-influencer/templates/duplicate/luxury.jpg";
import streetwearPortrait from "@/assets/images/ai-influencer/templates/duplicate/streetwear.jpg";
import styles from "./main.module.css";

export type Promo = { title: string; href: string; cta: string; images: [StaticImageData, StaticImageData] };

/** Shown where a list of influencer portraits is empty. */
export const influencerPromo: Promo = {
  title: "Your influencers will show up here",
  href: "/influencer",
  cta: "Create your own AI influencer",
  images: [fashionPortrait, streetwearPortrait],
};

/** Shown where a list of generated images is empty. */
export const generationsPromo: Promo = {
  title: "Make your first image",
  href: "/image",
  cta: "Generate an image",
  images: [beautyPortrait, luxuryPortrait],
};

/** An empty tab's call to action: a headline, two portraits and a lime button. */
export function PromoCard({ promo, onNavigate }: { promo: Promo; onNavigate?: () => void }) {
  return (
    <div className={styles.promo}>
      <h3>{promo.title}</h3>
      <div className={styles.promoImages} aria-hidden="true">
        <Image src={promo.images[0]} alt="" sizes="260px" />
        <Image src={promo.images[1]} alt="" sizes="260px" />
      </div>
      <Link href={promo.href} className={styles.promoCta} onClick={onNavigate}>
        {promo.cta}
      </Link>
    </div>
  );
}
