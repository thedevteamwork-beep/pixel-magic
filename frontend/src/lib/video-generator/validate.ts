import { MAX_VIDEO_PROMPT_LENGTH } from "@/components/video-generator/constants";
import { limitIssues, typeIssue, type LocalFile, type UploadKind } from "@/lib/generate/uploadLimits";
import type { VideoInputs, VideoMode, VideoModel, VideoSettings } from "@/types/video-generator";
import { checkSchema } from "@/lib/generate/schemaLogic";
import { countsOf, jobValues, uploadFieldsFor, uploadLimitsOf, VIDEO_FIELDS } from "./models";

// Client-side checks driven by the model's schema (`GET /v1/models`), never by rules written for one model.
// The server checks the same things again and answers 422 with a plain message; these only say it sooner.

type Attached = { name: string; mimeType: string; size: number; width?: number; height?: number; duration?: number };

/** What the browser knows about a file. A length of 0 means it could not be read: it is not checked. */
export function localFile(file: Omit<Attached, "mimeType">): LocalFile {
  return {
    name: file.name,
    size: file.size,
    width: file.width,
    height: file.height,
    seconds: file.duration ? file.duration : undefined,
  };
}

/** The longest prompt the model takes: its schema's `maxLength`, else the studio's own ceiling. */
export function promptLimit(model: VideoModel): number {
  const prompt = model.source.input.prompt;
  return prompt?.type === "string" && prompt.maxLength ? prompt.maxLength : MAX_VIDEO_PROMPT_LENGTH;
}

/** A message when the prompt is too long for the model. */
export function promptIssue(model: VideoModel, prompt: string): string | undefined {
  const limit = promptLimit(model);
  return prompt.length > limit
    ? `Your prompt is ${prompt.length} characters. ${model.name} takes up to ${limit}. Shorten it to continue.`
    : undefined;
}

/** Messages for settings the model does not offer (a length, size or shape outside its list). */
export function optionIssues(model: VideoModel, settings: VideoSettings): string[] {
  const issues: string[] = [];
  if (!model.durations.includes(settings.duration))
    issues.push(`${model.name} makes videos of ${model.durations.join(", ")} seconds. Choose one of those lengths.`);
  if (model.resolutions.length && !model.resolutions.includes(settings.resolution))
    issues.push(`${model.name} offers ${model.resolutions.join(", ")}. Choose one of those sizes.`);
  if (model.aspectRatios.length && !model.aspectRatios.includes(settings.aspectRatio))
    issues.push(`${model.name} offers ${model.aspectRatios.join(", ")}. Choose one of those shapes.`);
  return issues;
}

type Group = { field: string; label: string; kind: UploadKind; files: Attached[] };

/** Every upload group a job of this mode would send, with the files attached to it. */
function groups(model: VideoModel, mode: VideoMode, inputs: VideoInputs, settings?: VideoSettings): Group[] {
  const sent = uploadFieldsFor<Attached>(model, mode, inputs, settings && jobValues(model, settings));
  const all: Group[] = [
    { field: VIDEO_FIELDS.image, label: mode === "motion" ? "Character" : "Start image", kind: "image", files: [] },
    { field: VIDEO_FIELDS.end, label: "End image", kind: "image", files: [] },
    { field: VIDEO_FIELDS.references, label: "Reference images", kind: "image", files: [] },
    { field: VIDEO_FIELDS.referenceVideos, label: "Reference videos", kind: "clip", files: [] },
    { field: VIDEO_FIELDS.referenceAudio, label: "Reference audio", kind: "audio", files: [] },
    { field: VIDEO_FIELDS.clip, label: "Clips", kind: "clip", files: [] },
  ];
  return all.map((group) => ({ ...group, files: sent[group.field] ?? [] })).filter((group) => group.files.length > 0);
}

/**
 * What is wrong with the files a job of this mode would send, by the model's own limits: each file's type,
 * size, pixels and length, and each field's combined size and length. Files added before a model switch
 * are judged here too. Each message names the file and says the fix.
 */
export function uploadIssues(
  model: VideoModel,
  mode: VideoMode,
  inputs: VideoInputs,
  settings?: VideoSettings,
): string[] {
  const issues: string[] = [];
  for (const group of groups(model, mode, inputs, settings)) {
    const schema = model.source.input[group.field];
    const types = schema && "supportedContentTypes" in schema ? schema.supportedContentTypes : [];
    for (const file of group.files) {
      const wrongType = typeIssue(file.name, file.mimeType, types);
      if (wrongType) issues.push(wrongType);
    }
    issues.push(
      ...limitIssues(group.label, uploadLimitsOf(model, group.field), group.files.map(localFile), group.kind),
    );
  }
  return [...new Set(issues)];
}

/** Plain names for the upload fields, for "Add …". */
const FIELD_NAMES: Record<string, string> = {
  [VIDEO_FIELDS.image]: "a start image",
  [VIDEO_FIELDS.end]: "an end image",
  [VIDEO_FIELDS.references]: "at least one reference image",
  [VIDEO_FIELDS.referenceVideos]: "at least one reference video",
  [VIDEO_FIELDS.referenceAudio]: "a reference audio file",
  [VIDEO_FIELDS.clip]: "a motion clip",
};

/** The first upload field the model requires that this job would leave empty, as an instruction. */
export function missingUpload(
  model: VideoModel,
  mode: VideoMode,
  inputs: VideoInputs,
  settings?: VideoSettings,
): string | undefined {
  const sent = uploadFieldsFor<unknown>(model, mode, inputs, settings && jobValues(model, settings));
  for (const [field, schema] of Object.entries(model.source.input)) {
    const upload = schema.type === "image" || schema.type === "video" || schema.type === "audio";
    if (upload && schema.required && !sent[field]?.length)
      return `Add ${FIELD_NAMES[field] ?? field.replaceAll("_", " ")}.`;
  }
  return undefined;
}

/**
 * What the model's schema says about this job: the `visible`, `requiredWhen` and `rules` json-logic, evaluated
 * on what the studio would send. `hidden` lists fields that hold files but are hidden now (kept, not sent);
 * `problems` are the messages that block Generate: each required field to add, then the failing rule.
 */
export function schemaState(
  model: VideoModel,
  mode: VideoMode,
  inputs: VideoInputs,
  settings: VideoSettings,
): { hidden: string[]; problems: string[] } {
  const counts = countsOf(uploadFieldsFor<unknown>(model, mode, inputs));
  const check = checkSchema(model.source, jobValues(model, settings), counts);
  return {
    hidden: check.hidden.filter((field) => counts[field] > 0),
    problems: [
      ...check.missing.map((field) => `Add ${FIELD_NAMES[field] ?? field.replaceAll("_", " ")} to continue.`),
      ...(check.message ? [check.message] : []),
    ],
  };
}
