import { describe, expect, it } from "vitest";
import { ZodError } from "zod";
import {
  getProjectType,
  listProjectTypes,
} from "../../src/projects/registry.js";
import { aiInfluencer } from "../../src/projects/types/aiInfluencer.js";
import { influencerStyle } from "../../src/projects/types/influencerStyle.js";
import { image } from "../../src/projects/types/image.js";
import {
  marketingAd,
  marketingAvatar,
  marketingHook,
  marketingProduct,
  marketingSetting,
} from "../../src/projects/types/marketing.js";

describe("project type registry", () => {
  it("finds ai-influencer with image models", () => {
    expect(getProjectType("ai-influencer")?.modelKinds).toEqual(["image"]);
  });

  it("finds influencer-style with no models and an upload field", () => {
    expect(getProjectType("influencer-style")?.modelKinds).toEqual([]);
    expect(getProjectType("influencer-style")?.uploadField).toBe("uploadId");
  });

  it("does not treat built-in keys or unknown names as types", () => {
    expect(getProjectType("constructor")).toBeUndefined();
    expect(getProjectType("nope")).toBeUndefined();
  });

  it("lists the types", () => {
    expect(listProjectTypes()).toEqual([
      "ai-influencer",
      "influencer-style",
      "image",
      "video",
      "marketing-product",
      "marketing-avatar",
      "marketing-hook",
      "marketing-setting",
      "marketing-ad",
    ]);
  });
});

describe("image data", () => {
  const uploadId = "6f1c8e1e-6a0a-4d55-9a3a-2a7f0d6f5b11";
  const other = "0a4b2c6d-9e8f-4a1b-8c2d-3e4f5a6b7c8d";

  it("keeps the prompt, the model, the options as they were sent, and the uploads", () => {
    expect(
      image.data.parse({
        prompt: "a red bicycle",
        model: "seedream5_generate",
        options: { image_size: "square_hd", num_images: 2 },
        imageUploadId: uploadId,
        referenceUploadIds: [other],
      }),
    ).toEqual({
      prompt: "a red bicycle",
      model: "seedream5_generate",
      options: { image_size: "square_hd", num_images: 2 },
      imageUploadId: uploadId,
      referenceUploadIds: [other],
    });
  });

  it("needs only the model: an idea with no prompt and no options is still one", () => {
    expect(image.data.parse({ model: "flux2Pro_generate" })).toEqual({
      prompt: "",
      model: "flux2Pro_generate",
      options: {},
    });
  });

  it("takes image jobs, and names the upload its view signs", () => {
    expect(image.modelKinds).toEqual(["image"]);
    expect(image.uploadField).toBe("imageUploadId");
  });

  it.each([
    ["no model", { prompt: "x" }],
    ["an upload id that is not a uuid", { model: "m", imageUploadId: "abc" }],
    ["an unknown field", { model: "m", mode: "text" }],
    [
      "more than ten extra uploads",
      {
        model: "m",
        referenceUploadIds: Array.from({ length: 11 }, () => other),
      },
    ],
  ])("rejects %s", (_name, input) => {
    expect(() => image.data.parse(input)).toThrow(ZodError);
  });
});

describe("influencer-style data", () => {
  const uploadId = "6f1c8e1e-6a0a-4d55-9a3a-2a7f0d6f5b11";

  it("keeps the upload id", () => {
    expect(influencerStyle.data.parse({ uploadId })).toEqual({ uploadId });
  });

  it.each([
    ["no upload id", {}],
    ["an upload id that is not a uuid", { uploadId: "abc" }],
    ["an unknown field", { uploadId, url: "https://x" }],
  ])("rejects %s", (_name, input) => {
    expect(() => influencerStyle.data.parse(input)).toThrow(ZodError);
  });
});

describe("ai-influencer data", () => {
  it("defaults traits to an empty object", () => {
    expect(aiInfluencer.data.parse({})).toEqual({ traits: {} });
  });

  it("trims extra and keeps archetypeId", () => {
    const out = aiInfluencer.data.parse({
      traits: { gender: "woman" },
      extra: "  freckles ",
      archetypeId: "street",
    });
    expect(out.extra).toBe("freckles");
    expect(out.archetypeId).toBe("street");
  });

  it("keeps the face photo and the picked style", () => {
    const refs = {
      photoUploadId: "6f1c2c8e-6c3b-4b8e-9a51-0d6f1b7a2c11",
      styleId: "0b8f6c1e-2a4d-4f7b-8e3c-5d9a1c2b3e44",
    };
    expect(aiInfluencer.data.parse(refs)).toEqual({ traits: {}, ...refs });
  });

  it("checks the face photo like a style's image", () => {
    expect(aiInfluencer.uploadField).toBe("photoUploadId");
  });

  it("keeps aspectRatio", () => {
    expect(aiInfluencer.data.parse({ aspectRatio: "4:5" }).aspectRatio).toBe(
      "4:5",
    );
  });

  it("accepts the character type trait", () => {
    expect(
      aiInfluencer.data.parse({ traits: { character: "kitty" } }).traits,
    ).toEqual({ character: "kitty" });
  });

  it.each([
    ["unknown trait key", { traits: { wings: "yes" } }],
    ["trait too long", { traits: { gender: "x".repeat(41) } }],
    ["extra too long", { extra: "x".repeat(501) }],
    ["archetypeId too long", { archetypeId: "x".repeat(61) }],
    ["aspectRatio too long", { aspectRatio: "x".repeat(11) }],
    ["photoUploadId not a uuid", { photoUploadId: "photo" }],
    ["styleId not a uuid", { styleId: "style" }],
    ["unknown field", { other: 1 }],
  ])("rejects %s", (_name, input) => {
    expect(() => aiInfluencer.data.parse(input)).toThrow(ZodError);
  });
});

describe("marketing types", () => {
  const uploadId = "6f1c8e1e-6a0a-4d55-9a3a-2a7f0d6f5b11";
  const productProjectId = "7a1c8e1e-6a0a-4d55-9a3a-2a7f0d6f5b22";

  const cases = [
    {
      def: marketingProduct,
      full: { description: "A mug", uploadId, sourceUrl: "https://x.com/p" },
      minimal: { uploadId },
      minimalParsed: { description: "", uploadId },
    },
    {
      def: marketingAvatar,
      full: { description: "Young woman", uploadId },
      minimal: { uploadId },
      minimalParsed: { description: "", uploadId },
    },
    {
      def: marketingHook,
      full: { description: "d", prompt: "p", sourceTitle: "t" },
      minimal: { prompt: "p" },
      minimalParsed: { description: "", prompt: "p" },
    },
    {
      def: marketingSetting,
      full: { description: "d", prompt: "p", sourceTitle: "t" },
      minimal: { prompt: "p" },
      minimalParsed: { description: "", prompt: "p" },
    },
    {
      def: marketingAd,
      full: {
        templateKey: "ugc",
        format: "UGC",
        hook: { title: "h", prompt: "hp" },
        setting: { title: "s", prompt: "sp" },
        productProjectId,
        productUploadId: uploadId,
        avatar: { name: "Mia", uploadId, source: "preset" },
        referenceUploadIds: [uploadId],
        userPrompt: "go",
        model: "veo",
        duration: "8",
        aspectRatio: "9:16",
        resolution: "720p",
        audio: true,
      },
      minimal: { productProjectId, productUploadId: uploadId, model: "veo" },
      minimalParsed: {
        productProjectId,
        productUploadId: uploadId,
        model: "veo",
        referenceUploadIds: [],
        userPrompt: "",
      },
    },
  ];

  it.each(cases)("$def.type parses full and minimal data", (c) => {
    expect(c.def.data.parse(c.full)).toEqual(c.full);
    expect(c.def.data.parse(c.minimal)).toEqual(c.minimalParsed);
  });

  it.each(cases)("$def.type rejects an unknown key", (c) => {
    expect(() => c.def.data.parse({ ...c.full, extra: 1 })).toThrow(ZodError);
  });

  it("registers upload fields and model kinds", () => {
    expect(marketingProduct.uploadField).toBe("uploadId");
    expect(marketingAvatar.uploadField).toBe("uploadId");
    expect(marketingHook.modelKinds).toEqual([]);
    expect(getProjectType("marketing-ad")!.modelKinds).toEqual(["video"]);
  });

  it("rejects a product description of 801 characters", () => {
    expect(() =>
      marketingProduct.data.parse({ uploadId, description: "a".repeat(801) }),
    ).toThrow(ZodError);
  });

  it("keeps the id of the job writing an ad's prompt, and only a real one", () => {
    const base = cases[4]!.minimal;
    const promptJobId = "9b2f3c1e-3d4a-4c85-9d2e-7a1b6c0e8f21";
    expect(marketingAd.data.parse({ ...base, promptJobId }).promptJobId).toBe(
      promptJobId,
    );
    expect(marketingAd.data.parse(base).promptJobId).toBeUndefined();
    expect(() =>
      marketingAd.data.parse({ ...base, promptJobId: "not-a-uuid" }),
    ).toThrow(ZodError);
  });

  it("rejects an empty hook prompt", () => {
    expect(() => marketingHook.data.parse({ prompt: "" })).toThrow(ZodError);
  });

  it("rejects 5 reference uploads and an unknown avatar source", () => {
    const base = cases[4]!.minimal;
    expect(() =>
      marketingAd.data.parse({
        ...base,
        referenceUploadIds: Array(5).fill(uploadId),
      }),
    ).toThrow(ZodError);
    expect(() =>
      marketingAd.data.parse({
        ...base,
        avatar: { name: "Mia", uploadId, source: "other" },
      }),
    ).toThrow(ZodError);
  });

  it("takes duration as a string, such as 15", () => {
    const base = cases[4]!.minimal;
    expect(marketingAd.data.parse({ ...base, duration: "15" })).toMatchObject({
      duration: "15",
    });
    expect(() => marketingAd.data.parse({ ...base, duration: 8 })).toThrow(
      ZodError,
    );
  });
});
