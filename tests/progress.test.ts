import { describe, expect, it } from "vitest";
import type { DiaryEntry, Habit } from "@/types/schema";
import { foodDays, habitRate, workoutsPerWeek } from "@/features/progress/stats";
import { getRoutine, routineSeconds, stepsFor, SUGGESTED } from "@/features/mobility/routines";
import { LIBRARY_BY_ID } from "@/features/workouts/library";

const food = (date: string, protein: number | null): DiaryEntry => ({ id: date + protein, date, meal: "lunch", name: "x", qty: 1, servingLabel: "1", kcal: 100, protein, carbs: null, fat: null, fibre: null, createdAt: 0 });
describe("progress numbers", () => {
  it("leaves out days without food instead of counting them as zero", () => {
    expect(foodDays([food("2026-01-01", 20), food("2026-01-05", 30)], "2026-01-01", "2026-01-07", "protein")).toEqual([{ date: "2026-01-01", value: 20 }, { date: "2026-01-05", value: 30 }]);
  });
  it("leaves out a day when the value is unknown for every food", () => {
    expect(foodDays([food("2026-01-01", null)], "2026-01-01", "2026-01-07", "protein")).toEqual([]);
  });
  it("shows nothing before the first workout", () => expect(workoutsPerWeek([], "2026-01-01", "2026-02-01")).toEqual([]));
  it("does not count habit days from before the habit existed", () => {
    const h: Habit = { id: "h", name: "Read", icon: "book", kind: "check", target: 1, days: [0, 1, 2, 3, 4, 5, 6], createdAt: new Date(2026, 0, 10, 12).getTime() };
    expect(habitRate(h, [{ id: "1", habitId: "h", date: "2026-01-11", value: 1, createdAt: 0 }], "2026-01-01", "2026-01-12")).toEqual({ done: 1, planned: 3 });
  });
});
describe("mobility routines", () => {
  it("only uses stretches that exist in the library", () => { for (const r of SUGGESTED) for (const i of r.items) expect(LIBRARY_BY_ID.has(i.exerciseId), i.exerciseId).toBe(true); });
  it("plays one-sided stretches on both sides", async () => {
    const steps = stepsFor((await getRoutine("s-hips"))!, LIBRARY_BY_ID);
    expect(steps.filter((s) => s.exercise.id === "m-hip-flexor").map((s) => s.side)).toEqual(["Left side", "Right side"]);
    expect(routineSeconds(steps)).toBeGreaterThan(300);
  });
});
