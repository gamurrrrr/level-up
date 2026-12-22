/**
 * The database. Dexie is a friendly wrapper around IndexedDB, the storage built into Safari.
 * Everything stays on this device.
 * To change the shape later: add `this.version(5).stores({...}).upgrade(...)`. Never edit an older version.
 */
import Dexie, { type Table } from "dexie";
import type * as S from "@/types/schema";
import { DEFAULT_SETTINGS, IN_TODAY } from "@/types/schema";

export class LevelUpDB extends Dexie {
  exercises!: Table<S.Exercise, string>;
  exerciseExtras!: Table<S.ExerciseExtra, string>;
  templates!: Table<S.Template, string>;
  programs!: Table<S.Program, string>;
  sessions!: Table<S.Session, string>;
  foods!: Table<S.Food, string>;
  diary!: Table<S.DiaryEntry, string>;
  savedMeals!: Table<S.SavedMeal, string>;
  groceries!: Table<S.Grocery, string>;
  water!: Table<S.Water, string>;
  metrics!: Table<S.Metric, string>;
  routines!: Table<S.Routine, string>;
  mobilitySessions!: Table<S.MobilitySession, string>;
  products!: Table<S.Product, string>;
  productUses!: Table<S.ProductUse, string>;
  photos!: Table<S.Photo, string>;
  treatments!: Table<S.Treatment, string>;
  treatmentVisits!: Table<S.TreatmentVisit, string>;
  habits!: Table<S.Habit, string>;
  habitLogs!: Table<S.HabitLog, string>;
  insights!: Table<S.Insight, string>;
  achievements!: Table<S.AchievementRow, string>;
  challenges!: Table<S.Challenge, string>;
  questRuns!: Table<S.QuestRun, string>;
  questChecks!: Table<S.QuestCheck, string>;
  questPlans!: Table<S.QuestPlan, string>;
  plannedMeals!: Table<S.PlannedMeal, string>;
  shopItems!: Table<S.ShopItem, string>;
  weekResets!: Table<S.WeekReset, string>;
  recipes!: Table<S.Recipe, string>;
  settings!: Table<S.Settings, string>;

  constructor(name = "level-up", options?: ConstructorParameters<typeof Dexie>[1]) {
    super(name, options);
    this.version(1).stores({
      exercises: "id, name",
      exerciseExtras: "id",
      templates: "id, updatedAt",
      programs: "id, status",
      sessions: "id, status, date, startedAt",
      foods: "id, name, barcode, lastUsed",
      diary: "id, date, [date+meal]",
      savedMeals: "id, name",
      groceries: "id, name",
      water: "id, date",
      metrics: "id, [kind+date], date",
      routines: "id",
      mobilitySessions: "id, date",
      products: "id, order",
      productUses: "id, date, productId",
      photos: "id, kind, date",
      treatments: "id, nextDate",
      treatmentVisits: "id, treatmentId, date",
      habits: "id",
      habitLogs: "id, date, habitId",
      insights: "id, status, createdAt",
      achievements: "id",
      challenges: "id, status",
      settings: "id",
    });
    // Version 2 adds Side Quests. Everything from version 1 stays exactly as it was.
    this.version(2).stores({ questRuns: "id, status, questId", questChecks: "id, runId", questPlans: "id" });
    // Version 3 adds the meal plan, the shopping list and weekly resets.
    this.version(3).stores({ plannedMeals: "id, date", shopItems: "id, week", weekResets: "id" });
    // Version 4 adds the recipe collection.
    this.version(4).stores({ recipes: "id, name" });
  }
}

export let db = new LevelUpDB();
/** "saved" is normal. "memory" means this browser blocks storage, so nothing will be kept. */
export let storageMode: "saved" | "memory" = "saved";

/** Opens the database. If the browser blocks storage (some previews do), runs in memory and says so. */
export async function openDatabase(): Promise<void> {
  try {
    await db.open();
  } catch (error) {
    const blocked = typeof indexedDB === "undefined" || ["MissingAPIError", "SecurityError", "InvalidStateError"].includes((error as Error).name) || /security|denied|insecure/i.test(String(error));
    if (!blocked) throw error; // A real problem. Never hide it behind an empty app.
    const { IDBFactory, IDBKeyRange } = await import("fake-indexeddb");
    db = new LevelUpDB("level-up", { indexedDB: new IDBFactory() as unknown as IDBFactory, IDBKeyRange });
    storageMode = "memory";
    await db.open();
  }
  if (storageMode === "saved") void navigator.storage?.persist?.().catch(() => false);
}

export async function getSettings(): Promise<S.Settings> {
  const s = { ...DEFAULT_SETTINGS, ...(await db.settings.get("app")) };
  // Home cards added in a newer version of the app show up for people who already had settings.
  const isNew = (id: S.DashCard) => !s.cards.some((x) => x.id === id);
  const missing = DEFAULT_SETTINGS.cards.filter((c) => c.id !== "today" && isNew(c.id));
  const cards = missing.length ? [...s.cards.slice(0, 1), ...missing, ...s.cards.slice(1)] : s.cards;
  // The Today plan goes first, and the cards it replaces switch off once. You can switch them back on.
  if (isNew("today")) return { ...s, cards: [{ id: "today", on: true }, ...cards.map((c) => (IN_TODAY.includes(c.id) ? { ...c, on: false } : c))] };
  return { ...s, cards };
}
export async function saveSettings(patch: Partial<S.Settings>): Promise<void> {
  await db.transaction("rw", db.settings, async () => {
    await db.settings.put({ ...(await getSettings()), ...patch, id: "app" });
  });
}
