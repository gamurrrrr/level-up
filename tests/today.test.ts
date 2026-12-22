import { describe, expect, it } from "vitest";
import { todayPlan, type PlanData } from "@/features/dashboard/plan";
import type { Habit, MobilitySession, Product, Program, Routine, Session, Template } from "@/types/schema";
import type { QuestState } from "@/features/quests/data";

const today = "2026-12-22"; // a Tuesday
const empty: PlanData = { today, program: null, templates: [], active: null, sessions: [], moves: [], quests: [], routines: [], products: [], uses: [], habits: [], habitLogs: [] };
const all = [0, 1, 2, 3, 4, 5, 6];
const program = (day: object) => ({ id: "p", status: "active", weeks: 8, startDate: "2026-12-21", pausedDays: 0, schedule: all.map(() => day) }) as unknown as Program;
const template = { id: "t", name: "Leg day", exercises: [] } as unknown as Template;
const session = (extra: object = {}) => ({ id: "s", status: "done", templateId: "t", name: "Leg day", date: today, startedAt: 1, exercises: [{ sets: [{ done: true, reps: 8, weight: 20 }] }], ...extra }) as unknown as Session;
const product = (id: string, am: boolean, pm: boolean) => ({ id, am, pm, days: all, order: 1 }) as unknown as Product;
const habit = (id: string, extra: object = {}) => ({ id, kind: "check", target: 1, days: all, ...extra }) as unknown as Habit;
const quest = (done: boolean) => ({ def: { id: "q" }, run: { id: "r", status: "active", days: all, week: 0 }, logs: done ? [{ date: today, enough: true }] : [], now: { next: { session: {} }, weekDone: false } }) as unknown as QuestState;

describe("Today plan", () => {
  it("puts the whole day in one list and counts what's done", () => {
    const p = todayPlan({ ...empty, program: program({ type: "workout", templateId: "t" }), templates: [template], quests: [quest(true)], products: [product("a", true, true), product("b", true, false)], uses: [{ id: "u", productId: "a", date: today, slot: "am", createdAt: 1 }], habits: [habit("h"), habit("w", { kind: "count", target: 8 }), habit("off", { days: [0] })], habitLogs: [{ id: "l", habitId: "w", date: today, value: 8, createdAt: 1 }] });
    expect(p.items.map((i) => [i.id, i.done])).toEqual([["skin-am", false], ["workout", false], ["r", true], ["h", false], ["w", true], ["skin-pm", false]]);
    expect([p.done, p.total, p.missing]).toEqual([2, 6, []]);
  });
  it("ticks the workout only for a real workout, not for a side quest", () => {
    const base = { ...empty, program: program({ type: "workout", templateId: "t" }), templates: [template] };
    expect(todayPlan({ ...base, sessions: [session()] }).done).toBe(1);
    expect(todayPlan({ ...base, sessions: [session({ quest: { run: "r" } })] }).done).toBe(0);
    expect(todayPlan({ ...base, active: session({ status: "active" }) }).items[0]).toMatchObject({ active: true, done: false });
  });
  it("never counts rest or a skipped optional workout against you", () => {
    expect(todayPlan({ ...empty, program: program({ type: "rest" }) })).toMatchObject({ rest: true, items: [], total: 0 });
    const optional = { ...empty, program: program({ type: "workout", templateId: "t", optional: true }), templates: [template] };
    expect(todayPlan(optional)).toMatchObject({ total: 0 }); expect(todayPlan({ ...optional, sessions: [session()] })).toMatchObject({ done: 1, total: 1 });
  });
  it("ticks a mobility routine only when that routine was done", () => {
    const routine = { id: "hips", name: "Hips", days: all, items: [] } as unknown as Routine, move = (routineId: string) => ({ id: "m", routineId, date: today, done: 3 }) as unknown as MobilitySession;
    expect(todayPlan({ ...empty, routines: [routine], moves: [move("neck")] }).done).toBe(0);
    expect(todayPlan({ ...empty, routines: [routine], moves: [move("hips")] }).done).toBe(1);
  });
});
