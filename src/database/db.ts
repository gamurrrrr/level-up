/**
 * The database. Dexie is a friendly wrapper around IndexedDB, the storage built into Safari.
 * Everything stays on this device.
 * To change the shape later: add `this.version(2).stores({...}).upgrade(...)`. Never edit version 1.
 */
import Dexie, { type Table } from "dexie";
import type * as S from "@/types/schema";
import { DEFAULT_SETTINGS } from "@/types/schema";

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
  return { ...DEFAULT_SETTINGS, ...(await db.settings.get("app")) };
}
export async function saveSettings(patch: Partial<S.Settings>): Promise<void> {
  await db.transaction("rw", db.settings, async () => {
    await db.settings.put({ ...(await getSettings()), ...patch, id: "app" });
  });
}
