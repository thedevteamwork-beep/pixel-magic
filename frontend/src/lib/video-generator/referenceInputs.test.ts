import { describe, expect, it } from "vitest";
import { defaultVideoSettings } from "@/components/video-generator/constants";
import type { ProjectView } from "@/lib/api/types";
import type { AudioClip, MotionClip, VideoInputs } from "@/types/video-generator";
import { estimateBody, hasStandaloneAudio, modeOfJob, uploadFieldsFor } from "./models";
import { uploadFieldsFromProject, videoProjectData } from "./projects";
import { sendMode, unusedInputs } from "./settings";
import { kling3MC, kling4, seedanceAV, wanAudio, wanVideos } from "./testModels";
import { missingUpload, promptIssue, promptLimit, uploadIssues } from "./validate";

const MB = 1024 * 1024;
const clip = (id: string, duration: number, size = MB): MotionClip => ({
  id,
  url: `blob:${id}`,
  name: `${id}.mp4`,
  mimeType: "video/mp4",
  size,
  duration,
  width: 1280,
  height: 720,
});
const sound = (id: string, duration: number, mimeType = "audio/mpeg"): AudioClip => ({
  id,
  url: `blob:${id}`,
  name: `${id}.mp3`,
  mimeType,
  size: MB,
  duration,
});
const picture = (id: string, width = 1000, height = 1000) => ({
  id,
  url: `blob:${id}`,
  name: `${id}.png`,
  mimeType: "image/png",
  size: MB,
  source: "upload" as const,
  width,
  height,
});
const empty: VideoInputs = {
  start: null,
  end: null,
  references: [],
  clip: null,
  referenceVideos: [],
  referenceAudio: [],
};

describe("modes from the new fields", () => {
  it("gives a model with reference videos Reference mode, and keeps `video` for Motion Control", () => {
    expect(seedanceAV.modes).toEqual(["text", "image", "reference"]);
    // No reference images at all: videos alone are enough for Reference mode.
    expect(wanVideos.modes).toEqual(["text", "image", "reference"]);
    expect(kling4.modes).toEqual(["text", "image", "reference"]);
    expect(kling3MC.modes).toEqual(["motion"]);
    // Audio alone adds no mode.
    expect(wanAudio.modes).toEqual(["text", "image"]);
  });

  it("reads each field's maximum and types from the schema", () => {
    expect(seedanceAV.maxReferences).toBe(9);
    expect(seedanceAV.referenceVideos).toEqual({ max: 3, types: ["video/mp4", "video/quicktime"] });
    expect(seedanceAV.referenceAudio?.max).toBe(3);
    expect(kling4.referenceVideos?.max).toBe(5);
    expect(wanVideos.maxReferences).toBe(0);
    expect(kling3MC.referenceVideos).toBeNull();
    expect(kling3MC.referenceAudio).toBeNull();
  });

  it("knows which models keep their sound beside the text and frame inputs", () => {
    expect(hasStandaloneAudio(wanAudio)).toBe(true);
    expect(hasStandaloneAudio(wanVideos)).toBe(true);
    expect(hasStandaloneAudio(seedanceAV)).toBe(false);
  });

  it("reads a job with reference videos back as Reference to Video", () => {
    expect(modeOfJob({ reference_videos: ["u"] })).toBe("reference");
    expect(modeOfJob({ reference_audio: ["u"] })).toBe("text");
  });
});

describe("what a job sends", () => {
  const inputs = {
    start: "s",
    end: null,
    references: ["a"],
    clip: null,
    referenceVideos: ["v1", "v2", "v3", "v4"],
    referenceAudio: ["x1"],
  };

  it("sends reference videos (up to the maximum) and audio in Reference mode", () => {
    expect(uploadFieldsFor(seedanceAV, "reference", inputs)).toEqual({
      reference_images: ["a"],
      reference_videos: ["v1", "v2", "v3"],
      reference_audio: ["x1"],
    });
  });

  it("sends nothing the model does not declare", () => {
    expect(uploadFieldsFor(kling4, "reference", inputs)).toEqual({
      reference_images: ["a"],
      reference_videos: ["v1", "v2", "v3", "v4"],
    });
    expect(uploadFieldsFor(kling3MC, "reference", inputs)).toEqual({});
  });

  it("sends a Wan model's own sound with text and frames, and not a Seedance one", () => {
    expect(uploadFieldsFor(wanAudio, "image", inputs)).toEqual({ image: ["s"], reference_audio: ["x1"] });
    expect(uploadFieldsFor(wanAudio, "text", inputs)).toEqual({ reference_audio: ["x1"] });
    expect(uploadFieldsFor(seedanceAV, "image", inputs)).toEqual({ image: ["s"] });
  });

  it("does not downgrade video-only or audio-with-image references to text", () => {
    const videosOnly = { ...empty, referenceVideos: [clip("v", 5)] };
    expect(sendMode(seedanceAV, "reference", videosOnly)).toBe("reference");
    expect(sendMode(wanVideos, "reference", videosOnly)).toBe("reference");
    const audioWithImage = { ...empty, references: [picture("a")], referenceAudio: [sound("x", 5)] };
    expect(sendMode(seedanceAV, "reference", audioWithImage)).toBe("reference");
    expect(sendMode(seedanceAV, "reference", { ...empty, referenceAudio: [sound("x", 5)] })).toBe("reference");
    expect(sendMode(seedanceAV, "reference", empty)).toBe("text");
    // A model with its own optional sound sends it with text.
    expect(sendMode(wanVideos, "reference", { ...empty, referenceAudio: [sound("x", 5)] })).toBe("text");
  });

  it("names the videos and audio a model can't use", () => {
    const attached = { ...empty, referenceVideos: [clip("v", 5)], referenceAudio: [sound("x", 5)] };
    expect(unusedInputs("reference", seedanceAV, attached)).toEqual([]);
    expect(unusedInputs("reference", wanAudio, attached)).toEqual(["reference videos"]);
  });
});

describe("credit estimate", () => {
  const settings = { ...defaultVideoSettings, mode: "reference" as const, duration: 5, resolution: "720p" };

  it("sends the reference video seconds and stand-in upload ids", () => {
    const body = estimateBody(seedanceAV, settings, {
      ...empty,
      references: [picture("a", 1000, 2000)],
      referenceVideos: [clip("v1", 4.04), clip("v2", 6)],
    });
    expect(body.referenceVideoSeconds).toBe(10);
    expect(body.input.reference_videos).toHaveLength(2);
    expect(body.inputImages).toBe(1);
    // Seedance is not priced by megapixels, so its schema does not ask for them.
    expect(body).not.toHaveProperty("inputMegapixels");
  });

  it("sends only the measures the model's schema asks for (billing.estimate)", () => {
    const inputs = {
      ...empty,
      references: [picture("a", 1000, 2000)],
      referenceVideos: [clip("v1", 5)],
    };
    const asksMegapixels = {
      ...seedanceAV,
      source: { ...seedanceAV.source, billingEstimate: ["inputMegapixels" as const] },
    };
    const body = estimateBody(asksMegapixels, settings, inputs);
    expect(body.inputMegapixels).toBe(2);
    expect(body).not.toHaveProperty("referenceVideoSeconds");
    const asksNothing = { ...seedanceAV, source: { ...seedanceAV.source, billingEstimate: [] } };
    const none = estimateBody(asksNothing, settings, inputs);
    expect(none).not.toHaveProperty("referenceVideoSeconds");
    expect(none).not.toHaveProperty("inputMegapixels");
  });

  it("sends nothing about videos when there are none, or the mode does not send them", () => {
    expect(
      estimateBody(seedanceAV, settings, { ...empty, references: [picture("a")] }).referenceVideoSeconds,
    ).toBeUndefined();
    const text = { ...settings, mode: "text" as const };
    expect(estimateBody(seedanceAV, text, { ...empty, referenceVideos: [clip("v", 5)] })).not.toHaveProperty(
      "referenceVideoSeconds",
    );
  });

  it("counts the images a mode sends, and leaves megapixels out for stand-ins", () => {
    const asksMegapixels = {
      ...seedanceAV,
      source: { ...seedanceAV.source, billingEstimate: ["inputMegapixels" as const] },
    };
    const body = estimateBody(asksMegapixels, { ...settings, mode: "image" }, { ...empty, start: picture("s") });
    expect(body.inputImages).toBe(1);
    expect(body.inputMegapixels).toBe(1);
    const noFiles = estimateBody(asksMegapixels, { ...settings, mode: "image" }, empty);
    expect(noFiles).not.toHaveProperty("inputMegapixels");
  });
});

describe("schema-driven validation", () => {
  it("passes files inside every limit", () => {
    const inputs = {
      ...empty,
      references: [picture("a")],
      referenceVideos: [clip("v1", 5), clip("v2", 8)],
      referenceAudio: [sound("x", 10)],
    };
    expect(uploadIssues(seedanceAV, "reference", inputs)).toEqual([]);
  });

  it("names a clip that is too short or too long, and a set that is too long in total", () => {
    const issues = uploadIssues(seedanceAV, "reference", {
      ...empty,
      referenceVideos: [clip("short", 1), clip("long", 20), clip("ok", 12)],
    });
    expect(issues).toEqual([
      "short.mp4 must be at least 2 seconds. It is 1 second. Choose a longer clip.",
      "long.mp4 must be 15 seconds or shorter. It is 20 seconds. Choose a shorter clip.",
      "Reference videos come to 33 seconds. Keep them under 15 seconds in total. Remove some or choose shorter clips.",
    ]);
  });

  it("checks audio length, size and type, skipping a length that could not be read", () => {
    const issues = uploadIssues(seedanceAV, "reference", {
      ...empty,
      referenceAudio: [sound("a", 1), { ...sound("b", 0), size: 20 * MB }, sound("c", 5, "audio/ogg")],
    });
    expect(issues).toEqual([
      "c.mp3 is not a supported type. Choose MP3 or WAV.",
      "a.mp3 must be at least 2 seconds. It is 1 second. Choose a longer audio file.",
      "b.mp3 is 20 MB. Each file must be 15 MB or smaller. Choose a smaller file.",
    ]);
  });

  it("judges only the files the mode sends", () => {
    const inputs = { ...empty, referenceVideos: [clip("long", 20)] };
    expect(uploadIssues(seedanceAV, "image", inputs)).toEqual([]);
    // The clip is too long by itself, and over the combined length.
    expect(uploadIssues(seedanceAV, "reference", inputs)).toHaveLength(2);
  });

  it("limits a prompt by the model's own schema, not a fixed number", () => {
    expect(promptLimit(seedanceAV)).toBe(5000);
    expect(promptLimit(kling4)).toBe(2500);
    expect(promptIssue(seedanceAV, "x".repeat(3000))).toBeUndefined();
    expect(promptIssue(kling4, "x".repeat(3000))).toBe(
      "Your prompt is 3000 characters. Kling 4 takes up to 2500. Shorten it to continue.",
    );
  });

  it("asks for a required upload the job would leave out", () => {
    expect(missingUpload(seedanceAV, "reference", empty)).toBeUndefined();
    expect(missingUpload(kling3MC, "motion", empty)).toBe("Add a start image.");
  });
});

describe("saving reference videos and audio in a video idea", () => {
  it("keeps their upload ids and gives them back", () => {
    const data = videoProjectData(
      { ...defaultVideoSettings, prompt: "hi", mode: "reference", model: seedanceAV.id },
      {
        reference_images: ["i1"],
        reference_videos: ["v1", "v2"],
        reference_audio: ["a1"],
      },
    );
    expect(data).toMatchObject({
      referenceUploadIds: ["i1"],
      referenceVideoUploadIds: ["v1", "v2"],
      referenceAudioUploadIds: ["a1"],
    });
    const view = { data } as unknown as ProjectView;
    expect(uploadFieldsFromProject(view)).toEqual({
      reference_images: ["i1"],
      reference_videos: ["v1", "v2"],
      reference_audio: ["a1"],
    });
  });
});
