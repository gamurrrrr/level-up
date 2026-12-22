import { playerFor } from "@/features/recipes/read";
import Dexie from "dexie";
import { beforeEach, describe, expect, it } from "vitest";
import { db, getSettings, LevelUpDB, saveSettings } from "@/database/db";
import { checkBackup, exportBackup, restoreBackup } from "@/database/backup";
import { addShop, atePlanned, planIdea, putAway } from "@/features/meals/actions";
import type { Body, Grocery, Metric, Photo, PlannedMeal } from "@/types/schema";
import { firstAndLast, nextAngle } from "@/features/progress/photos";
import { LIBRARY_BY_ID } from "@/features/workouts/library";
import { videoFor } from "@/features/workouts/videos";
import { droppingFast, foodTips, goalPlan, trainingTips, weightTrend } from "@/features/goals/logic";
import { BUY, IDEAS, ideaItems, ideaTags, ideaTotals } from "@/features/meals/ideas";
import { goalFit, isIngredient, matchIdeas, shoppingNeeds, shopId, shopRows, suggestWeek, weekDays } from "@/features/meals/logic";
import { COMMON_BY_ID } from "@/services/nutrition/common";
import { totals } from "@/services/nutrition/logic";
import { resetWeek } from "@/features/reset/logic";
import { analyse } from "@/features/coach/rules";
import { addDays } from "@/utils/dates";

const body = (b: Partial<Body> = {}): Body => ({ heightCm: 165, age: 28, formula: "female", activity: "light", skipNumbers: false, ...b });
const weigh = (values: number[], today = "2026-12-21"): Metric[] => values.map((value, i) => { const date = addDays(today, -7 * (values.length - 1 - i)); return { id: `weight:${date}`, date, kind: "weight", value, createdAt: 0 }; });
const g = (name: string, more: Partial<Grocery> = {}): Grocery => ({ id: name, name, category: "Other", regular: false, origin: "manual", createdAt: 0, ...more });
const numbers = (p: ReturnType<typeof goalPlan>) => { if ("missing" in p) throw new Error(p.missing); return p; };

describe("exercise videos", () => {
  it("only has real-looking links, each with a creator, for exercises that exist", () => {
    let n = 0;
    for (const id of LIBRARY_BY_ID.keys()) {
      const v = videoFor(id);
      if (!v) continue;
      n++;
      expect(v.url).toMatch(/^https:\/\/www\.youtube\.com\/watch\?v=[\w-]{11}$/);
      expect(v.creator.length).toBeGreaterThan(1);
      expect(v.title.length).toBeGreaterThan(3);
    }
    expect(n).toBeGreaterThan(40);
    expect(videoFor("made-up")).toBeNull();
  });
});

describe("goals", () => {
  it("works out numbers that match the Mifflin-St Jeor formula", () => {
    const p = numbers(goalPlan("maintain", body(), 65));
    expect(p.resting).toBeCloseTo(10 * 65 + 6.25 * 165 - 5 * 28 - 161, 5);
    expect(p.numbers.kcal).toBe(Math.round((p.resting * 1.375) / 10) * 10);
  });
  it("cuts gently, and never goes under the floor or resting needs", () => {
    for (const kg of [50, 55, 60, 70, 90, 130]) for (const activity of ["low", "light", "medium", "high"] as const) for (const age of [18, 30, 60]) {
      const p = numbers(goalPlan("lose", body({ activity, age }), kg));
      expect(p.burn - p.numbers.kcal).toBeLessThanOrEqual(Math.min(p.burn * 0.15, 500) + 6);
      expect(p.numbers.kcal).toBeGreaterThanOrEqual(Math.min(1400, p.burn) - 6);
      expect(p.numbers.kcal).toBeGreaterThanOrEqual(p.resting - 6);
    }
  });
  it("does not suggest eating less at a low weight, under 18, or with numbers off", () => {
    const low = numbers(goalPlan("lose", body(), 52));
    expect(low.held).toBe(true);
    expect(low.numbers.kcal).toBe(numbers(goalPlan("maintain", body(), 52)).numbers.kcal);
    expect(goalPlan("lose", body({ age: 16 }), 65)).toHaveProperty("missing");
    expect(goalPlan("lose", body({ skipNumbers: true }), 65)).toHaveProperty("missing");
    expect(goalPlan("lose", body({ heightCm: null }), 65)).toHaveProperty("missing");
  });
  it("adds a small amount for muscle", () => {
    const p = numbers(goalPlan("muscle", body(), 65));
    expect(p.numbers.kcal - p.burn).toBeGreaterThan(100);
    expect(p.numbers.kcal - p.burn).toBeLessThanOrEqual(255);
  });
  it("needs enough weigh-ins for a trend, and notices a fast drop", () => {
    expect(weightTrend(weigh([70, 69]), "2026-12-21")).toBeNull();
    expect(weightTrend(weigh([70, 69.7, 69.4, 69.1]), "2026-12-21")).toBeCloseTo(-0.3, 5);
    expect(droppingFast(-0.3, 69)).toBe(false);
    expect(droppingFast(-1, 69)).toBe(true);
    const fast = weigh([70, 69, 68, 67]);
    const base = { sessions: [], programs: [], mobility: [], today: "2026-12-21", now: 0, unit: "kg" as const, stallWeeks: 4 };
    expect(analyse({ ...base, metrics: fast }).map((f) => f.rule)).toEqual(["fastdrop"]);
    expect(analyse({ ...base, metrics: weigh([70, 70, 70, 70]) })).toEqual([]);
    const tips = foodTips({ goal: "lose", sessions: [], metrics: fast, diary: [], muscleOf: () => undefined, protein: null, today: "2026-12-21", unit: "kg" });
    expect(tips[0].id).toBe("fast");
  });
  it("gives training tips even with nothing logged", () => {
    for (const goal of ["lose", "maintain", "muscle"] as const) expect(trainingTips({ goal, sessions: [], metrics: [], diary: [], muscleOf: () => undefined, protein: null, today: "2026-12-21", unit: "lb" }).length).toBeGreaterThan(1);
  });
});

describe("meal ideas", () => {
  it("only uses foods that exist, with sensible numbers", () => {
    expect(new Set(IDEAS.map((i) => i.id)).size).toBe(IDEAS.length);
    for (const i of IDEAS) {
      for (const [key] of i.items) { expect(BUY[key], key).toBeTruthy(); expect(COMMON_BY_ID.has(`usda-${key}`), key).toBe(true); }
      const n = ideaTotals(i);
      expect(n.kcal, i.name).toBeGreaterThan(i.meals.includes("dinner") ? 380 : 120);
      expect(n.kcal, i.name).toBeLessThan(900);
      expect(Math.abs(totals(ideaItems(i)).sum.kcal - n.kcal), i.name).toBeLessThan(12);
    }
    for (const m of ["breakfast", "lunch", "dinner", "snacks"] as const) expect(IDEAS.filter((i) => i.meals.includes(m)).length).toBeGreaterThan(4);
  });
  it("matches grocery names without silly mistakes", () => {
    expect(isIngredient(g("Great Value Boneless Chicken Breasts"), "chicken-breast-cooked")).toBe(true);
    expect(isIngredient(g("Large Eggs 12 ct"), "egg")).toBe(true);
    expect(isIngredient(g("Eggplant"), "egg")).toBe(false);
    expect(isIngredient(g("Oat milk"), "oats-dry")).toBe(false);
    expect(isIngredient(g("Almond milk"), "milk-2")).toBe(false);
    expect(isIngredient(g("Rice cakes"), "white-rice-cooked")).toBe(false);
    expect(isIngredient(g("Basmati Rice"), "white-rice-cooked")).toBe(true);
    expect(isIngredient(g("Sweet potatoes"), "baked-potato")).toBe(false);
    expect(isIngredient(g("Potatoes"), "baked-potato")).toBe(true);
    expect(isIngredient(g("Anything", { foodId: "usda-egg" }), "egg")).toBe(true);
  });
  it("puts meals you can make first, and forgets used-up food", () => {
    const home = [g("Firm tofu"), g("Frozen stir fry vegetables"), g("Jasmine rice")];
    expect(matchIdeas(home, { meal: "dinner", avoid: [], goal: null })[0].idea.id).toBe("tofu-stir-fry");
    const gone = home.map((x) => ({ ...x, used: true }));
    expect(matchIdeas(gone, { meal: "dinner", avoid: [], goal: null }).every((m) => !m.have.length)).toBe(true);
  });
  it("respects foods to leave out", () => {
    const veg = matchIdeas([], { avoid: ["meat", "fish"], goal: "muscle" });
    expect(veg.length).toBeGreaterThan(10);
    for (const m of veg) expect([...ideaTags(m.idea)].some((t) => t === "meat" || t === "fish")).toBe(false);
    for (const m of matchIdeas([], { avoid: ["gluten"], goal: null })) expect(m.idea.extra ?? "", m.idea.name).not.toMatch(/^Soy sauce,/);
  });
  it("never scores a meal higher for having fewer calories", () => {
    for (const i of IDEAS) for (const goal of ["lose", "maintain", "muscle", null] as const) expect(goalFit(i, goal).reasons.join()).not.toMatch(/calor/i);
  });
});

describe("plan and shopping", () => {
  const tofu = IDEAS.find((i) => i.id === "tofu-stir-fry")!;
  const plan = (date: string, more: Partial<PlannedMeal> = {}): PlannedMeal => ({ id: date, date, meal: "dinner", name: tofu.name, ideaId: tofu.id, items: ideaItems(tofu), createdAt: 0, ...more });
  it("lists only what is missing, added together", () => {
    const needs = shoppingNeeds([plan("2026-12-21"), plan("2026-12-22")], [g("Rice")]);
    expect(needs.map((n) => n.key).sort()).toEqual(["mixed-vegetables-cooked", "olive-oil", "tofu-firm"]);
    expect(needs.find((n) => n.key === "tofu-firm")!.sum.text()).toBe("400 g");
    expect(shoppingNeeds([plan("2026-12-21", { eatenAt: 1 })], [])).toEqual([]);
  });
  it("keeps ticks, hides skipped items and shows your own", () => {
    const week = "2026-12-21", needs = shoppingNeeds([plan(week)], []);
    const rows = shopRows(needs, [
      { id: shopId(week, "tofu-firm"), name: "x", category: "x", week, state: "bought", createdAt: 0 },
      { id: shopId(week, "olive-oil"), name: "x", category: "x", week, state: "skip", createdAt: 0 },
      { id: "mine", name: "Paper towels", category: "Other", state: "todo", createdAt: 0 },
    ], week);
    expect(rows.find((r) => r.name === "Firm tofu")?.bought).toBe(true);
    expect(rows.some((r) => r.name === "Olive oil")).toBe(false);
    expect(rows.find((r) => r.name === "Paper towels")?.mine).toBe(true);
  });
  it("fills only empty days and avoids repeats", () => {
    const days = weekDays("2026-12-21");
    const out = suggestWeek(days, "dinner", [plan("2026-12-21")], matchIdeas([], { meal: "dinner", avoid: [], goal: null }));
    expect(out.map((o) => o.date)).toEqual(days.slice(1));
    expect(new Set(out.map((o) => o.idea.id)).size).toBe(6);
    expect(out.some((o) => o.idea.id === tofu.id)).toBe(false);
  });
  it("plans the coming week from Friday on", () => {
    expect(resetWeek("2026-12-22")).toBe("2026-12-21");
    expect(resetWeek("2026-12-25")).toBe("2026-12-28");
    expect(resetWeek("2026-12-27")).toBe("2026-12-28");
  });
});

describe("saving", () => {
  beforeEach(async () => { await db.delete(); await db.open(); });
  it("keeps older data when the new tables arrive", async () => {
    const old = new Dexie("upgrade-life");
    old.version(2).stores({ groceries: "id, name", settings: "id" });
    await old.table("groceries").add(g("Eggs"));
    old.close();
    const now = new LevelUpDB("upgrade-life");
    expect((await now.groceries.toArray()).map((x) => x.name)).toEqual(["Eggs"]);
    expect(await now.plannedMeals.count()).toBe(0);
    now.close();
  });
  it("eating a planned meal fills the diary once, and buying food never does", async () => {
    const idea = IDEAS[0];
    await planIdea(idea, "2026-12-21", "breakfast");
    expect(await db.diary.count()).toBe(0);
    await putAway([{ id: "x", name: "Eggs", category: "Dairy and eggs", detail: "", bought: true, mine: true } as never]);
    expect(await db.groceries.count()).toBe(1);
    expect(await db.diary.count()).toBe(0);
    await atePlanned((await db.plannedMeals.toArray())[0]);
    expect(await db.diary.count()).toBe(idea.items.length);
    expect((await db.plannedMeals.toArray())[0].eatenAt).toBeTruthy();
  });
  it("backs up and restores the plan, list, reset and goal", async () => {
    await planIdea(IDEAS[0], "2026-12-21", "breakfast");
    await addShop("Paper towels");
    await saveSettings({ goal: "muscle", avoid: ["fish"], body: body() });
    const text = await exportBackup();
    await db.delete(); await db.open();
    const checked = checkBackup(text);
    expect(checked.bad).toBe(0);
    await restoreBackup(checked, "replace");
    expect((await db.plannedMeals.toArray())[0].name).toBe(IDEAS[0].name);
    expect(await db.shopItems.count()).toBe(1);
    const s = await getSettings();
    expect(s.goal).toBe("muscle"); expect(s.avoid).toEqual(["fish"]); expect(s.body.heightCm).toBe(165);
  });
});

describe("exercise videos", () => {
  it("can all open in the player inside the app", () => {
    const linked = [...LIBRARY_BY_ID.keys()].map((id) => videoFor(id)).filter((v) => v !== null);
    expect(linked.length).toBeGreaterThan(100);
    expect(linked.filter((v) => playerFor(v.url)?.watch !== v.url)).toEqual([]);
  });
});

describe("body progress photos", () => {
  const shot = (id: string, date: string, angle?: Photo["angle"]): Photo => ({ id, date, kind: "progress", blob: new Blob(), createdAt: 1, ...(angle ? { angle } : {}) });
  it("only compares photos taken from the same angle", () => {
    const list = [shot("f1", "2026-12-01", "front"), shot("b1", "2026-12-01", "back"), shot("f2", "2026-12-20", "front"), shot("s1", "2026-12-21", "side")];
    expect(firstAndLast(list)?.map((p) => p.id)).toEqual(["f1", "f2"]);
    expect(firstAndLast([list[0], list[1]])).toBeNull();
    expect(firstAndLast([shot("a", "2026-11-01"), shot("b", "2026-12-01")])?.map((p) => p.id)).toEqual(["a", "b"]);
  });
  it("suggests the angle you still need today", () => {
    expect(nextAngle([], "2026-12-22")).toBe("front");
    expect(nextAngle([shot("a", "2026-12-22", "front"), shot("b", "2026-12-01", "side")], "2026-12-22")).toBe("side");
  });
});
