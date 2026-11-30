import type { ImageHandoff } from "@/lib/handoff/image";
import type { AdAvatar } from "@/types/marketing";

/** The avatar for an image sent from the influencer studio, once it is uploaded as the user's own file. */
export function handoffAvatar(handoff: Pick<ImageHandoff, "url" | "name">, uploadId: string): AdAvatar {
  return { url: handoff.url, name: handoff.name, uploadId, source: "influencer" };
}
