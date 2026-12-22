import { useEffect, useMemo, useState } from "react";
import { useLiveQuery } from "dexie-react-hooks";
import { db, getSettings } from "@/database/db";
import { DEFAULT_SETTINGS, type Exercise, type Settings } from "@/types/schema";
import { toDay } from "@/utils/dates";
import { LIBRARY, LIBRARY_BY_ID } from "@/features/workouts/library";
import type { GameData } from "@/features/gamification/logic";

export const useSettings = (): Settings => useLiveQuery(getSettings, []) ?? DEFAULT_SETTINGS;

/** Today's date. Updates at midnight and when you come back to the app. */
export function useToday(): string {
  const [day, setDay] = useState(toDay);
  useEffect(() => {
    const check = () => setDay(toDay());
    const t = setInterval(check, 30_000);
    document.addEventListener("visibilitychange", check);
    return () => { clearInterval(t); document.removeEventListener("visibilitychange", check); };
  }, []);
  return day;
}
export function useNow(active = true, ms = 1000): number {
  const [now, setNow] = useState(Date.now);
  useEffect(() => {
    if (!active) return;
    const f = () => setNow(Date.now());
    f();
    const t = setInterval(f, ms);
    document.addEventListener("visibilitychange", f);
    return () => { clearInterval(t); document.removeEventListener("visibilitychange", f); };
  }, [active, ms]);
  return now;
}
export function useExercises(): { list: Exercise[]; byId: Map<string, Exercise> } {
  const mine = useLiveQuery(() => db.exercises.toArray(), []);
  return useMemo(() => ({ list: [...(mine ?? []), ...LIBRARY], byId: new Map([...LIBRARY_BY_ID, ...(mine ?? []).map((e) => [e.id, e] as const)]) }), [mine]);
}
export const useActiveSession = () => useLiveQuery(async () => (await db.sessions.where("status").equals("active").first()) ?? null, []);
export const useDoneSessions = () => useLiveQuery(() => db.sessions.where("status").equals("done").toArray(), []);
export const useActiveProgram = () => useLiveQuery(async () => (await db.programs.where("status").equals("active").first()) ?? null, []);

export async function loadGameData(today: string): Promise<GameData> {
  const [sessions, mobility, products, uses, habits, habitLogs, diary, metrics, water, programs, quests] = await Promise.all([
    db.sessions.where("status").equals("done").toArray(), db.mobilitySessions.toArray(), db.products.toArray(), db.productUses.toArray(), db.habits.toArray(), db.habitLogs.toArray(),
    db.diary.toArray(), db.metrics.toArray(), db.water.toArray(), db.programs.toArray(), db.questRuns.toArray(),
  ]);
  return { sessions, mobility, products, uses, habits, habitLogs, diary, metrics, water, programs, quests, today };
}
export const useGameData = (): GameData | undefined => { const today = useToday(); return useLiveQuery(() => loadGameData(today), [today]); };
export function useOnline(): boolean {
  const [on, setOn] = useState(navigator.onLine);
  useEffect(() => { const f = () => setOn(navigator.onLine); addEventListener("online", f); addEventListener("offline", f); return () => { removeEventListener("online", f); removeEventListener("offline", f); }; }, []);
  return on;
}
