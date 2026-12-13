import { FakeBytePlus } from "../fakes/byteplus.js";

/**
 * The BytePlus side of a model call, for tests that exercise a fal model:
 * spread it into the `{ fal, ... }` argument of `requestPrediction` or of
 * `checkPredictionStatus`, `getPredictionResult` and `cancelPrediction`.
 */
export function bytePlusStubs() {
  return {
    byteplus: new FakeBytePlus(),
    bytePlusWebhook: "https://hook/byteplus",
    output: null,
  };
}
