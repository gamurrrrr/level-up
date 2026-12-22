/** Works out where you are in a Side Quest from the sessions you really logged. Nothing here knows about screens. */
import type { Exercise, MobilitySession, QuestCheck, QuestPlan, QuestRef, QuestRun, Session } from "@/types/schema";
import { sum } from "@/utils/misc";
import { weekday } from "@/utils/dates";
import { sessionSets } from "../workouts/logic";
import { routineSeconds, type Step } from "../mobility/routines";
import type { FlowItem, QuestDef, QuestSession, Stage } from "./plans";

export const totalWeeks = (def: QuestDef): number => sum(def.stages.map((s) => s.weeks));
export interface WeekInfo { stage: Stage; stageIndex: number; first: number; inStage: number; sessions: QuestSession[] }
/** Finds the stage and sessions for a week. Weeks count from 0. */
export function weekInfo(def: QuestDef, week: number): WeekInfo {
  let first = 0;
  const at = Math.min(Math.max(0, week), totalWeeks(def) - 1);
  for (const [stageIndex, stage] of def.stages.entries()) {
    if (at < first + stage.weeks) return { stage, stageIndex, first, inStage: at - first, sessions: stage.sessions(at - first) };
    first += stage.weeks;
  }
  throw new Error(`${def.id} has no weeks`);
}
export const stageStart = (def: QuestDef, stageIndex: number): number => sum(def.stages.slice(0, stageIndex).map((s) => s.weeks));

export interface Log { ref: QuestRef; date: string; at: number; name: string; link: string | null; enough: boolean; text: string }
/** Everything you did for one run, newest first. "enough" means at least half was done, so the session gets its tick. */
export function questLogs(runId: string, sessions: Session[], moves: MobilitySession[]): Log[] {
  const a = sessions.flatMap((s): Log[] => {
    if (s.quest?.run !== runId || s.status !== "done") return [];
    const done = sessionSets(s), planned = Math.max(s.plannedSets ?? done, 1);
    return done ? [{ ref: s.quest, date: s.date, at: s.startedAt, name: s.name, link: `/workouts/summary/${s.id}`, enough: done * 2 >= planned, text: `${Math.min(done, planned)} of ${planned} sets` }] : [];
  });
  const b = moves.flatMap((m): Log[] => (m.quest?.run === runId && m.done > 0 ? [{ ref: m.quest, date: m.date, at: m.startedAt, name: m.name, link: null, enough: m.done * 2 >= m.total, text: `${Math.max(1, Math.round(m.seconds / 60))} min, ${m.done} of ${m.total} steps` }] : []));
  return [...a, ...b].sort((x, y) => y.at - x.at);
}
export interface QuestStep { index: number; session: QuestSession; state: "done" | "part" | "open" }
export interface QuestNow { info: WeekInfo; steps: QuestStep[]; next: QuestStep | null; weekDone: boolean; last: boolean }
export function questNow(def: QuestDef, run: QuestRun, logs: Log[]): QuestNow {
  const info = weekInfo(def, run.week);
  const steps = info.sessions.map((session, index): QuestStep => {
    const mine = logs.filter((l) => l.ref.week === run.week && l.ref.rep === run.rep && l.ref.step === index);
    return { index, session, state: mine.some((l) => l.enough) ? "done" : mine.length ? "part" : "open" };
  });
  const need = steps.filter((s) => !s.session.optional);
  // A week of only optional sessions counts as done once you do any of them.
  const weekDone = need.length ? need.every((s) => s.state === "done") : steps.some((s) => s.state === "done");
  return { info, steps, next: steps.find((s) => s.state !== "done" && !s.session.optional) ?? null, weekDone, last: run.week >= totalWeeks(def) - 1 };
}
/** Is there a session to suggest today? Only on days you picked, and not when you already did one today. */
export const dueToday = (run: QuestRun, now: QuestNow, logs: Log[], today: string): boolean =>
  run.status === "active" && !!now.next && run.days.includes(weekday(today)) && !logs.some((l) => l.date === today && l.enough);
/** Going to a week you already did starts it fresh. The old sessions stay in your history. */
export function moveTo(run: QuestRun, week: number, logs: Log[]): QuestRun {
  const used = logs.filter((l) => l.ref.week === week).map((l) => l.ref.rep);
  return { ...run, week, rep: used.length ? Math.max(...used) + 1 : 0 };
}

/** Turns follow-along items into the list the timer plays. One-sided moves become two steps. */
export function flowSteps(items: FlowItem[], byId: Map<string, Exercise>, run = false): Step[] {
  return items.flatMap(([id, seconds, note], index): Step[] => {
    const exercise = byId.get(id);
    if (!exercise) return [];
    const base = { exercise, seconds, index, ...(note ? { note } : {}) };
    return exercise.perSide && !run ? [{ ...base, side: "Left side" }, { ...base, side: "Right side" }] : [base];
  });
}
/** A rough length, so you know what you are in for. Null for your own workouts, which can be anything. */
export function sessionMinutes(s: QuestSession, byId: Map<string, Exercise>): number | null {
  if (s.kind === "flow") return Math.round(routineSeconds(flowSteps(s.items, byId)) / 60);
  if (s.kind === "run") return Math.round(sum(s.items.map((i) => i[1])) / 60);
  if (s.kind === "sets") return Math.round(sum(s.items.map(([id, sets, , max, rest]) => sets * ((byId.get(id)?.tracking === "time" ? max : max * 4) + rest))) / 60);
  return null;
}

/** First, latest and best check-in. */
export function checkStory(checks: QuestCheck[], better: "up" | "down"): { first: QuestCheck; latest: QuestCheck; best: QuestCheck } | null {
  if (!checks.length) return null;
  const xs = [...checks].sort((a, b) => a.date.localeCompare(b.date) || a.createdAt - b.createdAt);
  return { first: xs[0], latest: xs[xs.length - 1], best: xs.reduce((m, x) => ((better === "up" ? x.value > m.value : x.value < m.value) ? x : m)) };
}
/** A quest you made yourself, in the same shape as the built-in ones, so every screen works for both. */
export const planToDef = (p: QuestPlan): QuestDef => ({
  id: p.id, name: p.name, icon: "quest", goal: p.goal, about: "Your own quest.", needs: "", perWeek: `${p.parts.length} a week`, days: [0, 2, 4, 5, 6, 1, 3].slice(0, p.parts.length).sort(), own: true,
  ...(p.checkLabel ? { check: { label: p.checkLabel, unit: "" as const, better: "up" as const, how: "Write down your number the same way each time." } } : {}),
  stages: [{ name: "Your plan", weeks: p.weeks, aim: p.goal, ready: [], sessions: () => p.parts.map((x) => ({ name: x.name, kind: x.type, refId: x.refId })) }],
});
/** Finished properly: you reached the last week and did a fair share of sessions. Used for the badge and bonus XP. */
export const trulyFinished = (r: QuestRun, logCount: number): boolean => r.status === "finished" && logCount >= Math.max(4, r.week + 1);
