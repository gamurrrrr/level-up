/** Saves what the coach found, and remembers what you accepted, dismissed or put off. */
import { db, getSettings } from "@/database/db";
import type { Insight } from "@/types/schema";
import { addDays, toDay } from "@/utils/dates";
import { analyse, type Finding } from "./rules";

const QUIET_DAYS = 21; // after you dismiss or accept a suggestion, the same one stays quiet this long

/** Merges fresh findings with saved ones. Pure, so it can be tested. */
export function mergeInsights(found: Finding[], saved: Insight[], now: number): { put: Insight[]; remove: string[] } {
  const topic = (x: { rule: string; exerciseId?: string }) => `${x.rule}:${x.exerciseId ?? ""}`;
  const byId = new Map(saved.map((s) => [s.id, s]));
  const today = toDay(now);
  const put: Insight[] = [];
  for (const f of found) {
    const old = byId.get(f.id);
    if (old) {
      if (old.status === "later" && old.laterUntil && old.laterUntil <= today) put.push({ ...old, ...f, status: "new", laterUntil: undefined, seenAt: undefined });
      continue;
    }
    const quiet = f.kind === "recommendation" && saved.some((s) => topic(s) === topic(f) && s.status !== "new" && now - s.createdAt < QUIET_DAYS * 86_400_000);
    if (!quiet) put.push({ ...f, status: "new", createdAt: now });
  }
  // An unanswered tip that is no longer true should not linger.
  const current = new Set(found.map((f) => f.id));
  const remove = saved.filter((s) => s.status === "new" && !current.has(s.id)).map((s) => s.id);
  return { put, remove };
}

export async function refreshInsights(now = Date.now()): Promise<void> {
  const s = await getSettings();
  if (!s.coach.enabled) return;
  const [sessions, programs, mobility, metrics] = await Promise.all([db.sessions.where("status").equals("done").toArray(), db.programs.toArray(), db.mobilitySessions.toArray(), db.metrics.where("date").aboveOrEqual(addDays(toDay(now), -60)).toArray()]);
  const found = analyse({ sessions, programs, mobility, metrics, today: toDay(now), now, unit: s.unit, stallWeeks: s.coach.stallWeeks });
  await db.transaction("rw", db.insights, async () => {
    const { put, remove } = mergeInsights(found, await db.insights.toArray(), now);
    if (remove.length) await db.insights.bulkDelete(remove);
    if (put.length) await db.insights.bulkPut(put);
  });
}
export const answerInsight = (id: string, status: Insight["status"]): Promise<number> =>
  db.insights.update(id, { status, seenAt: Date.now(), laterUntil: status === "later" ? addDays(toDay(), 3) : undefined });
