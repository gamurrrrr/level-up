/** The sums behind adding, moving, copying and removing several planned meals at once. Nothing here saves anything. */
import type { MealName, PlannedMeal } from "@/types/schema";
import type { DraftItem } from "@/services/nutrition/logic";
import { MEALS } from "@/types/schema";
import { addDays, daysBetween } from "@/utils/dates";
import { KEEPS_DAYS } from "../recipes/period";

/** One ticked meal, with the time of day it was ticked for. */
export interface Choice { key: string; name: string; meal: MealName; items: DraftItem[]; ideaId?: string; recipeId?: string; servings?: number | null }
export type NewMeal = Omit<PlannedMeal, "id" | "createdAt">;

/**
 * Puts the ticked meals on the ticked days.
 * "turns": each day gets one breakfast, one lunch and so on, going round the ticked ones. Extra meals double up, so none is dropped.
 * "all": every ticked meal goes on every ticked day.
 * leftovers: a recipe that serves several is cooked once, and its next days (3 at most) are leftovers, so you don't buy the food twice.
 */
export function layOut(choices: Choice[], dates: string[], how: "turns" | "all", leftovers: boolean): NewMeal[] {
  const days = [...dates].sort();
  if (!days.length) return [];
  const spots = MEALS.flatMap((meal) => {
    const mine = choices.filter((c) => c.meal === meal);
    if (!mine.length) return [];
    return how === "all" ? days.flatMap((date) => mine.map((c) => ({ date, c }))) : Array.from({ length: Math.max(days.length, mine.length) }, (_, i) => ({ date: days[i % days.length], c: mine[i % mine.length] }));
  }).sort((a, b) => a.date.localeCompare(b.date));
  const pots = new Map<string, { date: string; left: number }>();
  return spots.map(({ date, c }) => {
    const row: NewMeal = { date, meal: c.meal, name: c.name, items: c.items, ...(c.ideaId ? { ideaId: c.ideaId } : {}), ...(c.recipeId ? { recipeId: c.recipeId } : {}) };
    if (!leftovers || !c.recipeId || !c.servings) return row;
    const pot = pots.get(c.recipeId);
    if (pot && pot.left >= 1 && daysBetween(pot.date, date) <= KEEPS_DAYS) { pot.left--; return { ...row, scale: 0 }; }
    pots.set(c.recipeId, { date, left: c.servings - 1 });
    return row;
  });
}

const dish = (p: PlannedMeal) => p.recipeId ?? p.ideaId ?? p.name;
const cookedFor = (l: PlannedMeal, rows: PlannedMeal[]) => rows.find((c) => { const gap = daysBetween(c.date, l.date); return c.scale !== 0 && dish(c) === dish(l) && gap >= 0 && gap <= KEEPS_DAYS; });
/**
 * Leftovers need a cooking day. When a change takes that day away, the first leftover day becomes the new cooking day,
 * so its food is back on the shopping list. Leftovers that the change didn't touch stay as they are.
 */
export function mendLeftovers(before: PlannedMeal[], after: PlannedMeal[]): PlannedMeal[] {
  const out = [...after].sort((a, b) => a.date.localeCompare(b.date) || a.createdAt - b.createdAt);
  for (const [i, p] of out.entries()) {
    if (p.scale !== 0 || p.eatenAt || cookedFor(p, out)) continue;
    const old = before.find((b) => b.id === p.id), cook = old && cookedFor(old, before);
    if (!cook) continue;
    const { scale: _none, ...rest } = p;
    out[i] = cook.scale === undefined ? rest : { ...rest, scale: cook.scale };
  }
  return out;
}

export interface Target { dates: string[]; keepGaps: boolean; meal: MealName | null }
/** Where each meal lands. keepGaps: the earliest one goes on the chosen day and the rest keep their distance from it. */
export function landOn(rows: PlannedMeal[], to: Target): { from: PlannedMeal; date: string; meal: MealName }[] {
  const first = rows.map((r) => r.date).sort()[0];
  return [...to.dates].sort().flatMap((start) => rows.map((from) => ({ from, date: to.keepGaps ? addDays(start, daysBetween(first, from.date)) : start, meal: to.meal ?? from.meal })));
}
/** Copies are new, uneaten meals. A copied leftover stays a leftover only if its cooking day was copied along with it. */
export function copiesOf(rows: PlannedMeal[], to: Target): NewMeal[] {
  return [...to.dates].sort().flatMap((start) => {
    const landed = landOn(rows, { ...to, dates: [start] });
    const made = landed.map(({ from, date, meal }): PlannedMeal => ({ ...from, date, meal }));
    return made.map((p): NewMeal => {
      const { id: _id, createdAt: _at, eatenAt: _eaten, scale, ...rest } = p;
      return scale === undefined || (scale === 0 && !cookedFor(p, made)) ? rest : { ...rest, scale };
    });
  });
}
