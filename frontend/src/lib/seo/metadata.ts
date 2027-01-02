import type { Metadata } from "next";

export const SITE_NAME = "openmatte";
export const HOME_TITLE = "openmatte | AI Image & Video Studio";
export const SITE_DESCRIPTION =
  "Create AI images and videos in one studio. Generate from prompts, animate stills, upscale images, build consistent AI characters, and make product ads.";

/**
 * Only production builds may be indexed. Netlify sets `CONTEXT` at build time ("production", "deploy-preview",
 * "branch-deploy"); local builds leave it unset.
 */
export const isIndexableDeploy = !process.env.CONTEXT || process.env.CONTEXT === "production";

/**
 * The link-preview picture made by `app/opengraph-image.tsx`. Next.js adds it on its own only to pages that don't set
 * `openGraph`, so pages built with `pageMetadata` name it here. Keep in step with that file's `size` and `alt`.
 */
const SHARE_IMAGE = {
  url: "/opengraph-image",
  width: 1200,
  height: 630,
  type: "image/png",
  alt: "openmatte — AI image and video studio",
};

type PageSeo = {
  /** The page name; the layout's title template adds "— openmatte". */
  title: string;
  description: string;
  /** The page's own path, e.g. "/upscale". */
  path: string;
};

/**
 * Title, description and canonical for a public page, repeated in the link-preview tags (Open Graph and X).
 * Next.js replaces the layout's `openGraph` and `twitter` instead of merging them, so a page that sets only
 * `title` would share the home page's preview.
 */
export function pageMetadata({ title, description, path }: PageSeo): Metadata {
  const shareTitle = `${title} — ${SITE_NAME}`;
  return {
    title,
    description,
    alternates: { canonical: path },
    openGraph: {
      title: shareTitle,
      description,
      url: path,
      type: "website",
      siteName: SITE_NAME,
      images: [SHARE_IMAGE],
    },
    twitter: { card: "summary_large_image", title: shareTitle, description, images: [SHARE_IMAGE] },
  };
}
