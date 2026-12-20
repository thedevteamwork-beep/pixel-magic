import { mediaPath } from "@/constants/media";
import { describe, expect, it } from "vitest";
import { adFormats, galleryTemplates } from "@/components/marketing/templates";
import { ApiError } from "@/lib/api/client";
import type { FieldSchema, JobView, PublicModel } from "@/lib/api/types";
import { OUT_OF_CREDITS_MESSAGE } from "@/lib/generate/messages";
import { JobFailedError } from "@/lib/generate/pollJob";
import type { AdProduct, AdSettings } from "@/types/marketing";
import { buildBrief } from "./brief";
import { adData, applyTemplate, changeFormat, initialComposer, type ComposerState } from "./composer";
import { galleryCharacterUrl, galleryVideoUrl } from "./gallery";
import {
  adErrorMessage,
  adRequest,
  adTitle,
  adUploadIds,
  adaptBody,
  advertisementBody,
  continueAttempt,
  keepAfterFailure,
  type AdAttempt,
} from "./generate";

const text = (maxLength: number): FieldSchema => ({ type: "string", description: "", required: true, maxLength });
const model = (maxLength: number): PublicModel => ({
  key: "seedance25_generate",
  plugin: "seedance25",
  operation: "generate",
  name: "Seedance 2.5",
  kind: "video",
  category: [],
  description: "",
  credits: { min: 1, max: 2 },
  input: {
    prompt: text(maxLength),
    reference_images: { type: "image", description: "", required: false, maxItems: 4, supportedContentTypes: [] },
  },
});
const seedance = model(5000);
const settings: AdSettings = { modelKey: "seedance25_generate", duration: "12", aspectRatio: "9:16" };
const product: AdProduct = {
  projectId: "pp",
  uploadId: "pu",
  url: "https://x/p.png",
  name: "Mug",
  description: "A blue mug",
};
const avatar = {
  url: "https://x/a.png",
  name: "Ana",
  uploadId: "au",
  source: "upload" as const,
  description: "Smiles",
};
const template = galleryTemplates.find((t) => galleryCharacterUrl(t) !== "")!;
const ready: ComposerState = {
  ...initialComposer(settings),
  product,
  references: [
    { url: "https://x/r1.png", name: "R1", uploadId: "r1" },
    { url: "https://x/r2.png", name: "R2", uploadId: "r2" },
  ],
  userPrompt: "Bright kitchen",
};

describe("advertisementBody", () => {
  it("sends the chosen duration, the brief and the model's limit", () => {
    const body = advertisementBody(ready, seedance);
    expect(body.mode).toBe("advertisement");
    expect(body.duration).toBe("12");
    expect(body.charactersLimit).toBe(4800);
    expect(body.productUploadId).toBe("pu");
    expect(body.brief).toBe(
      buildBrief({ product, references: ready.references, userPrompt: "Bright kitchen", avatar: undefined }),
    );
  });

  it("maps references to their upload ids", () => {
    const withLocal = { ...ready, references: [...ready.references, { url: "https://x/r3.png", name: "R3" }] };
    expect(advertisementBody(withLocal, seedance).referenceUploadIds).toEqual(["r1", "r2"]);
  });

  it("includes the avatar upload id only when there is one", () => {
    expect(advertisementBody({ ...ready, avatar }, seedance).avatarUploadId).toBe("au");
    expect("avatarUploadId" in advertisementBody(ready, seedance)).toBe(false);
    const templated = applyTemplate(ready, template);
    expect(templated.avatar?.source).toBe("template");
    expect("avatarUploadId" in advertisementBody(templated, seedance)).toBe(false);
  });

  it("sends the template video only while a gallery template is applied", () => {
    const templated = applyTemplate(ready, template);
    expect(advertisementBody(templated, seedance).templateVideoUrl).toBe(mediaPath(galleryVideoUrl(template)));
    expect("templateVideoUrl" in advertisementBody(ready, seedance)).toBe(false);
    expect("templateVideoUrl" in advertisementBody(changeFormat(templated, adFormats[0]), seedance)).toBe(false);
  });

  it("throws without a product", () => {
    expect(() => advertisementBody(initialComposer(settings), seedance)).toThrow();
  });
});

describe("adaptBody", () => {
  it("is null without a template", () => {
    expect(adaptBody(ready, seedance)).toBeNull();
  });

  it("adapts the template's recipe to the product, with the template's character left out", () => {
    const s = { ...applyTemplate(ready, template), userPrompt: "a hand edit" };
    expect(adaptBody(s, seedance)).toEqual({
      mode: "adapt",
      prompt: template.prompt,
      charactersLimit: 2000,
      productUploadId: "pu",
      productName: "Mug",
      productDescription: "A blue mug",
    });
  });

  it("sends the user's avatar, and a limit under 2000 for a short model", () => {
    const s = { ...applyTemplate(ready, template), avatar };
    const body = adaptBody(s, model(2000));
    expect(body?.charactersLimit).toBe(1800);
    expect(body).toMatchObject({ avatarUploadId: "au", avatarName: "Ana", avatarDescription: "Smiles" });
  });

  it("leaves out the template's character even once it is uploaded", () => {
    const templated = applyTemplate(ready, template);
    const uploaded = {
      ...templated,
      avatar: { url: galleryCharacterUrl(template), name: template.title, uploadId: "tu", source: "template" as const },
    };
    const body = adaptBody(uploaded, seedance)!;
    expect("avatarUploadId" in body).toBe(false);
    expect("avatarName" in body).toBe(false);
    expect("avatarDescription" in body).toBe(false);
    expect(body.productUploadId).toBe("pu");
  });

  it("leaves out the product without one", () => {
    const s = { ...applyTemplate(initialComposer(settings), template), avatar };
    const body = adaptBody(s, seedance)!;
    expect("productUploadId" in body).toBe(false);
    expect(body.avatarUploadId).toBe("au");
  });
});

describe("adUploadIds", () => {
  it("sends the product, then the avatar, then the references", () => {
    expect(adUploadIds(adData({ ...ready, avatar }))).toEqual(["pu", "au", "r1", "r2"]);
    expect(adUploadIds(adData(ready))).toEqual(["pu", "r1", "r2"]);
  });
});

describe("attempts", () => {
  const ad = { projectId: "ad1", title: "Mug · Ad", data: adData(ready), createdAt: "t0" };
  const keys = () => {
    let n = 0;
    return () => `key-${(n += 1)}`;
  };

  it("fingerprints what was asked for: the same composer gives the same request, a change a new one", () => {
    expect(adRequest(ready, seedance)).toBe(adRequest({ ...ready }, seedance));
    expect(adRequest({ ...ready, userPrompt: "Dark kitchen" }, seedance)).not.toBe(adRequest(ready, seedance));
    expect(adRequest(ready, seedance, "reviewed")).not.toBe(adRequest(ready, seedance));
    const kling = { ...seedance, key: "klingO3Ref_generate" };
    expect(adRequest(ready, kling)).not.toBe(adRequest(ready, seedance));
  });

  it("reuses the saved project, prompt and key for the same request", () => {
    const request = adRequest(ready, seedance);
    const saved: AdAttempt = { request, key: "key-old", prompt: "written", ad };
    expect(continueAttempt(saved, request, keys())).toEqual(saved);
  });

  it("starts over with a new key for a changed request", () => {
    const saved: AdAttempt = { request: adRequest(ready, seedance), key: "key-old", prompt: "written", ad };
    const changed = adRequest({ ...ready, userPrompt: "Dark kitchen" }, seedance);
    expect(continueAttempt(saved, changed, keys())).toEqual({ request: changed, key: "key-1" });
    expect(continueAttempt(null, changed, keys())).toEqual({ request: changed, key: "key-1" });
  });

  it("gets a new key after a refused request (4xx), keeping only the saved project and prompt", () => {
    const request = adRequest(ready, seedance);
    const saved: AdAttempt = { request, key: "key-old", prompt: "written", ad };
    const refused = keepAfterFailure(saved, new ApiError(402, "INSUFFICIENT_CREDITS", "Not enough credits"));
    expect(refused).toEqual({ request, prompt: "written", ad });
    expect(continueAttempt(refused, request, keys())).toEqual({ request, key: "key-1", prompt: "written", ad });
  });

  it("keeps the key after a failure that may have created the job", () => {
    const saved: AdAttempt = { request: adRequest(ready, seedance), key: "key-old", ad };
    expect(keepAfterFailure(saved, new ApiError(502, "HTTP_ERROR", "Bad gateway"))).toBe(saved);
    expect(keepAfterFailure(saved, new ApiError(0, "NETWORK_ERROR", "offline"))).toBe(saved);
  });
});

describe("adTitle", () => {
  it("names the ad after the product and the format", () => {
    expect(adTitle({ ...ready, format: adFormats[0] })).toBe(`Mug · ${adFormats[0].title}`);
    expect(adTitle(ready)).toBe("Mug · Ad");
  });

  it("fits the 120-character title limit", () => {
    const long = { ...ready, product: { ...product, name: "M".repeat(120) } };
    expect(adTitle(long)).toHaveLength(120);
  });
});

describe("adErrorMessage", () => {
  const api = (status: number, code: string, message = "x") => new ApiError(status, code, message);

  it("says what to do for the known cases", () => {
    expect(adErrorMessage(api(402, "INSUFFICIENT_CREDITS"))).toEqual({ text: OUT_OF_CREDITS_MESSAGE, retry: false });
    expect(adErrorMessage(api(429, "RATE_LIMITED"))).toEqual({
      text: "Too many requests. Try again in a few minutes.",
      retry: false,
    });
    expect(adErrorMessage(api(503, "MARKETING_UNAVAILABLE"))).toEqual({
      text: "Ad prompts aren't available right now.",
      retry: false,
    });
    expect(adErrorMessage(api(502, "PROMPT_FAILED"))).toEqual({
      text: "Couldn't write the ad prompt. Try again.",
      retry: true,
    });
  });

  it("says the prompt failed when its job failed, with Retry", () => {
    const job: JobView = {
      jobId: "j1",
      projectId: null,
      status: "failed",
      model: "marketingPrompt_advertisement",
      input: {},
      creditCost: 0,
      createdAt: "2026-01-01T00:00:00Z",
      completedAt: null,
      outputs: [],
      error: { code: "SUBMIT_FAILED", message: "The model service was unavailable. Your credits were returned." },
    };
    expect(adErrorMessage(new JobFailedError(job))).toEqual({
      text: "Couldn't write the ad prompt. Try again.",
      retry: true,
    });
  });

  it("waits for a running job rather than calling it a rate limit", () => {
    expect(adErrorMessage(api(429, "TOO_MANY_ACTIVE_JOBS")).text).toBe(
      "You have too many jobs running; wait for one to finish",
    );
  });

  it("shows the API's message when it is a plain one, else a fallback, with Retry", () => {
    expect(adErrorMessage(api(422, "VALIDATION_FAILED", "Use a JPEG, PNG or WebP photo."))).toEqual({
      text: "Use a JPEG, PNG or WebP photo.",
      retry: true,
    });
    expect(adErrorMessage(api(500, "INTERNAL"))).toEqual({ text: "Couldn't start your ad. Try again.", retry: true });
    expect(adErrorMessage(new Error("boom"))).toEqual({ text: "Couldn't start your ad. Try again.", retry: true });
    expect(adErrorMessage(new Error("boom"), "Couldn't adapt it.")).toEqual({
      text: "Couldn't adapt it.",
      retry: true,
    });
  });

  it("asks to sign in again when the session ended", () => {
    expect(adErrorMessage(api(401, "UNAUTHENTICATED"))).toEqual({
      text: "Your session ended — sign in again",
      retry: false,
    });
  });
});
