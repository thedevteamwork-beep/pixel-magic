import { imageUrls } from "./falModel.js";
import type { PredictionInput } from "./types.js";

type Role =
  | "first_frame"
  | "last_frame"
  | "reference_image"
  | "reference_video"
  | "reference_audio";

const image = (url: string, role: Role) => ({
  type: "image_url",
  image_url: { url },
  role,
});

const video = (url: string) => ({
  type: "video_url",
  video_url: { url },
  role: "reference_video" satisfies Role,
});

const audio = (url: string) => ({
  type: "audio_url",
  audio_url: { url },
  role: "reference_audio" satisfies Role,
});

type ContentOptions = {
  references: boolean;
  endFrame: boolean;
  /** Reference audio alone makes it a reference job (Seedance 2.5 Flash); elsewhere audio needs an image or a video. */
  audioAlone?: boolean;
};

/**
 * The `content` of a Seedance task: the prompt, then the media. References
 * (images, videos, audio, in that order) win over a start frame; a start
 * frame may come with an end frame. Audio is sent only with a reference
 * job (see `hasReferences`).
 */
export function seedanceContent(
  input: PredictionInput,
  options: ContentOptions,
): Array<Record<string, unknown>> {
  const content: Array<Record<string, unknown>> = [
    { type: "text", text: input.prompt },
  ];
  if (options.references && hasReferences(input, options)) {
    content.push(
      ...imageUrls(input.reference_images).map((url) =>
        image(url, "reference_image"),
      ),
      ...imageUrls(input.reference_videos).map(video),
      ...imageUrls(input.reference_audio).map(audio),
    );
  } else if (typeof input.image === "string" && input.image) {
    content.push(image(input.image, "first_frame"));
    if (
      options.endFrame &&
      typeof input.end_image === "string" &&
      input.end_image
    )
      content.push(image(input.end_image, "last_frame"));
  }
  return content;
}

/**
 * Whether the job gives references, which make it reference-to-video: images or
 * videos, and for a model with `audioAlone` audio too.
 */
export function hasReferences(
  input: PredictionInput,
  options: Pick<ContentOptions, "audioAlone"> = {},
): boolean {
  return (
    imageUrls(input.reference_images).length > 0 ||
    imageUrls(input.reference_videos).length > 0 ||
    (options.audioAlone === true && imageUrls(input.reference_audio).length > 0)
  );
}

/** Seedance 2.0, 2.0 Fast and 2.5 take reference audio only with a reference image or video (BytePlus rejects it otherwise). */
export function checkSeedanceAudio(
  input: Record<string, unknown>,
): string | undefined {
  if (imageUrls(input.reference_audio).length === 0) return undefined;
  if (
    imageUrls(input.reference_images).length > 0 ||
    imageUrls(input.reference_videos).length > 0
  )
    return undefined;
  return "Add a reference image or video to use reference audio.";
}
