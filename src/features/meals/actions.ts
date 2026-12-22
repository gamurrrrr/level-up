import { db } from "@/database/db";
import type { MealName, PlannedMeal } from "@/types/schema";
import type { DraftItem } from "@/services/nutrition/logic";
import { guessCategory } from "@/services/walmart/importList";
import { logItems } from "../nutrition/actions";
import { toDay } from "@/utils/dates";
import { plural, uid } from "@/utils/misc";
import { toast } from "@/store/ui";
import { ideaItems, type Idea } from "./ideas";
import type { ShopRow } from "./logic";

export async function planMeals(rows: { date: string; meal: MealName; name: string; ideaId?: string; recipeId?: string; scale?: number; items: DraftItem[] }[]): Promise<void> {
  const now = Date.now();
  const made: PlannedMeal[] = rows.map((r, n) => ({ ...r, id: uid(), createdAt: now + n }));
  await db.plannedMeals.bulkAdd(made);
  toast(made.length === 1 ? `${made[0].name} planned` : `${plural(made.length, "meal")} planned`, () => void db.plannedMeals.bulkDelete(made.map((m) => m.id)));
}
export const planIdea = (idea: Idea, date: string, meal: MealName) => planMeals([{ date, meal, name: idea.name, ideaId: idea.id, items: ideaItems(idea) }]);

/** Copies a planned meal into the food diary. Only ever runs from a button. */
export async function atePlanned(p: PlannedMeal): Promise<void> {
  if (p.items.length) await logItems(p.items, p.date, p.meal);
  await db.plannedMeals.update(p.id, { eatenAt: Date.now() });
}
export async function tickRow(r: ShopRow, week: string, state: "todo" | "bought" | "skip"): Promise<void> {
  const old = await db.shopItems.get(r.id);
  await db.shopItems.put({ ...(old ?? { id: r.id, name: r.name, category: r.category, ...(r.mine ? {} : { week }), createdAt: Date.now(), ...(r.foodId ? { foodId: r.foodId } : {}) }), state });
}
export const addShop = (name: string) => db.shopItems.add({ id: uid(), name: name.trim(), category: guessCategory(name), state: "todo", createdAt: Date.now() });

/** Moves ticked items into Groceries, so they count as "at home". An old used-up grocery is refilled instead of doubled. */
export async function putAway(rows: ShopRow[]): Promise<void> {
  const today = toDay(), now = Date.now();
  await db.transaction("rw", db.groceries, db.shopItems, async () => {
    const have = await db.groceries.toArray();
    for (const [n, r] of rows.entries()) {
      const old = have.find((g) => g.name.toLowerCase() === r.name.toLowerCase());
      if (old) await db.groceries.put({ ...old, used: undefined, quantity: undefined, purchaseDate: today });
      else await db.groceries.add({ id: uid(), name: r.name, category: r.category, regular: false, origin: "manual", purchaseDate: today, createdAt: now + n, ...(r.foodId ? { foodId: r.foodId } : {}) });
    }
    await db.shopItems.bulkDelete(rows.map((r) => r.id));
  });
  toast(`${plural(rows.length, "item")} moved to your groceries`);
}
