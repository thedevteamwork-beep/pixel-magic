import { describe, expect, it } from "vitest";
import type { PublicModel } from "@/lib/api/types";
import { nameFromFile, referenceCap } from "./assets";

function model(maxItems: number): PublicModel {
  return {
    key: "m",
    plugin: "p",
    operation: "o",
    name: "M",
    kind: "video",
    category: ["reference-to-video"],
    description: "",
    credits: { min: 1, max: 1 },
    input: {
      reference_images: {
        type: "image",
        description: "",
        required: false,
        maxItems,
        supportedContentTypes: ["image/png"],
      },
    },
  };
}

describe("referenceCap", () => {
  const seedance = model(4);

  it("leaves room for the product and the avatar", () => {
    expect(referenceCap(seedance, true)).toBe(2);
    expect(referenceCap(seedance, false)).toBe(3);
  });

  it("never goes below zero", () => {
    expect(referenceCap(model(1), true)).toBe(0);
  });

  it("is zero for a model without reference images", () => {
    expect(referenceCap({ ...seedance, input: {} }, false)).toBe(0);
  });
});

describe("nameFromFile", () => {
  it("drops the extension", () => {
    expect(nameFromFile("Red mug.JPG")).toBe("Red mug");
    expect(nameFromFile("Uploaded photo")).toBe("Uploaded photo");
  });
});
