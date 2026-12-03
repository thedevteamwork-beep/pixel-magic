import { defineFalModel } from "../../../falModel.js";
import { schema } from "./schema.js";

// Ported from Pixelbin's recraftV41 plugin.
const APP = "fal-ai/recraft";

// fal's named sizes for the schema's aspect ratios.
const IMAGE_SIZE: Record<string, string> = {
  "1:1": "square_hd",
  "3:4": "portrait_4_3",
  "4:3": "landscape_4_3",
  "9:16": "portrait_16_9",
  "16:9": "landscape_16_9",
};

export const recraftV41Generate = defineFalModel({
  plugin: "recraftV41",
  operation: "generate",
  schema,
  endpoint: `${APP}/v4.1/text-to-image`,
  app: APP,
  payload: (input) => ({
    prompt: input.prompt,
    image_size: IMAGE_SIZE[input.aspect_ratio as string] ?? "square_hd",
    // On, unlike Pixelbin: the safety checker is never turned off here (see fluxSchnell).
    enable_safety_checker: true,
  }),
  output: "images",
  // A flat price per image; the options don't change it.
});
