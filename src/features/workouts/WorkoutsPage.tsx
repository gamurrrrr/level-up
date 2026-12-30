import { useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { useLiveQuery } from "dexie-react-hooks";
import { Play, Plus } from "lucide-react";
import { db } from "@/database/db";
import type { Program, Session, Template } from "@/types/schema";
import { useActiveProgram, useActiveSession, useDoneSessions, useSettings, useToday } from "@/hooks/data";
import { Bar, Btn, Card, CardHead, Empty, LinkBtn, List, PageHead, Row, Segments, Sheet } from "@/components/ui";
import { Icon } from "@/pixel/Px";
import { DAY_NAMES, DAY_SHORT, niceDay, clock, fromDay } from "@/utils/dates";
import { cx, plural, showVolume, uid } from "@/utils/misc";
import { CoachSpot } from "../coach/CoachBox";
import { GoalRow } from "../goals/GoalRow";
import { QuestsList } from "../quests/QuestsList";
import { EXAMPLES, addExample, startSession } from "./actions";
import { activeTime, phaseFor, programWeek, sessionSets, sessionVolume, trainingDays, weekPlan } from "./logic";
import { CustomExercise, SearchTools, Thumb, useExerciseSearch } from "./ExercisePicker";

type Tab = "plan" | "quests" | "templates" | "library" | "history";
export function WorkoutsPage() {
  const tab = (useParams().tab ?? "plan") as Tab;
  const nav = useNavigate();
  return (
    <>
      <PageHead title={tab === "quests" ? "Side Quests" : "Workouts"} />
      <Segments label="Workout sections" value={tab} onChange={(t) => nav(t === "plan" ? "/workouts" : `/workouts/${t}`, { replace: true })} options={[{ id: "plan", name: "Plan" }, { id: "quests", name: "Quests" }, { id: "templates", name: "Workouts" }, { id: "library", name: "Library" }, { id: "history", name: "History" }]} />
      <div className="mt-4 space-y-4">{tab === "quests" ? <QuestsList /> : tab === "templates" ? <Templates /> : tab === "library" ? <Library /> : tab === "history" ? <History /> : <Plan />}</div>
    </>
  );
}
export function useStart() {
  const nav = useNavigate();
  return async (opts: { template?: Template; program?: Program }) => { await startSession(opts); nav("/session"); };
}

function Plan() {
  const program = useActiveProgram();
  const others = useLiveQuery(async () => (await db.programs.toArray()).filter((p) => p.status !== "active").sort((a, b) => b.createdAt - a.createdAt), []);
  const nav = useNavigate();
  const [adding, setAdding] = useState(false);
  if (program === undefined || !others) return null;
  const blank = async () => {
    const id = uid();
    await db.programs.add({ id, name: "My program", weeks: 8, status: "draft", pausedDays: 0, createdAt: Date.now(), schedule: Array.from({ length: 7 }, () => ({ type: "rest" as const })) });
    nav(`/workouts/program/${id}`);
  };
  return (
    <>
      {program ? <WeekCard program={program} /> : (
        <Card><Empty icon="calendar" title={others.length ? "No program running" : "Let's set up your training"} action={<Btn onClick={() => setAdding(true)}><Plus size={18} /> New program</Btn>}>{others.length ? "Open one below to start it, or make a new one." : "A program says which workout to do on which day. Start from an example or build your own."}</Empty></Card>
      )}
      <CoachSpot />
      <GoalRow />
      {others.length > 0 && <Card><CardHead icon="book" title="Other programs" /><List>{others.map((p) => <Row key={p.id} to={`/workouts/program/${p.id}`} title={p.name} sub={`${{ draft: "Not started", paused: "Paused", finished: "Finished", active: "" }[p.status]}, ${plural(p.weeks, "week")}`} />)}</List></Card>}
      {(program || others.length > 0) && <Btn look="soft" className="w-full" onClick={() => setAdding(true)}><Plus size={18} /> New program</Btn>}
      <Sheet open={adding} onClose={() => setAdding(false)} title="New program">
        <Btn className="w-full" onClick={() => void blank()}>Build my own</Btn>
        <p className="font-pixel text-lg">Or start from a ready-made one</p>
        {EXAMPLES.map((x, i) => ({ x, i })).sort((a, b) => Number(!!b.x.custom) - Number(!!a.x.custom)).map(({ x, i }) => (
          <button key={x.name} type="button" className="card block w-full p-4 text-left" onClick={async () => { const p = await addExample(i); nav(`/workouts/program/${p.id}`); }}>
            <span className="flex items-start justify-between gap-2"><span className="font-pixel text-lg text-main">{x.name}</span>{x.custom && <span className="chip flex-none">Made for you</span>}</span><span className="mt-1 block text-sm text-dim">{x.description}</span>
            <span className="mt-2 block text-sm">{x.week.map((d, n) => `${DAY_SHORT[n]} ${typeof d === "number" ? x.workouts[d].name : d === "rest" ? "Rest" : "Mobility"}`).join(" · ")}</span>
          </button>
        ))}
        <p className="text-sm text-dim">You can change everything afterwards.</p>
      </Sheet>
    </>
  );
}

function WeekCard({ program }: { program: Program }) {
  const today = useToday();
  const sessions = useDoneSessions();
  const templates = useLiveQuery(async () => new Map((await db.templates.toArray()).map((t) => [t.id, t])), []);
  const routines = useLiveQuery(async () => new Map((await db.routines.toArray()).map((t) => [t.id, t])), []);
  const active = useActiveSession();
  const start = useStart();
  if (!sessions || !templates) return null;
  const week = programWeek(program, today);
  const plan = weekPlan(program, sessions, today);
  const done = plan.filter((d) => d.session).length;
  const total = trainingDays(program);
  const over = week > program.weeks, phase = phaseFor(program, Math.max(week, 1));
  return (
    <Card>
      <CardHead icon="calendar" title={program.name} right={<LinkBtn to={`/workouts/program/${program.id}`} look="ghost" className="text-sm">Edit</LinkBtn>} />
      <p className="mb-2 text-sm text-dim">{week < 1 ? `Starts ${niceDay(program.startDate!, today)}` : over ? `You finished all ${program.weeks} weeks! Finish the program or keep going.` : `Week ${week} of ${program.weeks}, ${done} of ${plural(total, "workout")} done`}</p>
      {phase && <p className="mb-3 rounded-xl bg-raised px-3 py-2 text-sm"><b className="text-main">{phase.title}.</b> {phase.text}</p>}
      <Bar label="Workouts done this week" value={done} max={total} blocks={Math.max(total, 1)} />
      <div className="mt-3 space-y-2">
        {plan.map(({ date, day, state, session }, i) => {
          const t = day.templateId ? templates.get(day.templateId) : undefined;
          const now = date === today;
          const can = day.type === "workout" && t && state !== "done" && week >= 1 && !active;
          const label = day.type === "rest" ? "Rest day" : day.type === "mobility" ? routines?.get(day.routineId ?? "")?.name ?? "Mobility" : t?.name ?? "Workout was deleted";
          return (
            <div key={i} className={cx("flex min-h-14 items-center gap-3 rounded-xl border-2 px-3 py-1.5", now ? "border-main bg-raised" : "border-transparent bg-raised/50")}>
              <span className={cx("w-9 flex-none font-pixel", now ? "text-main" : "text-dim")}><span className="sr-only">{DAY_NAMES[i]}</span><span aria-hidden>{DAY_SHORT[i]}</span></span>
              <span className="min-w-0 flex-1"><span className={cx("block font-bold", day.type === "rest" && "text-dim")}>{label}</span><span className="block text-xs text-dim">{state === "done" ? "Done!" : [now && "Today", day.optional && "Optional", day.type === "workout" && t && plural(t.exercises.length, "exercise")].filter(Boolean).join(", ")}</span></span>
              {state === "done" ? <LinkBtn to={`/workouts/summary/${session!.id}`} look="ghost" className="px-1"><Icon name="check" size={26} label="Done, see summary" /></LinkBtn>
                : can ? <Btn look={now ? "main" : "soft"} className="min-h-11 px-3 text-sm" aria-label={`Start ${t.name}, ${DAY_NAMES[i]}`} onClick={() => void start({ template: t, program })}><Play size={16} /> Start</Btn>
                : day.type === "rest" ? <Icon name="moon" size={22} className="mr-2 opacity-70" /> : day.type === "mobility" ? <LinkBtn to={day.routineId ? `/mobility/routine/${day.routineId}` : "/mobility"} look="soft" className="min-h-11 px-3 text-sm">Open</LinkBtn> : null}
            </div>
          );
        })}
      </div>
      <p className="mt-3 text-xs text-dim">You can start any day's workout whenever it suits you.</p>
      <LinkBtn to={`/workouts/program/${program.id}?options=1`} look="ghost" className="mt-1 w-full text-sm">Pause, restart or finish this program</LinkBtn>
    </Card>
  );
}

function Templates() {
  const list = useLiveQuery(async () => (await db.templates.toArray()).sort((a, b) => b.updatedAt - a.updatedAt), []);
  const start = useStart();
  const nav = useNavigate();
  const add = async () => { const now = Date.now(), id = uid(); await db.templates.add({ id, name: "New workout", exercises: [], createdAt: now, updatedAt: now }); nav(`/workouts/template/${id}`); };
  if (!list) return null;
  return (
    <>
      {list.map((t) => (
        <Card key={t.id}>
          <CardHead title={t.name} right={<LinkBtn to={`/workouts/template/${t.id}`} look="ghost" className="text-sm">Edit</LinkBtn>} />
          <p className="text-sm text-dim">{t.exercises.length ? `${plural(t.exercises.length, "exercise")}, ${plural(t.exercises.reduce((n, e) => n + e.sets, 0), "set")}` : "No exercises yet"}</p>
          <Btn look="soft" className="mt-3 w-full" disabled={!t.exercises.length} onClick={() => void start({ template: t })}><Play size={16} /> Start</Btn>
        </Card>
      ))}
      {!list.length && <Card><Empty icon="dumbbell" title="No workouts yet">Make a workout once, then reuse it in any program.</Empty></Card>}
      <Btn className="w-full" onClick={() => void add()}><Plus size={18} /> New workout</Btn>
      <Btn look="soft" className="w-full" onClick={() => void start({})}>Start an empty workout</Btn>
    </>
  );
}
function Library() {
  const s = useExerciseSearch("strength");
  const [making, setMaking] = useState(false);
  return (
    <Card>
      <SearchTools s={s} />
      <p className="mt-3 text-sm text-dim">{plural(s.found.length, "exercise")}</p>
      <List>{s.found.map((e) => <Row key={e.id} to={`/workouts/exercise/${e.id}`} left={<Thumb ex={e} />} title={e.name} sub={<span className="capitalize">{e.primary}, {e.equipment}</span>} />)}</List>
      <Btn look="soft" className="mt-3 w-full" onClick={() => setMaking(true)}><Plus size={18} /> Make my own exercise</Btn>
      <CustomExercise open={making} onClose={() => setMaking(false)} name={s.q} />
    </Card>
  );
}
export const sessionLine = (s: Session, unit: "kg" | "lb") => [plural(sessionSets(s), "set"), sessionVolume(s) > 0 && showVolume(sessionVolume(s), unit), s.finishedAt && clock(activeTime(s) / 1000)].filter(Boolean).join(", ");
function History() {
  const { unit } = useSettings();
  const sessions = useDoneSessions();
  const [n, setN] = useState(30);
  if (!sessions) return null;
  const list = [...sessions].sort((a, b) => b.startedAt - a.startedAt);
  if (!list.length) return <Card><Empty icon="book" title="No workouts logged yet">Finished workouts show up here.</Empty></Card>;
  const months = new Map<string, Session[]>();
  for (const s of list.slice(0, n)) { const k = fromDay(s.date).toLocaleDateString(undefined, { month: "long", year: "numeric" }); months.set(k, [...(months.get(k) ?? []), s]); }
  return <>{[...months].map(([m, xs]) => <Card key={m}><CardHead title={m} right={<span className="text-sm text-dim">{plural(xs.length, "workout")}</span>} /><List>{xs.map((s) => <Row key={s.id} to={`/workouts/summary/${s.id}`} title={s.name} sub={`${niceDay(s.date)}. ${sessionLine(s, unit)}`} />)}</List></Card>)}{list.length > n && <Btn look="soft" className="w-full" onClick={() => setN(n + 30)}>Show older</Btn>}</>;
}
