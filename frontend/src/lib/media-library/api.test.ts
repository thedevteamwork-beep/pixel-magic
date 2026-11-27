import { describe, expect, it, vi } from "vitest";
import type { ApiClient } from "@/lib/api/client";
import type { JobView } from "@/lib/api/types";
import { itemsFromJobs, listGenerationItems, listUploadItems, pickItem, sinceFor, type LibraryItem } from "./api";

function job(p: Partial<JobView> & { jobId: string }): JobView {
  return {
    projectId: null,
    status: "completed",
    model: "m",
    input: {},
    creditCost: 1,
    createdAt: "2026-11-20T00:00:00.000Z",
    completedAt: "2026-11-20T00:01:00.000Z",
    outputs: [],
    ...p,
  };
}

const image = (index: number) => ({ index, mimeType: "image/png", url: `https://storage.test/${index}.png` });

describe("itemsFromJobs", () => {
  it("skips jobs that are not completed", () => {
    const items = itemsFromJobs([job({ jobId: "a", status: "submitted", outputs: [image(0)] })], "generation");
    expect(items).toEqual([]);
  });

  it("skips video outputs and outputs without a link", () => {
    const outputs = [
      { index: 0, mimeType: "video/mp4", url: "https://storage.test/v.mp4" },
      image(1),
      { index: 2, mimeType: "image/png" },
    ];
    expect(itemsFromJobs([job({ jobId: "a", outputs })], "generation").map((i) => i.key)).toEqual(["a:1"]);
  });

  it("makes one item per output, in order", () => {
    const items = itemsFromJobs(
      [job({ jobId: "a", outputs: [image(0), image(1)] }), job({ jobId: "b", outputs: [image(0)] })],
      "generation",
    );
    expect(items.map((i) => i.key)).toEqual(["a:0", "a:1", "b:0"]);
    expect(items[1]).toMatchObject({
      url: "https://storage.test/1.png",
      mimeType: "image/png",
      source: "generation",
      createdAt: "2026-11-20T00:00:00.000Z",
      output: { jobId: "a", index: 1 },
    });
  });

  it("names items after their project, else Generated image", () => {
    const names = new Map([["p1", "Maya"]]);
    const items = itemsFromJobs(
      [
        job({ jobId: "a", projectId: "p1", outputs: [image(0)] }),
        job({ jobId: "b", projectId: "p2", outputs: [image(0)] }),
      ],
      "influencer",
      names,
    );
    expect(items.map((i) => i.name)).toEqual(["Maya", "Generated image"]);
  });
});

describe("sinceFor", () => {
  const now = new Date("2026-11-27T00:00:00Z");
  it("is 30 days back for recent", () => expect(sinceFor("recent", now)).toBe("2026-10-28T00:00:00.000Z"));
  it("is undefined for all", () => expect(sinceFor("all", now)).toBeUndefined());
});

describe("pickItem", () => {
  const base = {
    name: "Maya",
    mimeType: "image/png",
    createdAt: "2026-11-20T00:00:00.000Z",
    url: "https://storage.test/a.png",
  };

  it("uploads an output and returns the new id", async () => {
    const upload = vi.fn().mockResolvedValue("u-new");
    const item: LibraryItem = { ...base, key: "a:0", source: "influencer", output: { jobId: "a", index: 0 } };
    const picked = await pickItem(item, upload);
    expect(upload).toHaveBeenCalledWith("https://storage.test/a.png", "Maya");
    expect(picked).toEqual({
      uploadId: "u-new",
      url: base.url,
      mimeType: "image/png",
      name: "Maya",
      source: "influencer",
    });
  });

  it("returns an upload as it is, without uploading", async () => {
    const upload = vi.fn();
    const item: LibraryItem = { ...base, key: "upload:u1", source: "upload", uploadId: "u1" };
    const picked = await pickItem(item, upload);
    expect(upload).not.toHaveBeenCalled();
    expect(picked.uploadId).toBe("u1");
  });
});

describe("listing", () => {
  function client(response: unknown) {
    const get = vi.fn().mockResolvedValue(response);
    return { api: { get } as unknown as ApiClient, get };
  }

  it("lists uploads with the query", async () => {
    const { api, get } = client({
      items: [
        {
          uploadId: "u1",
          mimeType: "image/png",
          url: "https://storage.test/u1",
          expiresAt: "x",
          createdAt: "2026-11-20T00:00:00.000Z",
        },
      ],
      nextCursor: "c2",
    });
    const page = await listUploadItems(api, { range: "all", order: "asc", cursor: "c1" });
    expect(get).toHaveBeenCalledWith("/v1/uploads?limit=24&order=asc&cursor=c1");
    expect(page.nextCursor).toBe("c2");
    expect(page.items[0]).toMatchObject({ key: "upload:u1", uploadId: "u1", source: "upload" });
  });

  it("lists generated images, scoped to influencer projects when asked", async () => {
    const { api, get } = client({ jobs: [job({ jobId: "a", outputs: [image(0)] })], nextCursor: null });
    const page = await listGenerationItems(api, { range: "all", order: "desc" }, { projectType: "ai-influencer" });
    expect(get).toHaveBeenCalledWith("/v1/jobs?kind=image&limit=24&order=desc&projectType=ai-influencer");
    expect(page.items[0].source).toBe("influencer");
  });
});
