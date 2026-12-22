/** Compares a recipe's ingredients with your pantry, and adds amounts together for the shopping list. */
import type { Grocery, Recipe } from "@/types/schema";
import { foodName, niceNumber, readAmount } from "./read";

/** Words that describe a food without changing what it is. */
const EXTRA = new Set("fresh freshly frozen large medium small organic boneless skinless lean extra virgin unsalted salted chopped diced minced sliced grated shredded cooked uncooked raw dried ground dry ripe whole low fat free reduced nonfat plain natural pure good quality great value brand pack ct count oz lb g kg ml l the a an of all purpose clove leaf floret kosher sea fine coarse black white yellow red brown long grain packed softened melted cold warm hot room temperature halved peeled your favorite favourite".split(" "));
/** Words that turn it into a different food: coconut milk is not milk. */
const CHANGES = new Set("canned coconut almond soy oat rice peanut cashew sweet sour cream bell chili chilli jalapeno condensed evaporated sesame apple cottage goat blue feta cheddar parmesan mozzarella cauliflower powdered icing vegan plant chocolate vanilla garlic onion tomato lemon lime orange corn spring maple hot curry fish oyster ginger mustard turkey chicken beef pork veggie vegetable bone egg banana potato baking self rising bread cake ice butter protein".split(" "));
const singular = (w: string) => (w.length > 3 ? w.replace(/ies$/, "y").replace(/(oes|ches|shes|sses|xes)$/, (e) => e.slice(0, -2)).replace(/([^s])s$/, "$1").replace(/^leave$/, "leaf") : w);
const words = (s: string) => s.toLowerCase().normalize("NFKD").replace(/[\u0300-\u036f]/g, "").replace(/\([^)]*\)/g, " ").replace(/[^a-z]+/g, " ").trim().split(" ").filter(Boolean).map(singular);
/** Keeps the words that matter. "Black pepper" and "ground beef" keep theirs, because there the word does matter. */
const KEEP: [RegExp, string][] = [[/\bblack pepper|ground pepper|white pepper/, "pepper"], [/\bground (beef|turkey|pork|chicken|lamb)\b/, "minced-$1"], [/\b(beef|turkey|pork|chicken|lamb) mince\b/, "minced-$1"], [/\bblack bean/, "blackbean"], [/\bwhite bean/, "whitebean"], [/\bred pepper flake/, "chiliflake"], [/\bred pepper\b/, "bell pepper"], [/\bbrown sugar/, "brownsugar"], [/\bhot sauce/, "hotsauce"], [/\bwhite wine\b/, "whitewine"], [/\bred wine\b/, "redwine"], [/\bwhite chocolate\b/, "whitechocolate"], [/\b(?:garlic|onion|chili|chilli|curry) powder/, "$&"]];
export function core(name: string): string[] {
  let s = ` ${words(name).join(" ")} `;
  for (const [re, to] of KEEP) s = s.replace(re, to);
  const all = s.trim().split(" ").filter(Boolean), kept = all.filter((w) => !EXTRA.has(w));
  return kept.length ? kept : all;
}
export const coreKey = (name: string) => core(name).join(" ");
/** Same food? The main (last) word must match, and extra words may not turn it into something else. */
export function sameFood(a: string, b: string): boolean {
  const x = core(a), y = core(b);
  if (!x.length || !y.length || x.at(-1) !== y.at(-1)) return false;
  const [few, many] = x.length <= y.length ? [x, y] : [y, x];
  return few.every((w) => many.includes(w)) && many.every((w) => few.includes(w) || !CHANGES.has(w));
}
export const inPantry = (name: string, pantry: Grocery[]): Grocery | undefined => pantry.find((g) => !g.used && sameFood(name, g.name));

/** The foods in one ingredient line. Water is left out, and "salt and pepper" is two things. */
export function foodsIn(line: string): string[] {
  const n = foodName(line);
  if (/^(?:\w+ )?(?:water|ice|ice cubes?)$/.test(n) && !/coconut|rose|soda/.test(n)) return [];
  return /^(?:\w+ )?salt (?:and|&|\+) (?:\w+ )?pepper$/.test(n) ? ["salt", "pepper"] : [n];
}
export interface Fit { have: string[]; missing: string[] }
export function recipeFit(r: Recipe, pantry: Grocery[]): Fit {
  const all = [...new Set(r.ingredients.flatMap((i) => foodsIn(i.text)))];
  const have = all.filter((n) => inPantry(n, pantry));
  return { have, missing: all.filter((n) => !have.includes(n)) };
}

const UNIT: Record<string, string> = { cups: "cup", c: "cup", tablespoon: "tbsp", tablespoons: "tbsp", tbsps: "tbsp", tbs: "tbsp", teaspoon: "tsp", teaspoons: "tsp", tsps: "tsp", gram: "g", grams: "g", ounce: "oz", ounces: "oz", pound: "lb", pounds: "lb", lbs: "lb", liter: "l", liters: "l", litre: "l", litres: "l", large: "", medium: "", small: "" };
const unitOf = (u: string) => UNIT[u] ?? (u.length > 3 ? u.replace(/s$/, "") : u);
/** Units we can safely turn into each other. Weight and volume never mix, because a cup of flour and a cup of milk weigh different amounts. */
const SIZE: Record<string, ["weight" | "volume" | "count", number]> = { "": ["count", 1], mg: ["weight", 0.001], g: ["weight", 1], kg: ["weight", 1000], oz: ["weight", 28.35], lb: ["weight", 453.6], ml: ["volume", 1], l: ["volume", 1000], tsp: ["volume", 4.93], tbsp: ["volume", 14.79], cup: ["volume", 236.6], "fl oz": ["volume", 29.57] };
/** Amounts of one food, added up unit by unit. Units that can't be compared stay apart, because joining them would be a guess. */
export class Sum {
  private units = new Map<string, number>();
  private vague = false;
  add(line: string, times: number): void {
    const a = readAmount(line);
    if (a) this.put(unitOf(a.unit), (a.to ?? a.from) * times); else this.vague = true;
  }
  put(unit: string, n: number): void { if (n > 0) this.units.set(unit, (this.units.get(unit) ?? 0) + n); }
  text(): string {
    const parts = [...this.units].map(([u, n]) => `${niceNumber(n, u)}${u ? ` ${u}${n > 1 && (u === "cup" || u.length > 3 && !u.includes(" ") || u === "can") ? "s" : ""}` : ""}`);
    return parts.length ? `${parts.join(" + ")}${this.vague ? " and a bit more" : ""}` : "";
  }
  /**
   * Takes away what's in the pantry. "enough": nothing to buy. "check": we can't compare the amounts, so you should look.
   * Otherwise the amount that's still missing.
   */
  minus(pantryAmount: string | undefined): "enough" | "check" | Sum {
    if (!pantryAmount?.trim()) return "enough";
    const have = readAmount(`${pantryAmount.trim()} x`);
    const size = have && SIZE[unitOf(have.unit)];
    if (!have || !size || (have.rest !== "x")) return "check";
    if (!this.units.size) return "enough";
    const mine = [...this.units].filter(([u]) => SIZE[u]?.[0] === size[0]);
    if (mine.length < this.units.size) return "check";
    const left = mine.reduce((n, [u, x]) => n + x * SIZE[u][1], 0) - have.from * size[1];
    if (left <= 0.02 * have.from * size[1]) return "enough";
    const out = new Sum();
    out.put(mine[0][0], left / SIZE[mine[0][0]][1]);
    return out;
  }
}
