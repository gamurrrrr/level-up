/** Works out what belongs on today's checklist. It only reads what you planned yourself. It never adds or logs anything. */
import type { Habit, HabitLog, MobilitySession, Product, ProductUse, Program, ProgramDay, Routine, Session, Slot, Template } from "@/types/schema";
import { habitDone, productsFor, realWorkouts } from "../gamification/logic";
import type { QuestState } from "../quests/data";
import { dueToday } from "../quests/logic";
import { isRunning, planFor } from "../workouts/logic";
import { weekday } from "@/utils/dates";

export interface PlanData {
  today: string; program: Program | null; templates: Template[]; active: Session | null;
  /** Everything finished today. */
  sessions: Session[]; moves: MobilitySession[];
  quests: QuestState[]; routines: Routine[]; products: Product[]; uses: ProductUse[]; habits: Habit[]; habitLogs: HabitLog[];
}
export type PlanItem = { id: string; done: boolean; optional?: boolean } & (
  | { type: "workout"; template?: Template; session?: Session; active?: boolean }
  | { type: "stretch" }
  | { type: "quest"; quest: QuestState }
  | { type: "routine"; routine: Routine }
  | { type: "skin"; slot: Slot; due: Product[]; used: number }
  | { type: "habit"; habit: Habit; value: number }
);
export interface TodayPlan { items: PlanItem[]; rest: boolean; weekDone: QuestState[]; done: number; total: number; missing: ("program" | "quest" | "skin" | "habit")[] }

export function todayPlan(d: PlanData): TodayPlan {
  const { today } = d;
  const day: ProgramDay | null = d.program && isRunning(d.program, today) ? planFor(d.program, today) : null;
  const template = day?.type === "workout" ? d.templates.find((t) => t.id === day.templateId) : undefined;
  // Quest sessions tick the quest, not the workout or the stretch.
  const lifted = realWorkouts(d.sessions).filter((s) => !s.quest), moved = d.moves.filter((m) => m.done > 0 && !m.quest);
  const session = lifted.find((s) => s.templateId === template?.id) ?? lifted[0];
  const items: PlanItem[] = [];
  const skin = (slot: Slot) => {
    const due = productsFor(d.products, today, slot), used = due.filter((p) => d.uses.some((u) => u.slot === slot && u.productId === p.id)).length;
    if (due.length) items.push({ id: `skin-${slot}`, type: "skin", slot, due, used, done: used === due.length });
  };
  skin("am");
  if (d.active) items.push({ id: "workout", type: "workout", session: d.active, active: true, done: false });
  else if (session) items.push({ id: "workout", type: "workout", session, done: true });
  else if (template) items.push({ id: "workout", type: "workout", template, done: false, optional: day?.optional });
  if (day?.type === "mobility") items.push({ id: "stretch", type: "stretch", done: moved.some((m) => m.kind !== "run") });
  const quests = d.quests.filter((q) => q.run.status === "active"), weekDone: QuestState[] = [];
  for (const quest of quests) {
    const done = quest.logs.some((l) => l.date === today && l.enough);
    if (done || dueToday(quest.run, quest.now, quest.logs, today)) items.push({ id: quest.run.id, type: "quest", quest, done });
    if (quest.now.weekDone) weekDone.push(quest);
  }
  for (const routine of d.routines) if (routine.days.includes(weekday(today))) items.push({ id: routine.id, type: "routine", routine, done: moved.some((m) => m.routineId === routine.id) });
  const habits = d.habits.filter((h) => !h.archived);
  for (const habit of habits) if (habit.days.includes(weekday(today))) { const value = d.habitLogs.find((l) => l.habitId === habit.id)?.value ?? 0; items.push({ id: habit.id, type: "habit", habit, value, done: habitDone(habit, value) }); }
  skin("pm");
  // An optional workout only counts once you did it, so skipping it never leaves the day looking unfinished.
  const count = items.filter((i) => !i.optional || i.done);
  return {
    items, weekDone, rest: day?.type === "rest" && !d.active && !session, done: count.filter((i) => i.done).length, total: count.length,
    missing: [!d.program && "program", !quests.length && "quest", !d.products.some((p) => !p.archived) && "skin", !habits.length && "habit"].filter((x) => x !== false) as TodayPlan["missing"],
  };
}
