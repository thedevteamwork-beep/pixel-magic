import { describe, expect, it } from "vitest";
import { NO_VIDEO_MODELS, PRODUCT_FIRST, adBlocker } from "./blockers";

const ready = { hasModel: true, hasProduct: true };

describe("adBlocker", () => {
  it("says video ads aren't available before anything else, never 'choose a model'", () => {
    const blocker = adBlocker({ hasModel: false, hasProduct: false, productLoading: true, adapting: true });
    expect(blocker).toEqual({ kind: "unavailable", text: NO_VIDEO_MODELS });
    expect(blocker?.text).not.toMatch(/choose a model/i);
  });

  it("asks for the product next, as the one blocker a click fixes", () => {
    expect(adBlocker({ hasModel: true, hasProduct: false, adapting: true, writing: true })).toEqual({
      kind: "product",
      text: PRODUCT_FIRST,
    });
  });

  it("waits for a product link that is still loading rather than asking for one", () => {
    expect(adBlocker({ hasModel: true, hasProduct: false, productLoading: true })).toEqual({
      kind: "wait",
      text: "Loading your product…",
    });
  });

  it("then waits for the avatar, the adapt, the prompt and another ad, in that order", () => {
    const all = { ...ready, avatarLoading: true, adapting: true, writing: true, otherAdStarting: true };
    expect(adBlocker(all)?.text).toBe("Getting your avatar…");
    expect(adBlocker({ ...all, avatarLoading: false })?.text).toBe("Adapting the prompt to your product…");
    expect(adBlocker({ ...all, avatarLoading: false, adapting: false })?.text).toBe("Writing your ad prompt…");
    expect(adBlocker({ ...ready, otherAdStarting: true })?.text).toBe(
      "Your last ad is still starting. Try again in a moment.",
    );
  });

  it("stops a prompt that is too long last", () => {
    expect(adBlocker({ ...ready, promptTooLong: true })).toEqual({
      kind: "fix",
      text: "The prompt is too long for this model.",
    });
  });

  it("lets Generate run when nothing blocks it", () => {
    expect(adBlocker(ready)).toBeNull();
  });
});
