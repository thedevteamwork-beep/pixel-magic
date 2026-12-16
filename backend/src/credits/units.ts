// The units a model can bill in. Adding a unit means editing this file, then
// giving the model that bills in it `billing.units` and a matching fact.
export const SUPPORTED_UNITS = {
  duration: { label: "seconds" },
  /** OUTPUT images (a model that makes several), or 1 for an upscaler. Never the uploads: see `input_images`. */
  images: { label: "images" },
  /** The images the job uploads, summed over the model's image fields. Counted from the job, never taken from the client. */
  input_images: { label: "input images" },
  /** The total length of the job's reference videos, in seconds. Measured in storage at job creation, never taken from the client. */
  video_seconds: { label: "input video seconds" },
  /** The total megapixels of the job's input images. Measured from their headers at job creation, never taken from the client. */
  input_megapixels: { label: "input megapixels" },
} as const;

export type SupportedUnit = keyof typeof SUPPORTED_UNITS;

/** Every unit name, for validators. */
export const UNIT_NAMES = Object.keys(SUPPORTED_UNITS) as [
  SupportedUnit,
  ...SupportedUnit[],
];
