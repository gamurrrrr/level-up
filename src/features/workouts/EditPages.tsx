/** Screens for editing a program and a workout. Every change is saved straight away. */
import { useCallback, useEffect, useState } from "react";
import { useNavigate, useParams, useSearchParams } from "react-router-dom";
import { useLiveQuery } from "dexie-react-hooks";
import { ArrowDown, ArrowUp, ChevronDown, Copy, Plus, Repeat2, Trash2 } from "lucide-react";
import type { Table } from "dexie";
import { db } from "@/database/db";
import type { PlannedExercise, Program, Template } from "@/types/schema";
import { useExercises, useSettings, useToday } from "@/hooks/data";
import { Btn, Card, CardHead, Confirm, Empty, Field, IconBtn, Note, NumInput, PageHead, Sheet, Stepper } from "@/components/ui";
import { addDays, DAY_NAMES, niceDay, weekStart } from "@/utils/dates";
import { cx, fromKg, move, plural, toKg, uid } from "@/utils/misc";
import { toast } from "@/store/ui";
import { restartProgram, setProgramStatus } from "./actions";
import { defaultPlan, programWeek, repRange, trainingDays } from "./logic";
import { ExercisePicker, Thumb } from "./ExercisePicker";
import { useStart } from "./WorkoutsPage";

/** Keeps a copy on screen for smooth typing and saves each valid change to the database. */
function useDraft<T extends { id: string; name: string }>(table: () => Table<T, string>, id: string) {
  const [draft, setDraft] = useState<T | null | undefined>();
  useEffect(() => { let on = true; void table().get(id).then((x) => { if (on) setDraft(x ?? null); }); return () => { on = false; }; }, [id]);
  const change = (next: T) => { setDraft(next); void table().put({ ...next, name: next.name.trim() || "Untitled" }); };
  return [draft, change, setDraft] as const;
}
const SPREAD: Record<number, number[]> = { 0: [], 1: [0], 2: [0, 3], 3: [0, 2, 4], 4: [0, 1, 3, 4], 5: [0, 1, 2, 3, 4], 6: [0, 1, 2, 3, 4, 5], 7: [0, 1, 2, 3, 4, 5, 6] };

export function ProgramPage() {
  const { id = "" } = useParams();
  const nav = useNavigate();
  const today = useToday();
  const [p, change, setLocal] = useDraft<Program>(() => db.programs, id);
  const templates = useLiveQuery(async () => (await db.templates.toArray()).sort((a, b) => a.name.localeCompare(b.name)), []);
  const routines = useLiveQuery(() => db.routines.toArray(), []);
  const [ask, setAsk] = useState<"start" | "delete" | "finish" | null>(null);
  const wantOptions = useSearchParams()[0].has("options");
  /** Coming from "Pause, restart or finish" on the plan: jump straight to those buttons. */
  const options = useCallback((el: HTMLDivElement | null) => { if (el && wantOptions) requestAnimationFrame(() => el.scrollIntoView({ block: "center" })); }, [wantOptions]);
  if (p === undefined || !templates) return null;
  if (p === null) return <Card><Empty icon="calendar" title="This program is gone" action={<Btn onClick={() => nav("/workouts")}>Back to workouts</Btn>} /></Card>;
  const days = trainingDays(p);
  const status = async (s: Program["status"], start?: string) => { await setProgramStatus(p, s, start); setLocal((await db.programs.get(p.id)) ?? null); setAsk(null); };
  const begin = async (start: string) => {
    if (!p.startDate) return status("active", start);
    const undo = await restartProgram(p, start), fresh = async () => setLocal((await db.programs.get(p.id)) ?? null);
    await fresh(); setAsk(null);
    toast("Back to week 1", () => void undo().then(fresh));
  };
  const setDays = (n: number) => {
    const used = p.schedule.flatMap((d) => (d.type === "workout" && d.templateId ? [d.templateId] : []));
    const pool = used.length ? [...new Set(used)] : templates.slice(0, 2).map((t) => t.id);
    if (!pool.length) { toast("Make a workout first, then add it to your days."); return; }
    const on = SPREAD[n];
    change({ ...p, schedule: p.schedule.map((_, i) => (on.includes(i) ? { type: "workout", templateId: pool[on.indexOf(i) % pool.length] } : { type: "rest" })) });
  };
  const setDay = (i: number, v: string) => change({ ...p, schedule: p.schedule.map((d, n) => (n !== i ? d : v === "rest" ? { type: "rest" } : v.startsWith("m:") ? { type: "mobility", optional: true, ...(v.length > 2 ? { routineId: v.slice(2) } : {}) } : { type: "workout", templateId: v })) });
  const newTemplate = async () => { const now = Date.now(), tid = uid(); await db.templates.add({ id: tid, name: "New workout", exercises: [], createdAt: now, updatedAt: now }); nav(`/workouts/template/${tid}`); };
  return (
    <div className="space-y-4">
      <PageHead back="/workouts" title="Program" sub={p.status === "active" ? programWeek(p, today) < 1 ? `Starts ${niceDay(p.startDate!, today)}` : `Running, week ${programWeek(p, today)} of ${p.weeks}` : { draft: "Not started yet", paused: "Paused", finished: "Finished" }[p.status]} />
      <Card className="space-y-4">
        <Field label="Name"><input className="field" maxLength={80} value={p.name} onChange={(e) => change({ ...p, name: e.target.value })} /></Field>
        <Field label="Description (optional)"><textarea className="field" rows={2} value={p.description ?? ""} onChange={(e) => change({ ...p, description: e.target.value })} /></Field>
        <div className="grid grid-cols-2 gap-3">
          <div><p className="mb-1 text-sm font-bold text-dim">Length</p><Stepper label="weeks" min={1} max={52} value={p.weeks} onChange={(weeks) => change({ ...p, weeks })} show={(v) => `${v} wk`} /></div>
          <div><p className="mb-1 text-sm font-bold text-dim">Training days</p><Stepper label="training days" min={0} max={7} value={days} onChange={setDays} show={(v) => `${v} / wk`} /></div>
        </div>
      </Card>
      <Card>
        <CardHead icon="calendar" title="Weekly schedule" />
        <div className="space-y-2">
          {p.schedule.map((d, i) => (
            <div key={i} className="grid grid-cols-[92px_1fr] items-center gap-x-2 gap-y-1">
              <span className="font-pixel">{DAY_NAMES[i]}</span>
              <select aria-label={DAY_NAMES[i]} className={cx("field", d.type === "rest" && "text-dim")} value={d.type === "rest" ? "rest" : d.type === "mobility" ? `m:${d.routineId ?? ""}` : d.templateId ?? "rest"} onChange={(e) => setDay(i, e.target.value)}>
                <option value="rest">Rest</option>
                <optgroup label="Workouts">{templates.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}{d.type === "workout" && !templates.some((t) => t.id === d.templateId) && <option value={d.templateId}>Deleted workout</option>}</optgroup>
                <optgroup label="Mobility"><option value="m:">Any mobility</option>{routines?.map((r) => <option key={r.id} value={`m:${r.id}`}>{r.name}</option>)}</optgroup>
              </select>
              {d.type !== "rest" && <label className="col-start-2 flex min-h-9 items-center gap-2 text-sm text-dim"><input type="checkbox" className="size-5 accent-[var(--main)]" checked={!!d.optional} onChange={(e) => change({ ...p, schedule: p.schedule.map((x, n) => (n === i ? { ...x, optional: e.target.checked } : x)) })} /> Optional day</label>}
            </div>
          ))}
        </div>
        <Btn look="soft" className="mt-3 w-full" onClick={() => void newTemplate()}><Plus size={18} /> Make a new workout</Btn>
      </Card>
      {!!p.phases?.length && <Card><CardHead icon="star" title="Week by week" /><ol className="space-y-3">{p.phases.map((x, i) => { const to = (p.phases![i + 1]?.from ?? p.weeks + 1) - 1; return <li key={x.from}><p className="font-bold">{to > x.from ? `Weeks ${x.from} to ${to}` : `Week ${x.from}`}: {x.title}</p><p className="text-sm text-dim">{x.text}</p></li>; })}</ol></Card>}
      <div ref={options} className="space-y-2">
        {p.status === "active" ? <><div className="grid grid-cols-2 gap-2"><Btn look="soft" onClick={() => void status("paused")}>Pause</Btn><Btn look="soft" onClick={() => setAsk("finish")}>Finish program</Btn></div><Btn look="soft" className="w-full" onClick={() => setAsk("start")}>Restart from week 1</Btn></>
          : p.status === "paused" ? <><Btn className="w-full" onClick={() => void status("active")}>Continue program</Btn><Btn look="soft" className="w-full" onClick={() => setAsk("start")}>Restart from week 1</Btn></>
          : <Btn className="w-full" disabled={!p.schedule.some((d) => d.type !== "rest")} onClick={() => setAsk("start")}>{p.status === "finished" ? "Run it again" : "Start this program"}</Btn>}
        <Btn look="ghost" className="w-full text-rose" onClick={() => setAsk("delete")}><Trash2 size={16} /> Delete program</Btn>
      </div>
      <Sheet open={ask === "start"} onClose={() => setAsk(null)} title={p.startDate ? "Restart from week 1?" : "When do you want to start?"}>
        {p.startDate && <p>The program goes back to week 1 with nothing ticked off. Your past workouts, PRs and any changes you made to the plan all stay.</p>}
        <Btn className="w-full" onClick={() => void begin(today)}>{p.startDate ? "Restart this week" : "This week"}</Btn>
        <Btn look="soft" className="w-full" onClick={() => void begin(addDays(weekStart(today), 7))}>{p.startDate ? "Restart next Monday" : "Next Monday"}</Btn>
        <p className="text-sm text-dim">If another program is running, it will be paused, not deleted.</p>
      </Sheet>
      <Confirm open={ask === "finish"} onClose={() => setAsk(null)} title="Finish this program?" text="Your logged workouts stay in your history. You can run the program again any time." yes="Finish" onYes={() => void status("finished")} />
      <Confirm open={ask === "delete"} onClose={() => setAsk(null)} title="Delete this program?" text="The schedule is removed. Your workouts and history are kept." yes="Delete" danger onYes={async () => { await db.programs.delete(p.id); nav("/workouts", { replace: true }); }} />
    </div>
  );
}

export function TemplatePage() {
  const { id = "" } = useParams();
  const nav = useNavigate();
  const [t, change] = useDraft<Template>(() => db.templates, id);
  const { byId } = useExercises();
  const start = useStart();
  const [pick, setPick] = useState<{ swap?: number } | null>(null);
  const [del, setDel] = useState(false);
  const used = useLiveQuery(async () => (await db.programs.toArray()).filter((p) => p.schedule.some((d) => d.templateId === id)).map((p) => p.name), [id]);
  if (t === undefined) return null;
  if (t === null) return <Card><Empty icon="dumbbell" title="This workout is gone" action={<Btn onClick={() => nav("/workouts/templates")}>Back to workouts</Btn>} /></Card>;
  const save = (x: Partial<Template>) => change({ ...t, ...x, updatedAt: Date.now() });
  const setEx = (i: number, x: Partial<PlannedExercise>) => save({ exercises: t.exercises.map((e, n) => (n === i ? { ...e, ...x } : e)) });
  const swapping = pick?.swap !== undefined ? byId.get(t.exercises[pick.swap]?.exerciseId) : undefined;
  return (
    <div className="space-y-4">
      <PageHead back={true} title="Edit workout" sub="Changes save by themselves" />
      <Card className="space-y-4">
        <Field label="Name"><input className="field" maxLength={80} value={t.name} onChange={(e) => save({ name: e.target.value })} /></Field>
        <Field label="Notes (optional)"><textarea className="field" rows={2} value={t.notes ?? ""} onChange={(e) => save({ notes: e.target.value })} /></Field>
      </Card>
      {t.exercises.map((e, i) => <PlanCard key={e.id} e={e} i={i} last={i === t.exercises.length - 1} onChange={(x) => setEx(i, x)} onMove={(to) => save({ exercises: move(t.exercises, i, to) })} onSwap={() => setPick({ swap: i })} onRemove={() => { const old = t.exercises; save({ exercises: old.filter((_, n) => n !== i) }); toast("Exercise removed", () => change({ ...t, exercises: old })); }} />)}
      {!t.exercises.length && <Card><Empty icon="dumbbell" title="Add your first exercise">Pick from the library or make your own.</Empty></Card>}
      <Btn className="w-full" onClick={() => setPick({})}><Plus size={18} /> Add exercise</Btn>
      <div className="grid grid-cols-2 gap-2">
        <Btn look="soft" disabled={!t.exercises.length} onClick={() => void start({ template: t })}>Start workout</Btn>
        <Btn look="soft" onClick={async () => { const now = Date.now(), nid = uid(); await db.templates.add({ ...t, id: nid, name: `${t.name} copy`.slice(0, 80), createdAt: now, updatedAt: now, exercises: t.exercises.map((e) => ({ ...e, id: uid() })) }); toast("Copy made"); nav(`/workouts/template/${nid}`, { replace: true }); }}><Copy size={16} /> Copy</Btn>
      </div>
      <Btn look="ghost" className="w-full text-rose" onClick={() => setDel(true)}><Trash2 size={16} /> Delete workout</Btn>
      <ExercisePicker open={pick !== null} title={swapping ? `Swap ${swapping.name}` : "Add an exercise"} onClose={() => setPick(null)} {...(swapping ? { muscle: swapping.primary } : {})} onPick={(ex) => {
        if (pick?.swap !== undefined) setEx(pick.swap, { exerciseId: ex.id, weight: undefined, ...(byId.get(t.exercises[pick.swap].exerciseId)?.tracking !== ex.tracking ? (({ sets, repMin, repMax }) => ({ sets, repMin, repMax }))(defaultPlan(ex)) : {}) });
        else save({ exercises: [...t.exercises, defaultPlan(ex)] });
        setPick(null);
      }} />
      <Confirm open={del} onClose={() => setDel(false)} title="Delete this workout?" yes="Delete" danger text={used?.length ? `It is used in ${used.join(", ")}. Those days will become rest days. Your history is kept.` : "Your logged history is kept."} onYes={async () => {
        await db.transaction("rw", db.templates, db.programs, async () => {
          await db.templates.delete(id);
          for (const p of await db.programs.toArray()) if (p.schedule.some((d) => d.templateId === id)) await db.programs.put({ ...p, schedule: p.schedule.map((d) => (d.templateId === id ? { type: "rest" } : d)) });
        });
        nav("/workouts/templates", { replace: true });
      }} />
    </div>
  );
}
function PlanCard({ e, i, last, onChange, onMove, onSwap, onRemove }: { e: PlannedExercise; i: number; last: boolean; onChange: (x: Partial<PlannedExercise>) => void; onMove: (to: number) => void; onSwap: () => void; onRemove: () => void }) {
  const { byId } = useExercises();
  const { unit } = useSettings();
  const [open, setOpen] = useState(false);
  const ex = byId.get(e.exerciseId);
  const time = ex?.tracking === "time";
  const bad = e.repMin > e.repMax;
  return (
    <Card className="p-3">
      <button type="button" aria-expanded={open} className="flex w-full items-center gap-3 text-left" onClick={() => setOpen(!open)}>
        {ex && <Thumb ex={ex} />}
        <span className="min-w-0 flex-1"><span className="block font-bold">{ex?.name ?? "Missing exercise"}</span><span className="block text-sm text-dim">{plural(e.sets, "set")} of {repRange(e, ex?.tracking ?? "weight")}, rest {e.restSec}s</span></span>
        <ChevronDown className={cx("text-dim transition-transform", open && "rotate-180")} />
      </button>
      {open && (
        <div className="mt-3 space-y-3 border-t-2 border-line pt-3">
          <div className="grid grid-cols-2 gap-3">
            <div><p className="mb-1 text-sm font-bold text-dim">Sets</p><Stepper label="sets" min={1} max={20} value={e.sets} onChange={(sets) => onChange({ sets })} /></div>
            <div><p className="mb-1 text-sm font-bold text-dim">Rest</p><Stepper label="rest" min={0} max={600} step={15} value={e.restSec} onChange={(restSec) => onChange({ restSec })} show={(v) => `${v}s`} /></div>
            <Field label={time ? "Seconds from" : "Reps from"}><NumInput whole value={e.repMin} onChange={(v) => v && v <= 3600 && onChange({ repMin: v })} /></Field>
            <Field label="to"><NumInput whole value={e.repMax} onChange={(v) => v && v <= 3600 && onChange({ repMax: v })} /></Field>
          </div>
          {bad && <Note tone="warn">The first number should be the smaller one.</Note>}
          {ex?.tracking === "weight" && <Field label={`Target weight in ${unit} (optional)`}><NumInput value={e.weight === undefined ? null : fromKg(e.weight, unit)} placeholder="Leave empty to use last time" onChange={(v) => onChange({ weight: v === null ? undefined : toKg(v, unit) })} /></Field>}
          <Field label="Notes (optional)"><input className="field" value={e.notes ?? ""} onChange={(x) => onChange({ notes: x.target.value })} /></Field>
        </div>
      )}
      <div className="mt-1 flex justify-end">
        <IconBtn label="Move up" disabled={i === 0} onClick={() => onMove(i - 1)}><ArrowUp size={20} /></IconBtn>
        <IconBtn label="Move down" disabled={last} onClick={() => onMove(i + 1)}><ArrowDown size={20} /></IconBtn>
        <IconBtn label="Swap exercise" onClick={onSwap}><Repeat2 size={20} /></IconBtn>
        <IconBtn label="Remove exercise" onClick={onRemove}><Trash2 size={20} /></IconBtn>
      </div>
    </Card>
  );
}
