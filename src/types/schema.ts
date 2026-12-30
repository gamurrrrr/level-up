/**
 * Every kind of record the app can save, described once with Zod.
 * The TypeScript types come from these, and so does the check that runs when a backup is imported.
 * Weights are always stored in kilograms. Dates without a time are "YYYY-MM-DD" in local time.
 */
import { z } from "zod";

const id = z.string().min(1).max(200);
const day = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);
const time = z.number().int().nonnegative(); // milliseconds since 1970
const amount = z.number().finite().nonnegative();
const text = z.string().max(5000);

export const MUSCLES = ["chest", "back", "shoulders", "biceps", "triceps", "core", "glutes", "quads", "hamstrings", "calves", "forearms", "full body", "hips", "ankles"] as const;
export const muscle = z.enum(MUSCLES);
export type Muscle = z.infer<typeof muscle>;

export const EQUIPMENT = ["barbell", "dumbbell", "cable", "machine", "bodyweight", "band", "kettlebell", "smith machine", "other"] as const;
export const equipment = z.enum(EQUIPMENT);

export const MOBILITY_AREAS = ["hips", "ankles", "shoulders", "back", "hamstrings", "glutes", "core", "wrists", "full body"] as const;
export const mobilityArea = z.enum(MOBILITY_AREAS);
export type MobilityArea = z.infer<typeof mobilityArea>;

/** How a set is counted: weight and reps, reps only, or seconds. */
export const tracking = z.enum(["weight", "reps", "time"]);

export const exercise = z.object({
  id, name: z.string().min(1).max(120),
  category: z.enum(["strength", "mobility"]),
  primary: muscle, secondary: z.array(muscle),
  equipment, tracking,
  instructions: z.array(text), mistakes: z.array(text),
  demo: z.string().optional(),        // which pixel animation to show
  area: mobilityArea.optional(), seconds: amount.optional(), perSide: z.boolean().optional(),
  difficulty: z.enum(["easy", "medium", "hard"]).optional(),
  custom: z.boolean().optional(),
});
export type Exercise = z.infer<typeof exercise>;

/** The person's own link and notes for any exercise. */
export const exerciseExtra = z.object({ id, videoUrl: z.string().max(500).optional(), note: text.optional() });
export type ExerciseExtra = z.infer<typeof exerciseExtra>;

export const plannedExercise = z.object({
  id, exerciseId: id, sets: z.number().int().min(1).max(20),
  repMin: z.number().int().min(1).max(3600), repMax: z.number().int().min(1).max(3600),
  weight: amount.optional(), restSec: z.number().int().min(0).max(1800), notes: text.optional(),
});
export type PlannedExercise = z.infer<typeof plannedExercise>;

export const template = z.object({ id, name: z.string().min(1).max(80), notes: text.optional(), exercises: z.array(plannedExercise), createdAt: time, updatedAt: time });
export type Template = z.infer<typeof template>;

export const programDay = z.object({
  type: z.enum(["workout", "rest", "mobility"]),
  templateId: id.optional(), routineId: id.optional(), optional: z.boolean().optional(),
});
export type ProgramDay = z.infer<typeof programDay>;

export const program = z.object({
  id, name: z.string().min(1).max(80), description: text.optional(),
  weeks: z.number().int().min(1).max(52),
  schedule: z.array(programDay).length(7), // Monday first
  /** What to aim for as the weeks go by. "from" is the week a phase starts. It is advice, so nothing changes by itself. */
  phases: z.array(z.object({ from: z.number().int().min(1), title: z.string().max(80), text })).max(12).optional(),
  status: z.enum(["draft", "active", "paused", "finished"]),
  startDate: day.optional(), pausedOn: day.optional(), pausedDays: z.number().int().nonnegative(),
  finishedOn: day.optional(), createdAt: time,
  restartedAt: time.optional(), // workouts from before this belong to an earlier round
});
export type Program = z.infer<typeof program>;

export const setEntry = z.object({
  id, weight: amount.nullable(), reps: amount.nullable(), done: z.boolean(), doneAt: time.optional(),
  warmup: z.boolean().optional(),
});
export type SetEntry = z.infer<typeof setEntry>;

export const sessionExercise = z.object({
  id, exerciseId: id, name: z.string(), tracking,
  target: z.object({ sets: amount, repMin: amount, repMax: amount, weight: amount.optional(), restSec: amount }),
  planNote: text.optional(), note: text.optional(), sets: z.array(setEntry), swappedFrom: z.string().optional(),
});
export type SessionExercise = z.infer<typeof sessionExercise>;

/** Says which Side Quest session a workout or routine was for. "rep" goes up when a week is repeated. */
export const questRef = z.object({ run: id, week: z.number().int().nonnegative(), rep: z.number().int().nonnegative(), step: z.number().int().nonnegative() });
export type QuestRef = z.infer<typeof questRef>;

export const session = z.object({
  id, name: z.string(), status: z.enum(["active", "done"]), date: day,
  templateId: id.optional(), programId: id.optional(), programWeek: z.number().int().optional(),
  startedAt: time, finishedAt: time.optional(), exercises: z.array(sessionExercise),
  pausedAt: time.optional(), pausedMs: amount.optional(), // paused right now since, and earlier pauses added up
  note: text.optional(), endedEarly: z.boolean().optional(), plannedSets: z.number().int().nonnegative().optional(), quest: questRef.optional(),
});
export type Session = z.infer<typeof session>;

export const nutrients = z.object({
  kcal: amount.nullable(), protein: amount.nullable(), carbs: amount.nullable(), fat: amount.nullable(), fibre: amount.nullable(),
});
export type Nutrients = z.infer<typeof nutrients>;

export const food = nutrients.extend({
  id, name: z.string().min(1).max(200), brand: z.string().max(200).optional(), barcode: z.string().max(20).optional(),
  source: z.enum(["common", "openfoodfacts", "usda", "custom", "recipe"]),
  servingLabel: z.string().max(80), servingGrams: amount.optional(),
  favourite: z.boolean().optional(), lastUsed: time.optional(), uses: z.number().int().optional(),
  recipe: z.object({ servings: z.number().positive(), items: z.array(z.object({ name: z.string(), qty: amount, food: nutrients })) }).optional(),
  updatedAt: time,
});
export type Food = z.infer<typeof food>;

export const MEALS = ["breakfast", "lunch", "dinner", "snacks"] as const;
export const mealName = z.enum(MEALS);
export type MealName = z.infer<typeof mealName>;

export const diaryEntry = nutrients.extend({
  id, date: day, meal: mealName, foodId: id.optional(), name: z.string(), brand: z.string().optional(),
  qty: z.number().positive(), servingLabel: z.string(), servingGrams: amount.optional(),
  estimated: z.boolean().optional(), planId: id.optional(), createdAt: time, // planId: the planned meal this came from
});
/** Nutrients on a diary entry are for ONE serving. Multiply by qty for the total. */
export type DiaryEntry = z.infer<typeof diaryEntry>;

export const savedMeal = z.object({ id, name: z.string().min(1), items: z.array(diaryEntry.omit({ id: true, date: true, meal: true, planId: true, createdAt: true })), createdAt: time });
export type SavedMeal = z.infer<typeof savedMeal>;

export const grocery = z.object({
  id, name: z.string().min(1).max(200), brand: z.string().optional(), category: z.string(),
  purchaseDate: day.optional(), quantity: z.string().optional(), regular: z.boolean(),
  foodId: id.optional(), servingLabel: z.string().optional(), servingGrams: amount.optional(), nutrition: nutrients.optional(),
  origin: z.enum(["manual", "csv", "receipt", "barcode"]), createdAt: time,
  used: z.boolean().optional(), // true once it has run out, so meal ideas stop counting on it
});
export type Grocery = z.infer<typeof grocery>;

/** One meal you mean to eat on a day. It is only a plan: nothing reaches the food diary until you tap "I ate this". */
/** A recipe you collected. Lines are kept exactly as written, so nothing gets lost; amounts are read from them when needed. */
export const recipeLine = z.object({ text: z.string().min(1).max(2000), section: z.string().max(200).optional() });
export type RecipeLine = z.infer<typeof recipeLine>;
export const recipe = z.object({
  id, name: z.string().min(1).max(200), by: z.string().max(200).optional(), url: z.string().max(2000).optional(), video: z.string().max(2000).optional(),
  servings: z.number().positive().max(100).nullable(), minutes: z.number().positive().max(10000).nullable(),
  ingredients: z.array(recipeLine).max(200), steps: z.array(recipeLine).max(200),
  nutrition: nutrients, // for one serving, only when the source says so or you typed it
  notes: z.string().max(10000).optional(), original: z.string().max(40000).optional(), // the text it was read from
  meals: z.array(mealName), favourite: z.boolean(), createdAt: time, updatedAt: time,
});
export type Recipe = z.infer<typeof recipe>;

export const plannedMeal = z.object({
  id, date: day, meal: mealName, name: z.string().min(1).max(200), ideaId: id.optional(), recipeId: id.optional(),
  scale: z.number().min(0).max(50).optional(), // how many times the ingredients are needed; 0 means leftovers from an earlier day
  items: z.array(diaryEntry.omit({ id: true, date: true, meal: true, planId: true, createdAt: true })), eatenAt: time.optional(), createdAt: time,
});
export type PlannedMeal = z.infer<typeof plannedMeal>;
/** Something on the shopping list: added by hand, or an item from the meal plan that you ticked or hid. */
export const shopItem = z.object({ id, name: z.string().min(1).max(200), category: z.string(), week: day.optional(), foodId: id.optional(), state: z.enum(["todo", "bought", "skip"]), amount: z.string().optional(), createdAt: time }); // amount: how much the plan needed when you ticked it
export type ShopItem = z.infer<typeof shopItem>;
/** A weekly reset. The id is the Monday of the week it plans. */
export const weekReset = z.object({
  id: day, date: day, good: text.optional(), hard: text.optional(), energy: z.number().int().min(1).max(5).optional(),
  goals: z.array(z.object({ id, text: z.string().min(1).max(200), done: z.boolean() })).max(5),
  pantryChecked: z.boolean().optional(), focus: z.string().max(100).optional(), createdAt: time,
});
export type WeekReset = z.infer<typeof weekReset>;

export const water = z.object({ id, date: day, ml: amount, createdAt: time });
export type Water = z.infer<typeof water>;

export const METRICS = ["weight", "steps", "waist", "hips", "chest", "arm", "thigh"] as const;
export const metricKind = z.enum(METRICS);
export type MetricKind = z.infer<typeof metricKind>;
/** Weight in kg, steps as a count, measurements in cm. One value per kind per day. */
export const metric = z.object({ id, date: day, kind: metricKind, value: amount, createdAt: time });
export type Metric = z.infer<typeof metric>;

export const routine = z.object({
  id, name: z.string().min(1), items: z.array(z.object({ id, exerciseId: id, seconds: z.number().int().min(5).max(1800) })),
  days: z.array(z.number().int().min(0).max(6)), suggested: z.boolean().optional(), createdAt: time,
});
export type Routine = z.infer<typeof routine>;

export const mobilitySession = z.object({ id, routineId: id.optional(), name: z.string(), date: day, startedAt: time, seconds: amount, done: amount, total: amount, kind: z.enum(["run"]).optional(), quest: questRef.optional() });
export type MobilitySession = z.infer<typeof mobilitySession>;

/** One go at a Side Quest. The week only moves when you say so, never because of the calendar. */
export const questRun = z.object({
  id, questId: id, status: z.enum(["active", "paused", "finished"]), days: z.array(z.number().int().min(0).max(6)),
  startedOn: day, week: z.number().int().nonnegative(), rep: z.number().int().nonnegative(),
  finishedOn: day.optional(), reached: z.boolean().optional(), createdAt: time,
});
export type QuestRun = z.infer<typeof questRun>;
export const questCheck = z.object({ id, runId: id, date: day, value: amount, note: text.optional(), createdAt: time });
export type QuestCheck = z.infer<typeof questCheck>;
/** A Side Quest you made yourself, out of your own workouts and routines. */
export const questPlan = z.object({
  id, name: z.string().min(1).max(80), goal: text, weeks: z.number().int().min(1).max(52),
  parts: z.array(z.object({ id, type: z.enum(["workout", "routine"]), refId: id, name: z.string() })).max(7),
  checkLabel: z.string().max(80).optional(), createdAt: time,
});
export type QuestPlan = z.infer<typeof questPlan>;

export const PRODUCT_CATEGORIES = ["Cleanser", "Toner", "Serum", "Moisturiser", "Sunscreen", "Exfoliant", "Treatment", "Eye cream", "Other"] as const;
export const product = z.object({
  id, name: z.string().min(1), brand: z.string().optional(), category: z.string(), instructions: text.optional(),
  days: z.array(z.number().int().min(0).max(6)), am: z.boolean(), pm: z.boolean(), order: z.number(),
  startDate: day.optional(), replaceDate: day.optional(), archived: z.boolean().optional(), createdAt: time,
});
export type Product = z.infer<typeof product>;

export const slot = z.enum(["am", "pm"]);
export type Slot = z.infer<typeof slot>;
export const productUse = z.object({ id, productId: id, date: day, slot, createdAt: time });
export type ProductUse = z.infer<typeof productUse>;

export const ANGLES = ["front", "side", "back"] as const;
export type Angle = (typeof ANGLES)[number];
/** "skin" is only kept so older photos and backups still open. New ones are "progress" or "visit". */
export const photo = z.object({ id, date: day, kind: z.enum(["skin", "progress", "visit"]), visitId: id.optional(), angle: z.enum(ANGLES).optional(), note: text.optional(), blob: z.instanceof(Blob), createdAt: time });
export type Photo = z.infer<typeof photo>;

export const treatment = z.object({
  id, name: z.string().min(1), category: z.string(), nextDate: day.optional(), everyDays: z.number().int().positive().optional(),
  notes: text.optional(), cost: amount.optional(), createdAt: time,
});
export type Treatment = z.infer<typeof treatment>;
export const treatmentVisit = z.object({ id, treatmentId: id, name: z.string(), date: day, cost: amount.optional(), notes: text.optional() });
export type TreatmentVisit = z.infer<typeof treatmentVisit>;

export const habit = z.object({
  id, name: z.string().min(1), icon: z.string(), kind: z.enum(["check", "count"]), target: z.number().positive(), unit: z.string().optional(),
  days: z.array(z.number().int().min(0).max(6)), archived: z.boolean().optional(), createdAt: time,
});
export type Habit = z.infer<typeof habit>;
export const habitLog = z.object({ id, habitId: id, date: day, value: amount, createdAt: time });
export type HabitLog = z.infer<typeof habitLog>;

export const insight = z.object({
  id, rule: z.string(), kind: z.enum(["observation", "recommendation"]), title: z.string(), message: z.string(), why: z.string(),
  evidence: z.array(z.object({ label: z.string(), value: z.string() })),
  link: z.string().optional(), linkLabel: z.string().optional(), exerciseId: id.optional(), mood: z.string(),
  acceptLabel: z.string().optional(), priority: z.number(),
  status: z.enum(["new", "accepted", "dismissed", "later"]), createdAt: time, laterUntil: day.optional(), seenAt: time.optional(),
});
export type Insight = z.infer<typeof insight>;

export const achievement = z.object({ id, unlockedAt: time, seen: z.boolean().optional() });
export type AchievementRow = z.infer<typeof achievement>;
export const challenge = z.object({ id, kind: z.string(), startDate: day, endDate: day, goal: z.number(), status: z.enum(["active", "ended"]) });
export type Challenge = z.infer<typeof challenge>;

/** The Today plan already shows these, so their own cards start switched off. */
export const IN_TODAY: readonly string[] = ["workout", "quests", "habits", "mobility", "skincare"];
export const DASH_CARDS = ["today", "workout", "quests", "nutrition", "water", "steps", "habits", "mobility", "skincare", "streak", "week", "upcoming", "reset", "meals"] as const;
export type DashCard = (typeof DASH_CARDS)[number];

export const GOALS = ["lose", "maintain", "muscle"] as const;
export const goalKind = z.enum(GOALS);
export type GoalKind = z.infer<typeof goalKind>;
export const AVOID = ["meat", "fish", "dairy", "egg", "gluten", "nuts", "soy"] as const;
export const avoidTag = z.enum(AVOID);
export type AvoidTag = z.infer<typeof avoidTag>;
/** Only used to work out optional daily numbers. Never leaves the phone. */
export const body = z.object({ heightCm: amount.nullable(), age: amount.nullable(), formula: z.enum(["female", "male", "middle"]), activity: z.enum(["low", "light", "medium", "high"]), skipNumbers: z.boolean() });
export type Body = z.infer<typeof body>;

export const settings = z.object({
  id: z.literal("app"),
  unit: z.enum(["kg", "lb"]).default("lb"),
  targets: z.object({ kcal: amount.nullable(), protein: amount.nullable(), carbs: amount.nullable(), fat: amount.nullable(), fibre: amount.nullable(), waterMl: amount, steps: amount })
    .default({ kcal: null, protein: null, carbs: null, fat: null, fibre: null, waterMl: 2000, steps: 8000 }),
  goal: goalKind.nullable().default(null),
  body: body.default({ heightCm: null, age: null, formula: "female", activity: "light", skipNumbers: false }),
  avoid: z.array(avoidTag).default([]),
  trip: z.object({ start: day, days: z.number().int().min(1).max(31) }).nullable().default(null), // the last period you planned, for one big shopping list
  cards: z.array(z.object({ id: z.enum(DASH_CARDS), on: z.boolean() })).default(DASH_CARDS.map((c) => ({ id: c, on: !IN_TODAY.includes(c) }))),
  gamification: z.boolean().default(true),
  theme: z.string().default("lilac"),
  coach: z.object({ enabled: z.boolean(), stallWeeks: z.number().int().min(2).max(12) }).default({ enabled: true, stallWeeks: 4 }),
  rest: z.object({ auto: z.boolean(), sound: z.boolean() }).default({ auto: true, sound: true }),
  keepAwake: z.boolean().default(true),
  onlineLookups: z.boolean().default(true),
  ai: z.object({ enabled: z.boolean(), url: z.string(), passcode: z.string() }).default({ enabled: false, url: "", passcode: "" }),
  usdaKey: z.string().default(""),
  welcomed: z.boolean().default(false),
  gifts: z.array(z.string()).optional(), // ready-made meals already added once, so deleted ones stay deleted
  lastBackupAt: time.optional(),
});
export type Settings = z.infer<typeof settings>;
export const DEFAULT_SETTINGS: Settings = settings.parse({ id: "app" });
