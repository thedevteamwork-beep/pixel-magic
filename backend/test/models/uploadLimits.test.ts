import { describe, expect, it } from "vitest";
import { fieldLabel, limitProblem } from "../../src/models/uploadLimits.js";

const MB = 1024 * 1024;

describe("fieldLabel", () => {
  it("turns a field name into words", () => {
    expect(fieldLabel("reference_images")).toBe("Reference images");
  });

  it("makes a singular field plural", () => {
    expect(fieldLabel("video")).toBe("Videos");
  });

  it("leaves audio as it is: it has no plural", () => {
    expect(fieldLabel("reference_audio")).toBe("Reference audio");
    expect(fieldLabel("audio")).toBe("Audio");
  });
});

describe("limitProblem", () => {
  it("passes an empty field", () => {
    expect(limitProblem("Reference images", { maxTotalBytes: MB }, [])).toBe(
      undefined,
    );
  });

  it("passes a file exactly at maxFileBytes", () => {
    expect(
      limitProblem("Images", { maxFileBytes: 20 * MB }, [
        { sizeBytes: 20 * MB },
      ]),
    ).toBe(undefined);
  });

  it("names a file over maxFileBytes, size rounded up and cap rounded down", () => {
    expect(
      limitProblem("Images", { maxFileBytes: 20 * MB }, [
        { sizeBytes: 5 * MB },
        { sizeBytes: 23 * MB + 1 },
      ]),
    ).toBe(
      "A file in Images is 24 MB. Each file must be 20 MB or smaller. Choose a smaller file.",
    );
  });

  it("reports a file over maxFileBytes before the combined size", () => {
    expect(
      limitProblem(
        "Images",
        { maxFileBytes: 20 * MB, maxTotalBytes: 30 * MB },
        [{ sizeBytes: 24 * MB }, { sizeBytes: 24 * MB }],
      ),
    ).toContain("Each file must be 20 MB or smaller");
  });

  it("passes a set exactly at maxTotalBytes", () => {
    const files = [{ sizeBytes: 10 * MB }, { sizeBytes: 10 * MB }];
    expect(
      limitProblem("Reference images", { maxTotalBytes: 20 * MB }, files),
    ).toBe(undefined);
  });

  it("names the overage over maxTotalBytes", () => {
    const files = [{ sizeBytes: 24 * MB }, { sizeBytes: 24 * MB }];
    expect(
      limitProblem("Reference images", { maxTotalBytes: 20 * MB }, files),
    ).toBe("Reference images come to 48 MB. Keep them under 20 MB in total.");
  });

  it("passes an image exactly at minWidth", () => {
    const files = [{ sizeBytes: 1, width: 300, height: 300 }];
    expect(
      limitProblem("Image", { minWidth: 300, minHeight: 300 }, files),
    ).toBe(undefined);
  });

  it("names an image under the pixel floor", () => {
    const files = [{ sizeBytes: 1, width: 64, height: 64 }];
    expect(
      limitProblem("Image", { minWidth: 300, minHeight: 300 }, files),
    ).toBe(
      "Image must be at least 300x300 pixels. One is 64x64. Choose a larger image.",
    );
  });

  it("names an image over the pixel ceiling", () => {
    const files = [{ sizeBytes: 1, width: 5000, height: 4000 }];
    expect(
      limitProblem("Image", { maxWidth: 4096, maxHeight: 4096 }, files),
    ).toBe(
      "Image must be at most 4096x4096 pixels. One is 5000x4000. Choose a smaller image.",
    );
  });

  it("reads correctly for a video field", () => {
    const files = [{ sizeBytes: 100 * MB }, { sizeBytes: 110 * MB }];
    expect(
      limitProblem(fieldLabel("video"), { maxTotalBytes: 200 * MB }, files),
    ).toBe("Videos come to 210 MB. Keep them under 200 MB in total.");
  });

  it("names a clip under minSeconds, rounded down, before maxSeconds is looked at", () => {
    const files = [
      { sizeBytes: 1, seconds: 20 },
      { sizeBytes: 1, seconds: 1.9 },
    ];
    expect(
      limitProblem(
        "Reference videos",
        { minSeconds: 2, maxSeconds: 15 },
        files,
      ),
    ).toBe(
      "Reference videos must be at least 2 seconds. One is 1 seconds. Choose a longer clip.",
    );
  });

  it("accepts a clip of exactly minSeconds", () => {
    expect(
      limitProblem("Audio", { minSeconds: 2 }, [{ sizeBytes: 1, seconds: 2 }]),
    ).toBeUndefined();
  });

  it("ignores minSeconds for a file that was not measured", () => {
    expect(
      limitProblem("Audio", { minSeconds: 2 }, [{ sizeBytes: 1 }]),
    ).toBeUndefined();
  });

  it("names a clip over maxSeconds", () => {
    const files = [{ sizeBytes: 1, seconds: 20 }];
    expect(limitProblem("Video", { maxSeconds: 15 }, files)).toBe(
      "Video must be 15 seconds or shorter. One is 20 seconds.",
    );
  });

  it("names clips over maxTotalSeconds", () => {
    const files = [
      { sizeBytes: 1, seconds: 10 },
      { sizeBytes: 1, seconds: 10 },
    ];
    expect(limitProblem("Videos", { maxTotalSeconds: 15 }, files)).toBe(
      "Videos come to 20 seconds. Keep them under 15 seconds in total.",
    );
  });

  it("reports the total-size problem first", () => {
    const files = [{ sizeBytes: 30 * MB, width: 10, height: 10 }];
    expect(
      limitProblem(
        "Reference images",
        { maxTotalBytes: 20 * MB, minWidth: 300 },
        files,
      ),
    ).toMatch(/come to 30 MB/);
  });

  it("ignores a limit whose measurement is missing", () => {
    const files = [{ sizeBytes: 1 }];
    expect(
      limitProblem(
        "Image",
        { minWidth: 300, minHeight: 300, maxSeconds: 5, maxTotalSeconds: 5 },
        files,
      ),
    ).toBe(undefined);
  });

  it("never prints a total equal to the limit", () => {
    const files = [{ sizeBytes: Math.round(20.4 * MB) }];
    expect(
      limitProblem("Reference images", { maxTotalBytes: 20 * MB }, files),
    ).toBe("Reference images come to 21 MB. Keep them under 20 MB in total.");
  });

  it("never prints a clip length equal to the limit", () => {
    const files = [{ sizeBytes: 1, seconds: 15.4 }];
    expect(limitProblem("Video", { maxSeconds: 15 }, files)).toBe(
      "Video must be 15 seconds or shorter. One is 16 seconds.",
    );
  });

  it("never prints a combined length equal to the limit", () => {
    const files = [
      { sizeBytes: 1, seconds: 7.7 },
      { sizeBytes: 1, seconds: 7.7 },
    ];
    expect(limitProblem("Videos", { maxTotalSeconds: 15 }, files)).toBe(
      "Videos come to 16 seconds. Keep them under 15 seconds in total.",
    );
  });
});
