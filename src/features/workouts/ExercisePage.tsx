import { useMemo, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { useLiveQuery } from "dexie-react-hooks";
import { db } from "@/database/db";
import { useDoneSessions, useExercises, useSettings } from "@/hooks/data";
import { Big, Btn, Card, CardHead, Confirm, Empty, Field, LinkBtn, List, PageHead, Row, Segments } from "@/components/ui";
import { TrendChart, type Point } from "@/components/Charts";
import { niceDay } from "@/utils/dates";
import { fromKg, num, safeUrl, showWeight } from "@/utils/misc";
import { CoachSpot } from "../coach/CoachBox";
import { saveExtra } from "./actions";
import { exerciseHistory } from "./logic";
import { HowTo } from "./LivePage";
import { CustomExercise } from "./ExercisePicker";

type View = "strength" | "weight" | "volume" | "reps";
export function ExercisePage() {
  const { id = "" } = useParams();
  const nav = useNavigate();
  const { byId } = useExercises();
  const { unit } = useSettings();
  const all = useDoneSessions();
  const extra = useLiveQuery(async () => (await db.exerciseExtras.get(id)) ?? { id }, [id]);
  const [view, setView] = useState<View>("strength");
  const [editing, setEditing] = useState(false);
  const [del, setDel] = useState(false);
  const h = useMemo(() => (all ? exerciseHistory(all, id) : []), [all, id]);
  if (!all || !extra) return null;
  const ex = byId.get(id);
  const name = ex?.name ?? all.flatMap((s) => s.exercises).find((e) => e.exerciseId === id)?.name;
  if (!name) return <Card><Empty icon="dumbbell" title="Exercise not found" action={<LinkBtn to="/workouts/library">Open library</LinkBtn>} /></Card>;
  const loaded = h.some((p) => p.topWeight > 0);
  const time = h[0]?.tracking === "time";
  const pick: Record<View, (p: (typeof h)[number]) => number | null> = { strength: (p) => (p.best1RM ? fromKg(p.best1RM, unit) : null), weight: (p) => fromKg(p.topWeight, unit), volume: (p) => fromKg(p.volume, unit), reps: (p) => p.topReps };
  const v: View = loaded ? view : "reps";
  const points: Point[] = h.flatMap((p) => { const value = pick[v](p); return value === null ? [] : [{ date: p.date, value }]; });
  const max = (f: (p: (typeof h)[number]) => number) => Math.max(0, ...h.map(f));
  const label = { strength: "Estimated max", weight: "Heaviest set", volume: "Volume", reps: time ? "Longest hold" : "Most reps" }[v];
  return (
    <div className="space-y-4">
      <PageHead back={true} title={name} sub={ex && <span className="capitalize">{ex.category === "mobility" ? ex.area : `${ex.primary}, ${ex.equipment}`}</span>} />
      <CoachSpot exerciseId={id} />
      {h.length > 0 && <>
        <Card><CardHead icon="medal" title="Your bests" /><div className="grid grid-cols-2 gap-4">
          {loaded ? <><Big n={num(fromKg(max((p) => p.topWeight), unit), 1)} unit={unit} label="Heaviest set" /><Big n={max((p) => p.best1RM ?? 0) ? num(fromKg(max((p) => p.best1RM ?? 0), unit), 1) : "–"} unit={unit} label="Estimated max" /><Big n={num(fromKg(max((p) => p.volume), unit))} unit={unit} label="Most volume in a day" /></> : <Big n={max((p) => p.topReps)} unit={time ? "sec" : "reps"} label="Best set" />}
          <Big n={h.length} label="Times logged" /></div></Card>
        <Card><CardHead icon="chart" title={label} />
          {loaded && <Segments label="Chart type" value={v} onChange={setView} options={[{ id: "strength", name: "Max" }, { id: "weight", name: "Weight" }, { id: "volume", name: "Volume" }, { id: "reps", name: "Reps" }]} />}
          <div className="mt-3">{points.length > 1 ? <TrendChart data={points} unit={v === "reps" ? (time ? "sec" : "reps") : unit} label={label} /> : <p className="py-4 text-center text-sm text-dim">{v === "strength" && !points.length ? "Estimated max only works for sets of 12 reps or fewer." : "Log this exercise twice to see a line here."}</p>}</div>
          {v === "strength" && <p className="mt-2 text-xs text-dim">An estimate from your best set: weight × (1 + reps ÷ 30). You never need to test it.</p>}</Card>
        <Card><CardHead icon="book" title="History" /><List>{[...h].reverse().slice(0, 20).map((p) => <Row key={p.sessionId} to={`/workouts/summary/${p.sessionId}`} title={niceDay(p.date)} sub={p.sets.map((s) => (p.tracking === "time" ? `${s.reps} sec` : s.weight ? `${showWeight(s.weight, unit)} × ${s.reps}` : `${s.reps} reps`)).join(", ")} />)}</List></Card>
      </>}
      {ex && <Card><HowTo ex={ex} /></Card>}
      {!h.length && <Card><Empty icon="chart" title="No history yet">Do this exercise in a workout and your progress shows up here.</Empty></Card>}
      <Card className="space-y-4">
        <Field label="My notes"><textarea className="field" rows={2} defaultValue={extra.note ?? ""} onChange={(e) => void saveExtra(id, { note: e.target.value })} /></Field>
        <Field label="My video link (optional)" hint="Paste a link to a video you trust, like a YouTube form guide."><input className="field" type="url" inputMode="url" placeholder="https://" defaultValue={extra.videoUrl ?? ""} onBlur={(e) => { const url = e.target.value.trim(); if (!url || safeUrl(url)) void saveExtra(id, { videoUrl: url }); }} /></Field>
        {ex?.custom && <div className="grid grid-cols-2 gap-2"><Btn look="soft" onClick={() => setEditing(true)}>Edit</Btn><Btn look="danger" onClick={() => setDel(true)}>Delete</Btn></div>}
      </Card>
      {ex?.custom && <CustomExercise open={editing} onClose={() => setEditing(false)} existing={ex} category={ex.category} />}
      <Confirm open={del} onClose={() => setDel(false)} title="Delete this exercise?" text="It is removed from the library and from your saved workouts and routines. Logged history is kept." yes="Delete" danger onYes={async () => {
        await db.transaction("rw", db.exercises, db.templates, db.routines, async () => {
          await db.exercises.delete(id);
          await db.templates.toCollection().modify((t) => { t.exercises = t.exercises.filter((e) => e.exerciseId !== id); });
          await db.routines.toCollection().modify((t) => { t.items = t.items.filter((e) => e.exerciseId !== id); });
        });
        nav(-1);
      }} />
    </div>
  );
}
