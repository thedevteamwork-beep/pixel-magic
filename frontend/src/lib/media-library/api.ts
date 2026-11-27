import type { ApiClient } from "@/lib/api/client";
import type { JobList, JobView } from "@/lib/api/types";
import { uploadFromUrl } from "./files";

export type MediaSource = "upload" | "influencer" | "generation" | "preset" | "avatar";

export type LibraryItem = {
  key: string;
  url: string;
  mimeType: string;
  name: string;
  createdAt: string;
  source: MediaSource;
  /** Set for the user's own uploads. */
  uploadId?: string;
  /** Set for a generated image, which is copied into the user's uploads when picked. */
  output?: { jobId: string; index: number };
};

/** `uploadId` is missing only for preset items, which the caller uploads. */
export type PickedMedia = { uploadId?: string; url: string; mimeType: string; name: string; source: MediaSource };

export type LibraryQuery = { range: "recent" | "all"; order: "desc" | "asc"; cursor?: string };
export type LibraryPage = { items: LibraryItem[]; nextCursor: string | null };

export const PAGE_SIZE = 24;
export const RECENT_DAYS = 30;
const DAY_MS = 24 * 60 * 60 * 1000;

/** The `since` filter for a range: 30 days back for "recent", none for "all". */
export function sinceFor(range: LibraryQuery["range"], now: Date): string | undefined {
  return range === "recent" ? new Date(now.getTime() - RECENT_DAYS * DAY_MS).toISOString() : undefined;
}

type UploadList = {
  items: { uploadId: string; mimeType: string; url: string; expiresAt: string; createdAt: string }[];
  nextCursor: string | null;
};

function queryString(q: LibraryQuery, extra: Record<string, string | undefined> = {}): string {
  const params = new URLSearchParams({ limit: String(PAGE_SIZE), order: q.order });
  const since = sinceFor(q.range, new Date());
  if (since) params.set("since", since);
  if (q.cursor) params.set("cursor", q.cursor);
  for (const [key, value] of Object.entries(extra)) if (value) params.set(key, value);
  return params.toString();
}

/** The user's own image uploads. */
export async function listUploadItems(api: ApiClient, q: LibraryQuery): Promise<LibraryPage> {
  const page = await api.get<UploadList>(`/v1/uploads?${queryString(q)}`);
  const items = page.items.map((upload): LibraryItem => ({
    key: `upload:${upload.uploadId}`,
    url: upload.url,
    mimeType: upload.mimeType,
    name: "Uploaded photo",
    createdAt: upload.createdAt,
    source: "upload",
    uploadId: upload.uploadId,
  }));
  return { items, nextCursor: page.nextCursor };
}

/** One item per image output of the completed jobs. Videos and unfinished jobs are skipped. */
export function itemsFromJobs(
  jobs: JobView[],
  source: MediaSource,
  names?: ReadonlyMap<string, string>,
): LibraryItem[] {
  const items: LibraryItem[] = [];
  for (const job of jobs) {
    if (job.status !== "completed") continue;
    const name = (job.projectId && names?.get(job.projectId)) || "Generated image";
    for (const output of job.outputs) {
      if (!output.url || !output.mimeType.startsWith("image/")) continue;
      items.push({
        key: `${job.jobId}:${output.index}`,
        url: output.url,
        mimeType: output.mimeType,
        name,
        createdAt: job.createdAt,
        source,
        output: { jobId: job.jobId, index: output.index },
      });
    }
  }
  return items;
}

/** The user's generated images; with `projectType`, only those made in projects of that type (their portraits). */
export async function listGenerationItems(
  api: ApiClient,
  q: LibraryQuery,
  p: { projectType?: "ai-influencer"; names?: ReadonlyMap<string, string> } = {},
): Promise<LibraryPage> {
  const page = await api.get<JobList>(`/v1/jobs?kind=image&${queryString(q, { projectType: p.projectType })}`);
  const source = p.projectType ? "influencer" : "generation";
  return { items: itemsFromJobs(page.jobs, source, p.names), nextCursor: page.nextCursor };
}

/** What the caller gets for an item. A generated image is first copied into the user's uploads. */
export async function pickItem(item: LibraryItem, upload: typeof uploadFromUrl = uploadFromUrl): Promise<PickedMedia> {
  const { url, mimeType, name, source } = item;
  const uploadId = item.output ? await upload(url, name) : item.uploadId;
  return { uploadId, url, mimeType, name, source };
}
