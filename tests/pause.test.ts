import { beforeEach, describe, expect, it, vi } from "vitest";
import { db } from "@/database/db";
import * as S from "@/types/schema";
import { addExample, finishSession, pauseSession, restartProgram, resumeSession, setProgramStatus, startSession } from "@/features/workouts/actions";
import { activeTime, bestSet, exerciseHistory, findRecords, liveRecords, programWeek, weekPlan } from "@/features/workouts/logic";
import { useRest } from "@/store/ui";
import { addDays, toDay } from "@/utils/dates";
import { ex, session } from "./helpers";
import { recordText } from "@/features/workouts/SummaryPage";
import { toKg } from "@/utils/misc";

beforeEach(async () => { vi.useRealTimers(); for (const t of db.tables) await t.clear(); });
const MIN = 60_000, one = async () => (await db.sessions.toArray())[0];

describe("pausing a workout", () => {
  it("stops the clock, adds up pauses, and finishing while paused doesn't count the pause", async () => {
    vi.useFakeTimers({ toFake: ["Date"], now: 1_800_000_000_000 });
    const s = await startSession({ name: "Legs" }), wait = (m: number) => vi.setSystemTime(Date.now() + m * MIN);
    wait(10); await pauseSession(s.id); wait(30); await pauseSession(s.id);
    expect(activeTime(await one())).toBe(10 * MIN);
    await resumeSession(s.id); await resumeSession(s.id); wait(5);
    expect(activeTime(await one())).toBe(15 * MIN);
    await pauseSession(s.id); wait(600); await finishSession(s.id);
    const done = await one(); expect(done.pausedAt).toBeUndefined(); expect(activeTime(done)).toBe(15 * MIN); expect(S.session.safeParse(done).success).toBe(true);
    await pauseSession(s.id); expect((await one()).pausedAt).toBeUndefined();
  });
  it("freezes the rest timer and carries on with the time that was left", () => {
    vi.useFakeTimers({ toFake: ["Date"], now: 1_800_000_000_000 });
    const r = useRest.getState(); r.start(90, "Squat");
    vi.setSystemTime(Date.now() + 30_000); r.hold(); vi.setSystemTime(Date.now() + 3_600_000); r.hold(); r.release();
    expect(useRest.getState().rest!.endsAt - Date.now()).toBe(60_000);
    vi.setSystemTime(Date.now() + 61_000); r.hold(); expect(useRest.getState().rest).toBeNull();
  });
});
describe("restarting a program", () => {
  const running = async () => {
    const p = await addExample(0), other = await addExample(1), start = addDays(toDay(), -21);
    await setProgramStatus(other, "active", start); await setProgramStatus(p, "active", start);
    const w = session(toDay(), [ex("a", [[1, 5]])], { programId: p.id, templateId: p.schedule[0].templateId!, startedAt: Date.now() - 1000 });
    await db.sessions.add(w);
    return { p: (await db.programs.get(p.id))!, other, get: async () => (await db.programs.get(p.id))! };
  };
  it("goes to week 1 with nothing ticked, keeps workouts, and can be undone", async () => {
    const { p, get } = await running(), all = await db.sessions.toArray();
    expect(programWeek(p, toDay())).toBe(4);
    const undo = await restartProgram(p, toDay()), now = await get();
    expect(programWeek(now, toDay())).toBe(1); expect(S.program.safeParse(now).success).toBe(true);
    expect(weekPlan(now, all, toDay()).some((d) => d.session)).toBe(false); expect(await db.sessions.count()).toBe(1);
    await db.programs.put({ ...now, name: "Renamed" });
    await undo(); expect(await get()).toMatchObject({ name: "Renamed", startDate: p.startDate, status: "active" }); expect(programWeek(await get(), toDay())).toBe(4);
  });
  it("really restarts a paused program, and undo brings the other one back", async () => {
    const { p, other, get } = await running();
    await setProgramStatus(p, "paused"); await setProgramStatus((await db.programs.get(other.id))!, "active");
    const undo = await restartProgram(await get(), toDay());
    expect(programWeek(await get(), toDay())).toBe(1); expect((await db.programs.get(other.id))!.status).toBe("paused");
    await undo(); expect((await get()).status).toBe("paused"); expect((await db.programs.get(other.id))!.status).toBe("active");
  });
  it("continuing a paused program still keeps its week", async () => {
    const { p, get } = await running(); await setProgramStatus(p, "paused"); await setProgramStatus(await get(), "active");
    expect(programWeek(await get(), toDay())).toBe(4); expect((await get()).restartedAt).toBeUndefined();
  });
});
describe("PRs during a workout", () => {
  const old = [session("2026-12-01", [ex("a", [[40, 8], [40, 6]])]), session("2026-12-03", [ex("a", [[35, 12]])])];
  const past = new Map([["a", exerciseHistory(old, "a")]]);
  const today = (sets: [number, number][]) => { const e = ex("a", sets); e.sets.forEach((s, i) => { s.doneAt = i + 1; }); return e; };
  it("marks each set that beats everything before it, also earlier today", () => {
    const e = today([[40, 8], [42.5, 5], [42.5, 5], [45, 3]]), r = liveRecords([e], past);
    expect(e.sets.map((s) => r.get(s.id)?.kind)).toEqual([undefined, "weight", undefined, "weight"]);
    expect(r.get(e.sets[3].id)).toMatchObject({ value: 45, previous: 42.5 });
  });
  it("stays quiet for a first time, warm-ups and unticked sets, and agrees with the summary", () => {
    expect(liveRecords([ex("new", [[50, 5]])], past).size).toBe(0);
    const e = today([[60, 5], [60, 5]]); e.sets[0].warmup = true; e.sets[1].done = false;
    expect(liveRecords([e], past).size).toBe(0);
    for (const sets of [[[40, 9]], [[35, 12]], [[20, 20]], [[41, 1], [40, 8]]] as [number, number][][]) {
      const x = today(sets), s = session("2026-12-10", [x]);
      expect(liveRecords([x], past).size > 0, JSON.stringify(sets)).toBe(findRecords(s, old).length > 0);
    }
  });
  it("finds your best set", () => { expect(bestSet(past.get("a")!)).toMatchObject({ date: "2026-12-01", set: { weight: 40, reps: 8 } }); expect(bestSet([])).toBeNull(); });
});
describe("record text", () => {
  it("shows the weight you typed, in pounds and kilograms", () => {
    const r = { exerciseId: "a", name: "A", kind: "weight" as const, value: toKg(45, "lb"), previous: toKg(40, "lb") };
    expect(recordText(r, "lb")).toBe("45 lb (was 40 lb)");
    expect(recordText({ ...r, value: 42.5, previous: 40 }, "kg")).toBe("42.5 kg (was 40 kg)");
    expect(recordText({ ...r, kind: "strength", value: 53.3333, previous: 50 }, "kg")).toMatch(/^53\.3\d? kg estimated max/);
  });
});
