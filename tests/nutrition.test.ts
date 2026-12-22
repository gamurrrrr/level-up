import { describe, expect, it } from "vitest";
import { COMMON_FOODS, matchFoods } from "@/services/nutrition/common";
import { describeMeal } from "@/services/nutrition/describe";
import { recipePerServing, totals } from "@/services/nutrition/logic";
import { fromOpenFoodFacts, fromUsda } from "@/services/nutrition/online";
import { expandUpcE, normaliseBarcode } from "@/services/barcode/code";
import { importCsv, importLines } from "@/services/walmart/importList";
import { food, grocery } from "@/types/schema";
import { mealReply } from "@/services/ai/schemas";

const names = (t: string) => describeMeal(t, COMMON_FOODS).items.map((i) => `${i.qty} ${i.name}`);
describe("describing a meal", () => {
  it("handles the example from the plan", () => {
    const r = describeMeal("I had two scrambled eggs, two slices of toast with butter and a small banana.", COMMON_FOODS);
    expect(r.unknown).toEqual([]);
    expect(r.items.map((i) => `${i.qty} ${i.name}`)).toEqual(["2 Scrambled egg", "2 Toast, white", "1 Butter", "0.75 Banana"]);
    expect(r.items.every((i) => i.estimated)).toBe(true);
  });
  it("understands grams, halves and fractions", () => {
    expect(names("200g chicken breast and 1 1/2 cups rice")).toEqual(["1.67 Chicken breast, cooked", "1.5 White rice, cooked"]);
    expect(names("half an avocado")).toEqual(["0.5 Avocado"]);
    expect(names("chicken, rice and vegetables for dinner")).toEqual(["1 Chicken breast, cooked", "1 White rice, cooked", "1 Mixed vegetables, cooked"]);
  });
  it("asks instead of guessing when it does not know", () => {
    const r = describeMeal("a bowl of my aunt's jollof stew and an apple", COMMON_FOODS);
    expect(r.items.map((i) => i.name)).toEqual(["Apple"]);
    expect(r.unknown).toHaveLength(1);
    expect(describeMeal("", COMMON_FOODS)).toEqual({ items: [], unknown: [] });
  });
});
describe("food data", () => {
  it("common foods are valid and calories roughly agree with protein, carbs and fat", () => {
    expect(new Set(COMMON_FOODS.map((f) => f.id)).size).toBe(COMMON_FOODS.length);
    for (const f of COMMON_FOODS) {
      expect(food.safeParse(f).success, f.name).toBe(true);
      if (/wine|beer/i.test(f.name)) continue; // alcohol has calories of its own
      const est = 4 * f.protein! + 4 * f.carbs! + 9 * f.fat!;
      expect(Math.abs(est - f.kcal!), `${f.name} ${est} vs ${f.kcal}`).toBeLessThan(Math.max(20, f.kcal! * 0.3));
    }
  });
  it("search finds plain names first", () => {
    expect(matchFoods(COMMON_FOODS, "banana")[0].name).toBe("Banana");
    expect(matchFoods(COMMON_FOODS, "eggs")[0].name).toBe("Egg");
    expect(matchFoods(COMMON_FOODS, "zzz")).toEqual([]);
  });
  it("keeps unknown nutrients unknown", () => {
    const t = totals([{ kcal: 100, protein: 5, carbs: 1, fat: 1, fibre: null, qty: 2 }]);
    expect(t.sum.kcal).toBe(200);
    expect(t.unknown.fibre).toBe(1);
    expect(recipePerServing([{ qty: 2, food: { kcal: 100, protein: 10, carbs: 0, fat: 0, fibre: null } }], 4)).toEqual({ kcal: 50, protein: 5, carbs: 0, fat: 0, fibre: null });
  });
  it("reads Open Food Facts products per serving, with gaps and kilojoules", () => {
    const f = fromOpenFoodFacts({ product_name: "Oat bar", brands: "Brand A,Brand B", serving_size: "40 g", serving_quantity: "40", nutriments: { "energy-kcal_100g": 400, proteins_100g: "10", carbohydrates_100g: 60, fat_100g: 12 } }, "0123");
    expect(f).toMatchObject({ kcal: 160, protein: 4, carbs: 24, fat: 4.8, fibre: null, brand: "Brand A", servingLabel: "40 g" });
    expect(fromOpenFoodFacts({ product_name: "X", nutriments: { "energy-kj_100g": 418.4 } })?.kcal).toBe(100);
    expect(fromOpenFoodFacts({ product_name: "", nutriments: {} })).toBeNull();
    expect(fromOpenFoodFacts("nonsense")).toBeNull();
  });
  it("reads USDA foods", () => {
    const f = fromUsda({ fdcId: 1, description: "Cheese", foodNutrients: [{ nutrientNumber: "208", value: 400, unitName: "KCAL" }, { nutrientNumber: "203", value: 25 }], servingSize: 28, servingSizeUnit: "g" });
    expect(f).toMatchObject({ kcal: 112, protein: 7, fat: null, servingGrams: 28 });
  });
});
describe("barcodes", () => {
  it("accepts real codes and rejects typing mistakes", () => {
    expect(normaliseBarcode("3017620422003")).toBe("3017620422003");
    expect(normaliseBarcode("036000291452")).toBe("0036000291452");
    expect(normaliseBarcode("3017620422004")).toBeNull();
    expect(normaliseBarcode("123")).toBeNull();
    expect(expandUpcE("04252614")).toBe("0042100005264");
  });
});
describe("grocery import", () => {
  it("reads a CSV with quotes, and keeps the newest of repeats", () => {
    const r = importCsv('Order Date,Product Name,Qty\n2026-12-01,"Chicken breast, boneless",2\n2026-12-10,"Chicken breast, boneless",1\n13/12/2026,Greek yogurt,3\n')!;
    expect(r).toHaveLength(2);
    expect(r[0]).toMatchObject({ purchaseDate: "2026-12-10", category: "Meat and fish" });
    expect(r[1].purchaseDate).toBe("2026-12-13");
    expect(importCsv("a,b\n1,2")).toBeNull();
  });
  it("reads receipt lines and skips totals", () => {
    const r = importLines("GV LARGE EGGS 12CT 007874203952 3.97 D\n2 x Bananas $1.20\nSUBTOTAL 5.17\nVISA 1234\nTOTAL $5.17\n");
    expect(r.map((x) => x.name)).toEqual(["GV LARGE EGGS 12CT", "Bananas"]);
    expect(r[1].quantity).toBe("2");
  });
  it("record shapes are enforced", () => {
    expect(grocery.safeParse({ id: "1", name: "" }).success).toBe(false);
    expect(mealReply.safeParse({ items: [{ name: "x", quantity: 1, serving: "1", grams: null, kcal: -5, protein: 0, carbs: 0, fat: 0, fibre: null, groceryId: null, note: null }], question: null }).success).toBe(false);
  });
});
