import type { Config } from "../config.js";
import { FalError, type FalResult, type FalStatus } from "./fal.js";

export const BYTEPLUS_TIMEOUT_MS = 30_000;
/** A Seedream call returns the finished image, so it waits for the generation. Under the generate lease. */
export const BYTEPLUS_IMAGE_TIMEOUT_MS = 100_000;

/**
 * A FalError subclass, so the job pipeline treats BytePlus failures exactly
 * like fal's: `retryable` decides between a retry and failing the job.
 */
export class BytePlusError extends FalError {
  constructor(message: string, retryable: boolean, status?: number) {
    super(message, retryable, status);
    this.name = "BytePlusError";
  }
}

export interface BytePlusClient {
  /** Starts a Seedance video task. One attempt only (see createTask). */
  createTask(body: Record<string, unknown>): Promise<{ requestId: string }>;
  taskStatus(taskId: string): Promise<FalStatus>;
  /** The finished task's JSON, or the reason it failed. */
  taskResult(taskId: string): Promise<FalResult>;
  cancelTask(taskId: string): Promise<void>;
  /** Runs a Seedream request, which answers with the finished image URLs. One attempt only. */
  generateImages(body: Record<string, unknown>): Promise<string[]>;
}

const ERROR_BODY_MAX_CHARS = 500;

/** BytePlus's own error text (`{"error":{"code","message"}}`), cut short and without URLs. */
async function errorDetail(res: Response): Promise<string> {
  const text = await res.text().catch(() => "");
  let detail = text;
  try {
    const error = (JSON.parse(text) as { error?: unknown }).error as
      { code?: unknown; message?: unknown } | undefined;
    if (error && typeof error.message === "string") {
      detail =
        typeof error.code === "string"
          ? `${error.code}: ${error.message}`
          : error.message;
    }
  } catch {
    // Not JSON: keep the raw text.
  }
  return detail
    .slice(0, ERROR_BODY_MAX_CHARS)
    .replace(/https?:\/\/\S+/g, "<url>")
    .trim();
}

function messageOf(err: unknown): string {
  return err instanceof Error ? err.message : String(err);
}

/** BytePlus statuses: queued, running, succeeded, failed, cancelled, expired. */
export function toFalStatus(status: unknown): FalStatus {
  if (status === "queued") return "IN_QUEUE";
  if (status === "running") return "IN_PROGRESS";
  return "COMPLETED";
}

export function createBytePlusClient(
  config: Config,
  fetchFn: typeof fetch = fetch,
): BytePlusClient {
  const headers = {
    Authorization: `Bearer ${config.BYTEPLUS_ARK_API_KEY}`,
    "Content-Type": "application/json",
  };

  /**
   * A create call has no idempotency key, and BytePlus may have accepted and
   * billed a request whose answer we never saw. So only a 429 (nothing was
   * started) is retried; a rotated key (401/403) is retried too, as with fal.
   * Anything else fails the job rather than risk generating twice.
   */
  async function create(
    url: string,
    body: Record<string, unknown>,
    timeoutMs: number,
  ): Promise<unknown> {
    let res: Response;
    try {
      res = await fetchFn(url, {
        method: "POST",
        headers,
        body: JSON.stringify(body),
        signal: AbortSignal.timeout(timeoutMs),
      });
    } catch (err) {
      throw new BytePlusError(
        `BytePlus request failed: ${messageOf(err)}`,
        false,
      );
    }
    if (!res.ok) {
      const s = res.status;
      const detail = await errorDetail(res);
      throw new BytePlusError(
        `BytePlus request failed: HTTP ${s}${detail ? `: ${detail}` : ""}`,
        s === 401 || s === 403 || s === 429,
        s,
      );
    }
    try {
      return await res.json();
    } catch (err) {
      throw new BytePlusError(
        `BytePlus answered with invalid JSON: ${messageOf(err)}`,
        false,
      );
    }
  }

  /** Reads and cancels are safe to repeat: network errors, 429 and 5xx retry. */
  async function read(
    method: "GET" | "DELETE",
    taskId: string,
  ): Promise<Response> {
    let res: Response;
    try {
      res = await fetchFn(
        `${config.BYTEPLUS_VIDEO_URL}/${encodeURIComponent(taskId)}`,
        {
          method,
          headers,
          signal: AbortSignal.timeout(BYTEPLUS_TIMEOUT_MS),
        },
      );
    } catch (err) {
      throw new BytePlusError(
        `BytePlus request failed: ${messageOf(err)}`,
        true,
      );
    }
    if (!res.ok) {
      const s = res.status;
      const detail = await errorDetail(res);
      throw new BytePlusError(
        `BytePlus ${method} failed: HTTP ${s}${detail ? `: ${detail}` : ""}`,
        // A bad or rotated key must not fail users' jobs.
        s === 401 || s === 403 || s === 429 || s >= 500,
        s,
      );
    }
    return res;
  }

  async function task(taskId: string): Promise<Record<string, unknown>> {
    const res = await read("GET", taskId);
    try {
      return (await res.json()) as Record<string, unknown>;
    } catch (err) {
      throw new BytePlusError(
        `BytePlus answered with invalid JSON: ${messageOf(err)}`,
        true,
      );
    }
  }

  return {
    async createTask(body) {
      const data = (await create(
        config.BYTEPLUS_VIDEO_URL,
        body,
        BYTEPLUS_TIMEOUT_MS,
      )) as { id?: unknown };
      if (typeof data.id !== "string" || data.id === "") {
        throw new BytePlusError("BytePlus response missing task id", false);
      }
      return { requestId: data.id };
    },
    async taskStatus(taskId) {
      return toFalStatus((await task(taskId)).status);
    },
    async taskResult(taskId) {
      const data = await task(taskId);
      if (data.status === "succeeded") return { ok: true, data };
      const error = data.error as { message?: unknown } | null | undefined;
      const reason =
        typeof error?.message === "string" ? error.message : undefined;
      return {
        ok: false,
        message: reason ?? `BytePlus task ${String(data.status)}`,
      };
    },
    async cancelTask(taskId) {
      await read("DELETE", taskId);
    },
    async generateImages(body) {
      const data = (await create(
        config.BYTEPLUS_IMAGE_URL,
        body,
        BYTEPLUS_IMAGE_TIMEOUT_MS,
      )) as { data?: unknown };
      const urls = Array.isArray(data.data)
        ? data.data
            .map((item) => (item as { url?: unknown } | null)?.url)
            .filter((url): url is string => typeof url === "string")
        : [];
      if (urls.length === 0) {
        throw new BytePlusError("BytePlus returned no image", false);
      }
      return urls;
    },
  };
}
