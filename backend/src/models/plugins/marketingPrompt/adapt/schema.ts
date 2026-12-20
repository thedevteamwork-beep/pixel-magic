import type { ModelSchema } from "../../../types.js";

const PHOTOS = ["image/jpeg", "image/jpg", "image/png", "image/webp"];
const MB = 1024 * 1024;

export const schema: ModelSchema = {
  info: {
    name: "marketingPrompt_adapt",
    displayName: "Template prompt",
    kind: "text",
    category: ["text"],
    description:
      "Rewrites a template's recipe for the user's own product and character.",
  },
  input: {
    prompt: {
      type: "string",
      description: "The template's recipe",
      required: true,
      maxLength: 5000,
    },
    characters_limit: {
      type: "integer",
      description: "The longest prompt to write, in characters",
      minimum: 1,
      maximum: 2000,
      default: 2000,
    },
    product: {
      type: "image",
      description: "The product's photo (@Image1)",
      required: false,
      maxItems: 1,
      supportedContentTypes: PHOTOS,
      limits: { maxFileBytes: 7 * MB },
    },
    product_name: {
      type: "string",
      description: "The product's name",
      required: false,
      maxLength: 120,
    },
    product_description: {
      type: "string",
      description: "What the product is",
      required: false,
      maxLength: 800,
    },
    avatar: {
      type: "image",
      description: "The character's photo (@Image2)",
      required: false,
      maxItems: 1,
      supportedContentTypes: PHOTOS,
      limits: { maxFileBytes: 7 * MB },
    },
    avatar_name: {
      type: "string",
      description: "The character's name",
      required: false,
      maxLength: 120,
    },
    avatar_description: {
      type: "string",
      description: "What the character looks like",
      required: false,
      maxLength: 800,
    },
  },
  output: { description: "The prompt, as text", mimeTypes: ["text/plain"] },
  billing: { units: ["images"] },
};
