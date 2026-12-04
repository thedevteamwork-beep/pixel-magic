// Reads a product's name, description and photos from a shop page's own
// product data: JSON-LD `Product`, then Open Graph, then Twitter tags, then
// <title> and the meta description. Plain string parsing, written so a hostile
// page can't make it slow (no pattern scans past the next tag).

export type ProductPage = {
  name: string | null;
  description: string | null;
  imageUrls: string[];
};

const MAX_NAME = 120;
const MAX_DESCRIPTION = 800;
const MAX_IMAGES = 8;

type JsonObject = Record<string, unknown>;

export function readProductPage(html: string, pageUrl: string): ProductPage {
  const product = findJsonLdProduct(html);
  const meta = readMetaTags(html);
  const first = (key: string) => meta.get(key)?.[0];

  const name = firstText(MAX_NAME, [
    product?.name,
    first("og:title"),
    first("twitter:title"),
    readTitle(html),
  ]);
  const description = firstText(MAX_DESCRIPTION, [
    product?.description,
    first("og:description"),
    first("twitter:description"),
    first("description"),
  ]);
  const imageUrls = imageList(pageUrl, [
    ...productImages(product?.image),
    ...(meta.get("og:image") ?? []),
    ...(meta.get("og:image:secure_url") ?? []),
    ...(meta.get("twitter:image") ?? []),
    ...(meta.get("twitter:image:src") ?? []),
  ]);
  return { name, description, imageUrls };
}

// ---- JSON-LD ----

/** The first `Product` in the page's JSON-LD blocks (top level, in an array or in `@graph`). */
function findJsonLdProduct(html: string): JsonObject | null {
  for (const block of jsonLdBlocks(html)) {
    let data: unknown;
    try {
      data = JSON.parse(block);
    } catch {
      continue; // an invalid block is skipped
    }
    const nodes = Array.isArray(data) ? data : [data];
    for (const node of nodes) {
      if (!isObject(node)) continue;
      const graph = Array.isArray(node["@graph"]) ? node["@graph"] : [];
      const product = [node, ...graph].find(
        (n): n is JsonObject => isObject(n) && isProductType(n["@type"]),
      );
      if (product) return product;
    }
  }
  return null;
}

/** The contents of every <script type="application/ld+json"> block. */
function jsonLdBlocks(html: string): string[] {
  const blocks: string[] = [];
  const open = /<script\b([^<>]*)>/gi;
  const close = /<\/script\s*>/gi;
  for (let tag = open.exec(html); tag !== null; tag = open.exec(html)) {
    close.lastIndex = open.lastIndex;
    const end = close.exec(html);
    if (end === null) break; // no more complete scripts
    if (/\btype\s*=\s*["']?application\/ld\+json/i.test(tag[1])) {
      blocks.push(html.slice(open.lastIndex, end.index));
    }
    open.lastIndex = close.lastIndex;
  }
  return blocks;
}

function isProductType(type: unknown): boolean {
  return (
    type === "Product" || (Array.isArray(type) && type.includes("Product"))
  );
}

/** `image` as a string, an ImageObject, or an array of either. */
function productImages(image: unknown): unknown[] {
  const list = Array.isArray(image) ? image : [image];
  return list.map((item) => (isObject(item) ? item.url : item));
}

function isObject(value: unknown): value is JsonObject {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

// ---- Tags ----

/** `content` of every <meta>, by its `property` or `name` (lowercased), in page order. */
function readMetaTags(html: string): Map<string, string[]> {
  const tags = new Map<string, string[]>();
  for (const [tag] of html.matchAll(/<meta\b[^<>]*>/gi)) {
    const attributes = readAttributes(tag);
    const key = (attributes.get("property") ?? attributes.get("name"))
      ?.trim()
      .toLowerCase();
    const content = attributes.get("content");
    if (key === undefined || content === undefined) continue;
    const values = tags.get(key) ?? [];
    values.push(content);
    tags.set(key, values);
  }
  return tags;
}

/** A tag's attributes in any order, quoted or not. */
function readAttributes(tag: string): Map<string, string> {
  const attributes = new Map<string, string>();
  // The value is optional so a long run without "=" is read once, not retried
  // from every character.
  const attribute =
    /([^\s"'<>/=]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'<>`=]+)))?/g;
  for (const m of tag.matchAll(attribute)) {
    const name = m[1].toLowerCase();
    const value = m[2] ?? m[3] ?? m[4] ?? "";
    if (!attributes.has(name)) attributes.set(name, value);
  }
  return attributes;
}

function readTitle(html: string): string | undefined {
  return /<title\b[^<>]*>([^<]*)<\/title\s*>/i.exec(html)?.[1];
}

// ---- Text and URLs ----

/** The first candidate with text, cleaned and cut to `max`. */
function firstText(max: number, candidates: unknown[]): string | null {
  for (const candidate of candidates) {
    if (typeof candidate !== "string") continue;
    const text = cleanText(candidate);
    if (text !== "") return cutAtWord(text, max);
  }
  return null;
}

/** Plain text: entities decoded, tags removed, whitespace collapsed. */
function cleanText(text: string): string {
  return decodeEntities(text)
    .replace(/<\/?[a-z][^<>]*>/gi, " ")
    .replace(/\s+/g, " ")
    .trim();
}

/** At most `max` characters, ending at a word boundary when there is one. */
function cutAtWord(text: string, max: number): string {
  if (text.length <= max) return text;
  // One character more, so a space right after the limit counts as a boundary.
  const head = text.slice(0, max + 1);
  const lastSpace = head.lastIndexOf(" ");
  return lastSpace > 0 ? head.slice(0, lastSpace) : text.slice(0, max);
}

const NAMED_ENTITIES = new Map([
  ["amp", "&"],
  ["quot", '"'],
  ["apos", "'"],
  ["lt", "<"],
  ["gt", ">"],
  ["nbsp", " "],
]);

/** Decodes the common named entities and numeric ones (&#39; &#x27;). */
function decodeEntities(text: string): string {
  return text.replace(
    /&(#x[0-9a-f]+|#[0-9]+|[a-z]+);/gi,
    (whole, code: string) => {
      if (!code.startsWith("#")) {
        return NAMED_ENTITIES.get(code.toLowerCase()) ?? whole;
      }
      const hex = code[1] === "x" || code[1] === "X";
      const point = parseInt(code.slice(hex ? 2 : 1), hex ? 16 : 10);
      return point > 0 && point <= 0x10ffff
        ? String.fromCodePoint(point)
        : whole;
    },
  );
}

/** Absolute http(s) image URLs, deduped, at most MAX_IMAGES. */
function imageList(pageUrl: string, candidates: unknown[]): string[] {
  const urls: string[] = [];
  for (const candidate of candidates) {
    if (typeof candidate !== "string") continue;
    const url = absoluteHttpUrl(decodeEntities(candidate).trim(), pageUrl);
    if (url !== null && !urls.includes(url)) urls.push(url);
    if (urls.length === MAX_IMAGES) break;
  }
  return urls;
}

function absoluteHttpUrl(raw: string, pageUrl: string): string | null {
  if (raw === "") return null;
  try {
    const url = new URL(raw, pageUrl);
    return url.protocol === "http:" || url.protocol === "https:"
      ? url.href
      : null;
  } catch {
    return null;
  }
}
