import { describe, expect, it } from "vitest";
import { imageTokenAssignments, insertToken, retokenizePrompt } from "./tokens";
import type { AdAsset } from "@/types/marketing";

const reference: AdAsset = { url: "https://cdn.example.com/reference.png", name: "Moodboard" };
const reference2: AdAsset = { url: "https://cdn.example.com/reference-2.png", name: "Pose" };
const product: AdAsset = { url: "https://cdn.example.com/product.png", name: "Goggles" };
const avatar: AdAsset = { url: "https://cdn.example.com/avatar.png", name: "Aria" };

describe("image tokens", () => {
  it("retokenizes reference mentions when product and avatar are added later", () => {
    const before = imageTokenAssignments({ references: [reference] });
    const after = imageTokenAssignments({ product, avatar, references: [reference] });
    expect(retokenizePrompt("Use @Image1 as the mood reference.", before, after)).toBe(
      "Use @Image3 as the mood reference.",
    );
  });

  it("retokenizes several references in one pass without chained replacements", () => {
    const before = imageTokenAssignments({ references: [reference, reference2] });
    const after = imageTokenAssignments({ product, references: [reference, reference2] });
    expect(retokenizePrompt("Cut from @Image1 into @Image2.", before, after)).toBe("Cut from @Image2 into @Image3.");
  });

  it("numbers product, avatar, then references", () => {
    const list = imageTokenAssignments({ product, references: [reference] });
    expect(list.map((item) => item.token)).toEqual(["@Image1", "@Image2"]);
    expect(list.map((item) => item.kind)).toEqual(["product", "reference"]);
    expect(imageTokenAssignments({ product, avatar, references: [reference] })[2].token).toBe("@Image3");
    expect(imageTokenAssignments({ references: [reference] })[0].token).toBe("@Image1");
  });

  it("moves @Image3 and @Image4 to @Image2 and @Image3 when the avatar is removed", () => {
    const before = imageTokenAssignments({ product, avatar, references: [reference, reference2] });
    const after = imageTokenAssignments({ product, references: [reference, reference2] });
    expect(retokenizePrompt("use @Image3 and @Image4", before, after)).toBe("use @Image2 and @Image3");
  });

  it("counts photos that have an upload but no link yet", () => {
    const list = imageTokenAssignments({
      product,
      avatar: { url: "", name: "Aria", uploadId: "au" },
      references: [
        { url: "", name: "R1", uploadId: "r1" },
        { url: "", name: "R2", uploadId: "r2" },
      ],
    });
    expect(list.map((item) => item.token)).toEqual(["@Image1", "@Image2", "@Image3", "@Image4"]);
  });

  it("never inserts tokens and keeps unknown ones", () => {
    const before = imageTokenAssignments({ references: [reference] });
    const after = imageTokenAssignments({ product, references: [reference] });
    expect(retokenizePrompt("plain text @Image9", before, after)).toBe("plain text @Image9");
  });
});

describe("insertToken", () => {
  it("puts the token at the caret with a space on each side where needed", () => {
    expect(insertToken("Hold up", "@Image1", 4, 4)).toEqual({ text: "Hold @Image1 up", caret: 12 });
    expect(insertToken("Hold", "@Image1", 4, 4)).toEqual({ text: "Hold @Image1 ", caret: 13 });
    expect(insertToken("", "@Image1", 0, 0)).toEqual({ text: "@Image1 ", caret: 8 });
  });

  it("replaces the selected text", () => {
    expect(insertToken("Hold it up", "@Image2", 5, 7)).toEqual({ text: "Hold @Image2 up", caret: 12 });
  });
});
