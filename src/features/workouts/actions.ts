/** Everything that changes workouts in the database. Each set is saved the moment you tap or type. */
import { db } from "@/database/db";
import type { Exercise, PlannedExercise, Program, QuestRef, Session, SessionExercise, Template } from "@/types/schema";
import { toDay, daysBetween } from "@/utils/dates";
import { uid } from "@/utils/misc";
import { LIBRARY_BY_ID } from "./library";
import { buildSession, programWeek, workSets } from "./logic";

export async function allExercises(): Promise<Map<string, Exercise>> {
  return new Map([...LIBRARY_BY_ID, ...(await db.exercises.toArray()).map((e) => [e.id, e] as const)]);
}
/** Starts a workout, or gives back the one already running, so there is never more than one. */
export async function startSession(opts: { template?: Template; program?: Program; quest?: QuestRef; name?: string; planned?: PlannedExercise[] }): Promise<Session> {
  const exercises = await allExercises();
  return db.transaction("rw", db.sessions, async () => {
    const running = await db.sessions.where("status").equals("active").first();
    if (running) return running;
    const today = toDay();
    const s = buildSession({ ...opts, exercises, date: today, now: Date.now(), ...(opts.program ? { week: programWeek(opts.program, today) } : {}) });
    await db.sessions.add(s);
    return s;
  });
}
/** Reads the newest version, changes it and saves it in one step, so quick taps can never overwrite each other. */
export async function editSession(id: string, change: (s: Session) => void): Promise<void> {
  await db.transaction("rw", db.sessions, async () => {
    const s = await db.sessions.get(id);
    if (!s) return;
    change(s);
    await db.sessions.put(s);
  });
}
export const editSessionExercise = (sessionId: string, exId: string, change: (e: SessionExercise) => void): Promise<void> =>
  editSession(sessionId, (s) => { const e = s.exercises.find((x) => x.id === exId); if (e) change(e); });

/** Keeps completed sets, and drops exercises you never touched. */
export async function finishSession(id: string): Promise<void> {
  await editSession(id, (s) => {
    const planned = s.exercises.reduce((n, e) => n + e.target.sets, 0);
    const done = s.exercises.reduce((n, e) => n + workSets(e).length, 0);
    s.status = "done";
    s.finishedAt = Date.now();
    s.plannedSets = planned;
    s.endedEarly = done < planned;
    s.exercises = s.exercises.map((e) => ({ ...e, sets: e.sets.filter((x) => x.done) })).filter((e) => e.sets.length);
  });
}
export async function saveExtra(id: string, patch: { note?: string; videoUrl?: string }): Promise<void> {
  await db.transaction("rw", db.exerciseExtras, async () => { await db.exerciseExtras.put({ ...(await db.exerciseExtras.get(id)), ...patch, id }); });
}
export const discardSession = (id: string): Promise<void> => db.sessions.delete(id);

export async function setProgramStatus(p: Program, status: Program["status"], startDate?: string): Promise<void> {
  const today = toDay();
  await db.transaction("rw", db.programs, async () => {
    if (status === "active") {
      // Only one program runs at a time. The other one is paused, not lost.
      for (const other of await db.programs.where("status").equals("active").toArray()) if (other.id !== p.id) await db.programs.put({ ...other, status: "paused", pausedOn: today });
    }
    const next: Program = { ...p, status };
    if (status === "active" && p.status === "paused" && p.pausedOn) { next.pausedDays = p.pausedDays + Math.floor(daysBetween(p.pausedOn, today) / 7) * 7; next.pausedOn = undefined; }
    else if (status === "active") { next.startDate = startDate ?? today; next.pausedDays = 0; next.pausedOn = undefined; next.finishedOn = undefined; }
    if (status === "paused") next.pausedOn = today;
    if (status === "finished") next.finishedOn = today;
    await db.programs.put(next);
  });
}

type Ex = [id: string, sets: number, min: number, max: number, rest: number];
/** Example plans you can add and then edit freely. They hold no weights, because only you know yours. */
export const EXAMPLES: { name: string; description: string; weeks: number; workouts: { name: string; exercises: Ex[] }[]; week: (number | "rest" | "mobility")[] }[] = [
  {
    name: "4-Day Upper/Lower", description: "Two upper body and two lower body days, with an optional mobility day.", weeks: 8,
    workouts: [
      { name: "Upper Body", exercises: [["db-bench-press", 3, 8, 12, 120], ["lat-pulldown", 3, 8, 12, 90], ["db-shoulder-press", 3, 8, 12, 90], ["seated-cable-row", 3, 8, 12, 90], ["lateral-raise", 3, 12, 15, 60], ["triceps-pushdown", 2, 10, 15, 60], ["db-curl", 2, 10, 15, 60]] },
      { name: "Lower Body", exercises: [["goblet-squat", 3, 8, 12, 120], ["db-romanian-deadlift", 3, 8, 12, 120], ["leg-press", 3, 10, 15, 120], ["leg-curl", 3, 10, 15, 90], ["hip-thrust", 3, 8, 12, 120], ["standing-calf-raise", 3, 12, 15, 60]] },
    ], week: [0, 1, "rest", 0, 1, "mobility", "rest"],
  },
  {
    name: "3-Day Full Body", description: "A simple plan that trains everything, three days a week.", weeks: 8,
    workouts: [
      { name: "Full Body A", exercises: [["goblet-squat", 3, 8, 12, 120], ["db-bench-press", 3, 8, 12, 120], ["lat-pulldown", 3, 8, 12, 90], ["plank", 3, 30, 45, 60]] },
      { name: "Full Body B", exercises: [["db-romanian-deadlift", 3, 8, 12, 120], ["db-shoulder-press", 3, 8, 12, 90], ["seated-cable-row", 3, 8, 12, 90], ["dead-bug", 3, 8, 12, 60]] },
    ], week: [0, "rest", 1, "rest", 0, "rest", "rest"],
  },
];
export async function addExample(i: number): Promise<Program> {
  const ex = EXAMPLES[i];
  const now = Date.now();
  const templates: Template[] = ex.workouts.map((w) => ({ id: uid(), name: w.name, createdAt: now, updatedAt: now, exercises: w.exercises.map(([exerciseId, sets, repMin, repMax, restSec]) => ({ id: uid(), exerciseId, sets, repMin, repMax, restSec })) }));
  const program: Program = {
    id: uid(), name: ex.name, description: ex.description, weeks: ex.weeks, status: "draft", pausedDays: 0, createdAt: now,
    schedule: ex.week.map((d) => (typeof d === "number" ? { type: "workout" as const, templateId: templates[d].id } : d === "mobility" ? { type: "mobility" as const, optional: true } : { type: "rest" as const })),
  };
  await db.transaction("rw", db.templates, db.programs, async () => { await db.templates.bulkAdd(templates); await db.programs.add(program); });
  return program;
}
