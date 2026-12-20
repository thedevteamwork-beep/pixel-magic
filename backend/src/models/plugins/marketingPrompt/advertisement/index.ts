import {
  isTemplateMediaUrl,
  templateOriginUrl,
} from "../../../../lib/templateMedia.js";
import {
  getAdvertisementPrompt,
  getAdvertisementShorteningPrompt,
} from "../../../../services/marketing/prompts/advertisement.js";
import { defineVertexTextModel } from "../../../vertex/vertexTextModel.js";
import { schema } from "./schema.js";

export const marketingPromptAdvertisement = defineVertexTextModel({
  plugin: "marketingPrompt",
  operation: "advertisement",
  schema,
  modelId: "gemini-3-flash-preview",
  checkInput(input) {
    const video = input.template_video_url;
    if (typeof video === "string" && !isTemplateMediaUrl(video)) {
      return "Choose a template from the gallery.";
    }
    return undefined;
  },
  request(input) {
    const brief = String(input.brief);
    const limit = Number(input.characters_limit);
    const avatar = typeof input.avatar === "string" ? input.avatar : undefined;
    const references = Array.isArray(input.references)
      ? (input.references as string[])
      : [];
    // The product is @Image1, the character @Image2, then the references.
    const media = [{ label: "@Image1", url: String(input.product) }];
    if (avatar) media.push({ label: "@Image2", url: avatar });
    references.forEach((url, i) => {
      media.push({ label: `@Image${i + (avatar ? 3 : 2)}`, url });
    });
    const video = input.template_video_url;
    return {
      instruction: getAdvertisementPrompt({
        prompt: brief,
        duration: String(input.duration),
        hasAvatarImage: avatar !== undefined,
        charactersLimit: limit,
      }),
      media,
      videoUrl:
        typeof video === "string" ? templateOriginUrl(video) : undefined,
      limit,
      shorten: (generated) =>
        getAdvertisementShorteningPrompt({
          prompt: generated,
          originalPrompt: brief,
          charactersLimit: limit,
        }),
    };
  },
});
