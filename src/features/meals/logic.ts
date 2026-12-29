/** Picks meal ideas and works out the shopping list. No guessing in secret: every score can be explained in words. */
import type { AvoidTag, Food, GoalKind, Grocery, MealName, PlannedMeal, Recipe, ShopItem } from "@/types/schema";
import { addDays, weekStart } from "@/utils/dates";
import { guessCategory } from "@/services/walmart/importList";
import { coreKey, foodsIn, inPantry, Sum } from "../recipes/match";
import { COMMON_FOODS } from "@/services/nutrition/common";
import type { DraftItem } from "@/services/nutrition/logic";
import { BUY, IDEAS, ideaTags, ideaTotals, type Idea } from "./ideas";

const clean = (s: string) => ` ${s.toLowerCase().normalize("NFKD").replace(/[^a-z ]/g, " ").split(/\s+/).filter(Boolean).join(" ")} `;
/** "chicken breast" also finds "chicken breasts". Whole words only, so "rice" never matches "price". */
const has = (text: string, phrase: string) => text.includes(` ${phrase} `) || text.includes(` ${phrase}s `) || text.includes(` ${phrase}es `);
export const atHome = (g: Grocery): boolean => !g.used;

/** Is this grocery the ingredient? Matches by linked food first, then by name. */
export function isIngredient(g: Pick<Grocery, "name" | "foodId">, key: string): boolean {
  if (g.foodId === `usda-${key}`) return true;
  const b = BUY[key], t = clean(g.name);
  return b.words.some((w) => has(t, w)) && !(b.not ?? []).some((w) => has(t, w));
}
export const haveIngredient = (key: string, groceries: Grocery[]): Grocery | undefined => groceries.find((g) => atHome(g) && isIngredient(g, key));

/** Cupboard basics that shouldn't hide a meal just because they aren't on your list. They still go on the shopping list. */
const BASICS = new Set(["olive-oil", "honey"]);
export interface Match { idea: Idea; have: string[]; missing: string[]; reasons: string[]; score: number }

export function matchIdeas(groceries: Grocery[], opts: { meal?: MealName; avoid: AvoidTag[]; goal: GoalKind | null }): Match[] {
  return IDEAS.filter((i) => (!opts.meal || i.meals.includes(opts.meal)) && !opts.avoid.some((a) => ideaTags(i).has(a))).map((idea) => {
    const keys = idea.items.map(([k]) => k);
    const have = keys.filter((k) => haveIngredient(k, groceries)), missing = keys.filter((k) => !have.includes(k));
    const main = keys.filter((k) => !BASICS.has(k));
    const fit = goalFit(idea, opts.goal);
    const share = main.length ? main.filter((k) => have.includes(k)).length / main.length : 0;
    return { idea, have, missing, reasons: fit.reasons, score: share * 10 + fit.score };
  }).sort((a, b) => b.score - a.score || a.idea.minutes - b.idea.minutes);
}
/** What makes a meal suit a goal. Low calories are never a plus on their own. */
export function goalFit(idea: Idea, goal: GoalKind | null): { score: number; reasons: string[] } {
  const n = ideaTotals(idea), snack = idea.meals[0] === "snacks";
  const reasons: string[] = [];
  let score = 0;
  if (n.protein >= (snack ? 12 : 25)) { score += goal ? 1.5 : 0.5; reasons.push("High protein"); }
  if (n.fibre >= (snack ? 5 : 8)) { score += goal === "lose" || goal === "maintain" ? 1.5 : 0.5; reasons.push("Lots of fibre"); }
  if (goal === "muscle" && n.carbs >= (snack ? 25 : 45)) { score += 1; reasons.push("Carbs for training"); }
  if (idea.minutes <= 10) reasons.push("Quick");
  return { score, reasons };
}

export interface Need { key: string; name: string; category: string; uses: string[]; sum: Sum }
export interface AtHome { name: string; as: string; uses: string[]; need: string; check: boolean }
const COMMON_BY_NAME = new Map(COMMON_FOODS.map((f) => [f.name.toLowerCase(), f]));
/**
 * What goes into one plate of a food mix from My foods. Amounts are read from the ingredient's name, like "Mushrooms (60 g)".
 * An ingredient without an amount we can read is still listed, just without a number.
 */
export function mixParts(mix: Food): { name: string; unit: string; n: number; known?: Food }[] {
  const per = 1 / (mix.recipe?.servings ?? 1);
  return (mix.recipe?.items ?? []).filter((i) => i.qty > 0).flatMap((i) => {
    const known = COMMON_BY_NAME.get(i.name.toLowerCase());
    if (known) return [{ name: known.name, unit: "g", n: i.qty * per, known }];
    const inside = i.name.match(/\(([^)]*)\)/)?.[1] ?? "", bare = i.name.replace(/\([^)]*\)/g, " ").replace(/\s+/g, " ").trim();
    const cooked = /, cooked\b/i.test(bare), name = bare.replace(/,? (?:baked|cooked)$/i, "").replace(/^(?:raw|roasted) /i, "").replace(/^./, (c) => c.toUpperCase());
    const count = inside.match(/^(\d+)\s*(?:,|$)/), size = inside.match(/(\d+\/\d+|\d+(?:\.\d+)?)\s*(g|ml|tbsp|tsp|cup)s?\b/i);
    const [a, b] = (count?.[1] ?? size?.[1] ?? "0").split("/").map(Number);
    const n = (a / (b || 1)) * i.qty * per, unit = count ? "" : `${(size?.[2] ?? "g").toLowerCase()}${cooked ? " once cooked" : ""}`;
    // The app's own meals group small things, like "Lemon juice, cilantro and spices". Split those into things you can buy.
    if (!n && mix.id.startsWith("gift-")) return name.replace(/ for the .*$/, "").split(/, | and /).filter((x) => !/^(spices|herbs)$/i.test(x)).map((x) => ({ name: x[0].toUpperCase() + x.slice(1), unit: "g", n: 0 }));
    return [{ name, unit, n }];
  });
}
/**
 * What the planned meals need, minus your pantry.
 * Skipped: meals you already ate, and leftovers (their food was counted on the cooking day).
 */
export function shoppingPlan(planned: PlannedMeal[], groceries: Grocery[], recipes: Recipe[] = [], foods: Food[] = []): { needs: Need[]; home: AtHome[] } {
  const mixes = new Map(foods.filter((f) => f.recipe?.items.length).map((f) => [f.id, f]));
  const all = new Map<string, Need & { pantry?: Grocery | undefined }>();
  const want = (key: string, name: string, category: string, meal: string, pantry: Grocery | undefined) => {
    // "Milk" from an idea and "milk" from a recipe belong on one line.
    const id = [...all.values()].find((n) => coreKey(n.name) === coreKey(name))?.key ?? key;
    const n = all.get(id) ?? { key: id, name, category, uses: [], sum: new Sum(), pantry };
    if (!n.uses.includes(meal)) n.uses.push(meal);
    n.pantry ??= pantry;
    all.set(id, n);
    return n.sum;
  };
  const buy = (i: Pick<DraftItem, "name" | "foodId" | "servingGrams" | "qty">, meal: string, times: number) => {
    const key = i.foodId?.startsWith("usda-") ? i.foodId.slice(5) : "", b = BUY[key];
    const g = b ? haveIngredient(key, groceries) : groceries.find((x) => atHome(x) && ((i.foodId && x.foodId === i.foodId) || clean(x.name) === clean(i.name)));
    want(b ? key : i.foodId ?? clean(i.name).trim(), b?.name ?? i.name, b?.category ?? "Other", meal, g).put(key.endsWith("-cooked") ? "g once cooked" : "g", Math.round((i.servingGrams ?? 0) * i.qty * times));
  };
  for (const p of planned) {
    const times = p.scale ?? 1;
    if (p.eatenAt || !times) continue;
    if (p.recipeId) {
      for (const line of recipes.find((r) => r.id === p.recipeId)?.ingredients ?? []) for (const food of foodsIn(line.text)) want(coreKey(food), food[0].toUpperCase() + food.slice(1), guessCategory(food), p.name, inPantry(food, groceries)).add(line.text, times);
      continue;
    }
    for (const i of p.items) {
      const mix = i.foodId ? mixes.get(i.foodId) : undefined;
      if (!mix) { buy(i, p.name, times); continue; }
      for (const part of mixParts(mix)) {
        if (part.known) buy({ name: part.known.name, foodId: part.known.id, qty: part.n * i.qty, ...(part.known.servingGrams ? { servingGrams: part.known.servingGrams } : {}) }, p.name, times);
        else want(coreKey(part.name), part.name, guessCategory(part.name), p.name, inPantry(part.name, groceries)).put(part.unit, part.n * i.qty * times);
      }
    }
  }
  const needs: Need[] = [], home: AtHome[] = [];
  for (const { pantry, ...n } of all.values()) {
    if (!pantry) { needs.push(n); continue; }
    // A bare number on an imported receipt means packs, not pieces, so only trust one you typed yourself.
    const packs = pantry.origin !== "manual" && /^\s*\d+\s*$/.test(pantry.quantity ?? "");
    const left = packs ? "check" : n.sum.minus(pantry.quantity);
    if (typeof left === "string") home.push({ name: n.name, as: pantry.name, uses: n.uses, need: n.sum.text(), check: left === "check" });
    else needs.push({ ...n, sum: left });
  }
  const sort = (a: { name: string }, b: { name: string }) => a.name.localeCompare(b.name);
  return { needs: needs.sort((a, b) => a.category.localeCompare(b.category) || sort(a, b)), home: home.sort((a, b) => Number(b.check) - Number(a.check) || sort(a, b)) };
}
export const shoppingNeeds = (planned: PlannedMeal[], groceries: Grocery[], recipes: Recipe[] = [], foods: Food[] = []): Need[] => shoppingPlan(planned, groceries, recipes, foods).needs;
export interface ShopRow { id: string; name: string; category: string; amount?: string; note?: string; bought: boolean; mine: boolean; foodId?: string; total?: string; extra?: boolean }
/**
 * Plan needs and things you typed in yourself, as one list. It is worked out again every time the plan changes.
 * all: what the whole week needs, with eaten meals and the pantry left in. A tick remembers that amount, so if you plan more later,
 * the item comes back with only what is still missing. Bought things that the plan no longer needs stay visible.
 */
export function shopRows(needs: Need[], saved: ShopItem[], week: string, all: Need[] = needs): ShopRow[] {
  const mineToo = saved.filter((s) => s.week === week);
  const savedFor = (n: Need) => mineToo.find((s) => s.id === shopId(week, n.key)) ?? mineToo.find((s) => coreKey(s.name) === coreKey(n.name));
  const auto = needs.flatMap((n): ShopRow[] => {
    const s = savedFor(n), sum = all.find((a) => a.key === n.key || coreKey(a.name) === coreKey(n.name))?.sum ?? n.sum, total = sum.text();
    if (s?.state === "skip") return [];
    const row: ShopRow = { id: s?.id ?? shopId(week, n.key), name: n.name, category: n.category, amount: n.sum.text(), total, note: `For ${n.uses.join(", ")}`, bought: s?.state === "bought", mine: false, ...(BUY[n.key] ? { foodId: `usda-${n.key}` } : {}) };
    if (!row.bought || !s?.amount || s.amount === total) return [row];
    const more = sum.minus(s.amount);
    if (more === "enough") return [row];
    return [{ ...row, bought: false, ...(more === "check" ? {} : { amount: `${more.text()} more` }), note: `You ticked ${s.amount}, and your plan needs ${total || "more"} now` }];
  });
  const known = new Set(all.flatMap((n) => { const s = savedFor(n); return s ? [s.id] : []; }));
  const extra = mineToo.filter((s) => s.state === "bought" && !known.has(s.id)).map((s): ShopRow => ({ id: s.id, name: s.name, category: s.category, bought: true, mine: false, extra: true, note: "You bought this, but your plan doesn't need it now", ...(s.foodId ? { foodId: s.foodId } : {}) }));
  const mine = saved.filter((s) => !s.week && s.state !== "skip").map((s): ShopRow => ({ id: s.id, name: s.name, category: s.category, bought: s.state === "bought", mine: true, ...(s.foodId ? { foodId: s.foodId } : {}) }));
  return [...auto, ...extra, ...mine].sort((a, b) => a.category.localeCompare(b.category) || a.name.localeCompare(b.name));
}
/** Plan items you took off this week's list that the plan still needs. */
export const hiddenRows = (needs: Need[], saved: ShopItem[], week: string): ShopItem[] => saved.filter((s) => s.week === week && s.state === "skip" && needs.some((n) => s.id === shopId(week, n.key) || coreKey(s.name) === coreKey(n.name)));
export const shopId = (week: string, key: string) => `${week}:${key}`;

/** A dinner (or other meal) for each empty day. Uses what you have first, and doesn't repeat within the week if it can. */
export function suggestWeek(days: string[], meal: MealName, planned: PlannedMeal[], matches: Match[]): { date: string; idea: Idea }[] {
  const used = new Set(planned.map((p) => p.ideaId));
  const fresh = [...matches.filter((m) => !used.has(m.idea.id)), ...matches.filter((m) => used.has(m.idea.id))];
  if (!fresh.length) return [];
  return days.filter((d) => !planned.some((p) => p.date === d && p.meal === meal)).map((date, n) => ({ date, idea: fresh[n % fresh.length].idea }));
}
export const weekDays = (start: string): string[] => Array.from({ length: 7 }, (_, i) => addDays(weekStart(start), i));
