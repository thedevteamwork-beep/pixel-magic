import type { UploadLimits } from "@/lib/api/types";

export type { UploadLimits };

/** What the browser knows about one chosen file. Missing fields were not measured. */
export type LocalFile = { name: string; size: number; width?: number; height?: number; seconds?: number };

const BYTES_PER_MB = 1024 * 1024;

// Totals round up and limits round down, so a message never says "20 MB. Keep them under 20 MB".
const megabytesUp = (bytes: number) => Math.ceil(bytes / BYTES_PER_MB);
const megabytesDown = (bytes: number) => Math.floor(bytes / BYTES_PER_MB);

/**
 * The same messages the API would give, decided before anything is uploaded.
 * One message per offending file, naming it, plus one for a combined breach.
 * `label` is the plural field name, e.g. "Reference images".
 */
export function limitIssues(label: string, limits: UploadLimits | undefined, files: LocalFile[]): string[] {
  if (!limits || files.length === 0) return [];
  const issues: string[] = [];

  for (const file of files) {
    if (file.width !== undefined && file.height !== undefined) {
      const size = `${file.width}x${file.height}`;
      const { minWidth, minHeight, maxWidth, maxHeight } = limits;
      if ((minWidth !== undefined && file.width < minWidth) || (minHeight !== undefined && file.height < minHeight)) {
        issues.push(`${file.name} must be at least ${minWidth ?? 1}x${minHeight ?? 1} pixels. It is ${size}.`);
        continue;
      }
      if ((maxWidth !== undefined && file.width > maxWidth) || (maxHeight !== undefined && file.height > maxHeight)) {
        issues.push(`${file.name} must be at most ${maxWidth ?? "any"}x${maxHeight ?? "any"} pixels. It is ${size}.`);
        continue;
      }
    }
    if (limits.maxSeconds !== undefined && file.seconds !== undefined && file.seconds > limits.maxSeconds) {
      issues.push(
        `${file.name} must be ${limits.maxSeconds} seconds or shorter. It is ${Math.ceil(file.seconds)} seconds.`,
      );
    }
  }

  if (limits.maxTotalBytes !== undefined) {
    const total = files.reduce((sum, file) => sum + file.size, 0);
    if (total > limits.maxTotalBytes) {
      issues.push(
        `${label} come to ${megabytesUp(total)} MB. Keep them under ${megabytesDown(limits.maxTotalBytes)} MB in total.`,
      );
    }
  }

  if (limits.maxTotalSeconds !== undefined) {
    const measured = files.filter((file) => file.seconds !== undefined);
    const total = measured.reduce((sum, file) => sum + (file.seconds ?? 0), 0);
    if (measured.length > 0 && total > limits.maxTotalSeconds) {
      issues.push(
        `${label} come to ${Math.ceil(total)} seconds. Keep them under ${limits.maxTotalSeconds} seconds in total.`,
      );
    }
  }

  return issues;
}
