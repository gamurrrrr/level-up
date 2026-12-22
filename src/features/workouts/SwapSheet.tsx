/** Swap an exercise during a workout: close matches first, the whole library one tap away. */
import { useState } from "react";
import { useLiveQuery } from "dexie-react-hooks";
import { Repeat2, Search } from "lucide-react";
import { db } from "@/database/db";
import type { Exercise, Session, SessionExercise } from "@/types/schema";
import { useDoneSessions, useExercises, useSettings } from "@/hooks/data";
import { Btn, List, Row, Segments, Sheet } from "@/components/ui";
import { fromKg } from "@/utils/misc";
import { toast } from "@/store/ui";
import { planSlot, swapExercise } from "./actions";
import { PickerBody, Thumb } from "./ExercisePicker";
import { exerciseHistory } from "./logic";
import { swapIdeas } from "./swaps";

export function SwapSheet({ s, e, onClose, onDone }: { s: Session; e: SessionExercise | undefined; onClose: () => void; onDone: () => void }) {
  return <Sheet open={!!e} onClose={onClose} title={e ? `Swap ${e.name}` : ""}>{e && <Body key={e.id} {...{ s, e, onClose, onDone }} />}</Sheet>;
}
function Body({ s, e, onClose, onDone }: { s: Session; e: SessionExercise; onClose: () => void; onDone: () => void }) {
  const { list, byId } = useExercises();
  const { unit } = useSettings();
  const past = useDoneSessions();
  const saved = useLiveQuery(async () => (s.templateId ? (await db.templates.get(s.templateId)) ?? null : null), [s.templateId]);
  const [always, setAlways] = useState(false);
  const [all, setAll] = useState(false);
  const ex = byId.get(e.exerciseId), done = e.sets.filter((x) => x.done).length;
  const ideas = ex ? swapIdeas(ex, list, new Set(s.exercises.map((x) => x.exerciseId))) : [];
  const canKeep = !!saved && planSlot(saved, e, byId) >= 0;
  const last = (o: Exercise) => {
    const x = past && exerciseHistory(past, o.id).at(-1)?.sets.at(-1);
    return x ? `. Last time ${o.tracking === "weight" && x.weight !== null ? `${fromKg(x.weight, unit)} ${unit} × ` : ""}${x.reps}${o.tracking === "time" ? "s" : o.tracking === "reps" ? " reps" : ""}` : "";
  };
  const pick = async (o: Exercise) => {
    onClose();
    const undo = await swapExercise(s.id, e.id, o, always && canKeep);
    onDone();
    if (undo) toast(`Swapped to ${o.name}${always && canKeep ? ", also next time" : ""}`, () => void undo());
  };
  return (
    <>
      {canKeep && <><Segments label="How long" value={always ? "always" : "today"} onChange={(v) => setAlways(v === "always")} options={[{ id: "today", name: "Just today" }, { id: "always", name: "From now on" }]} /><p className="text-sm text-dim">{always ? `Also changes your saved workout "${saved.name}".` : "Your saved workout stays the same."}</p></>}
      {done > 0 && <p className="text-sm text-dim">Sets you already finished stay logged under {e.name}.</p>}
      {all || !ideas.length ? <PickerBody onPick={(o) => void pick(o)} category={ex?.category ?? "strength"} {...(ex ? { muscle: ex.primary } : {})} /> : <>
        <p className="font-pixel text-lg">Closest matches</p>
        <List>{ideas.map((o) => <Row key={o.id} left={<Thumb ex={o} />} title={o.name} sub={<><span className="capitalize">{o.primary}, {o.equipment}</span>{last(o)}</>} right={<Repeat2 size={20} className="flex-none text-main" />} onClick={() => void pick(o)} />)}</List>
        <Btn look="soft" className="w-full" onClick={() => setAll(true)}><Search size={18} /> See all exercises</Btn>
      </>}
    </>
  );
}
