import { describe, expect, it } from "vitest";
import { handoffAvatar } from "./handoff";

describe("handoffAvatar", () => {
  it("makes an influencer avatar with the sent image and its upload id", () => {
    expect(handoffAvatar({ url: "https://x/a.png", name: "Mia.png" }, "up-1")).toEqual({
      url: "https://x/a.png",
      name: "Mia.png",
      uploadId: "up-1",
      source: "influencer",
    });
  });
});
