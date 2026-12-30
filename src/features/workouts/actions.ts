/** Everything that changes workouts in the database. Each set is saved the moment you tap or type. */
import { db } from "@/database/db";
import type { Exercise, PlannedExercise, Program, QuestRef, Session, SessionExercise, Template } from "@/types/schema";
import { toDay, daysBetween } from "@/utils/dates";
import { uid } from "@/utils/misc";
import { LIBRARY_BY_ID } from "./library";
import { blankSet, buildSession, defaultPlan, programWeek, toSessionExercise, workSets, type Phase } from "./logic";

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

/** Stops the workout clock. Everything you logged is already saved, so you can close the app and come back later. */
export const pauseSession = (id: string): Promise<void> => editSession(id, (s) => { if (s.status === "active") s.pausedAt ??= Date.now(); });
const endPause = (s: Session) => {
  if (s.pausedAt === undefined) return;
  s.pausedMs = (s.pausedMs ?? 0) + Math.max(0, Date.now() - s.pausedAt);
  delete s.pausedAt;
};
export const resumeSession = (id: string): Promise<void> => editSession(id, endPause);

/** Keeps completed sets, and drops exercises you never touched. */
export async function finishSession(id: string): Promise<void> {
  await editSession(id, (s) => {
    const planned = s.exercises.reduce((n, e) => n + e.target.sets, 0);
    const done = s.exercises.reduce((n, e) => n + workSets(e).length, 0);
    endPause(s);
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
    if (status === "active" && p.status === "paused" && p.pausedOn && !startDate) { next.pausedDays = p.pausedDays + Math.floor(daysBetween(p.pausedOn, today) / 7) * 7; next.pausedOn = undefined; }
    else if (status === "active") { next.startDate = startDate ?? today; next.pausedDays = 0; next.pausedOn = undefined; next.finishedOn = undefined; if (p.startDate) next.restartedAt = Date.now(); }
    if (status === "paused") next.pausedOn = today;
    if (status === "finished") next.finishedOn = today;
    await db.programs.put(next);
  });
}

/** Back to week 1. Logged workouts and records are never touched. Returns a way to undo it. */
export async function restartProgram(p: Program, startDate: string): Promise<() => Promise<void>> {
  const before = await db.programs.toArray();
  await setProgramStatus(p, "active", startDate);
  const after = new Map((await db.programs.toArray()).map((x) => [x.id, x]));
  // Only the fields a restart changes go back, so a new name or schedule typed since then stays.
  return () => db.transaction("rw", db.programs, async () => {
    for (const b of before) {
      const now = await db.programs.get(b.id), then = after.get(b.id);
      if (!now || !then || (b.id !== p.id && b.status === then.status)) continue;
      await db.programs.put({ ...now, status: b.status, startDate: b.startDate, pausedOn: b.pausedOn, pausedDays: b.pausedDays, finishedOn: b.finishedOn, restartedAt: b.restartedAt });
    }
  });
}

/**
 * Swaps one exercise in the running workout. Sets you already did stay under the exercise you did them with.
 * With "always", your saved workout changes too. Returns a way to undo it.
 */
export async function swapExercise(sessionId: string, exId: string, ex: Exercise, always: boolean): Promise<(() => Promise<void>) | null> {
  const names = await allExercises();
  return db.transaction("rw", db.sessions, db.templates, async () => {
    const s = await db.sessions.get(sessionId), at = s?.exercises.findIndex((q) => q.id === exId) ?? -1;
    if (!s || at < 0) return null;
    const before = s.exercises[at], done = before.sets.filter((q) => q.done), left = Math.max(1, before.sets.filter((q) => !q.done && !q.warmup).length);
    const same = before.tracking === ex.tracking, fresh = toSessionExercise(defaultPlan(ex), ex), sets = same || done.length ? left : fresh.target.sets;
    const next: SessionExercise = { ...fresh, target: { ...(same ? before.target : fresh.target), weight: undefined, sets }, sets: Array.from({ length: sets }, () => blankSet()), swappedFrom: before.swappedFrom ?? before.name };
    const kept = done.length ? [{ ...before, sets: done, target: { ...before.target, sets: done.filter((q) => !q.warmup).length } }] : [];
    s.exercises.splice(at, 1, ...kept, next);
    await db.sessions.put(s);
    const t = always && s.templateId ? await db.templates.get(s.templateId) : undefined, i = t ? planSlot(t, before, names) : -1;
    if (t && i >= 0) {
      const old = t.exercises[i], plan = same ? { sets: old.sets, repMin: old.repMin, repMax: old.repMax } : defaultPlan(ex);
      await db.templates.put({ ...t, updatedAt: Date.now(), exercises: t.exercises.map((q, n) => (n === i ? { id: q.id, exerciseId: ex.id, sets: plan.sets, repMin: plan.repMin, repMax: plan.repMax, restSec: q.restSec } : q)) });
    }
    return () => db.transaction("rw", db.sessions, db.templates, async () => {
      const now = await db.sessions.get(sessionId), n = now?.exercises.findIndex((q) => q.id === next.id) ?? -1;
      // Never throw away sets you logged since.
      if (!now || n < 0 || now.exercises[n].sets.some((q) => q.done)) return;
      const first = kept.length ? now.exercises.findIndex((q) => q.id === before.id) : n;
      if (kept.length && first >= 0) { now.exercises.splice(n, 1); now.exercises[first] = before; } else now.exercises[n] = before;
      await db.sessions.put(now);
      if (t && i >= 0) await db.templates.put(t);
    });
  });
}
/** Where an exercise sits in your saved workout, also after it was swapped just for today. -1 when it isn't part of it. */
export function planSlot(t: Template, e: SessionExercise, names: Map<string, Exercise>): number {
  const direct = t.exercises.findIndex((q) => q.exerciseId === e.exerciseId);
  return direct >= 0 || !e.swappedFrom ? direct : t.exercises.findIndex((q) => names.get(q.exerciseId)?.name === e.swappedFrom);
}

type Ex = [id: string, sets: number, min: number, max: number, rest: number, note?: string];
/** Example plans you can add and then edit freely. They hold no weights, because only you know yours. */
export const EXAMPLES: { name: string; description: string; weeks: number; workouts: { name: string; exercises: Ex[] }[]; week: (number | "rest" | "mobility")[]; phases?: Phase[]; custom?: boolean }[] = [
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
  {
    name: "12-Week Quads and Back", custom: true, weeks: 12,
    description: "Two lower body days and one upper body day. Extra work for quads and upper back, enough for glutes and shoulders to keep what they have, and no pulldowns or pull-ups for lats.",
    workouts: [
      { name: "Lower 1: Quads", exercises: [
        ["hack-squat", 3, 8, 12, 150, "Your main lift today, so do it fresh. No hack squat machine? Swap it for a Smith machine squat or leg press."],
        ["bulgarian-split-squat", 2, 8, 12, 90, "Reps are for each leg. Stay upright to feel your quads more."],
        ["leg-extension", 3, 10, 15, 75, "Pause for a second at the top."],
        ["db-romanian-deadlift", 3, 8, 12, 120, "Keeps your glutes and hamstrings strong."],
        ["standing-calf-raise", 2, 12, 15, 60],
        ["dead-bug", 2, 8, 12, 45, "Reps are for each side."],
      ] },
      { name: "Upper: Back and Shoulders", exercises: [
        ["chest-supported-row", 3, 8, 12, 120, "Your main lift today. Let your elbows go out to the sides and squeeze your shoulder blades. That helps your upper back do more of the work."],
        ["db-shoulder-press", 3, 8, 12, 120],
        ["seated-cable-row", 3, 10, 12, 90, "Use a wide grip if there is one. Pull towards your lower chest with your elbows out."],
        ["db-bench-press", 2, 8, 12, 90, "Two sets keep your chest strong and balance all the rowing."],
        ["lateral-raise", 3, 12, 15, 60],
        ["face-pull", 3, 12, 15, 60, "Light and slow, with high elbows."],
      ] },
      { name: "Lower 2: Quads and Glutes", exercises: [
        ["leg-press", 3, 10, 15, 120, "Feet a little lower on the platform to feel your quads more. Keep your heels down."],
        ["hip-thrust", 3, 8, 12, 120, "Your main glute lift. Pause at the top."],
        ["walking-lunge", 2, 10, 12, 90, "Reps are for each leg."],
        ["leg-extension", 2, 12, 15, 60],
        ["seated-leg-curl", 2, 10, 15, 75],
        ["chest-supported-row", 3, 10, 12, 90, "A second go at your upper back, since there's only one upper day. Short on time? Skip this one first."],
      ] },
    ], week: [0, "rest", 1, "rest", 2, "rest", "rest"],
    phases: [
      { from: 1, title: "Find your weights", text: "Pick weights where you could still do about 3 more good reps at the end of a set. Easy is fine for now." },
      { from: 3, title: "Build up", text: "Finish each set with about 2 good reps left. When every set reaches the top of its rep range, add the smallest weight step next time." },
      { from: 7, title: "Easier week", text: "Do one set less of everything and go a bit lighter. This is planned rest, not a step back." },
      { from: 8, title: "Push", text: "Same idea as before, but finish sets with 1 to 2 good reps left. Holding your weights steady while you lose weight is a win too." },
      { from: 12, title: "See how far you've come", text: "Do your workouts as usual, then open Progress and compare with your first weeks." },
    ],
  },
];
export async function addExample(i: number): Promise<Program> {
  const ex = EXAMPLES[i];
  const now = Date.now();
  const templates: Template[] = ex.workouts.map((w) => ({ id: uid(), name: w.name, createdAt: now, updatedAt: now, exercises: w.exercises.map(([exerciseId, sets, repMin, repMax, restSec, notes]) => ({ id: uid(), exerciseId, sets, repMin, repMax, restSec, ...(notes ? { notes } : {}) })) }));
  const program: Program = {
    id: uid(), name: ex.name, description: ex.description, weeks: ex.weeks, status: "draft", pausedDays: 0, createdAt: now, ...(ex.phases ? { phases: ex.phases } : {}),
    schedule: ex.week.map((d) => (typeof d === "number" ? { type: "workout" as const, templateId: templates[d].id } : d === "mobility" ? { type: "mobility" as const, optional: true } : { type: "rest" as const })),
  };
  await db.transaction("rw", db.templates, db.programs, async () => { await db.templates.bulkAdd(templates); await db.programs.add(program); });
  return program;
}
