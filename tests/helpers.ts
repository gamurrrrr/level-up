import type { Session, SessionExercise } from "@/types/schema";
import { fromDay } from "@/utils/dates";
let n = 0;
export const ex = (exerciseId: string, sets: [number | null, number][], target: Partial<SessionExercise["target"]> = {}): SessionExercise => ({
  id: `e${n++}`, exerciseId, name: exerciseId, tracking: "weight", target: { sets: sets.length, repMin: 8, repMax: 12, restSec: 90, ...target },
  sets: sets.map(([weight, reps]) => ({ id: `s${n++}`, weight, reps, done: true })),
});
export const session = (date: string, exercises: SessionExercise[], extra: Partial<Session> = {}): Session => {
  const t = fromDay(date).getTime();
  return { id: `w${n++}`, name: "Upper", status: "done", date, startedAt: t, finishedAt: t + 3_600_000, exercises, ...extra };
};
