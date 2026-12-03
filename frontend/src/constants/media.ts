/**
 * Where landing and template media is served from. This is our own CDN domain,
 * which forwards to the real storage, so pages never show where files live.
 * `/input1/...` is landing media; `/assets/...` is the marketing templates.
 */
export const MEDIA_BASE_URL = process.env.NEXT_PUBLIC_MEDIA_URL ?? "https://cdn.pixelmagic.io";
