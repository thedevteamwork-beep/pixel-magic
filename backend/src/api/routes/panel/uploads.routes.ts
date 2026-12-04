import express, { Router } from "express";
import { z } from "zod";
import type { Deps } from "../../../deps.js";
import { listLibraryUploads } from "../../../services/mediaLibrary.js";
import { createUpload } from "../../../services/uploads.js";
import { validate } from "../../middlewares/validate.js";

const uploadBody = z.object({
  filename: z.string().min(1).max(255),
  mimeType: z.string().min(1),
  sizeBytes: z.number().int(),
});

const listQuery = z.object({
  limit: z.coerce.number().int().min(1).max(50).default(24),
  cursor: z.string().min(1).optional(),
  order: z.enum(["asc", "desc"]).default("desc"),
  since: z.coerce.date().optional(),
});

export function uploadsRoutes(deps: Deps): Router {
  const router = Router();
  const json = express.json({ limit: "100kb" });

  router.post(
    "/uploads",
    json,
    validate({ body: uploadBody }),
    async (req, res) => {
      res.status(201).json(await createUpload(deps, req.user!.id, req.body));
    },
  );

  router.get("/uploads", async (req, res) => {
    const q = listQuery.parse(req.query);
    res.json(await listLibraryUploads(deps, req.user!.id, q));
  });
  return router;
}
