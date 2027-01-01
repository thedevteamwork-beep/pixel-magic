import { cacheLife } from "next/cache";
import type { Addon, Plan } from "@/lib/api/billingTypes";
import { publicEnv } from "@/lib/env";

export type Catalog = { plans: Plan[]; addons: Addon[] };

async function getJson<T>(url: string): Promise<T> {
  const response = await fetch(url);
  if (!response.ok) throw new Error(`Request failed (${response.status})`);
  return response.json() as Promise<T>;
}

/**
 * The public plans and add-ons, fetched on the server so the prices are in the page's HTML (search engines and
 * Paddle's review see them). Cached for a few minutes. It throws when the API is down, so a failure is not cached;
 * `loadCatalog` is the safe way to call it.
 */
async function fetchCatalog(): Promise<Catalog> {
  "use cache";
  cacheLife("minutes");
  const { apiUrl } = publicEnv();
  const [plans, addons] = await Promise.all([
    getJson<Plan[]>(`${apiUrl}/v1/plans`),
    getJson<Addon[]>(`${apiUrl}/v1/addons`),
  ]);
  return { plans, addons };
}

/** The cached catalog, or `null` if the API is down; the pricing page then loads the prices in the browser. */
export async function loadCatalog(): Promise<Catalog | null> {
  try {
    return await fetchCatalog();
  } catch {
    return null;
  }
}
