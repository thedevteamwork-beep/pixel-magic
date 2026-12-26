import { describe, expect, it } from "vitest";
import { cssAspectRatio, durationMarks } from "./studio";

describe("cssAspectRatio", () => {
  it("turns a ratio into a CSS aspect-ratio value", () => {
    expect(cssAspectRatio("9:16")).toBe("9 / 16");
    expect(cssAspectRatio("4:5")).toBe("4 / 5");
  });

  it("falls back to a square for anything it can't read", () => {
    expect(cssAspectRatio("bad")).toBe("1 / 1");
    expect(cssAspectRatio("0:5")).toBe("1 / 1");
  });
});

describe("durationMarks", () => {
  it("labels every stop when there are 8 or fewer", () => {
    expect(durationMarks([5, 10])).toEqual([5, 10]);
  });

  it("picks 5 evenly spaced stops for a long list", () => {
    const stops = Array.from({ length: 27 }, (_, i) => 4 + i);
    expect(durationMarks(stops)).toEqual([4, 11, 17, 24, 30]);
  });
});
