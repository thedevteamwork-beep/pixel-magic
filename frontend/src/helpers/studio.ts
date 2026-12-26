/** Small helpers shared by the studios (image, video, marketing, AI influencer). */

/** A ratio like "9:16" as a CSS `aspect-ratio` value ("9 / 16"); a square for anything that isn't two positive numbers. */
export function cssAspectRatio(ratio: string): string {
  const [width, height] = ratio.split(":").map(Number);
  return width > 0 && height > 0 ? `${width} / ${height}` : "1 / 1";
}

/** A few labelled stops under a long duration slider: every stop up to 8, otherwise first, last and evenly between. */
export function durationMarks(durations: readonly number[]): readonly number[] {
  if (durations.length <= 8) return durations;
  const steps = 4;
  const marks = Array.from({ length: steps + 1 }, (_, index) => {
    const position = Math.round((index * (durations.length - 1)) / steps);
    return durations[position];
  });
  return [...new Set(marks)];
}
