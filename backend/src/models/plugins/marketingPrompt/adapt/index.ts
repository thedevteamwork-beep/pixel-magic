import {
  getAdaptPrompt,
  getAdaptShorteningPrompt,
} from "../../../../services/marketing/prompts/adapt.js";
import { defineVertexTextModel } from "../../../vertex/vertexTextModel.js";
import { schema } from "./schema.js";

const text = (value: unknown) =>
  typeof value === "string" ? value : undefined;

export const marketingPromptAdapt = defineVertexTextModel({
  plugin: "marketingPrompt",
  operation: "adapt",
  schema,
  modelId: "gemini-3-flash-preview",
  request(input) {
    const prompt = String(input.prompt);
    const limit = Number(input.characters_limit);
    const product = text(input.product);
    const avatar = text(input.avatar);
    const media: { label: string; url: string }[] = [];
    if (product) media.push({ label: "@Image1", url: product });
    if (avatar) media.push({ label: "@Image2", url: avatar });
    return {
      instruction: getAdaptPrompt({
        prompt,
        productName: text(input.product_name),
        productDescription: text(input.product_description),
        avatarName: text(input.avatar_name),
        avatarDescription: text(input.avatar_description),
        hasProductImage: product !== undefined,
        hasAvatarImage: avatar !== undefined,
        charactersLimit: limit,
      }),
      media,
      limit,
      shorten: (generated) =>
        getAdaptShorteningPrompt({
          prompt: generated,
          originalPrompt: prompt,
          charactersLimit: limit,
        }),
    };
  },
});
