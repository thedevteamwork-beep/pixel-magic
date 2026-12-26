import { z } from "zod";
import type { ProjectTypeDefinition } from "../registry.js";

/**
 * One image idea in the image studio: the prompt, the model and the options it
 * was last made with. Every generation of it is a job in the project, so the
 * studio lists its own work and never another studio's. Mirrors the frontend's
 * `ImageProjectData`; option values are not checked against a model's options
 * (the job is, when it is created).
 */
export const image: ProjectTypeDefinition = {
  type: "image",
  data: z.strictObject({
    // The longest prompt any image model takes; a model's own limit is checked when the job is created.
    prompt: z.string().max(5000).default(""),
    model: z.string().max(80),
    // The model's own option values (image_size or aspect_ratio, num_images, style…), as they were sent.
    // Kept whole, because each image model names and takes its own: making the idea again sends them back.
    options: z.record(z.string(), z.unknown()).default({}),
    // The image the idea was made from (the user's own upload): returned signed as the project's `upload`,
    // and reused by every generation, so it is uploaded once.
    imageUploadId: z.string().uuid().optional(),
    // The idea's other images (an edit's extra inputs, references): kept so it can be made again.
    // Not checked here: a job checks every upload is the user's own when it is created.
    referenceUploadIds: z.array(z.string().uuid()).max(10).optional(),
  }),
  modelKinds: ["image"],
  uploadField: "imageUploadId",
};
