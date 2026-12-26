import { describe, expect, it, vi } from "vitest";
import type { ApiClient } from "@/lib/api/client";
import {
  createImageProject,
  imageProjectData,
  imageProjectTitle,
  listImageProjects,
  updateImageProject,
} from "./projects";

const options = { image_size: "square_hd", num_images: 2 };

describe("image projects", () => {
  it("saves the prompt, the model and the options as they were sent", () => {
    expect(imageProjectData({ model: "seedream5_generate", prompt: "  a red bicycle  ", options })).toEqual({
      prompt: "a red bicycle",
      model: "seedream5_generate",
      options,
    });
  });

  it("keeps the first upload as the idea's image and the rest as references", () => {
    expect(
      imageProjectData({ model: "m", prompt: "x", options: {}, uploadIds: ["up-1", "up-2", "up-3"] }),
    ).toMatchObject({ imageUploadId: "up-1", referenceUploadIds: ["up-2", "up-3"] });
  });

  it("skips uploads that have not finished, and saves no images when there are none", () => {
    const data = imageProjectData({ model: "m", prompt: "x", options: {}, uploadIds: [undefined, "up-2"] });
    expect(data.imageUploadId).toBe("up-2");
    expect(data).not.toHaveProperty("referenceUploadIds");
    expect(imageProjectData({ model: "m", prompt: "x", options: {} })).not.toHaveProperty("imageUploadId");
  });

  it("keeps at most the ten extra images the backend takes", () => {
    const uploadIds = Array.from({ length: 15 }, (_, i) => `up-${i}`);
    expect(imageProjectData({ model: "m", prompt: "x", options: {}, uploadIds }).referenceUploadIds).toHaveLength(10);
  });

  it("does not share the options object with the request", () => {
    const sent = { image_size: "square" };
    const data = imageProjectData({ model: "m", prompt: "x", options: sent });
    sent.image_size = "portrait";
    expect(data.options).toEqual({ image_size: "square" });
  });

  it("titles an idea from its prompt, shortened, or Image when there is none", () => {
    expect(imageProjectTitle("  a   red\nbicycle ")).toBe("a red bicycle");
    expect(imageProjectTitle("   ")).toBe("Image");
    const long = imageProjectTitle("word ".repeat(40));
    expect(long).toHaveLength(80);
    expect(long.endsWith("…")).toBe(true);
  });

  it("creates, updates and lists ideas of type image", async () => {
    const api = { get: vi.fn(), post: vi.fn(), patch: vi.fn(), delete: vi.fn() } as unknown as ApiClient;
    const data = imageProjectData({ model: "m", prompt: "a red bicycle", options: {} });

    await createImageProject(api, data);
    expect(api.post).toHaveBeenCalledWith("/v1/projects", { type: "image", title: "a red bicycle", data });

    await updateImageProject(api, "p/1", data);
    expect(api.patch).toHaveBeenCalledWith("/v1/projects/p%2F1", { title: "a red bicycle", data });

    await listImageProjects(api, 24);
    expect(api.get).toHaveBeenCalledWith("/v1/projects?type=image&limit=24");
  });
});
