/** One Side Quest: what it is, this week's sessions, the map of stages, and your check-ins. */
import { useState } from "react";
import { Navigate, useNavigate, useParams } from "react-router-dom";
import { useLiveQuery } from "dexie-react-hooks";
import { Check, Play, SlidersHorizontal, Trash2 } from "lucide-react";
import { db } from "@/database/db";
import type { Exercise, QuestRun } from "@/types/schema";
import { useActiveSession, useExercises, useSettings } from "@/hooks/data";
import { Bar, Big, Btn, Card, CardHead, Confirm, DayPicker, Field, IconBtn, LinkBtn, List, Note, NumInput, PageHead, Row, Sheet, Stepper } from "@/components/ui";
import { CoachSprite, Icon } from "@/pixel/Px";
import { describeDays, midDay, niceDay, toDay } from "@/utils/dates";
import { cx, fromKg, num, plural, toKg, uid } from "@/utils/misc";
import { toast, useUi } from "@/store/ui";
import { Thumb } from "../workouts/ExercisePicker";
import { HowTo } from "../workouts/LivePage";
import { repRange } from "../workouts/logic";
import { deleteRun, saveRun, startQuestWorkout, startRun } from "./actions";
import { useQuests, type QuestState } from "./data";
import { checkStory, moveTo, sessionMinutes, stageStart, totalWeeks, weekInfo, type QuestStep } from "./logic";
import { SAFE, type QuestDef, type QuestSession } from "./plans";

export function QuestPage() {
  const { id = "" } = useParams();
  const q = useQuests();
  if (!q) return null;
  const def = q.defs.find((d) => d.id === id);
  if (!def) return <Navigate to="/workouts/quests" replace />;
  const open = q.open.find((o) => o.def.id === id);
  const past = q.finished.filter((f) => f.def.id === id).map((f) => f.run);
  return (
    <div className="space-y-4">
      <PageHead back="/workouts/quests" title={def.name} sub={`Goal: ${def.goal}`} />
      {open ? <Running q={open} /> : <About def={def} past={past} others={q.open.filter((o) => o.run.status === "active").length} />}
    </div>
  );
}

// ---------- Before you start ----------
function About({ def, past, others }: { def: QuestDef; past: QuestRun[]; others: number }) {
  const [starting, setStarting] = useState(false);
  const [removing, setRemoving] = useState(false);
  const nav = useNavigate();
  const done = past.at(-1);
  return (
    <>
      {done && <Card className="border-sun/60"><div className="flex items-center gap-3"><Icon name="trophy" size={40} /><div><p className="font-bold">{done.reached ? "You reached this goal!" : "You finished this quest!"}</p><p className="text-sm text-dim">{done.finishedOn && `${niceDay(done.finishedOn)}. `}You can go again whenever you like.</p></div></div></Card>}
      <Card>
        <div className="flex items-center gap-4"><span className="flex size-20 flex-none items-center justify-center rounded-xl bg-[#171120]"><Icon name={def.icon} size={56} /></span><div className="grid flex-1 gap-1 text-sm"><p><b>{plural(totalWeeks(def), "week")}</b>, or longer if you like</p><p>{def.perWeek}</p></div></div>
        <p className="mt-4">{def.about}</p>
        {def.needs && <p className="mt-3 text-sm"><b>You need:</b> {def.needs}</p>}
      </Card>
      <Btn className="w-full" onClick={() => setStarting(true)}><Play size={18} /> Start this quest</Btn>
      {def.careful && <Note tone="warn">{def.careful}</Note>}
      <StageMap def={def} />
      <p className="px-1 text-sm text-dim">{SAFE}{def.source ? ` ${def.source}` : ""}</p>
      {def.own && <Btn look="ghost" className="w-full text-rose" onClick={() => setRemoving(true)}><Trash2 size={16} /> Delete this quest</Btn>}
      <Confirm open={removing} onClose={() => setRemoving(false)} title="Delete this quest?" text="The plan is removed. Workouts and routines you logged stay in your history." yes="Delete" danger onYes={() => { void db.questPlans.delete(def.id); nav("/workouts/quests", { replace: true }); }} />
      <Sheet open={starting} onClose={() => setStarting(false)} title={`Start ${def.name}`}>{starting && <StartForm def={def} others={others} onDone={() => setStarting(false)} />}</Sheet>
    </>
  );
}
function StartForm({ def, others, onDone }: { def: QuestDef; others: number; onDone: () => void }) {
  const [days, setDays] = useState(def.days);
  const [stage, setStage] = useState(0);
  return (
    <>
      {others >= 2 && <Note>You already have {others} quests going. One or two at a time leaves more room for rest, but it is up to you.</Note>}
      <div><p className="mb-2 font-bold">Which days suit you?</p><DayPicker value={days} onChange={setDays} /><p className="mt-2 text-sm text-dim">Home reminds you on these days. You can do a session on any day.</p></div>
      {def.stages.length > 1 && <div><p className="mb-2 font-bold">Where do you want to start?</p><div className="space-y-2">{def.stages.map((s, i) => <button key={s.name} type="button" aria-pressed={stage === i} onClick={() => setStage(i)} className={cx("block w-full rounded-xl border-2 p-3 text-left", stage === i ? "border-main bg-raised" : "border-line")}><span className="font-bold">{i + 1}. {s.name}{i === 0 && <span className="font-normal text-dim"> (best if you're new)</span>}</span><span className="block text-sm text-dim">{i ? `Pick this if: ${def.stages[i - 1].ready[0].toLowerCase()}` : s.aim}</span></button>)}</div></div>}
      <Btn className="w-full" onClick={async () => { await startRun(def, days, stageStart(def, stage)); onDone(); useUi.getState().celebrate({ title: "Quest accepted!", text: def.goal, icon: def.icon }); }}>Let's go</Btn>
    </>
  );
}

// ---------- While you are on it ----------
function Running({ q }: { q: QuestState }) {
  const { def, run, logs, now } = q;
  const { byId } = useExercises();
  const [look, setLook] = useState<QuestStep | null>(null);
  const [options, setOptions] = useState(false);
  const [ending, setEnding] = useState(false);
  const { stage, inStage } = now.info;
  const weeks = totalWeeks(def), stageOver = inStage === stage.weeks - 1;
  const go = (week: number) => void saveRun(moveTo(run, week, logs));
  if (run.status === "paused") return (
    <><Card><div className="flex items-center gap-3"><CoachSprite mood="rest" size={64} /><div><p className="font-bold">Quest paused</p><p className="text-sm text-dim">You're on week {run.week + 1} of {weeks}. After a long break, going back a week or two is a smart move.</p></div></div>
      <Btn className="mt-4 w-full" onClick={() => void saveRun({ ...run, status: "active" })}>Carry on</Btn><Btn look="ghost" className="mt-1 w-full" onClick={() => setOptions(true)}>Quest options</Btn></Card>
      <Options q={q} open={options} onClose={() => setOptions(false)} onEnd={() => setEnding(true)} /><Ending q={q} open={ending} onClose={() => setEnding(false)} /></>
  );
  return (
    <>
      <Card>
        <CardHead icon={def.icon} title={`Week ${run.week + 1} of ${weeks}`} right={<IconBtn label="Quest options" className="-my-2 -mr-2" onClick={() => setOptions(true)}><SlidersHorizontal size={20} /></IconBtn>} />
        <p className="font-bold">{stage.name}</p><p className="mb-3 text-sm text-dim">{stage.aim}</p>
        <Bar label="Quest progress" value={run.week + (now.weekDone ? 1 : 0)} max={weeks} blocks={weeks} color="var(--pop)" />
        <div className="mt-4 space-y-2">{now.steps.map((s) => {
          const min = sessionMinutes(s.session, byId), next = now.next?.index === s.index;
          return (
            <button key={s.index} type="button" onClick={() => setLook(s)} className={cx("flex min-h-16 w-full items-center gap-3 rounded-xl border-2 px-3 py-2 text-left", next ? "border-main bg-raised" : "border-transparent bg-raised/50")}>
              <span className={cx("flex size-9 flex-none items-center justify-center rounded-lg font-pixel text-lg", s.state === "done" ? "bg-mint text-night" : "bg-[#171120] text-main")}>{s.state === "done" ? <Check size={20} strokeWidth={3} aria-label="Done" /> : s.index + 1}</span>
              <span className="min-w-0 flex-1"><span className="block font-bold">{s.session.name}</span><span className="block text-xs text-dim">{[s.state === "done" ? "Done" : s.state === "part" && "Partly done", s.session.optional && "Optional", min && `about ${min} min`].filter(Boolean).join(", ")}</span></span>
              <span className={cx("font-bold", next ? "text-main" : "text-dim")}>{s.state === "done" ? "Look" : next ? "Start" : "Open"}</span>
            </button>
          );
        })}</div>
        {!now.weekDone && <p className="mt-3 text-xs text-dim">{run.days.length ? `Your days: ${describeDays(run.days)}. ` : ""}No rush. The week waits for you. Try to leave a rest day between hard sessions.</p>}
      </Card>
      {now.weekDone && (
        <Card className="border-mint/60">
          <div className="flex items-center gap-3"><CoachSprite mood="cheer" size={64} /><div><p className="font-pixel text-xl">Week {run.week + 1} done!</p><p className="text-sm text-dim">{now.last ? "That was the last week. Look how far you came!" : stageOver ? `You reached the end of "${stage.name}".` : "Nice and steady. Ready for the next one?"}</p></div></div>
          {stageOver && stage.ready.length > 0 && <div className="mt-3"><p className="text-sm font-bold">{now.last ? "Signs you got there:" : "You're ready to move on if:"}</p><ul className="mt-1 list-disc space-y-1 pl-5 text-sm">{stage.ready.map((r) => <li key={r}>{r}</li>)}</ul><p className="mt-2 text-sm text-dim">Not yet? Repeating is normal, and it works.</p></div>}
          <div className="mt-4 space-y-2">{now.last ? <Btn className="w-full" onClick={() => setEnding(true)}>Finish the quest</Btn> : <Btn className="w-full" onClick={() => go(run.week + 1)}>Go to week {run.week + 2}</Btn>}
            <Btn look="soft" className="w-full" onClick={() => go(run.week)}>Do week {run.week + 1} again</Btn>
            {stageOver && stage.weeks > 1 && <Btn look="soft" className="w-full" onClick={() => go(now.info.first)}>Repeat this whole stage</Btn>}</div>
        </Card>
      )}
      {def.check && <CheckIn def={def} run={run} />}
      <StageMap def={def} run={run} weekDone={now.weekDone} />
      {logs.length > 0 && <Card><CardHead icon="book" title="Your sessions" right={<span className="chip">{logs.length}</span>} /><List>{logs.slice(0, 20).map((l) => <Row key={l.at} {...(l.link ? { to: l.link } : {})} title={l.name.replace(`${def.name}: `, "")} sub={`${niceDay(l.date)}. ${l.text}`} />)}</List></Card>}
      <p className="px-1 text-sm text-dim">{def.careful ? `${def.careful} ` : ""}{SAFE}</p>
      <Sheet open={look !== null} onClose={() => setLook(null)} title={look?.session.name ?? ""}>{look && <SessionSheet q={q} step={look} />}</Sheet>
      <Options q={q} open={options} onClose={() => setOptions(false)} onEnd={() => setEnding(true)} />
      <Ending q={q} open={ending} onClose={() => setEnding(false)} />
    </>
  );
}

/** Shows what is in a session, and starts it. */
function SessionSheet({ q: { def, run }, step }: { q: QuestState; step: QuestStep }) {
  const s = step.session;
  const { byId } = useExercises();
  const nav = useNavigate();
  const active = useActiveSession();
  const [how, setHow] = useState<Exercise | null>(null);
  const logged = s.kind === "sets" || s.kind === "workout";
  const min = sessionMinutes(s, byId);
  const start = async () => {
    if (!logged) return nav(`/quests/${def.id}/play/${step.index}`);
    if (await startQuestWorkout(def, run, step.index, s)) nav("/session"); else toast("That workout was deleted");
  };
  return (
    <>
      <p className="text-sm text-dim">{min ? `About ${min} min. ` : ""}{logged ? "You log your sets as you go." : s.kind === "run" ? "The app beeps when it's time to switch. Keep this screen open during the run, because it can't beep while your phone is locked." : "Follow along with the timer."}{step.state === "done" ? " You already did this one this week." : ""}</p>
      {logged && active ? <><Note>You have a workout running: {active.name}. Finish it first.</Note><LinkBtn to="/session" className="w-full">Open it</LinkBtn></> : <Btn className="w-full" onClick={() => void start()}><Play size={18} /> {step.state === "done" ? "Do it again" : "Start"}</Btn>}
      <Contents s={s} byId={byId} onHow={setHow} />
      <Sheet open={how !== null} onClose={() => setHow(null)} title={how?.name ?? ""}>{how && <HowTo ex={how} />}</Sheet>
    </>
  );
}
const minSec = (s: number) => (s < 60 ? `${s} s` : `${num(s / 60, 1)} min`);
function Contents({ s, byId, onHow }: { s: QuestSession; byId: Map<string, Exercise>; onHow: (e: Exercise) => void }) {
  if (s.kind === "workout" || s.kind === "routine") return <p className="text-sm text-dim">This is one of your own {s.kind === "workout" ? "workouts" : "routines"}.</p>;
  const rows = s.kind === "sets" ? s.items.map(([id, sets, a, b, , note]) => { const ex = byId.get(id); return { ex, sub: `${plural(sets, "set")} of ${repRange({ repMin: a, repMax: b }, ex?.tracking ?? "reps")}`, note }; })
    : s.items.map(([id, sec, note]) => { const ex = byId.get(id); return { ex, sub: `${minSec(sec)}${ex?.perSide ? " each side" : ""}`, note }; });
  return <List>{rows.map(({ ex, sub, note }, i) => ex && <Row key={i} left={<Thumb ex={ex} />} title={ex.name} sub={<>{sub}{note && <span className="block text-xs">{note}</span>}</>} onClick={() => onHow(ex)} />)}</List>;
}

function StageMap({ def, run, weekDone }: { def: QuestDef; run?: QuestRun; weekDone?: boolean }) {
  const { byId } = useExercises();
  const [peek, setPeek] = useState<number | null>(null);
  const [how, setHow] = useState<Exercise | null>(null);
  const info = peek === null ? null : weekInfo(def, peek);
  return (
    <Card>
      <CardHead icon="quest" title="Quest map" />
      <ol className="space-y-4">{def.stages.map((s, i) => {
        const first = stageStart(def, i);
        return (
          <li key={s.name}><p className="font-bold">{i + 1}. {s.name}</p><p className="text-sm text-dim">{s.aim}</p>
            <div className="mt-2 flex flex-wrap gap-1.5">{Array.from({ length: s.weeks }, (_, n) => { const w = first + n, here = run?.week === w, done = !!run && (w < run.week || (here && weekDone)); return <button key={w} type="button" aria-label={`Look at week ${w + 1}${here ? ", you are here" : ""}`} onClick={() => setPeek(w)} className={cx("size-11 rounded-lg border-2 font-pixel text-lg", done ? "border-mint bg-mint/20 text-mint" : here ? "border-pop bg-pop text-night" : "border-line bg-raised text-dim")}>{w + 1}</button>; })}</div>
          </li>
        );
      })}</ol>
      <p className="mt-3 text-xs text-dim">Tap a week to peek inside.</p>
      <Sheet open={info !== null} onClose={() => setPeek(null)} title={`Week ${(peek ?? 0) + 1}`}>{info && <>{info.sessions.map((x, i) => <div key={i}><h3 className="text-lg">{x.name}{x.optional && <span className="text-sm text-dim"> (optional)</span>}</h3><Contents s={x} byId={byId} onHow={setHow} /></div>)}<Sheet open={how !== null} onClose={() => setHow(null)} title={how?.name ?? ""}>{how && <HowTo ex={how} />}</Sheet></>}</Sheet>
    </Card>
  );
}

function CheckIn({ def, run }: { def: QuestDef; run: QuestRun }) {
  const { unit } = useSettings();
  const c = def.check!;
  const checks = useLiveQuery(() => db.questChecks.where("runId").equals(run.id).toArray(), [run.id]);
  const [open, setOpen] = useState(false);
  const [value, setValue] = useState<number | null>(null);
  const [note, setNote] = useState("");
  if (!checks) return null;
  const story = checkStory(checks, c.better);
  const u = c.unit === "weight" ? unit : c.unit;
  const show = (v: number) => num(c.unit === "weight" ? fromKg(v, unit) : v, 1);
  const bad = value === null || (c.unit === "of 10" && value > 10);
  return (
    <Card>
      <CardHead icon="medal" title="Check-in" right={<Btn look="soft" className="min-h-11 px-3 text-sm" onClick={() => { setValue(null); setNote(""); setOpen(true); }}>Add</Btn>} />
      <p className="font-bold">{c.label}</p>
      {story ? <div className="mt-3 grid grid-cols-3 gap-3"><Big n={show(story.first.value)} unit={u} label="Start" /><Big n={show(story.latest.value)} unit={u} label={`Latest, ${midDay(story.latest.date)}`} /><Big n={show(story.best.value)} unit={u} label="Best" /></div>
        : <p className="mt-1 text-sm text-dim">Add your starting number, then check again every 2 weeks or so. Numbers go up and down, and that's normal.</p>}
      <Sheet open={open} onClose={() => setOpen(false)} title={c.label} foot={<Btn disabled={bad} onClick={async () => { await db.questChecks.add({ id: uid(), runId: run.id, date: toDay(), value: c.unit === "weight" ? toKg(value!, unit) : value!, ...(note.trim() ? { note: note.trim() } : {}), createdAt: Date.now() }); setOpen(false); toast("Check-in saved"); }}>Save</Btn>}>
        <p className="text-sm">{c.how}</p>
        <Field label={`Your number${u ? ` (${u})` : ""}`}><NumInput value={value} onChange={setValue} /></Field>
        <Field label="Note (optional)"><input className="field" value={note} maxLength={200} onChange={(e) => setNote(e.target.value)} /></Field>
        {checks.length > 0 && <List>{[...checks].sort((a, b) => b.createdAt - a.createdAt).map((x) => <Row key={x.id} title={`${show(x.value)} ${u}`} sub={[niceDay(x.date), x.note].filter(Boolean).join(". ")} right={<IconBtn label="Delete check-in" onClick={() => { void db.questChecks.delete(x.id); toast("Check-in deleted", () => void db.questChecks.put(x)); }}><Trash2 size={18} /></IconBtn>} />)}</List>}
      </Sheet>
    </Card>
  );
}

function Options({ q: { def, run, logs }, open, onClose, onEnd }: { q: QuestState; open: boolean; onClose: () => void; onEnd: () => void }) {
  const [week, setWeek] = useState<number | null>(null);
  const [leaving, setLeaving] = useState(false);
  const w = week ?? run.week + 1;
  return (
    <>
      <Sheet open={open} onClose={() => { setWeek(null); onClose(); }} title="Quest options">
        <div><p className="mb-2 font-bold">Days to remind me</p><DayPicker value={run.days} onChange={(days) => void saveRun({ ...run, days })} /></div>
        <div><p className="mb-2 font-bold">Jump to a week</p><Stepper label="week" min={1} max={totalWeeks(def)} value={w} onChange={setWeek} show={(v) => `Week ${v}`} />{w !== run.week + 1 && <Btn look="soft" className="mt-2 w-full" onClick={async () => { await saveRun(moveTo(run, w - 1, logs)); setWeek(null); onClose(); }}>Go to week {w}</Btn>}</div>
        {run.status === "active" && <Btn look="soft" className="w-full" onClick={async () => { await saveRun({ ...run, status: "paused" }); onClose(); }}>Pause for now</Btn>}
        <Btn look="soft" className="w-full" onClick={() => { onClose(); onEnd(); }}>Finish the quest</Btn>
        <Btn look="ghost" className="w-full text-rose" onClick={() => { onClose(); setLeaving(true); }}>Leave this quest</Btn>
      </Sheet>
      <Confirm open={leaving} onClose={() => setLeaving(false)} title="Leave this quest?" text="Your place and check-ins are deleted. Workouts you logged stay in your history. If you only need a break, pause it instead." yes="Leave" danger onYes={() => void deleteRun(run.id)} />
    </>
  );
}
function Ending({ q: { def, run }, open, onClose }: { q: QuestState; open: boolean; onClose: () => void }) {
  const end = async (reached: boolean) => {
    await saveRun({ ...run, status: "finished", finishedOn: toDay(), reached });
    onClose();
    useUi.getState().celebrate({ title: reached ? "Goal reached!" : "Quest finished!", text: reached ? def.goal : "You showed up for yourself. That sticks, and you can go again any time.", icon: "trophy" });
  };
  return <Sheet open={open} onClose={onClose} title="Finish the quest"><p>Your goal was: <b>{def.goal}</b>. How did it go?</p><Btn className="w-full" onClick={() => void end(true)}>I did it!</Btn><Btn look="soft" className="w-full" onClick={() => void end(false)}>Not yet, but I'm done for now</Btn><p className="text-sm text-dim">If you want to keep working on it, close this and repeat a week or a stage instead.</p></Sheet>;
}
