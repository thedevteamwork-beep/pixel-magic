import type { MetadataRoute } from "next";

const siteUrl = process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000";

const publicPages = [
  "/",
  "/image",
  "/video",
  "/upscale",
  "/influencer",
  "/marketing",
  "/pricing",
  "/privacy",
  "/terms",
  "/refunds",
] as const;

export default function sitemap(): MetadataRoute.Sitemap {
  return publicPages.map((path) => ({ url: new URL(path, siteUrl).toString() }));
}
