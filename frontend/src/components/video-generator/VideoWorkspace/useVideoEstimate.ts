"use client";

import { useEffect, useState } from "react";
import { api } from "@/lib/api/client";
import { estimateBody } from "@/lib/video-generator/models";
import type { VideoInputs, VideoModel, VideoSettings } from "@/types/video-generator";

const DEBOUNCE_MS = 250;

type EstimateResponse = {
  creditsPerJob: number;
  breakdown?: { unit: string; quantity: number }[];
};

export type VideoEstimate = {
  credits: number;
  /** Seconds of reference video the price counts on top of the video's own length; 0 when it counts none. */
  referenceSeconds: number;
};

/** The seconds the price counts beyond the output length: what the reference videos add. */
export function referenceSecondsOf(response: EstimateResponse, outputSeconds: number): number {
  const billed = response.breakdown?.find((item) => item.unit === "duration")?.quantity;
  return billed !== undefined && billed > outputSeconds ? Math.round((billed - outputSeconds) * 10) / 10 : 0;
}

/**
 * The credits one video with these settings and inputs costs, from the
 * backend's own pricing (what the job will reserve): the inputs count (an end
 * frame, references) and a model priced by its reference videos or its motion
 * clip gets their length, measured in the browser. `null` while the price for
 * the current settings loads, or if it couldn't.
 */
export function useVideoEstimate(
  model: VideoModel,
  settings: VideoSettings,
  inputs: VideoInputs,
): VideoEstimate | null {
  const key = JSON.stringify(estimateBody(model, settings, inputs));
  const [estimate, setEstimate] = useState<{ key: string; value: VideoEstimate } | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    const timer = setTimeout(() => {
      api
        .post<EstimateResponse>("/v1/credits/estimate", JSON.parse(key), { signal: controller.signal })
        .then((result) =>
          setEstimate({
            key,
            value: {
              credits: result.creditsPerJob,
              referenceSeconds: settings.mode === "reference" ? referenceSecondsOf(result, settings.duration) : 0,
            },
          }),
        )
        // A failed estimate only hides the price; creating the job prices it again.
        .catch(() => undefined);
    }, DEBOUNCE_MS);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
    // `settings` only shapes the note; the key already holds everything the price follows.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);

  return estimate?.key === key ? estimate.value : null;
}
