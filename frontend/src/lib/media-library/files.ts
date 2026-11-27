import { uploadImage } from "@/lib/ai-influencer/upload";

/** Downloads an image in the browser as a file, ready to upload as the user's own. */
export async function fileFromUrl(url: string, name: string, signal?: AbortSignal): Promise<File> {
  const response = await fetch(url, { signal });
  if (!response.ok) throw new Error(`Image unavailable (${response.status})`);
  const blob = await response.blob();
  return new File([blob], name, { type: blob.type || "image/jpeg" });
}

/** Copies an image (a generated one or a portrait) into the user's uploads and returns the upload id. */
export async function uploadFromUrl(url: string, name: string, signal?: AbortSignal): Promise<string> {
  return uploadImage(await fileFromUrl(url, name, signal));
}
