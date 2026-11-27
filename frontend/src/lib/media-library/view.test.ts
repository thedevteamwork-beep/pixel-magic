import { describe, expect, it } from "vitest";
import { visibleParts } from "./view";

describe("visibleParts", () => {
  it("keeps the upload tile next to the error on the Uploads tab", () => {
    expect(visibleParts("uploads", "error", 0)).toEqual({
      grid: true,
      uploadTile: true,
      error: true,
      loading: false,
      empty: false,
    });
  });

  it("shows the upload tile while loading, when empty and when loaded", () => {
    for (const status of ["loading", "ready"] as const)
      expect(visibleParts("uploads", status, 0).uploadTile).toBe(true);
    expect(visibleParts("uploads", "ready", 3).uploadTile).toBe(true);
  });

  it("shows only the error on other tabs when loading failed", () => {
    expect(visibleParts("generations", "error", 0)).toEqual({
      grid: false,
      uploadTile: false,
      error: true,
      loading: false,
      empty: false,
    });
  });

  it("shows the empty text only for a loaded, empty list", () => {
    expect(visibleParts("generations", "ready", 0).empty).toBe(true);
    expect(visibleParts("generations", "ready", 2).empty).toBe(false);
  });
});
