import { beforeEach, describe, expect, it } from "vitest";
import { db, getSettings, saveSettings } from "@/database/db";
import * as S from "@/types/schema";
import { addStarterMeals, starterMeals } from "@/features/nutrition/starterMeals";

beforeEach(async () => { for (const t of db.tables) await t.clear(); });
describe("ready-made meals", () => {
  it("have numbers that add up", () => {
    for (const f of starterMeals()) {
      expect(S.food.safeParse(f).success).toBe(true);
      // Calories should match protein, carbs and fat within rounding and fibre.
      const macros = f.protein! * 4 + f.carbs! * 4 + f.fat! * 9;
      expect(Math.abs(macros - f.kcal!) / f.kcal!).toBeLessThan(0.08);
    }
  });
  it("are added once, keep edits, and stay deleted", async () => {
    await db.foods.add({ id: "mine", name: "My soup", source: "custom", servingLabel: "1 bowl", kcal: 200, protein: 10, carbs: 20, fat: 5, fibre: 3, updatedAt: 1 });
    await saveSettings({ goal: "lose", unit: "kg" });
    await addStarterMeals(); expect(await db.foods.count()).toBe(5);
    await db.foods.update("gift-thigh", { name: "My thigh plate" }); await db.foods.delete("gift-quesadilla");
    await addStarterMeals(); await addStarterMeals();
    expect((await db.foods.toArray()).map((f) => f.name).sort()).toEqual(["2 chicken drumsticks, sweet potato, stir fry and salad", "Garlic shrimp stir fry with rice, spring mix and yogurt dressing", "My soup", "My thigh plate"]);
    expect(await getSettings()).toMatchObject({ goal: "lose", unit: "kg" }); expect(await db.diary.count()).toBe(0);
  });
});
