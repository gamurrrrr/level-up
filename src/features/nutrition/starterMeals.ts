/**
 * Ready-made meals, added once to My foods as food mixes. Amounts are for one plate and are estimates.
 * Each ingredient is stored per portion shown in its name, so it can be changed in the app.
 */
import { db, getSettings } from "@/database/db";
import type { Food, Nutrients } from "@/types/schema";
import { recipePerServing } from "@/services/nutrition/logic";

type Part = [name: string, kcal: number, protein: number, carbs: number, fat: number, fibre: number];
const TORTILLA: Part = ["Dempster's large whole wheat tortilla (1)", 170, 5, 28, 4, 3]; // label
const CHICKEN: Part = ["Extra lean ground chicken (125 g raw)", 175, 22.5, 0, 8.8, 0]; // Maple Leaf Prime label
const CHEESE: Part = ["Great Value light Tex Mex cheese (30 g)", 90, 8, 1, 6, 0]; // label
const OIL: Part = ["Cooking oil (1 tsp)", 40, 0, 0, 4.5, 0];
const GREENS: Part = ["Spring mix (1 big handful, 30 g)", 7, 0.6, 1.1, 0.1, 0.6];
const DRESSING: Part = ["Balsamic vinaigrette (1 tbsp)", 60, 0.1, 2, 5, 0]; // Renee's label
const DIP: Part[] = [["Honey (1 tsp)", 21, 0, 5.8, 0, 0], ["Lemon juice, cilantro and spices", 5, 0.2, 1.2, 0, 0.3]];
const YOGURT: Part = ["Zero fat plain Greek yogurt (60 g)", 35, 6.1, 2.2, 0.2, 0];
const STIR_FRY: Part[] = [["Bell pepper (60 g)", 16, 0.6, 3.6, 0.2, 1.3], ["Mushrooms (60 g)", 13, 1.9, 2, 0.2, 0.6], ["Onion (40 g)", 16, 0.5, 3.7, 0.1, 0.7], OIL];
const PLATE: Part[] = [["Sweet potato, baked (150 g)", 135, 3, 31, 0.3, 5], ...STIR_FRY, GREENS, DRESSING];

const MEALS: { id: string; name: string; parts: Part[] }[] = [
  { id: "gift-quesadilla", name: "Chicken quesadilla with spring mix and yogurt dip", parts: [TORTILLA, CHICKEN, CHEESE, ["Mushrooms (50 g)", 11, 1.6, 1.6, 0.1, 0.5], ["Bell pepper (50 g)", 13, 0.5, 3, 0.2, 1.1], OIL, GREENS, YOGURT, ...DIP] },
  { id: "gift-drumsticks", name: "2 chicken drumsticks, sweet potato, stir fry and salad", parts: [["Roasted drumsticks with skin (2, about 150 g meat)", 286, 35.2, 0, 15.4, 0], ...PLATE] },
  { id: "gift-thigh", name: "1 chicken thigh, sweet potato, stir fry and salad", parts: [["Roasted thigh with skin (1, about 100 g meat)", 232, 23.3, 0, 14.7, 0], ...PLATE] },
  { id: "gift-shrimp", name: "Garlic shrimp stir fry with rice, spring mix and yogurt dressing", parts: [
    ["Raw peeled shrimp (200 g)", 147, 31, 0.8, 1.8, 0], // between two Canadian labels
    ["Bell pepper (100 g)", 26, 1, 6, 0.3, 2.1], ["Mushrooms (70 g)", 15, 2.2, 2.3, 0.2, 0.7], OIL, ["Garlic and soy sauce", 15, 1.6, 2, 0, 0.2],
    ["White rice, cooked (1/2 cup)", 102, 2.1, 22.3, 0.3, 0.3], GREENS, YOGURT, ["Lemon juice, garlic and herbs for the dressing", 7, 0.3, 1.6, 0, 0.2],
  ] },
];
export const starterMeals = (now = Date.now()): Food[] => MEALS.map(({ id, name, parts }) => {
  const items = parts.map(([n, kcal, protein, carbs, fat, fibre]) => ({ name: n, qty: 1, food: { kcal, protein, carbs, fat, fibre } satisfies Nutrients }));
  return { id, name, source: "recipe", servingLabel: "1 plate", ...recipePerServing(items, 1), recipe: { servings: 1, items }, updatedAt: now };
});
/** Runs when the app opens. Each meal is added once: later edits stay, and a deleted meal never comes back. */
export async function addStarterMeals(): Promise<void> {
  await db.transaction("rw", db.foods, db.settings, async () => {
    const s = await db.settings.get("app"), seen = s?.gifts ?? [];
    const fresh = starterMeals().filter((f) => !seen.includes(f.id));
    if (!fresh.length) return;
    const here = new Set((await db.foods.bulkGet(fresh.map((f) => f.id))).flatMap((f) => (f ? [f.id] : [])));
    await db.foods.bulkAdd(fresh.filter((f) => !here.has(f.id)));
    await db.settings.put({ ...(await getSettings()), gifts: [...seen, ...fresh.map((f) => f.id)] });
  });
}
