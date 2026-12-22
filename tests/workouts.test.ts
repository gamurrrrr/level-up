import { describe, expect, it } from "vitest";
import { estimate1RM, findRecords, allRecords, programWeek, sessionVolume, weekPlan, exerciseHistory } from "@/features/workouts/logic";
import { LIBRARY } from "@/features/workouts/library";
import { DEMOS } from "@/pixel/demos";
import { EXAMPLES } from "@/features/workouts/actions";
import { exercise, type Program } from "@/types/schema";
import { fromKg, toKg } from "@/utils/misc";
import { ex, session } from "./helpers";

describe("workout maths", () => {
  it("adds up volume from completed working sets only", () => {
    const s = session("2026-12-01", [ex("a", [[35, 12], [35, 11], [35, 10]])]);
    s.exercises[0].sets.push({ id: "x", weight: 100, reps: 5, done: false }, { id: "y", weight: 10, reps: 10, done: true, warmup: true });
    expect(sessionVolume(s)).toBe(35 * 33);
  });
  it("estimates a max, and refuses to guess above 12 reps", () => {
    expect(estimate1RM(100, 1)).toBe(100);
    expect(estimate1RM(90, 10)).toBeCloseTo(120);
    expect(estimate1RM(50, 15)).toBeNull();
    expect(estimate1RM(null, 5)).toBeNull();
  });
  it("does not call a first attempt a record, then finds weight, strength and rep records", () => {
    const a = session("2026-12-01", [ex("a", [[35, 10]])]);
    const b = session("2026-12-03", [ex("a", [[35, 11]])]);
    const c = session("2026-12-05", [ex("a", [[40, 5]])]);
    const d = session("2026-12-07", [ex("a", [[35, 11]])]);
    const e = session("2026-12-09", [ex("a", [[20, 20]])]);
    const f = session("2026-12-11", [ex("a", [[35, 15]])]);
    const all = [a, b, c, d, e, f];
    expect(findRecords(a, all)).toEqual([]);
    expect(findRecords(b, all)[0].kind).toBe("strength");
    expect(findRecords(c, all)[0]).toMatchObject({ kind: "weight", value: 40, previous: 35 });
    expect(findRecords(d, all)).toEqual([]);
    expect(findRecords(e, all)[0]).toMatchObject({ kind: "reps", value: 20, previous: 11 });
    expect(findRecords(f, all)[0]).toMatchObject({ kind: "reps", value: 15, weight: 35 });
    const grouped = allRecords(all);
    for (const s of all) expect(grouped.get(s.id) ?? []).toEqual(findRecords(s, all));
  });
  it("keeps history in date order whatever order it is stored in", () => {
    const h = exerciseHistory([session("2026-12-05", [ex("a", [[2, 5]])]), session("2026-12-01", [ex("a", [[1, 5]])])], "a");
    expect(h.map((x) => x.topWeight)).toEqual([1, 2]);
  });
  it("changes pounds to kilograms and back without drifting", () => {
    for (const lb of [2.5, 45, 77.5, 135, 222.5]) expect(fromKg(toKg(lb, "lb"), "lb")).toBe(lb);
  });
});

const program = (extra: Partial<Program> = {}): Program => ({
  id: "p", name: "P", weeks: 8, status: "active", startDate: "2026-12-02", pausedDays: 0, createdAt: 0,
  schedule: ["u", "l", null, "u", "l", null, null].map((t) => (t ? { type: "workout", templateId: t } : { type: "rest" })), ...extra,
});
describe("program weeks", () => {
  it("counts weeks from Monday", () => {
    expect(programWeek(program(), "2026-12-01")).toBe(0);
    expect(programWeek(program(), "2026-12-06")).toBe(1); // Sunday
    expect(programWeek(program(), "2026-12-07")).toBe(2); // Monday
  });
  it("does not count paused weeks", () => {
    expect(programWeek(program({ status: "paused", pausedOn: "2026-12-08" }), "2027-01-20")).toBe(2);
    expect(programWeek(program({ pausedDays: 14 }), "2026-12-21")).toBe(2);
  });
  it("counts a workout done a day late for the right day", () => {
    const sessions = [session("2026-12-15", [ex("a", [[1, 1]])], { programId: "p", templateId: "u" }), session("2026-12-17", [ex("a", [[1, 1]])], { programId: "p", templateId: "u" })];
    const plan = weekPlan(program(), sessions, "2026-12-18");
    expect(plan.map((d) => d.state)).toEqual(["done", "open", "open", "done", "today", "ahead", "ahead"]);
    expect(plan[0].session?.date).toBe("2026-12-15");
  });
});
describe("library", () => {
  it("has valid, unique exercises with a real animation each", () => {
    expect(new Set(LIBRARY.map((e) => e.id)).size).toBe(LIBRARY.length);
    for (const e of LIBRARY) {
      expect(exercise.safeParse(e).success, e.id).toBe(true);
      expect(DEMOS[e.demo!], e.id).toBeTruthy();
      expect(e.instructions.length, e.id).toBeGreaterThan(1);
      if (e.category === "mobility") expect(e.area && e.seconds, e.id).toBeTruthy();
    }
  });
  it("example plans only use exercises that exist", () => {
    const ids = new Set(LIBRARY.map((e) => e.id));
    for (const p of EXAMPLES) { expect(p.week).toHaveLength(7); for (const w of p.workouts) for (const x of w.exercises) expect(ids.has(x[0]), x[0]).toBe(true); }
  });
});
