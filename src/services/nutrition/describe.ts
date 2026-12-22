/**
 * Turns "two scrambled eggs, two slices of toast with butter and a small banana" into food entries.
 * This is the built-in helper: simple word matching, free, private and offline. It only knows foods
 * that are in the app. The optional AI helper (services/ai) handles anything else.
 * Either way the result is a draft. Nothing is saved until you confirm.
 */
import type { Food, Grocery } from "@/types/schema";
import { foodToDraft, type DraftItem } from "./logic";

export interface ParsedMeal { items: (DraftItem & { typed: string; fromGrocery?: string })[]; unknown: string[] }
type Known = Food & { aliases?: string[] };

const NUMBERS: Record<string, number> = { a: 1, an: 1, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, dozen: 12, half: 0.5, quarter: 0.25, couple: 2, some: 1, few: 3 };
const SIZES: Record<string, number> = { small: 0.75, little: 0.75, medium: 1, large: 1.25, big: 1.25, huge: 1.5 };
/** Grams for measures that mean the same for any food. Volumes are left out because their weight depends on the food. */
const GRAMS: Record<string, number> = { g: 1, gram: 1, grams: 1, kg: 1000, oz: 28.35, ounce: 28.35, ounces: 28.35, lb: 453.6, lbs: 453.6, pound: 453.6, pounds: 453.6 };
const MEASURE = /^(slices?|pieces?|cups?|bowls?|servings?|portions?|glass(es)?|mugs?|scoops?|tbsps?|tablespoons?|tsps?|teaspoons?|handfuls?|cans?|bars?|bags?|fillets?|containers?|pots?)$/;
const FILLER = new Set(["of", "the", "my", "i", "had", "ate", "have", "for", "breakfast", "lunch", "dinner", "snack", "snacks", "today", "just", "about", "around", "roughly", "then", "also", "was", "it", "were", "drank", "fresh", "plain", "homemade", "this", "morning", "tonight"]);
/** Foods whose own name contains a joining word. */
const KEEP = ["mac and cheese", "macaroni and cheese"];

export const singular = (w: string): string =>
  w.length <= 3 || /(ss|us|as|is)$/.test(w) ? w : /ies$/.test(w) ? `${w.slice(0, -3)}y` : /(ches|shes|xes|toes)$/.test(w) ? w.slice(0, -2) : w.endsWith("s") ? w.slice(0, -1) : w;
const clean = (s: string) => s.toLowerCase().replace(/½/g, " 1/2 ").replace(/¼/g, " 1/4 ").replace(/¾/g, " 3/4 ").replace(/[^a-z0-9./%, \n&+-]/g, " ");
const key = (s: string) => clean(s).replace(/[,.%-]/g, " ").split(/\s+/).filter(Boolean).map(singular).join(" ");

function find(text: string, foods: Known[]): Known | null {
  const k = key(text);
  if (!k) return null;
  const keys = (f: Known) => [f.name, f.name.split(",")[0], `${f.brand ?? ""} ${f.name}`, ...(f.aliases ?? [])].map(key);
  const exact = foods.find((f) => keys(f).includes(k));
  if (exact) return exact;
  // Every word of a known food must be in what was typed. The longest name wins, so "chicken thigh" beats "chicken".
  const typed = new Set(k.split(" "));
  let best: { f: Known; n: number } | null = null;
  for (const f of foods) for (const name of keys(f)) {
    const w = name.split(" ").filter(Boolean);
    if (w.length && w.every((x) => typed.has(x)) && w.length > (best?.n ?? 0)) best = { f, n: w.length };
  }
  // Two or more unexplained words means we are guessing, so we ask instead.
  return best && typed.size - best.n <= 1 ? best.f : null;
}

export function describeMeal(text: string, foods: Known[], groceries: Grocery[] = []): ParsedMeal {
  let t = ` ${clean(text)} `;
  KEEP.forEach((k, i) => { t = t.replaceAll(k, `keep${i}x`); });
  const parts = t.split(/,(?!\d)|\n|&|\+| and | with | plus | on | in (?=\w)|\. /).map((p) => KEEP.reduce((s, k, i) => s.replaceAll(`keep${i}x`, k), p).trim()).filter(Boolean);
  const items: ParsedMeal["items"] = [];
  const unknown: string[] = [];
  for (const part of parts) {
    let qty: number | null = null, grams: number | null = null, size = 1, half = false;
    const rest: string[] = [];
    const tokens = part.replace(/(\d)\s*(g|kg|oz|lb|lbs)\b/g, "$1 $2").split(/\s+/);
    tokens.forEach((w, i) => {
      const frac = /^(\d+)\/(\d+)$/.exec(w);
      const n = frac && Number(frac[2]) ? Number(frac[1]) / Number(frac[2]) : /^\d+(\.\d+)?$/.test(w) ? Number(w) : null;
      if (n !== null) qty = frac && qty !== null ? qty + n : n;
      else if (w === "half" || w === "quarter") { half = true; qty = NUMBERS[w]; }
      else if (w in NUMBERS && !rest.length) { if (!(half && NUMBERS[w] === 1)) qty = w === "dozen" && qty !== null ? qty * 12 : NUMBERS[w]; }
      else if (w in SIZES) size = SIZES[w];
      else if (w in GRAMS && qty !== null && i > 0) { grams = qty * GRAMS[w]; }
      else if (MEASURE.test(w) || FILLER.has(w)) { /* describes the amount, not the food */ }
      else rest.push(w.replace(/^[.%-]+|[.,]+$/g, ""));
    });
    const name = rest.filter(Boolean).join(" ");
    if (!name) continue;
    const grocery = groceries.find((g) => g.nutrition && key(name).split(" ").every((w) => key(`${g.brand ?? ""} ${g.name}`).split(" ").includes(w)));
    const food = find(name, foods);
    if (!food) { unknown.push(name); continue; }
    const amount = grams !== null && food.servingGrams ? grams / food.servingGrams : (qty ?? 1) * size;
    items.push({ ...foodToDraft(food, Math.max(0.05, Math.round(amount * 100) / 100)), estimated: true, typed: part, ...(grocery ? { fromGrocery: grocery.id } : {}) });
  }
  return { items, unknown };
}
