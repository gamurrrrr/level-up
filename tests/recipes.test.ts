// @vitest-environment happy-dom
import { describe, expect, it } from "vitest";
import { foodName, fromBox, fromHtml, fromText, isoMinutes, lookOver, niceNumber, playerFor, readAmount, readRecipe, scaleLine, toBox } from "@/features/recipes/read";
import { fromLink } from "@/features/recipes/web";

const texts = (x: { text: string }[]) => x.map((i) => i.text);
const data = {
  "@context": "https://schema.org", "@graph": [{ "@type": "WebPage", name: "x" }, {
    "@type": ["Recipe", "NewsArticle"], name: "Lemon &amp; Herb Chicken", author: { "@type": "Person", name: "Sam Cook" }, recipeYield: ["4", "4 servings"], prepTime: "PT15M", cookTime: "PT1H",
    recipeIngredient: ["1 &frac12; lb chicken thighs", "2 tbsp olive oil", "salt, to taste"],
    recipeInstructions: [{ "@type": "HowToSection", name: "Marinate", itemListElement: [{ "@type": "HowToStep", text: "Mix the <b>oil</b> &amp; herbs." }] }, { "@type": "HowToSection", name: "Bake", itemListElement: [{ "@type": "HowToStep", text: "Bake at 400°F for 1 hour." }] }],
    nutrition: { "@type": "NutritionInformation", calories: "420 kcal", proteinContent: "35 g", fatContent: "28 g" }, video: { "@type": "VideoObject", embedUrl: "https://www.youtube.com/embed/abcdefghijk" },
  }],
};

describe("reading website recipe data", () => {
  it("copies everything exactly", () => {
    const d = fromHtml(`<html><head><script type="application/ld+json">{bad json</script><script type="application/ld+json">${JSON.stringify(data)}</script></head></html>`, "https://food.example/lemon")!;
    expect(d.how).toBe("data"); expect(d.name).toBe("Lemon & Herb Chicken"); expect(d.by).toBe("Sam Cook"); expect(d.servings).toBe(4); expect(d.minutes).toBe(75);
    expect(texts(d.ingredients)).toEqual(["1 ½ lb chicken thighs", "2 tbsp olive oil", "salt, to taste"]);
    expect(d.steps).toEqual([{ text: "Mix the oil & herbs.", section: "Marinate" }, { text: "Bake at 400°F for 1 hour.", section: "Bake" }]);
    expect(d.nutrition).toEqual({ kcal: 420, protein: 35, carbs: null, fat: 28, fibre: null });
    expect(playerFor(d.video)?.src).toContain("youtube-nocookie.com/embed/abcdefghijk");
  });
  it("reads what the iPhone shortcut copies, and falls back to the page text", () => {
    expect(readRecipe(JSON.stringify({ levelUp: 1, url: "https://food.example/a", ld: [JSON.stringify(data)], text: "" }))?.url).toBe("https://food.example/a");
    const t = readRecipe(JSON.stringify({ levelUp: 1, url: "https://food.example/b", ld: [], text: "Toast\nIngredients\n1 slice bread\nMethod\nToast it." }))!;
    expect(t.name).toBe("Toast"); expect(t.url).toBe("https://food.example/b");
  });
  it("splits steps written as one block", () => {
    const d = readRecipe(JSON.stringify({ "@type": "Recipe", name: "Soup", recipeIngredient: ["1 onion"], recipeInstructions: "1. Chop the onion.\n2. Simmer for 1.5 hours." }))!;
    expect(texts(d.steps)).toEqual(["Chop the onion.", "Simmer for 1.5 hours."]);
  });
  it("reads a recipe plugin box with groups", () => {
    const d = fromHtml(`<div class="wprm-recipe-container"><h2 class="wprm-recipe-name">Pasta</h2><span class="wprm-recipe-servings">2</span>
      <div class="wprm-recipe-ingredient-group"><h4 class="wprm-recipe-group-name">Sauce</h4><ul><li class="wprm-recipe-ingredient"><span class="wprm-checkbox-container"><input type="checkbox"></span><span class="wprm-recipe-ingredient-amount">1</span> <span class="wprm-recipe-ingredient-unit">cup</span> <span class="wprm-recipe-ingredient-name">cream</span></li></ul></div>
      <div class="wprm-recipe-instruction-group"><ul><li><div class="wprm-recipe-instruction-text"><span>Warm the cream.</span></div></li></ul></div></div>`)!;
    expect(d.name).toBe("Pasta"); expect(d.servings).toBe(2); expect(d.ingredients).toEqual([{ text: "1 cup cream", section: "Sauce" }]); expect(texts(d.steps)).toEqual(["Warm the cream."]);
  });
  it("reads times", () => { expect(isoMinutes("PT1H30M")).toBe(90); expect(isoMinutes("P0DT0H25M")).toBe(25); expect(isoMinutes("PT0M")).toBeNull(); expect(isoMinutes("soon")).toBeNull(); });
});

describe("reading a pasted caption", () => {
  it("handles a neat caption with emojis and hashtags", () => {
    const d = fromText(`HIGH PROTEIN CHICKEN ALFREDO 🍝🔥

Serves 4
520 calories | 48g protein | 45g carbs | 14g fat

Ingredients:
• 1.5 lb chicken breast
• 8 oz pasta
• 1 ½ cups milk
• 1/2 cup parmesan
• Salt & pepper to taste

For the sauce:
- 200g cottage cheese
- 3 cloves garlic

Instructions:
1️⃣ Boil the pasta.
2️⃣ Blend the cottage cheese, milk and garlic until smooth.
3. Cook chicken for 6-7 minutes per side, then combine.

Follow @someone for more!
#highprotein #mealprep`)!;
    expect(d.name).toBe("HIGH PROTEIN CHICKEN ALFREDO"); expect(d.servings).toBe(4);
    expect(d.nutrition).toEqual({ kcal: 520, protein: 48, carbs: 45, fat: 14, fibre: null });
    expect(texts(d.ingredients)).toEqual(["1.5 lb chicken breast", "8 oz pasta", "1 ½ cups milk", "1/2 cup parmesan", "Salt & pepper to taste", "200g cottage cheese", "3 cloves garlic"]);
    expect(d.ingredients[5].section).toBe("For the sauce");
    expect(texts(d.steps)).toEqual(["Boil the pasta.", "Blend the cottage cheese, milk and garlic until smooth.", "Cook chicken for 6-7 minutes per side, then combine."]);
    expect(d.left).toEqual(["Follow @someone for more!", "#highprotein #mealprep"]);
  });
  it("handles a caption with no headings", () => {
    const d = fromText(`Easy protein bagels ✨
1 cup flour
1 cup Greek yogurt
2 tsp baking powder
1 egg
Mix the flour, yogurt and baking powder into a dough.
Shape into 4 bagels and brush with egg.
Air fry at 330F for 12 minutes`)!;
    expect(d.name).toBe("Easy protein bagels"); expect(d.ingredients).toHaveLength(4);
    expect(d.steps.length + d.left.length + d.ingredients.length).toBe(7);
    expect(texts(d.steps)[0]).toMatch(/^Mix/);
  });
  it("handles ingredients in one line", () => {
    const d = fromText("Overnight oats\nIngredients: 1/2 cup oats, 1 cup milk (any kind, really), 1 tbsp chia seeds\nMethod: Stir and chill overnight.")!;
    expect(texts(d.ingredients)).toEqual(["1/2 cup oats", "1 cup milk (any kind, really)", "1 tbsp chia seeds"]); expect(texts(d.steps)).toEqual(["Stir and chill overnight."]);
  });
  it("loses nothing: every line is used or shown as left over", () => {
    const lines = ["Best ever dip", "I made this for a party and wow it was a hit with everyone there", "Ingredients", "1 can beans", "some chili oil", "Directions", "Mash.", "Tips:", "Great with chips"];
    const d = fromText(lines.join("\n"))!;
    const all = [d.name, ...texts(d.ingredients), ...texts(d.steps), d.notes ?? "", ...d.left].join("\n");
    for (const l of lines.filter((x) => !["Ingredients", "Directions", "Tips:"].includes(x))) expect(all).toContain(l);
  });
  it("says so when there is no recipe, and points out gaps", () => {
    expect(readRecipe("so yummy, comment RECIPE and I'll send it!")).toBeNull();
    const d = fromText("Dip\nIngredients\nbeans\n1 lime")!;
    const hints = lookOver(d).join(" ");
    expect(hints).toContain("beans"); expect(hints).toContain("No steps"); expect(hints).toContain("how many");
  });
});

describe("amounts", () => {
  it("reads amounts and names", () => {
    expect(readAmount("1 ½ cups milk")).toMatchObject({ from: 1.5, unit: "cups", name: "milk" });
    expect(readAmount("2-3 cloves garlic, minced")).toMatchObject({ from: 2, to: 3, name: "garlic" });
    expect(readAmount("1 1/2 lb ground beef")).toMatchObject({ from: 1.5, unit: "lb" });
    expect(readAmount("200g cottage cheese")).toMatchObject({ from: 200, unit: "g", name: "cottage cheese" });
    expect(readAmount("2 garlic cloves")).toMatchObject({ from: 2, unit: "", name: "garlic cloves" });
    expect(readAmount("salt")).toBeNull();
    expect(foodName("1 (14 oz) can black beans, drained")).toContain("black beans");
  });
  it("changes servings without touching the words", () => {
    expect(scaleLine("1 ½ cups milk", 2).text).toBe("3 cups milk");
    expect(scaleLine("1 cup rice", 0.5).text).toBe("½ cup rice");
    expect(scaleLine("2-3 cloves garlic", 2).text).toBe("4 to 6 cloves garlic");
    expect(scaleLine("200g beef", 1.5).text).toBe("300 g beef");
    expect(scaleLine("salt to taste", 2).text).toBe("salt to taste");
    expect(scaleLine("1 cup (240 ml) milk", 2).second).toBe(true);
    expect(scaleLine("1 cup milk", 1).text).toBe("1 cup milk");
    expect(niceNumber(1 / 3 * 2)).toBe("⅔"); expect(niceNumber(0.99)).toBe("1");
  });
  it("edit boxes keep sections", () => {
    const l = [{ text: "1 egg" }, { text: "2 tbsp soy sauce", section: "Sauce" }, { text: "1 tsp honey", section: "Sauce" }];
    expect(toBox(l)).toBe("1 egg\nSauce:\n2 tbsp soy sauce\n1 tsp honey"); expect(fromBox(toBox(l))).toEqual(l);
  });
});

describe("links", () => {
  it("only makes official players", () => {
    expect(playerFor("https://www.instagram.com/reel/AbC_12-x/?igsh=abc")?.src).toBe("https://www.instagram.com/reel/AbC_12-x/embed/");
    expect(playerFor("https://www.instagram.com/cook.name/reel/AbC/")?.watch).toBe("https://www.instagram.com/reel/AbC/");
    expect(playerFor("https://youtu.be/abcdefghijk?si=1")?.site).toBe("YouTube"); expect(playerFor("https://youtube.com/shorts/abcdefghijk")?.site).toBe("YouTube");
    for (const bad of ["https://instagram.com.evil.example/reel/a/", "javascript:alert(1)", "https://www.instagram.com/someone/", ""]) expect(playerFor(bad)).toBeNull();
  });
  it("asks the blog's public door first, never Instagram, and is honest when blocked", async () => {
    const asked: string[] = [];
    const blog = (async (u: string) => { asked.push(u); return new Response(JSON.stringify([{ title: { rendered: "Lemon" }, content: { rendered: "<p>hi</p>" }, yoast_head_json: { schema: data } }])); }) as unknown as typeof fetch;
    const a = await fromLink("https://food.example/lemon-chicken/", blog);
    expect(a.ok && a.draft.ingredients.length).toBe(3); expect(asked).toEqual(["https://food.example/wp-json/wp/v2/posts?slug=lemon-chicken"]);
    const no = (async () => { throw new TypeError("blocked"); }) as unknown as typeof fetch;
    expect(await fromLink("https://food.example/x", no)).toEqual({ ok: false, why: "blocked" });
    asked.length = 0;
    expect(await fromLink("https://www.instagram.com/reel/abc/", blog)).toEqual({ ok: false, why: "video" }); expect(asked).toEqual([]);
  });
});
