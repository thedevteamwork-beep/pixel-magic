import { randomUUID } from "node:crypto";
import { describe, expect, it } from "vitest";
import { video } from "../../src/projects/types/video.js";

const base = { model: "seedance2_generate" };

describe("video project data", () => {
  it("keeps reference videos and reference audio", () => {
    const data = {
      ...base,
      referenceVideoUploadIds: [randomUUID(), randomUUID()],
      referenceAudioUploadIds: [randomUUID()],
    };
    expect(video.data.parse(data)).toMatchObject(data);
  });

  it("takes up to 10 reference videos and 10 reference audio files", () => {
    const ids = (n: number) => Array.from({ length: n }, () => randomUUID());
    expect(() =>
      video.data.parse({
        ...base,
        referenceVideoUploadIds: ids(10),
        referenceAudioUploadIds: ids(10),
      }),
    ).not.toThrow();
    expect(() =>
      video.data.parse({ ...base, referenceVideoUploadIds: ids(11) }),
    ).toThrow();
    expect(() =>
      video.data.parse({ ...base, referenceAudioUploadIds: ids(11) }),
    ).toThrow();
  });

  it("rejects an id that is not a uuid", () => {
    expect(() =>
      video.data.parse({ ...base, referenceVideoUploadIds: ["nope"] }),
    ).toThrow();
  });

  it("takes the longest prompt any video model takes (7000), not more", () => {
    expect(() =>
      video.data.parse({ ...base, prompt: "a".repeat(7000) }),
    ).not.toThrow();
    expect(() =>
      video.data.parse({ ...base, prompt: "a".repeat(7001) }),
    ).toThrow();
  });
});
