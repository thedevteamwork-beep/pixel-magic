import express, { Router } from "express";
import { z } from "zod";
import type { Deps } from "../../../deps.js";
import { importProduct } from "../../../services/marketing/importProduct.js";
import { projectViews } from "../../../services/projects.js";
import { validate } from "../../middlewares/validate.js";

const importBody = z.strictObject({ url: z.string().trim().url().max(2048) });

export function marketingRoutes(deps: Deps): Router {
  const router = Router();
  const json = express.json({ limit: "100kb" });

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
