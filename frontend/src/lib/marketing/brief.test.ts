import { describe, expect, it } from "vitest";
import { adFormats, adHooks, adSettings, galleryTemplates } from "@/components/marketing/templates";
import { buildBrief } from "./brief";
import { galleryVideoUrl } from "./gallery";
import type { AdAsset } from "@/types/marketing";

const product: AdAsset = { url: "https://cdn.example.com/product.png", name: "Glass Blender" };
const avatar: AdAsset = {
  url: "https://cdn.example.com/avatar.png",
  name: "Creator",
  description: "Secret avatar description",
};
const gallery = galleryTemplates.find((t) => t.title === "Tutorial 03")!;
const titleFormat = adFormats.find((f) => f.title === "Tutorial" && f.type !== "tutorial")!;

describe("buildBrief", () => {
  it("uses the format linked to the gallery template over the title-matched one", () => {
    const brief = buildBrief({
      galleryTemplate: gallery,
      format: titleFormat,
      product,
      avatar,
      references: [],
      userPrompt: gallery.prompt,
    });
    expect(brief).toContain("SELECTED GALLERY TEMPLATE:");
    expect(brief).toContain(`Reference Preview Video: ${galleryVideoUrl(gallery)}`);
    expect(brief).toContain("Preview Recipe: ");
    expect(brief).toContain("SELECTED AD FORMAT:");
    expect(brief).toContain("follows the clicked template's exact step-by-step use");
    expect(brief).not.toContain("Creator-led UGC tutorial video.");
    expect(brief).toContain("PRODUCT DETAILS:");
    expect(brief).toContain("AVATAR DETAILS:");
  });

  it("falls back to the given format when no gallery template is selected", () => {
    const brief = buildBrief({
      format: titleFormat,
      product,
      references: [],
      userPrompt: "Explain the product without using it.",
    });
    expect(brief).not.toContain("SELECTED GALLERY TEMPLATE:");
    expect(brief).toContain("Creator-led UGC tutorial video.");
    expect(brief).toContain("USER INTENT:");
  });

  it("never prints the avatar description", () => {
    const brief = buildBrief({ product, avatar, references: [], userPrompt: "x" });
    expect(brief).not.toContain("Secret avatar description");
  });

  it("writes headings in order", () => {
    const brief = buildBrief({
      galleryTemplate: gallery,
      format: titleFormat,
      hook: adHooks[0],
      setting: adSettings[0],
      product: { ...product, description: "  Tall   jug " },
      avatar,
      references: [{ url: "https://cdn.example.com/r.png", name: "Mood" }],
      userPrompt: "  make   it pop ",
    });
    const headings = [
      "ADVERTISEMENT PROMPT INPUT",
      "SELECTED GALLERY TEMPLATE:",
      "SELECTED AD FORMAT:",
      "SELECTED HOOK:",
      "SELECTED SETTING:",
      "PRODUCT DETAILS:",
      "AVATAR DETAILS:",
      "IMAGE REFERENCES:",
      "USER INTENT:",
      "FINAL OUTPUT DIRECTIVE:",
    ];
    const positions = headings.map((h) => brief.indexOf(h));
    expect(positions.every((p) => p >= 0)).toBe(true);
    expect([...positions].sort((a, b) => a - b)).toEqual(positions);
    expect(brief).toContain("Token Mapping: @Image1 is Glass Blender. Tall jug");
    expect(brief).toContain("USER INTENT:\nmake it pop");
    expect(brief).toContain("Image Token: @Image3\nName: Mood\nRole: User reference image");
  });

  it("uses the generic directive without a product", () => {
    const brief = buildBrief({ references: [], userPrompt: "" });
    expect(brief).not.toContain("USER INTENT:");
    expect(brief).toContain("the showcased subject must remain the central focus");
  });
});
