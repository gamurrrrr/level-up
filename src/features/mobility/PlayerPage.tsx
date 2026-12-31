/** Plays a mobility routine step by step, with a countdown for each stretch. */
import { useEffect, useMemo, useRef, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { useLiveQuery } from "dexie-react-hooks";
import { Pause, Play, SkipBack, SkipForward, X } from "lucide-react";
import { db } from "@/database/db";
import { useExercises, useNow, useSettings } from "@/hooks/data";
import { useKeepAwake } from "@/hooks/device";
import { Bar, Btn, Card, Confirm, IconBtn, LinkBtn } from "@/components/ui";
import { CoachSprite, DemoCanvas } from "@/pixel/Px";
import { Confetti } from "@/components/Party";
import type { QuestRef } from "@/types/schema";
import { clock, toDay } from "@/utils/dates";
import { playTune, unlockSound } from "@/utils/sound";
import { plural, uid } from "@/utils/misc";
import { GAP, getRoutine, stepsFor, type Step } from "./routines";

export function PlayerPage() {
  const { id = "" } = useParams();
  const { byId } = useExercises();
  const routine = useLiveQuery(async () => (await getRoutine(id)) ?? null, [id]);
  // Freeze the steps once loaded, so nothing shifts in the middle.
  const steps = useMemo(() => (routine ? stepsFor(routine, byId) : null), [routine, byId]);
  if (routine === undefined) return null;
  if (!routine || !steps?.length) return <div className="space-y-4 py-20 text-center"><p>This routine has no stretches yet.</p><LinkBtn to="/mobility">Back</LinkBtn></div>;
  return <Player name={routine.name} routineId={routine.id} steps={steps} />;
}

/** "from" is when the current part began. While paused we remember how much time had passed instead. */
interface Clock { i: number; ready: boolean; from: number; paused: number | null }
/**
 * "run" is for walk and run intervals: no pause to get ready, and if the phone was locked it catches up with the real time.
 * "quest" marks the session as part of a Side Quest.
 */
export function Player({ name, routineId, steps, quest, run, back = "/mobility" }: { name: string; routineId?: string; steps: Step[]; quest?: QuestRef; run?: boolean; back?: string }) {
  const gap = run ? 0 : GAP;
  const nav = useNavigate();
  const { rest, keepAwake } = useSettings();
  const [started] = useState(Date.now);
  const [c, setC] = useState<Clock>({ i: 0, ready: !run, from: Date.now(), paused: null });
  const [done, setDone] = useState<Set<number>>(() => new Set());
  const [end, setEnd] = useState<{ seconds: number; done: number } | null>(null);
  const [leaving, setLeaving] = useState(false);
  const spent = useRef(0); // seconds really spent stretching
  const saving = useRef(false);
  const now = useNow(!end && c.paused === null, 200);
  useKeepAwake(keepAwake && !end);
  const step = steps[c.i];
  const length = c.ready ? gap : step.seconds;
  const passed = c.paused ?? Math.max(0, (now - c.from) / 1000);
  const left = Math.max(0, length - passed);

  const finish = async (finished: Set<number>) => {
    if (saving.current) return;
    saving.current = true;
    const seconds = Math.round(spent.current);
    if (finished.size) await db.mobilitySessions.add({ id: uid(), ...(routineId ? { routineId } : {}), ...(quest ? { quest } : {}), ...(run ? { kind: "run" as const } : {}), name, date: toDay(started), startedAt: started, seconds, done: finished.size, total: steps.length });
    if (!finished.size) return nav(back, { replace: true });
    if (rest.sound) playTune("win");
    setLeaving(false);
    setEnd({ seconds, done: finished.size });
  };
  const goTo = (i: number, completed?: boolean, from = Date.now()) => {
    if (!c.ready) spent.current += Math.min(passed, step.seconds);
    const nowDone = completed ? new Set(done).add(c.i) : done;
    if (completed) setDone(nowDone);
    if (i >= steps.length) return void finish(nowDone);
    setC({ i: Math.max(0, i), ready: !run, from, paused: null });
  };
  useEffect(() => {
    if (end || c.paused !== null || left > 0) return;
    if (c.ready) { if (rest.sound) playTune("tick"); setC({ ...c, ready: false, from: Date.now() }); }
    else { if (rest.sound) playTune("rest"); goTo(c.i + 1, true, run ? c.from + length * 1000 : undefined); }
  }, [left <= 0, c, end]);

  if (end) return (
    <div className="space-y-5 pt-16 text-center"><Confetti /><div className="flex justify-center"><CoachSprite mood="cheer" size={120} /></div><h1 className="text-3xl">{run ? "Great run!" : quest ? "Session done!" : "Nice stretch!"}</h1><p className="text-dim">{name}</p><Card><p className="font-pixel text-3xl">{clock(end.seconds)}</p><p className="text-sm text-dim">{end.done} of {plural(steps.length, "step")} finished</p></Card><LinkBtn to={back} className="w-full">{quest ? "Back to my quest" : "Done"}</LinkBtn></div>
  );
  const next = steps[c.i + 1];
  const toggle = () => { unlockSound(rest.sound); setC(c.paused === null ? { ...c, paused: passed } : { ...c, from: Date.now() - c.paused * 1000, paused: null }); };
  return (
    <div className="flex min-h-[calc(100dvh-60px)] flex-col" onPointerDown={() => unlockSound(rest.sound)}>
      <div className="flex items-center gap-2"><IconBtn label="Leave" className="-ml-2" onClick={() => { setC({ ...c, paused: passed }); setLeaving(true); }}><X /></IconBtn><p className="min-w-0 flex-1 truncate font-bold">{name}</p><span className="text-sm text-dim">{c.i + 1} of {steps.length}</span></div>
      <Bar label="Routine progress" value={c.i} max={steps.length} blocks={steps.length} />
      <DemoCanvas demo={step.exercise.demo} name={step.exercise.name} className="mt-4 w-full rounded-2xl border-2 border-line bg-[#171120]" />
      <div className="mt-4 text-center">
        <p className="font-bold text-pop">{c.ready ? "Get ready" : step.side ?? (run ? step.exercise.id === "easy-run" ? "Run" : "Walk" : quest ? "Go" : "Hold")}{c.ready && step.side ? `: ${step.side.toLowerCase()}` : ""}</p>
        <h1 className="text-2xl">{run ? step.note ?? step.exercise.name : step.exercise.name}</h1>
        {step.note && !run && <p className="mt-1 text-sm">{step.note}</p>}
        <p role="timer" className="my-3 font-pixel text-7xl leading-none tabular-nums">{clock(Math.ceil(left))}</p>
        <Bar label="Time left" value={left} max={length} blocks={24} color={c.ready ? "var(--color-peach)" : "var(--color-mint)"} />
      </div>
      <ul className="mt-4 flex-1 list-disc space-y-1 pl-5 text-sm text-dim">{step.exercise.instructions.map((x, i) => <li key={i}>{x}</li>)}</ul>
      <div className="mt-4 flex items-center justify-center gap-3"><IconBtn label="Previous" className="size-14 border-2 border-line" disabled={!c.i} onClick={() => goTo(c.i - 1)}><SkipBack /></IconBtn><Btn className="h-16 min-w-32 text-lg" onClick={toggle}>{c.paused === null ? <><Pause /> Pause</> : <><Play /> Go on</>}</Btn><IconBtn label="Skip" className="size-14 border-2 border-line" onClick={() => goTo(c.i + 1)}><SkipForward /></IconBtn></div>
      <p className="mt-4 text-center text-sm text-dim">{next ? `Next: ${run ? `${next.note}, ${clock(next.seconds)}` : next.exercise.name}${next.side ? `, ${next.side.toLowerCase()}` : ""}` : "Last one!"}</p>
      <Confirm open={leaving} title="Stop here?" text={done.size ? `Your ${plural(done.size, "finished step")} will be saved.` : "Nothing is finished yet, so nothing will be saved."} yes={done.size ? "Stop and save" : "Stop"} onClose={() => { setLeaving(false); }} onYes={() => { if (!c.ready) spent.current += Math.min(passed, step.seconds); void finish(done); }} />
    </div>
  );
}
