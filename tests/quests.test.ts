import { beforeEach, describe, expect, it } from "vitest";
import type { MobilitySession, QuestRun, Session } from "@/types/schema";
import * as S from "@/types/schema";
import { LIBRARY_BY_ID } from "@/features/workouts/library";
import { DEMOS } from "@/pixel/demos";
import { ICONS } from "@/pixel/sprites";
import { QUESTS } from "@/features/quests/plans";
import { checkStory, dueToday, flowSteps, moveTo, planToDef, questLogs, questNow, sessionMinutes, stageStart, totalWeeks, weekInfo } from "@/features/quests/logic";
import { db, getSettings, LevelUpDB, saveSettings } from "@/database/db";
import { checkBackup, exportBackup, restoreBackup } from "@/database/backup";
import { startQuestWorkout, startRun } from "@/features/quests/actions";
import { finishSession } from "@/features/workouts/actions";

const quest = (id: string) => QUESTS.find((q) => q.id === id)!;
const run: QuestRun = { id: "r", questId: "pilates", status: "active", days: [0, 2, 4], startedOn: "2026-12-21", week: 0, rep: 0, createdAt: 0 };
const move = (step: number, extra: Partial<MobilitySession> = {}, week = 0, rep = 0): MobilitySession => ({ id: `${week}${rep}${step}`, name: "x", date: "2026-12-21", startedAt: 1, seconds: 600, done: 10, total: 10, quest: { run: "r", week, rep, step }, ...extra });

describe("the built-in quests", () => {
  for (const q of QUESTS) it(`${q.name}: every week has real exercises, sane numbers and enough sessions`, () => {
    expect(ICONS[q.icon]).toBeDefined();
    for (let w = 0; w < totalWeeks(q); w++) {
      const { sessions } = weekInfo(q, w);
      expect(sessions.some((s) => !s.optional)).toBe(true);
      for (const s of sessions) {
        if (s.kind === "workout" || s.kind === "routine") throw new Error("built-in quests cannot point at your own workouts");
        for (const i of s.items) { const ex = LIBRARY_BY_ID.get(i[0]); expect(ex, i[0]).toBeDefined(); expect(DEMOS[ex!.demo!], ex!.demo).toBeDefined(); }
        if (s.kind === "sets") for (const [id, sets, lo, hi] of s.items) { expect(lo, `${q.id} ${w} ${id}`).toBeLessThanOrEqual(hi); expect(S.plannedExercise.shape.sets.safeParse(sets).success).toBe(true); }
        const min = sessionMinutes(s, LIBRARY_BY_ID)!;
        expect(min, `${q.id} week ${w + 1} ${s.name}`).toBeGreaterThanOrEqual(4); expect(min, `${q.id} week ${w + 1} ${s.name}`).toBeLessThanOrEqual(65);
      }
    }
  });
  it("follows the run and walk times of the 9 week plan", () => {
    const total = (w: number, i: number, id: string) => { const s = weekInfo(quest("first-5k"), w).sessions[i]; return s.kind === "run" ? s.items.filter((x) => x[0] === id).reduce((n, x) => n + x[1], 0) / 60 : 0; };
    expect([0, 1, 2, 3].map((w) => total(w, 0, "easy-run"))).toEqual([8, 9, 9, 16]);
    expect([0, 1, 2].map((i) => total(4, i, "easy-run"))).toEqual([15, 16, 20]);
    expect([0, 1, 2].map((i) => total(5, i, "easy-run"))).toEqual([18, 20, 25]);
    expect([6, 7, 8].map((w) => total(w, 0, "easy-run"))).toEqual([25, 28, 30]);
  });
});
describe("where you are in a quest", () => {
  const def = quest("pilates");
  it("finds the stage for a week", () => { expect(weekInfo(def, 2)).toMatchObject({ stageIndex: 1, inStage: 0, first: 2 }); expect(stageStart(def, 2)).toBe(5); expect(weekInfo(def, 99).stageIndex).toBe(3); });
  it("only ticks a session when at least half was done", () => {
    const now = questNow(def, run, questLogs("r", [], [move(0), move(1, { done: 4 })]));
    expect(now.steps.map((s) => s.state)).toEqual(["done", "part", "open"]); expect(now.next?.index).toBe(1); expect(now.weekDone).toBe(false);
  });
  it("finishes a week without the optional session", () => {
    const pull = quest("pullup"), r = { ...run, questId: "pullup" };
    expect(questNow(pull, r, questLogs("r", [], [move(0), move(1)])).weekDone).toBe(true);
  });
  it("starts fresh when a week is repeated, and keeps the old sessions", () => {
    const logs = questLogs("r", [], [move(0), move(1), move(2)]);
    const again = moveTo(run, 0, logs);
    expect(again.rep).toBe(1); expect(questNow(def, again, logs).weekDone).toBe(false); expect(logs).toHaveLength(3); expect(moveTo(run, 1, logs)).toMatchObject({ week: 1, rep: 0 });
  });
  it("reminds only on chosen days, and not twice in one day", () => {
    const at = (day: string, logs = questLogs("r", [], [])) => dueToday(run, questNow(def, run, logs), logs, day);
    expect(at("2026-12-21")).toBe(true); expect(at("2026-12-22")).toBe(false); expect(at("2026-12-21", questLogs("r", [], [move(0)]))).toBe(false);
  });
  it("plays both sides of one-sided moves", () => expect(flowSteps([["m-clam", 40], ["m-breath", 60]], LIBRARY_BY_ID).map((s) => s.side)).toEqual(["Left side", "Right side", undefined]));
  it("knows that a smaller gap is better for the splits", () => {
    const c = (value: number, date: string) => ({ id: date, runId: "r", date, value, createdAt: 0 });
    expect(checkStory([c(30, "2026-01-01"), c(20, "2026-02-01"), c(24, "2026-03-01")], "down")).toMatchObject({ first: { value: 30 }, best: { value: 20 }, latest: { value: 24 } });
  });
  it("gives your own quest the same shape", () => { const d = planToDef({ id: "own", name: "A", goal: "B", weeks: 4, parts: [{ id: "1", type: "routine", refId: "s-hips", name: "Hips" }], createdAt: 0 }); expect(totalWeeks(d)).toBe(4); expect(weekInfo(d, 3).sessions).toHaveLength(1); });
});
describe("quests in the database", () => {
  beforeEach(async () => { await db.delete(); await db.open(); });
  it("logs a quest workout and ticks it off", async () => {
    const def = quest("pushup");
    await startRun(def, [0], 0); await startRun(def, [0], 0);
    expect(await db.questRuns.count()).toBe(1);
    const r = (await db.questRuns.toArray())[0];
    const s = (await startQuestWorkout(def, r, 0, weekInfo(def, 0).sessions[0]))!;
    expect(s.exercises).toHaveLength(3);
    await db.sessions.put({ ...s, exercises: s.exercises.map((e) => ({ ...e, sets: e.sets.map((x) => ({ ...x, reps: 8, done: true })) })) });
    await finishSession(s.id);
    expect(questNow(def, r, questLogs(r.id, await db.sessions.toArray() as Session[], [])).steps[0].state).toBe("done");
  });
  it("puts quests in the backup and brings them back", async () => {
    await startRun(quest("splits"), [1], 3);
    await db.questChecks.add({ id: "c", runId: "x", date: "2026-12-21", value: 20, createdAt: 1 });
    const text = await exportBackup();
    await db.questRuns.clear(); await db.questChecks.clear();
    const b = checkBackup(text); expect(b.bad).toBe(0);
    await restoreBackup(b, "replace");
    expect((await db.questRuns.toArray())[0]).toMatchObject({ questId: "splits", week: 3 }); expect(await db.questChecks.count()).toBe(1);
  });
  it("keeps everything from version 1 of the app when it updates", async () => {
    const { default: Dexie } = await import("dexie");
    const old = new Dexie("upgrade-test");
    old.version(1).stores({ sessions: "id, status, date, startedAt", settings: "id" });
    await old.table("sessions").add({ id: "s1", status: "done", date: "2026-12-01", startedAt: 1 });
    old.close();
    const now = new LevelUpDB("upgrade-test");
    expect(await now.sessions.count()).toBe(1); expect(await now.questRuns.count()).toBe(0);
    now.close();
  });
  it("adds the Today plan first for people with older settings, and folds the cards it replaces into it once", async () => {
    const s = await getSettings();
    await db.settings.put({ ...s, cards: [{ id: "workout", on: true }, { id: "water", on: false }] });
    const cards = (await getSettings()).cards;
    expect(cards.slice(0, 3)).toEqual([{ id: "today", on: true }, { id: "workout", on: false }, { id: "quests", on: false }]); expect(cards.at(-1)).toEqual({ id: "water", on: false });
    await saveSettings({ cards: cards.map((c) => (c.id === "workout" ? { ...c, on: true } : c)) });
    expect((await getSettings()).cards.find((c) => c.id === "workout")!.on).toBe(true);
  });
});
