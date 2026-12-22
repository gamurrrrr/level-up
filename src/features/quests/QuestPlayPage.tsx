/** Opens the follow-along timer for one session of your current quest week. */
import { useState } from "react";
import { useParams } from "react-router-dom";
import { useLiveQuery } from "dexie-react-hooks";
import { LinkBtn } from "@/components/ui";
import type { QuestRef } from "@/types/schema";
import { allExercises } from "../workouts/actions";
import { Player } from "../mobility/PlayerPage";
import { getRoutine, stepsFor, type Step } from "../mobility/routines";
import { loadQuests } from "./data";
import { flowSteps } from "./logic";

interface Ready { name: string; steps: Step[]; ref: QuestRef; run: boolean }
export function QuestPlayPage() {
  const { id = "", step = "0" } = useParams();
  const back = `/quests/${id}`;
  // Loaded once and then kept, so nothing shifts in the middle of a session.
  const [kept, setKept] = useState<Ready | null>(null);
  const found = useLiveQuery(async (): Promise<Ready | null> => {
    const q = (await loadQuests()).open.find((o) => o.def.id === id);
    const s = q?.now.info.sessions[Number(step)];
    if (!q || !s) return null;
    const byId = await allExercises();
    const routine = s.kind === "routine" ? await getRoutine(s.refId) : undefined;
    const steps = s.kind === "flow" || s.kind === "run" ? flowSteps(s.items, byId, s.kind === "run") : routine ? stepsFor(routine, byId) : [];
    return { name: `${q.def.name}: ${s.name}`, steps, ref: { run: q.run.id, week: q.run.week, rep: q.run.rep, step: Number(step) }, run: s.kind === "run" };
  }, [id, step]);
  if (found && !kept) setKept(found);
  const x = kept ?? found;
  if (x === undefined) return null;
  if (!x?.steps.length) return <div className="space-y-4 py-20 text-center"><p>There is nothing to play here. The routine may have been deleted.</p><LinkBtn to={back}>Back</LinkBtn></div>;
  return <Player name={x.name} steps={x.steps} quest={x.ref} run={x.run} back={back} />;
}
