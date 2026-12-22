import { db } from "@/database/db";
import { addDays, weekday, weekStart } from "@/utils/dates";
import { plural } from "@/utils/misc";
import type { WeekReview } from "../progress/stats";

/** On Friday, Saturday and Sunday you plan the week that's coming. Earlier than that, the one you're in. */
export const resetWeek = (today: string): string => (weekday(today) >= 4 ? addDays(weekStart(today), 7) : weekStart(today));
/** Home invites you from Sunday to Monday, and goes quiet once it's done. */
export const resetDue = (today: string): boolean => weekday(today) === 6 || weekday(today) === 0;

export async function setGoalDone(resetId: string, goalId: string, done: boolean): Promise<void> {
  await db.weekResets.where("id").equals(resetId).modify((r) => { for (const g of r.goals) if (g.id === goalId) g.done = done; });
}
/** One kind, honest sentence or two about the week. A quiet week is never a bad week. */
export function lookBack(w: WeekReview): { mood: "cheer" | "happy" | "rest"; title: string; text: string } {
  const moves = w.workouts + w.mobility + w.runs;
  if (!moves) return { mood: "rest", title: "A quiet week", text: "Nothing logged, and that's okay. Rest and busy weeks are part of it. Shall we make the next one easy to start?" };
  const did = [w.workouts && plural(w.workouts, "workout"), w.runs && plural(w.runs, "run"), w.mobility && plural(w.mobility, "stretch session")].filter(Boolean).join(", ");
  const more = w.records ? ` You also set ${plural(w.records, "new record")}!` : w.workouts > w.before && w.before > 0 ? " That's more workouts than the week before." : "";
  return { mood: w.records || moves >= 3 ? "cheer" : "happy", title: moves >= 3 ? "What a week!" : "You showed up", text: `You did ${did}.${more}` };
}
