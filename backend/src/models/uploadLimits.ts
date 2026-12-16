import type { UploadLimits } from "./types.js";

const BYTES_PER_MB = 1024 * 1024;

/** What we measured about one uploaded file. Missing fields were not measured. */
export type MeasuredUpload = {
  sizeBytes: number;
  width?: number;
  height?: number;
  seconds?: number;
};

/** "reference_images" -> "Reference images"; a singular field ("video") is made plural so messages read "Videos come to ...". "audio" has no plural, so "reference_audio" -> "Reference audio". */
export function fieldLabel(field: string): string {
  const name = field.replace(/_/g, " ").trim();
  const plural = name.endsWith("s") || name.endsWith("audio");
  const words = plural ? name : `${name}s`;
  return words.charAt(0).toUpperCase() + words.slice(1);
}

// Measured totals round up and limits round down, so a message never says
// "20 MB. Keep them under 20 MB".
function megabytesUp(bytes: number): number {
  return Math.ceil(bytes / BYTES_PER_MB);
}

function megabytesDown(bytes: number): number {
  return Math.floor(bytes / BYTES_PER_MB);
}

/** What is wrong with one field's files, in plain words, or undefined. */
export function limitProblem(
  label: string,
  limits: UploadLimits,
  files: MeasuredUpload[],
): string | undefined {
  // 1. Nothing uploaded, nothing to check.
  if (files.length === 0) return undefined;

  // 2. Each file's own size, checked first so the message names the real fix.
  if (limits.maxFileBytes !== undefined) {
    const largest = Math.max(...files.map((file) => file.sizeBytes));
    if (largest > limits.maxFileBytes) {
      return `A file in ${label} is ${megabytesUp(largest)} MB. Each file must be ${megabytesDown(limits.maxFileBytes)} MB or smaller. Choose a smaller file.`;
    }
  }

  // 3. Combined size of all files.
  if (limits.maxTotalBytes !== undefined) {
    const total = files.reduce((sum, file) => sum + file.sizeBytes, 0);
    if (total > limits.maxTotalBytes) {
      return `${label} come to ${megabytesUp(total)} MB. Keep them under ${megabytesDown(limits.maxTotalBytes)} MB in total.`;
    }
  }

  // 4. Each image's pixel floor, then its ceiling.
  for (const file of files) {
    if (file.width === undefined || file.height === undefined) continue;
    const size = `${file.width}x${file.height}`;

    // 4a. Too small.
    const minW = limits.minWidth;
    const minH = limits.minHeight;
    if (
      (minW !== undefined && file.width < minW) ||
      (minH !== undefined && file.height < minH)
    ) {
      return `${label} must be at least ${minW ?? 1}x${minH ?? 1} pixels. One is ${size}. Choose a larger image.`;
    }

    // 4b. Too large.
    const maxW = limits.maxWidth;
    const maxH = limits.maxHeight;
    if (
      (maxW !== undefined && file.width > maxW) ||
      (maxH !== undefined && file.height > maxH)
    ) {
      return `${label} must be at most ${maxW ?? "any"}x${maxH ?? "any"} pixels. One is ${size}. Choose a smaller image.`;
    }
  }

  // 5. Each clip's length: the floor first, then the ceiling.
  if (limits.minSeconds !== undefined) {
    for (const file of files) {
      if (file.seconds === undefined) continue;
      if (file.seconds < limits.minSeconds) {
        // Rounded down, so a 1.9 s clip never reads "at least 2 seconds. One is 2 seconds".
        return `${label} must be at least ${limits.minSeconds} seconds. One is ${Math.floor(file.seconds)} seconds. Choose a longer clip.`;
      }
    }
  }
  if (limits.maxSeconds !== undefined) {
    for (const file of files) {
      if (file.seconds === undefined) continue;
      if (file.seconds > limits.maxSeconds) {
        return `${label} must be ${limits.maxSeconds} seconds or shorter. One is ${Math.ceil(file.seconds)} seconds.`;
      }
    }
  }

  // 6. Combined length of all clips.
  if (limits.maxTotalSeconds !== undefined) {
    const measured = files.filter((file) => file.seconds !== undefined);
    const total = measured.reduce((sum, file) => sum + (file.seconds ?? 0), 0);
    if (measured.length > 0 && total > limits.maxTotalSeconds) {
      return `${label} come to ${Math.ceil(total)} seconds. Keep them under ${limits.maxTotalSeconds} seconds in total.`;
    }
  }

  return undefined;
}
