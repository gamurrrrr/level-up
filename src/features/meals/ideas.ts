/**
 * Simple meals for one, written for this app. Nutrition is added up from the built-in USDA foods,
 * using the grams in each row, so the numbers always match the ingredients.
 */
import type { AvoidTag, MealName, Nutrients } from "@/types/schema";
import { COMMON_BY_ID } from "@/services/nutrition/common";
import { foodToDraft, pickNutrients, totals, type DraftItem, type Totals } from "@/services/nutrition/logic";

/** How an ingredient is bought: the name on the list, its aisle, and words that find it in your groceries. */
interface Buy { name: string; category: string; words: string[]; not?: string[]; tags?: AvoidTag[] }
const VEG = "Fruit and veg", MEAT = "Meat and fish", DAIRY = "Dairy and eggs", GRAIN = "Bread and grains", PANTRY = "Pantry";
export const BUY: Record<string, Buy> = {
  "egg": { name: "Eggs", category: DAIRY, words: ["egg"], not: ["eggplant", "noodle", "plant", "chocolate"], tags: ["egg"] },
  "greek-yogurt-nonfat": { name: "Greek yogurt", category: DAIRY, words: ["greek yogurt", "greek yoghurt", "skyr"], tags: ["dairy"] },
  "cottage-cheese-2": { name: "Cottage cheese", category: DAIRY, words: ["cottage cheese"], tags: ["dairy"] },
  "milk-2": { name: "Milk", category: DAIRY, words: ["milk"], not: ["almond", "soy", "oat", "coconut", "chocolate"], tags: ["dairy"] },
  "soy-milk": { name: "Soy milk", category: DAIRY, words: ["soy milk"], tags: ["soy"] },
  "feta": { name: "Feta", category: DAIRY, words: ["feta"], tags: ["dairy"] },
  "cheddar-cheese": { name: "Cheddar cheese", category: DAIRY, words: ["cheddar", "shredded cheese", "mexican cheese"], tags: ["dairy"] },
  "mozzarella": { name: "Mozzarella", category: DAIRY, words: ["mozzarella"], tags: ["dairy"] },
  "parmesan-grated": { name: "Parmesan", category: DAIRY, words: ["parmesan"], tags: ["dairy"] },
  "chicken-breast-cooked": { name: "Chicken breast", category: MEAT, words: ["chicken breast", "chicken", "rotisserie chicken"], not: ["soup", "broth", "stock", "nugget", "wing", "sausage", "ground", "tender"], tags: ["meat"] },
  "ground-turkey-cooked": { name: "Ground turkey", category: MEAT, words: ["ground turkey", "turkey mince"], tags: ["meat"] },
  "ground-beef-lean-cooked": { name: "Lean ground beef", category: MEAT, words: ["ground beef", "beef mince"], tags: ["meat"] },
  "sirloin-steak-cooked": { name: "Sirloin steak", category: MEAT, words: ["steak", "beef strip"], tags: ["meat"] },
  "deli-turkey": { name: "Sliced turkey", category: MEAT, words: ["deli turkey", "sliced turkey", "turkey breast"], tags: ["meat"] },
  "salmon-cooked": { name: "Salmon", category: MEAT, words: ["salmon"], tags: ["fish"] },
  "canned-tuna-in-water": { name: "Canned tuna", category: PANTRY, words: ["tuna"], tags: ["fish"] },
  "shrimp-cooked": { name: "Shrimp", category: MEAT, words: ["shrimp", "prawn"], tags: ["fish"] },
  "tofu-firm": { name: "Firm tofu", category: PANTRY, words: ["tofu"], tags: ["soy"] },
  "edamame": { name: "Edamame", category: "Frozen", words: ["edamame"], tags: ["soy"] },
  "lentils-cooked": { name: "Lentils", category: PANTRY, words: ["lentil"], not: ["soup", "chip"] },
  "chickpeas-cooked": { name: "Chickpeas", category: PANTRY, words: ["chickpea", "garbanzo"] },
  "black-beans-cooked": { name: "Black beans", category: PANTRY, words: ["black bean"] },
  "white-rice-cooked": { name: "Rice", category: GRAIN, words: ["rice"], not: ["cake", "noodle", "vinegar", "cauliflower", "krispies", "cracker", "pudding", "milk"] },
  "quinoa-cooked": { name: "Quinoa", category: GRAIN, words: ["quinoa"] },
  "pasta-cooked": { name: "Pasta", category: GRAIN, words: ["pasta", "spaghetti", "penne", "macaroni", "fusilli", "linguine"], not: ["sauce"], tags: ["gluten"] },
  "oats-dry": { name: "Oats", category: GRAIN, words: ["oat", "oatmeal"], not: ["milk", "bar", "cookie"], tags: ["gluten"] },
  "whole-wheat-bread": { name: "Whole wheat bread", category: GRAIN, words: ["bread", "loaf"], not: ["crumb", "pita", "naan", "banana", "garlic"], tags: ["gluten"] },
  "flour-tortilla": { name: "Tortillas", category: GRAIN, words: ["tortilla", "wraps"], not: ["chip"], tags: ["gluten"] },
  "pita-bread": { name: "Pita bread", category: GRAIN, words: ["pita"], not: ["chip"], tags: ["gluten"] },
  "granola": { name: "Granola", category: GRAIN, words: ["granola"], not: ["bar"], tags: ["gluten", "nuts"] },
  "sweet-potato-baked": { name: "Sweet potatoes", category: VEG, words: ["sweet potato", "yam"], not: ["fries", "chip"] },
  "baked-potato": { name: "Potatoes", category: VEG, words: ["potato"], not: ["sweet", "chip", "salad", "fries"] },
  "broccoli-cooked": { name: "Broccoli", category: VEG, words: ["broccoli"] },
  "spinach-raw": { name: "Spinach", category: VEG, words: ["spinach"], not: ["dip"] },
  "bell-pepper": { name: "Bell peppers", category: VEG, words: ["bell pepper", "sweet pepper", "red pepper", "green pepper"], not: ["flake"] },
  "onion": { name: "Onions", category: VEG, words: ["onion"], not: ["powder", "ring", "green"] },
  "tomato": { name: "Tomatoes", category: VEG, words: ["tomato"], not: ["sauce", "paste", "soup", "ketchup"] },
  "cucumber": { name: "Cucumber", category: VEG, words: ["cucumber"] },
  "romaine-lettuce": { name: "Lettuce", category: VEG, words: ["lettuce", "romaine", "salad mix", "spring mix"] },
  "carrot": { name: "Carrots", category: VEG, words: ["carrot"], not: ["cake"] },
  "mushrooms": { name: "Mushrooms", category: VEG, words: ["mushroom"], not: ["soup"] },
  "mixed-vegetables-cooked": { name: "Frozen mixed vegetables", category: "Frozen", words: ["mixed vegetable", "stir fry vegetable", "frozen vegetable"] },
  "avocado": { name: "Avocado", category: VEG, words: ["avocado", "guacamole"], not: ["oil"] },
  "banana": { name: "Bananas", category: VEG, words: ["banana"], not: ["bread", "chip"] },
  "apple": { name: "Apples", category: VEG, words: ["apple"], not: ["juice", "sauce", "pineapple", "cider", "pie"] },
  "blueberries": { name: "Berries", category: VEG, words: ["blueberry", "blueberries", "berries", "strawberry", "strawberries", "raspberry", "raspberries"], not: ["jam"] },
  "peanut-butter": { name: "Peanut butter", category: PANTRY, words: ["peanut butter"], not: ["cup", "cookie"], tags: ["nuts"] },
  "almonds": { name: "Almonds", category: PANTRY, words: ["almond"], not: ["milk", "butter", "flour"], tags: ["nuts"] },
  "walnuts": { name: "Walnuts", category: PANTRY, words: ["walnut"], tags: ["nuts"] },
  "chia-seeds": { name: "Chia seeds", category: PANTRY, words: ["chia"] },
  "hummus": { name: "Hummus", category: VEG, words: ["hummus"] },
  "honey": { name: "Honey", category: PANTRY, words: ["honey"], not: ["mustard", "nut"] },
  "olive-oil": { name: "Olive oil", category: PANTRY, words: ["olive oil"] },
};
type Ing = [food: keyof typeof BUY & string, grams: number];
export interface Idea { id: string; name: string; meals: MealName[]; minutes: number; items: Ing[]; extra?: string; steps: string[]; also?: AvoidTag[] }

export const IDEAS: Idea[] = [
  { id: "berry-oats", name: "Overnight berry oats", meals: ["breakfast"], minutes: 5, items: [["oats-dry", 50], ["greek-yogurt-nonfat", 170], ["milk-2", 120], ["blueberries", 100], ["chia-seeds", 12]], steps: ["Stir everything together in a jar.", "Leave it in the fridge overnight, or for at least 2 hours.", "Top with a few more berries."] },
  { id: "pb-oats", name: "Peanut butter banana oats", meals: ["breakfast"], minutes: 7, items: [["oats-dry", 50], ["milk-2", 240], ["banana", 118], ["peanut-butter", 24]], steps: ["Cook the oats in the milk until creamy, about 5 minutes.", "Slice the banana on top.", "Swirl in the peanut butter."] },
  { id: "yogurt-bowl", name: "Yogurt berry crunch bowl", meals: ["breakfast", "snacks"], minutes: 3, items: [["greek-yogurt-nonfat", 220], ["blueberries", 120], ["granola", 35], ["honey", 10]], steps: ["Spoon the yogurt into a bowl.", "Add berries and granola.", "Finish with a little honey."] },
  { id: "egg-toast", name: "Eggs and avocado toast", meals: ["breakfast", "lunch"], minutes: 10, items: [["egg", 100], ["whole-wheat-bread", 64], ["avocado", 60], ["tomato", 80]], extra: "Salt, pepper", steps: ["Cook the eggs how you like them, until the whites are set.", "Toast the bread and mash the avocado on top.", "Add the eggs and sliced tomato."] },
  { id: "veggie-scramble", name: "Veggie cheese scramble", meals: ["breakfast", "lunch"], minutes: 10, items: [["egg", 150], ["spinach-raw", 45], ["bell-pepper", 60], ["feta", 28], ["whole-wheat-bread", 32]], extra: "A little oil or butter", steps: ["Soften the pepper in a pan for 3 minutes, then wilt the spinach.", "Add beaten eggs and stir gently until set.", "Crumble the feta on top and eat with toast."] },
  { id: "soy-smoothie", name: "Banana berry soy smoothie", meals: ["breakfast", "snacks"], minutes: 5, items: [["soy-milk", 350], ["banana", 118], ["blueberries", 100], ["peanut-butter", 16]], steps: ["Put everything in a blender.", "Blend until smooth. Add ice if you like it cold."] },
  { id: "cottage-toast", name: "Cottage cheese tomato toast", meals: ["breakfast", "snacks"], minutes: 5, items: [["cottage-cheese-2", 150], ["whole-wheat-bread", 64], ["tomato", 100]], extra: "Black pepper", steps: ["Toast the bread.", "Spread the cottage cheese on thickly.", "Top with sliced tomato and pepper."] },

  { id: "chicken-bowl", name: "Chicken rice bowl", meals: ["lunch", "dinner"], minutes: 25, items: [["chicken-breast-cooked", 130], ["white-rice-cooked", 180], ["broccoli-cooked", 120], ["avocado", 50]], extra: "Soy sauce or lemon (soy sauce has gluten and soy)", steps: ["Cook the rice.", "Pan-fry the chicken until it's no longer pink inside (74°C or 165°F).", "Steam the broccoli for 4 minutes.", "Put it all in a bowl with avocado."] },
  { id: "chicken-wrap", name: "Chicken hummus wrap", meals: ["lunch"], minutes: 10, items: [["chicken-breast-cooked", 110], ["flour-tortilla", 65], ["hummus", 40], ["romaine-lettuce", 40], ["cucumber", 60]], steps: ["Spread hummus over the tortilla.", "Add cooked chicken, lettuce and cucumber.", "Roll it up tightly and cut in half."] },
  { id: "tuna-potato", name: "Tuna loaded potato", meals: ["lunch", "dinner"], minutes: 12, items: [["baked-potato", 260], ["canned-tuna-in-water", 100], ["greek-yogurt-nonfat", 50], ["cheddar-cheese", 28], ["cucumber", 80]], extra: "Lemon, pepper", steps: ["Prick the potato and microwave it for 7 to 10 minutes, until soft.", "Mix the tuna with yogurt, lemon and pepper.", "Fill the potato, melt the cheddar on top and eat with cucumber."] },
  { id: "turkey-sandwich", name: "Turkey cheddar sandwich", meals: ["lunch"], minutes: 7, items: [["whole-wheat-bread", 64], ["deli-turkey", 90], ["cheddar-cheese", 28], ["romaine-lettuce", 30], ["apple", 182]], extra: "Mustard", steps: ["Layer turkey, cheddar and lettuce on the bread.", "Add mustard if you like it.", "Have the apple on the side."] },
  { id: "chickpea-salad", name: "Chickpea feta salad", meals: ["lunch"], minutes: 10, items: [["chickpeas-cooked", 200], ["cucumber", 100], ["tomato", 120], ["feta", 42], ["olive-oil", 10]], extra: "Lemon, herbs", steps: ["Drain and rinse the chickpeas.", "Chop the cucumber and tomato.", "Toss with feta, oil and lemon."] },
  { id: "lentil-quinoa", name: "Lentil quinoa bowl", meals: ["lunch", "dinner"], minutes: 20, items: [["lentils-cooked", 180], ["quinoa-cooked", 140], ["carrot", 60], ["spinach-raw", 45], ["olive-oil", 10]], extra: "Lemon, cumin", steps: ["Cook the quinoa, or use a ready pouch.", "Warm the lentils with grated carrot and cumin.", "Stir in the spinach until it wilts, then add oil and lemon."] },
  { id: "hummus-pita", name: "Hummus veggie pita plate", meals: ["lunch", "snacks"], minutes: 7, items: [["pita-bread", 60], ["hummus", 70], ["carrot", 80], ["cucumber", 80], ["egg", 50]], steps: ["Boil the egg for 9 minutes, or use one you made earlier.", "Warm the pita and cut it into triangles.", "Serve with hummus, veggies and the egg."] },

  { id: "salmon-sweet-potato", name: "Salmon and sweet potato", meals: ["dinner"], minutes: 35, items: [["salmon-cooked", 130], ["sweet-potato-baked", 180], ["broccoli-cooked", 130], ["olive-oil", 7]], extra: "Lemon, garlic", steps: ["Cut the sweet potato into cubes, toss with oil and roast at 200°C (400°F) for 15 minutes.", "Add the salmon and broccoli to the tray for 12 to 15 minutes more.", "It's ready when the salmon flakes easily."] },
  { id: "turkey-tacos", name: "Turkey black bean tacos", meals: ["dinner"], minutes: 20, items: [["ground-turkey-cooked", 110], ["black-beans-cooked", 86], ["flour-tortilla", 75], ["tomato", 80], ["romaine-lettuce", 30], ["cheddar-cheese", 20]], extra: "Taco spices", steps: ["Brown the turkey with taco spices until there is no pink left.", "Stir in the beans and warm through.", "Fill the tortillas and top with tomato, lettuce and cheese."] },
  { id: "beef-stir-fry", name: "Steak veggie stir-fry", meals: ["dinner"], minutes: 20, items: [["sirloin-steak-cooked", 120], ["mixed-vegetables-cooked", 200], ["white-rice-cooked", 170], ["olive-oil", 7]], extra: "Soy sauce, garlic, ginger", also: ["soy", "gluten"], steps: ["Start the rice.", "Fry thin strips of steak in a hot pan for 2 to 3 minutes, then take them out.", "Stir-fry the vegetables for 5 minutes.", "Add the steak back with soy sauce, garlic and ginger."] },
  { id: "bolognese", name: "Beef and veggie bolognese", meals: ["dinner"], minutes: 30, items: [["ground-beef-lean-cooked", 110], ["pasta-cooked", 200], ["tomato", 200], ["onion", 60], ["mushrooms", 70], ["parmesan-grated", 10]], extra: "Garlic, Italian herbs", steps: ["Soften the onion and mushrooms, then brown the beef until there is no pink left.", "Add chopped tomatoes and herbs and simmer for 15 minutes.", "Serve on pasta with parmesan."] },
  { id: "chicken-pasta", name: "Creamy chicken spinach pasta", meals: ["dinner"], minutes: 20, items: [["chicken-breast-cooked", 120], ["pasta-cooked", 200], ["spinach-raw", 60], ["greek-yogurt-nonfat", 80], ["parmesan-grated", 15]], extra: "Garlic, pepper", steps: ["Cook the pasta and keep a splash of its water.", "Fry the chicken until it's no longer pink inside, then wilt the spinach.", "Take it off the heat and stir in yogurt, parmesan and the pasta water."] },
  { id: "tofu-stir-fry", name: "Crispy tofu stir-fry", meals: ["dinner"], minutes: 25, items: [["tofu-firm", 200], ["mixed-vegetables-cooked", 180], ["white-rice-cooked", 170], ["olive-oil", 10]], extra: "Soy sauce, garlic", also: ["gluten"], steps: ["Press the tofu dry and cut it into cubes.", "Fry until golden on all sides, about 10 minutes.", "Add the vegetables for 5 minutes, then soy sauce and garlic.", "Serve on rice."] },
  { id: "lentil-potato", name: "Lentil sweet potato stew", meals: ["dinner"], minutes: 35, items: [["lentils-cooked", 220], ["sweet-potato-baked", 180], ["tomato", 150], ["onion", 60], ["spinach-raw", 30], ["olive-oil", 10]], extra: "Curry powder, stock", steps: ["Soften the onion in oil with curry powder.", "Add cubed sweet potato, tomatoes and stock and simmer for 20 minutes.", "Stir in the lentils and spinach for the last 5 minutes."] },
  { id: "shrimp-rice", name: "Garlic shrimp fried rice", meals: ["dinner"], minutes: 15, items: [["shrimp-cooked", 130], ["white-rice-cooked", 180], ["egg", 50], ["mixed-vegetables-cooked", 150], ["olive-oil", 10]], extra: "Soy sauce, garlic", also: ["soy", "gluten"], steps: ["Fry the vegetables and garlic for 4 minutes.", "Add the shrimp and cook until pink all over.", "Push it aside, scramble the egg, then stir in cold cooked rice until steaming hot."] },
  { id: "black-bean-bowl", name: "Black bean burrito bowl", meals: ["lunch", "dinner"], minutes: 15, items: [["black-beans-cooked", 200], ["white-rice-cooked", 160], ["bell-pepper", 100], ["avocado", 60], ["tomato", 80]], extra: "Lime, chilli, cumin", steps: ["Warm the beans with cumin and chilli.", "Fry the pepper until soft.", "Serve on rice with tomato, avocado and lime."] },
  { id: "pita-pizza", name: "Mini pita pizzas", meals: ["dinner", "lunch"], minutes: 15, items: [["pita-bread", 90], ["mozzarella", 70], ["tomato", 120], ["mushrooms", 70], ["spinach-raw", 30]], extra: "Dried oregano", steps: ["Top the pitas with chopped tomato, spinach, mushrooms and mozzarella.", "Bake at 220°C (425°F) for 8 to 10 minutes, until bubbling."] },
  { id: "chicken-potatoes", name: "Sheet pan chicken and potatoes", meals: ["dinner"], minutes: 40, items: [["chicken-breast-cooked", 140], ["baked-potato", 220], ["bell-pepper", 120], ["onion", 80], ["olive-oil", 10]], extra: "Paprika, garlic", steps: ["Cut the potatoes small, toss with oil and roast at 200°C (400°F) for 15 minutes.", "Add chicken, pepper and onion for 20 to 25 minutes.", "The chicken is done at 74°C (165°F), with no pink inside."] },

  { id: "apple-pb", name: "Apple with peanut butter", meals: ["snacks"], minutes: 2, items: [["apple", 182], ["peanut-butter", 24]], steps: ["Slice the apple and dip it in the peanut butter."] },
  { id: "edamame-snack", name: "Salty edamame", meals: ["snacks"], minutes: 5, items: [["edamame", 155]], extra: "Sea salt", steps: ["Steam or microwave the edamame for about 4 minutes.", "Sprinkle with salt."] },
  { id: "trail-mix", name: "Fruit and nut plate", meals: ["snacks"], minutes: 2, items: [["almonds", 20], ["walnuts", 10], ["blueberries", 150]], steps: ["Put the nuts and berries on a plate."] },
  { id: "yogurt-banana", name: "Honey banana yogurt", meals: ["snacks", "breakfast"], minutes: 2, items: [["greek-yogurt-nonfat", 200], ["banana", 118], ["honey", 10]], steps: ["Slice the banana over the yogurt.", "Drizzle with honey."] },
  { id: "roast-chickpeas", name: "Crunchy roasted chickpeas", meals: ["snacks"], minutes: 30, items: [["chickpeas-cooked", 140], ["olive-oil", 7]], extra: "Paprika, salt", steps: ["Dry the chickpeas well and toss with oil and paprika.", "Roast at 200°C (400°F) for about 25 minutes, until crunchy."] },
];
export const IDEA_BY_ID = new Map(IDEAS.map((i) => [i.id, i]));

const food = (key: string) => COMMON_BY_ID.get(`usda-${key}`)!;
/** The meal as diary items, one for each ingredient. */
export const ideaItems = (i: Idea): DraftItem[] => i.items.map(([key, g]) => { const f = food(key); return { ...foodToDraft(f, Math.round((g / f.servingGrams!) * 100) / 100), estimated: true }; });
export const ideaTotals = (i: Idea): Totals["sum"] => totals(i.items.map(([key, g]) => { const f = food(key); return { ...(pickNutrients(f) as Nutrients), qty: g / f.servingGrams! }; })).sum;
export const ideaTags = (i: Idea): Set<AvoidTag> => new Set([...i.items.flatMap(([k]) => BUY[k].tags ?? []), ...(i.also ?? [])]);
