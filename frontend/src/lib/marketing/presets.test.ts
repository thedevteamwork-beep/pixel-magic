import { describe, expect, it } from "vitest";
import { copyTitle, filterPresets } from "./presets";

const list = [
  { title: "Interview", description: "A street interview", prompt: "microphone in hand", category: "Stunt" },
  { title: "Whisper", description: "Quiet and close", prompt: "soft voice", category: "Subtle" },
  { title: "Mine one", description: "", prompt: "my own words", category: "Mine" },
];

describe("filterPresets", () => {
  it("keeps everything on the All tab with no query", () => {
    expect(filterPresets(list, "All", "")).toEqual(list);
  });

  it("keeps only the chosen tab", () => {
    expect(filterPresets(list, "Subtle", "").map((p) => p.title)).toEqual(["Whisper"]);
    expect(filterPresets(list, "Mine", "").map((p) => p.title)).toEqual(["Mine one"]);
  });

  it("matches the title, description or prompt, ignoring case", () => {
    expect(filterPresets(list, "All", "INTERVIEW")).toHaveLength(1);
    expect(filterPresets(list, "All", "quiet")[0]?.title).toBe("Whisper");
    expect(filterPresets(list, "All", "microphone")[0]?.title).toBe("Interview");
  });

  it("combines the tab and the query", () => {
    expect(filterPresets(list, "Subtle", "microphone")).toEqual([]);
  });
});

describe("copyTitle", () => {
  it("adds copy", () => {
    expect(copyTitle("Interview", [])).toBe("Interview copy");
  });

  it("numbers a copy whose title is taken", () => {
    expect(copyTitle("Interview", ["Interview copy"])).toBe("Interview copy 2");
    expect(copyTitle("Interview", ["Interview copy", "Interview copy 2"])).toBe("Interview copy 3");
  });

  it("stays within 80 characters", () => {
    const title = "x".repeat(80);
    const first = copyTitle(title, []);
    expect(first.length).toBeLessThanOrEqual(80);
    expect(first.endsWith(" copy")).toBe(true);
    const second = copyTitle(title, [first]);
    expect(second.length).toBeLessThanOrEqual(80);
    expect(second).not.toBe(first);
  });
});
