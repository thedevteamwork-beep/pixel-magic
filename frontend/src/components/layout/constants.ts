import type { IconName } from "@/ui/Icon";

export type NavLink = {
  label: string;
  href: string;
};

export type StudioLink = NavLink & { icon: IconName };

/**
 * Shows the studio rail, the tool links on the left of every studio page. Off for now: the header lists the same
 * links.
 */
export const SHOW_STUDIO_RAIL = false;

/** The studios, in the left rail of every studio page. A studio is active on its own path. */
export const studioTools: readonly StudioLink[] = [
  { label: "Image", href: "/image", icon: "image" },
  { label: "Video", href: "/video", icon: "video" },
  { label: "Upscale", href: "/upscale", icon: "upscale" },
  { label: "Influencer", href: "/influencer", icon: "user" },
  { label: "Marketing", href: "/marketing", icon: "megaphone" },
];

/** Below the studios: where everything made in them is kept. */
export const studioLibrary: readonly StudioLink[] = [{ label: "Creations", href: "/creations", icon: "images" }];

type FooterColumn = {
  title: string;
  links: NavLink[];
};

/** Studio links shown in the left nav, same for all users. */
export const headerContent: { links: NavLink[] } = {
  links: [
    { label: "Image", href: "/image?model=gpt2_generate" },
    { label: "Video", href: "/video" },
    { label: "Influencer", href: "/influencer" },
    { label: "Marketing", href: "/marketing" },
    { label: "Upscale", href: "/upscale" },
  ],
};

/** Right-side links shown when signed in, before the account menu. */
export const signedInLinks: NavLink[] = [
  { label: "Pricing", href: "/pricing" },
  { label: "My creations", href: "/creations" },
];

/**
 * The site footer. Every link opens a real page, a home page section or a studio with that model picked.
 */
export const footerContent: {
  tagline: string;
  columns: FooterColumn[];
  wordmark: { title: string; accent: string };
  copyright: string;
  credits: { title: string; source: NavLink; people: string };
  backToTop: string;
} = {
  tagline: "Images, videos and characters from a few words. Every top model, in one place.",
  columns: [
    {
      title: "Studios",
      links: [
        { label: "Image", href: "/image?model=gpt2_generate" },
        { label: "Video", href: "/video" },
        { label: "Upscale", href: "/upscale" },
        { label: "Influencer", href: "/influencer" },
        { label: "Marketing", href: "/marketing" },
      ],
    },
    {
      title: "Video models",
      links: [
        { label: "Seedance 2.5", href: "/video?model=seedance25_generate" },
        { label: "Kling 3.0", href: "/video?model=klingv3_generate" },
        { label: "Veo 3.1 Fast", href: "/video?model=veo31Fast_generate" },
        { label: "Wan 2.6", href: "/video?model=wan26_generate" },
      ],
    },
    {
      title: "Image models",
      links: [
        { label: "GPT Image 2", href: "/image?model=gpt2_generate" },
        { label: "Nano Banana Pro", href: "/image?model=nanoBananaPro_generate" },
        { label: "Seedream 5.0 Pro", href: "/image?model=seedream5Pro_generate" },
        { label: "Flux.2 Pro", href: "/image?model=flux2Pro_generate" },
        { label: "Topaz Upscale", href: "/upscale" },
      ],
    },
    {
      title: "Explore",
      links: [
        { label: "Templates", href: "/#templates" },
        { label: "Before and after", href: "/#before-after" },
        { label: "Community", href: "/#community" },
        { label: "All models", href: "/#models" },
      ],
    },
    {
      title: "Account",
      links: [
        { label: "Pricing", href: "/pricing" },
        { label: "My creations", href: "/creations" },
        { label: "Account", href: "/account" },
        { label: "Terms & Conditions", href: "/terms" },
        { label: "Privacy Policy", href: "/privacy" },
        { label: "Refund Policy", href: "/refunds" },
        { label: "Contact: thedevteam.work@gmail.com", href: "mailto:thedevteam.work@gmail.com" },
      ],
    },
  ],
  wordmark: { title: "pixel", accent: "magic" },
  // Fixed string: reading the date at render time would make the page dynamic.
  copyright: "© 2026 Pixel Magic",
  credits: {
    title: "Preview imagery credits",
    source: { label: "Pexels", href: "https://www.pexels.com" },
    people: "Kelly, cottonbro studio, Mikhail Nilov, Lucius Crick, Natalie Bond, Nenyasha Manzvera, and Wayne Lee",
  },
  backToTop: "Back to top",
};
