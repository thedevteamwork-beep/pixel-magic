import type { UploadFieldSchema, UploadLimits } from "./types.js";

/**
 * The upload fields video models share, so every model names and describes
 * them the same way and the studio can tell what a model takes by name:
 *   image             the start frame (each model's own field)
 *   end_image         the frame to land on (needs a start frame)
 *   reference_images  people, products or styles to keep (Reference to Video)
 *   video             a clip whose movement is copied (Motion Control)
 */
export const VIDEO_UPLOAD_FIELDS = {
  end: "end_image",
  references: "reference_images",
  clip: "video",
} as const;

export const FRAME_TYPES = [
  "image/jpeg",
  "image/jpg",
  "image/png",
  "image/webp",
] as const;

/** MP4 and QuickTime only: their length can be read from the file, and motion control is priced on it. */
export const CLIP_TYPES = ["video/mp4", "video/quicktime"] as const;

/**
 * MP3 and WAV, with every alias a browser or tool may send. Their length can
 * be read from the file (see lib/audioDuration.ts). Mirrors the default of
 * UPLOAD_AUDIO_MIME_TYPES: a field's list must name each alias it accepts.
 */
export const AUDIO_TYPES = [
  "audio/mpeg",
  "audio/mp3",
  "audio/wav",
  "audio/x-wav",
  "audio/wave",
] as const;

/** Every model passes its own limits, so each schema file shows its own numbers. */
export function endImageField(limits: UploadLimits): UploadFieldSchema {
  return {
    type: "image",
    description: "The frame the video ends on. Needs a start frame.",
    required: false,
    maxItems: 1,
    supportedContentTypes: [...FRAME_TYPES],
    limits,
  };
}

/** ByteDance's documented range for every Seedance image (start and end frames, references): 300 to 6000 pixels on each side. */
export const BYTEDANCE_REFERENCE_PIXELS = {
  minWidth: 300,
  minHeight: 300,
  maxWidth: 6000,
  maxHeight: 6000,
} satisfies UploadLimits;

export function referenceImagesField(
  maxItems: number,
  required: boolean,
  limits: UploadLimits,
): UploadFieldSchema {
  return {
    type: "image",
    description:
      "People, products or styles to keep in the video. Refer to them in the prompt as @Image1, @Image2…",
    required,
    maxItems,
    supportedContentTypes: [...FRAME_TYPES],
    limits,
  };
}

/** Veo takes up to three JPEG or PNG images of one subject; it makes an 8 second video from them. */
export function veoReferenceImagesField(
  limits: UploadLimits,
): UploadFieldSchema {
  return {
    type: "image",
    description:
      "Up to 3 images of one person, character or product to keep in the video. Needs an 8 second video and no start or end frame.",
    required: false,
    maxItems: 3,
    supportedContentTypes: ["image/jpeg", "image/png"],
    limits,
  };
}

export function motionClipField(limits: UploadLimits): UploadFieldSchema {
  return {
    type: "video",
    description:
      "A clip whose movement the character copies: up to 30 seconds, MP4 or MOV.",
    required: true,
    maxItems: 1,
    supportedContentTypes: [...CLIP_TYPES],
    limits,
  };
}
