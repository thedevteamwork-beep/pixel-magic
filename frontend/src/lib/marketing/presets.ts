export const PRESET_TITLE_MAX = 80;
export const PRESET_DESCRIPTION_MAX = 300;
export const PRESET_PROMPT_MAX = 2000;

type Filterable = { title: string; description: string; prompt: string; category: string };

/** The presets on a tab ("All" keeps every tab) whose title, description or prompt contains the query. */
export function filterPresets<T extends Filterable>(list: readonly T[], tab: string, query: string): T[] {
  const needle = query.trim().toLowerCase();
  return list.filter((item) => {
    if (tab !== "All" && item.category !== tab) return false;
    if (!needle) return true;
    return [item.title, item.description, item.prompt].some((text) => text.toLowerCase().includes(needle));
  });
}

function withSuffix(title: string, suffix: string): string {
  return title.slice(0, PRESET_TITLE_MAX - suffix.length) + suffix;
}

/** "X copy", then "X copy 2", "X copy 3"…, never longer than a title may be. */
export function copyTitle(title: string, taken: readonly string[]): string {
  let candidate = withSuffix(title, " copy");
  for (let n = 2; taken.includes(candidate); n += 1) candidate = withSuffix(title, ` copy ${n}`);
  return candidate;
}
