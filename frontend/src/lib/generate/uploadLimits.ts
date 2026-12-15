import type { UploadLimits } from "@/lib/api/types";

export type { UploadLimits };

/** What the browser knows about one chosen file. Missing fields were not measured. */
export type LocalFile = { name: string; size: number; width?: number; height?: number; seconds?: number };

const BYTES_PER_MB = 1024 * 1024;

// Totals round up and limits round down, so a message never says "20 MB. Keep them under 20 MB".
const megabytesUp = (bytes: number) => Math.ceil(bytes / BYTES_PER_MB);
const megabytesDown = (bytes: number) => Math.floor(bytes / BYTES_PER_MB);

/** What is wrong with one file on its own (size, pixels, then length), naming it. Unmeasured fields are never blocked. */
function fileIssue(limits: UploadLimits, file: LocalFile): string | undefined {
  if (limits.maxFileBytes !== undefined && file.size > limits.maxFileBytes) {
    return `${file.name} is ${megabytesUp(file.size)} MB. Each file must be ${megabytesDown(limits.maxFileBytes)} MB or smaller. Choose a smaller file.`;
  }
  if (file.width !== undefined && file.height !== undefined) {
    const size = `${file.width}x${file.height}`;
    const { minWidth, minHeight, maxWidth, maxHeight } = limits;
    if ((minWidth !== undefined && file.width < minWidth) || (minHeight !== undefined && file.height < minHeight)) {
      return `${file.name} must be at least ${minWidth ?? 1}x${minHeight ?? 1} pixels. It is ${size}. Choose a larger image.`;
    }
    if ((maxWidth !== undefined && file.width > maxWidth) || (maxHeight !== undefined && file.height > maxHeight)) {
      return `${file.name} must be at most ${maxWidth ?? "any"}x${maxHeight ?? "any"} pixels. It is ${size}. Choose a smaller image.`;
    }
  }
  if (limits.maxSeconds !== undefined && file.seconds !== undefined && file.seconds > limits.maxSeconds) {
    return `${file.name} must be ${limits.maxSeconds} seconds or shorter. It is ${Math.ceil(file.seconds)} seconds. Choose a shorter clip.`;
  }
  return undefined;
}

/** Combined-size and combined-length breaches of a set, each with the limit it broke ("40 MB", "15 seconds"). */
function totalIssues(label: string, limits: UploadLimits, files: LocalFile[]): { message: string; limit: string }[] {
  const issues: { message: string; limit: string }[] = [];

  if (limits.maxTotalBytes !== undefined) {
    const total = files.reduce((sum, file) => sum + file.size, 0);
    if (total > limits.maxTotalBytes) {
      const limit = `${megabytesDown(limits.maxTotalBytes)} MB`;
      issues.push({
        message: `${label} come to ${megabytesUp(total)} MB. Keep them under ${limit} in total. Remove some or choose smaller images.`,
        limit,
      });
    }
  }

  if (limits.maxTotalSeconds !== undefined) {
    const measured = files.filter((file) => file.seconds !== undefined);
    const total = measured.reduce((sum, file) => sum + (file.seconds ?? 0), 0);
    if (measured.length > 0 && total > limits.maxTotalSeconds) {
      const limit = `${limits.maxTotalSeconds} seconds`;
      issues.push({
        message: `${label} come to ${Math.ceil(total)} seconds. Keep them under ${limit} in total. Remove some or choose shorter clips.`,
        limit,
      });
    }
  }

  return issues;
}

/**
 * The whole set, as the API would judge it: one message per offending file, naming it,
 * plus one for each combined breach. Use it when generating. Files that were not measured
 * are skipped for pixel and length checks. `label` is the plural field name, e.g. "Reference images".
 */
export function limitIssues(label: string, limits: UploadLimits | undefined, files: LocalFile[]): string[] {
  if (!limits || files.length === 0) return [];
  const issues = files.map((file) => fileIssue(limits, file)).filter((issue): issue is string => issue !== undefined);
  issues.push(...totalIssues(label, limits, files).map((issue) => issue.message));
  return [...new Set(issues)];
}

export type AddCheck =
  | { ok: true }
  /** `file`: this file breaks a limit by itself. `total`: with the files already kept, the set is too big. */
  | { ok: false; kind: "file"; message: string }
  | { ok: false; kind: "total"; limit: string };

/**
 * Whether one new file can join the files already kept. Only the new file is checked for size, pixels and
 * length (an earlier file never blocks a later one); the combined limits are checked on the set.
 */
export function checkNewFile(
  label: string,
  limits: UploadLimits | undefined,
  kept: LocalFile[],
  file: LocalFile,
): AddCheck {
  if (!limits) return { ok: true };
  const own = fileIssue(limits, file);
  if (own) return { ok: false, kind: "file", message: own };
  const [over] = totalIssues(label, limits, [...kept, file]);
  if (over) return { ok: false, kind: "total", limit: over.limit };
  return { ok: true };
}

/**
 * One message for files left out because the set would be too big, naming them:
 * "Added 8 of 14. IMG_9.jpg and 5 more would take your references past 40 MB."
 * `noun` is how the set reads after "your", e.g. "references". Nothing skipped, nothing said.
 */
export function skippedNote(
  noun: string,
  added: number,
  attempted: number,
  skipped: { name: string; limit: string }[],
) {
  if (skipped.length === 0) return "";
  const lead = added > 0 ? `Added ${added} of ${attempted}. ` : "";
  const limits = [...new Set(skipped.map((item) => item.limit))];
  const sentences = limits.map((limit) => {
    const names = skipped.filter((item) => item.limit === limit).map((item) => item.name);
    const who =
      names.length === 1
        ? names[0]
        : names.length === 2
          ? `${names[0]} and ${names[1]}`
          : `${names[0]} and ${names.length - 1} more`;
    return `${who} would take your ${noun} past ${limit}.`;
  });
  return `${lead}${sentences.join(" ")}`;
}
