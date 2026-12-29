import { beforeEach, describe, expect, it } from "vitest";
import { db } from "@/database/db";
import * as S from "@/types/schema";
import { copyMeals, moveMeals, planMeals, removeMeals } from "@/features/meals/actions";
import { layOut, type Choice } from "@/features/meals/batch";
import { useUi } from "@/store/ui";

const [MON, TUE, WED, THU, FRI] = ["2027-01-04", "2027-01-05", "2027-01-06", "2027-01-07", "2027-01-08"];
const pick = (name: string, meal: S.MealName = "dinner", more: Partial<Choice> = {}): Choice => ({ key: `${meal}:${name}`, name, meal, items: [], ...more });
const chili = pick("Chili", "dinner", { recipeId: "r1", servings: 3 });
const show = (rows: { date: string; name: string; scale?: number | undefined }[]) => rows.map((r) => `${r.date.slice(-1)} ${r.name}${r.scale === 0 ? " left" : ""}`).sort();
const all = () => db.plannedMeals.toArray();
const get = async (name: string) => (await all()).filter((p) => p.name === name).sort((a, b) => a.date.localeCompare(b.date));
const undo = async () => { useUi.getState().toasts.at(-1)!.undo!(); await new Promise((r) => setTimeout(r, 30)); };
beforeEach(async () => { await db.plannedMeals.clear(); });

describe("adding several meals", () => {
  it("takes turns within a meal, and never drops a pick", () => {
    expect(show(layOut([pick("Oats", "breakfast"), pick("A"), pick("B")], [WED, MON, TUE], "turns", true))).toEqual(["4 A", "4 Oats", "5 B", "5 Oats", "6 A", "6 Oats"]);
    expect(show(layOut([pick("A"), pick("B"), pick("C")], [MON, TUE], "turns", true))).toEqual(["4 A", "4 C", "5 B"]);
    expect(layOut([pick("A"), pick("B")], [MON, TUE, WED], "all", true)).toHaveLength(6);
    expect(layOut([pick("A")], [], "all", true)).toEqual([]);
  });
  it("cooks a recipe once for as many days as it serves, within 3 days", () => {
    expect(show(layOut([chili], [MON, TUE, WED, THU], "turns", true))).toEqual(["4 Chili", "5 Chili left", "6 Chili left", "7 Chili"]);
    expect(show(layOut([chili], [MON, FRI], "turns", true))).toEqual(["4 Chili", "8 Chili"]);
    expect(show(layOut([chili], [MON, TUE], "turns", false))).toEqual(["4 Chili", "5 Chili"]);
  });
});
describe("changing several meals", () => {
  const start = async () => { await planMeals(layOut([chili, pick("Oats", "breakfast")], [MON, TUE, WED], "turns", true)); return all(); };
  it("moves with the gaps kept or onto one day, leaves eaten meals, and undoes", async () => {
    const before = await start(), oats = await get("Oats");
    await db.plannedMeals.update(oats[0].id, { eatenAt: 1 });
    await moveMeals(await get("Oats"), { date: THU, keepGaps: true, meal: "lunch" });
    expect((await get("Oats")).map((p) => [p.date, p.meal])).toEqual([[MON, "breakfast"], [THU, "lunch"], [FRI, "lunch"]]);
    await undo(); expect((await get("Oats")).map((p) => p.date)).toEqual([MON, TUE, WED]);
    await moveMeals(await get("Chili"), { date: FRI, keepGaps: false, meal: null });
    expect(show(await get("Chili"))).toEqual(["8 Chili", "8 Chili left", "8 Chili left"]);
    expect(await all()).toHaveLength(before.length);
  });
  it("copies as new uneaten meals, with leftovers only next to their cooking day", async () => {
    await start(); const c = await get("Chili");
    await db.plannedMeals.update(c[0].id, { eatenAt: 1 });
    await copyMeals(await get("Chili"), { dates: ["2027-01-11"], keepGaps: true, meal: null });
    const made = (await get("Chili")).slice(3);
    expect(made.map((p) => [p.date.slice(-2), p.scale, p.eatenAt])).toEqual([["11", undefined, undefined], ["12", 0, undefined], ["13", 0, undefined]]);
    await undo(); expect(await all()).toHaveLength(6);
    await copyMeals([c[1]], { dates: [THU, FRI], keepGaps: false, meal: null });
    expect((await get("Chili")).slice(3).map((p) => p.scale)).toEqual([undefined, undefined]);
    for (const p of await all()) expect(S.plannedMeal.safeParse(p).success).toBe(true);
  });
  it("removing the cooking day makes the next leftover day the cooking day, and undo restores it all", async () => {
    const before = await start(), c = await get("Chili");
    await removeMeals([c[0], (await get("Oats"))[0]]);
    expect(show(await get("Chili"))).toEqual(["5 Chili", "6 Chili left"]); expect(await get("Oats")).toHaveLength(2);
    await undo(); expect((await all()).sort((a, b) => a.id.localeCompare(b.id))).toEqual(before.sort((a, b) => a.id.localeCompare(b.id)));
  });
  it("leaves other leftovers alone, even ones that already had no cooking day", async () => {
    await planMeals([{ date: MON, meal: "lunch", name: "Soup", recipeId: "r2", scale: 0, items: [] }, { date: TUE, meal: "lunch", name: "Wrap", items: [] }]);
    await removeMeals(await get("Wrap"));
    expect((await get("Soup"))[0].scale).toBe(0);
  });
});
