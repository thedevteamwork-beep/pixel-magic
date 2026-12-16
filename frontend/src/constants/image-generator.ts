/** Reference-image limits for the image studio. 30 MB is the server's ceiling for one image; each model's own cap is checked from its schema. */
export const MAX_REFERENCE_BYTES = 30 * 1024 * 1024;
export const REFERENCE_MIME_TYPES = ["image/jpeg", "image/png", "image/webp"] as const;
