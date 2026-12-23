import { z } from "zod";
import type { ProjectTypeDefinition } from "../registry.js";

// Names and titles live in the project `title`, not in `data`.

/** A saved product: its image and a short description. */
export const marketingProduct: ProjectTypeDefinition = {
  type: "marketing-product",
  data: z.strictObject({
    description: z.string().max(800).default(""),
    uploadId: z.string().uuid(),
    sourceUrl: z.string().url().max(2048).optional(),
  }),
  modelKinds: [],
  uploadField: "uploadId",
};

/** A saved avatar: its image and a short description. */
export const marketingAvatar: ProjectTypeDefinition = {
  type: "marketing-avatar",
  data: z.strictObject({
    description: z.string().max(800).default(""),
    uploadId: z.string().uuid(),
  }),
  modelKinds: [],
  uploadField: "uploadId",
};

const promptPart = z.strictObject({
  description: z.string().max(300).default(""),
  prompt: z.string().min(1).max(2000),
  sourceTitle: z.string().max(120).optional(),
});

/** A saved hook (the opening line or idea of an ad). */
export const marketingHook: ProjectTypeDefinition = {
  type: "marketing-hook",
  data: promptPart,
  modelKinds: [],
};

/** A saved setting (where the ad takes place). */
export const marketingSetting: ProjectTypeDefinition = {
  type: "marketing-setting",
  data: promptPart,
  modelKinds: [],
};

const titledPrompt = z.strictObject({
  title: z.string().max(120),
  prompt: z.string().max(2000),
});

/** A generated ad: the choices that made it. Video jobs run inside it. */
export const marketingAd: ProjectTypeDefinition = {
  type: "marketing-ad",
  data: z.strictObject({
    templateKey: z.string().max(80).optional(),
    format: z.string().max(120).optional(),
    hook: titledPrompt.optional(),
    setting: titledPrompt.optional(),
    productProjectId: z.string().uuid(),
    productUploadId: z.string().uuid(),
    avatar: z
      .strictObject({
        name: z.string().max(120),
        uploadId: z.string().uuid(),
        source: z.enum(["upload", "influencer", "preset", "template"]),
      })
      .optional(),
    referenceUploadIds: z.array(z.string().uuid()).max(4).default([]),
    userPrompt: z.string().max(5000).default(""),
    // The job writing this ad's prompt, so an ad left half-made can pick it up again.
    promptJobId: z.string().uuid().optional(),
    model: z.string().max(80),
    duration: z.string().max(10).optional(),
    aspectRatio: z.string().max(10).optional(),
    resolution: z.string().max(10).optional(),
    audio: z.boolean().optional(),
  }),
  modelKinds: ["video"],
};
