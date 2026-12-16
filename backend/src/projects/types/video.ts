import { z } from "zod";
import type { ProjectTypeDefinition } from "../registry.js";

/**
 * One video idea in the video studio: the direction (prompt, start image)
 * and the settings it was last rendered with. Every render of it is a job in
 * the project, so reopening it shows all its takes. Mirrors the frontend's
 * `VideoProjectData`; values are not checked against a model's options (the
 * job is, when it is created).
 */
export const video: ProjectTypeDefinition = {
  type: "video",
  data: z.strictObject({
    // The longest prompt any video model takes (Hailuo 3: 7000); a model's own limit is checked when the job is created.
    prompt: z.string().max(7000).default(""),
    mode: z.enum(["text", "image", "reference", "motion"]).default("text"),
    model: z.string().max(80),
    duration: z.number().int().min(1).max(120).optional(),
    aspectRatio: z.string().max(10).optional(),
    resolution: z.string().max(10).optional(),
    audio: z.boolean().optional(),
    count: z.number().int().min(1).max(4).optional(),
    // The start image (the user's own upload): returned signed as the project's `upload`,
    // and reused by every render, so it is uploaded once.
    startImageUploadId: z.string().uuid().optional(),
    // The idea's other files (end frame, references, motion clip): kept so it can be rendered again.
    // Not checked here: a job checks every upload is the user's own when it is created.
    endImageUploadId: z.string().uuid().optional(),
    referenceUploadIds: z.array(z.string().uuid()).max(10).optional(),
    clipUploadId: z.string().uuid().optional(),
    // Reference videos and reference audio (Seedance 2.5 takes up to 10 of each).
    referenceVideoUploadIds: z.array(z.string().uuid()).max(10).optional(),
    referenceAudioUploadIds: z.array(z.string().uuid()).max(10).optional(),
  }),
  modelKinds: ["video"],
  uploadField: "startImageUploadId",
};
