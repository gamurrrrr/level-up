import { db } from "@/database/db";
import type { DiaryEntry, MealName, PlannedMeal } from "@/types/schema";
import type { DraftItem } from "@/services/nutrition/logic";
import { guessCategory } from "@/services/walmart/importList";
import { toDay } from "@/utils/dates";
import { plural, uid } from "@/utils/misc";
import { toast } from "@/store/ui";
import { ideaItems, type Idea } from "./ideas";
import type { ShopRow } from "./logic";
import { copiesOf, landOn, mendLeftovers, type Target } from "./batch";

export async function planMeals(rows: { date: string; meal: MealName; name: string; ideaId?: string; recipeId?: string; scale?: number; items: DraftItem[] }[]): Promise<void> {
  const now = Date.now();
  const made: PlannedMeal[] = rows.map((r, n) => ({ ...r, id: uid(), createdAt: now + n }));
  await db.plannedMeals.bulkAdd(made);
  toast(made.length === 1 ? `${made[0].name} planned` : `${plural(made.length, "meal")} planned`, () => void db.plannedMeals.bulkDelete(made.map((m) => m.id)));
}
export const planIdea = (idea: Idea, date: string, meal: MealName) => planMeals([{ date, meal, name: idea.name, ideaId: idea.id, items: ideaItems(idea) }]);

/** Changes the plan in one step, keeps leftovers right, and offers one Undo that puts everything back. */
async function change(text: string, edit: (all: PlannedMeal[]) => PlannedMeal[]): Promise<void> {
  let old: PlannedMeal[] = [], fresh = 0;
  await db.transaction("rw", db.plannedMeals, async () => {
    const before = await db.plannedMeals.toArray(), was = new Map(before.map((p) => [p.id, p]));
    const edited = edit(before), after = mendLeftovers(before, edited), kept = new Set(after.map((p) => p.id));
    const changed = after.filter((p) => was.get(p.id) !== p), gone = before.filter((p) => !kept.has(p.id));
    fresh = after.filter((p) => was.get(p.id)?.scale === 0 && p.scale !== 0).length;
    old = [...gone, ...changed.map((p) => was.get(p.id)!)];
    await db.plannedMeals.bulkDelete(gone.map((p) => p.id));
    await db.plannedMeals.bulkPut(changed);
  });
  if (old.length) toast(fresh ? `${text}. Leftovers without a cooking day are now cooked fresh.` : text, () => void db.plannedMeals.bulkPut(old));
}
/** Moves meals. Ones you already ate stay on the day you ate them. */
export async function moveMeals(rows: PlannedMeal[], to: Omit<Target, "dates"> & { date: string }): Promise<void> {
  const open = rows.filter((r) => !r.eatenAt);
  const land = new Map(landOn(open, { ...to, dates: [to.date] }).map((l) => [l.from.id, l]));
  await change(open.length === 1 ? "Meal moved" : `${plural(open.length, "meal")} moved`, (all) => all.map((p) => { const l = land.get(p.id); return l && !p.eatenAt ? { ...p, date: l.date, meal: l.meal } : p; }));
}
export async function removeMeals(rows: PlannedMeal[]): Promise<void> {
  const ids = new Set(rows.map((r) => r.id));
  await change(rows.length === 1 ? "Taken off the plan" : `${plural(rows.length, "meal")} taken off the plan`, (all) => all.filter((p) => !ids.has(p.id)));
}
export const copyMeals = (rows: PlannedMeal[], to: Target) => planMeals(copiesOf(rows, to));

/** Copies a planned meal into the food diary. Only ever runs from a button. */
export async function atePlanned(p: PlannedMeal): Promise<void> {
  const now = Date.now();
  const rows: DiaryEntry[] = p.items.map((i, n) => ({ ...i, id: uid(), date: p.date, meal: p.meal, planId: p.id, createdAt: now + n }));
  const done = await db.transaction("rw", db.diary, db.plannedMeals, async () => {
    if ((await db.plannedMeals.get(p.id))?.eatenAt) return false; // a double tap must not log it twice
    await db.diary.bulkAdd(rows);
    await db.plannedMeals.update(p.id, { eatenAt: now });
    return true;
  });
  if (done) toast(rows.length ? `${p.name} is in your diary` : `${p.name} marked as eaten`, () => void uneat(p.id));
}
/** Takes back "I ate this": the food leaves the diary and the meal is only planned again. */
export async function uneat(id: string): Promise<void> {
  await db.transaction("rw", db.diary, db.plannedMeals, async () => {
    await db.diary.filter((d) => d.planId === id).delete();
    await db.plannedMeals.update(id, { eatenAt: undefined });
  });
}
/** Removing the last food of a planned meal from the diary means it wasn't eaten after all. */
export async function removeEntry(e: DiaryEntry): Promise<void> {
  const plan = e.planId ? await db.plannedMeals.get(e.planId) : undefined;
  await db.transaction("rw", db.diary, db.plannedMeals, async () => {
    await db.diary.delete(e.id);
    if (plan && !(await db.diary.where("date").equals(e.date).filter((d) => d.planId === plan.id).count())) await db.plannedMeals.update(plan.id, { eatenAt: undefined });
  });
  toast("Food removed", () => void db.transaction("rw", db.diary, db.plannedMeals, async () => { await db.diary.put(e); if (plan) await db.plannedMeals.put(plan); }));
}
export async function tickRow(r: ShopRow, week: string, state: "todo" | "bought" | "skip"): Promise<void> {
  const old = await db.shopItems.get(r.id);
  if (r.extra && state === "todo") { await db.shopItems.delete(r.id); return; }
  await db.shopItems.put({ ...(old ?? { id: r.id, name: r.name, category: r.category, ...(r.mine ? {} : { week }), createdAt: Date.now(), ...(r.foodId ? { foodId: r.foodId } : {}) }), state, ...(state === "bought" && r.total ? { amount: r.total } : {}) });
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
