/** Template media paths as the app shows them; the frontend serves them under /media. */
export const TEMPLATE_MEDIA_PREFIX = "/media/assets/";
// Where those files really live. Only the server knows this; it never reaches the browser.
const TEMPLATE_ORIGIN =
  "https://cdn.pixelbin.io/v2/dummy-cloudname/original/__pixelbin_console_assets/";

/** True for a path under the template folder, with no tricks (dot segments, encodings, queries, hosts). */
export function isTemplateMediaUrl(value: string): boolean {
  if (!value.startsWith(TEMPLATE_MEDIA_PREFIX)) return false;
  const rest = value.slice(TEMPLATE_MEDIA_PREFIX.length);
  if (rest === "" || rest.includes("..") || rest.startsWith("/")) return false;
  return /^[A-Za-z0-9_\-./]+$/.test(rest);
}

/** The real link a checked template path is fetched from. */
export function templateOriginUrl(value: string): string {
  return `${TEMPLATE_ORIGIN}${value.slice(TEMPLATE_MEDIA_PREFIX.length)}`;
}
