import type { Knex } from "knex";
import type { Deps } from "../../deps.js";
import {
  countActiveJobs,
  getJobByIdempotencyKey,
  insertJob,
  transitionJob,
} from "../../db/repositories/jobs.repo.js";
import { touchProject } from "../../db/repositories/projects.repo.js";
import {
  releaseCredits,
  reserveCredits,
} from "../../db/repositories/credits.repo.js";
import { lockProfile } from "../../db/repositories/profiles.repo.js";
import type {
  JobErrorCode,
  JobRow,
  JobStatus,
  UploadRow,
} from "../../db/rows.js";
import { totalMegapixels, type ImageSize } from "../../lib/imageSize.js";
import type { ModelKind, UploadRule } from "../../models/types.js";
import { AppError } from "../../lib/errors.js";
import { canonicalJson, sha256Hex } from "../../lib/hash.js";
import { addDays } from "../../lib/time.js";
import { fieldLabel, limitProblem } from "../../models/uploadLimits.js";
import type { MeasuredUpload } from "../../models/uploadLimits.js";
import { getOperation } from "../../models/registry.js";
import { schemaProblem } from "../../models/schemaLogic.js";
import { uploadIdsIn, uploadIdsOf } from "../../models/schemaGenerator.js";
import { estimateCredits } from "../credits/estimate.js";
import { useMarketingAllowance } from "../marketing/limits.js";
import { DOWNLOAD_URL_TTL_SECONDS, signObjects } from "../signing.js";
import { assertProjectAcceptsModel } from "../projects.js";
import {
  measureAudio,
  measureClip,
  measureUpload,
  resolveUploads,
  secondsCap,
} from "../uploads.js";

export type JobView = {
  jobId: string;
  status: JobStatus;
  model: string;
  /** The validated input the job was created with, so a client can show or reuse it. */
  input: Record<string, unknown>;
  /** The project the job belongs to, if any. */
  projectId: string | null;
  creditCost: number;
  createdAt: Date;
  completedAt: Date | null;
  /** Signed URLs, only once the job is `completed`; empty before. */
  outputs: { index: number; mimeType: string; url: string; expiresAt: Date }[];
  /** What a text model wrote, only once the job is `completed`. */
  text?: string;
  /** True once the job's content was wiped for its retention; the job itself is left as a record. */
  expired?: true;
  error?: { code: JobErrorCode; message: string };
};

export { DOWNLOAD_URL_TTL_SECONDS };

/**
 * The day a job's content is wiped, or null for one that is kept. The request's own number wins; otherwise a prompt
 * job gets the server's default, and an image, a video or an upscale gets one only if the server sets one.
 */
function retentionFor(
  deps: Deps,
  kind: ModelKind,
  requested: number | undefined,
  now: Date,
): Date | null {
  const days =
    requested ??
    (kind === "text"
      ? deps.config.TEXT_JOB_RETENTION_DAYS
      : deps.config.MEDIA_JOB_RETENTION_DAYS);
  return days === undefined ? null : addDays(now, days);
}

/** The job as the client sees it. A completed job gets fresh signed output URLs. */
export async function jobView(deps: Deps, job: JobRow): Promise<JobView> {
  return (await jobViews(deps, [job]))[0];
}

/** Views in the order of `jobs`; signs the outputs of all completed jobs with one call per bucket. */
export async function jobViews(deps: Deps, jobs: JobRow[]): Promise<JobView[]> {
  const { urlFor, expiresAt } = await signObjects(
    deps,
    completedJobs(jobs).flatMap((job) => job.outputs ?? []),
  );

  return jobs.map((job) => ({
    jobId: job.id,
    status: job.status,
    model: job.model_key,
    input: (job.input ?? {}) as Record<string, unknown>,
    projectId: job.project_id,
    creditCost: job.credit_cost,
    createdAt: job.created_at,
    completedAt: job.completed_at,
    outputs:
      job.status === "completed"
        ? (job.outputs ?? []).map((o, index) => ({
            index,
            mimeType: o.mimeType,
            url: urlFor(o),
            expiresAt,
          }))
        : [],
    ...(textOf(job) !== undefined ? { text: textOf(job) } : {}),
    ...(job.scrubbed_at ? { expired: true as const } : {}),
    ...(job.error_code
      ? { error: { code: job.error_code, message: job.error_message ?? "" } }
      : {}),
  }));
}

/** The words a finished text job holds (its output is a text file too). */
function textOf(job: JobRow): string | undefined {
  if (job.status !== "completed") return undefined;
  if (!job.outputs?.some((o) => o.mimeType === "text/plain")) return undefined;
  const text = (job.provider_output as { text?: unknown } | null)?.text;
  return typeof text === "string" ? text : undefined;
}

function completedJobs(jobs: JobRow[]): JobRow[] {
  return jobs.filter((job) => job.status === "completed");
}

export async function createJob(
  deps: Deps,
  userId: string,
  body: {
    plugin: string;
    operation: string;
    input: unknown;
    projectId?: string;
    /** Days the job keeps its content before it is wiped. Left out, the server's default for its kind applies. */
    retentionDays?: number;
  },
  idempotencyKey: string,
): Promise<{ status: 200 | 202; job: JobView }> {
  const model = getOperation(body.plugin, body.operation);
  if (!model) throw new AppError(404, "NOT_FOUND", "Plugin not found");
  // Every field is checked against its rules in the operation's `schema.input`.
  const input = model.input.parse(body.input);
  const problem =
    schemaProblem(model.schema, input) ?? model.checkInput?.(input);
  if (problem) throw new AppError(422, "VALIDATION_FAILED", problem);
  const uploadIds = uploadIdsIn(model.uploads, input);

  // The real file type is only known once the upload is confirmed in storage;
  // each field takes only its own types (a clip in the video field, images elsewhere).
  const uploads = await resolveUploads(deps, userId, uploadIds);
  const byId = new Map(uploads.map((upload) => [upload.id, upload]));
  for (const rule of model.uploads) {
    for (const id of uploadIdsOf(rule, input)) {
      const upload = byId.get(id)!;
      if (!rule.supportedContentTypes.includes(upload.mime_type)) {
        throw new AppError(422, "UPLOAD_NOT_READY", "Upload is not ready", {
          uploadId: upload.id,
          reason: "mime_type",
        });
      }
    }
  }

  // Each file is measured at most once, whether a limit or the price asks.
  const sizes = new Map<string, Promise<ImageSize>>();
  const lengths = new Map<string, Promise<number>>();
  const sizeOf = (file: UploadRow) => {
    if (!sizes.has(file.id)) sizes.set(file.id, measureUpload(deps, file));
    return sizes.get(file.id)!;
  };
  // A clip is read as a clip and an audio file as audio, each up to what its own field allows.
  const lengthOf = (file: UploadRow, rule: UploadRule) => {
    if (!lengths.has(file.id)) {
      const cap = secondsCap(rule.limits);
      lengths.set(
        file.id,
        rule.kind === "audio"
          ? measureAudio(deps, file, cap)
          : measureClip(deps, file, cap),
      );
    }
    return lengths.get(file.id)!;
  };

  // Fields that declare limits: check size, pixels and length before any credits
  // are held. Fields are checked together; the first problem in schema order wins.
  const problems = await Promise.all(
    model.uploads.map(async (rule): Promise<string | undefined> => {
      const limits = rule.limits;
      // 1. No limits, or nothing uploaded: nothing to check and nothing to read.
      if (!limits) return undefined;
      const files = uploadIdsOf(rule, input).map((id) => byId.get(id)!);
      if (files.length === 0) return undefined;
      // 2. Only measure what a limit asks about.
      const needsPixels =
        rule.kind === "image" &&
        (limits.minWidth !== undefined ||
          limits.minHeight !== undefined ||
          limits.maxWidth !== undefined ||
          limits.maxHeight !== undefined);
      const needsSeconds =
        (rule.kind === "video" || rule.kind === "audio") &&
        (limits.minSeconds !== undefined ||
          limits.maxSeconds !== undefined ||
          limits.maxTotalSeconds !== undefined);
      const measured: MeasuredUpload[] = await Promise.all(
        files.map(async (file) => {
          const sizeBytes = Number(file.size_bytes);
          if (needsPixels) {
            const { width, height } = await sizeOf(file);
            return { sizeBytes, width, height };
          }
          if (needsSeconds) {
            return { sizeBytes, seconds: await lengthOf(file, rule) };
          }
          return { sizeBytes };
        }),
      );
      // 3. Say what is wrong, in plain words.
      return limitProblem(fieldLabel(rule.field), limits, measured);
    }),
  );
  const limitError = problems.find((message) => message !== undefined);
  if (limitError) throw new AppError(422, "VALIDATION_FAILED", limitError);

  // projectId joins the hash only when sent, so jobs without one keep their old hash.
  const requestHash = sha256Hex(
    canonicalJson({
      model: model.key,
      input,
      ...(body.projectId ? { projectId: body.projectId } : {}),
    }),
  );
  // A model priced on its input (an upscaler's image size, motion control's
  // clip length) is priced on the file in storage, never on what the client says.
  const firstUpload = (kind: "image" | "video") => {
    const rule = model.uploads.find((candidate) => candidate.kind === kind);
    const id = rule && uploadIdsOf(rule, input)[0];
    return rule && id ? { rule, file: byId.get(id)! } : undefined;
  };
  // Every upload in the fields of one kind, with its field's rule.
  const allUploads = (kind: "image" | "video") =>
    model.uploads
      .filter((rule) => rule.kind === kind)
      .flatMap((rule) =>
        uploadIdsOf(rule, input).map((id) => ({ rule, file: byId.get(id)! })),
      );
  const image = model.pricedByImageSize ? firstUpload("image") : undefined;
  const clip = model.pricedByVideoLength ? firstUpload("video") : undefined;
  // The reference videos' total length and the input images' total megapixels are
  // read only for a model that is priced by them; each file is read once (the memos).
  const referenceClips = model.pricedByReferenceVideoLength
    ? await Promise.all(
        allUploads("video").map(({ rule, file }) => lengthOf(file, rule)),
      )
    : undefined;
  const inputImages = model.pricedByInputMegapixels
    ? await Promise.all(allUploads("image").map(({ file }) => sizeOf(file)))
    : undefined;
  const measures = {
    imageSize: image ? await sizeOf(image.file) : undefined,
    videoSeconds: clip ? await lengthOf(clip.file, clip.rule) : undefined,
    referenceVideoSeconds: referenceClips?.reduce((a, b) => a + b, 0),
    inputMegapixels: inputImages ? totalMegapixels(inputImages) : undefined,
  };
  // The same function as POST /v1/credits/estimate, so the two always agree.
  const { creditsPerJob: creditCost } = estimateCredits(
    deps,
    model,
    body.input,
    measures,
  );

  const { job, created } = await deps.db.transaction(async (trx) => {
    await lockProfile(trx, userId);
    const existing = await getJobByIdempotencyKey(trx, userId, idempotencyKey);
    if (existing) {
      if (existing.request_hash !== requestHash) {
        throw new AppError(
          409,
          "IDEMPOTENCY_KEY_REUSED",
          "Idempotency key was used with a different request",
        );
      }
      return { job: existing, created: false };
    }
    // Writing a prompt costs us money whoever asks, so it is also limited by the hour.
    if (model.kind === "text") {
      await useMarketingAllowance(deps, userId, "prompt");
    }
    if (body.projectId) {
      await assertProjectAcceptsModel(
        trx,
        userId,
        body.projectId,
        model.schema.info.kind,
      );
    }
    if (
      (await countActiveJobs(trx, userId)) >=
      deps.config.MAX_ACTIVE_JOBS_PER_USER
    ) {
      throw new AppError(429, "TOO_MANY_ACTIVE_JOBS", "Too many active jobs");
    }
    const now = deps.clock.now();
    const row = await insertJob(trx, {
      user_id: userId,
      model_key: model.key,
      input,
      upload_ids: uploadIds,
      credit_cost: creditCost,
      idempotency_key: idempotencyKey,
      request_hash: requestHash,
      project_id: body.projectId ?? null,
      // Worked out here, so a later change of the default does not move a job already made.
      scrub_after: retentionFor(deps, model.kind, body.retentionDays, now),
      now,
    });
    if (!row) throw new Error("Job insert conflicted under the profile lock");
    if (body.projectId) await touchProject(trx, body.projectId, now);
    await reserveCredits(trx, {
      userId,
      jobId: row.id,
      amount: creditCost,
      now,
    });
    return { job: row, created: true };
  });

  if (!created) return { status: 200, job: await jobView(deps, job) };
  try {
    await deps.queue.enqueue("generate", job.id, "0");
  } catch (err) {
    // The reconciler re-queues jobs that sit in `queued`.
    deps.logger.error("Failed to enqueue generate task", {
      jobId: job.id,
      err,
    });
  }
  return { status: 202, job: await jobView(deps, job) };
}

/** User-facing text stored as `error_message`, fixed per error code. */
export const JOB_ERROR_MESSAGES: Record<JobErrorCode, string> = {
  SUBMIT_REJECTED: "The model rejected this request.",
  SUBMIT_FAILED:
    "The model service was unavailable. Your credits were returned.",
  GENERATION_FAILED: "The model couldn't generate this request.",
  CONTENT_BLOCKED: "The result was blocked by the safety filter.",
  OUTPUT_INVALID: "The model returned an unusable result.",
  TIMED_OUT: "The generation took too long and was cancelled.",
  MODEL_UNAVAILABLE: "This model is no longer available.",
};

/**
 * Fails a job and releases its credits, once. Returns whether it applied.
 * `message` is log-only detail; the stored message is fixed per code.
 */
export async function failJob(
  trx: Knex.Transaction,
  deps: Deps,
  jobId: string,
  from: JobStatus[],
  code: JobErrorCode,
  message: string,
): Promise<boolean> {
  const now = deps.clock.now();
  const failed = await transitionJob(
    trx,
    jobId,
    from,
    {
      status: "failed",
      error_code: code,
      error_message: JOB_ERROR_MESSAGES[code],
      completed_at: now,
      lease_expires_at: null,
    },
    now,
  );
  if (!failed) return false;
  await releaseCredits(trx, jobId);
  deps.logger.warn("Job failed", {
    jobId,
    code,
    from,
    to: "failed",
    detail: message,
  });
  return true;
}
