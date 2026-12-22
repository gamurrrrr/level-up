import { useLiveQuery } from "dexie-react-hooks";
import { db } from "@/database/db";
import type { QuestRun } from "@/types/schema";
import { planToDef, questLogs, questNow, type Log, type QuestNow } from "./logic";
import { QUESTS, type QuestDef } from "./plans";

export interface QuestState { def: QuestDef; run: QuestRun; logs: Log[]; now: QuestNow }
export async function loadQuests(): Promise<{ defs: QuestDef[]; open: QuestState[]; finished: { def: QuestDef; run: QuestRun }[] }> {
  const [plans, runs, sessions, moves] = await Promise.all([db.questPlans.toArray(), db.questRuns.toArray(), db.sessions.where("status").equals("done").toArray(), db.mobilitySessions.toArray()]);
  const defs = [...QUESTS, ...plans.sort((a, b) => a.createdAt - b.createdAt).map(planToDef)];
  const byId = new Map(defs.map((d) => [d.id, d]));
  const known = runs.sort((a, b) => a.createdAt - b.createdAt).flatMap((run) => { const def = byId.get(run.questId); return def ? [{ def, run }] : []; });
  return {
    defs, finished: known.filter((x) => x.run.status === "finished"),
    open: known.filter((x) => x.run.status !== "finished").map(({ def, run }) => { const logs = questLogs(run.id, sessions, moves); return { def, run, logs, now: questNow(def, run, logs) }; }),
  };
}
export const useQuests = () => useLiveQuery(loadQuests, []);
