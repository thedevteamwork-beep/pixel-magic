import { marketingPromptAdapt } from "./adapt/index.js";
import { marketingPromptAdvertisement } from "./advertisement/index.js";

/** The marketingPrompt plugin's operations, by name. */
export const marketingPrompt = {
  advertisement: marketingPromptAdvertisement,
  adapt: marketingPromptAdapt,
};
