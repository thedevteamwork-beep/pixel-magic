import { describe, expect, it } from "vitest";
import {
  BytePlusError,
  createBytePlusClient,
  toFalStatus,
} from "../../src/clients/byteplus.js";
import { FalError } from "../../src/clients/fal.js";
import { makeDeps } from "../helpers/app.js";

const config = makeDeps().deps.config;
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status });

function recordingFetch(respond: (call: number) => Response | Error): {
  fetchFn: typeof fetch;
  calls: Array<{ url: string; init: RequestInit }>;
} {
  const calls: Array<{ url: string; init: RequestInit }> = [];
  const fetchFn = (async (url: string, init: RequestInit) => {
    calls.push({ url, init });
    const out = respond(calls.length);
    if (out instanceof Error) throw out;
    return out;
  }) as unknown as typeof fetch;
  return { fetchFn, calls };
}

async function thrown(promise: Promise<unknown>): Promise<BytePlusError> {
  try {
    await promise;
  } catch (err) {
    return err as BytePlusError;
  }
  throw new Error("expected a rejection");
}

describe("createBytePlusClient", () => {
  describe("createTask", () => {
    it("posts once with the bearer key and returns the task id", async () => {
      const { fetchFn, calls } = recordingFetch(() => json({ id: "cgt-1" }));
      const client = createBytePlusClient(config, fetchFn);
      expect(await client.createTask({ model: "m", content: [] })).toEqual({
        requestId: "cgt-1",
      });
      expect(calls).toHaveLength(1);
      expect(calls[0]?.url).toBe(config.BYTEPLUS_VIDEO_URL);
      expect(calls[0]?.init.method).toBe("POST");
      expect(calls[0]?.init.headers).toEqual({
        Authorization: `Bearer ${config.BYTEPLUS_ARK_API_KEY}`,
        "Content-Type": "application/json",
      });
      expect(calls[0]?.init.body).toBe(
        JSON.stringify({ model: "m", content: [] }),
      );
      expect(calls[0]?.init.signal).toBeInstanceOf(AbortSignal);
    });

    it.each([
      [429, true],
      [401, true],
      [403, true],
      [400, false],
      [500, false],
      [503, false],
    ])(
      "a %i answer is retryable=%s, and makes one attempt",
      async (status, retryable) => {
        const { fetchFn, calls } = recordingFetch(() =>
          json({ error: { code: "Boom", message: "nope" } }, status),
        );
        const err = await thrown(
          createBytePlusClient(config, fetchFn).createTask({}),
        );
        expect(err).toBeInstanceOf(FalError);
        expect(err).toBeInstanceOf(BytePlusError);
        expect(err.retryable).toBe(retryable);
        expect(err.status).toBe(status);
        expect(err.message).toContain(`HTTP ${status}`);
        expect(err.message).toContain("Boom: nope");
        expect(calls).toHaveLength(1);
      },
    );

    it("does not retry a timeout or a network error: the task may exist", async () => {
      for (const failure of [
        new DOMException("timed out", "TimeoutError"),
        new TypeError("fetch failed"),
      ]) {
        const { fetchFn, calls } = recordingFetch(() => failure);
        const err = await thrown(
          createBytePlusClient(config, fetchFn).createTask({}),
        );
        expect(err.retryable).toBe(false);
        expect(calls).toHaveLength(1);
      }
    });

    it("fails when the answer has no task id or is not JSON", async () => {
      for (const res of [json({}), json({ id: "" }), new Response("<html>")]) {
        const { fetchFn } = recordingFetch(() => res);
        const err = await thrown(
          createBytePlusClient(config, fetchFn).createTask({}),
        );
        expect(err.retryable).toBe(false);
      }
    });

    it("removes URLs from the error detail and cuts it short", async () => {
      const { fetchFn } = recordingFetch(
        () =>
          new Response(
            `bad image https://secret.example/a.png?sig=1 ${"x".repeat(1000)}`,
            { status: 400 },
          ),
      );
      const err = await thrown(
        createBytePlusClient(config, fetchFn).createTask({}),
      );
      expect(err.message).toContain("<url>");
      expect(err.message).not.toContain("secret.example");
      expect(err.message.length).toBeLessThan(600);
    });
  });

  describe("taskStatus", () => {
    it.each([
      ["queued", "IN_QUEUE"],
      ["running", "IN_PROGRESS"],
      ["succeeded", "COMPLETED"],
      ["failed", "COMPLETED"],
      ["cancelled", "COMPLETED"],
      ["expired", "COMPLETED"],
    ])("maps %s to %s", async (status, expected) => {
      const { fetchFn, calls } = recordingFetch(() => json({ status }));
      const client = createBytePlusClient(config, fetchFn);
      expect(await client.taskStatus("cgt-1")).toBe(expected);
      expect(toFalStatus(status)).toBe(expected);
      expect(calls[0]?.url).toBe(`${config.BYTEPLUS_VIDEO_URL}/cgt-1`);
      expect(calls[0]?.init.method).toBe("GET");
    });

    it.each([
      [401, true],
      [429, true],
      [500, true],
      [404, false],
    ])("a %i status answer is retryable=%s", async (status, retryable) => {
      const { fetchFn } = recordingFetch(() => json({}, status));
      const err = await thrown(
        createBytePlusClient(config, fetchFn).taskStatus("t"),
      );
      expect(err.retryable).toBe(retryable);
    });

    it("retries a network error", async () => {
      const { fetchFn } = recordingFetch(() => new TypeError("fetch failed"));
      const err = await thrown(
        createBytePlusClient(config, fetchFn).taskStatus("t"),
      );
      expect(err.retryable).toBe(true);
    });

    it("encodes the task id in the URL", async () => {
      const { fetchFn, calls } = recordingFetch(() => json({}));
      await createBytePlusClient(config, fetchFn).taskStatus("a/b");
      expect(calls[0]?.url).toBe(`${config.BYTEPLUS_VIDEO_URL}/a%2Fb`);
    });
  });

  describe("taskResult", () => {
    it("returns the whole task when it succeeded", async () => {
      const task = {
        status: "succeeded",
        content: { video_url: "https://v/1.mp4" },
      };
      const { fetchFn } = recordingFetch(() => json(task));
      expect(
        await createBytePlusClient(config, fetchFn).taskResult("t"),
      ).toEqual({ ok: true, data: task });
    });

    it("returns BytePlus's reason when it failed", async () => {
      const { fetchFn } = recordingFetch(() =>
        json({ status: "failed", error: { message: "content blocked" } }),
      );
      expect(
        await createBytePlusClient(config, fetchFn).taskResult("t"),
      ).toEqual({ ok: false, message: "content blocked" });
    });

    it.each(["cancelled", "expired"])(
      "names the status when a %s task has no reason",
      async (status) => {
        const { fetchFn } = recordingFetch(() => json({ status }));
        expect(
          await createBytePlusClient(config, fetchFn).taskResult("t"),
        ).toEqual({ ok: false, message: `BytePlus task ${status}` });
      },
    );
  });

  describe("cancelTask", () => {
    it("sends a DELETE for the task", async () => {
      const { fetchFn, calls } = recordingFetch(() => json({}));
      await createBytePlusClient(config, fetchFn).cancelTask("cgt-1");
      expect(calls[0]?.url).toBe(`${config.BYTEPLUS_VIDEO_URL}/cgt-1`);
      expect(calls[0]?.init.method).toBe("DELETE");
    });

    it("throws when BytePlus refuses", async () => {
      const { fetchFn } = recordingFetch(() => json({}, 409));
      const err = await thrown(
        createBytePlusClient(config, fetchFn).cancelTask("t"),
      );
      expect(err.retryable).toBe(false);
    });
  });

  describe("generateImages", () => {
    it("posts to the image endpoint and returns the URLs", async () => {
      const { fetchFn, calls } = recordingFetch(() =>
        json({
          data: [{ url: "https://i/1.png" }, { url: "https://i/2.png" }],
        }),
      );
      const urls = await createBytePlusClient(config, fetchFn).generateImages({
        model: "m",
        prompt: "a cat",
      });
      expect(urls).toEqual(["https://i/1.png", "https://i/2.png"]);
      expect(calls[0]?.url).toBe(config.BYTEPLUS_IMAGE_URL);
      expect(calls[0]?.init.method).toBe("POST");
    });

    it("fails, without a retry, when there is no image", async () => {
      for (const body of [{ data: [] }, { data: [{}] }, {}]) {
        const { fetchFn } = recordingFetch(() => json(body));
        const err = await thrown(
          createBytePlusClient(config, fetchFn).generateImages({}),
        );
        expect(err.retryable).toBe(false);
        expect(err.message).toContain("no image");
      }
    });

    it("retries only a 429, a 401 or a 403, as createTask does", async () => {
      for (const [status, retryable] of [
        [429, true],
        [401, true],
        [500, false],
      ] as const) {
        const { fetchFn } = recordingFetch(() => json({}, status));
        const err = await thrown(
          createBytePlusClient(config, fetchFn).generateImages({}),
        );
        expect(err.retryable).toBe(retryable);
      }
    });
  });
});
