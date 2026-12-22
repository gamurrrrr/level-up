import { beforeEach, describe, expect, it } from "vitest";
import type { Grocery, MealName, PlannedMeal, Recipe } from "@/types/schema";
import { EMPTY } from "@/services/nutrition/logic";
import { foodsIn, recipeFit, sameFood, Sum } from "@/features/recipes/match";
import { cookScale, planPeriod, spread, swapSlot, type Pick } from "@/features/recipes/period";
import { savePeriod } from "@/features/recipes/actions";
import { stock } from "@/features/meals/PantryCheck";
import { shoppingPlan, shopRows } from "@/features/meals/logic";
import { visitPhoto } from "@/features/selfcare/Looks";
import { googleReminder } from "@/features/reset/Reminder";
import { checkBackup, exportBackup, restoreBackup } from "@/database/backup";
import { db } from "@/database/db";
import { addDays, daysBetween } from "@/utils/dates";

const g = (name: string, more: Partial<Grocery> = {}): Grocery => ({ id: name, name, category: "Other", regular: false, origin: "manual", createdAt: 0, ...more });
const rec = (id: string, servings: number | null, lines: string[], meals: MealName[] = ["lunch", "dinner"]): Recipe => ({ id, name: `Recipe ${id}`, servings, minutes: null, ingredients: lines.map((text) => ({ text })), steps: [{ text: "Cook." }], nutrition: EMPTY, meals, favourite: false, createdAt: 0, updatedAt: 0 });
const meal = (r: Recipe, date: string, scale?: number): PlannedMeal => ({ id: `${r.id}${date}`, date, meal: "dinner", name: r.name, recipeId: r.id, items: [], createdAt: 0, ...(scale === undefined ? {} : { scale }) });

describe("same food?", () => {
  const yes = [["boneless skinless chicken thighs", "Chicken Thighs"], ["large eggs", "Eggs"], ["garlic cloves", "Garlic"], ["unsalted butter", "butter"], ["extra virgin olive oil", "Olive oil"], ["yellow onion", "Onions"], ["black pepper", "Pepper"], ["ground beef", "Lean ground beef"], ["fresh strawberries", "strawberry"], ["all-purpose flour", "Flour"], ["kosher salt", "Salt"], ["tomatoes", "Tomato"]];
  const no = [["coconut milk", "Milk"], ["almond milk", "milk"], ["garlic powder", "Garlic"], ["bell pepper", "Pepper"], ["rice vinegar", "Rice"], ["peanut butter", "Butter"], ["sweet potatoes", "Potatoes"], ["sesame oil", "Olive oil"], ["cream cheese", "Cheese"], ["ground beef", "Beef steak"], ["tomato paste", "Tomatoes"], ["sour cream", "Cream"], ["chicken broth", "Chicken"], ["green onion powder", "Green onions"], ["canned diced tomatoes", "Tomatoes"]];
  for (const [a, b] of yes) it(`${a} = ${b}`, () => { expect(sameFood(a, b)).toBe(true); expect(sameFood(b, a)).toBe(true); });
  for (const [a, b] of no) it(`${a} is not ${b}`, () => { expect(sameFood(a, b)).toBe(false); expect(sameFood(b, a)).toBe(false); });
  it("splits salt and pepper, and skips water", () => { expect(foodsIn("Salt & pepper to taste")).toEqual(["salt", "pepper"]); expect(foodsIn("2 cups water")).toEqual([]); expect(foodsIn("1 cup warm water")).toEqual([]); expect(foodsIn("2 cups coconut water")).toEqual(["coconut water"]); });
});

describe("adding up", () => {
  const sum = (...l: string[]) => { const s = new Sum(); l.forEach((x) => s.add(x, 1)); return s; };
  it("joins the same unit and keeps others apart", () => { expect(sum("1 cup milk", "½ cup milk").text()).toBe("1½ cups"); expect(sum("1 cup rice", "200 g rice").text()).toBe("1 cup + 200 g"); expect(sum("2-3 eggs", "1 large egg").text()).toBe("4"); });
  it("counts cans, not the size in brackets", () => { expect(sum("1 (14 oz) can black beans, drained", "1 can black beans").text()).toBe("2 cans"); expect(foodsIn("1 (14 oz) can black beans, drained")).toEqual(["black beans"]); expect(foodsIn("1 can diced tomatoes")).toEqual(["canned diced tomatoes"]); });
  it("takes off what is left at home", () => {
    const t = (need: string, have?: string) => { const r = sum(need).minus(have); return typeof r === "string" ? r : r.text(); };
    expect(t("500 g pasta", "200 g")).toBe("300 g"); expect(t("1 kg beef", "2 lb")).toBe("0.09 kg"); expect(t("6 eggs", "4")).toBe("2"); expect(t("2 eggs", "4")).toBe("enough");
    expect(t("2 cups milk", "1 l")).toBe("enough"); expect(t("2 cups milk")).toBe("enough"); expect(t("1 cup flour", "500 g")).toBe("check"); expect(t("1 cup rice", "half a bag")).toBe("check"); expect(t("2 cans beans", "1 can")).toBe("check");
  });
});

describe("one grocery list", () => {
  const pasta = rec("pasta", 4, ["1 lb pasta", "2 cups milk", "3 eggs", "salt"]), soup = rec("soup", 2, ["1 cup milk", "1 onion"]);
  it("adds recipes together, scales them, and leaves out the pantry", () => {
    const { needs, home } = shoppingPlan([meal(pasta, "2026-12-22", 1), meal(pasta, "2026-12-23", 0), meal(soup, "2026-12-24", 2)], [g("Eggs", { quantity: "1" }), g("Sea salt"), g("Onions", { used: true })], [pasta, soup]);
    expect(needs.map((n) => [n.name, n.sum.text()]).sort()).toEqual([["Eggs", "2"], ["Milk", "4 cups"], ["Onion", "2"], ["Pasta", "1 lb"]]);
    expect(needs.find((n) => n.name === "Milk")!.uses).toEqual(["Recipe pasta", "Recipe soup"]); expect(home.map((h) => h.name)).toEqual(["Salt"]);
    expect(shopRows(needs, [], "2026-12-21").find((r) => r.name === "Milk")!.amount).toBe("4 cups");
  });
  it("does not trust a bare number from a receipt", () => { expect(shoppingPlan([meal(pasta, "2026-12-22")], [g("Eggs", { quantity: "2", origin: "receipt" })], [pasta]).home).toMatchObject([{ name: "Eggs", check: true }]); });
  it("skips eaten meals and deleted recipes", () => { expect(shoppingPlan([{ ...meal(pasta, "2026-12-22"), eatenAt: 1 }, meal(soup, "2026-12-23")], [], [pasta]).needs).toEqual([]); });
  it("shows how much of a recipe you have", () => { expect(recipeFit(pasta, [g("Milk"), g("Spaghetti")])).toEqual({ have: ["milk"], missing: ["pasta", "eggs", "salt"] }); });
});

describe("planning a stretch of days", () => {
  const start = "2026-12-22", none: Pick[] = [];
  const picks = [rec("a", 4, ["1 egg"]), rec("b", 2, ["1 egg"]), rec("c", null, ["1 egg"])].map((recipe): Pick => ({ kind: "recipe", recipe }));
  const wish = { start, days: 14, counts: { breakfast: 0, lunch: 5, dinner: 13, snacks: 20 }, people: 1, leftovers: true };
  const slots = planPeriod(wish, { breakfast: none, lunch: picks, dinner: picks, snacks: picks }, []);
  const n = (m: MealName) => slots.filter((s) => s.meal === m);
  it("gives exactly what was asked, inside the days", () => {
    expect([n("breakfast").length, n("lunch").length, n("dinner").length, n("snacks").length]).toEqual([0, 5, 13, 20]);
    expect(new Set(n("dinner").map((s) => s.date)).size).toBe(13);
    for (const s of slots) { expect(s.date >= start && s.date <= addDays(start, 13)).toBe(true); }
  });
  it("only plans leftovers for 3 days, and cooks enough for them", () => {
    for (const m of ["lunch", "dinner"] as const) {
      let cook = n(m)[0], eaten = 0;
      for (const s of n(m)) { if (s.scale) { cook = s; eaten = 0; } else { expect(s.pick).toBe(cook.pick); expect(daysBetween(cook.date, s.date)).toBeLessThanOrEqual(3); } eaten++; const serves = cook.pick.kind === "recipe" ? cook.pick.recipe.servings : 1; if (serves) expect(eaten).toBeLessThanOrEqual(cook.scale * serves); }
    }
  });
  it("cooks fresh each time when leftovers are off, and for more people", () => {
    expect(planPeriod({ ...wish, leftovers: false }, { breakfast: none, lunch: none, dinner: picks, snacks: none }, []).every((s) => s.scale > 0)).toBe(true);
    expect(cookScale(1, 4)).toBe(0.5); expect(cookScale(4, 4)).toBe(1); expect(cookScale(6, 4)).toBe(1.5); expect(cookScale(3, null)).toBe(1);
  });
  it("leaves days that already have that meal alone", () => {
    const got = planPeriod({ ...wish, counts: { ...wish.counts, dinner: 14 } }, { breakfast: none, lunch: none, dinner: picks, snacks: none }, [meal(rec("z", 1, []), "2026-12-25")]);
    expect(got).toHaveLength(13); expect(got.some((s) => s.date === "2026-12-25")).toBe(false);
  });
  it("swapping the cooking day changes its leftovers too", () => {
    const d = planPeriod({ ...wish, days: 4, counts: { breakfast: 0, lunch: 0, dinner: 4, snacks: 0 } }, { breakfast: none, lunch: none, dinner: picks, snacks: none }, []);
    expect(d.map((s) => s.scale)).toEqual([1, 0, 0, 0]);
    expect(swapSlot(d, 0, picks[1], 1).map((s) => s.scale)).toEqual([1, 0, 1, 0]); expect(swapSlot(d, 2, picks[2], 1).map((s) => s.scale)).toEqual([1, 0, 1, 0]);
  });
  it("does not serve the same recipe for lunch and dinner when there is a choice", () => {
    const d = planPeriod({ ...wish, days: 4, counts: { breakfast: 0, lunch: 4, dinner: 4, snacks: 0 } }, { breakfast: none, lunch: picks, dinner: picks, snacks: none }, []);
    expect(d.filter((s) => s.meal === "lunch")[0].pick).not.toBe(d.filter((s) => s.meal === "dinner")[0].pick);
  });
  it("spreads evenly", () => { expect(spread(["1", "2", "3", "4", "5", "6"], 3)).toEqual(["1", "3", "5"]); expect(spread(["1", "2"], 3)).toEqual(["1", "1", "2"]); });
});

describe("saving", () => {
  beforeEach(async () => { await db.delete(); await db.open(); });
  it("backs up recipes and planned portions", async () => {
    const r = rec("a", 2, ["1 egg"]);
    await db.recipes.add(r); await savePeriod([{ date: "2026-12-22", meal: "dinner", pick: { kind: "recipe", recipe: r }, scale: 1 }]);
    const b = checkBackup(await exportBackup()); expect(b.bad).toBe(0);
    await db.delete(); await db.open(); await restoreBackup(b, "replace");
    expect(await db.recipes.get("a")).toEqual(r); expect((await db.plannedMeals.toArray())[0]).toMatchObject({ recipeId: "a", scale: 1 });
  });
  it("stocking twice doesn't double, and brings used-up food back", async () => {
    await stock("Milk"); await stock(" milk "); await db.groceries.toCollection().modify({ used: true }); await stock("Milk");
    const all = await db.groceries.toArray(); expect(all).toHaveLength(1); expect(all[0].used).toBeUndefined();
  });
  it("backs up appointment photos with the visit they belong to", async () => {
    const v = { id: "v1", treatmentId: "t1", name: "Gel nails", date: "2026-12-01", notes: "Shade 42" };
    await db.treatmentVisits.add(v); await db.photos.add(visitPhoto(v, new Blob([new Uint8Array([255, 216, 255, 1, 2])], { type: "image/jpeg" })));
    const b = checkBackup(await exportBackup()); expect(b.bad).toBe(0);
    await db.delete(); await db.open(); await restoreBackup(b, "replace");
    const [p] = await db.photos.toArray();
    expect(p).toMatchObject({ kind: "visit", visitId: "v1", date: "2026-12-01" }); expect([...new Uint8Array(await p.blob.arrayBuffer())]).toEqual([255, 216, 255, 1, 2]); expect(await db.treatmentVisits.get("v1")).toEqual(v);
  });
  it("makes a Sunday reminder link with nothing personal in it", () => { const u = new URL(googleReminder("2026-12-22")); expect(u.searchParams.get("dates")).toBe("20261227T090000/20261227T092000"); expect(u.searchParams.get("recur")).toContain("BYDAY=SU"); });
});
