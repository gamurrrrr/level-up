/** Numbers for the Progress page. Days without records are left out, never filled in. */
import type { Habit, HabitLog, Metric, MetricKind, Session } from "@/types/schema";
import type { DiaryEntry } from "@/types/schema";
import type { Point } from "@/components/Charts";
import { NUTRIENTS, totals, type NutrientKey } from "@/services/nutrition/logic";
import { addDays, daysBetween, toDay, weekday, weekStart } from "@/utils/dates";
import { finishedRoutines, habitDone, productsFor, realWorkouts, recordCount, type GameData } from "../gamification/logic";
import { sessionSets, sessionVolume, workSets, findRecords, type PersonalRecord } from "../workouts/logic";

export const RANGES = [{ id: "7", name: "7 days" }, { id: "30", name: "30 days" }, { id: "90", name: "90 days" }, { id: "182", name: "6 months" }, { id: "365", name: "1 year" }, { id: "all", name: "All" }] as const;
export type Range = (typeof RANGES)[number]["id"];
export const rangeStart = (r: Range, today: string): string => (r === "all" ? "0000-01-01" : addDays(today, 1 - Number(r)));

/** Workouts per week from your first one on. A week without workouts really is zero, so it shows as zero. */
export function workoutsPerWeek(sessions: Session[], from: string, today: string): Point[] {
  const real = realWorkouts(sessions);
  if (!real.length) return [];
  const first = real[0].date > from ? real[0].date : from;
  const out: Point[] = [];
  for (let w = weekStart(first); w <= today; w = addDays(w, 7)) out.push({ date: w, value: real.filter((s) => s.date >= w && s.date <= addDays(w, 6)).length });
  return out;
}
export const volumePoints = (sessions: Session[], from: string): Point[] => realWorkouts(sessions).filter((s) => s.date >= from && sessionVolume(s) > 0).map((s) => ({ date: s.date, value: sessionVolume(s) }));
export function recordsSince(sessions: Session[], from: string): { date: string; sessionId: string; record: PersonalRecord }[] {
  const real = realWorkouts(sessions);
  return real.filter((s) => s.date >= from).flatMap((s) => findRecords(s, real).map((record) => ({ date: s.date, sessionId: s.id, record }))).reverse();
}
export function muscleSets(sessions: Session[], from: string, muscleOf: (id: string) => string | undefined): { muscle: string; sets: number }[] {
  const m = new Map<string, number>();
  for (const s of realWorkouts(sessions)) if (s.date >= from) for (const e of s.exercises) { const k = muscleOf(e.exerciseId); if (k) m.set(k, (m.get(k) ?? 0) + workSets(e).length); }
  return [...m].map(([muscle, sets]) => ({ muscle, sets })).filter((x) => x.sets).sort((a, b) => b.sets - a.sets);
}
export function foodDays(diary: DiaryEntry[], from: string, today: string, key: NutrientKey): Point[] {
  const days = new Map<string, DiaryEntry[]>();
  for (const d of diary) if (d.date >= from && d.date <= today) days.set(d.date, [...(days.get(d.date) ?? []), d]);
  return [...days].sort(([a], [b]) => a.localeCompare(b)).flatMap(([date, items]) => { const t = totals(items); return items.length > t.unknown[key] ? [{ date, value: t.sum[key] }] : []; });
}
export const metricPoints = (metrics: Metric[], kind: MetricKind, from: string): Point[] => metrics.filter((m) => m.kind === kind && m.date >= from).sort((a, b) => a.date.localeCompare(b.date)).map((m) => ({ date: m.date, value: m.value }));

export interface Rate { done: number; planned: number }
/** Counts from the first time you used it, so days before you started do not count against you. */
export function skincareRate(d: GameData, from: string): Rate {
  const first = d.uses.map((u) => u.date).sort()[0];
  if (!first) return { done: 0, planned: 0 };
  const start = first > from ? first : from;
  let planned = 0;
  for (let i = 0, n = daysBetween(start, d.today); i <= n; i++) for (const s of ["am", "pm"] as const) if (productsFor(d.products, addDays(start, i), s).length) planned++;
  return { done: finishedRoutines(d.products, d.uses).filter((r) => r.date >= start && r.date <= d.today).length, planned };
}
export function habitRate(h: Habit, logs: HabitLog[], from: string, today: string): Rate {
  const mine = logs.filter((l) => l.habitId === h.id && l.date <= today);
  const first = [toDay(h.createdAt), ...mine.map((l) => l.date)].sort()[0];
  const start = first > from ? first : from;
  let planned = 0;
  for (let i = 0, n = daysBetween(start, today); i <= n; i++) if (h.days.includes(weekday(addDays(start, i)))) planned++;
  return { done: mine.filter((l) => l.date >= start && h.days.includes(weekday(l.date)) && habitDone(h, l.value)).length, planned };
}

export interface WeekReview { start: string; workouts: number; before: number; sets: number; volume: number; volumeBefore: number; records: number; mobility: number; runs: number; food: Record<NutrientKey, number | null>; foodDays: number }
export function reviewWeek(d: GameData, diary: DiaryEntry[], start: string): WeekReview {
  const end = addDays(start, 6), prev = addDays(start, -7);
  const real = realWorkouts(d.sessions);
  const now = real.filter((s) => s.date >= start && s.date <= end), old = real.filter((s) => s.date >= prev && s.date < start);
  const vol = (xs: Session[]) => xs.reduce((n, s) => n + sessionVolume(s), 0);
  const avg = Object.fromEntries(NUTRIENTS.map((k) => { const p = foodDays(diary, start, end, k); return [k, p.length ? p.reduce((n, x) => n + x.value, 0) / p.length : null]; })) as Record<NutrientKey, number | null>;
  const moves = d.mobility.filter((m) => m.date >= start && m.date <= end);
  const upTo = real.filter((s) => s.date <= end);
  return { start, workouts: now.length, before: old.length, sets: now.reduce((n, s) => n + sessionSets(s), 0), volume: vol(now), volumeBefore: vol(old), records: recordCount(upTo) - recordCount(upTo.filter((s) => s.date < start)), mobility: moves.filter((m) => m.kind !== "run").length, runs: moves.filter((m) => m.kind === "run").length, food: avg, foodDays: new Set(diary.filter((x) => x.date >= start && x.date <= end).map((x) => x.date)).size };
}
