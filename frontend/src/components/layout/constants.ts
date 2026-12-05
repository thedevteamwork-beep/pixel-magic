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

export const headerContent: { links: NavLink[] } = {
  links: [
    { label: "Explore", href: "/#top" },
    { label: "Image", href: "/image?model=gpt2_generate" },
    { label: "Video", href: "/video" },
    { label: "Upscale", href: "/upscale" },
    { label: "Influencer", href: "/influencer" },
    { label: "Marketing", href: "/marketing" },
    { label: "Templates", href: "/#templates" },
    { label: "Models", href: "/#models" },
    { label: "Pricing", href: "/pricing" },
  ],
};

/** Links shown in the header once the user is signed in. */
export const signedInLinks: NavLink[] = [
  { label: "Explore", href: "/#top" },
  { label: "Image", href: "/image?model=gpt2_generate" },
  { label: "Video", href: "/video" },
  { label: "Upscale", href: "/upscale" },
  { label: "Influencer", href: "/influencer" },
  { label: "Marketing", href: "/marketing" },
  { label: "My creations", href: "/creations" },
  { label: "Pricing", href: "/pricing" },
];

/**
 * The site footer. Every link opens a real page, a home page section or a studio with that model picked: add Terms,
 * Privacy or social links here once those pages exist.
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
        { label: "Marketing", href: "/#marketing" },
      ],
    },
    {
      title: "Video models",
      links: [
        { label: "Seedance 2.5", href: "/video?model=seedance25_generate" },
        { label: "Kling 3.0", href: "/video?model=klingv3_generate" },
        { label: "Veo 3.1 Fast", href: "/video?model=veo31Fast_generate" },
        { label: "Sora 2", href: "/video?model=sora2_generate" },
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
