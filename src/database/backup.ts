/** Export everything to one JSON file, and bring it back safely. Every record is checked before anything is replaced. */
import { z } from "zod";
import * as S from "@/types/schema";
import { db, getSettings, saveSettings } from "./db";
import { toDay } from "@/utils/dates";

export const TABLES = {
  exercises: S.exercise, exerciseExtras: S.exerciseExtra, templates: S.template, programs: S.program, sessions: S.session, foods: S.food, diary: S.diaryEntry,
  savedMeals: S.savedMeal, groceries: S.grocery, water: S.water, metrics: S.metric, routines: S.routine, mobilitySessions: S.mobilitySession, products: S.product,
  productUses: S.productUse, photos: S.photo, treatments: S.treatment, treatmentVisits: S.treatmentVisit, habits: S.habit, habitLogs: S.habitLog,
  insights: S.insight, achievements: S.achievement, challenges: S.challenge, questRuns: S.questRun, questChecks: S.questCheck, questPlans: S.questPlan, plannedMeals: S.plannedMeal, shopItems: S.shopItem, weekResets: S.weekReset, recipes: S.recipe, settings: S.settings,
} as const;
export type TableName = keyof typeof TABLES;
const NAMES = Object.keys(TABLES) as TableName[];
export const FRIENDLY: Record<TableName, string> = {
  exercises: "Your own exercises", exerciseExtras: "Exercise notes and links", templates: "Workouts", programs: "Programs", sessions: "Logged workouts", foods: "Foods", diary: "Food diary entries",
  savedMeals: "Saved meals", groceries: "Groceries", water: "Water entries", metrics: "Weight, steps and measurements", routines: "Mobility routines", mobilitySessions: "Mobility sessions", products: "Skincare products",
  productUses: "Skincare check-offs", photos: "Photos", treatments: "Beauty treatments", treatmentVisits: "Past treatments", habits: "Habits", habitLogs: "Habit check-offs",
  insights: "Coach tips", achievements: "Badges", challenges: "Challenges", questRuns: "Side Quests", questChecks: "Side Quest check-ins", questPlans: "Your own Side Quests", plannedMeals: "Planned meals", shopItems: "Shopping list items", weekResets: "Weekly resets", recipes: "Recipe collection", settings: "Settings",
};
const envelope = z.object({ app: z.literal("level-up"), format: z.literal(1), exportedAt: z.string(), tables: z.record(z.string(), z.array(z.unknown())) });

const toData = async (b: Blob): Promise<string> => { const u = new Uint8Array(await b.arrayBuffer()); let s = ""; for (let i = 0; i < u.length; i += 8192) s += String.fromCharCode(...u.subarray(i, i + 8192)); return `data:${b.type || "image/jpeg"};base64,${btoa(s)}`; };
const fromData = (s: unknown): Blob | null => {
  const m = typeof s === "string" ? /^data:(image\/(?:jpeg|png|webp));base64,([A-Za-z0-9+/=]+)$/.exec(s) : null;
  if (!m) return null;
  try { return new Blob([Uint8Array.from(atob(m[2]), (c) => c.charCodeAt(0))], { type: m[1] }); } catch { return null; }
};

export async function exportBackup(withPhotos = true): Promise<string> {
  const tables: Record<string, unknown[]> = {};
  await db.transaction("r", NAMES.map((n) => db.table(n)), async () => { for (const n of NAMES) tables[n] = await db.table(n).toArray(); });
  tables.photos = withPhotos ? await Promise.all((tables.photos as S.Photo[]).map(async (p) => ({ ...p, blob: await toData(p.blob) }))) : [];
  // The AI passcode and food database key are private to this phone, so they stay out of the file.
  tables.settings = (tables.settings as S.Settings[]).map((s) => ({ ...s, ai: { ...s.ai, passcode: "" }, usdaKey: "" }));
  return JSON.stringify({ app: "level-up", format: 1, exportedAt: new Date().toISOString(), tables });
}

export interface CheckedBackup { exportedAt: string; rows: Record<TableName, unknown[]>; counts: { name: TableName; good: number; bad: number }[]; bad: number }
/** Reads a backup file and checks every record. Does not change anything. */
export function checkBackup(text: string): CheckedBackup {
  let json: unknown;
  try { json = JSON.parse(text); } catch { throw new Error("That file is not a Level Up backup. It could not be read."); }
  const env = envelope.safeParse(json);
  if (!env.success) throw new Error("That file is not a Level Up backup, or it comes from a newer version of the app.");
  const rows = {} as Record<TableName, unknown[]>;
  const counts: CheckedBackup["counts"] = [];
  let bad = 0;
  for (const name of NAMES) {
    const raw = env.data.tables[name] ?? [];
    const good: unknown[] = [];
    for (const r of raw) {
      const ready = name === "photos" && r && typeof r === "object" ? { ...r, blob: fromData((r as { blob?: unknown }).blob) } : r;
      const p = TABLES[name].safeParse(ready);
      if (p.success) good.push(p.data);
    }
    rows[name] = good;
    bad += raw.length - good.length;
    if (raw.length) counts.push({ name, good: good.length, bad: raw.length - good.length });
  }
  return { exportedAt: env.data.exportedAt, rows, counts, bad };
}
/** "replace" swaps everything for the backup. "merge" adds the backup to what is here. All or nothing: if one part fails, nothing changes. */
export async function restoreBackup(b: CheckedBackup, mode: "replace" | "merge"): Promise<void> {
  const here = await getSettings();
  await db.transaction("rw", NAMES.map((n) => db.table(n)), async () => {
    const busy = mode === "merge" && (await db.sessions.where("status").equals("active").count()) > 0;
    for (const n of NAMES) {
      if (mode === "replace") await db.table(n).clear();
      let rows = b.rows[n];
      if (n === "settings") rows = mode === "merge" ? [] : (rows as S.Settings[]).map((s) => ({ ...s, ai: { ...s.ai, passcode: here.ai.passcode }, usdaKey: here.usdaKey }));
      if (n === "sessions" && busy) rows = (rows as S.Session[]).filter((s) => s.status !== "active");
      if (rows.length) await db.table(n).bulkPut(rows);
    }
  });
}
/** Opens the iPhone share sheet when possible (Save to Files, Save Image), otherwise downloads. Returns false if you cancelled. */
export async function saveFiles(files: File[]): Promise<boolean> {
  if (navigator.canShare?.({ files })) {
    try { await navigator.share({ files }); return true; } catch (e) { if ((e as Error).name === "AbortError") return false; }
  }
  for (const file of files) {
    const url = URL.createObjectURL(file);
    const a = document.createElement("a");
    a.href = url; a.download = file.name; a.click();
    setTimeout(() => URL.revokeObjectURL(url), 30_000);
  }
  return true;
}
export const saveFile = (name: string, text: string): Promise<boolean> => saveFiles([new File([text], name, { type: "application/json" })]);
export async function backupNow(withPhotos = true): Promise<boolean> {
  const ok = await saveFile(`level-up-backup-${toDay()}.json`, await exportBackup(withPhotos));
  if (ok) await saveSettings({ lastBackupAt: Date.now() });
  return ok;
}
export async function eraseEverything(): Promise<void> {
  await db.transaction("rw", NAMES.map((n) => db.table(n)), async () => { for (const n of NAMES) await db.table(n).clear(); });
}
