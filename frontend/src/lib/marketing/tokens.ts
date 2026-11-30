import type { AdAsset, TokenAssignment } from "@/types/marketing";

const IMAGE_TOKEN_REGEX = /@image(\d+)/gi;

type TokenParts = { product?: AdAsset; avatar?: AdAsset; references: readonly AdAsset[] };

/** A photo counts for a token once it has an upload, even before its link is known (a restored ad). */
const hasImage = (asset?: AdAsset): asset is AdAsset => Boolean(asset && (asset.url || asset.uploadId));

// Product is @Image1, avatar is @Image2 when present, references continue after them.
export function imageTokenAssignments({ product, avatar, references }: TokenParts): TokenAssignment[] {
  const list: TokenAssignment[] = [];

  if (hasImage(product)) {
    list.push({
      token: "@Image1",
      kind: "product",
      url: product.url,
      name: product.name || "Product",
      description: product.description || "",
    });
  }

  if (hasImage(avatar)) {
    list.push({ token: "@Image2", kind: "avatar", url: avatar.url, name: avatar.name || "Avatar" });
  }

  const start = hasImage(avatar) ? 3 : hasImage(product) ? 2 : 1;
  references.filter(hasImage).forEach((image, index) => {
    list.push({
      token: `@Image${start + index}`,
      kind: "reference",
      url: image.url,
      name: image.name || `Reference ${index + 1}`,
    });
  });

  return list;
}

// The same image added twice gets a different key each time.
function assetKeys(list: TokenAssignment[]): string[] {
  const seen = new Map<string, number>();
  return list.map((item) => {
    const base = `${item.kind}:${item.url}`;
    const count = seen.get(base) ?? 0;
    seen.set(base, count + 1);
    return `${base}:${count}`;
  });
}

// Renumbers existing @ImageN mentions in one pass. It never inserts tokens.
export function retokenizePrompt(prompt: string, before: TokenAssignment[], after: TokenAssignment[]): string {
  const afterByKey = new Map<string, TokenAssignment>();
  assetKeys(after).forEach((key, index) => afterByKey.set(key, after[index]));

  const replacements = new Map<string, string>();
  assetKeys(before).forEach((key, index) => {
    const next = afterByKey.get(key);
    if (!next || next.token === before[index].token) return;
    replacements.set(before[index].token.toLowerCase(), next.token);
  });

  if (!replacements.size) return prompt;

  return String(prompt || "").replace(
    IMAGE_TOKEN_REGEX,
    (match, tokenNumber) => replacements.get(`@image${tokenNumber}`) ?? match,
  );
}

/** Puts `token` in place of the selection `start`–`end`, spaced from its neighbours; and where the caret goes after. */
export function insertToken(text: string, token: string, start: number, end: number): { text: string; caret: number } {
  const before = text.slice(0, start);
  const after = text.slice(end);
  const lead = before && !/\s$/.test(before) ? " " : "";
  const trail = /^\s/.test(after) ? "" : " ";
  return {
    text: `${before}${lead}${token}${trail}${after}`,
    caret: before.length + lead.length + token.length + trail.length,
  };
}
