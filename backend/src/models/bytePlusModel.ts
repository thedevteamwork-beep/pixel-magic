import { randomUUID } from "node:crypto";
import { z } from "zod";
import { BytePlusError } from "../clients/byteplus.js";
import type { ImageSize } from "../lib/imageSize.js";
import {
  inputValidator,
  optionsValidator,
  uploadRules,
} from "./schemaGenerator.js";
import {
  OutputInvalidError,
  type BillingFacts,
  type ModelDefinition,
  type ModelSchema,
  type ParsedOutput,
  type PredictionInput,
} from "./types.js";

type Billing = (p: {
  options: Record<string, unknown>;
  uploadCount: number;
  imageSize?: ImageSize;
  videoSeconds?: number;
}) => BillingFacts;

type Shared = {
  /** The plugin and operation in `POST /v1/jobs/:plugin/:operation`. */
  plugin: string;
  operation: string;
  schema: ModelSchema;
  /** The facts the credit mapping prices on. Defaults to the options plus `image`. */
  billing?: Billing;
  /** Past this, a job fails even if BytePlus is still working. */
  timeoutMinutes?: number;
};

export type BytePlusVideoConfig = Shared & {
  /**
   * The BytePlus task body from the job's validated input: `model`, `content`,
   * `resolution`, `ratio`, `duration`, `generate_audio`. The callback URL is
   * added here.
   */
  payload: (input: PredictionInput) => Record<string, unknown>;
};

export type BytePlusImageConfig = Shared & {
  /** The BytePlus image request body for one image. */
  payload: (input: PredictionInput) => Record<string, unknown>;
  /** The option holding how many images the job asks for; one request is made per image. */
  countField?: string;
  /** The type of the images the request asks for. */
  mimeType: (input: PredictionInput) => string;
};

const byteplusVideo = z.object({
  content: z.object({ video_url: z.string().url() }),
});
const storedImages = z.object({
  images: z.array(z.object({ url: z.string().url(), mimeType: z.string() })),
});

function parseVideo(key: string, data: unknown): ParsedOutput {
  const parsed = byteplusVideo.safeParse(data);
  if (!parsed.success)
    throw new OutputInvalidError(
      `${key} output invalid: ${parsed.error.message}`,
    );
  return {
    outputs: [{ url: parsed.data.content.video_url, mimeType: "video/mp4" }],
    blockedCount: 0,
  };
}

function parseImages(key: string, data: unknown): ParsedOutput {
  const parsed = storedImages.safeParse(data);
  if (!parsed.success)
    throw new OutputInvalidError(
      `${key} output invalid: ${parsed.error.message}`,
    );
  return { outputs: parsed.data.images, blockedCount: 0 };
}

/** Everything a BytePlus model shares; each kind adds how it starts and how it is read back. */
function base(config: Shared, output: "video" | "images") {
  const { schema } = config;
  const billing: Billing =
    config.billing ??
    (({ options, uploadCount }) => ({ ...options, image: uploadCount > 0 }));
  return {
    plugin: config.plugin,
    operation: config.operation,
    key: schema.info.name,
    kind: schema.info.kind,
    displayName: schema.info.displayName,
    schema,
    input: inputValidator(schema),
    uploads: uploadRules(schema),
    options: optionsValidator(schema),
    billingInputs: ({
      options,
      uploadCount,
      imageSize,
      videoSeconds,
    }: Parameters<ModelDefinition["billingInputs"]>[0]) =>
      billing({
        options: options as Record<string, unknown>,
        uploadCount,
        imageSize,
        videoSeconds,
      }),
    pricedByImageSize: false,
    pricedByVideoLength: false,
    timeoutMinutes: config.timeoutMinutes ?? (output === "video" ? 60 : 10),
  };
}

/** A Seedance model: BytePlus runs a task, and we poll it or its callback tells us. */
export function defineBytePlusVideoModel(
  config: BytePlusVideoConfig,
): ModelDefinition {
  const { schema } = config;
  return {
    ...base(config, "video"),
    priceMultiplier: () => 1,
    requestPrediction: ({ byteplus, input, bytePlusWebhook }) =>
      byteplus.createTask({
        ...config.payload(input),
        callback_url: bytePlusWebhook,
      }),
    checkPredictionStatus: ({ byteplus, requestId }) =>
      byteplus.taskStatus(requestId),
    getPredictionResult: ({ byteplus, requestId }) =>
      byteplus.taskResult(requestId),
    cancelPrediction: ({ byteplus, requestId }) =>
      byteplus.cancelTask(requestId),
    parseOutput: (data) => parseVideo(schema.info.name, data),
  };
}

/**
 * A Seedream model: BytePlus answers with the finished images, so the answer is
 * returned from `requestPrediction` and kept on the job. There is nothing to
 * poll or cancel.
 */
export function defineBytePlusImageModel(
  config: BytePlusImageConfig,
): ModelDefinition {
  const { schema, countField } = config;
  return {
    ...base(config, "images"),
    priceMultiplier: (facts) => {
      if (!countField) return 1;
      const count = Number(facts[countField]);
      return Number.isInteger(count) && count > 0 ? count : 1;
    },
    requestPrediction: async ({ byteplus, input }) => {
      const count = countField ? Number(input[countField]) || 1 : 1;
      const body = config.payload(input);
      const mimeType = config.mimeType(input);
      const settled = await Promise.allSettled(
        Array.from({ length: count }, () => byteplus.generateImages(body)),
      );
      const failed = settled.filter((s) => s.status === "rejected");
      if (failed.length === count) throw failed[0]!.reason;
      if (failed.length > 0) {
        // Some images were made and billed: retrying would pay for them again.
        throw new BytePlusError(
          `${failed.length} of ${count} images failed: ${String(failed[0]!.reason)}`,
          false,
        );
      }
      const images = settled.flatMap((s) =>
        s.status === "fulfilled"
          ? s.value.map((url) => ({ url, mimeType }))
          : [],
      );
      return {
        requestId: `byteplus-image-${randomUUID()}`,
        output: { images },
      };
    },
    checkPredictionStatus: async ({ output }) =>
      output === null || output === undefined ? "IN_PROGRESS" : "COMPLETED",
    getPredictionResult: async ({ output }) => ({ ok: true, data: output }),
    cancelPrediction: async () => {},
    parseOutput: (data) => parseImages(schema.info.name, data),
  };
}
