/**
 * XP, levels, streaks and badges. Nothing here is stored as a running total:
 * it is all worked out from your real records, so it can never drift or be counted twice.
 * Food never gives XP for eating less. Rest days never break anything.
 */
import type { Challenge, DiaryEntry, Habit, HabitLog, MobilitySession, Product, ProductUse, Program, QuestRun, Session, Metric, Water } from "@/types/schema";
import type { IconName } from "@/pixel/sprites";
import { addDays, daysBetween, weekday, weekStart } from "@/utils/dates";
import { allRecords, planFor, sessionSets, weekPlan } from "../workouts/logic";
import { trulyFinished } from "../quests/logic";

export interface GameData {
  sessions: Session[]; mobility: MobilitySession[]; products: Product[]; uses: ProductUse[]; habits: Habit[]; habitLogs: HabitLog[];
  diary: Pick<DiaryEntry, "date">[]; metrics: Pick<Metric, "date">[]; water: Pick<Water, "date">[]; programs: Program[]; quests: QuestRun[]; today: string;
}
export const XP = { workout: 50, record: 10, mobility: 25, routine: 10, habit: 5, quest: 150 };
const stretches = (d: GameData) => d.mobility.filter((m) => m.done > 0 && m.kind !== "run");
const runs = (d: GameData) => d.mobility.filter((m) => m.done > 0 && m.kind === "run");
/** Sessions done as part of any Side Quest. */
export const questSessions = (d: GameData, run?: string): number => [...realWorkouts(d.sessions), ...d.mobility.filter((m) => m.done > 0)].filter((x) => x.quest && (!run || x.quest.run === run)).length;
export const questsFinished = (d: GameData): number => d.quests.filter((q) => trulyFinished(q, questSessions(d, q.id))).length;
const HABITS_PER_DAY = 5;

/** Finished workouts with at least one completed set. */
export const realWorkouts = (sessions: Session[]) => sessions.filter((s) => s.status === "done" && sessionSets(s) > 0).sort((a, b) => a.startedAt - b.startedAt);

export function productsFor(products: Product[], date: string, slot: "am" | "pm"): Product[] {
  return products.filter((p) => p[slot] && !p.archived && p.days.includes(weekday(date)) && (!p.startDate || p.startDate <= date)).sort((a, b) => a.order - b.order);
}
/** Days and slots where every product planned was used. */
export function finishedRoutines(products: Product[], uses: ProductUse[]): { date: string; slot: "am" | "pm" }[] {
  const byKey = new Map<string, Set<string>>();
  for (const u of uses) { const k = `${u.date}|${u.slot}`; byKey.set(k, (byKey.get(k) ?? new Set()).add(u.productId)); }
  return [...byKey].flatMap(([k, used]) => {
    const [date, slot] = k.split("|") as [string, "am" | "pm"];
    const due = productsFor(products, date, slot);
    return due.length && due.every((p) => used.has(p.id)) ? [{ date, slot }] : [];
  });
}
export const habitDone = (h: Habit, value: number) => value >= (h.kind === "check" ? 1 : h.target);

export const recordCount = (sessions: Session[]): number => [...allRecords(realWorkouts(sessions)).values()].reduce((n, r) => n + r.length, 0);
export function totalXp(d: GameData): number {
  const real = realWorkouts(d.sessions);
  const habitById = new Map(d.habits.map((h) => [h.id, h]));
  const perDay = new Map<string, number>();
  for (const l of d.habitLogs) { const h = habitById.get(l.habitId); if (h && habitDone(h, l.value)) perDay.set(l.date, (perDay.get(l.date) ?? 0) + 1); }
  const habitCount = [...perDay.values()].reduce((a, n) => a + Math.min(n, HABITS_PER_DAY), 0);
  const recordsXp = [...allRecords(real).values()].reduce((n, r) => n + Math.min(3, r.length) * XP.record, 0);
  return real.length * XP.workout + recordsXp + stretches(d).length * XP.mobility + runs(d).length * XP.workout + questsFinished(d) * XP.quest + finishedRoutines(d.products, d.uses).length * XP.routine + habitCount * XP.habit;
}
/** Each level needs 50 XP more than the one before: 100, 150, 200... */
export function levelFor(xp: number): { level: number; into: number; need: number } {
  let level = 1, need = 100, left = xp;
  while (left >= need) { left -= need; level++; need += 50; }
  return { level, into: left, need };
}

export function trackedDays(d: GameData): Set<string> {
  return new Set([
    ...realWorkouts(d.sessions).map((s) => s.date), ...d.mobility.map((m) => m.date), ...d.uses.map((u) => u.date), ...d.habitLogs.filter((l) => l.value > 0).map((l) => l.date),
    ...d.diary.map((x) => x.date), ...d.metrics.map((x) => x.date), ...d.water.map((x) => x.date),
  ]);
}
/** Days you tracked something. Up to 2 quiet days in a row are fine: they pause the streak instead of ending it. */
export function dailyStreak(d: GameData): number {
  const days = [...trackedDays(d)].filter((x) => x <= d.today).sort().reverse();
  let n = 0, prev = d.today;
  for (const day of days) { if (daysBetween(day, prev) > 3) break; n++; prev = day; }
  return n;
}
/** Weeks in a row with at least one workout or mobility session. This week only adds, it never breaks the streak. */
export function weeklyStreak(d: GameData): number {
  const weeks = new Set([...realWorkouts(d.sessions).map((s) => weekStart(s.date)), ...d.mobility.map((m) => weekStart(m.date))]);
  let w = weekStart(d.today), n = 0;
  if (weeks.has(w)) n++;
  for (w = addDays(w, -7); weeks.has(w); w = addDays(w, -7)) n++;
  return n;
}
/** True if some past week had every planned (not optional) workout done. */
export function hasFullWeek(d: GameData): boolean {
  return d.programs.some((p) => {
    const weeks = new Set(d.sessions.filter((s) => s.programId === p.id && s.status === "done").map((s) => weekStart(s.date)));
    return p.schedule.some((x) => x.type === "workout" && !x.optional) && [...weeks].some((w) => weekPlan({ ...p, startDate: undefined, restartedAt: undefined }, d.sessions, addDays(w, 6)).every((x) => x.day.type !== "workout" || x.day.optional || x.session));
  });
}
export const isRestDay = (programs: Program[], date: string): boolean => { const p = programs.find((x) => x.status === "active"); return !!p && planFor(p, date).type === "rest"; };

export interface Badge { id: string; name: string; how: string; icon: IconName; progress: (d: GameData) => [have: number, need: number] }
const flag = (b: boolean): [number, number] => [b ? 1 : 0, 1];
export const BADGES: Badge[] = [
  { id: "first-workout", name: "First steps", how: "Finish your first workout", icon: "dumbbell", progress: (d) => [realWorkouts(d.sessions).length, 1] },
  { id: "full-week", name: "Full week", how: "Finish every planned workout in one week", icon: "calendar", progress: (d) => flag(hasFullWeek(d)) },
  { id: "first-record", name: "New best", how: "Set your first personal record", icon: "medal", progress: (d) => [recordCount(d.sessions), 1] },
  { id: "ten-workouts", name: "Perfect ten", how: "Finish 10 workouts", icon: "star", progress: (d) => [realWorkouts(d.sessions).length, 10] },
  { id: "fifty-workouts", name: "Fifty strong", how: "Finish 50 workouts", icon: "trophy", progress: (d) => [realWorkouts(d.sessions).length, 50] },
  { id: "ten-records", name: "Record breaker", how: "Set 10 personal records", icon: "flame", progress: (d) => [recordCount(d.sessions), 10] },
  { id: "first-mobility", name: "Bendy", how: "Finish your first mobility routine", icon: "stretch", progress: (d) => [stretches(d).length, 1] },
  { id: "ten-mobility", name: "Super bendy", how: "Finish 10 mobility routines", icon: "heart", progress: (d) => [stretches(d).length, 10] },
  { id: "first-quest", name: "Quest begun", how: "Finish your first Side Quest session", icon: "quest", progress: (d) => [questSessions(d), 1] },
  { id: "quest-done", name: "Quest hero", how: "Finish a whole Side Quest", icon: "trophy", progress: (d) => [questsFinished(d), 1] },
  { id: "skin-week", name: "Glow up", how: "Finish 14 skincare routines", icon: "sparkle", progress: (d) => [finishedRoutines(d.products, d.uses).length, 14] },
  { id: "thirty-days", name: "Thirty days", how: "Track something on 30 different days", icon: "book", progress: (d) => [trackedDays(d).size, 30] },
  { id: "four-weeks", name: "Steady", how: "Move at least once a week, 4 weeks in a row", icon: "moon", progress: (d) => [weeklyStreak(d), 4] },
];

export const THEMES = [
  { id: "lilac", name: "Lilac", level: 1, colours: ["#c9adf7", "#ff9ecb"] },
  { id: "berry", name: "Berry", level: 2, colours: ["#ff9ecb", "#ffb59e"] },
  { id: "mint", name: "Mint", level: 3, colours: ["#9fe6cf", "#c9adf7"] },
  { id: "sky", name: "Sky", level: 5, colours: ["#a5d8ff", "#ff9ecb"] },
  { id: "peach", name: "Peach", level: 7, colours: ["#ffc09a", "#c9adf7"] },
] as const;

export const CHALLENGES = [
  { kind: "move3", name: "Move 3 times", about: "Any 3 workouts or mobility sessions in 7 days", days: 7, goal: 3, count: (d: GameData, a: string, b: string) => [...realWorkouts(d.sessions), ...d.mobility].filter((x) => x.date >= a && x.date <= b).length },
  { kind: "stretch4", name: "Stretch it out", about: "4 mobility sessions in 14 days", days: 14, goal: 4, count: (d: GameData, a: string, b: string) => stretches(d).filter((x) => x.date >= a && x.date <= b).length },
  { kind: "glow10", name: "Glow time", about: "10 full skincare routines in 14 days", days: 14, goal: 10, count: (d: GameData, a: string, b: string) => finishedRoutines(d.products, d.uses).filter((x) => x.date >= a && x.date <= b).length },
] as const;
export const challengeProgress = (c: Challenge, d: GameData): number => CHALLENGES.find((x) => x.kind === c.kind)?.count(d, c.startDate, c.endDate) ?? 0;
