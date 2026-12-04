/**
 * Where landing and template media is loaded from: our own site. next.config
 * forwards /media/* to the real storage, so pages never show where files live.
 * `/media/input1/...` is landing media and `/media/assets/...` is the marketing
 * templates. The full address (not just the path) is used so the image
 * optimizer fetches it like any remote image; next.config allows the same host.
 */
export const SITE_URL = (process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000").replace(/\/$/, "");
export const MEDIA_BASE_URL = `${SITE_URL}/media`;

/** The site-relative path of one of our media links, which is what the API takes. */
export function mediaPath(url: string): string {
  return url.startsWith(`${MEDIA_BASE_URL}/`) ? url.slice(SITE_URL.length) : url;
}
