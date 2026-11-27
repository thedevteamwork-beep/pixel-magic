import express, { Router } from "express";
import { z } from "zod";
import type { Deps } from "../../../deps.js";
import {
  isTemplateMediaUrl,
  adaptTemplatePrompt,
  writeAdvertisementPrompt,
} from "../../../services/marketing/writePrompt.js";
import { importProduct } from "../../../services/marketing/importProduct.js";
import { projectViews } from "../../../services/projects.js";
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
      .refine(isTemplateMediaUrl)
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

const importBody = z.strictObject({ url: z.string().trim().url().max(2048) });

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

  router.post(
    "/marketing/products/import",
    json,
    validate({ body: importBody }),
    async (req, res) => {
      const body = req.body as z.infer<typeof importBody>;
      const row = await importProduct(deps, req.user!.id, body.url);
      const [view] = await projectViews(deps, [row]);
      res.status(201).json(view);
    },
  );

  return router;
}
