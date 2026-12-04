import { describe, expect, it } from "vitest";
import { adFormats, adHooks, adSettings, galleryTemplates } from "@/components/marketing/templates";
import type { FieldSchema, ProjectView, PublicModel } from "@/lib/api/types";
import type { AdProduct, AdSettings, SavedAd } from "@/types/marketing";
import { adFromView } from "./api";
import { buildBrief } from "./brief";
import { imageTokenAssignments } from "./tokens";
import {
  adData,
  applyTemplate,
  changeFormat,
  composerFromAd,
  fitReferences,
  initialComposer,
  needsAdapt,
  renumberTokens,
  restoreTemplateAvatar,
  uploadInUse,
} from "./composer";
import { findGalleryTemplate, formatForType, galleryCharacterUrl } from "./gallery";

const settings: AdSettings = { modelKey: "seedance25_generate", duration: "12", aspectRatio: "9:16" };
const product: AdProduct = { projectId: "pp", uploadId: "pu", url: "https://x/p.png", name: "Mug" };
const template = galleryTemplates.find((t) => galleryCharacterUrl(t) !== "")!;
const noCharacter = galleryTemplates.find((t) => galleryCharacterUrl(t) === "");

describe("applyTemplate", () => {
  it("sets the template fields and keeps the product", () => {
    const start = { ...initialComposer(settings), product };
    const s = applyTemplate(start, template);
    expect(s.userPrompt).toBe(template.prompt);
    expect(s.format).toBe(formatForType(template.type));
    expect(s.settings.duration).toBe("8");
    expect(s.settings.modelKey).toBe("seedance25_generate");
    expect(s.avatar).toEqual({ url: galleryCharacterUrl(template), name: template.title, source: "template" });
    expect(s.galleryTemplate).toBe(template);
    expect(s.baseline).toEqual({ prompt: template.prompt, avatarUrl: galleryCharacterUrl(template) });
    expect(s.lastAdapted).toBeUndefined();
    expect(s.product).toBe(product);
  });

  it("leaves the avatar unset when the template has no character", () => {
    if (!noCharacter) return;
    const s = applyTemplate(initialComposer(settings), noCharacter);
    expect(s.avatar).toBeUndefined();
    expect(s.baseline?.avatarUrl).toBeUndefined();
  });
});

describe("needsAdapt", () => {
  it("is false with no baseline", () => {
    expect(needsAdapt({ ...initialComposer(settings), product })).toBe(false);
  });

  it("is true right after applying a template when a product is set", () => {
    expect(needsAdapt(applyTemplate({ ...initialComposer(settings), product }, template))).toBe(true);
  });

  it("is false with no product and the template avatar", () => {
    expect(needsAdapt(applyTemplate(initialComposer(settings), template))).toBe(false);
  });

  it("is true when the avatar changed", () => {
    const s = applyTemplate(initialComposer(settings), template);
    expect(needsAdapt({ ...s, avatar: { url: "https://x/a.png", name: "A", source: "upload", uploadId: "au" } })).toBe(
      true,
    );
  });

  it("is false after a hand edit of the prompt", () => {
    const s = applyTemplate({ ...initialComposer(settings), product }, template);
    expect(needsAdapt({ ...s, userPrompt: s.userPrompt + " more" })).toBe(false);
  });

  it("is true while the prompt is the last adapted one, false once edited", () => {
    const s = { ...applyTemplate({ ...initialComposer(settings), product }, template), userPrompt: "adapted" };
    expect(needsAdapt({ ...s, lastAdapted: "adapted" })).toBe(true);
    expect(needsAdapt({ ...s, lastAdapted: "other" })).toBe(false);
  });
});

describe("restoreTemplateAvatar", () => {
  it("puts the template avatar and prompt back", () => {
    const s = applyTemplate({ ...initialComposer(settings), product }, template);
    const changed = {
      ...s,
      userPrompt: "adapted",
      avatar: { url: "https://x/a.png", name: "A", source: "upload" as const, uploadId: "au" },
    };
    const back = restoreTemplateAvatar(changed);
    expect(back.avatar).toEqual({ url: galleryCharacterUrl(template), name: template.title, source: "template" });
    expect(back.userPrompt).toBe(template.prompt);
  });
});

describe("changeFormat", () => {
  it("sets the format and clears the template", () => {
    const s = changeFormat(applyTemplate(initialComposer(settings), template), adFormats[0]);
    expect(s.format).toBe(adFormats[0]);
    expect(s.galleryTemplate).toBeUndefined();
  });
});

describe("adData", () => {
  it("throws without a product", () => {
    expect(() => adData(initialComposer(settings))).toThrow();
  });

  it("leaves out a template avatar that is not uploaded yet", () => {
    const data = adData(applyTemplate({ ...initialComposer(settings), product }, template));
    expect(data.avatar).toBeUndefined();
    expect(data.templateKey).toBe(template.templateKey);
    expect(data.productProjectId).toBe("pp");
    expect(data.productUploadId).toBe("pu");
    expect(data.duration).toBe("8");
  });
});

describe("composerFromAd", () => {
  it("round-trips adData", () => {
    const state = {
      ...applyTemplate({ ...initialComposer({ ...settings, resolution: "720p", audio: true }), product }, template),
      format: adFormats[0],
      hook: { ...adHooks[0], mineId: undefined },
      setting: adSettings[0],
      avatar: { url: "https://x/a.png", name: "A", source: "influencer" as const, uploadId: "au" },
      references: [{ url: "https://x/r.png", name: "R", uploadId: "ru" }],
      userPrompt: "my prompt",
    };
    const data = adData(state);
    const view = {
      projectId: "ad1",
      type: "marketing-ad",
      title: "Mug ad",
      createdAt: "2026-01-01T00:00:00Z",
      data: data as unknown as Record<string, unknown>,
    } as unknown as ProjectView;
    const ad = adFromView(view)!;
    expect(ad.data).toEqual(data);

    const restored = composerFromAd(ad, product);
    expect(adData(restored)).toEqual(data);
    expect(restored.baseline).toBeUndefined();
    expect(restored.product).toBe(product);
    expect(restored.format).toBe(adFormats[0]);
    expect(restored.galleryTemplate).toBe(findGalleryTemplate(template.templateKey));
    expect(restored.hook?.category).toBe("Saved");
    expect(restored.avatar).toMatchObject({ uploadId: "au", name: "A", source: "influencer", url: "" });
    expect(restored.userPrompt).toBe("my prompt");
  });
});

describe("composerFromAd links", () => {
  const ad = (data: Record<string, unknown>) =>
    ({
      projectId: "ad1",
      title: "Mug ad",
      data: { model: "seedance25_generate", productUploadId: "pu", productProjectId: "pp", userPrompt: "x", ...data },
    }) as unknown as SavedAd;

  it("keeps the avatar and reference tokens and brief sections after a restore", () => {
    const restored = composerFromAd(
      ad({ avatar: { name: "A", uploadId: "au", source: "upload" }, referenceUploadIds: ["r1", "r2"] }),
      product,
    );
    const tokens = imageTokenAssignments(restored);
    expect(tokens.map((t) => t.token)).toEqual(["@Image1", "@Image2", "@Image3", "@Image4"]);
    const brief = buildBrief({ ...restored });
    expect(brief).toContain("AVATAR DETAILS");
    expect(brief).toContain("IMAGE REFERENCES");
  });

  it("fills the avatar link from the saved avatars", () => {
    const saved = [{ url: "https://x/a.png", name: "A", source: "upload" as const, uploadId: "au" }];
    const restored = composerFromAd(
      ad({ avatar: { name: "A", uploadId: "au", source: "upload" }, referenceUploadIds: [] }),
      product,
      saved,
    );
    expect(restored.avatar?.url).toBe("https://x/a.png");
  });
});

describe("uploadInUse", () => {
  const avatar = { url: "https://x/a.png", name: "A", source: "upload" as const, uploadId: "au" };
  const s = { ...initialComposer(settings), product, avatar, references: [{ url: "", name: "R", uploadId: "ru" }] };

  it("finds an upload held by the product, the avatar or a reference", () => {
    expect(uploadInUse(s, "pu", "reference")).toBe(true);
    expect(uploadInUse(s, "au", "reference")).toBe(true);
    expect(uploadInUse(s, "ru", "reference")).toBe(true);
    expect(uploadInUse(s, "new", "reference")).toBe(false);
  });

  it("lets a slot take its own upload again, but not another slot's", () => {
    expect(uploadInUse(s, "pu", "product")).toBe(false);
    expect(uploadInUse(s, "ru", "product")).toBe(true);
    expect(uploadInUse(s, "au", "avatar")).toBe(false);
    expect(uploadInUse(s, "pu", "avatar")).toBe(true);
  });
});

const videoModel = (maxItems: number): PublicModel => ({
  key: `m${maxItems}`,
  plugin: "m",
  operation: "generate",
  name: "M",
  kind: "video",
  category: [],
  description: "",
  credits: { min: 1, max: 1 },
  input: {
    reference_images: { type: "image", description: "", required: false, maxItems, supportedContentTypes: [] },
  } satisfies Record<string, FieldSchema>,
});
const refs = (n: number) => Array.from({ length: n }, (_, i) => ({ url: `https://x/r${i}.png`, name: `R${i}` }));

describe("fitReferences", () => {
  const avatar = { url: "https://x/a.png", name: "A", source: "upload" as const, uploadId: "au" };

  it("drops the newest photos past the model's cap and says what the cap is", () => {
    const s = { ...initialComposer(settings), product, avatar, references: refs(3) };
    const { composer, cap } = fitReferences(s, videoModel(4));
    expect(composer.references).toEqual(refs(2));
    expect(cap).toBe(2);
  });

  it("keeps the state as it is within the cap or without a model", () => {
    const s = { ...initialComposer(settings), product, references: refs(3) };
    expect(fitReferences(s, videoModel(4))).toEqual({ composer: s });
    expect(fitReferences(s, videoModel(4)).composer).toBe(s);
    expect(fitReferences(s, undefined).composer).toBe(s);
  });
});

describe("renumberTokens", () => {
  const avatar = { url: "https://x/a.png", name: "A", source: "upload" as const, uploadId: "au" };
  const before = {
    ...initialComposer(settings),
    product,
    references: refs(1),
    userPrompt: "@Image1 beside @Image2",
    lastAdapted: "@Image1 beside @Image2",
  };

  it("renumbers the prompt and the last adapted text so each token keeps its photo", () => {
    const after = renumberTokens(before, { ...before, avatar });
    expect(after.userPrompt).toBe("@Image1 beside @Image3");
    expect(after.lastAdapted).toBe("@Image1 beside @Image3");
  });

  it("renumbers the untouched recipe too, so adding a product still adapts it", () => {
    const plain = { ...template, imageReference: null, prompt: "Show @Image1 on a table." };
    const applied = applyTemplate({ ...initialComposer(settings), references: refs(1) }, plain);
    expect(applied.avatar).toBeUndefined();
    const after = renumberTokens(applied, { ...applied, product });
    expect(after.userPrompt).toBe("Show @Image2 on a table.");
    expect(after.baseline?.prompt).toBe("Show @Image2 on a table.");
    expect(needsAdapt(after)).toBe(true);
  });

  it("keeps the same baseline when its text didn't move", () => {
    const applied = { ...applyTemplate({ ...initialComposer(settings), product }, template), userPrompt: "@Image1 x" };
    const next = { ...applied, references: refs(1) };
    expect(renumberTokens(applied, next)).toBe(next);
  });

  it("leaves a prompt the change set itself", () => {
    const next = { ...before, avatar, userPrompt: "@Image2 is new" };
    expect(renumberTokens(before, next)).toBe(next);
  });

  it("returns the same state when no token moved", () => {
    const next = { ...before, references: [...before.references, ...refs(2).slice(1)] };
    expect(renumberTokens(before, next)).toBe(next);
  });
});
