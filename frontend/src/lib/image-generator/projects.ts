import type { ApiClient } from "@/lib/api/client";
import type { ProjectList, ProjectView } from "@/lib/api/types";
import type { ImageOptionValue } from "@/types/image-generator";

/** Projects of this type are image ideas. */
export const IMAGE_PROJECT_TYPE = "image";
const TITLE_LENGTH = 80;

/**
 * What an image project saves (the backend's `image` project type): the prompt,
 * the model and the options it was made with. Every generation is a job in the
 * project, so the studio lists its own work and never another studio's.
 */
export type ImageProjectData = {
  prompt: string;
  model: string;
  /** The model's own option values, as they were sent: each image model names its own. */
  options: Record<string, unknown>;
  /** The image the idea was made from; the backend returns it signed as the project's `upload`. */
  imageUploadId?: string;
  /** Its other images, so the idea can be made again without uploading them. */
  referenceUploadIds?: string[];
};

/** The most extra images an idea keeps, matching what the backend's project type takes. */
const MAX_REFERENCES = 10;

/** A short name for the project, from its prompt: what the history shows. */
export function imageProjectTitle(prompt: string): string {
  const text = prompt.trim().replace(/\s+/g, " ");
  if (!text) return "Image";
  return text.length > TITLE_LENGTH ? `${text.slice(0, TITLE_LENGTH - 1).trimEnd()}…` : text;
}

/** What a project saves: the prompt and model, the options sent with them, and the images used. */
export function imageProjectData(p: {
  model: string;
  prompt: string;
  options: Record<string, ImageOptionValue>;
  uploadIds?: readonly (string | undefined)[];
}): ImageProjectData {
  const uploads = (p.uploadIds ?? []).filter((id): id is string => typeof id === "string");
  const [imageUploadId, ...rest] = uploads;
  const references = rest.slice(0, MAX_REFERENCES);
  return {
    prompt: p.prompt.trim(),
    model: p.model,
    options: { ...p.options },
    ...(imageUploadId ? { imageUploadId } : {}),
    ...(references.length ? { referenceUploadIds: references } : {}),
  };
}

export function createImageProject(api: ApiClient, data: ImageProjectData): Promise<ProjectView> {
  return api.post<ProjectView>("/v1/projects", {
    type: IMAGE_PROJECT_TYPE,
    title: imageProjectTitle(data.prompt),
    data,
  });
}

export function updateImageProject(api: ApiClient, id: string, data: ImageProjectData): Promise<ProjectView> {
  return api.patch<ProjectView>(`/v1/projects/${encodeURIComponent(id)}`, {
    title: imageProjectTitle(data.prompt),
    data,
  });
}

export function listImageProjects(api: ApiClient, limit: number): Promise<ProjectList> {
  return api.get<ProjectList>(`/v1/projects?type=${IMAGE_PROJECT_TYPE}&limit=${limit}`);
}
