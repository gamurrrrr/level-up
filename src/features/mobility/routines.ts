import { db } from "@/database/db";
import type { Exercise, Routine } from "@/types/schema";
import { uid } from "@/utils/misc";

const mk = (id: string, name: string, items: [string, number][]): Routine => ({ id, name, suggested: true, days: [], createdAt: 0, items: items.map(([exerciseId, seconds], i) => ({ id: `${id}-${i}`, exerciseId, seconds })) });
/** Ready-made routines. They live in code; choosing days or editing makes your own copy in the database. */
export const SUGGESTED: Routine[] = [
  mk("s-morning", "Morning mobility", [["m-cat-cow", 45], ["m-child", 40], ["m-arm-circle", 30], ["m-seated-twist", 30], ["m-hip-flexor", 30], ["m-standing-fold", 40]]),
  mk("s-hips", "Hip mobility", [["m-leg-swing", 30], ["m-90-90", 60], ["m-hip-flexor", 45], ["m-butterfly", 45], ["m-figure-four", 40], ["m-deep-squat", 45]]),
  mk("s-full", "Full-body stretching", [["m-worlds-greatest", 40], ["m-down-dog", 40], ["m-cobra", 30], ["m-thread-needle", 30], ["m-chest-open", 40], ["m-wall-calf", 30], ["m-seated-fold", 45], ["m-child", 45]]),
  mk("s-post", "Post-workout recovery", [["m-wall-calf", 30], ["m-hip-flexor", 40], ["m-seated-fold", 45], ["m-figure-four", 40], ["m-cross-body", 30], ["m-child", 60]]),
];
export const getRoutine = async (id: string): Promise<Routine | undefined> => (await db.routines.get(id)) ?? SUGGESTED.find((r) => r.id === id);
export async function saveRoutine(r: Routine): Promise<void> { await db.routines.put(r); }
export async function copyRoutine(r: Routine, name = `${r.name} (copy)`): Promise<string> {
  const id = uid();
  await db.routines.add({ id, name, days: [], createdAt: Date.now(), items: r.items.map((i) => ({ ...i, id: uid() })) });
  return id;
}

export interface Step { exercise: Exercise; seconds: number; side?: "Left side" | "Right side"; index: number; note?: string }
/** The list the player walks through. One-sided stretches become two steps. */
export function stepsFor(r: Routine, byId: Map<string, Exercise>): Step[] {
  return r.items.flatMap((i, index) => {
    const exercise = byId.get(i.exerciseId);
    if (!exercise) return [];
    return exercise.perSide ? (["Left side", "Right side"] as const).map((side) => ({ exercise, seconds: i.seconds, side, index })) : [{ exercise, seconds: i.seconds, index }];
  });
}
export const GAP = 5; // seconds to get into position
export const routineSeconds = (steps: Step[]): number => steps.reduce((n, s) => n + s.seconds + GAP, 0);
