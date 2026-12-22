import { beforeEach, describe, expect, it } from "vitest";
import { db, getSettings, saveSettings } from "@/database/db";
import { checkBackup, eraseEverything, exportBackup, restoreBackup, TABLES } from "@/database/backup";
import { addExample, editSessionExercise, finishSession, setProgramStatus, startSession } from "@/features/workouts/actions";
import { BADGES, dailyStreak, levelFor, totalXp, weeklyStreak, type GameData } from "@/features/gamification/logic";
import { ex, session } from "./helpers";

beforeEach(async () => { await db.open(); await eraseEverything(); });

describe("live workout", () => {
  it("keeps every quick tap, survives reopening, and never runs two workouts", async () => {
    await addExample(0);
    const t = (await db.templates.toArray()).find((x) => x.name === "Upper Body")!;
    const s = await startSession({ template: t });
    expect((await startSession({ template: t })).id).toBe(s.id);
    const [e] = s.exercises;
    await Promise.all(e.sets.map((x, i) => editSessionExercise(s.id, e.id, (y) => { const z = y.sets.find((q) => q.id === x.id)!; Object.assign(z, { weight: 20 + i, reps: 10, done: true }); })));
    db.close(); await db.open(); // like closing the app
    const again = (await db.sessions.get(s.id))!;
    expect(again.status).toBe("active");
    expect(again.exercises[0].sets.map((x) => x.weight)).toEqual([20, 21, 22]);
    await finishSession(s.id);
    const done = (await db.sessions.get(s.id))!;
    expect(done).toMatchObject({ status: "done", endedEarly: true, plannedSets: 19 });
    expect(done.exercises).toHaveLength(1);
  });
  it("runs one program at a time and pauses the other", async () => {
    const a = await addExample(0), b = await addExample(1);
    await setProgramStatus(a, "active"); await setProgramStatus(b, "active");
    expect((await db.programs.get(a.id))!.status).toBe("paused");
    expect((await db.programs.get(b.id))!.status).toBe("active");
  });
});

describe("backup", () => {
  it("brings back exactly what was saved, photos included, and leaves secrets out", async () => {
    await addExample(0);
    await db.sessions.add(session("2026-12-01", [ex("a", [[20, 10]])]));
    await db.photos.add({ id: "p", date: "2026-12-01", kind: "skin", blob: new Blob([new Uint8Array([1, 2, 3])], { type: "image/jpeg" }), createdAt: 1 });
    await saveSettings({ unit: "kg", ai: { enabled: true, url: "https://x.example", passcode: "secret-word" }, usdaKey: "my-key" });
    const file = await exportBackup();
    expect(file).not.toContain("secret-word"); expect(file).not.toContain("my-key");
    const before = { sessions: await db.sessions.toArray(), templates: await db.templates.toArray(), programs: await db.programs.toArray() };
    await db.sessions.clear(); await db.templates.clear(); await db.photos.clear();
    const checked = checkBackup(file);
    expect(checked.bad).toBe(0);
    await restoreBackup(checked, "replace");
    expect(await db.sessions.toArray()).toEqual(before.sessions);
    expect(await db.templates.toArray()).toEqual(before.templates);
    expect([...new Uint8Array(await (await db.photos.get("p"))!.blob.arrayBuffer())]).toEqual([1, 2, 3]);
    expect((await getSettings()).ai.passcode).toBe("secret-word"); // this phone keeps its own
  });
  it("refuses other files and skips broken records without touching your data", async () => {
    await db.water.add({ id: "w", date: "2026-12-01", ml: 250, createdAt: 1 });
    expect(() => checkBackup("hello")).toThrow(/not a Level Up backup/);
    expect(() => checkBackup('{"app":"other"}')).toThrow();
    const r = checkBackup(JSON.stringify({ app: "level-up", format: 1, exportedAt: "x", tables: { water: [{ id: "a", date: "2026-12-02", ml: 500, createdAt: 1 }, { id: "b", date: "soon", ml: -1 }] } }));
    expect(r.bad).toBe(1);
    expect(await db.water.count()).toBe(1);
    await restoreBackup(r, "merge");
    expect(await db.water.count()).toBe(2);
  });
  it("covers every table in the database", () => {
    expect(Object.keys(TABLES).sort()).toEqual(db.tables.map((t) => t.name).sort());
  });
});

const empty: GameData = { sessions: [], mobility: [], products: [], uses: [], habits: [], habitLogs: [], diary: [], metrics: [], water: [], programs: [], quests: [], today: "2026-12-20" };
describe("xp and streaks", () => {
  it("starts at nothing and gives nothing for eating less", () => {
    expect(totalXp(empty)).toBe(0);
    expect(totalXp({ ...empty, diary: [{ date: "2026-12-20" }] })).toBe(0);
    expect(BADGES.every((b) => b.progress(empty)[0] === 0)).toBe(true);
    expect(levelFor(0)).toEqual({ level: 1, into: 0, need: 100 });
    expect(levelFor(260)).toEqual({ level: 3, into: 10, need: 200 });
  });
  it("an empty workout earns nothing", () => {
    expect(totalXp({ ...empty, sessions: [session("2026-12-20", [])] })).toBe(0);
    expect(totalXp({ ...empty, sessions: [session("2026-12-20", [ex("a", [[1, 1]])])] })).toBe(50);
  });
  it("rest days pause a streak instead of ending it", () => {
    const water = (days: string[]) => days.map((date) => ({ date }));
    expect(dailyStreak({ ...empty, water: water(["2026-12-20", "2026-12-17", "2026-12-16"]) })).toBe(3);
    expect(dailyStreak({ ...empty, water: water(["2026-12-20", "2026-12-16"]) })).toBe(1);
    expect(dailyStreak({ ...empty, water: water(["2026-12-10"]) })).toBe(0);
  });
  it("this week never breaks the weekly streak", () => {
    const s = ["2026-12-09", "2026-12-02"].map((d) => session(d, [ex("a", [[1, 1]])]));
    expect(weeklyStreak({ ...empty, sessions: s, today: "2026-12-14" })).toBe(2);
  });
});
