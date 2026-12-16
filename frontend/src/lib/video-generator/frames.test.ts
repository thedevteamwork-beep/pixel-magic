import { describe, expect, it } from "vitest";
import { FrameError, loadAudioFile, loadReferenceClip } from "./frames";

// Reading a length needs a browser <video> or <audio> element, which these tests do not have.
// They cover what is decided before the element is used: the type and an empty file.

describe("loading reference files", () => {
  it("rejects a sound that is not MP3 or WAV, naming the fix", async () => {
    const file = new File(["x"], "song.ogg", { type: "audio/ogg" });
    await expect(loadAudioFile(file, ["audio/mpeg", "audio/wav"])).rejects.toThrow(
      "song.ogg is not a supported type. Choose MP3 or WAV.",
    );
    await expect(loadAudioFile(file)).rejects.toBeInstanceOf(FrameError);
  });

  it("rejects a clip that is not MP4 or MOV", async () => {
    const file = new File(["x"], "clip.webm", { type: "video/webm" });
    await expect(loadReferenceClip(file, ["video/mp4", "video/quicktime"])).rejects.toThrow(
      "clip.webm is not a supported type. Choose MP4 or MOV.",
    );
  });

  it("rejects an empty file", async () => {
    await expect(loadAudioFile(new File([], "a.mp3", { type: "audio/mpeg" }))).rejects.toThrow(
      "a.mp3 is empty. Choose another audio file.",
    );
    await expect(loadReferenceClip(new File([], "a.mp4", { type: "video/mp4" }))).rejects.toThrow(
      "a.mp4 is empty. Choose another clip.",
    );
  });
});
