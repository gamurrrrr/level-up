"""Builds src/services/nutrition/commonFoods.json from the USDA rows of the
TempoLife dataset (CC-BY-4.0, https://tempolife.app).
Usage: python3 -I scripts/build-foods.py path/to/tempolife-foods.csv
Each line below: USDA name (regex) | our name | serving words | grams per serving | other words people type"""
import csv, json, re, sys
PICKS = r"""
Egg, whole, cooked, scrambled$|Scrambled egg|1 large egg|61|eggs scrambled
Egg, whole, cooked, hard-boiled|Boiled egg|1 large egg|50|hard boiled egg,soft boiled egg
Egg, whole, cooked, fried|Fried egg|1 large egg|46|
Egg, whole, cooked, poached|Poached egg|1 large egg|50|
Egg, whole, raw, fresh|Egg|1 large egg|50|eggs,whole egg
Egg, white, raw, fresh|Egg white|1 egg white|33|egg whites
Bread, white, toasted|Toast, white|1 slice|25|toast,white toast
Bread, white$|White bread|1 slice|28|bread,slice of bread
Bread, whole-wheat|Whole wheat bread|1 slice|32|brown bread,wholemeal bread,whole grain bread
Bread, multi-grain$|Multigrain bread|1 slice|32|
Bread, rye$|Rye bread|1 slice|32|
Bread, french or vienna$|French bread or sourdough|1 slice|50|sourdough,baguette,sourdough toast
Bread, pita, white|Pita bread|1 pita|60|pita
Bread, naan, plain|Naan|1 piece|90|
Bagels, plain, with calcium|Bagel, plain|1 bagel|99|bagel
Muffins, English, plain, with|English muffin|1 muffin|57|
Croissants, butter|Croissant|1 medium|57|
Tortillas, ready-to-bake or -fry, flour|Flour tortilla|1 medium (8 in)|49|tortilla,wrap,tortillas
Tortillas, ready-to-bake or -fry, corn$|Corn tortilla|1 tortilla|26|
Pancakes, plain, frozen.*|Pancake|1 pancake|38|pancakes
Waffles, plain, frozen.*|Waffle|1 waffle|35|waffles
Butter, salted|Butter|1 tsp|5|
Oil, olive|Olive oil|1 tbsp|14|oil
Peanut butter, smooth style, with salt|Peanut butter|1 tbsp|16|pb
Nuts, almond butter|Almond butter|1 tbsp|16|
Cheese, cream$|Cream cheese|1 tbsp|15|
Salad dressing, mayonnaise, soybean and safflower oil|Mayonnaise|1 tbsp|14|mayo
Salad dressing, ranch.*|Ranch dressing|1 tbsp|15|ranch
Catsup$|Ketchup|1 tbsp|17|
Honey$|Honey|1 tbsp|21|
Syrups, maple$|Maple syrup|1 tbsp|20|syrup
Jams and preserves$|Jam|1 tbsp|20|jelly
Hummus, commercial|Hummus|2 tbsp|30|
Sugars, granulated|Sugar|1 tsp|4|
Bananas, raw|Banana|1 medium|118|
Apples, raw, with skin|Apple|1 medium|182|
Strawberries, raw|Strawberries|1 cup|152|strawberry
Blueberries, raw|Blueberries|1 cup|148|blueberry
Raspberries, raw|Raspberries|1 cup|123|raspberry
Oranges, raw$|Orange|1 medium|131|
Grapes, red or green|Grapes|1 cup|151|grape
Mangos, raw|Mango|1 cup pieces|165|
Pineapple, raw|Pineapple|1 cup chunks|165|
Watermelon, raw|Watermelon|1 cup diced|152|
Peaches,.*raw|Peach|1 medium|150|
Pears, raw$|Pear|1 medium|178|
Kiwifruit, green|Kiwi|1 fruit|69|
Dates, medjool|Medjool date|1 date|24|dates
Raisins, .*seedless|Raisins|small box|43|
Avocados, raw$|Avocado|half|100|avo
Chicken, breast, meat only, cooked, roasted|Chicken breast, cooked|1 palm-size piece|120|chicken,chicken breast,grilled chicken
Chicken, thigh, meat only, cooked, roasted|Chicken thigh, cooked|1 thigh|85|chicken thighs
Chicken, wing, meat and skin, cooked, roasted|Chicken wing|1 wing|34|wings
Chicken, drumstick, meat and skin, cooked, roasted|Chicken drumstick|1 drumstick|75|drumsticks
Chicken, ground, crumbles, cooked|Ground chicken, cooked|1 portion|100|
Turkey, ground, 93% lean, 7% fat, pan-broiled|Ground turkey, cooked|1 portion|100|turkey mince
Turkey breast, low salt|Deli turkey|3 slices|60|sliced turkey,turkey
Beef, ground, 90% lean meat / 10% fat, crumbles, cooked|Ground beef, lean, cooked|1 portion|100|mince,ground beef,beef mince,beef
Beef, top sirloin, steak, cooked, broiled|Sirloin steak, cooked|1 steak|170|steak
Pork, cured, bacon, pre-sliced, cooked|Bacon, cooked|1 slice|9|
Pork, fresh, loin, center loin \(chops\), bone-in|Pork chop|1 chop|120|pork
Ham, sliced, regular|Ham|2 slices|56|sliced ham
Sausage, Italian, pork.*cooked|Italian sausage, cooked|1 link|75|sausage
Fish, salmon, Atlantic, farmed, cooked|Salmon, cooked|1 fillet|140|
Fish, tuna, light, canned in water, drained|Canned tuna in water|1 small can|85|tuna
Fish, tilapia, cooked|Tilapia, cooked|1 fillet|87|white fish,fish
Fish, cod, Atlantic, cooked|Cod, cooked|1 fillet|140|
Crustaceans, shrimp, cooked|Shrimp, cooked|1 portion|85|prawns
Tofu, raw, firm|Tofu, firm|1 portion|126|
Tempeh$|Tempeh|1 portion|85|
Lentils, .*cooked, boiled|Lentils, cooked|half cup|99|lentil
Chickpeas .*cooked, boiled|Chickpeas, cooked|half cup|82|garbanzo
Beans, black, mature seeds, cooked, boiled|Black beans, cooked|half cup|86|beans
Beans, kidney, all types, mature seeds, cooked|Kidney beans, cooked|half cup|89|
Beans, baked, canned, plain|Baked beans|half cup|127|
Edamame, frozen, prepared|Edamame|half cup|78|
Rice, white, long-grain.*cooked|White rice, cooked|1 cup|158|rice
Rice, brown, long-grain, cooked|Brown rice, cooked|1 cup|195|
Quinoa, cooked|Quinoa, cooked|1 cup|185|
Couscous, cooked|Couscous, cooked|1 cup|157|
Pasta, cooked|Pasta, cooked|1 cup|140|spaghetti,noodles,macaroni
Pasta, whole-wheat, cooked|Whole wheat pasta, cooked|1 cup|140|
Cereals, oats, regular and quick and instant.*cooked|Oatmeal, cooked in water|1 cup|234|oatmeal,porridge
Cereals, oats, regular and quick, not fortified, dry|Oats, dry|half cup|40|oats,rolled oats
Snacks, granola bars, hard, plain|Granola bar|1 bar|28|
Cereals ready-to-eat, granola, homemade|Granola|half cup|61|
Yogurt, Greek, plain, nonfat|Greek yogurt, nonfat|1 container|170|greek yogurt,yogurt,yoghurt
Yogurt, Greek, plain, whole milk|Greek yogurt, whole milk|1 container|170|
Yogurt, plain, whole milk|Yogurt, plain whole milk|1 cup|245|
Milk, whole, 3.25%|Milk, whole|1 cup|244|milk
Milk, reduced fat, fluid, 2% milkfat, without added|Milk, 2%|1 cup|244|
Milk, nonfat, fluid, with added vitamin A|Milk, skim|1 cup|245|skimmed milk
Beverages, almond milk, unsweetened|Almond milk, unsweetened|1 cup|262|
Soymilk, original and vanilla, unfortified|Soy milk|1 cup|243|
Cheese, cheddar$|Cheddar cheese|1 slice|28|cheese
Cheese, mozzarella, part skim milk|Mozzarella|1 slice|28|
Cheese, feta|Feta|1 oz|28|
Cheese, parmesan, grated|Parmesan, grated|1 tbsp|5|
Cheese, cottage, lowfat, 2%|Cottage cheese, 2%|half cup|113|
Potatoes, baked, flesh and skin, without|Baked potato|1 medium|173|potato
Potatoes, mashed, home-prepared, whole milk and butter|Mashed potato|1 cup|210|
Potatoes, french fried, all types, salt added in processing, frozen|Fries, oven-heated|1 portion|85|fries,chips
Fast foods, potato, french fried|Fries, fast food|1 medium|117|
Sweet potato, cooked, baked in skin|Sweet potato, baked|1 medium|114|
Broccoli, cooked, boiled|Broccoli, cooked|1 cup|156|
Broccoli, raw|Broccoli, raw|1 cup|91|
Carrots, raw|Carrot|1 medium|61|
Spinach, raw|Spinach, raw|1 cup|30|
Spinach, cooked, boiled|Spinach, cooked|half cup|90|
Tomatoes, red, ripe, raw|Tomato|1 medium|123|
Cucumber, with peel|Cucumber|half cup|52|
Lettuce, cos|Romaine lettuce|1 cup|47|lettuce,salad leaves
Peppers, sweet, red, raw|Bell pepper|1 medium|119|pepper
Onions, raw|Onion|half cup|80|
Mushrooms, white, raw|Mushrooms|1 cup|70|
Corn, sweet, yellow, cooked, boiled|Corn, cooked|1 ear|103|sweetcorn
Peas, green, cooked, boiled|Peas, cooked|half cup|80|
Cauliflower, cooked, boiled|Cauliflower, cooked|1 cup|124|
Beans, snap, green, cooked, boiled|Green beans, cooked|1 cup|125|
Vegetables, mixed, frozen, cooked|Mixed vegetables, cooked|1 cup|182|vegetables,veggies,mixed veg,frozen vegetables,veg
Asparagus, cooked, boiled|Asparagus, cooked|half cup|90|
Kale, raw|Kale|1 cup|21|
Nuts, almonds$|Almonds|small handful|28|
Nuts, cashew nuts, raw|Cashews|small handful|28|
Nuts, walnuts, english|Walnuts|small handful|28|
Peanuts, all types, dry-roasted, with salt|Peanuts|small handful|28|
Seeds, chia seeds, dried|Chia seeds|1 tbsp|12|chia
Candies, milk chocolate$|Milk chocolate|1 bar|44|chocolate
Chocolate, dark, 70-85%|Dark chocolate|2 squares|20|
Cookies, chocolate chip, higher fat|Chocolate chip cookie|1 cookie|12|cookie,cookies
Ice creams, vanilla$|Vanilla ice cream|half cup|66|ice cream
Snacks, potato chips, plain, salted|Potato chips|1 small bag|28|crisps
Snacks, popcorn, air-popped$|Popcorn, air-popped|3 cups|24|popcorn
Snacks, pretzels, hard, plain, salted|Pretzels|1 oz|28|
Doughnuts, yeast-leavened, glazed|Glazed doughnut|1 medium|64|donut,doughnut
Pizza, cheese topping, regular crust.*|Cheese pizza|1 slice|107|pizza
Fast foods, pizza chain, 14. pizza, cheese topping, regular|Cheese pizza|1 slice|107|pizza
Fast foods, hamburger, single, regular patty, with condiments|Hamburger|1 burger|106|hamburger,burger
Fast foods, cheeseburger, single, regular patty, with condiments|Cheeseburger|1 burger|120|
Fast foods, chicken tenders|Chicken tenders|1 piece|28|nuggets
Beverages, coffee, brewed, prepared|Coffee, black|1 cup|237|coffee
Beverages, tea, black, brewed|Tea, black|1 cup|237|tea
Beverages, carbonated, cola$|Cola|1 can|368|coke,soda,pop
Orange juice, raw|Orange juice|1 cup|248|juice,oj
Beverages, Protein powder whey based|Whey protein powder|1 scoop|32|protein powder,protein shake,whey
Beverages, .*whey protein.*|Whey protein powder|1 scoop|32|protein powder,protein shake,whey
Beverages, protein powder.*|Whey protein powder|1 scoop|32|protein powder,protein shake,whey
Alcoholic beverage, wine, table, red$|Red wine|1 glass|147|wine
Alcoholic beverage, beer.*|Beer|1 can|356|
Soup, chicken noodle, canned, prepared.*|Chicken noodle soup|1 cup|248|chicken soup,soup
"""
rows=[r for r in csv.DictReader(open(sys.argv[1])) if r["source"]=="usda_sr_legacy"]
out,seen=[],set()
for line in PICKS.strip().split("\n"):
    pat,name,label,grams,alias=line.rsplit("|",4)
    if name in seen: continue
    m=next((r for r in rows if re.match(pat,r["name"],re.I)),None)
    if not m: print("MISSING",pat); continue
    seen.add(name)
    g=float(grams); f=lambda k:(round(float(m[k])*g/100,1) if m[k]!="" else None)
    slug="usda-"+re.sub(r"[^a-z0-9]+","-",name.lower()).strip("-")
    out.append(dict(id=slug,name=name,servingLabel=label,servingGrams=g,kcal=round(f("calories")),protein=f("protein"),carbs=f("carbs"),fat=f("fat"),fibre=f("fiber"),aliases=[a for a in alias.split(",") if a],ref=m["name"]))
json.dump(out,open("src/services/nutrition/commonFoods.json","w"),indent=0,ensure_ascii=False)
for o in out: print(o["name"],"|",o["servingLabel"],o["kcal"],o["protein"],o["carbs"],o["fat"],o["fibre"],"<-",o["ref"][:60])
