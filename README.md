# LEVEL UP

A personal fitness, food and self-care tracker for iPhone, with a cute 8-bit look and a pixel coach called Pip. It is a PWA: a website that installs on the Home Screen, opens full screen and works offline.

## How it is built, in plain English

| Piece | What it does | Why this one |
|---|---|---|
| React + TypeScript | Builds the screens. TypeScript spots many mistakes before the app runs. | Common, well documented, easy to grow |
| Vite | Turns the code into files a browser can open | Fast and simple |
| Tailwind | Colours, spacing and layout | Keeps the look consistent |
| Dexie (IndexedDB) | The database inside your phone's browser | Works offline, nothing leaves the phone |
| Zod | Checks that data has the right shape (backups, online lookups, AI answers) | Bad data is refused, not saved |
| Zustand | Remembers small screen things, like the rest timer | Tiny and simple |
| Recharts | Draws the charts | Works well with React |
| ZXing | Reads barcodes from the camera | iPhone Safari has no built-in barcode reader for websites |
| vite-plugin-pwa | Makes the app installable and usable offline | Handles updates safely |

### Side Quests

All plans are in `features/quests/plans.ts`, written as plain lists. To add a quest, copy one, change it and add it to `QUESTS` at the bottom. The screens build themselves from that list, and `npm test` checks that every exercise and animation exists. Finished sessions are read from your real workout history, so nothing is counted twice. Moving to another week is always your tap.

### Exercise videos

`features/workouts/videos.ts` links exercises to a real YouTube video and names the channel that made it. They play inside the app in YouTube's own player (`components/VideoBox.tsx`), which loads only after a tap. A "Watch on YouTube" link stays as a backup, because some creators block playing in other apps. No video or GIF is copied, because the app is public and the videos belong to their creators. Your own added exercises get a YouTube search button instead. You can save your own link on any exercise, and it always wins.

### Goals, meals and the weekly reset

- `features/goals/logic.ts` holds the goal maths and tips. It uses the Mifflin-St Jeor formula. Safety rules: never more than 15% (or 500 kcal) under what you burn, never under resting needs or 1,400 kcal, no "eat less" numbers under age 18 or at a low weight, and a "skip the numbers" switch. Nothing changes until you tap, and eating less never earns points.
- `features/meals/ideas.ts` is a plain list of 30 simple meals. To add one, copy a line. `logic.ts` compares them with your groceries by name, so it can guess wrong now and then.
- The shopping list is worked out from the meal plan each time, minus what is at home. Planned or bought food is never logged as eaten until you say you ate it.
- `features/reset/` is the four-step weekly reset. Friday to Sunday plans the next week.

### Recipes, pantry and the grocery list

- `features/recipes/read.ts` sorts a recipe into ingredients and steps. Best source: the recipe data that food websites publish for Google, copied exactly. Pasted text is sorted by plain rules, and lines it can't place are shown to you. Nothing is saved until you check it, and it never fills in a missing amount.
- `features/recipes/web.ts` opens a recipe link straight from the phone. Many food blogs use WordPress, which has an official public door for this. Sites that say no are left alone; then you paste the text or use the iPhone shortcut shown in the app.
- Instagram: the app shows the official player and never copies the video or pulls the caption, because Meta's rules don't allow that. You paste the caption yourself.
- `features/recipes/match.ts` decides if two names are the same food (chicken thighs are, coconut milk and milk are not) and adds amounts up. Weight and volume are never mixed.
- `features/recipes/period.ts` fills a stretch of days. Leftovers are planned for 3 days at most.
- The pantry is the old groceries table. An empty amount means "plenty".
- The Sunday reminder is a calendar event (`public/sunday-reset.ics`), because an app without a server can't send alerts while it's closed.

### Putting it online

`.github/workflows/pages.yml` tells GitHub to test, build and publish the app every time the `main` branch changes. Phones with the app installed get an "update ready" message.

Folders in `src/`:

- `app/` the frame: tabs, top bar, addresses
- `features/` one folder per part: workouts, quests, coach, nutrition, mobility, selfcare, progress, dashboard, gamification, settings
- `services/` things that could be swapped: food lookups, barcode numbers, grocery import, AI
- `database/` what is saved, and backups
- `types/schema.ts` the exact shape of every saved record
- `pixel/` all the art, drawn as text in code
- `components/`, `hooks/`, `utils/` shared building blocks

The coach's thinking is in `features/coach/rules.ts`. It is plain rules, not AI, and every tip can show its reason.

## Commands

You need Node.js 22 or newer.

```
npm install          get the building blocks
npm run dev          run it while you change things
npm test             run the automatic checks
npm run build        make the real app in dist/
npm run build:preview   one-file try-out version in dist-preview/
npm run icons        redraw the app icons
```

## Done

- Programs, weekly schedule, workout builder, live workout with autosave, rest timer, swap, finish early, summary, records, history
- 84 strength exercises and 51 stretches and pilates moves with original pixel animations, plus your own
- Side Quests: 8 follow-along plans of 6 to 12 weeks, plus quests you make yourself. Weeks wait for you, you decide when to move on, and check-ins show your progress
- Coach with explainable rules: accept, later, dismiss, bring back
- Four ready-made plates in My foods, added once with amounts you can change (`features/nutrition/starterMeals.ts`)
- Food diary, 147 built-in foods, custom foods, recipes, saved meals, favourites, offline "describe your meal", barcode scan with typed and photo fallback
- Grocery list with CSV, text and pasted import. Never logged as eaten
- Goals (lose, maintain, grow muscle) with workout and food tips and optional daily targets
- Meal plan, shopping list, 30 meal ideas matched to your groceries, foods to leave out
- One plan, three places: planned meals show in the diary (marked planned, also on future days), food added to a future day goes on the plan, and the shopping list follows the plan with the ingredients of recipes, ideas and your own food mixes
- Meal plan in batches: add several meals to several days in one go (recipes can be cooked once, then leftovers), or tick planned meals and move, copy or remove them together, each with Undo
- Recipe collection from links, pasted text or captions, with servings, video player and a check screen
- Pantry with amounts, and one grocery list for any 1 to 31 days
- Weekly reset: look back, check in, pantry, meals, workouts, mobility focus, small goals, grocery list
- YouTube videos with the creator named
- Mobility routines, builder, schedule, guided timer, history
- Skincare, products, beauty treatments with photos of past looks, habits
- 12-week quads and back program with week-by-week advice, and quick exercise swaps during a workout (just today, or from now on)
- Pause and resume a workout (the clock and rest timer stop too), restart a program from week 1 without losing history, and see your best set and new PRs while you train
- Today plan on Home: workout, side quests, mobility, skincare and habits in one checklist (`features/dashboard/plan.ts` decides what is due)
- Progress charts, weekly review, body measurements, body progress photos by angle with a then-and-now view (also under Self-care, Photos)
- XP, levels, badges, streaks, challenges, themes. All can be switched off
- Offline use, update notice, backup and restore with checks
- Optional AI helper server (`server/ai-worker`)

## Not proven yet

- Recipe links were tested with sample pages, not live websites. The Instagram player, the iPhone shortcut and the calendar file were not tried on a real iPhone
- Video titles and creators were checked, but view counts were not, and a creator can remove a video at any time
- Goal numbers are estimates for healthy adults and were not reviewed by a dietitian
- Side Quests follow common training advice (listed below) but were not reviewed by a coach or physio
- Run intervals: the beep only works while the screen is on
- Beeps playing over your own music, and muted videos leaving it alone: built the way Apple and YouTube allow, not tried on an iPhone. The barcode camera has not been tried with music either
- Tested in Chrome at iPhone size, **not on a real iPhone yet**
- Open Food Facts and USDA lookups were only tested with sample answers. The live services could not be reached from the build computer
- The AI helper server was tested with a stand-in, not with the real Claude service or on Cloudflare

## Known limits

- Walmart has no official way for shoppers to share purchase history with an app like this. See `src/services/walmart/README.md`
- iPhones do not let a web app ring in the background, so the rest timer only sounds while the app is open. The time stays right either way
- Turning on the sound of a video makes the iPhone pause your music. The app cannot change that, so YouTube videos start muted
- Beeps follow the silent switch, because sounds that mix with music always do on an iPhone
- Web apps cannot read Apple Health. Steps are typed in, or pasted from an iPhone shortcut that reads the Garmin steps in Apple Health (Progress, Steps). That shortcut was not tried on a real iPhone
- Data lives on one phone. There is no sync between devices. Save backups
- Exercise animations show the general movement, not exact form. Each exercise also has a YouTube link or search, and a place for your own link

## Ideas for later

Superset support, plate calculator, reordering for habits, sync between devices, more built-in foods.

## Credits

- Food nutrition data from TempoLife (tempolife.app), CC-BY-4.0, based on USDA FoodData Central
- Packaged food data: Open Food Facts, Open Database License
- Fonts: Pixelify Sans, Jersey 10, Nunito (SIL Open Font License)
- Pixel art and animations: made for this app

### Where the goal advice comes from

[ACSM strength training guidance](https://www.acsm.org/), [CDC: losing weight](https://www.cdc.gov/healthy-weight-growth/losing-weight/index.html) and NIH (slow, steady weight loss), and the ISSN protein position (1.4 to 2 g per kg). General information, not medical advice.

### Exercise videos

Each video belongs to the channel named next to it. They are not connected to this app.

### Where the Side Quests come from

General guidance, rewritten in our own words: [NHS Couch to 5K](https://www.nhs.uk/better-health/get-active/get-running-with-couch-to-5k/couch-to-5k-running-plan) (run and walk times), [Breaking Muscle](https://breakingmuscle.com/fitness/how-to-nail-your-first-pull-up) and [Garage Gym Reviews](https://www.garagegymreviews.com/pull-up-progression) (pull-ups), [Harvard Health](https://www.health.harvard.edu/staying-healthy/the-ideal-stretching-routine), [ACSM](https://www.acsm.org/blog-detail/acsm-certified-blog/2021/03/18/stretching-and-flexibility-guidelines-update) and [Antranik](https://antranik.org/splits/) (stretching), [Pilates Anytime](https://www.pilatesanytime.com/blog/mat/mat-sequences-for-every-level) (class order), [Nourish Move Love](https://www.nourishmovelove.com/push-up-progression) (push-ups), [GMB](https://gmb.io/handstand/) (handstands). None of them are connected to this app.
