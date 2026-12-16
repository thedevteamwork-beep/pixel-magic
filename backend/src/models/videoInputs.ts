import type { SchemaRule, UploadFieldSchema, UploadLimits } from "./types.js";

/**
 * Rules several video models share (json-logic over the field counts and
 * option values; see schemaLogic.ts). A rule fails while its `when` is truthy.
 */

/** Veo 3.1 makes a video from reference images only at 8 seconds, with no start or end frame (Google does not say they can be combined). */
export const VEO_REFERENCE_RULES: SchemaRule[] = [
  {
    when: {
      and: [
        { ">": [{ var: "reference_images" }, 0] },
        { "!==": [{ var: "duration" }, "8"] },
      ],
    },
    message:
      "Reference images need an 8 second video. Choose 8 seconds, or remove the reference images.",
  },
  {
    when: {
      and: [
        { ">": [{ var: "reference_images" }, 0] },
        {
          or: [
            { ">": [{ var: "image" }, 0] },
            { ">": [{ var: "end_image" }, 0] },
          ],
        },
      ],
    },
    message:
      "Reference images can't be used with a start or end frame. Remove one or the other.",
  },
];

/** Seedance 2.0, 2.0 Fast and 2.5 take reference audio only with a reference image or video (BytePlus rejects it otherwise). */
export const SEEDANCE_AUDIO_RULES: SchemaRule[] = [
  {
    when: {
      and: [
        { ">": [{ var: "reference_audio" }, 0] },
        { "!": [{ ">": [{ var: "reference_images" }, 0] }] },
        { "!": [{ ">": [{ var: "reference_videos" }, 0] }] },
      ],
    },
    message: "Add a reference image or video to use reference audio.",
  },
];

/**
 * The upload fields video models share, so every model names and describes
 * them the same way and the studio can tell what a model takes by name:
 *   image             the start frame (each model's own field)
 *   end_image         the frame to land on (needs a start frame)
 *   reference_images  people, products or styles to keep (Reference to Video)
 *   reference_videos  clips to keep a person, motion or style from (Reference to Video)
 *   reference_audio   sound to match or use (voice, music)
 *   video             a clip whose movement is copied (Motion Control)
 */
export const VIDEO_UPLOAD_FIELDS = {
  end: "end_image",
  references: "reference_images",
  referenceVideos: "reference_videos",
  referenceAudio: "reference_audio",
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

/**
 * Clips to keep a person, motion or style from. MP4 or MOV only (their length
 * can be read). `mention` is how the prompt names them: @Video1, @Video2…
 * Pixel and frame-rate limits on a clip are not checked: the provider rejects those.
 */
export function referenceVideosField(
  maxItems: number,
  limits: UploadLimits,
  mention = "@Video",
): UploadFieldSchema {
  return {
    type: "video",
    description: `Clips to keep a person, motion or style from: up to ${maxItems}, MP4 or MOV. Refer to them in the prompt as ${mention}1, ${mention}2…`,
    required: false,
    maxItems,
    supportedContentTypes: [...CLIP_TYPES],
    limits,
  };
}

/** Sound to match or use: MP3 or WAV. A model that takes one unnamed track (Wan) passes its own description. */
export function referenceAudioField(
  maxItems: number,
  limits: UploadLimits,
  description = `Sound to use in the video, such as a voice or music: up to ${maxItems}, MP3 or WAV. Refer to them in the prompt as @Audio1, @Audio2…`,
): UploadFieldSchema {
  return {
    type: "audio",
    description,
    required: false,
    maxItems,
    supportedContentTypes: [...AUDIO_TYPES],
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
