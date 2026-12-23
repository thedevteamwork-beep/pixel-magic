import { describe, expect, it } from "vitest";
import {
  adFormats,
  adHooks,
  adSettings,
  galleryTemplates,
  presetAvatars,
  GALLERY_CATEGORIES,
  TEMPLATE_GALLERY_ASSET_BASE_URL,
} from "@/components/marketing/templates";
import {
  findGalleryTemplate,
  formatForType,
  galleryAssetUrl,
  galleryCharacterUrl,
  galleryProductUrl,
  galleryVideoUrl,
  groupGallery,
} from "./gallery";

const BASE = "http://localhost:3000/media/assets/__marketing-studio";

describe("marketing template data", () => {
  it("has the expected counts", () => {
    expect(adFormats).toHaveLength(39);
    expect(adHooks).toHaveLength(20);
    expect(adSettings).toHaveLength(20);
    expect(galleryTemplates).toHaveLength(75);
    expect(presetAvatars).toHaveLength(7);
  });

  it("keeps Get Ready With Me out", () => {
    expect(adFormats.some((f) => f.title === "Get Ready With Me")).toBe(false);
  });

  it("has unique gallery keys", () => {
    expect(new Set(galleryTemplates.map((t) => t.templateKey)).size).toBe(75);
  });

  it("keeps gallery prompts aligned to analyzed preview actions", () => {
    const byKey = Object.fromEntries(galleryTemplates.map((t) => [t.templateKey, t.prompt]));
    expect(byKey["tpl-ugc-02"]).toContain("indoor warm wood-paneled");
    expect(byKey["tpl-ugc-02"]).toContain("burgundy-purple LUMA racket");
    expect(byKey["tpl-this-gadget-saved-me-02"]).toContain("converts the bag");
    expect(byKey["tpl-before-and-after-02"]).toContain("visible cheek swipe");
    expect(byKey["tpl-tutorial-03"]).toContain("adds orange pieces, greens, and liquid");
    expect(byKey["tpl-unboxing-03"]).toContain("hands-only tabletop toy unboxing");
    expect(byKey["tpl-pro-virtual-try-on-01"]).toContain("no speech");
    expect(byKey["tpl-crush-test-02"]).toContain("no visible speaker");
    expect(byKey["tpl-ugc-addiction-01"]).toContain("blue Nova pouch");
    expect(byKey["tpl-direct-to-camera-01"]).toContain("blue NOVA earbud charging case");
    expect(byKey["tpl-tv-spot-02"]).toContain("Reach for ice cold KINETIQ");
    expect(byKey["tpl-tv-spot-02"]).toContain("visual-only");
    expect(byKey["tpl-tv-spot-02"]).toContain("non-identifiable adult friends");
    expect(byKey["tpl-tv-spot-02"]).toContain("avoid face close-ups");
    expect(byKey["tpl-tv-spot-03"]).toContain("Music-led only");
    expect(byKey["tpl-tv-spot-03"]).toContain("without turning it into talking-head dialogue");
    expect(byKey["tpl-before-and-after-01"]).toContain("dropper tip touching the scalp");
    expect(byKey["tpl-before-and-after-01"]).toContain("do not skip or replace the scalp-dropper application");
    expect(byKey["tpl-before-and-after-01"]).toContain("do not add a purchase CTA");
    expect(byKey["tpl-pro-virtual-try-on-03"]).toContain("wood-paneled arched lobby");
    expect(byKey["tpl-wild-card-03"]).toContain("takes a visible bite");

    const banned = [
      "sunny outdoor tennis court",
      "volcanic lava field at sunset",
      "beige HUSH",
      "red zip hoodie",
      "mint racket",
      "white earbud charging case",
      "pink Fizzi",
      "Snaplove",
      "MOOD glass drink bottles",
      "deep-red book-style box",
      "glossy red split-toe ballet flats",
      "Paste Puffs",
      "bright green Dindi pouch",
      "no dialogue detected",
    ];
    Object.values(byKey).forEach((prompt) => {
      banned.forEach((text) => expect(prompt).not.toContain(text));
    });
  });
});

describe("gallery helpers", () => {
  it("builds asset urls", () => {
    expect(TEMPLATE_GALLERY_ASSET_BASE_URL).toBe(BASE);
    expect(galleryAssetUrl("a.mp4")).toBe(`${BASE}/a.mp4`);
    expect(galleryAssetUrl("")).toBe("");
  });

  it("builds video, product and character urls", () => {
    const t = findGalleryTemplate("tpl-ugc-01")!;
    expect(galleryVideoUrl(t)).toBe(`${TEMPLATE_GALLERY_ASSET_BASE_URL}/${t.videoName}`);
    expect(galleryVideoUrl(t)).toBe(`${BASE}/ugc_1__creative-v2.mp4`);
    expect(galleryProductUrl(t)).toBe(`${BASE}/${t.productReference}`);
    expect(galleryCharacterUrl(t)).toBe(`${BASE}/${t.imageReference}`);
  });

  it("finds a template by key and by slug", () => {
    expect(findGalleryTemplate("tpl-ugc-01")?.slug).toBe("ugc-01");
    expect(findGalleryTemplate("ugc-01")?.templateKey).toBe("tpl-ugc-01");
    expect(findGalleryTemplate("nope")).toBeUndefined();
  });

  it("groups into ordered categories, 25 families of 3", () => {
    const groups = groupGallery(galleryTemplates);
    expect(groups.map((g) => g.category)).toEqual([...GALLERY_CATEGORIES]);
    const families = groups.flatMap((g) => g.families);
    expect(families).toHaveLength(25);
    families.forEach((f) => expect(f.variants).toHaveLength(3));
    expect(groups[0].families[0].title).toBe("Creator Style");
    expect(groups[0].families[0].variants.map((v) => v.templateKey)[0]).toBe("tpl-ugc-01");
  });

  it("orders unknown categories after the known ones", () => {
    const extra = { ...galleryTemplates[0], category: "Other" } as unknown as (typeof galleryTemplates)[number];
    const groups = groupGallery([extra, ...galleryTemplates]);
    expect(groups.map((g) => g.category)).toEqual(["UGC", "TikTok", "Commercial", "Other"]);
  });

  it("has a format for every gallery type", () => {
    galleryTemplates.forEach((t) => expect(formatForType(t.type)).toBeDefined());
    expect(formatForType("missing")).toBeUndefined();
  });
});

describe("missing references", () => {
  it("returns an empty url when a template has no avatar image", () => {
    const t = galleryTemplates.find((x) => x.imageReference === null)!;
    expect(galleryCharacterUrl(t)).toBe("");
  });
});

describe("styles that need a prop the settings may not have", () => {
  const settingsText = adSettings.map((s) => s.prompt).join(" ");

  it("no setting supplies a mirror, so a mirror style must say what to do without one", () => {
    // The backend refuses a filmed mirror reflection unless the setting supplies the mirror.
    expect(/\bmirror\b/i.test(settingsText)).toBe(false);
    for (const title of ["Mirror Selfie", "Try-On Haul"]) {
      const format = adFormats.find((f) => f.title === title)!;
      expect(format.prompt).toContain("no plausible full-length mirror");
    }
    for (const title of ["Mirror Smash", "Page Turn"]) {
      const hook = adHooks.find((h) => h.title === title)!;
      expect(hook.prompt).toMatch(/If the (selected )?setting has no plausible/);
    }
  });
});

describe("formats that come with a place of their own", () => {
  // The backend gives SETTING the location and discards a format's own, which used to take
  // the format's point with it. Each of these now says what to keep when a setting is chosen.
  it.each(["Car Vlog", "Gym Session", "Mystery Box"])("%s falls back to the selected setting", (title) => {
    const format = adFormats.find((f) => f.title === title)!;
    expect(format.prompt).toContain("With no setting selected");
    expect(format.prompt).toMatch(/When a setting is selected/);
    expect(format.prompt).toMatch(/never add (a car|gym equipment|a street) to it/);
  });

  it("Reboxing stocks something the setting actually has", () => {
    const format = adFormats.find((f) => f.title === "Reboxing")!;
    expect(format.prompt).toContain("that belongs to the selected setting");
  });

  it("Pro Virtual Try On moves inside one setting instead of between places", () => {
    const format = adFormats.find((f) => f.title === "Pro Virtual Try On")!;
    expect(format.prompt).toContain("distinct areas of the one selected setting");
    expect(format.prompt).toContain("never change location type");
  });
});
