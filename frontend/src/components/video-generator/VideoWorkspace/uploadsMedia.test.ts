import { describe, expect, it } from "vitest";
import { seedanceAV } from "@/lib/video-generator/testModels";
import type { AudioClip, MotionClip, VideoInputs } from "@/types/video-generator";
import { inputsKey, markUploaded, uploadsKey } from "./uploads";

const video: MotionClip = {
  id: "v1",
  url: "blob:v1",
  name: "v1.mp4",
  mimeType: "video/mp4",
  size: 1,
  duration: 5,
  width: 1,
  height: 1,
};
const audio: AudioClip = { id: "a1", url: "blob:a1", name: "a1.mp3", mimeType: "audio/mpeg", size: 1, duration: 5 };
const inputs: VideoInputs = {
  start: null,
  end: null,
  references: [],
  clip: null,
  referenceVideos: [video],
  referenceAudio: [audio],
};

describe("reference videos and audio in a render", () => {
  it("keeps the new lists when upload ids are noted, so the next take reuses them", () => {
    const marked = markUploaded(inputs, { v1: "up-v", a1: "up-a" });
    expect(marked.referenceVideos[0].uploadId).toBe("up-v");
    expect(marked.referenceAudio[0].uploadId).toBe("up-a");
    expect(markUploaded(inputs, {})).toBe(inputs);
  });

  it("keys a render the same way before and after the files are uploaded", () => {
    const before = inputsKey(seedanceAV, "reference", inputs);
    expect(before).toBe(uploadsKey({ reference_videos: [{ key: "v1" }], reference_audio: [{ key: "a1" }] }));
    const marked = markUploaded(inputs, { v1: "up-v", a1: "up-a" });
    expect(inputsKey(seedanceAV, "reference", marked)).toBe(
      uploadsKey({
        reference_videos: [{ key: "v1", uploadId: "up-v" }],
        reference_audio: [{ key: "a1", uploadId: "up-a" }],
      }),
    );
  });
});
