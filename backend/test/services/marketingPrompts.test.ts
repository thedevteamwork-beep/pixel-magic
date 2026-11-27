import { describe, expect, it } from "vitest";
import { getAdaptPrompt } from "../../src/services/marketing/prompts/adapt.js";
import {
  getAdvertisementPrompt,
  getAdvertisementShorteningPrompt,
} from "../../src/services/marketing/prompts/advertisement.js";

describe("advertisement prompt instructions", () => {
  it("preserves selected gallery template preview actions over generic product-state rules", () => {
    const prompt = getAdvertisementPrompt({
      duration: "10",
      hasAvatarImage: true,
      charactersLimit: 5000,
      prompt: [
        "ADVERTISEMENT PROMPT INPUT",
        "",
        "SELECTED GALLERY TEMPLATE:",
        "Type: camera-pov",
        "Clicked Template: Camera POV 02",
        "Reference Preview Video: https://cdn.example.com/camera-pov-preview.mp4",
        "Preview Recipe: Fixed security-camera POV video with REC/CAM overlay: a person places @Image1, leaves frame, an animal enters and tips/spills @Image1, then the person returns. Music-led, no dialogue detected.",
        "",
        "SELECTED AD FORMAT:",
        "Name: Camera POV",
        'Predefined Prompt Fragment: Fixed security-camera POV video. Use one static, unmoving fisheye "security camera" framing over a tabletop. Keep REC/CAM overlay and allow the explicitly requested animal or second character.',
        "",
        "PRODUCT DETAILS:",
        "Image Token: @Image1",
        "Name: Test Drink",
        "",
        "AVATAR DETAILS:",
        "Image Token: @Image2",
        "Name: Creator",
        "",
        "USER INTENT:",
        "Follow the clicked template preview: fixed security camera, REC/CAM overlay, animal tips and spills @Image1, no dialogue detected.",
      ].join("\n"),
    });

    expect(prompt).toContain("SELECTED GALLERY TEMPLATE");
    expect(prompt).toContain("reference preview video is attached");
    expect(prompt).toContain("FORMAT DIALOGUE MODE: SILENT");
    expect(prompt).toContain("Explicit template action override");
    expect(prompt).toContain("FIXED CAMERA POV");
    expect(prompt).toContain("wrong cast");
    expect(prompt).toContain("pet, animal, or second character");
    expect(prompt).not.toContain("There are no exceptions");
    expect(prompt).not.toContain("absolute unworn");
    expect(prompt).not.toContain("product never changes state");
    expect(prompt).not.toContain("extra people");
  });

  it("keeps no-dialogue gallery templates silent while preserving visual title cards", () => {
    const prompt = getAdvertisementPrompt({
      duration: "8",
      hasAvatarImage: true,
      charactersLimit: 5000,
      prompt: [
        "ADVERTISEMENT PROMPT INPUT",
        "",
        "SELECTED GALLERY TEMPLATE:",
        "Clicked Template: TV Spot 02",
        "Preview Recipe: Poolside drink commercial, final overhead pool title-card layout displays the exact line 'Reach for ice cold KINETIQ.' Upbeat music only; the final line is visible title-card text only, with no spoken CTA.",
        "",
        "SELECTED AD FORMAT:",
        "Name: TV Spot",
        "Predefined Prompt Fragment: Polished lifestyle TV-spot commercial.",
        "",
        "PRODUCT DETAILS:",
        "Image Token: @Image1",
        "Name: KINETIQ",
        "",
        "USER INTENT:",
        "Music only; preserve the exact title-card text as a graphic, not speech.",
      ].join("\n"),
    });

    expect(prompt).toContain("FORMAT DIALOGUE MODE: SILENT");
    expect(prompt).toContain("visible graphics");
    expect(prompt).toContain(
      "Exact title-card/end-card/REC/CAM/UI text stays visual only",
    );
    expect(prompt).toContain("no spoken words");
    expect(prompt).not.toContain("FORMAT DIALOGUE MODE: ALLOWED");
  });

  it("routes requested voice-over recipes away from on-camera speech", () => {
    const prompt = getAdvertisementPrompt({
      duration: "8",
      hasAvatarImage: true,
      charactersLimit: 5000,
      prompt: [
        "ADVERTISEMENT PROMPT INPUT",
        "",
        "SELECTED GALLERY TEMPLATE:",
        "Clicked Template: Classic Meets Modern 02",
        "Preview Recipe: Surreal renaissance product film with attendants in the background. Poetic voice-over only; preserve the examiner/attendant cast and do not collapse the film into one on-camera speaker.",
        "",
        "PRODUCT DETAILS:",
        "Image Token: @Image1",
        "Name: Headphones",
        "",
        "AVATAR DETAILS:",
        "Image Token: @Image2",
        "Name: Avatar",
      ].join("\n"),
    });

    expect(prompt).toContain("FORMAT DIALOGUE MODE: VOICEOVER_ONLY");
    expect(prompt).toContain("Use VOICEOVER only");
    expect(prompt).toContain("Do not output on-camera mouth-opening cues");
    expect(prompt).not.toContain("FORMAT DIALOGUE MODE: SILENT");
  });

  it("locks hands-only gallery templates against presenter drift", () => {
    const prompt = getAdvertisementPrompt({
      duration: "8",
      hasAvatarImage: true,
      charactersLimit: 5000,
      prompt: [
        "ADVERTISEMENT PROMPT INPUT",
        "",
        "SELECTED GALLERY TEMPLATE:",
        "Clicked Template: Crush Test 01",
        "Preview Recipe: Vertical 8-second hands-only tabletop durability reveal. Sound-design and foley only; no face, no torso, no mouth movement, no dialogue.",
        "",
        "PRODUCT DETAILS:",
        "Image Token: @Image1",
        "Name: Nova Pouch",
        "",
        "AVATAR DETAILS:",
        "Image Token: @Image2",
        "Name: Avatar",
      ].join("\n"),
    });

    expect(prompt).toContain("HANDS-ONLY LOCK");
    expect(prompt).toContain("Do not show a face, torso, mouth, presenter");
    expect(prompt).toContain("FORMAT DIALOGUE MODE: SILENT");
  });

  it("honors allowed-dialogue templates that forbid purchase CTAs", () => {
    const prompt = getAdvertisementPrompt({
      duration: "8",
      hasAvatarImage: true,
      charactersLimit: 5000,
      prompt: [
        "ADVERTISEMENT PROMPT INPUT",
        "",
        "SELECTED GALLERY TEMPLATE:",
        "Clicked Template: Before and After 01",
        "Preview Recipe: Hair-care tutorial with a dropper-to-scalp macro and final visible result. Spoken tutorial only; do not add a purchase CTA.",
        "",
        "PRODUCT DETAILS:",
        "Image Token: @Image1",
        "Name: EMBER",
        "",
        "AVATAR DETAILS:",
        "Image Token: @Image2",
        "Name: Avatar",
      ].join("\n"),
    });

    expect(prompt).toContain("FORMAT DIALOGUE MODE: ALLOWED_NO_CTA");
    expect(prompt).toContain("Do not add a CTA or purchase request");
    expect(prompt).toContain("neutral non-CTA tutorial observations");
    expect(prompt).not.toContain("Every ad ends with a clear call-to-action");
    expect(prompt).not.toContain("personally speaks the closing CTA");
  });

  it("subtracts a 500 character buffer from the advertisement limit", () => {
    const prompt = getAdvertisementPrompt({
      prompt: "A calm product ad.",
      duration: "8",
      hasAvatarImage: false,
      charactersLimit: 3000,
    });
    expect(prompt).toContain("2500");
  });

  it("builds the shortening prompt with the limit and both texts", () => {
    const prompt = getAdvertisementShorteningPrompt({
      prompt: "x".repeat(60),
      originalPrompt: "ORIGINAL BRIEF TEXT",
      charactersLimit: 50,
    });
    expect(prompt).toContain("at or under 50");
    expect(prompt).toContain("ORIGINAL BRIEF TEXT");
    expect(prompt).toContain("x".repeat(60));
  });
});

describe("getAdaptPrompt", () => {
  it("wraps names as data, mentions both images and the security notice", () => {
    const prompt = getAdaptPrompt({
      prompt: "Original template scene description.",
      productName: "Steel Bottle",
      avatarName: "Mia",
      hasProductImage: true,
      hasAvatarImage: true,
      charactersLimit: 2000,
    });
    expect(prompt).toContain("Original template scene description.");
    expect(prompt).toContain(
      "<<<PRODUCT_NAME_START>>>\nSteel Bottle\n<<<PRODUCT_NAME_END>>>",
    );
    expect(prompt).toContain("<<<AVATAR_NAME_START>>>");
    expect(prompt).toContain("SECURITY NOTICE");
    expect(prompt).toContain("PRODUCT-MOTIVATED CONTEXT");
    expect(prompt).toContain("@Image1");
    expect(prompt).toContain("@Image2");
  });

  it("says no avatar image is attached when there is none", () => {
    const prompt = getAdaptPrompt({
      prompt: "Original template scene description.",
      hasProductImage: true,
      hasAvatarImage: false,
      charactersLimit: 2000,
    });
    expect(prompt).toContain("No new avatar image is attached");
  });

  it("uses the limit minus a 200 character buffer", () => {
    const prompt = getAdaptPrompt({
      prompt: "Scene.",
      hasProductImage: false,
      hasAvatarImage: false,
      charactersLimit: 2000,
    });
    expect(prompt).toContain("1800");
  });
});
