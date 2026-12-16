import type { UploadLimits } from "@/lib/api/types";

export type { UploadLimits };

/** What the browser knows about one chosen file. Missing fields were not measured. */
export type LocalFile = { name: string; size: number; width?: number; height?: number; seconds?: number };

const BYTES_PER_MB = 1024 * 1024;

// Totals round up and limits round down, so a message never says "20 MB. Keep them under 20 MB".
const megabytesUp = (bytes: number) => Math.ceil(bytes / BYTES_PER_MB);
const megabytesDown = (bytes: number) => Math.floor(bytes / BYTES_PER_MB);

/** What kind of file a set holds: only the wording of the fix changes ("smaller images", "shorter audio files"). */
export type UploadKind = "image" | "clip" | "audio";

const NOUNS: Record<UploadKind, { one: string; many: string }> = {
  image: { one: "image", many: "images" },
  clip: { one: "clip", many: "clips" },
  audio: { one: "audio file", many: "audio files" },
};

/** A length as people say it: 1.4 stays 1.4, 12 stays 12. */
const secondsText = (seconds: number) => String(Number(seconds.toFixed(1)));

/** What is wrong with one file on its own (size, pixels, then length), naming it. Unmeasured fields are never blocked. */
function fileIssue(limits: UploadLimits, file: LocalFile, kind?: UploadKind): string | undefined {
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
  const noun = NOUNS[kind ?? "clip"].one;
  if (limits.minSeconds !== undefined && file.seconds !== undefined && file.seconds < limits.minSeconds) {
    const actual = secondsText(file.seconds);
    return `${file.name} must be at least ${limits.minSeconds} seconds. It is ${actual} ${actual === "1" ? "second" : "seconds"}. Choose a longer ${noun}.`;
  }
  if (limits.maxSeconds !== undefined && file.seconds !== undefined && file.seconds > limits.maxSeconds) {
    return `${file.name} must be ${limits.maxSeconds} seconds or shorter. It is ${Math.ceil(file.seconds)} seconds. Choose a shorter ${noun}.`;
  }
  return undefined;
}

/** "MP4 or MOV" for a list of content types; unknown types are shown as their subtype in capitals. */
export function typeNames(types: readonly string[]): string {
  const names = new Map<string, string>([
    ["image/jpeg", "JPG"],
    ["image/jpg", "JPG"],
    ["image/png", "PNG"],
    ["image/webp", "WebP"],
    ["video/mp4", "MP4"],
    ["video/quicktime", "MOV"],
    ["audio/mpeg", "MP3"],
    ["audio/mp3", "MP3"],
    ["audio/wav", "WAV"],
    ["audio/x-wav", "WAV"],
    ["audio/wave", "WAV"],
  ]);
  const list = [...new Set(types.map((type) => names.get(type) ?? type.split("/")[1]?.toUpperCase() ?? type))];
  return list.length <= 1 ? (list[0] ?? "") : `${list.slice(0, -1).join(", ")} or ${list.at(-1)}`;
}

/** A message when the file's type is not one the field takes; nothing when the type is allowed or the field has no list. */
export function typeIssue(name: string, mimeType: string, types: readonly string[]): string | undefined {
  if (types.length === 0 || types.includes(mimeType)) return undefined;
  return `${name} is not a supported type. Choose ${typeNames(types)}.`;
}

/**
 * What a field takes, in plain words, from its limits: "MP4 or MOV, 2-15 s each, 15 s total, 100 MB each".
 * Only what the schema states is mentioned.
 */
export function limitsHint(types: readonly string[], limits?: UploadLimits): string {
  const parts: string[] = [];
  if (types.length) parts.push(typeNames(types));
  if (limits) {
    const { minSeconds, maxSeconds, maxTotalSeconds, maxFileBytes, maxTotalBytes } = limits;
    if (minSeconds !== undefined && maxSeconds !== undefined) parts.push(`${minSeconds}-${maxSeconds} s each`);
    else if (maxSeconds !== undefined) parts.push(`up to ${maxSeconds} s each`);
    else if (minSeconds !== undefined) parts.push(`at least ${minSeconds} s each`);
    if (maxTotalSeconds !== undefined) parts.push(`${maxTotalSeconds} s total`);
    if (maxFileBytes !== undefined) parts.push(`${megabytesDown(maxFileBytes)} MB each`);
    else if (maxTotalBytes !== undefined) parts.push(`${megabytesDown(maxTotalBytes)} MB total`);
  }
  return parts.join(", ");
}

/** Seconds of the measured files, for a running total ("12 of 30 s"). */
export function totalSeconds(files: readonly { seconds?: number }[]): number {
  return files.reduce((sum, file) => sum + (file.seconds ?? 0), 0);
}

/** Combined-size and combined-length breaches of a set, each with the limit it broke ("40 MB", "15 seconds"). */
function totalIssues(
  label: string,
  limits: UploadLimits,
  files: LocalFile[],
  kind?: UploadKind,
): { message: string; limit: string }[] {
  const issues: { message: string; limit: string }[] = [];
  const nouns = NOUNS[kind ?? "image"].many;
  const clipNouns = NOUNS[kind ?? "clip"].many;

  if (limits.maxTotalBytes !== undefined) {
    const total = files.reduce((sum, file) => sum + file.size, 0);
    if (total > limits.maxTotalBytes) {
      const limit = `${megabytesDown(limits.maxTotalBytes)} MB`;
      issues.push({
        message: `${label} come to ${megabytesUp(total)} MB. Keep them under ${limit} in total. Remove some or choose smaller ${nouns}.`,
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
        message: `${label} come to ${Math.ceil(total)} seconds. Keep them under ${limit} in total. Remove some or choose shorter ${clipNouns}.`,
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
export function limitIssues(
  label: string,
  limits: UploadLimits | undefined,
  files: LocalFile[],
  kind?: UploadKind,
): string[] {
  if (!limits || files.length === 0) return [];
  const issues = files
    .map((file) => fileIssue(limits, file, kind))
    .filter((issue): issue is string => issue !== undefined);
  issues.push(...totalIssues(label, limits, files, kind).map((issue) => issue.message));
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
  kind?: UploadKind,
): AddCheck {
  if (!limits) return { ok: true };
  const own = fileIssue(limits, file, kind);
  if (own) return { ok: false, kind: "file", message: own };
  const [over] = totalIssues(label, limits, [...kept, file], kind);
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
