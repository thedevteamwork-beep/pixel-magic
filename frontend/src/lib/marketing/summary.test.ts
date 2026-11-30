import { describe, expect, it } from "vitest";
import { settingsSummary } from "./summary";

describe("settingsSummary", () => {
  it("lists the model, shape, length, hook, setting and photos in one line", () => {
    expect(
      settingsSummary({
        modelName: "Seedance 2.5",
        settings: { modelKey: "m", aspectRatio: "9:16", duration: "8" },
        hook: "Interview",
        setting: "Beach",
        photos: 2,
      }),
    ).toBe("Seedance 2.5 · 9:16 · 8s · Hook: Interview · Setting: Beach · 2 photos");
  });

  it("leaves out what isn't set, and says one photo", () => {
    expect(settingsSummary({ settings: { modelKey: "m", aspectRatio: "", duration: "8" }, photos: 1 })).toBe(
      "8s · 1 photo",
    );
  });
});
