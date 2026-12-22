import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { useLiveQuery } from "dexie-react-hooks";
import { Play, Plus, Trash2 } from "lucide-react";
import { db } from "@/database/db";
import { MOBILITY_AREAS, type Exercise, type MobilityArea, type Routine } from "@/types/schema";
import { useExercises } from "@/hooks/data";
import { Btn, Card, CardHead, Empty, IconBtn, LinkBtn, List, PageHead, Row, Segments, Sheet } from "@/components/ui";
import { clock, describeDays, niceDay } from "@/utils/dates";
import { cx, plural, uid } from "@/utils/misc";
import { CustomExercise, Thumb } from "../workouts/ExercisePicker";
import { HowTo } from "../workouts/LivePage";
import { DemoCanvas } from "@/pixel/Px";
import { toast } from "@/store/ui";
import { routineSeconds, stepsFor, SUGGESTED } from "./routines";

export function MobilityPage() {
  const [tab, setTab] = useState<"routines" | "moves" | "history">("routines");
  return (
    <div className="space-y-4">
      <PageHead title="Mobility" />
      <Segments label="Mobility sections" value={tab} onChange={setTab} options={[{ id: "routines", name: "Routines" }, { id: "moves", name: "Stretches" }, { id: "history", name: "History" }]} />
      {tab === "routines" ? <Routines /> : tab === "moves" ? <Moves /> : <History />}
    </div>
  );
}
function Routines() {
  const { byId } = useExercises();
  const nav = useNavigate();
  const mine = useLiveQuery(() => db.routines.toArray(), []);
  if (!mine) return null;
  const ids = new Set(mine.map((r) => r.id));
  const custom = mine.filter((r) => !r.suggested).sort((a, b) => b.createdAt - a.createdAt);
  const suggested = [...mine.filter((r) => r.suggested), ...SUGGESTED.filter((r) => !ids.has(r.id))].sort((a, b) => a.id.localeCompare(b.id));
  const add = async () => { const id = uid(); await db.routines.add({ id, name: "My routine", items: [], days: [], createdAt: Date.now() }); nav(`/mobility/routine/${id}`); };
  const line = (r: Routine) => <Row key={r.id} to={`/mobility/routine/${r.id}`} title={r.name} sub={r.items.length ? `${Math.max(1, Math.round(routineSeconds(stepsFor(r, byId)) / 60))} min, ${plural(r.items.length, "stretch", "stretches")}${r.days.length ? `. ${describeDays(r.days)}` : ""}` : "Empty, tap to add stretches"} right={r.items.length ? <span onClick={(e) => e.stopPropagation()}><LinkBtn to={`/mobility/play/${r.id}`} look="soft" className="min-h-11 px-3 text-sm"><Play size={16} /> Start</LinkBtn></span> : undefined} />;
  return (
    <>
      {custom.length > 0 && <Card><CardHead icon="heart" title="My routines" /><List>{custom.map(line)}</List></Card>}
      <Card><CardHead icon="stretch" title="Suggested" /><List>{suggested.map(line)}</List></Card>
      <Btn className="w-full" onClick={() => void add()}><Plus size={18} /> Make a routine</Btn>
      <p className="text-center text-sm text-dim">A gentle stretch feeling is fine. Stop if something hurts.</p>
    </>
  );
}
function Moves() {
  const { list } = useExercises();
  const [area, setArea] = useState<MobilityArea | "all">("all");
  const [open, setOpen] = useState<Exercise | null>(null);
  const [making, setMaking] = useState(false);
  const found = list.filter((e) => e.category === "mobility" && (area === "all" || e.area === area));
  return (
    <Card>
      <div className="flex flex-wrap gap-1.5" role="group" aria-label="Body area">{(["all", ...MOBILITY_AREAS] as const).map((a) => <button key={a} type="button" aria-pressed={area === a} onClick={() => setArea(a)} className={cx("min-h-10 rounded-full border-2 px-3 text-sm font-bold capitalize", area === a ? "border-main bg-main text-night" : "border-line text-dim")}>{a}</button>)}</div>
      <div className="mt-2"><List>{found.map((e) => <Row key={e.id} left={<Thumb ex={e} />} title={e.name} sub={<span><span className="capitalize">{e.area}</span>, {e.seconds ?? 40} s{e.perSide ? " each side" : ""}</span>} onClick={() => setOpen(e)} />)}</List></div>
      <Btn look="soft" className="mt-3 w-full" onClick={() => setMaking(true)}><Plus size={18} /> Add my own stretch</Btn>
      <CustomExercise open={making} onClose={() => setMaking(false)} category="mobility" />
      <Sheet open={!!open} onClose={() => setOpen(null)} title={open?.name ?? ""}>{open && <><DemoCanvas demo={open.demo} name={open.name} className="w-full rounded-xl bg-[#171120]" /><HowTo ex={open} />{open.custom && <Btn look="danger" className="w-full" onClick={() => { void db.exercises.delete(open.id); setOpen(null); }}>Delete</Btn>}</>}</Sheet>
    </Card>
  );
}
function History() {
  const list = useLiveQuery(async () => (await db.mobilitySessions.orderBy("date").reverse().limit(100).toArray()).sort((a, b) => b.startedAt - a.startedAt), []);
  if (!list) return null;
  if (!list.length) return <Card><Empty icon="stretch" title="No sessions yet">Finish a routine and it shows up here.</Empty></Card>;
  return <Card><List>{list.map((s) => <Row key={s.id} title={s.name} sub={`${niceDay(s.date)}. ${clock(s.seconds)}, ${s.done} of ${plural(s.total, "step")}`} right={<IconBtn label={`Delete ${s.name}`} onClick={() => { void db.mobilitySessions.delete(s.id); toast("Session deleted", () => void db.mobilitySessions.put(s)); }}><Trash2 size={18} /></IconBtn>} />)}</List></Card>;
}
