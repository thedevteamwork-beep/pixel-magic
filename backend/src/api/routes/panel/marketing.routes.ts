import express, { Router } from "express";
import { z } from "zod";
import type { Deps } from "../../../deps.js";
import {
  TEMPLATE_MEDIA_PREFIX,
  adaptTemplatePrompt,
  writeAdvertisementPrompt,
} from "../../../services/marketing/writePrompt.js";
import { validate } from "../../middlewares/validate.js";

const promptBody = z.discriminatedUnion("mode", [
  z.strictObject({
    mode: z.literal("advertisement"),
    brief: z.string().min(1).max(30000),
    duration: z.string().regex(/^\d{1,3}$/),
    charactersLimit: z.number().int().min(1).max(5000),
    productUploadId: z.string().uuid(),
    avatarUploadId: z.string().uuid().optional(),
    referenceUploadIds: z.array(z.string().uuid()).max(4).default([]),
    templateVideoUrl: z
      .string()
      .url()
      .max(2048)
      .startsWith(TEMPLATE_MEDIA_PREFIX)
      .optional(),
  }),
  z.strictObject({
    mode: z.literal("adapt"),
    prompt: z.string().min(1).max(5000),
    charactersLimit: z.number().int().min(1).max(2000),
    productUploadId: z.string().uuid().optional(),
    productName: z.string().max(120).optional(),
    productDescription: z.string().max(800).optional(),
    avatarUploadId: z.string().uuid().optional(),
    avatarName: z.string().max(120).optional(),
    avatarDescription: z.string().max(800).optional(),
  }),
]);

export function marketingRoutes(deps: Deps): Router {
  const router = Router();
  const json = express.json({ limit: "100kb" });

  router.post(
    "/marketing/prompt",
    json,
    validate({ body: promptBody }),
    async (req, res) => {
      const body = req.body as z.infer<typeof promptBody>;
      const userId = req.user!.id;
      const prompt =
        body.mode === "advertisement"
          ? await writeAdvertisementPrompt(deps, userId, body)
          : await adaptTemplatePrompt(deps, userId, body);
      res.json({ prompt });
    },
  );

  return router;
}
