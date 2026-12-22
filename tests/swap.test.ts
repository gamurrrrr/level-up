import { beforeEach, describe, expect, it } from "vitest";
import { db } from "@/database/db";
import * as S from "@/types/schema";
import { addExample, editSession, EXAMPLES, finishSession, startSession, swapExercise } from "@/features/workouts/actions";
import { LIBRARY, LIBRARY_BY_ID } from "@/features/workouts/library";
import { phaseFor } from "@/features/workouts/logic";
import { swapIdeas } from "@/features/workouts/swaps";

const MINE = EXAMPLES.findIndex((x) => x.custom), lib = (id: string) => LIBRARY_BY_ID.get(id)!;
beforeEach(async () => { for (const t of db.tables) await t.clear(); });
const begin = async () => {
  const program = await addExample(MINE), template = (await db.templates.get(program.schedule[0].templateId!))!;
  return { program, template, s: await startSession({ template, program }) };
};
const live = async (id: string) => (await db.sessions.get(id))!;

describe("the 12-week split", () => {
  it("has two lower days, one upper day, and the focus that was asked for", async () => {
    const x = EXAMPLES[MINE], sets: Record<string, number> = {};
    expect(x.week.filter((d) => typeof d === "number")).toEqual([0, 1, 2]); expect(x.weeks).toBe(12);
    expect(x.workouts.map((w) => w.name.split(" ")[0].replace(":", ""))).toEqual(["Lower", "Upper", "Lower"]);
    for (const w of x.workouts) for (const [id, n] of w.exercises) sets[lib(id).primary] = (sets[lib(id).primary] ?? 0) + n;
    expect(sets).toMatchObject({ quads: 15, back: 9, shoulders: 9, glutes: 3 });
    expect(x.workouts.flatMap((w) => w.exercises).some(([id]) => /pull(down|-up)/.test(id))).toBe(false);
    const p = await addExample(MINE); expect(S.program.safeParse(p).success).toBe(true);
    for (const t of await db.templates.toArray()) expect(S.template.safeParse(t).success).toBe(true);
    expect([1, 2, 3, 7, 8, 11, 12, 13].map((w) => phaseFor(p, w)?.title)).toEqual(["Find your weights", "Find your weights", "Build up", "Easier week", "Push", "Push", "See how far you've come", undefined]);
  });
});
describe("swapping during a workout", () => {
  it("suggests the closest movements first and skips what's already in the workout", () => {
    const ids = swapIdeas(lib("hack-squat"), LIBRARY, new Set(["hack-squat", "leg-press"])).map((e) => e.id);
    expect(ids).toHaveLength(5); expect(ids).not.toContain("leg-press"); expect(ids.slice(0, 3).every((id) => /squat/.test(id))).toBe(true);
    expect(swapIdeas(lib("chest-supported-row"), LIBRARY, new Set()).slice(0, 3).every((e) => /row/i.test(e.name))).toBe(true);
    for (const e of LIBRARY.filter((x) => x.category === "strength")) expect(swapIdeas(e, LIBRARY, new Set([e.id])).some((o) => o.id === e.id)).toBe(false);
  });
  it("keeps finished sets, moves the rest over, and leaves the saved workout alone", async () => {
    const { s, template } = await begin(), e = s.exercises[0];
    await editSession(s.id, (x) => { Object.assign(x.exercises[0].sets[0], { done: true, weight: 40, reps: 10 }); });
    await swapExercise(s.id, e.id, lib("smith-squat"), false);
    const now = await live(s.id);
    expect(now.exercises.slice(0, 2).map((x) => [x.exerciseId, x.sets.length, x.target.sets])).toEqual([["hack-squat", 1, 1], ["smith-squat", 2, 2]]);
    expect(now.exercises).toHaveLength(7); expect(await db.templates.get(template.id)).toEqual(template); expect(S.session.safeParse(now).success).toBe(true);
    await editSession(s.id, (x) => { for (const y of x.exercises) for (const q of y.sets) Object.assign(q, { done: true, weight: 10, reps: 10 }); });
    await finishSession(s.id); expect((await live(s.id)).endedEarly).toBe(false);
  });
  it("can change the saved workout too, even after a swap just for today, and can be undone", async () => {
    const { s, template } = await begin(), before = (await live(s.id)).exercises;
    await swapExercise(s.id, s.exercises[0].id, lib("smith-squat"), false);
    const undo = await swapExercise(s.id, (await live(s.id)).exercises[0].id, lib("goblet-squat"), true);
    const saved = (await db.templates.get(template.id))!;
    expect(saved.exercises[0]).toMatchObject({ exerciseId: "goblet-squat", sets: 3, repMin: 8, repMax: 12, restSec: 150 }); expect(saved.exercises[0].notes).toBeUndefined();
    expect(saved.exercises.slice(1)).toEqual(template.exercises.slice(1));
    await undo!();
    expect((await db.templates.get(template.id))!.exercises).toEqual(template.exercises); expect((await live(s.id)).exercises.map((x) => x.exerciseId)).toEqual(["smith-squat", ...before.slice(1).map((x) => x.exerciseId)]);
  });
  it("undo never throws away sets logged after the swap", async () => {
    const { s } = await begin(), undo = await swapExercise(s.id, s.exercises[0].id, lib("smith-squat"), false);
    await editSession(s.id, (x) => { Object.assign(x.exercises[0].sets[0], { done: true, weight: 40, reps: 10 }); });
    await undo!(); expect((await live(s.id)).exercises[0].exerciseId).toBe("smith-squat");
  });
});
