import { describe, expect, it, vi } from "vitest";
import type { ApiClient } from "@/lib/api/client";
import type { FieldSchema, ProjectView, PublicModel } from "@/lib/api/types";
import { ESTIMATE_PROMPT, placeholderUploadId } from "@/lib/generate/estimate";
import {
  adEstimateBody,
  adFromView,
  adJobInput,
  adaptAdPrompt,
  avatarFromView,
  createAdJob,
  createMarketing,
  deleteMarketing,
  fitSettings,
  importProduct,
  listMarketing,
  presetFromView,
  productFromView,
  promptLimit,
  referenceVideoModels,
  updateMarketing,
  writeAdPrompt,
} from "./api";

const refs = (maxItems: number): FieldSchema => ({
  type: "image",
  description: "",
  required: true,
  maxItems,
  supportedContentTypes: ["image/png"],
});
const text = (maxLength: number): FieldSchema => ({ type: "string", description: "", required: true, maxLength });
const choice = (values: string[], def: string): FieldSchema => ({
  type: "string",
  description: "",
  enum: values,
  default: def,
});

const seedance: PublicModel = {
  key: "seedance25_generate",
  plugin: "seedance25",
  operation: "generate",
  name: "Seedance 2.5",
  kind: "video",
  category: ["image-to-video", "text-to-video"],
  description: "",
  credits: { min: 1, max: 2 },
  input: {
    prompt: text(5000),
    reference_images: refs(4),
    resolution: choice(["480p", "720p"], "720p"),
    duration: choice(
      [
        "4",
        "5",
        "6",
        "7",
        "8",
        "9",
        "10",
        "11",
        "12",
        "13",
        "14",
        "15",
        "16",
        "17",
        "18",
        "19",
        "20",
        "21",
        "22",
        "23",
        "24",
        "25",
        "26",
        "27",
        "28",
        "29",
        "30",
      ],
      "5",
    ),
    aspect_ratio: choice(["21:9", "16:9", "4:3", "1:1", "3:4", "9:16"], "16:9"),
    audio: { type: "boolean", description: "", default: true },
  },
};
const kling: PublicModel = {
  ...seedance,
  key: "klingO3Ref_generate",
  plugin: "klingO3Ref",
  name: "Kling O3 Reference",
  category: ["reference-to-video"],
  input: {
    prompt: text(2500),
    reference_images: refs(4),
    resolution: choice(["720p", "1080p", "2160p"], "1080p"),
    duration: choice(["3", "4", "5", "6", "7", "8", "9", "10", "11", "12", "13", "14", "15"], "5"),
    aspect_ratio: choice(["16:9", "9:16", "1:1"], "16:9"),
    audio: { type: "boolean", description: "", default: false },
  },
};
const silent: PublicModel = { ...kling, key: "silent_generate", input: { ...kling.input } };
delete silent.input.audio;
const noRefs: PublicModel = { ...kling, key: "plain_generate", input: { prompt: text(2500) } };
const imageModel: PublicModel = {
  ...seedance,
  key: "nano_generate",
  kind: "image",
  category: ["text-to-image"],
};

const settings = {
  modelKey: "seedance25_generate",
  duration: "8",
  aspectRatio: "9:16",
  resolution: "720p",
  audio: true,
};
const ids = (n: number) => Array.from({ length: n }, (_, i) => `id-${i}`);

const view = (over: Partial<ProjectView>): ProjectView => ({
  projectId: "p1",
  type: "marketing-product",
  title: "Mug",
  data: {},
  cover: null,
  upload: null,
  createdAt: "2026-01-01T00:00:00Z",
  updatedAt: "2026-01-01T00:00:00Z",
  ...over,
});
const upload = { uploadId: "u1", mimeType: "image/png", url: "https://x/u1.png", expiresAt: "" };

describe("promptLimit", () => {
  it("leaves room for the tokens added to the prompt", () => {
    expect(promptLimit(seedance)).toBe(4800);
    expect(promptLimit(kling)).toBe(2300);
    expect(promptLimit({ ...seedance, input: {} })).toBe(4800);
  });
});

describe("referenceVideoModels", () => {
  it("lists video models with reference images, Seedance 2.5 first, dropping the rest", () => {
    const list = referenceVideoModels([kling, imageModel, noRefs, seedance]);
    expect(list.map((m) => m.key)).toEqual(["seedance25_generate", "klingO3Ref_generate"]);
  });
});

describe("adJobInput", () => {
  it("keeps allowed values and the references", () => {
    const input = adJobInput(seedance, { prompt: "hi", uploadIds: ids(3), settings });
    expect(input).toMatchObject({ prompt: "hi", reference_images: ids(3), duration: "8", aspect_ratio: "9:16" });
    expect(input.audio).toBe(true);
  });

  it("falls back to the field default for a value the model does not offer", () => {
    const input = adJobInput(seedance, { prompt: "hi", uploadIds: [], settings: { ...settings, aspectRatio: "7:7" } });
    expect(input.aspect_ratio).toBe("16:9");
  });

  it("cuts references to the model's limit and has no audio without the field", () => {
    const input = adJobInput(silent, { prompt: "hi", uploadIds: ids(5), settings });
    expect(input.reference_images).toEqual(ids(4));
    expect("audio" in input).toBe(false);
    expect(adJobInput(kling, { prompt: "hi", uploadIds: [], settings }).audio).toBe(true);
  });
});

describe("fitSettings", () => {
  it("keeps the values the new model offers", () => {
    expect(fitSettings(kling, settings)).toEqual({
      modelKey: "klingO3Ref_generate",
      duration: "8",
      aspectRatio: "9:16",
      resolution: "720p",
      audio: true,
    });
  });

  it("uses the model's defaults for values it doesn't offer", () => {
    const wide = { ...settings, duration: "20", aspectRatio: "21:9", resolution: "480p", audio: undefined };
    expect(fitSettings(kling, wide)).toEqual({
      modelKey: "klingO3Ref_generate",
      duration: "5",
      aspectRatio: "16:9",
      resolution: "1080p",
      audio: false,
    });
  });

  it("drops audio for a model without it, and keeps fields the model doesn't list", () => {
    expect("audio" in fitSettings(silent, settings)).toBe(false);
    expect(fitSettings(noRefs, settings)).toEqual({
      modelKey: "plain_generate",
      duration: "8",
      aspectRatio: "9:16",
    });
  });
});

describe("adEstimateBody", () => {
  it("prices with a stand-in prompt and one placeholder per upload", () => {
    const body = adEstimateBody(seedance, settings, 2);
    expect(body.plugin).toBe("seedance25");
    expect(body.operation).toBe("generate");
    expect(body.input.prompt).toBe(ESTIMATE_PROMPT);
    expect(body.input.reference_images).toEqual([placeholderUploadId(0), placeholderUploadId(1)]);
  });
});

describe("views", () => {
  it("reads a product", () => {
    const v = view({
      title: "Mug",
      data: { description: "Blue", uploadId: "u1", sourceUrl: "https://shop/mug" },
      upload,
    });
    expect(productFromView(v)).toEqual({
      projectId: "p1",
      uploadId: "u1",
      url: "https://x/u1.png",
      name: "Mug",
      description: "Blue",
      sourceUrl: "https://shop/mug",
    });
    expect(productFromView(view({ data: {} }))).toBeNull();
  });

  it("reads an avatar", () => {
    const v = view({ type: "marketing-avatar", title: "Zed", data: { description: "", uploadId: "u1" }, upload });
    expect(avatarFromView(v)).toMatchObject({ projectId: "p1", uploadId: "u1", name: "Zed", source: "upload" });
    expect(avatarFromView(view({ data: { uploadId: "u1" } }))).toBeNull();
  });

  it("reads a saved hook as a Mine preset", () => {
    const v = view({ type: "marketing-hook", title: "Hook", data: { description: "d", prompt: "do it" } });
    expect(presetFromView(v, "hook")).toMatchObject({
      title: "Hook",
      prompt: "do it",
      description: "d",
      mineId: "p1",
      category: "Mine",
    });
    expect(presetFromView(view({ data: {} }), "setting")).toBeNull();
  });

  it("reads the id of an ad's prompt job when it has one", () => {
    const data = {
      productProjectId: "pp",
      productUploadId: "pu",
      referenceUploadIds: [],
      userPrompt: "",
      model: "seedance25_generate",
    };
    expect(adFromView(view({ type: "marketing-ad", data: { ...data, promptJobId: "pj" } }))?.data.promptJobId).toBe(
      "pj",
    );
    expect(adFromView(view({ type: "marketing-ad", data }))?.data.promptJobId).toBeUndefined();
    expect(
      adFromView(view({ type: "marketing-ad", data: { ...data, promptJobId: 3 } }))?.data.promptJobId,
    ).toBeUndefined();
  });

  it("reads a saved ad and rejects malformed data", () => {
    const data = {
      productProjectId: "pp",
      productUploadId: "pu",
      referenceUploadIds: [],
      userPrompt: "",
      model: "seedance25_generate",
    };
    const ad = adFromView(view({ type: "marketing-ad", data }));
    expect(ad).toMatchObject({ projectId: "p1", title: "Mug", createdAt: "2026-01-01T00:00:00Z" });
    expect(ad?.data.model).toBe("seedance25_generate");
    expect(adFromView(view({ type: "marketing-ad", data: { model: 3 } }))).toBeNull();
  });
});

function fakeApi() {
  return {
    get: vi.fn().mockResolvedValue({ projects: [], nextCursor: null }),
    post: vi.fn().mockResolvedValue({ prompt: "written" }),
    patch: vi.fn().mockResolvedValue({}),
    delete: vi.fn().mockResolvedValue(undefined),
  } satisfies ApiClient;
}

describe("requests", () => {
  describe("prompt jobs", () => {
    const done = { jobId: "j1", status: "completed", text: "written" };
    // A prompt job answers 202 at once; the first poll already finds it done.
    function promptApi() {
      const api = fakeApi();
      api.post.mockResolvedValue({ jobId: "j1", status: "queued" });
      api.get.mockResolvedValue(done);
      return api;
    }

    it("writes an ad prompt as a free job and waits for its text", async () => {
      const api = promptApi();
      const body = {
        mode: "advertisement" as const,
        brief: "b",
        duration: "12",
        charactersLimit: 4800,
        productUploadId: "u",
        avatarUploadId: "a",
        referenceUploadIds: ["r1", "r2"],
        templateVideoUrl: "/media/assets/x.mp4",
      };
      const controller = new AbortController();
      expect(await writeAdPrompt(api, body, controller.signal)).toBe("written");
      expect(api.post).toHaveBeenCalledWith(
        "/v1/jobs/marketingPrompt/advertisement",
        {
          input: {
            brief: "b",
            duration: "12",
            characters_limit: 4800,
            product: ["u"],
            avatar: ["a"],
            references: ["r1", "r2"],
            template_video_url: "/media/assets/x.mp4",
          },
        },
        { idempotencyKey: expect.any(String), signal: controller.signal },
      );
      expect(api.get).toHaveBeenCalledWith("/v1/jobs/j1", { signal: controller.signal });
    });

    it("leaves out what the ad doesn't have", async () => {
      const api = promptApi();
      await writeAdPrompt(api, {
        mode: "advertisement",
        brief: "b",
        duration: "8",
        charactersLimit: 100,
        productUploadId: "u",
        referenceUploadIds: [],
      });
      expect(api.post.mock.calls[0][1]).toEqual({
        input: { brief: "b", duration: "8", characters_limit: 100, product: ["u"] },
      });
    });

    it("tells the caller the prompt job's id as soon as the job exists, before it is written", async () => {
      const api = fakeApi();
      api.post.mockResolvedValue({ jobId: "j1", status: "queued" });
      const seen: string[] = [];
      api.get.mockImplementation(async () => {
        // The id was handed over before the first poll.
        expect(seen).toEqual(["j1"]);
        return done;
      });
      await writeAdPrompt(
        api,
        {
          mode: "advertisement",
          brief: "b",
          duration: "8",
          charactersLimit: 100,
          productUploadId: "u",
          referenceUploadIds: [],
        },
        undefined,
        (jobId) => seen.push(jobId),
      );
      expect(seen).toEqual(["j1"]);
    });

    it("adapts a prompt", async () => {
      const api = promptApi();
      const text = await adaptAdPrompt(api, {
        mode: "adapt",
        prompt: "p",
        charactersLimit: 1000,
        productUploadId: "u",
        productName: "Mug",
        avatarUploadId: "a",
        avatarDescription: "tall",
      });
      expect(text).toBe("written");
      expect(api.post).toHaveBeenCalledWith(
        "/v1/jobs/marketingPrompt/adapt",
        {
          input: {
            prompt: "p",
            characters_limit: 1000,
            product: ["u"],
            product_name: "Mug",
            avatar: ["a"],
            avatar_description: "tall",
          },
        },
        { idempotencyKey: expect.any(String), signal: undefined },
      );
    });

    it("uses a new idempotency key for each prompt", async () => {
      const api = promptApi();
      await adaptAdPrompt(api, { mode: "adapt", prompt: "p", charactersLimit: 1 });
      await adaptAdPrompt(api, { mode: "adapt", prompt: "p", charactersLimit: 1 });
      const keys = api.post.mock.calls.map((call) => call[2].idempotencyKey);
      expect(keys[0]).not.toBe(keys[1]);
    });

    it("fails when the finished job has no text", async () => {
      const api = promptApi();
      api.get.mockResolvedValue({ jobId: "j1", status: "completed" });
      await expect(adaptAdPrompt(api, { mode: "adapt", prompt: "p", charactersLimit: 1 })).rejects.toThrow(/empty/);
    });
  });

  it("starts the ad's job in its project, with the idempotency key", async () => {
    const api = fakeApi();
    api.post.mockResolvedValue({ jobId: "j1" });
    const job = await createAdJob(api, {
      model: seedance,
      projectId: "ad1",
      input: { prompt: "p" },
      idempotencyKey: "k",
    });
    expect(job).toEqual({ jobId: "j1" });
    expect(api.post).toHaveBeenCalledWith(
      "/v1/jobs/seedance25/generate",
      { input: { prompt: "p" }, projectId: "ad1" },
      { idempotencyKey: "k" },
    );
  });

  it("imports a product from a link", async () => {
    const api = fakeApi();
    api.post.mockResolvedValue(view({ title: "Mug", data: { description: "", uploadId: "u1" }, upload }));
    expect((await importProduct(api, "https://shop/mug")).name).toBe("Mug");
    expect(api.post).toHaveBeenCalledWith("/v1/marketing/products/import", { url: "https://shop/mug" });
  });

  it("lists, creates, updates and deletes saved items", async () => {
    const api = fakeApi();
    await listMarketing(api, "marketing-hook", "c/1");
    expect(api.get.mock.calls[0][0]).toContain("type=marketing-hook");
    expect(api.get.mock.calls[0][0]).toContain("cursor=c%2F1");
    await createMarketing(api, "marketing-hook", "T", { prompt: "x" });
    expect(api.post).toHaveBeenCalledWith("/v1/projects", {
      type: "marketing-hook",
      title: "T",
      data: { prompt: "x" },
    });
    await updateMarketing(api, "a b", { title: "N" });
    expect(api.patch).toHaveBeenCalledWith("/v1/projects/a%20b", { title: "N" });
    await deleteMarketing(api, "p1");
    expect(api.delete).toHaveBeenCalledWith("/v1/projects/p1");
  });
});
