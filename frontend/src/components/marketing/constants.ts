/** The longest notes the prompt box takes; a `marketing-ad` project keeps up to this many characters. */
export const NOTES_LIMIT = 5000;

/** The notes counter shows once the notes are this close to the limit. */
export const NOTES_COUNTER_FROM = 100;

/** After a product or avatar change, the template's recipe is adapted once the user pauses this long. */
export const ADAPT_DELAY_MS = 600;

/** How long a sample "adapt" takes, so the busy state can be seen without calling the backend. */
export const SAMPLE_ADAPT_MS = 800;
