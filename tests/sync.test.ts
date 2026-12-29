import { beforeEach, describe, expect, it } from "vitest";
import { db } from "@/database/db";
import * as S from "@/types/schema";
import { logItems } from "@/features/nutrition/actions";
import { atePlanned, planMeals, removeEntry, removeMeals, tickRow, uneat } from "@/features/meals/actions";
import { hiddenRows, shoppingPlan, shopRows } from "@/features/meals/logic";
import { starterMeals } from "@/features/nutrition/starterMeals";
import { COMMON_BY_ID } from "@/services/nutrition/common";
import { foodToDraft } from "@/services/nutrition/logic";
import { addDays, toDay, weekStart } from "@/utils/dates";
import { useUi } from "@/store/ui";

const today = toDay(), later = addDays(today, 3), week = weekStart(today);
const egg = foodToDraft([...COMMON_BY_ID.values()].find((f) => /egg/i.test(f.name) && f.servingGrams)!), oats = { ...egg, name: "Oats", foodId: "x1" };
const mixes = starterMeals(1), quesadilla = mixes.find((m) => m.id === "gift-quesadilla")!;
const planOne = async (date = later, name = "Quesadilla") => { await planMeals([{ date, meal: "dinner", name, items: [foodToDraft(quesadilla)] }]); return (await db.plannedMeals.toArray()).at(-1)!; };
const undo = async () => { useUi.getState().toasts.at(-1)!.undo!(); await new Promise((r) => setTimeout(r, 40)); };
const list = async () => { const p = await db.plannedMeals.toArray(), f = await db.foods.toArray(), saved = await db.shopItems.toArray(); const needs = shoppingPlan(p, [], [], f).needs, all = shoppingPlan(p.map((x) => ({ ...x, eatenAt: undefined })), [], [], f).needs; return { rows: shopRows(needs, saved, week, all), hidden: hiddenRows(needs, saved, week) }; };
const row = async (n: string) => (await list()).rows.find((r) => r.name === n)!;
beforeEach(async () => { for (const t of db.tables) await t.clear(); await db.foods.bulkAdd(mixes); });

describe("diary and plan", () => {
  it("puts future food on the plan and past or present food in the diary", async () => {
    await logItems([egg], today, "lunch"); expect(await db.diary.count()).toBe(1); expect(await db.plannedMeals.count()).toBe(0);
    await logItems([egg, oats], later, "breakfast"); await logItems([egg, oats], later, "lunch", "My lunch");
    expect(await db.diary.count()).toBe(1);
    const p = await db.plannedMeals.toArray(); expect(p.map((x) => [x.name, x.items.length]).sort()).toEqual([[egg.name, 1], ["My lunch", 2], ["Oats", 1]].sort());
    for (const x of p) expect(S.plannedMeal.safeParse(x).success).toBe(true);
    await undo(); expect(await db.plannedMeals.count()).toBe(2);
  });
  it("keeps eaten in step both ways, and a double tap logs once", async () => {
    const p = await planOne(today);
    await Promise.all([atePlanned(p), atePlanned(p)]);
    expect(await db.diary.count()).toBe(1); expect(S.diaryEntry.safeParse((await db.diary.toArray())[0]).data?.planId).toBe(p.id);
    await undo(); expect(await db.diary.count()).toBe(0); expect((await db.plannedMeals.get(p.id))!.eatenAt).toBeUndefined();
    await atePlanned(p); await removeEntry((await db.diary.toArray())[0]); expect((await db.plannedMeals.get(p.id))!.eatenAt).toBeUndefined();
    await undo(); expect(await db.diary.count()).toBe(1); expect((await db.plannedMeals.get(p.id))!.eatenAt).toBeTruthy();
    await uneat(p.id); expect(await db.diary.count()).toBe(0);
  });
});
describe("shopping follows the plan", () => {
  it("lists the ingredients of your own meals, with amounts", async () => {
    await planOne(); await planMeals([{ date: later, meal: "lunch", name: "Shrimp", items: [foodToDraft(mixes.find((m) => m.id === "gift-shrimp")!)] }]);
    const rows = (await list()).rows; console.info(rows.map((r) => `${r.category}: ${r.name}, ${r.amount}`).join("\n"));
    expect(rows.find((r) => r.name === "Bell pepper")!.amount).toBe("150 g"); expect(rows.find((r) => r.name === "Mushrooms")!.amount).toBe("120 g");
    expect(rows.find((r) => /tortilla/.test(r.name))!.amount).toBe("1"); expect(rows.some((r) => /quesadilla|spices/i.test(r.name))).toBe(false);
    expect(rows.find((r) => r.name === "White rice")!.amount).toBe("½ cup once cooked");
  });
  it("brings a ticked item back when more is planned, and not when it's eaten or cut", async () => {
    const a = await planOne(); await tickRow(await row("Bell pepper"), week, "bought");
    expect((await row("Bell pepper")).bought).toBe(true);
    await planOne(later, "Second");
    expect(await row("Bell pepper")).toMatchObject({ bought: false, amount: "50 g more" });
    await tickRow(await row("Bell pepper"), week, "bought"); expect((await row("Bell pepper")).bought).toBe(true);
    await db.plannedMeals.update(a.id, { eatenAt: 1 }); expect((await row("Bell pepper")).bought).toBe(true);
    await removeMeals([a]); expect((await row("Bell pepper")).bought).toBe(true);
  });
  it("keeps bought things when their meal goes, and offers back what you took off", async () => {
    const a = await planOne(); await tickRow(await row("Bell pepper"), week, "bought"); await tickRow(await row("Mushrooms"), week, "skip");
    expect((await list()).hidden.map((h) => h.name)).toEqual(["Mushrooms"]);
    await removeMeals([a]);
    const { rows, hidden } = await list(); expect(rows.map((r) => [r.name, r.extra])).toEqual([["Bell pepper", true]]); expect(hidden).toEqual([]);
    await tickRow(rows[0], week, "todo"); expect((await list()).rows).toEqual([]);
  });
  it("still trusts ticks made before amounts were remembered", async () => {
    await planOne(); const r = await row("Bell pepper");
    await db.shopItems.add({ id: r.id, name: r.name, category: r.category, week, state: "bought", createdAt: 1 });
    await planOne(later, "Second"); expect((await row("Bell pepper")).bought).toBe(true);
  });
});
