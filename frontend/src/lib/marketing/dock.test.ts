import { describe, expect, it } from "vitest";
import { DOCK_GAP, dockSpace, shouldDock } from "./dock";

const HEADER = 56;
const VIEWPORT = 800;

describe("shouldDock", () => {
  it("stays in place while the composer is fully in view", () => {
    expect(shouldDock({ top: 400, bottom: 560 }, HEADER, VIEWPORT)).toBe(false);
  });

  it("stays in place while only its top is under the header", () => {
    expect(shouldDock({ top: 20, bottom: 180 }, HEADER, VIEWPORT)).toBe(false);
  });

  it("docks once it has scrolled up under the header", () => {
    expect(shouldDock({ top: -120, bottom: HEADER }, HEADER, VIEWPORT)).toBe(true);
  });

  it("docks while it is cut off below the fold, so Generate is in reach on short screens", () => {
    expect(shouldDock({ top: 700, bottom: 860 }, HEADER, VIEWPORT)).toBe(true);
    expect(shouldDock({ top: 900, bottom: 1060 }, HEADER, VIEWPORT)).toBe(true);
  });
});

describe("dockSpace", () => {
  it("leaves room for the docked composer, its offset from the bottom and a gap", () => {
    expect(dockSpace(104, 12)).toBe(104 + 12 + DOCK_GAP);
  });

  it("rounds up to whole pixels", () => {
    expect(dockSpace(100.2, 12)).toBe(101 + 12 + DOCK_GAP);
  });
});
