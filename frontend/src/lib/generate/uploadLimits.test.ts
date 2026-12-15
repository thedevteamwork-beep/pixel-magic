import { describe, expect, it } from "vitest";
import { limitIssues } from "./uploadLimits";

const MB = 1024 * 1024;

describe("limitIssues", () => {
  it("returns nothing without limits", () => {
    expect(limitIssues("Reference images", undefined, [{ name: "a.png", size: 99 * MB, width: 1, height: 1 }])).toEqual(
      [],
    );
  });

  it("returns nothing for a set inside every limit", () => {
    const limits = { maxTotalBytes: 10 * MB, minWidth: 300, minHeight: 300, maxSeconds: 10 };
    expect(
      limitIssues("Reference images", limits, [{ name: "a.png", size: MB, width: 500, height: 500, seconds: 5 }]),
    ).toEqual([]);
  });

  it("names the file under the pixel floor, by name", () => {
    const issues = limitIssues("Reference images", { minWidth: 300, minHeight: 300 }, [
      { name: "ok.png", size: MB, width: 400, height: 400 },
      { name: "tiny.png", size: MB, width: 200, height: 100 },
    ]);
    expect(issues).toEqual(["tiny.png must be at least 300x300 pixels. It is 200x100."]);
  });

  it("names the combined size when the set is too large", () => {
    const issues = limitIssues("Reference images", { maxTotalBytes: 10 * MB }, [
      { name: "a.png", size: 6 * MB },
      { name: "b.png", size: 6 * MB },
    ]);
    expect(issues).toEqual(["Reference images come to 12 MB. Keep them under 10 MB in total."]);
  });

  it("counts files already chosen, not just the new ones", () => {
    const chosen = { name: "old.png", size: 8 * MB };
    const added = { name: "new.png", size: 3 * MB };
    expect(limitIssues("Reference images", { maxTotalBytes: 10 * MB }, [added])).toEqual([]);
    expect(limitIssues("Reference images", { maxTotalBytes: 10 * MB }, [chosen, added])).toHaveLength(1);
  });

  it("checks clip length per file and in total", () => {
    const issues = limitIssues("Clips", { maxSeconds: 10, maxTotalSeconds: 15 }, [
      { name: "a.mp4", size: 1, seconds: 12.2 },
      { name: "b.mp4", size: 1, seconds: 5 },
    ]);
    expect(issues).toEqual([
      "a.mp4 must be 10 seconds or shorter. It is 13 seconds.",
      "Clips come to 18 seconds. Keep them under 15 seconds in total.",
    ]);
  });
});
