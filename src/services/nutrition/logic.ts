/** Adding up food. A missing value stays "unknown"; it is never quietly turned into zero. */
import type { DiaryEntry, Food, Nutrients } from "@/types/schema";

export const NUTRIENTS = ["kcal", "protein", "carbs", "fat", "fibre"] as const;
export type NutrientKey = (typeof NUTRIENTS)[number];
export const NUTRIENT_LABEL: Record<NutrientKey, string> = { kcal: "Calories", protein: "Protein", carbs: "Carbs", fat: "Fat", fibre: "Fibre" };
export const EMPTY: Nutrients = { kcal: null, protein: null, carbs: null, fat: null, fibre: null };

export const pickNutrients = (x: Nutrients): Nutrients => ({ kcal: x.kcal, protein: x.protein, carbs: x.carbs, fat: x.fat, fibre: x.fibre });
export const scale = (n: Nutrients, by: number): Nutrients => {
  const f = (v: number | null) => (v === null ? null : Math.round(v * by * 10) / 10);
  return { kcal: f(n.kcal), protein: f(n.protein), carbs: f(n.carbs), fat: f(n.fat), fibre: f(n.fibre) };
};
export interface Totals { sum: Record<NutrientKey, number>; unknown: Record<NutrientKey, number> }
export function totals(items: (Nutrients & { qty: number })[]): Totals {
  const t: Totals = { sum: { kcal: 0, protein: 0, carbs: 0, fat: 0, fibre: 0 }, unknown: { kcal: 0, protein: 0, carbs: 0, fat: 0, fibre: 0 } };
  for (const i of items) for (const k of NUTRIENTS) { const v = i[k]; if (v === null) t.unknown[k]++; else t.sum[k] += v * i.qty; }
  return t;
}
export type DraftItem = Omit<DiaryEntry, "id" | "date" | "meal" | "planId" | "createdAt">;
export const foodToDraft = (f: Food, qty = 1): DraftItem => ({
  ...pickNutrients(f), foodId: f.id, name: f.name, qty, servingLabel: f.servingLabel,
  ...(f.brand ? { brand: f.brand } : {}), ...(f.servingGrams ? { servingGrams: f.servingGrams } : {}),
});
/** Nutrition for one serving of a recipe. If any ingredient is missing a value, so is the total. */
export function recipePerServing(items: { qty: number; food: Nutrients }[], servings: number): Nutrients {
  const t = totals(items.map((i) => ({ ...i.food, qty: i.qty })));
  const f = (k: NutrientKey) => (t.unknown[k] ? null : Math.round((t.sum[k] / servings) * 10) / 10);
  return { kcal: f("kcal"), protein: f("protein"), carbs: f("carbs"), fat: f("fat"), fibre: f("fibre") };
}
