// Hand-written copies of the backend response shapes. Dates arrive as ISO strings.

export type ModelKind = "image" | "video" | "upscale" | "text";

/** Per-field limits on uploads. Pixel keys are for images, second keys for video and audio. */
export type UploadLimits = {
  maxFileBytes?: number;
  maxTotalBytes?: number;
  minWidth?: number;
  minHeight?: number;
  maxWidth?: number;
  maxHeight?: number;
  minSeconds?: number;
  maxSeconds?: number;
  maxTotalSeconds?: number;
};

export type FieldSchema = FieldBase & FieldLogic;

/** A json-logic expression, plain data. See `lib/generate/schemaLogic.ts`. */
export type JsonLogic = string | number | boolean | null | JsonLogic[] | { [operator: string]: JsonLogic };

/** What any field may add: whether the studio shows it, and when it must be filled. */
export type FieldLogic = { visible?: JsonLogic; requiredWhen?: JsonLogic };

/** A rule across fields: the job is invalid while `when` is truthy; `message` says what to do. */
export type SchemaRule = { when: JsonLogic; message: string };

type FieldBase =
  | {
      type: "string";
      description: string;
      enum?: string[];
      default?: string;
      required?: boolean;
      maxLength?: number;
    }
  | {
      type: "integer";
      description: string;
      minimum: number;
      maximum: number;
      default: number;
    }
  | { type: "boolean"; description: string; default: boolean }
  | {
      /** Uploaded files: images, video clips or audio. A job sends upload ids. */
      type: "image" | "video" | "audio";
      description: string;
      required: boolean;
      maxItems: number;
      supportedContentTypes: string[];
      limits?: UploadLimits;
    };

/** One item of `GET /v1/models`. */
export type PublicModel = {
  /** `<plugin>_<operation>`; a job's `model` is this key. */
  key: string;
  /** A job is created with `POST /v1/jobs/:plugin/:operation`. */
  plugin: string;
  operation: string;
  name: string;
  kind: ModelKind;
  category: string[];
  description: string;
  /** The maker's logo, when the model schema has one. */
  logo?: string;
  credits: { min: number; max: number };
  input: Record<string, FieldSchema>;
  /** Cross-field rules; a failing one blocks Generate. */
  rules?: SchemaRule[];
  /** What the studio measures and sends with the credit estimate, so the preview matches the job. */
  billingEstimate?: EstimateMeasure[];
};

/** A measure `POST /v1/credits/estimate` takes from the browser: input images' megapixels, reference videos' seconds. */
export type EstimateMeasure = "inputMegapixels" | "referenceVideoSeconds";

/** `GET /v1/me`, the parts the app uses. */
export type Me = {
  userId: string;
  email: string;
  credits: { available: number };
};

/** `POST /v1/uploads`. */
export type UploadResponse = {
  uploadId: string;
  bucket: string;
  path: string;
  signedUrl: string;
  token: string;
  expiresAt: string;
};

export type JobStatus = "queued" | "submitting" | "submitted" | "finalizing" | "completed" | "failed";

export type JobView = {
  jobId: string;
  projectId: string | null;
  status: JobStatus;
  model: string;
  /** The validated input the job was created with. */
  input: Record<string, unknown>;
  creditCost: number;
  createdAt: string;
  completedAt: string | null;
  /** Signed URLs, only once the job is `completed`. */
  outputs: {
    index: number;
    mimeType: string;
    url?: string;
    expiresAt?: string;
  }[];
  /** What a text model wrote (an ad prompt), only once the job is `completed`. */
  text?: string;
  error?: { code: string; message: string };
};

/** `GET /v1/jobs`. */
export type JobList = { jobs: JobView[]; nextCursor: string | null };

export type ProjectView = {
  projectId: string;
  type: string;
  title: string;
  data: Record<string, unknown>;
  cover: { mimeType: string; url: string; expiresAt: string } | null;
  /** The project's own image (a style reference's), signed; null for other types. */
  upload: { uploadId: string; mimeType: string; url: string; expiresAt: string } | null;
  createdAt: string;
  updatedAt: string;
};

/** `GET /v1/projects`. */
export type ProjectList = { projects: ProjectView[]; nextCursor: string | null };
