/** Fills a stretch of days, like 14 days with 5 lunches and 13 dinners. You see it all before anything is saved. */
import type { MealName, PlannedMeal, Recipe } from "@/types/schema";
import { MEALS } from "@/types/schema";
import { addDays, daysBetween } from "@/utils/dates";
import type { Idea } from "../meals/ideas";

export type Pick = { kind: "recipe"; recipe: Recipe } | { kind: "idea"; idea: Idea };
export interface Slot { date: string; meal: MealName; pick: Pick; scale: number }
export interface Wish { start: string; days: number; counts: Record<MealName, number>; people: number; leftovers: boolean }
/** Cooked food keeps about 3 to 4 days in the fridge, so leftovers are planned for the next 3 days at most. */
export const KEEPS_DAYS = 3;
export const maxMeals = (meal: MealName, days: number) => (meal === "snacks" ? days * 2 : days);
export const pickId = (p: Pick) => (p.kind === "recipe" ? `r:${p.recipe.id}` : `i:${p.idea.id}`);

/** Spreads n meals evenly over the free days. */
export function spread(days: string[], n: number): string[] {
  if (!days.length) return [];
  const rounds = Math.ceil(n / days.length), out: string[] = [];
  for (let r = 0; r < rounds; r++) { const k = Math.min(days.length, n - r * days.length); for (let i = 0; i < k; i++) out.push(days[Math.floor((i * days.length) / k)]); }
  return out.sort();
}
/** How much of a recipe to make, in halves, for this many plates. */
export const cookScale = (plates: number, servings: number | null) => (servings ? Math.max(0.5, Math.ceil((plates / servings) * 2) / 2) : 1);

export function planPeriod(w: Wish, options: Record<MealName, Pick[]>, planned: PlannedMeal[]): Slot[] {
  const all = Array.from({ length: w.days }, (_, i) => addDays(w.start, i));
  const used = new Set<string>();
  return MEALS.flatMap((meal) => {
    // Things not used for another meal yet go first, so lunch and dinner differ when they can.
    const choices = [...options[meal].filter((p) => !used.has(pickId(p))), ...options[meal].filter((p) => used.has(pickId(p)))], free = meal === "snacks" ? all : all.filter((d) => !planned.some((p) => p.date === d && p.meal === meal));
    if (!choices.length) return [];
    const days = spread(free, Math.min(w.counts[meal], maxMeals(meal, free.length)));
    const out: Slot[] = [];
    for (let i = 0, next = 0; i < days.length; next++) {
      const pick = choices[next % choices.length];
      used.add(pickId(pick));
      const s = pick.kind === "recipe" ? pick.recipe.servings : null;
      let run = 1;
      while (w.leftovers && s && i + run < days.length && (run + 1) * w.people <= s && daysBetween(days[i], days[i + run]) <= KEEPS_DAYS) run++;
      for (let k = 0; k < run; k++) out.push({ date: days[i + k], meal, pick, scale: k ? 0 : pick.kind === "recipe" ? cookScale(run * w.people, s) : w.people });
      i += run;
    }
    return out;
  });
}
/** Swapping one meal: it gets cooked fresh. If it was the cooking day, its leftover days become the new meal too. */
export function swapSlot(slots: Slot[], at: number, pick: Pick, people: number): Slot[] {
  const old = slots[at];
  const group = [at];
  if (old.scale) for (let k = at + 1; k < slots.length && slots[k].meal === old.meal && !slots[k].scale && pickId(slots[k].pick) === pickId(old.pick); k++) group.push(k);
  const s = pick.kind === "recipe" ? pick.recipe.servings : null;
  const covers = s ? Math.max(1, Math.floor(s / people)) : 1;
  return slots.map((x, i) => {
    const g = group.indexOf(i);
    if (g < 0) return x;
    const first = g % covers === 0, left = Math.min(covers, group.length - g);
    return { ...x, pick, scale: !first ? 0 : pick.kind === "recipe" ? cookScale(left * people, s) : people };
  });
}
