import { describe, expect, it } from "vitest";
import { analyse, type CoachData } from "@/features/coach/rules";
import { mergeInsights } from "@/features/coach/store";
import type { Session } from "@/types/schema";
import { addDays, fromDay } from "@/utils/dates";
import { ex, session } from "./helpers";

const today = "2026-12-20"; // a Sunday
const run = (sessions: Session[], extra: Partial<CoachData> = {}) => analyse({ sessions, programs: [], mobility: [], today, now: fromDay(today).getTime(), unit: "kg", stallWeeks: 4, ...extra });
const rules = (s: Session[], extra = {}) => run(s, extra).map((f) => f.rule);

describe("coach rules", () => {
  it("says nothing without data", () => {
    expect(run([])).toEqual([]);
    expect(run([session("2026-12-18", [ex("lat", [[35, 12], [35, 12], [35, 12]])])])).toEqual([]);
  });
  it("suggests more weight only after two full sessions at the top of the range", () => {
    const full = (d: string, w = 35) => session(d, [ex("lat", [[w, 12], [w, 12], [w, 12]])]);
    const tip = run([full("2026-12-14"), full("2026-12-18")]).find((f) => f.rule === "top");
    expect(tip?.kind).toBe("recommendation");
    expect(tip?.evidence).toHaveLength(2);
    expect(tip?.evidence[0].value).toContain("35 kg × 12");
    expect(rules([full("2026-12-14", 30), full("2026-12-18")])).not.toContain("top"); // weight just changed
    expect(rules([full("2026-12-14"), session("2026-12-18", [ex("lat", [[35, 12], [35, 12], [35, 11]])])])).not.toContain("top");
    expect(rules([full("2026-12-14"), session("2026-12-18", [ex("lat", [[35, 12], [35, 12]], { sets: 3 })])])).not.toContain("top"); // skipped a set
    expect(rules([full("2026-10-01"), full("2026-10-05")])).not.toContain("top"); // too long ago
  });
  it("notices a plateau, and not steady progress", () => {
    const days = [-27, -20, -13, -6, -1];
    expect(rules(days.map((d) => session(addDays(today, d), [ex("squat", [[60, 8], [60, 8], [60, 8]])])))).toContain("plateau");
    expect(rules(days.map((d, i) => session(addDays(today, d), [ex("squat", [[60 + i * 2.5, 8]])])))).not.toContain("plateau");
    expect(rules(days.slice(2).map((d) => session(addDays(today, d), [ex("squat", [[60, 8]])])))).not.toContain("plateau");
  });
  it("suggests a lighter week only when work is up and lifts are down", () => {
    const base = [-34, -31, -27, -24, -20, -17, -13, -10].map((d) => session(addDays(today, d), [ex("squat", [[100, 8], [100, 8], [100, 8]]), ex("bench", [[60, 8], [60, 8], [60, 8]])]));
    const many = (w: number, b: number) => [-5, -3, -1].map((d) => session(addDays(today, d), [ex("squat", Array(5).fill([w, 8])), ex("bench", Array(5).fill([b, 8]))]));
    const f = run([...base, ...many(92, 54)]).find((x) => x.rule === "deload");
    expect(f?.why).toContain("not medical advice");
    expect(rules([...base, ...many(100, 60)])).not.toContain("deload");
  });
  it("compares months only when both are covered", () => {
    const at = (from: number, w: number) => [0, 5, 10, 15].map((i) => session(addDays(today, from + i), [ex("a", [[w, 10]])]));
    expect(run([...at(-55, 50), ...at(-20, 60)]).find((f) => f.rule === "volume")?.message).toContain("20% more");
    expect(rules([...at(-40, 50), ...at(-20, 60)])).not.toContain("volume");
  });
  it("cheers the best week, but not a first ever week", () => {
    const week = [-6, -4, -2].map((d) => session(addDays(today, d), [ex("a", [[1, 5]])]));
    expect(rules(week)).not.toContain("week");
    expect(rules([session(addDays(today, -12), [ex("a", [[1, 5]])]), ...week])).toContain("week");
  });
  it("speaks up for rest after six days in a row", () => {
    const s = (n: number) => Array.from({ length: n }, (_, i) => session(addDays(today, -i), [ex(`e${i}`, [[1, 5]])]));
    expect(rules(s(6))).toContain("row");
    expect(rules(s(5))).not.toContain("row");
  });
  it("never repeats a tip soon after you dismissed it, and brings back 'later' tips", () => {
    const now = fromDay(today).getTime();
    const full = (d: string) => session(d, [ex("lat", [[35, 12], [35, 12], [35, 12]])]);
    const first = run([full("2026-12-14"), full("2026-12-16")]).filter((f) => f.rule === "top");
    const saved = mergeInsights(first, [], now).put.map((i) => ({ ...i, status: "dismissed" as const }));
    const next = run([full("2026-12-14"), full("2026-12-16"), full("2026-12-18")]).filter((f) => f.rule === "top");
    expect(mergeInsights(next, saved, now + 86_400_000).put).toEqual([]);
    expect(mergeInsights(next, saved, now + 30 * 86_400_000).put).toHaveLength(1);
    const later = saved.map((i) => ({ ...i, status: "later" as const, laterUntil: today }));
    expect(mergeInsights(first, later, now).put[0].status).toBe("new");
    expect(mergeInsights([], saved.map((i) => ({ ...i, status: "new" as const })), now).remove).toHaveLength(1);
  });
});
