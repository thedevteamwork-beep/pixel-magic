import { z } from "zod";
import { tieredCreditMapping } from "./credits/tieredCredits.js";

const int = (def: number, min: number) =>
  z.coerce.number().int().min(min).default(def);

/** Optional; an empty value (`KEY=` in a .env file) counts as unset. */
const optionalString = () =>
  z.preprocess((v) => (v === "" ? undefined : v), z.string().min(1).optional());

/**
 * Optional JSON for the tiered credit mapping; an empty value counts as unset.
 * Bad JSON or a bad shape fails loadConfig instead of using the default.
 */
const jsonMapping = () =>
  z
    .preprocess((v) => (v === "" ? undefined : v), z.string().optional())
    .transform((text, ctx) => {
      if (text === undefined) return undefined;
      try {
        return JSON.parse(text) as unknown;
      } catch {
        ctx.addIssue({ code: "custom", message: "must be valid JSON" });
        return z.NEVER;
      }
    })
    .pipe(tieredCreditMapping.optional());

/** A base URL; one trailing slash is dropped so paths can be appended. */
const baseUrl = () =>
  z
    .string()
    .transform((s) => (s.endsWith("/") ? s.slice(0, -1) : s))
    .pipe(z.string().min(1));

const baseSchema = z.object({
  MODE: z.enum(["api", "worker"]),
  PORT: int(8080, 1),
  NODE_ENV: z
    .enum(["development", "test", "production"])
    .default("development"),
  LOG_LEVEL: z.string().min(1).default("info"),
  DATABASE_URL: z.string().min(1),
  DATABASE_MIGRATION_URL: optionalString(),
  DB_POOL_MAX: int(5, 1),
  SUPABASE_URL: z.string().min(1),
  CORS_ORIGINS: z
    .string()
    .default("")
    .transform((s) =>
      s
        .split(",")
        .map((o) => o.trim())
        .filter(Boolean),
    ),
  PADDLE_API_KEY: z.string().min(1),
  PADDLE_WEBHOOK_SECRET: z.string().min(1),
  PADDLE_ENV: z.enum(["sandbox", "production"]).default("sandbox"),
  FREE_PLAN_NAME: z.string().min(1).default("free"),
  CARRYOVER_VALIDITY_DAYS: int(30, 1),
  PLAN_CHANGE_LOCK_MINUTES: int(60, 0),
  CHECKOUT_REUSE_MINUTES: int(30, 0),
  RENEWAL_GRACE_MINUTES: int(60, 0),
  SUPABASE_SECRET_KEY: z.string().min(1),
  FAL_KEY: z.string().min(1),
  /** BytePlus ModelArk key: runs the Seedance and Seedream models. */
  BYTEPLUS_ARK_API_KEY: z.string().min(1),
  BYTEPLUS_VIDEO_URL: baseUrl().default(
    "https://ark.ap-southeast.bytepluses.com/api/v3/contents/generations/tasks",
  ),
  BYTEPLUS_IMAGE_URL: baseUrl().default(
    "https://ark.ap-southeast.bytepluses.com/api/v3/images/generations",
  ),
  /** Optional: without it the marketing studio is unavailable. */
  MARKETING_PROMPTS_PER_HOUR: int(120, 1),
  MARKETING_IMPORTS_PER_HOUR: int(30, 1),
  /** How many days a prompt job keeps its brief and written text when the request does not say. */
  TEXT_JOB_RETENTION_DAYS: int(30, 1),
  /**
   * Optional. Days an image, a video or an upscale is kept when the request does not say; unset keeps them for good.
   * Wiping one deletes what the person made, so it is off until you choose it.
   */
  MEDIA_JOB_RETENTION_DAYS: z.preprocess(
    (v) => (v === "" ? undefined : v),
    z.coerce.number().int().min(1).optional(),
  ),
  API_PUBLIC_URL: baseUrl(),
  WORKER_URL: baseUrl(),
  STORAGE_BUCKET_INPUTS: z.string().min(1).default("inputs"),
  STORAGE_BUCKET_OUTPUTS: z.string().min(1).default("outputs"),
  FAL_JWKS_URL: z
    .string()
    .min(1)
    .default("https://rest.fal.ai/.well-known/jwks.json"),
  FAL_WEBHOOK_USER_ID: optionalString(),
  TASKS_MODE: z.enum(["http", "cloud"]).default("http"),
  TASKS_QUEUE_GENERATION: z.string().min(1).default("generation"),
  TASKS_QUEUE_FINALIZATION: z.string().min(1).default("finalization"),
  GCP_PROJECT_ID: optionalString(),
  GCP_REGION: optionalString(),
  /** Private GCS bucket used for Vertex video generation results. */
  VERTEX_OUTPUT_BUCKET: optionalString(),
  /** Route supported Vertex models through fal when enabled. */
  VERTEX_MODELS_USE_FAL: z
    .enum(["true", "false"])
    .default("false")
    .transform((v) => v === "true"),
  TASKS_SERVICE_ACCOUNT: optionalString(),
  MAX_ACTIVE_JOBS_PER_USER: int(4, 1),
  UPLOAD_MAX_BYTES: int(31457280, 1),
  UPLOAD_MIME_TYPES: z
    .string()
    .default("image/png,image/jpeg,image/webp")
    .transform((s) =>
      s
        .split(",")
        .map((o) => o.trim())
        .filter(Boolean),
    )
    .refine((types) => types.length > 0, "must list at least one MIME type"),
  /** Video clips (motion control) may be uploaded too, with their own size limit. */
  UPLOAD_VIDEO_MAX_BYTES: int(104857600, 1),
  UPLOAD_VIDEO_MIME_TYPES: z
    .string()
    .default("video/mp4,video/quicktime")
    .transform((s) =>
      s
        .split(",")
        .map((o) => o.trim())
        .filter(Boolean),
    ),
  /** Audio (reference audio for video models) may be uploaded too, with its own size limit: 15 MB. */
  UPLOAD_AUDIO_MAX_BYTES: int(15728640, 1),
  UPLOAD_AUDIO_MIME_TYPES: z
    .string()
    .default("audio/mpeg,audio/mp3,audio/wav,audio/x-wav,audio/wave")
    .transform((s) =>
      s
        .split(",")
        .map((o) => o.trim())
        .filter(Boolean),
    ),
  /** How long a project's own image link (a style reference) lasts; a day, so a picker left open keeps its images. */
  PROJECT_UPLOAD_URL_TTL_SECONDS: int(86400, 1),
  TIERED_CREDIT_MAPPING: jsonMapping(),
  /** Set by Cloud Run on every service. */
  K_SERVICE: optionalString(),
});

const schema = baseSchema.superRefine((c, ctx) => {
  if (c.TASKS_MODE !== "cloud") {
    // The http queue is local only: unauthenticated fire-and-forget POSTs.
    if (c.K_SERVICE) {
      ctx.addIssue({
        code: "custom",
        path: ["TASKS_MODE"],
        message: "must be cloud on Cloud Run (K_SERVICE is set)",
      });
    }
    return;
  }
  for (const key of [
    "GCP_PROJECT_ID",
    "GCP_REGION",
    "TASKS_SERVICE_ACCOUNT",
  ] as const) {
    if (!c[key]) {
      ctx.addIssue({
        code: "custom",
        path: [key],
        message: 'required when TASKS_MODE is "cloud"',
      });
    }
  }
});

export type Config = Omit<z.output<typeof schema>, "DATABASE_MIGRATION_URL"> & {
  DATABASE_MIGRATION_URL: string;
};

export function loadConfig(env: NodeJS.ProcessEnv): Config {
  const result = schema.safeParse(env);
  if (!result.success) {
    const keys = [
      ...new Set(result.error.issues.map((i) => String(i.path[0]))),
    ];
    const lines = result.error.issues.map(
      (i) => `${i.path.join(".")}: ${i.message}`,
    );
    throw new Error(
      `Invalid configuration for ${keys.join(", ")}:\n${lines.join("\n")}`,
    );
  }
  const data = result.data;
  return {
    ...data,
    DATABASE_MIGRATION_URL: data.DATABASE_MIGRATION_URL ?? data.DATABASE_URL,
  };
}
