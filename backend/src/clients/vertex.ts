import { GoogleAuth } from "google-auth-library";
import { randomUUID } from "node:crypto";
import type { Config } from "../config.js";
import { FalError, type FalResult, type FalStatus } from "./fal.js";

export const VERTEX_TIMEOUT_MS = 30_000;
/** Writing a long ad prompt from photos and a video takes longer than the other calls. */
export const VERTEX_TEXT_TIMEOUT_MS = 90_000;

/**
 * Vertex sometimes answers a Gemini text call with this 403 and the same call works a moment later (an account
 * eligibility check that comes and goes), so a prompt is asked for again a few times before it is given up on.
 */
export const BILLING_403_ATTEMPTS = 4;
export const BILLING_403_DELAY_MS = 1_000;
const BILLING_403_TEXT = "eligible paid billing account";

function isBilling403(err: unknown): boolean {
  return (
    err instanceof VertexError &&
    err.status === 403 &&
    err.message.includes(BILLING_403_TEXT)
  );
}

export class VertexError extends FalError {
  constructor(message: string, retryable: boolean, status?: number) {
    super(message, retryable, status);
    this.name = "VertexError";
  }
}

export type VertexImage = { mimeType: string; data: string };

/** A reference for a Gemini Omni interaction: an image or a clip, base64 inline. */
export type VertexOmniReference = VertexImage & { type: "image" | "video" };
export type VertexGeneratedImage = { gcsUri: string; mimeType: string };
export type VertexVideoOperation = {
  name?: string;
  done?: boolean;
  error?: { message?: string };
  response?: {
    videos?: { gcsUri?: string; mimeType?: string }[];
    raiMediaFilteredCount?: number;
    raiMediaFilteredReasons?: string[];
  };
};
export type VertexInteraction = {
  id?: string;
  status?: string;
  error?: { message?: string };
  steps?: {
    type?: string;
    content?: { type?: string; uri?: string; mime_type?: string }[];
  }[];
};

export type VertexTextPart =
  | { text: string }
  | {
      inlineData: { mimeType: string; data: string };
      /** For a video: how many frames Gemini samples a second (default 1). */
      videoMetadata?: { fps: number };
    }
  | {
      /** A public link Gemini downloads itself. */
      fileData: { mimeType: string; fileUri: string };
      videoMetadata?: { fps: number };
    };

const SAFETY_CATEGORIES = [
  "HARM_CATEGORY_HATE_SPEECH",
  "HARM_CATEGORY_DANGEROUS_CONTENT",
  "HARM_CATEGORY_SEXUALLY_EXPLICIT",
  "HARM_CATEGORY_HARASSMENT",
];

export interface VertexClient {
  outputUri(): string;
  generateImages(input: {
    model: string;
    prompt: string;
    images: VertexImage[];
    aspectRatio?: string;
    imageSize?: string;
    count: number;
    outputUriPrefix: string;
    persistOutput: boolean;
  }): Promise<VertexGeneratedImage[]>;
  generateVideo(input: {
    model: string;
    prompt: string;
    image?: VertexImage;
    lastFrame?: VertexImage;
    /** Up to 3 images of one subject (Veo 3.1). */
    referenceImages?: VertexImage[];
    aspectRatio: string;
    /** Left out for Veo 2, which has no resolution option. */
    resolution?: string;
    durationSeconds: number;
    /** Left out for Veo 2, which makes no audio. */
    generateAudio?: boolean;
    outputGcsUri: string;
  }): Promise<VertexVideoOperation>;
  getVideoOperation(
    model: string,
    operationName: string,
  ): Promise<VertexVideoOperation>;
  generateOmniVideo(input: {
    model: string;
    prompt: string;
    aspectRatio: string;
    resolution: string;
    duration: string;
    /** Reference images and clips, sent inline (base64) before the prompt. */
    references?: VertexOmniReference[];
    outputGcsUri: string;
  }): Promise<VertexInteraction>;
  getInteraction(id: string): Promise<VertexInteraction>;
  /** Text from a Gemini model (marketing prompts). Needs the project only, no bucket. */
  generateText(input: {
    model: string;
    parts: VertexTextPart[];
  }): Promise<string>;
  downloadGcsUri(uri: string): Promise<Buffer>;
}

const MAX_ERROR_CHARS = 500;

function safeDetail(text: string): string {
  return text
    .slice(0, MAX_ERROR_CHARS)
    .replace(/https?:\/\/\S+/g, "<url>")
    .trim();
}

export function createVertexClient(
  config: Pick<
    Config,
    "GCP_PROJECT_ID" | "GCP_REGION" | "VERTEX_OUTPUT_BUCKET"
  >,
  fetchFn: typeof fetch = fetch,
  auth = new GoogleAuth({
    scopes: ["https://www.googleapis.com/auth/cloud-platform"],
  }),
  sleep = (ms: number) =>
    new Promise<void>((resolve) => setTimeout(resolve, ms)),
): VertexClient {
  async function request<T>(
    url: string,
    body?: unknown,
    timeoutMs = VERTEX_TIMEOUT_MS,
  ): Promise<T> {
    let res: Response;
    try {
      const client = await auth.getClient();
      const authHeaders = await client.getRequestHeaders(url);
      const headers = new Headers(authHeaders);
      if (body !== undefined) headers.set("content-type", "application/json");
      res = await fetchFn(url, {
        method: body === undefined ? "GET" : "POST",
        headers,
        ...(body === undefined ? {} : { body: JSON.stringify(body) }),
        signal: AbortSignal.timeout(timeoutMs),
      });
    } catch (err) {
      throw new VertexError(
        `Vertex request failed: ${err instanceof Error ? err.message : String(err)}`,
        true,
      );
    }
    if (!res.ok) {
      const status = res.status;
      const detail = safeDetail(await res.text().catch(() => ""));
      throw new VertexError(
        `Vertex request failed: HTTP ${status}${detail ? `: ${detail}` : ""}`,
        status === 429 || status >= 500,
        status,
      );
    }
    try {
      return (await res.json()) as T;
    } catch (err) {
      throw new VertexError(
        `Vertex returned invalid JSON: ${err instanceof Error ? err.message : String(err)}`,
        true,
      );
    }
  }

  async function uploadGcsObject(
    uri: string,
    bytes: Buffer,
    mimeType: string,
  ): Promise<void> {
    const match = /^gs:\/\/([^/]+)\/(.+)$/.exec(uri);
    if (!match) throw new VertexError("Vertex output URI is invalid", false);
    const url = `https://storage.googleapis.com/upload/storage/v1/b/${encodeURIComponent(match[1]!)}/o?uploadType=media&name=${encodeURIComponent(match[2]!)}`;
    let res: Response;
    try {
      const client = await auth.getClient();
      const authHeaders = await client.getRequestHeaders(url);
      const headers = new Headers(authHeaders);
      headers.set("content-type", mimeType);
      res = await fetchFn(url, {
        method: "POST",
        headers,
        body: new Uint8Array(bytes),
        signal: AbortSignal.timeout(VERTEX_TIMEOUT_MS),
      });
    } catch (err) {
      throw new VertexError(
        `Vertex image upload failed: ${err instanceof Error ? err.message : String(err)}`,
        true,
      );
    }
    if (!res.ok) {
      const status = res.status;
      const detail = safeDetail(await res.text().catch(() => ""));
      throw new VertexError(
        `Vertex image upload failed: HTTP ${status}${detail ? `: ${detail}` : ""}`,
        status === 429 || status >= 500,
        status,
      );
    }
  }

  const project = () => {
    if (!config.GCP_PROJECT_ID)
      throw new VertexError(
        "GCP_PROJECT_ID is required for Vertex video generation",
        false,
      );
    return config.GCP_PROJECT_ID;
  };
  const outputBucket = () => {
    if (!config.VERTEX_OUTPUT_BUCKET)
      throw new VertexError(
        "VERTEX_OUTPUT_BUCKET is required for Vertex video generation",
        false,
      );
    return config.VERTEX_OUTPUT_BUCKET;
  };
  const outputUri = () => `gs://${outputBucket()}/pixel-magic/${randomUUID()}/`;

  return {
    async generateText(input) {
      const url = `https://aiplatform.googleapis.com/v1/projects/${encodeURIComponent(project())}/locations/global/publishers/google/models/${encodeURIComponent(input.model)}:generateContent`;
      const body = {
        contents: [{ role: "user", parts: input.parts }],
        generationConfig: {
          responseModalities: ["TEXT"],
          thinkingConfig: { thinkingLevel: "medium" },
        },
        safetySettings: SAFETY_CATEGORIES.map((category) => ({
          category,
          threshold: "OFF",
        })),
      };
      type TextResponse = {
        candidates?: { content?: { parts?: { text?: string }[] } }[];
      };
      let response: TextResponse | undefined;
      for (let attempt = 1; response === undefined; attempt++) {
        try {
          response = await request<TextResponse>(
            url,
            body,
            VERTEX_TEXT_TIMEOUT_MS,
          );
        } catch (err) {
          // Only that 403, and not after the last attempt: any other error is the caller's to handle.
          if (!isBilling403(err) || attempt >= BILLING_403_ATTEMPTS) throw err;
          await sleep(BILLING_403_DELAY_MS * attempt);
        }
      }
      const text = response.candidates?.[0]?.content?.parts?.find(
        (p) => typeof p.text === "string" && p.text !== "",
      )?.text;
      if (text === undefined)
        throw new VertexError("Vertex returned no text", false);
      return text;
    },
    async generateImages(input) {
      const url = `https://aiplatform.googleapis.com/v1/projects/${encodeURIComponent(project())}/locations/global/publishers/google/models/${encodeURIComponent(input.model)}:generateContent`;
      const parts = [
        { text: input.prompt },
        ...input.images.map((image) => ({
          inlineData: { mimeType: image.mimeType, data: image.data },
        })),
      ];
      const response = await request<{
        candidates?: {
          finishReason?: string;
          content?: {
            parts?: {
              thought?: boolean;
              inlineData?: { data?: string; mimeType?: string };
              fileData?: { fileUri?: string; mimeType?: string };
            }[];
          };
        }[];
      }>(url, {
        contents: [{ role: "user", parts }],
        generationConfig: {
          responseModalities: ["IMAGE"],
          candidateCount: input.count,
          thinkingConfig: { includeThoughts: false },
          imageConfig: {
            ...(input.aspectRatio ? { aspectRatio: input.aspectRatio } : {}),
            ...(input.imageSize ? { imageSize: input.imageSize } : {}),
          },
        },
        ...(input.persistOutput
          ? { outputConfig: { outputUriPrefix: input.outputUriPrefix } }
          : {}),
      });

      const images: VertexGeneratedImage[] = [];
      for (const part of response.candidates?.flatMap(
        (item) => item.content?.parts ?? [],
      ) ?? []) {
        if (part.thought) continue;
        const fileUri = part.fileData?.fileUri;
        if (fileUri) {
          images.push({
            gcsUri: fileUri,
            mimeType: part.fileData?.mimeType ?? "image/png",
          });
          continue;
        }
        if (!part.inlineData?.data) continue;
        const mimeType = part.inlineData.mimeType ?? "image/png";
        const extension =
          mimeType === "image/jpeg" ? "jpg" : (mimeType.split("/")[1] ?? "png");
        const objectUri = `${input.outputUriPrefix}inline-${randomUUID()}.${extension}`;
        await uploadGcsObject(
          objectUri,
          Buffer.from(part.inlineData.data, "base64"),
          mimeType,
        );
        images.push({ gcsUri: objectUri, mimeType });
      }
      return images;
    },
    async generateVideo(input) {
      const region = "us-central1";
      const url = `https://${region}-aiplatform.googleapis.com/v1/projects/${encodeURIComponent(project())}/locations/${encodeURIComponent(region)}/publishers/google/models/${encodeURIComponent(input.model)}:predictLongRunning`;
      const instance: Record<string, unknown> = { prompt: input.prompt };
      if (input.image)
        instance.image = {
          bytesBase64Encoded: input.image.data,
          mimeType: input.image.mimeType,
        };
      if (input.lastFrame)
        instance.lastFrame = {
          bytesBase64Encoded: input.lastFrame.data,
          mimeType: input.lastFrame.mimeType,
        };
      if (input.referenceImages?.length)
        instance.referenceImages = input.referenceImages.map((image) => ({
          image: { bytesBase64Encoded: image.data, mimeType: image.mimeType },
          referenceType: "asset",
        }));
      return request<VertexVideoOperation>(url, {
        instances: [instance],
        parameters: {
          storageUri: input.outputGcsUri,
          aspectRatio: input.aspectRatio,
          durationSeconds: input.durationSeconds,
          ...(input.generateAudio === undefined
            ? {}
            : { generateAudio: input.generateAudio }),
          ...(input.resolution === undefined
            ? {}
            : { resolution: input.resolution }),
          personGeneration: "allow_adult",
          sampleCount: 1,
        },
      });
    },
    getVideoOperation(model, operationName) {
      const region = "us-central1";
      const url = `https://${region}-aiplatform.googleapis.com/v1/projects/${encodeURIComponent(project())}/locations/${encodeURIComponent(region)}/publishers/google/models/${encodeURIComponent(model)}:fetchPredictOperation`;
      return request<VertexVideoOperation>(url, { operationName });
    },
    generateOmniVideo(input) {
      const url = `https://aiplatform.googleapis.com/v1beta1/projects/${encodeURIComponent(project())}/locations/global/interactions`;
      const references = input.references ?? [];
      return request<VertexInteraction>(url, {
        model: input.model,
        background: true,
        store: true,
        // Pixelbin sends the media first, then the prompt (geminiOmniFlash/generate/requests.js:118).
        input: [
          ...references.map((r) => ({
            type: r.type,
            data: r.data,
            mime_type: r.mimeType,
          })),
          { type: "text", text: input.prompt },
        ],
        // Google's docs (aistudio.google.com/docs/omni) show response_format as one object, as Pixelbin sends it.
        response_format: {
          type: "video",
          delivery: "uri",
          gcs_uri: input.outputGcsUri,
          aspect_ratio: input.aspectRatio,
          resolution: input.resolution,
          duration: input.duration,
        },
        // The task is documented as a fallback for when the prompt does not pick the mode; say it when we know it.
        generation_config: {
          video_config: {
            task:
              references.length > 0 ? "reference_to_video" : "text_to_video",
          },
        },
      });
    },
    getInteraction(id) {
      const url = `https://aiplatform.googleapis.com/v1beta1/projects/${encodeURIComponent(project())}/locations/global/interactions/${encodeURIComponent(id)}`;
      return request<VertexInteraction>(url);
    },
    async downloadGcsUri(uri) {
      const match = /^gs:\/\/([^/]+)\/(.+)$/.exec(uri);
      if (!match)
        throw new VertexError("Vertex returned an invalid GCS URI", false);
      const url = `https://storage.googleapis.com/download/storage/v1/b/${encodeURIComponent(match[1]!)}/o/${encodeURIComponent(match[2]!)}?alt=media`;
      let res: Response;
      try {
        const client = await auth.getClient();
        const authHeaders = await client.getRequestHeaders(url);
        res = await fetchFn(url, {
          headers: new Headers(authHeaders),
          signal: AbortSignal.timeout(600_000),
        });
      } catch (err) {
        throw new VertexError(
          `Vertex output download failed: ${err instanceof Error ? err.message : String(err)}`,
          true,
        );
      }
      if (!res.ok) {
        const status = res.status;
        const detail = safeDetail(await res.text().catch(() => ""));
        throw new VertexError(
          `Vertex output download failed: HTTP ${status}${detail ? `: ${detail}` : ""}`,
          status === 429 || status >= 500,
          status,
        );
      }
      return Buffer.from(await res.arrayBuffer());
    },
    outputUri,
  };
}

export function vertexStatus(operation: VertexVideoOperation): FalStatus {
  return operation.done ? "COMPLETED" : "IN_PROGRESS";
}

export function vertexOperationResult(
  operation: VertexVideoOperation,
): FalResult {
  if (operation.error)
    return {
      ok: false,
      message: operation.error.message ?? "Vertex video generation failed",
    };
  // As in Pixelbin: Vertex's safety filters drop the video and say why.
  const filtered = operation.response?.raiMediaFilteredReasons;
  if (filtered && filtered.length > 0)
    return {
      ok: false,
      message: `Vertex filtered the video: ${filtered.join(", ")}`,
    };
  const uri = operation.response?.videos?.[0]?.gcsUri;
  return uri
    ? { ok: true, data: { gcsUri: uri } }
    : { ok: false, message: "Vertex returned no video" };
}

export function vertexInteractionResult(
  interaction: VertexInteraction,
): FalResult {
  if (interaction.error)
    return {
      ok: false,
      message: interaction.error.message ?? "Gemini Omni generation failed",
    };
  const uri = interaction.steps
    ?.find((step) => step.type === "model_output")
    ?.content?.find((part) => part.type === "video")?.uri;
  return uri
    ? { ok: true, data: { gcsUri: uri } }
    : { ok: false, message: "Gemini Omni returned no video" };
}

export function vertexInteractionStatus(
  interaction: VertexInteraction,
): FalStatus {
  return interaction.status === "completed" || interaction.status === "failed"
    ? "COMPLETED"
    : "IN_PROGRESS";
}
