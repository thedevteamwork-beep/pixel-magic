import { imageUrls } from "./falModel.js";
import type { PredictionInput } from "./types.js";

type Role = "first_frame" | "last_frame" | "reference_image";

const image = (url: string, role: Role) => ({
  type: "image_url",
  image_url: { url },
  role,
});

/**
 * The `content` of a Seedance task: the prompt, then the media. References win
 * over a start frame; a start frame may come with an end frame.
 */
export function seedanceContent(
  input: PredictionInput,
  options: { references: boolean; endFrame: boolean },
): Array<Record<string, unknown>> {
  const content: Array<Record<string, unknown>> = [
    { type: "text", text: input.prompt },
  ];
  const references = options.references
    ? imageUrls(input.reference_images)
    : [];
  if (references.length) {
    content.push(...references.map((url) => image(url, "reference_image")));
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

/** Whether the job gives reference images, which make it reference-to-video. */
export function hasReferences(input: PredictionInput): boolean {
  return imageUrls(input.reference_images).length > 0;
}
