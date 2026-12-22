/** Quick daily logging: water, body numbers and habits. */
import { db } from "@/database/db";
import type { Habit, MetricKind } from "@/types/schema";
import { toDay } from "@/utils/dates";
import { uid } from "@/utils/misc";
import { toast } from "@/store/ui";

export async function addWater(ml: number, date = toDay()): Promise<void> {
  const id = uid();
  await db.water.add({ id, date, ml, createdAt: Date.now() });
  toast(`+${ml} ml of water`, () => void db.water.delete(id));
}
/** One value per kind per day. Saving again replaces it. */
export const saveMetric = (kind: MetricKind, value: number, date = toDay()): Promise<string> => db.metrics.put({ id: `${kind}:${date}`, kind, date, value, createdAt: Date.now() });
export const setHabit = async (h: Habit, date: string, value: number): Promise<void> => {
  const id = `${h.id}:${date}`;
  if (value <= 0) await db.habitLogs.delete(id);
  else await db.habitLogs.put({ id, habitId: h.id, date, value, createdAt: Date.now() });
};
