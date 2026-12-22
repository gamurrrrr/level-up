/** Picks meal ideas and works out the shopping list. No guessing in secret: every score can be explained in words. */
import type { AvoidTag, GoalKind, Grocery, MealName, PlannedMeal, ShopItem } from "@/types/schema";
import { addDays, weekStart } from "@/utils/dates";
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

export interface Need { key: string; name: string; category: string; uses: string[]; grams: number }
/** Ingredients for the planned meals that you don't have at home. Meals you already ate are left out. */
export function shoppingNeeds(planned: PlannedMeal[], groceries: Grocery[]): Need[] {
  const out = new Map<string, Need>();
  for (const p of planned) {
    if (p.eatenAt) continue;
    for (const i of p.items) {
      const key = i.foodId?.startsWith("usda-") ? i.foodId.slice(5) : "";
      const b = BUY[key];
      if (b ? haveIngredient(key, groceries) : groceries.some((g) => atHome(g) && ((i.foodId && g.foodId === i.foodId) || clean(g.name) === clean(i.name)))) continue;
      const id = b ? key : i.foodId ?? clean(i.name).trim();
      const old = out.get(id) ?? { key: id, name: b?.name ?? i.name, category: b?.category ?? "Other", uses: [], grams: 0 };
      if (!old.uses.includes(p.name)) old.uses.push(p.name);
      old.grams += (i.servingGrams ?? 0) * i.qty;
      out.set(id, old);
    }
  }
  return [...out.values()].sort((a, b) => a.category.localeCompare(b.category) || a.name.localeCompare(b.name));
}
export interface ShopRow { id: string; name: string; category: string; note?: string; bought: boolean; mine: boolean; foodId?: string }
/** Plan needs and things you typed in yourself, as one list. */
export function shopRows(needs: Need[], saved: ShopItem[], week: string): ShopRow[] {
  const byKey = new Map(saved.filter((s) => s.week === week).map((s) => [s.id, s]));
  const auto = needs.flatMap((n): ShopRow[] => {
    const s = byKey.get(shopId(week, n.key));
    return s?.state === "skip" ? [] : [{ id: shopId(week, n.key), name: n.name, category: n.category, note: `For ${n.uses.join(", ")}${n.grams >= 20 ? `. About ${Math.round(n.grams / 10) * 10} g${n.key.endsWith("-cooked") ? " once cooked" : ""}` : ""}`, bought: s?.state === "bought", mine: false, ...(BUY[n.key] ? { foodId: `usda-${n.key}` } : {}) }];
  });
  const mine = saved.filter((s) => !s.week && s.state !== "skip").map((s): ShopRow => ({ id: s.id, name: s.name, category: s.category, bought: s.state === "bought", mine: true, ...(s.foodId ? { foodId: s.foodId } : {}) }));
  return [...auto, ...mine].sort((a, b) => a.category.localeCompare(b.category) || a.name.localeCompare(b.name));
}
export const shopId = (week: string, key: string) => `${week}:${key}`;

/** A dinner (or other meal) for each empty day. Uses what you have first, and doesn't repeat within the week if it can. */
export function suggestWeek(days: string[], meal: MealName, planned: PlannedMeal[], matches: Match[]): { date: string; idea: Idea }[] {
  const used = new Set(planned.map((p) => p.ideaId));
  const fresh = [...matches.filter((m) => !used.has(m.idea.id)), ...matches.filter((m) => used.has(m.idea.id))];
  if (!fresh.length) return [];
  return days.filter((d) => !planned.some((p) => p.date === d && p.meal === meal)).map((date, n) => ({ date, idea: fresh[n % fresh.length].idea }));
}
export const weekDays = (start: string): string[] => Array.from({ length: 7 }, (_, i) => addDays(weekStart(start), i));
