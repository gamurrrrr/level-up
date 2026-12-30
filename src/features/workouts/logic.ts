/** The maths behind workouts. No screens and no database here, so it is easy to test. */
import type { PlannedExercise, Program, ProgramDay, Session, SessionExercise, SetEntry, Template, Exercise, QuestRef } from "@/types/schema";
import { addDays, daysBetween, weekday, weekStart } from "@/utils/dates";
import { sum, uid } from "@/utils/misc";

export const workSets = (ex: SessionExercise): SetEntry[] => ex.sets.filter((s) => s.done && !s.warmup && (s.reps ?? 0) > 0);
export const setVolume = (s: SetEntry): number => (s.weight ?? 0) * (s.reps ?? 0);
/** Time-based exercises have no "volume". */
export const exerciseVolume = (ex: SessionExercise): number => (ex.tracking === "weight" ? sum(workSets(ex).map(setVolume)) : 0);
export const sessionVolume = (s: Session): number => sum(s.exercises.map(exerciseVolume));
export const sessionSets = (s: Session): number => sum(s.exercises.map((e) => workSets(e).length));

/**
 * Estimated one-rep max with the Epley formula: weight x (1 + reps / 30).
 * It gets unreliable at high reps, so above 12 reps we do not guess.
 */
export const estimate1RM = (weight: number | null, reps: number | null): number | null => {
  if (!weight || !reps || reps > 12) return null;
  return reps === 1 ? weight : weight * (1 + reps / 30);
};

export interface HistoryPoint {
  sessionId: string; date: string; startedAt: number; sets: SetEntry[]; tracking: SessionExercise["tracking"];
  target: SessionExercise["target"]; topWeight: number; best1RM: number | null; volume: number; topReps: number;
}
/** Every finished session of one exercise, oldest first. */
export function exerciseHistory(sessions: Session[], exerciseId: string): HistoryPoint[] {
  const out: HistoryPoint[] = [];
  for (const s of sessions) {
    if (s.status !== "done") continue;
    const matches = s.exercises.filter((e) => e.exerciseId === exerciseId);
    const sets = matches.flatMap(workSets);
    if (!sets.length) continue;
    const maxes = sets.map((x) => estimate1RM(x.weight, x.reps)).filter((x): x is number => x !== null);
    out.push({
      sessionId: s.id, date: s.date, startedAt: s.startedAt, sets, tracking: matches[0].tracking, target: matches[0].target,
      topWeight: Math.max(...sets.map((x) => x.weight ?? 0)), topReps: Math.max(...sets.map((x) => x.reps ?? 0)),
      best1RM: maxes.length ? Math.max(...maxes) : null, volume: sum(matches.map(exerciseVolume)),
    });
  }
  return out.sort((a, b) => a.startedAt - b.startedAt);
}

export interface PersonalRecord { exerciseId: string; name: string; kind: "weight" | "strength" | "reps" | "time"; value: number; previous: number; weight?: number }
/** Compares one session of an exercise with all earlier ones. The first time is a starting point, not a record. */
function compareWithPast(now: HistoryPoint, past: HistoryPoint[], exerciseId: string, name: string): PersonalRecord | null {
  if (!past.length) return null;
  const rec = (kind: PersonalRecord["kind"], value: number, previous: number, weight?: number): PersonalRecord => ({ exerciseId, name, kind, value, previous, ...(weight ? { weight } : {}) });
  const pastTop = Math.max(...past.map((p) => p.topWeight));
  if (now.tracking !== "weight" || (now.topWeight === 0 && pastTop === 0)) {
    const prev = Math.max(...past.map((p) => p.topReps));
    return now.topReps > prev ? rec(now.tracking === "time" ? "time" : "reps", now.topReps, prev) : null;
  }
  if (now.topWeight > pastTop + 0.01) return rec("weight", now.topWeight, pastTop);
  const past1RM = Math.max(0, ...past.map((p) => p.best1RM ?? 0));
  if (now.best1RM && past1RM && now.best1RM > past1RM + 0.01) return rec("strength", now.best1RM, past1RM);
  // More reps than ever at this weight or heavier.
  for (const set of [...now.sets].sort((x, y) => (y.weight ?? 0) - (x.weight ?? 0))) {
    const same = past.flatMap((p) => p.sets).filter((s) => (s.weight ?? 0) >= (set.weight ?? 0) - 0.01);
    const prev = same.length ? Math.max(...same.map((s) => s.reps ?? 0)) : null;
    if (set.weight && prev !== null && (set.reps ?? 0) > prev) return rec("reps", set.reps!, prev, set.weight);
  }
  return null;
}
const point = (sets: SetEntry[], tracking: SessionExercise["tracking"], target: SessionExercise["target"]): HistoryPoint => {
  const maxes = sets.map((x) => estimate1RM(x.weight, x.reps)).filter((x): x is number => x !== null);
  return { sessionId: "", date: "", startedAt: 0, sets, tracking, target, topWeight: Math.max(...sets.map((x) => x.weight ?? 0)), topReps: Math.max(...sets.map((x) => x.reps ?? 0)), best1RM: maxes.length ? Math.max(...maxes) : null, volume: 0 };
};
/**
 * Which sets of the running workout beat everything before them, by set id. It is worked out from the sets each time,
 * so fixing a typo or unticking a set takes a wrong record away again. The rules are the same as on the summary.
 */
export function liveRecords(exercises: SessionExercise[], past: Map<string, HistoryPoint[]>): Map<string, PersonalRecord> {
  const out = new Map<string, PersonalRecord>();
  for (const id of new Set(exercises.map((e) => e.exerciseId))) {
    const mine = exercises.filter((e) => e.exerciseId === id), before = past.get(id) ?? [];
    if (!before.length) continue;
    const sets = mine.flatMap(workSets).sort((a, b) => (a.doneAt ?? 0) - (b.doneAt ?? 0));
    sets.forEach((x, i) => {
      const earlier = sets.slice(0, i), p = (s: SetEntry[]) => point(s, mine[0].tracking, mine[0].target);
      const r = compareWithPast(p([x]), earlier.length ? [...before, p(earlier)] : before, id, mine[0].name);
      if (r) out.set(x.id, r);
    });
  }
  return out;
}
/** Your best set so far: the heaviest one (with the most reps at that weight), or the most reps or seconds without weight. */
export function bestSet(past: HistoryPoint[]): { set: SetEntry; date: string } | null {
  const all = past.flatMap((p) => p.sets.map((set) => ({ set, date: p.date })));
  return all.sort((a, b) => (b.set.weight ?? 0) - (a.set.weight ?? 0) || (b.set.reps ?? 0) - (a.set.reps ?? 0))[0] ?? null;
}
/** How long a workout took, in milliseconds, without the pauses. It stands still while paused. */
export const activeTime = (s: Pick<Session, "startedAt" | "finishedAt" | "pausedAt" | "pausedMs">, now = Date.now()): number => Math.max(0, (s.finishedAt ?? s.pausedAt ?? now) - s.startedAt - (s.pausedMs ?? 0));

/** Records set in this session compared with everything before it. */
export function findRecords(target: Session, all: Session[]): PersonalRecord[] {
  const before = all.filter((s) => s.status === "done" && s.id !== target.id && s.startedAt < target.startedAt);
  const asDone: Session = { ...target, status: "done" };
  return [...new Set(target.exercises.map((e) => e.exerciseId))].flatMap((id) => {
    const [now] = exerciseHistory([asDone], id);
    const r = now && compareWithPast(now, exerciseHistory(before, id), id, target.exercises.find((e) => e.exerciseId === id)!.name);
    return r ? [r] : [];
  });
}
/** Every record ever set, grouped by session. */
export function allRecords(sessions: Session[]): Map<string, PersonalRecord[]> {
  const names = new Map<string, string>();
  for (const s of sessions) for (const e of s.exercises) names.set(e.exerciseId, e.name);
  const out = new Map<string, PersonalRecord[]>();
  for (const [id, name] of names) {
    const h = exerciseHistory(sessions, id);
    h.forEach((now, i) => {
      const r = compareWithPast(now, h.slice(0, i), id, name);
      if (r) out.set(now.sessionId, [...(out.get(now.sessionId) ?? []), r]);
    });
  }
  return out;
}

export function buildSession(opts: {
  template?: Template; name?: string; planned?: PlannedExercise[]; exercises: Map<string, Exercise>; date: string; now: number;
  program?: Program; week?: number; quest?: QuestRef;
}): Session {
  const { template, exercises } = opts;
  return {
    id: uid(), name: template?.name ?? opts.name ?? "Quick workout", status: "active", date: opts.date, startedAt: opts.now,
    ...(template ? { templateId: template.id } : {}),
    ...(opts.program ? { programId: opts.program.id, programWeek: opts.week } : {}),
    ...(opts.quest ? { quest: opts.quest } : {}),
    exercises: (template?.exercises ?? opts.planned ?? []).flatMap((p) => {
      const ex = exercises.get(p.exerciseId);
      return ex ? [toSessionExercise(p, ex)] : [];
    }),
  };
}
export const blankSet = (weight?: number): SetEntry => ({ id: uid(), weight: weight ?? null, reps: null, done: false });
export function toSessionExercise(p: Omit<PlannedExercise, "id">, ex: Exercise): SessionExercise {
  return {
    id: uid(), exerciseId: ex.id, name: ex.name, tracking: ex.tracking,
    target: { sets: p.sets, repMin: Math.min(p.repMin, p.repMax), repMax: Math.max(p.repMin, p.repMax), restSec: p.restSec, ...(p.weight !== undefined ? { weight: p.weight } : {}) },
    ...(p.notes ? { planNote: p.notes } : {}),
    sets: Array.from({ length: p.sets }, () => blankSet(p.weight)),
  };
}
export const defaultPlan = (ex: Exercise): PlannedExercise =>
  ex.tracking === "time"
    ? { id: uid(), exerciseId: ex.id, sets: 3, repMin: 30, repMax: 45, restSec: 60 }
    : { id: uid(), exerciseId: ex.id, sets: 3, repMin: 8, repMax: 12, restSec: 90 };

export const repRange = (t: { repMin: number; repMax: number }, tracking: string): string =>
  `${t.repMin === t.repMax ? t.repMin : `${t.repMin} to ${t.repMax}`} ${tracking === "time" ? "sec" : "reps"}`;

/** Week number of a program. 0 means it has not started. Pauses are counted in whole weeks so weeks always start on Monday. */
export function programWeek(p: Program, today: string): number {
  if (!p.startDate) return 0;
  const until = p.status === "paused" && p.pausedOn ? p.pausedOn : p.status === "finished" && p.finishedOn ? p.finishedOn : today;
  if (until < p.startDate) return 0;
  return Math.floor((daysBetween(weekStart(p.startDate), until) - p.pausedDays) / 7) + 1;
}
export type Phase = NonNullable<Program["phases"]>[number];
/** The phase a week belongs to. */
export const phaseFor = (p: Program, week: number): Phase | undefined => (week <= p.weeks ? p.phases?.filter((x) => x.from <= week).sort((a, b) => b.from - a.from)[0] : undefined);
export const isRunning = (p: Program, today: string): boolean => p.status === "active" && programWeek(p, today) >= 1 && programWeek(p, today) <= p.weeks;
export const trainingDays = (p: Program): number => p.schedule.filter((d) => d.type === "workout" && !d.optional).length;

export interface PlanDay { date: string; day: ProgramDay; session?: Session; state: "done" | "today" | "ahead" | "open" | "before" }
/** One week of the program with what was really done. "open" means the day passed without a log. */
export function weekPlan(p: Program, sessions: Session[], today: string): PlanDay[] {
  const start = weekStart(today);
  const used = new Set<string>();
  return p.schedule.map((day, i) => {
    const date = addDays(start, i);
    const session = day.type !== "workout" ? undefined : sessions.find((s) => s.status === "done" && !used.has(s.id) && s.programId === p.id && s.startedAt >= (p.restartedAt ?? 0) && s.templateId === day.templateId && weekStart(s.date) === start && s.date >= date && s.date < nextSame(p, i, start));
    if (session) used.add(session.id);
    const state = session ? "done" : p.startDate && date < p.startDate ? "before" : date === today ? "today" : date > today ? "ahead" : "open";
    return { date, day, ...(session ? { session } : {}), state };
  });
}
/** A late workout still counts for its day, until the same workout is planned again. */
function nextSame(p: Program, i: number, start: string): string {
  for (let j = i + 1; j < 7; j++) if (p.schedule[j].type === "workout" && p.schedule[j].templateId === p.schedule[i].templateId) return addDays(start, j);
  return addDays(start, 7);
}
export const planFor = (p: Program, date: string): ProgramDay => p.schedule[weekday(date)];
