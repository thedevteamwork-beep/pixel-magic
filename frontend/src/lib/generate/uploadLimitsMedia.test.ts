import { describe, expect, it } from "vitest";
import { checkNewFile, limitIssues, limitsHint, totalSeconds, typeIssue, typeNames } from "./uploadLimits";

const MB = 1024 * 1024;

describe("minimum length", () => {
  const limits = { minSeconds: 2, maxSeconds: 15 };

  it("names a file that is too short and says the fix", () => {
    expect(limitIssues("Reference videos", limits, [{ name: "a.mp4", size: 1, seconds: 1.4 }], "clip")).toEqual([
      "a.mp4 must be at least 2 seconds. It is 1.4 seconds. Choose a longer clip.",
    ]);
  });

  it("uses audio wording for sound", () => {
    expect(limitIssues("Reference audio", limits, [{ name: "a.mp3", size: 1, seconds: 1 }], "audio")).toEqual([
      "a.mp3 must be at least 2 seconds. It is 1 second. Choose a longer audio file.",
    ]);
    expect(limitIssues("Reference audio", limits, [{ name: "a.mp3", size: 1, seconds: 20 }], "audio")).toEqual([
      "a.mp3 must be 15 seconds or shorter. It is 20 seconds. Choose a shorter audio file.",
    ]);
  });

  it("does not block a file whose length was not read", () => {
    expect(limitIssues("Reference audio", limits, [{ name: "a.mp3", size: 1 }], "audio")).toEqual([]);
  });

  it("checks only the new file for length, and the set for totals", () => {
    const kept = [{ name: "k.mp3", size: 1, seconds: 10 }];
    expect(
      checkNewFile(
        "Reference audio",
        { ...limits, maxTotalSeconds: 15 },
        kept,
        { name: "n.mp3", size: 1, seconds: 1 },
        "audio",
      ),
    ).toMatchObject({
      ok: false,
      kind: "file",
    });
    expect(
      checkNewFile(
        "Reference audio",
        { ...limits, maxTotalSeconds: 15 },
        kept,
        { name: "n.mp3", size: 1, seconds: 8 },
        "audio",
      ),
    ).toEqual({ ok: false, kind: "total", limit: "15 seconds" });
  });

  it("words the combined breach for the kind of file", () => {
    const files = [
      { name: "a.mp3", size: 9 * MB, seconds: 10 },
      { name: "b.mp3", size: 9 * MB, seconds: 10 },
    ];
    expect(limitIssues("Reference audio", { maxTotalSeconds: 15, maxTotalBytes: 10 * MB }, files, "audio")).toEqual([
      "Reference audio come to 18 MB. Keep them under 10 MB in total. Remove some or choose smaller audio files.",
      "Reference audio come to 20 seconds. Keep them under 15 seconds in total. Remove some or choose shorter audio files.",
    ]);
  });
});

describe("types and hints", () => {
  it("names content types the way people do", () => {
    expect(typeNames(["video/mp4", "video/quicktime"])).toBe("MP4 or MOV");
    expect(typeNames(["audio/mpeg", "audio/mp3", "audio/wav", "audio/x-wav"])).toBe("MP3 or WAV");
    expect(typeNames(["image/jpeg", "image/png", "image/webp"])).toBe("JPG, PNG or WebP");
  });

  it("rejects a type the field does not take, and allows anything without a list", () => {
    expect(typeIssue("a.ogg", "audio/ogg", ["audio/mpeg", "audio/wav"])).toBe(
      "a.ogg is not a supported type. Choose MP3 or WAV.",
    );
    expect(typeIssue("a.mp3", "audio/mpeg", ["audio/mpeg"])).toBeUndefined();
    expect(typeIssue("a.x", "x/y", [])).toBeUndefined();
  });

  it("builds the accepted-type hint from the limits", () => {
    expect(
      limitsHint(["video/mp4", "video/quicktime"], {
        minSeconds: 2,
        maxSeconds: 15,
        maxTotalSeconds: 15,
        maxFileBytes: 100 * MB,
      }),
    ).toBe("MP4 or MOV, 2-15 s each, 15 s total, 100 MB each");
    expect(limitsHint(["audio/mpeg"], { maxSeconds: 30 })).toBe("MP3, up to 30 s each");
    expect(limitsHint(["audio/mpeg"])).toBe("MP3");
  });

  it("adds up the measured seconds", () => {
    expect(totalSeconds([{ seconds: 4 }, {}, { seconds: 2.5 }])).toBe(6.5);
  });
});
