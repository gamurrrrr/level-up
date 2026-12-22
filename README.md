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

Folders in `src/`:

- `app/` the frame: tabs, top bar, addresses
- `features/` one folder per part: workouts, coach, nutrition, mobility, selfcare, progress, dashboard, gamification, settings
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
- 66 strength exercises and 25 stretches with original pixel animations, plus your own
- Coach with explainable rules: accept, later, dismiss, bring back
- Food diary, 147 built-in foods, custom foods, recipes, saved meals, favourites, offline "describe your meal", barcode scan with typed and photo fallback
- Grocery list with CSV, text and pasted import. Never logged as eaten
- Mobility routines, builder, schedule, guided timer, history
- Skincare, products, photo journal, beauty treatments, habits
- Progress charts, weekly review, body measurements, progress photos
- XP, levels, badges, streaks, challenges, themes. All can be switched off
- Offline use, update notice, backup and restore with checks
- Optional AI helper server (`server/ai-worker`)

## Not proven yet

- Tested in Chrome at iPhone size, **not on a real iPhone yet**
- Open Food Facts and USDA lookups were only tested with sample answers. The live services could not be reached from the build computer
- The AI helper server was tested with a stand-in, not with the real Claude service or on Cloudflare

## Known limits

- Walmart has no official way for shoppers to share purchase history with an app like this. See `src/services/walmart/README.md`
- iPhones do not let a web app ring in the background, so the rest timer only sounds while the app is open. The time stays right either way
- Web apps cannot read Apple Health. Steps are typed in
- Data lives on one phone. There is no sync between devices. Save backups
- Exercise animations show the general movement, not exact form. Each exercise has a YouTube search button and a place for your own video link

## Ideas for later

Superset support, plate calculator, reordering for habits, sync between devices, more built-in foods.

## Credits

- Food nutrition data from TempoLife (tempolife.app), CC-BY-4.0, based on USDA FoodData Central
- Packaged food data: Open Food Facts, Open Database License
- Fonts: Pixelify Sans, Jersey 10, Nunito (SIL Open Font License)
- Pixel art and animations: made for this app
