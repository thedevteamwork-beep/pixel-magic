import express, { Router } from "express";
import { z } from "zod";
import type { Deps } from "../../../deps.js";
import {
  getUserJob,
  listUserJobs,
} from "../../../db/repositories/jobs.repo.js";
import { AppError } from "../../../lib/errors.js";
import { listModels } from "../../../models/registry.js";
import type { ModelKind } from "../../../models/types.js";
import { checkSubmittedJob } from "../../../services/jobs/checkJob.js";
import {
  decodeCursor,
  encodeCursor,
  withoutCursorAt,
} from "../../../services/jobs/cursor.js";
import { createJob, jobView, jobViews } from "../../../services/jobs/jobs.js";
import { validate } from "../../middlewares/validate.js";

// The input's fields are checked against the operation's schema in createJob.
const createBody = z.strictObject({
  input: z.record(z.string(), z.unknown()),
  projectId: z.string().uuid().optional(),
  // Days a prompt job keeps its brief and written text. Left out, the server's default applies.
  retentionDays: z.number().int().min(1).max(365).optional(),
});

const idempotencyKey = z.string().min(1).max(200);
const jobId = z.string().uuid();

const listQuery = z.object({
  limit: z.coerce.number().int().min(1).max(50).default(20),
  cursor: z.string().min(1).optional(),
  projectId: z.string().uuid().optional(),
  kind: z.enum(["image", "video", "upscale", "text"]).optional(),
  order: z.enum(["asc", "desc"]).default("desc"),
  since: z.coerce.date().optional(),
  projectType: z.string().min(1).optional(),
});

/** The model keys of one kind; jobs store the key, not the kind. */
function modelKeysOf(kinds: ModelKind | ModelKind[]): string[] {
  const wanted = Array.isArray(kinds) ? kinds : [kinds];
  return listModels()
    .filter((model) => wanted.includes(model.kind))
    .map((model) => model.key);
}

export function jobsRoutes(deps: Deps): Router {
  const router = Router();
  const json = express.json({ limit: "100kb" });

  router.post(
    "/jobs/:plugin/:operation",
    json,
    validate({ body: createBody }),
    async (req, res) => {
      const key = idempotencyKey.parse(req.header("Idempotency-Key"));
      const { plugin, operation } = req.params as {
        plugin: string;
        operation: string;
      };
      const body = req.body as z.infer<typeof createBody>;
      const { status, job } = await createJob(
        deps,
        req.user!.id,
        {
          plugin,
          operation,
          input: body.input,
          projectId: body.projectId,
          retentionDays: body.retentionDays,
        },
        key,
      );
      res.status(status).json(job);
    },
  );

  router.get("/jobs", async (req, res) => {
    const { limit, cursor, projectId, kind, order, since, projectType } =
      listQuery.parse(req.query);
    // One extra row tells us whether another page exists.
    const rows = await listUserJobs(deps.db, req.user!.id, {
      limit: limit + 1,
      before: cursor ? decodeCursor(cursor) : undefined,
      projectId,
      // A list of everything is the user's media, so it leaves out written text.
      modelKeys: modelKeysOf(kind ?? ["image", "video", "upscale"]),
      order,
      since,
      projectType,
    });
    const fetched = rows.slice(0, limit);
    const last = fetched[fetched.length - 1];
    const page = fetched.map(withoutCursorAt);
    res.json({
      jobs: await jobViews(deps, page),
      nextCursor:
        rows.length > limit
          ? encodeCursor({ at: last.cursor_at, id: last.id })
          : null,
    });
  });

  router.get("/jobs/:id", async (req, res) => {
    const id = jobId.safeParse(req.params.id);
    const job = id.success
      ? await getUserJob(deps.db, req.user!.id, id.data)
      : null;
    if (!job) throw new AppError(404, "NOT_FOUND", "Job not found");
    // The app's polling drives a job fal is still working on toward finalize.
    await checkSubmittedJob(deps, job);
    res.json(await jobView(deps, job));
  });
  return router;
}
