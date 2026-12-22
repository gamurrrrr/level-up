import { useState } from "react";
import { Navigate, useNavigate, useParams } from "react-router-dom";
import { useLiveQuery } from "dexie-react-hooks";
import { ArrowDown, ArrowUp, Copy, Pencil, Play, Plus, Trash2 } from "lucide-react";
import { db } from "@/database/db";
import type { Routine } from "@/types/schema";
import { useExercises } from "@/hooks/data";
import { Btn, Card, CardHead, DayPicker, Empty, Field, IconBtn, LinkBtn, PageHead, Stepper } from "@/components/ui";
import { ExercisePicker, Thumb } from "../workouts/ExercisePicker";
import { move, plural, uid } from "@/utils/misc";
import { toast } from "@/store/ui";
import { copyRoutine, getRoutine, routineSeconds, saveRoutine, stepsFor, SUGGESTED } from "./routines";

export function RoutinePage() {
  const { id = "" } = useParams();
  const nav = useNavigate();
  const { byId } = useExercises();
  const r = useLiveQuery(async () => (await getRoutine(id)) ?? null, [id]);
  const [editing, setEditing] = useState(false);
  const [picking, setPicking] = useState(false);
  if (r === undefined) return null;
  if (r === null) return <Navigate to="/mobility" replace />;
  const set = (patch: Partial<Routine>) => void saveRoutine({ ...r, ...patch });
  const setItem = (i: number, patch: Partial<Routine["items"][number]>) => set({ items: r.items.map((x, n) => (n === i ? { ...x, ...patch } : x)) });
  const edit = editing || !r.items.length;
  const original = SUGGESTED.find((s) => s.id === r.id);
  return (
    <div className="space-y-4">
      <PageHead back="/mobility" title={r.name} sub={r.items.length ? `About ${Math.max(1, Math.round(routineSeconds(stepsFor(r, byId)) / 60))} min, ${plural(r.items.length, "stretch", "stretches")}` : undefined} right={r.items.length > 0 && <Btn look="ghost" onClick={() => setEditing(!editing)}>{editing ? "Done" : <><Pencil size={16} /> Edit</>}</Btn>} />
      {r.items.length > 0 && !editing && <LinkBtn to={`/mobility/play/${r.id}`} className="w-full"><Play size={18} /> Start routine</LinkBtn>}
      {edit && <Card><Field label="Name"><input className="field" defaultValue={r.name} maxLength={80} onBlur={(e) => { const name = e.target.value.trim(); if (name) set({ name }); }} /></Field></Card>}
      <Card>
        {r.items.map((it, i) => {
          const ex = byId.get(it.exerciseId);
          return (
            <div key={it.id} className="border-b-2 border-line/60 py-2.5 last:border-0">
              <div className="flex items-center gap-3">{ex && <Thumb ex={ex} />}<span className="min-w-0 flex-1"><span className="block font-bold">{ex?.name ?? "Deleted stretch"}</span><span className="text-sm text-dim">{it.seconds} s{ex?.perSide ? " each side" : ""}</span></span>
                {edit && <span className="flex"><IconBtn label="Move up" className="w-9" disabled={!i} onClick={() => set({ items: move(r.items, i, i - 1) })}><ArrowUp size={18} /></IconBtn><IconBtn label="Move down" className="w-9" disabled={i === r.items.length - 1} onClick={() => set({ items: move(r.items, i, i + 1) })}><ArrowDown size={18} /></IconBtn><IconBtn label="Remove" className="w-9" onClick={() => { set({ items: r.items.filter((x) => x.id !== it.id) }); toast("Stretch removed", () => void saveRoutine(r)); }}><Trash2 size={18} /></IconBtn></span>}</div>
              {edit && <div className="mt-2"><Stepper label="seconds" min={10} max={600} step={5} value={it.seconds} onChange={(seconds) => setItem(i, { seconds })} show={(v) => `${v} seconds`} /></div>}
            </div>
          );
        })}
        {!r.items.length && <Empty icon="stretch" title="No stretches yet">Add a few and put them in the order you like.</Empty>}
        {edit && <Btn look="soft" className="mt-3 w-full" onClick={() => setPicking(true)}><Plus size={18} /> Add stretch</Btn>}
      </Card>
      <Card><CardHead icon="calendar" title="Repeat on" /><DayPicker value={r.days} onChange={(days) => set({ days })} /><p className="mt-2 text-sm text-dim">On these days it shows up on your Home screen.</p></Card>
      <div className="flex gap-2">
        <Btn look="soft" className="flex-1" onClick={async () => nav(`/mobility/routine/${await copyRoutine(r)}`)}><Copy size={16} /> Copy</Btn>
        {original ? <Btn look="soft" className="flex-1" onClick={() => { void db.routines.delete(r.id); setEditing(false); toast("Back to the original"); }}>Reset to original</Btn> : <Btn look="danger" className="flex-1" onClick={() => { void db.routines.delete(r.id); toast("Routine deleted", () => void saveRoutine(r)); nav("/mobility", { replace: true }); }}>Delete</Btn>}
      </div>
      <ExercisePicker open={picking} onClose={() => setPicking(false)} category="mobility" title="Add a stretch" onPick={(e) => { set({ items: [...r.items, { id: uid(), exerciseId: e.id, seconds: Math.max(10, e.seconds ?? 40) }] }); setPicking(false); setEditing(true); }} />
    </div>
  );
}
