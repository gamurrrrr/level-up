import { db } from "@/database/db";
import type { DiaryEntry, Food, Grocery, MealName, PlannedMeal } from "@/types/schema";
import type { DraftItem } from "@/services/nutrition/logic";
import { COMMON_FOODS, type CommonFood } from "@/services/nutrition/common";
import { uid } from "@/utils/misc";
import { midDay, toDay } from "@/utils/dates";
import { toast } from "@/store/ui";

export const MEAL_LABEL: Record<MealName, string> = { breakfast: "Breakfast", lunch: "Lunch", dinner: "Dinner", snacks: "Snacks" };
export const mealNow = (h = new Date().getHours()): MealName => (h < 11 ? "breakfast" : h < 15 ? "lunch" : h < 17 ? "snacks" : h < 22 ? "dinner" : "snacks");
export const asMeal = (s: string | null): MealName => (s && s in MEAL_LABEL ? (s as MealName) : mealNow());

/**
 * Adds confirmed food to a day. Today or earlier goes in the diary. You can't have eaten something on a day that hasn't come yet,
 * so a future day goes on the meal plan, which the diary and the shopping list both read. A name keeps the foods together as one meal.
 */
export async function logItems(items: DraftItem[], date: string, meal: MealName, name?: string): Promise<void> {
  const now = Date.now();
  if (date > toDay()) {
    const groups = name ? [{ name, items }] : items.map((i) => ({ name: i.name, items: [i] }));
    const made: PlannedMeal[] = groups.map((g, n) => ({ ...g, id: uid(), date, meal, createdAt: now + n }));
    await db.plannedMeals.bulkAdd(made);
    toast(`${made.length === 1 ? made[0].name : `${made.length} foods`} planned for ${midDay(date)}`, () => void db.plannedMeals.bulkDelete(made.map((m) => m.id)));
    return;
  }
  const rows: DiaryEntry[] = items.map((i, n) => ({ ...i, id: uid(), date, meal, createdAt: now + n }));
  await db.diary.bulkAdd(rows);
  toast(rows.length === 1 ? `${rows[0].name} added` : `${rows.length} foods added`, () => void db.diary.bulkDelete(rows.map((r) => r.id)));
}
/** Remembers a food, so it shows in Recent and works offline next time. */
export async function rememberFood(f: Food): Promise<void> {
  await db.transaction("rw", db.foods, async () => {
    const old = await db.foods.get(f.id);
    const { aliases: _a, ...clean } = f as CommonFood;
    await db.foods.put({ ...clean, ...(old?.favourite !== undefined ? { favourite: old.favourite } : {}), lastUsed: Date.now(), uses: (old?.uses ?? 0) + 1 });
  });
}
export async function setFavourite(f: Food, favourite: boolean): Promise<void> {
  const { aliases: _a, ...clean } = f as CommonFood;
  await db.foods.put({ ...((await db.foods.get(f.id)) ?? clean), favourite });
}
/** Your saved foods first, then the built-in ones you have not used yet. Built-in ones keep their search words. */
export async function knownFoods(): Promise<CommonFood[]> {
  const mine = await db.foods.toArray();
  const ids = new Set(mine.map((f) => f.id));
  const words = new Map(COMMON_FOODS.map((f) => [f.id, f.aliases]));
  return [...mine.map((f) => ({ ...f, aliases: words.get(f.id) ?? [] })), ...COMMON_FOODS.filter((f) => !ids.has(f.id))];
}
/** A grocery with known nutrition can be logged like a food. You still choose when you actually eat it. */
export const groceryFood = (g: Grocery): Food | null => g.nutrition ? { ...g.nutrition, id: g.foodId ?? `gro-${g.id}`, name: g.name, ...(g.brand ? { brand: g.brand } : {}), source: "custom", servingLabel: g.servingLabel ?? "1 serving", ...(g.servingGrams ? { servingGrams: g.servingGrams } : {}), updatedAt: g.createdAt } : null;
