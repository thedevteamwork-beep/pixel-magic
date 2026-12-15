import type { z } from "zod";
import type { BytePlusClient } from "../clients/byteplus.js";
import type { FalClient, FalResult, FalStatus } from "../clients/fal.js";
import type { VertexClient } from "../clients/vertex.js";
import type { SupportedUnit } from "../credits/units.js";

import type { ImageSize } from "../lib/imageSize.js";

/** What a model makes: an image, a video, or a larger copy of an image. */
export type ModelKind = "image" | "video" | "upscale";

/** What a credit mapping can test and meter: option values, unit values, `image`. */
export type BillingFacts = Record<string, string | number | boolean>;

export type ParsedOutput = {
  outputs: { url?: string; bytes?: Buffer; mimeType: string }[];
  blockedCount: number;
};

export class OutputInvalidError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "OutputInvalidError";
  }
}

/** One input a model accepts, described the way the public API shows it. */
export type FieldSchema =
  | {
      type: "string";
      description: string;
      enum?: readonly string[];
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
      /** Uploaded files: images, or a video clip (motion control). A job sends upload ids. */
      type: "image" | "video";
      description: string;
      required: boolean;
      maxItems: number;
      supportedContentTypes: readonly string[];
      limits?: UploadLimits;
    };

/** Per-field limits on uploads. Pixel keys are for images, second keys for video. */
export type UploadLimits = {
  maxFileBytes?: number; // largest single file
  maxTotalBytes?: number;
  minWidth?: number;
  minHeight?: number;
  maxWidth?: number;
  maxHeight?: number;
  maxSeconds?: number; // video fields only
  maxTotalSeconds?: number; // video fields only
};

/** A field that takes uploads. */
export type UploadFieldSchema = Extract<
  FieldSchema,
  { type: "image" | "video" }
>;

/** One upload field of a model: its name, what it takes and how many. */
export type UploadRule = {
  field: string;
  kind: "image" | "video";
  min: number;
  max: number;
  supportedContentTypes: string[];
  limits?: UploadLimits;
};

/**
 * Everything a model declares about itself. `input` may have several upload
 * fields (a start image, an end image, reference images, a video clip); a
 * prompt is just another string field. `metaSchema.ts` checks this.
 */
export type ModelSchema = {
  info: {
    name: string;
    displayName: string;
    kind: ModelKind;
    category: readonly string[];
    description: string;
    bannerImage?: string;
    logo?: string;
  };
  input: Record<string, FieldSchema>;
  output: { description: string; mimeTypes: readonly string[] };
  billing: { units: SupportedUnit[] };
};

/**
 * What a model needs to start a prediction: the job's validated input, with
 * the image field's upload ids replaced by signed URLs: a single URL when the
 * field takes one image, a list of every upload when it takes several.
 */
export type PredictionInput = Record<string, unknown>;

/** Identifies a started prediction. `hasImage` is `job.upload_ids.length > 0`. */
type PredictionRef = {
  fal: FalClient;
  vertex?: VertexClient;
  byteplus: BytePlusClient;
  requestId: string;
  hasImage: boolean;
  /** `job.provider_output`: the finished answer of a model whose provider replies at once. */
  output: unknown;
};

export type ModelDefinition<O extends z.ZodObject = z.ZodObject> = {
  /** The plugin and operation in `POST /v1/jobs/:plugin/:operation`, as in jiraiya. */
  plugin: string;
  operation: string;
  /** `<plugin>_<operation>`, the same as `schema.info.name`. Jobs store it. */
  key: string;
  kind: ModelKind;
  displayName: string;
  schema: ModelSchema;
  /** Checks a job's input against every field in `schema.input`. */
  input: z.ZodObject;
  /**
   * A rule that spans several fields, which `input` cannot state. Returns what
   * is wrong in words the user can act on, or undefined when the input is fine.
   */
  checkInput?(input: Record<string, unknown>): string | undefined;
  /** Every upload field, in schema order: its name, kind, and how many uploads of which types it takes. */
  uploads: UploadRule[];
  /**
   * The fields a price can depend on: every input but `prompt` and the upload fields.
   * Only pricing uses it. `options.parse({})` works unless one is required.
   */
  options: O;
  /**
   * The facts credits are priced on: the options, the unit values and
   * `image`. `uploadCount` counts every upload, in every field. A model
   * priced by its input's size also gets `imageSize`, and one priced by its
   * input clip's length gets `videoSeconds`.
   */
  billingInputs(p: {
    options: z.output<O>;
    uploadCount: number;
    imageSize?: ImageSize;
    videoSeconds?: number;
  }): BillingFacts;
  /**
   * Priced by the size of its input image (an upscaler's output megapixels).
   * Job creation measures the upload; an estimate is given the size.
   */
  pricedByImageSize: boolean;
  /**
   * Priced by the length of its input clip (motion control follows the clip).
   * Job creation measures the upload; an estimate is given the length.
   */
  pricedByVideoLength: boolean;
  /**
   * How many times the tier's price is charged: the number of images a job
   * asks for, for a model priced per image; 1 otherwise. Read from the facts.
   */
  priceMultiplier(facts: BillingFacts): number;
  /**
   * The model makes its own fal calls. The endpoint depends only on whether
   * the job has an image, so submit, status, result and cancel always agree.
   */
  requestPrediction(p: {
    fal: FalClient;
    vertex?: VertexClient;
    byteplus: BytePlusClient;
    input: PredictionInput;
    /** Where fal reports back, and where BytePlus does. */
    webhook: string;
    bytePlusWebhook: string;
  }): Promise<{ requestId: string; output?: unknown }>;
  checkPredictionStatus(p: PredictionRef): Promise<FalStatus>;
  getPredictionResult(p: PredictionRef): Promise<FalResult>;
  cancelPrediction(p: PredictionRef): Promise<void>;
  parseOutput(data: unknown): ParsedOutput;
  timeoutMinutes: number;
};
