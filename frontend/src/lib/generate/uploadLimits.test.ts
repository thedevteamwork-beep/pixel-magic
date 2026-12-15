import { describe, expect, it } from "vitest";
import { checkNewFile, limitIssues, skippedNote, type LocalFile } from "./uploadLimits";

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
    expect(issues).toEqual(["tiny.png must be at least 300x300 pixels. It is 200x100. Choose a larger image."]);
  });

  it("names the combined size when the set is too large", () => {
    const issues = limitIssues("Reference images", { maxTotalBytes: 10 * MB }, [
      { name: "a.png", size: 6 * MB },
      { name: "b.png", size: 6 * MB },
    ]);
    expect(issues).toEqual([
      "Reference images come to 12 MB. Keep them under 10 MB in total. Remove some or choose smaller images.",
    ]);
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
      "a.mp4 must be 10 seconds or shorter. It is 13 seconds. Choose a shorter clip.",
      "Clips come to 18 seconds. Keep them under 15 seconds in total. Remove some or choose shorter clips.",
    ]);
  });
});

describe("maxFileBytes", () => {
  const limits = { maxFileBytes: 20 * MB };
  const big: LocalFile = { name: "IMG_9.jpg", size: 24 * MB };

  it("names a file over the cap on the Generate-time check", () => {
    expect(limitIssues("Images", limits, [{ name: "ok.jpg", size: 5 * MB }, big])).toEqual([
      "IMG_9.jpg is 24 MB. Each file must be 20 MB or smaller. Choose a smaller file.",
    ]);
  });

  it("passes a file exactly at the cap", () => {
    expect(limitIssues("Images", limits, [{ name: "a.jpg", size: 20 * MB }])).toEqual([]);
  });

  it("rejects only the new file, keeping the others, when it is added", () => {
    const kept: LocalFile[] = [{ name: "old.jpg", size: 30 * MB }];
    expect(checkNewFile("Images", limits, kept, { name: "new.jpg", size: MB })).toEqual({ ok: true });
    expect(checkNewFile("Images", limits, kept, big)).toEqual({
      ok: false,
      kind: "file",
      message: "IMG_9.jpg is 24 MB. Each file must be 20 MB or smaller. Choose a smaller file.",
    });
  });
});

describe("limitIssues on the full set", () => {
  it("skips pixel checks for files with no measured size, but still counts their bytes", () => {
    const files: LocalFile[] = [
      { name: "result.png", size: 6 * MB },
      { name: "b.png", size: 6 * MB, width: 400, height: 400 },
    ];
    expect(limitIssues("Reference images", { minWidth: 300, minHeight: 300 }, files)).toEqual([]);
    expect(limitIssues("Reference images", { maxTotalBytes: 10 * MB }, files)).toHaveLength(1);
  });

  it("does not repeat a message", () => {
    const tiny: LocalFile = { name: "tiny.png", size: 1, width: 10, height: 10 };
    expect(limitIssues("Images", { minWidth: 300 }, [tiny, tiny])).toHaveLength(1);
  });
});

describe("checkNewFile", () => {
  const photo = (name: string, mb: number): LocalFile => ({ name, size: mb * MB, width: 800, height: 800 });

  it("passes without limits", () => {
    expect(checkNewFile("Images", undefined, [], photo("a.jpg", 99))).toEqual({ ok: true });
  });

  it("checks pixels on the new file only: an earlier tiny file never blocks a good one", () => {
    const kept: LocalFile[] = [{ name: "old.png", size: 1, width: 50, height: 50 }];
    const limits = { minWidth: 300, minHeight: 300 };
    expect(checkNewFile("Images", limits, kept, photo("new.jpg", 1))).toEqual({ ok: true });
    expect(checkNewFile("Images", limits, [], { name: "tiny.png", size: 1, width: 50, height: 50 })).toEqual({
      ok: false,
      kind: "file",
      message: "tiny.png must be at least 300x300 pixels. It is 50x50. Choose a larger image.",
    });
  });

  it("never blocks a new file that was not measured", () => {
    expect(checkNewFile("Images", { minWidth: 300 }, [], { name: "x.png", size: 1 })).toEqual({ ok: true });
  });

  it("checks the total on the set", () => {
    const limits = { maxTotalBytes: 40 * MB };
    const kept = [photo("a.jpg", 5), photo("b.jpg", 30)];
    expect(checkNewFile("Reference images", limits, kept, photo("c.jpg", 5))).toEqual({ ok: true });
    expect(checkNewFile("Reference images", limits, kept, photo("d.jpg", 6))).toEqual({
      ok: false,
      kind: "total",
      limit: "40 MB",
    });
  });

  it("checks a clip's length on its own and in total", () => {
    const limits = { maxSeconds: 10, maxTotalSeconds: 15 };
    expect(checkNewFile("Clips", limits, [], { name: "long.mp4", size: 1, seconds: 12 })).toMatchObject({
      ok: false,
      kind: "file",
    });
    expect(
      checkNewFile("Clips", limits, [{ name: "a.mp4", size: 1, seconds: 9 }], { name: "b.mp4", size: 1, seconds: 8 }),
    ).toEqual({ ok: false, kind: "total", limit: "15 seconds" });
  });
});

describe("a batch over the total", () => {
  /** Adds files in order the way the uploaders do; returns what was kept and the one message. */
  function addBatch(files: LocalFile[], kept: LocalFile[] = []) {
    const limits = { maxTotalBytes: 40 * MB };
    const added: LocalFile[] = [];
    const skipped: { name: string; limit: string }[] = [];
    const issues: string[] = [];
    for (const file of files) {
      const check = checkNewFile("Reference images", limits, [...kept, ...added], file);
      if (check.ok) added.push(file);
      else if (check.kind === "total") skipped.push({ name: file.name, limit: check.limit });
      else issues.push(check.message);
    }
    issues.push(skippedNote("references", added.length, files.length, skipped));
    return { added, issues: issues.filter(Boolean) };
  }

  it("keeps the files that fit and says one thing, naming the skipped ones", () => {
    const batch = Array.from({ length: 14 }, (_, index) => ({ name: `IMG_${index + 1}.jpg`, size: 5 * MB }));
    const { added, issues } = addBatch(batch);
    expect(added.map((file) => file.name)).toEqual(batch.slice(0, 8).map((file) => file.name));
    expect(issues).toEqual(["Added 8 of 14. IMG_9.jpg and 5 more would take your references past 40 MB."]);
  });

  it("keeps new valid files even when an earlier reference is under the pixel floor", () => {
    const oldTiny: LocalFile = { name: "old.png", size: MB, width: 50, height: 50 };
    const limits = { minWidth: 300, minHeight: 300 };
    expect(
      checkNewFile("Reference images", limits, [oldTiny], { name: "new.png", size: MB, width: 900, height: 900 }),
    ).toEqual({ ok: true });
  });
});

describe("skippedNote", () => {
  it("says nothing when nothing was skipped", () => {
    expect(skippedNote("references", 3, 3, [])).toBe("");
  });

  it("names one or two files, and counts the rest", () => {
    const skip = (...names: string[]) => names.map((name) => ({ name, limit: "40 MB" }));
    expect(skippedNote("references", 0, 1, skip("a.jpg"))).toBe("a.jpg would take your references past 40 MB.");
    expect(skippedNote("references", 1, 3, skip("a.jpg", "b.jpg"))).toBe(
      "Added 1 of 3. a.jpg and b.jpg would take your references past 40 MB.",
    );
    expect(skippedNote("references", 1, 4, skip("a.jpg", "b.jpg", "c.jpg"))).toBe(
      "Added 1 of 4. a.jpg and 2 more would take your references past 40 MB.",
    );
  });
});
