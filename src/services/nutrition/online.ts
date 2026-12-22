/**
 * Online food lookups. Each source turns its own format into our Food shape, so adding another source is one more function.
 * Only the barcode or the words you search for are sent. Never your diary, name or anything else.
 */
import { z } from "zod";
import type { Food } from "@/types/schema";
import { uid } from "@/utils/misc";

export class LookupError extends Error {
  constructor(public kind: "offline" | "blocked" | "busy" | "server" | "format", message: string) { super(message); }
}
async function getJson(url: string): Promise<unknown> {
  if (!navigator.onLine) throw new LookupError("offline", "You are offline. Foods you saved before still work.");
  let res: Response;
  try {
    res = await fetch(url, { signal: AbortSignal.timeout(12_000), headers: { Accept: "application/json" } });
  } catch {
    throw new LookupError("blocked", "Could not reach the food database. Check your connection, or add the food by hand.");
  }
  if (res.status === 404) return null;
  if (res.status === 429 || res.status === 503) throw new LookupError("busy", "The food database is busy. Wait a minute and try again.");
  if (!res.ok) throw new LookupError("server", `The food database had a problem (${res.status}). Try again later.`);
  try { return await res.json(); } catch { throw new LookupError("format", "The food database sent something unexpected."); }
}

const n = z.preprocess((v) => { const x = typeof v === "string" && v.trim() ? Number(v) : v; return typeof x === "number" && Number.isFinite(x) && x >= 0 ? x : undefined; }, z.number().optional());
const offProduct = z.object({
  code: z.union([z.string(), z.number()]).optional(), product_name: z.string().nullish(), product_name_en: z.string().nullish(), generic_name: z.string().nullish(),
  brands: z.union([z.string(), z.array(z.string())]).nullish(), serving_size: z.string().nullish(), serving_quantity: n,
  nutriments: z.record(z.string(), z.unknown()).nullish(),
});
const round = (v: number) => Math.round(v * 10) / 10;

/** Open Food Facts gives values per 100 g. We work out one serving, and leave gaps as unknown. */
export function fromOpenFoodFacts(input: unknown, barcode?: string): Food | null {
  const r = offProduct.safeParse(input);
  if (!r.success) return null;
  const p = r.data;
  const name = (p.product_name || p.product_name_en || p.generic_name || "").trim();
  if (!name) return null;
  const nut = p.nutriments ?? {};
  const read = (k: string) => n.safeParse(nut[k]).data;
  const grams = p.serving_quantity && p.serving_quantity > 0 ? p.serving_quantity : 100;
  const get = (k: string): number | null => {
    const per100 = read(`${k}_100g`);
    if (per100 !== undefined) return round((per100 * grams) / 100);
    const per = p.serving_quantity ? read(`${k}_serving`) : undefined;
    return per === undefined ? null : round(per);
  };
  const kj = get("energy-kj") ?? get("energy");
  const kcal = get("energy-kcal") ?? (kj === null ? null : round(kj / 4.184));
  const brand = Array.isArray(p.brands) ? p.brands[0] : p.brands?.split(",")[0];
  const code = barcode ?? (p.code !== undefined ? String(p.code) : undefined);
  return {
    id: code ? `off-${code}` : uid(), name: name.slice(0, 200), source: "openfoodfacts",
    ...(brand?.trim() ? { brand: brand.trim().slice(0, 200) } : {}), ...(code ? { barcode: code } : {}),
    servingLabel: (p.serving_quantity ? p.serving_size?.trim() || `${grams} g` : "100 g").slice(0, 80), servingGrams: grams,
    kcal: kcal === null ? null : Math.round(kcal), protein: get("proteins"), carbs: get("carbohydrates"), fat: get("fat"), fibre: get("fiber"), updatedAt: Date.now(),
  };
}
const FIELDS = "code,product_name,product_name_en,generic_name,brands,serving_size,serving_quantity,nutriments";
export async function lookupBarcode(barcode: string): Promise<Food | null> {
  const data = z.object({ product: z.unknown() }).safeParse(await getJson(`https://world.openfoodfacts.org/api/v2/product/${encodeURIComponent(barcode)}.json?fields=${FIELDS}`));
  return data.success && data.data.product ? fromOpenFoodFacts(data.data.product, barcode) : null;
}
export async function searchOpenFoodFacts(query: string): Promise<Food[]> {
  const url = `https://search.openfoodfacts.org/search?q=${encodeURIComponent(query)}&page_size=20&fields=${FIELDS}`;
  const data = z.object({ hits: z.array(z.unknown()) }).safeParse(await getJson(url));
  return data.success ? data.data.hits.flatMap((h) => fromOpenFoodFacts(h) ?? []) : [];
}

const usdaFood = z.object({
  fdcId: z.number(), description: z.string(), brandOwner: z.string().nullish(), brandName: z.string().nullish(), servingSize: n, servingSizeUnit: z.string().nullish(), householdServingFullText: z.string().nullish(),
  foodNutrients: z.array(z.object({ nutrientNumber: z.string().nullish(), nutrientId: z.number().nullish(), value: n, unitName: z.string().nullish() }).loose()),
});
export function fromUsda(input: unknown): Food | null {
  const r = usdaFood.safeParse(input);
  if (!r.success) return null;
  const f = r.data;
  const inGrams = /^(g|grm|ml|mlt)$/i.test(f.servingSizeUnit ?? "") && f.servingSize ? f.servingSize : null;
  const grams = inGrams ?? 100;
  const get = (...ids: string[]): number | null => {
    for (const id of ids) { const x = f.foodNutrients.find((m) => m.nutrientNumber === id && (id !== "208" || /kcal/i.test(m.unitName ?? "kcal"))); if (x?.value !== undefined) return round((x.value * grams) / 100); }
    return null;
  };
  const kcal = get("208", "957", "958");
  const brand = f.brandName || f.brandOwner;
  return {
    id: `fdc-${f.fdcId}`, source: "usda", name: f.description.slice(0, 200), ...(brand ? { brand: brand.slice(0, 200) } : {}),
    servingLabel: (inGrams ? f.householdServingFullText || `${grams} g` : "100 g").slice(0, 80), servingGrams: grams,
    kcal: kcal === null ? null : Math.round(kcal), protein: get("203"), carbs: get("205"), fat: get("204"), fibre: get("291"), updatedAt: Date.now(),
  };
}
/** Without your own free key this uses DEMO_KEY, which the USDA limits to about 30 searches an hour. */
export async function searchUsda(query: string, apiKey: string): Promise<Food[]> {
  const url = `https://api.nal.usda.gov/fdc/v1/foods/search?api_key=${encodeURIComponent(apiKey || "DEMO_KEY")}&query=${encodeURIComponent(query)}&pageSize=20`;
  const data = z.object({ foods: z.array(z.unknown()) }).safeParse(await getJson(url));
  return data.success ? data.data.foods.flatMap((x) => fromUsda(x) ?? []) : [];
}
