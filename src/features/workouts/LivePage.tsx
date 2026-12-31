/** Live workout mode. The database is the only copy of the workout, so closing the app loses nothing. */
import { memo, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useLiveQuery } from "dexie-react-hooks";
import { ArrowDown, ArrowUp, Check, ChevronDown, Info, MoreHorizontal, Pause, Play, Plus, Repeat2, Trash2 } from "lucide-react";
import { db } from "@/database/db";
import type { Exercise, Session, SessionExercise, SetEntry } from "@/types/schema";
import { useActiveSession, useDoneSessions, useExercises, useNow, useSettings } from "@/hooks/data";
import { useKeepAwake } from "@/hooks/device";
import { Bar, Btn, Card, Confirm, Empty, Field, IconBtn, LinkBtn, NumInput, Sheet, Stepper, Toggle } from "@/components/ui";
import { DemoCanvas } from "@/pixel/Px";
import { clock, midDay, shortDay } from "@/utils/dates";
import { cx, fromKg, move, plural, safeUrl, toKg, type Unit } from "@/utils/misc";
import { toast, useRest } from "@/store/ui";
import { playTune, unlockSound } from "@/utils/sound";
import { CoachBox } from "../coach/CoachBox";
import { refreshInsights } from "../coach/store";
import { discardSession, editSession, editSessionExercise, finishSession, pauseSession, resumeSession } from "./actions";
import { activeTime, bestSet, blankSet, defaultPlan, exerciseHistory, liveRecords, phaseFor, repRange, toSessionExercise, type HistoryPoint, type PersonalRecord } from "./logic";
import { ExercisePicker } from "./ExercisePicker";
import { SwapSheet } from "./SwapSheet";
import { RestTimer } from "./RestTimer";
import { recordText } from "./SummaryPage";
import { Icon } from "@/pixel/Px";
import { VideoBox } from "@/components/VideoBox";
import { videoFor } from "./videos";

const setText = (s: SetEntry, tracking: string, unit: Unit) => (tracking === "time" ? `${s.reps}s` : tracking === "weight" && s.weight !== null ? `${fromKg(s.weight, unit)} × ${s.reps}` : `${s.reps} reps`);

export function LivePage() {
  const s = useActiveSession();
  const done = useDoneSessions();
  const { byId } = useExercises();
  const settings = useSettings();
  const nav = useNavigate();
  const stopRest = useRest((x) => x.stop), holdRest = useRest((x) => x.hold), releaseRest = useRest((x) => x.release);
  const [ending, setEnding] = useState(false);
  const [dropping, setDropping] = useState(false);
  const [adding, setAdding] = useState(false);
  const [swapId, setSwapId] = useState<string | null>(null);
  const phase = useLiveQuery(async () => { const p = s?.programId ? await db.programs.get(s.programId) : undefined; return p && s?.programWeek ? phaseFor(p, s.programWeek) : undefined; }, [s?.programId, s?.programWeek]);
  const [openId, setOpenId] = useState<string | null | undefined>();
  useKeepAwake(settings.keepAwake && !!s && !s.pausedAt);
  const past = useMemo(() => {
    const m = new Map<string, HistoryPoint[]>();
    if (s && done) for (const e of s.exercises) m.set(e.exerciseId, exerciseHistory(done, e.exerciseId));
    return m;
  }, [s?.exercises.map((e) => e.exerciseId).join(), done]);
  if (s === undefined || !done) return null;
  if (s === null) return <div className="pt-6"><Card><Empty icon="dumbbell" title="No workout running" action={<LinkBtn to="/workouts">Go to workouts</LinkBtn>} /></Card></div>;

  const planned = s.exercises.reduce((n, e) => n + e.sets.length, 0);
  const complete = s.exercises.reduce((n, e) => n + e.sets.filter((x) => x.done).length, 0);
  const firstOpen = s.exercises.find((e) => e.sets.some((x) => !x.done))?.id;
  const shown = openId === undefined ? firstOpen : openId;
  const records = liveRecords(s.exercises, past);
  const prs = plural(records.size, "PR");
  const pause = async () => { holdRest(); await pauseSession(s.id); };
  const resume = async () => { unlockSound(settings.rest.sound); await resumeSession(s.id); releaseRest(); };
  const finish = async () => {
    unlockSound(settings.rest.sound); stopRest();
    await finishSession(s.id);
    if (settings.rest.sound) playTune("win");
    await refreshInsights().catch(() => {});
    nav(`/workouts/summary/${s.id}?new=1`, { replace: true });
  };
  return (
    <div className="pb-40">
      <div className="sticky top-0 z-20 -mx-4 border-b-2 border-line bg-bg px-4 pt-[calc(env(safe-area-inset-top)+10px)] pb-3">
        <div className="mb-2 flex items-center gap-2">
          <IconBtn label="Leave this screen. The workout keeps running" className="-ml-2.5" onClick={() => nav("/")}><ChevronDown /></IconBtn>
          <div className="min-w-0 flex-1"><h1 className="truncate text-xl">{s.name}</h1><p className="text-sm text-dim tabular-nums">{s.pausedAt ? <>Paused at {clock(activeTime(s) / 1000)}</> : <Elapsed s={s} />}, {complete} of {plural(planned, "set")}{records.size > 0 && <b className="text-sun">, {prs}</b>}</p></div>
          <IconBtn label={s.pausedAt ? "Resume workout" : "Pause workout"} onClick={() => void (s.pausedAt ? resume() : pause())}>{s.pausedAt ? <Play /> : <Pause />}</IconBtn>
          <Btn className="px-4" onClick={() => setEnding(true)}>Finish</Btn>
        </div>
        <Bar label="Sets done" value={complete} max={planned} blocks={Math.min(24, Math.max(planned, 1))} />
      </div>
      <div className="mt-4 space-y-3">
        {phase && <p className="rounded-xl bg-raised px-3 py-2 text-sm"><b className="text-main">{`Week ${s.programWeek}: ${phase.title}.`}</b> {phase.text}</p>}
        {s.exercises.map((e, i) => <LiveExercise key={e.id} sid={s.id} e={e} i={i} count={s.exercises.length} ex={byId.get(e.exerciseId)} past={past.get(e.exerciseId)} records={records} paused={!!s.pausedAt} onResume={resume} open={shown === e.id} onOpen={(v) => setOpenId(v ? e.id : null)} onFinished={() => setOpenId(undefined)} onSwap={() => setSwapId(e.id)} />)}
        {!s.exercises.length && <Card><Empty icon="dumbbell" title="Add an exercise to begin" /></Card>}
        <Btn look="soft" className="w-full" onClick={() => setAdding(true)}><Plus size={18} /> Add exercise</Btn>
        <Card className="p-3"><Field label="Workout note (optional)"><SaveText value={s.note ?? ""} onSave={(note) => editSession(s.id, (x) => { x.note = note; })} /></Field></Card>
        <Btn look="ghost" className="w-full text-rose" onClick={() => setDropping(true)}>Discard workout</Btn>
      </div>
      <div className="fixed inset-x-0 bottom-0 z-30 mx-auto max-w-lg px-3 pb-[calc(env(safe-area-inset-bottom)+12px)]">{s.pausedAt ? (
        <div role="status" className="rise card flex items-center gap-3 border-main bg-raised p-3"><Pause className="flex-none text-main" /><span className="min-w-0 flex-1"><span className="block font-bold">Workout paused</span><span className="block text-sm text-dim">Your sets are saved. You can close the app.</span></span><Btn className="px-4" onClick={() => void resume()}><Play size={18} /> Resume</Btn></div>
      ) : <RestTimer />}</div>

      <Sheet open={ending} onClose={() => setEnding(false)} title={complete ? "Finish workout?" : "Nothing logged yet"} foot={complete ? <><Btn look="soft" onClick={() => setEnding(false)}>Keep going</Btn><Btn onClick={() => void finish()}>Finish</Btn></> : <Btn look="soft" onClick={() => setEnding(false)}>Keep going</Btn>}>
        {complete === 0 ? <p>Tick at least one set to save this workout, or discard it at the bottom of the page.</p>
          : complete < planned ? <p>You did <b>{complete}</b> of {planned} sets. Finishing early is fine. Only the sets you ticked are saved.</p> : <p>All {planned} sets done. Great work!</p>}
        {records.size > 0 && <p className="flex items-center gap-2 font-bold text-sun"><Icon name="star" size={20} /> You set {prs} today!</p>}
      </Sheet>
      <Confirm open={dropping} onClose={() => setDropping(false)} title="Discard this workout?" text={complete ? `This deletes the ${plural(complete, "set")} you logged today. It cannot be undone.` : "Nothing has been logged yet."} yes="Discard" danger onYes={async () => { stopRest(); await discardSession(s.id); nav("/workouts", { replace: true }); }} />
      <ExercisePicker open={adding} onClose={() => setAdding(false)} onPick={async (ex) => { setAdding(false); await editSession(s.id, (x) => { x.exercises.push(toSessionExercise(defaultPlan(ex), ex)); }); setOpenId(undefined); }} />
      <SwapSheet s={s} e={s.exercises.find((x) => x.id === swapId)} onClose={() => setSwapId(null)} onDone={() => setOpenId(undefined)} />
    </div>
  );
}
function Elapsed({ s }: { s: Session }) { const now = useNow(); return <>{clock(activeTime(s, now) / 1000)}</>; }
function SaveText({ value, onSave, placeholder }: { value: string; onSave: (v: string) => unknown; placeholder?: string }) {
  const [t, setT] = useState(value);
  return <textarea className="field" rows={2} value={t} placeholder={placeholder} onChange={(e) => { setT(e.target.value); void onSave(e.target.value); }} />;
}

const LiveExercise = memo(function LiveExercise({ sid, e, i, count, ex, past, records, paused, onResume, open, onOpen, onFinished, onSwap }: { sid: string; e: SessionExercise; i: number; count: number; ex?: Exercise; past?: HistoryPoint[]; records: Map<string, PersonalRecord>; paused: boolean; onResume: () => Promise<void>; open: boolean; onOpen: (v: boolean) => void; onFinished: () => void; onSwap: () => void }) {
  const { unit, rest } = useSettings();
  const startRest = useRest((x) => x.start);
  const [menu, setMenu] = useState(false);
  const [info, setInfo] = useState(false);
  const [setMenuFor, setSetMenuFor] = useState<string | null>(null);
  const [missing, setMissing] = useState<string | null>(null);
  const reminder = useLiveQuery(async () => (await db.insights.where("status").equals("accepted").toArray()).filter((x) => x.exerciseId === e.exerciseId && x.rule === "top").sort((a, b) => b.createdAt - a.createdAt)[0], [e.exerciseId]);
  const last = past?.at(-1), best = past?.length ? bestSet(past) : null, prCount = e.sets.filter((x) => records.has(x.id)).length;
  const doneCount = e.sets.filter((x) => x.done).length;
  const all = e.sets.length > 0 && doneCount === e.sets.length;
  const weighted = e.tracking === "weight";
  const edit = (f: (x: SessionExercise) => void) => editSessionExercise(sid, e.id, f);
  const editSet = (id: string, change: Partial<SetEntry>) => edit((x) => { const q = x.sets.find((y) => y.id === id); if (q) Object.assign(q, change); });
  /** The grey numbers: what you just did, else what you did last time. Ticking an empty set uses them. */
  const hint = (n: number): { weight: number | null; reps: number | null } => {
    const before = e.sets.slice(0, n).filter((x) => x.done && !x.warmup).at(-1);
    const old = last?.sets[Math.min(n, last.sets.length - 1)];
    return { weight: before?.weight ?? old?.weight ?? null, reps: old?.reps ?? before?.reps ?? null };
  };
  const tick = async (x: SetEntry, n: number) => {
    unlockSound(rest.sound);
    if (x.done) { await editSet(x.id, { done: false, doneAt: undefined }); return; }
    const h = hint(n);
    const reps = x.reps ?? h.reps;
    const weight = weighted ? x.weight ?? h.weight : null;
    if (!reps) { setMissing(`r${x.id}`); toast(e.tracking === "time" ? "Add your seconds first" : "Add your reps first"); return; }
    if (weighted && weight === null) { setMissing(`w${x.id}`); toast("Add the weight first. Use 0 for none."); return; }
    setMissing(null);
    if (paused) await onResume(); // ticking a set means you're training again
    const now: SetEntry = { ...x, done: true, doneAt: Date.now(), reps, weight };
    const pr = past && liveRecords([{ ...e, sets: e.sets.map((q) => (q.id === x.id ? now : q)) }], new Map([[e.exerciseId, past]])).get(x.id);
    await editSet(x.id, { done: true, doneAt: now.doneAt, reps, weight });
    if (pr) { toast(`New PR! ${recordText(pr, unit)}`); if (rest.sound) playTune("win"); }
    const lastOne = doneCount + 1 === e.sets.length;
    if (rest.auto && e.target.restSec > 0) startRest(e.target.restSec, e.name);
    if (lastOne) onFinished();
  };
  const cols = weighted ? "grid-cols-[34px_minmax(0,1fr)_minmax(0,72px)_minmax(0,62px)_50px]" : "grid-cols-[34px_minmax(0,1fr)_minmax(0,90px)_50px]";
  return (
    <section className={cx("card p-3", all && "border-mint/60")} aria-label={e.name}>
      <button type="button" aria-expanded={open} className="flex min-h-12 w-full items-center gap-3 text-left" onClick={() => onOpen(!open)}>
        <span className={cx("flex size-9 flex-none items-center justify-center rounded-lg font-pixel text-lg", all ? "bg-mint text-night" : "bg-raised text-main")}>{all ? <Check size={20} strokeWidth={3} /> : i + 1}</span>
        <span className="min-w-0 flex-1"><span className="block font-extrabold">{e.name}</span><span className="block text-sm text-dim">{doneCount}/{e.sets.length} sets, target {repRange(e.target, e.tracking)}</span></span>
        {prCount > 0 && <span className="flex flex-none items-center gap-1 text-sm font-bold text-sun"><Icon name="star" size={18} /> PR</span>}
        <ChevronDown className={cx("flex-none text-dim transition-transform", open && "rotate-180")} />
      </button>
      {open && (
        <div className="mt-2 space-y-3">
          <div className="flex items-start gap-3">
            <button type="button" aria-label={`How to do ${e.name}`} className="relative w-28 flex-none overflow-hidden rounded-xl border-2 border-line bg-[#171120]" onClick={() => setInfo(true)}>
              {ex?.demo ? <DemoCanvas demo={ex.demo} name={e.name} className="w-full" /> : <span className="flex aspect-[4/3] items-center justify-center text-sm text-dim">How to</span>}
              <Info size={16} className="absolute top-1.5 right-1.5 text-dim" />
            </button>
            <div className="min-w-0 flex-1 text-sm">
              <p className="text-dim capitalize">{ex ? [ex.primary, ...ex.secondary].join(", ") : ""}</p>
              <p className="mt-1 font-bold">Last time{last ? `, ${midDay(last.date)}` : ""}</p>
              {last ? <p className="text-dim">{last.sets.map((x) => setText(x, e.tracking, unit)).join(", ")}{weighted ? ` (${unit})` : ""}</p> : <p className="text-dim">{weighted ? "First time! Pick a weight that feels manageable." : "First time! Stop while it still feels tidy."}</p>}
              {best && <p className="mt-1"><b className="text-sun">Your best:</b> <span className="text-dim">{weighted && best.set.weight ? `${fromKg(best.set.weight, unit)} ${unit} × ${best.set.reps}` : setText({ ...best.set, weight: null }, e.tracking, unit)}, {shortDay(best.date)}</span></p>}
            </div>
            <IconBtn label={`Options for ${e.name}`} className="-mt-1 -mr-1" onClick={() => setMenu(true)}><MoreHorizontal /></IconBtn>
          </div>
          {e.planNote && <p className="rounded-lg bg-raised px-3 py-2 text-sm">{e.planNote}</p>}
          {e.swappedFrom && <p className="text-sm text-dim">Swapped in for {e.swappedFrom}</p>}
          {reminder && !doneCount && <CoachBox mood="wink" size={52} message="You asked me to remind you: you were ready to try a bit more here. Only if it feels right today!" onDismiss={() => void db.insights.update(reminder.id, { status: "dismissed" })} />}
          <div>
            <div className={cx("grid items-center gap-1.5 px-0.5 text-center text-xs font-bold text-dim", cols)}><span>Set</span><span>Last</span>{weighted && <span>{unit}</span>}<span>{e.tracking === "time" ? "Seconds" : "Reps"}</span><span>Done</span></div>
            {e.sets.map((x, n) => {
              const h = hint(n), old = last?.sets[n];
              return (
                <div key={x.id} className={cx("mt-1.5 rounded-xl p-0.5", x.done && "bg-mint/10")}><div className={cx("grid items-center gap-1.5", cols)}>
                  <button type="button" aria-label={`Options for set ${n + 1}`} className="min-h-12 rounded-lg font-pixel text-lg text-main underline decoration-dotted underline-offset-4" onClick={() => setSetMenuFor(x.id)}>{x.warmup ? "W" : n + 1 - e.sets.slice(0, n).filter((q) => q.warmup).length}</button>
                  <span className="truncate text-center text-sm text-dim">{old ? setText(old, e.tracking, unit) : "–"}</span>
                  {weighted && <NumInput aria-label={`Set ${n + 1} weight in ${unit}`} className={cx("min-h-12 px-1 text-center text-lg! font-bold", missing === `w${x.id}` && "border-rose")} value={x.weight === null ? null : fromKg(x.weight, unit)} placeholder={h.weight === null ? "" : String(fromKg(h.weight, unit))} onChange={(v) => void editSet(x.id, { weight: v === null ? null : toKg(v, unit) })} />}
                  <NumInput whole aria-label={`Set ${n + 1} ${e.tracking === "time" ? "seconds" : "reps"}`} className={cx("min-h-12 px-1 text-center text-lg! font-bold", missing === `r${x.id}` && "border-rose")} value={x.reps} placeholder={h.reps === null ? "" : String(h.reps)} onChange={(v) => void editSet(x.id, { reps: v })} />
                  <button type="button" aria-pressed={x.done} aria-label={`Set ${n + 1} ${x.done ? "done. Tap to undo" : "complete"}`} onClick={() => void tick(x, n)} className={cx("flex h-12 items-center justify-center rounded-xl border-2", x.done ? "pop border-mint bg-mint text-night" : "border-line bg-raised text-dim")}><Check size={24} strokeWidth={3} /></button>
                </div>{records.has(x.id) && <p className="flex items-center gap-1.5 px-2 py-1 text-sm font-bold text-sun"><Icon name="star" size={16} /> New PR: {recordText(records.get(x.id)!, unit)}</p>}</div>
              );
            })}
          </div>
          <div className="flex gap-2"><Btn look="soft" className="flex-1 px-2 text-sm" onClick={onSwap}><Repeat2 size={16} /> Swap</Btn><Btn look="soft" className="flex-1 px-2 text-sm" onClick={() => void edit((x) => { x.sets.push(blankSet(x.target.weight)); })}><Plus size={16} /> Add set</Btn><Btn look="soft" className="flex-1 px-2 text-sm" onClick={() => { unlockSound(rest.sound); startRest(e.target.restSec || 60, e.name); }}>Rest {e.target.restSec || 60}s</Btn></div>
          {e.note !== undefined && <SaveText value={e.note} placeholder="Note for today" onSave={(note) => edit((x) => { x.note = note; })} />}
        </div>
      )}
      <Sheet open={menu} onClose={() => setMenu(false)} title={e.name}>
        <div><p className="mb-1 text-sm font-bold text-dim">Rest between sets</p><Stepper label="rest" min={0} max={600} step={15} value={e.target.restSec} onChange={(v) => void edit((x) => { x.target.restSec = v; })} show={(v) => `${v}s`} /></div>
        <div className="grid grid-cols-2 gap-2">
          <Btn look="soft" className="col-span-2" onClick={() => { setMenu(false); void edit((x) => { x.note ??= ""; }); }}>Add a note</Btn>
          <Btn look="soft" disabled={i === 0} onClick={() => void editSession(sid, (s: Session) => { s.exercises = move(s.exercises, i, i - 1); })}><ArrowUp size={18} /> Move up</Btn>
          <Btn look="soft" disabled={i === count - 1} onClick={() => void editSession(sid, (s: Session) => { s.exercises = move(s.exercises, i, i + 1); })}><ArrowDown size={18} /> Move down</Btn>
        </div>
        <Btn look="danger" className="w-full" onClick={() => { setMenu(false); void editSession(sid, (s) => { s.exercises = s.exercises.filter((q) => q.id !== e.id); }); toast("Exercise removed", () => void editSession(sid, (s) => { s.exercises.splice(i, 0, e); })); }}><Trash2 size={18} /> Remove from workout</Btn>
        <p className="text-sm text-dim">These changes are only for today. Your saved workout stays the same.</p>
      </Sheet>
      <Sheet open={setMenuFor !== null} onClose={() => setSetMenuFor(null)} title="Set options">
        {e.sets.filter((q) => q.id === setMenuFor).map((q) => <div key={q.id} className="space-y-3">
          <Toggle label="Warm-up set" hint="Warm-ups are not counted in volume or records" on={!!q.warmup} onChange={(warmup) => void editSet(q.id, { warmup })} />
          <Btn look="danger" className="w-full" onClick={() => { setSetMenuFor(null); void edit((x) => { x.sets = x.sets.filter((y) => y.id !== q.id); }); }}><Trash2 size={18} /> Delete set</Btn>
        </div>)}
      </Sheet>
      <Sheet open={info} onClose={() => setInfo(false)} title={e.name}>{ex && <HowTo ex={ex} />}</Sheet>
    </section>
  );
});

/** Demonstration, instructions and common mistakes. Falls back gently when there is no animation. */
export function HowTo({ ex }: { ex: Exercise }) {
  const extra = useLiveQuery(async () => (await db.exerciseExtras.get(ex.id)) ?? null, [ex.id]);
  return (
    <div className="space-y-4">
      {ex.demo ? <div className="overflow-hidden rounded-2xl border-2 border-line bg-[#171120]"><DemoCanvas demo={ex.demo} name={ex.name} className="mx-auto w-full max-w-80" /></div> : <p className="rounded-2xl border-2 border-dashed border-line p-6 text-center text-dim">No animation for this one yet.</p>}
      <WatchVideo ex={ex} mine={safeUrl(extra?.videoUrl)} />
      {ex.instructions.length > 0 && <div><h3 className="mb-2 text-lg">How to do it</h3><ol className="space-y-2">{ex.instructions.map((t, n) => <li key={n} className="flex gap-3"><span className="flex size-6 flex-none items-center justify-center rounded bg-main font-pixel text-night">{n + 1}</span><span>{t}</span></li>)}</ol></div>}
      {ex.mistakes.length > 0 && <div><h3 className="mb-2 text-lg">Watch out for</h3><ul className="list-disc space-y-1 pl-5 text-dim">{ex.mistakes.map((t) => <li key={t}>{t}</li>)}</ul></div>}
      <p className="text-sm text-dim">The animation shows the general movement. Stop if something hurts.</p>
    </div>
  );
}

/** Your own saved link comes first, then our looked-up video with its creator's name, then a search. */
function WatchVideo({ ex, mine }: { ex: Exercise; mine: string | null }) {
  const found = videoFor(ex.id);
  const search = `https://www.youtube.com/results?search_query=${encodeURIComponent(`${ex.name} how to form`)}`;
  const url = mine ?? found?.url;
  if (!url) return <a className="btn btn-soft w-full" href={search} target="_blank" rel="noopener noreferrer"><Play size={18} />Search for a video on YouTube</a>;
  return (
    <div>
      <h3 className="mb-2 text-lg">{mine ? "My saved video" : "Watch how it's done"}</h3>
      <VideoBox key={url} url={url} credit={!mine && found && <p className="text-sm text-dim">“{found.title}” by <b className="text-ink">{found.creator}</b>. <a className="underline" href={search} target="_blank" rel="noopener noreferrer">Find a different one</a></p>} />
    </div>
  );
}
