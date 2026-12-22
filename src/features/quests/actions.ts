/** Everything that changes Side Quests in the database. */
import { db } from "@/database/db";
import type { PlannedExercise, QuestRun, Session } from "@/types/schema";
import { toDay } from "@/utils/dates";
import { uid } from "@/utils/misc";
import { startSession } from "../workouts/actions";
import type { QuestDef, QuestSession, SetItem } from "./plans";

export async function startRun(def: QuestDef, days: number[], week: number): Promise<void> {
  await db.transaction("rw", db.questRuns, async () => {
    const open = (await db.questRuns.where("questId").equals(def.id).toArray()).find((r) => r.status !== "finished");
    if (!open) await db.questRuns.add({ id: uid(), questId: def.id, status: "active", days, startedOn: toDay(), week, rep: 0, createdAt: Date.now() });
  });
}
export const saveRun = (r: QuestRun): Promise<string> => db.questRuns.put(r);
/** Removes the run and its check-ins. Workouts you logged stay in your history. */
export async function deleteRun(id: string): Promise<void> {
  await db.transaction("rw", db.questRuns, db.questChecks, async () => { await db.questRuns.delete(id); await db.questChecks.where("runId").equals(id).delete(); });
}
const planned = ([exerciseId, sets, repMin, repMax, restSec, notes]: SetItem): PlannedExercise => ({ id: uid(), exerciseId, sets, repMin, repMax, restSec, ...(notes ? { notes } : {}) });
/** Starts a logged session. Returns null if the workout it points to was deleted. */
export async function startQuestWorkout(def: QuestDef, run: QuestRun, step: number, s: QuestSession): Promise<Session | null> {
  const quest = { run: run.id, week: run.week, rep: run.rep, step };
  const name = `${def.name}: ${s.name}`;
  if (s.kind === "sets") return startSession({ quest, name, planned: s.items.map(planned) });
  if (s.kind !== "workout") return null;
  const template = await db.templates.get(s.refId);
  return template ? startSession({ template, quest }) : null;
}
