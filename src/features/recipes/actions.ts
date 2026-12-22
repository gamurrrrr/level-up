import { db } from "@/database/db";
import type { MealName, PlannedMeal, Recipe } from "@/types/schema";
import type { DraftItem } from "@/services/nutrition/logic";
import { uid } from "@/utils/misc";
import { planMeals } from "../meals/actions";
import { ideaItems } from "../meals/ideas";
import type { Slot } from "./period";
import type { RecipeDraft } from "./read";

/** What one plate adds to the diary. Unknown nutrition stays unknown. */
export const recipeItem = (r: Recipe): DraftItem => ({ ...r.nutrition, name: r.name, qty: 1, servingLabel: "1 serving", estimated: true });

/** A first guess at when you'd eat it, from its name. You can change it on the check screen. */
export function guessMeals(name: string): MealName[] {
  if (/\b(oats?|oatmeal|pancakes?|waffles?|granola|breakfast|french toast|omelette?|bagels?|muffins?)\b/i.test(name)) return ["breakfast"];
  if (/\b(cookies?|brownies?|bites?|balls?|bars?|dip|smoothie|shake|snacks?|cake|ice cream|popcorn|latte|mousse|pudding)\b/i.test(name)) return ["snacks"];
  return ["lunch", "dinner"];
}
export function draftToRecipe(d: RecipeDraft): Recipe {
  const now = Date.now();
  const { how: _how, left: _left, ...keep } = d;
  return { ...keep, id: uid(), meals: guessMeals(d.name), favourite: false, createdAt: now, updatedAt: now };
}
export const planRecipe = (r: Recipe, date: string, meal: MealName) => planMeals([{ date, meal, name: r.name, recipeId: r.id, items: [recipeItem(r)] }]);
export const savePeriod = (slots: Slot[]) => planMeals(slots.map((s): Omit<PlannedMeal, "id" | "createdAt"> => (s.pick.kind === "recipe"
  ? { date: s.date, meal: s.meal, name: s.pick.recipe.name, recipeId: s.pick.recipe.id, scale: s.scale, items: [recipeItem(s.pick.recipe)] }
  : { date: s.date, meal: s.meal, name: s.pick.idea.name, ideaId: s.pick.idea.id, scale: s.scale, items: ideaItems(s.pick.idea) })));
export async function deleteRecipe(r: Recipe): Promise<void> { await db.recipes.delete(r.id); }
