/** The weekly reset with Pip: look back, plan ahead, pick up to three small goals. Skipping it costs nothing. */
import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { useLiveQuery } from "dexie-react-hooks";
import { Check, Plus, X } from "lucide-react";
import { db } from "@/database/db";
import type { WeekReset } from "@/types/schema";
import { useActiveProgram, useGameData, useToday } from "@/hooks/data";
import { Bar, Big, Btn, Card, CardHead, Field, IconBtn, List, PageHead, Row, Sheet } from "@/components/ui";
import { addDays, DAY_SHORT, shortDay } from "@/utils/dates";
import { cx, num, plural, uid } from "@/utils/misc";
import { toast } from "@/store/ui";
import { CoachBox } from "../coach/CoachBox";
import { reviewWeek } from "../progress/stats";
import { isRunning, planFor } from "../workouts/logic";
import { PantryCheck } from "../meals/PantryCheck";
import { PeriodPlanner } from "../recipes/Period";
import { MobilityFocus } from "./MobilityFocus";
import { Reminder } from "./Reminder";
import { lookBack, resetWeek, setGoalDone } from "./logic";

const STEPS = ["Look back", "How was it?", "Pantry check", "Meals", "Workouts and mobility", "Small goals"];
const LAST = STEPS.length - 1;
export function ResetPage() {
  const today = useToday();
  const nav = useNavigate();
  const week = resetWeek(today), last = addDays(week, -7);
  const d = useGameData();
  const program = useActiveProgram();
  const saved = useLiveQuery(async () => ({ now: (await db.weekResets.get(week)) ?? null, before: (await db.weekResets.get(last)) ?? null, diary: await db.diary.where("date").between(last, addDays(last, 6), true, true).toArray(), meals: await db.plannedMeals.where("date").between(week, addDays(week, 6), true, true).count(), templates: new Map((await db.templates.toArray()).map((t) => [t.id, t.name])), quests: await db.questRuns.where("status").equals("active").count() }), [week, last]);
  const [step, setStep] = useState(0);
  const [draft, setDraft] = useState<Partial<WeekReset>>({});
  const [text, setText] = useState("");
  const [planning, setPlanning] = useState(false);
  if (!d || !saved || program === undefined) return null;
  const r: WeekReset = { id: week, date: today, goals: [], createdAt: Date.now(), ...saved.now, ...draft };
  const change = (patch: Partial<WeekReset>) => setDraft({ ...draft, ...patch });
  const w = reviewWeek(d, saved.diary, last), back = lookBack(w);
  const addGoal = (t: string) => { if (t.trim() && r.goals.length < 3 && !r.goals.some((g) => g.text === t.trim())) { change({ goals: [...r.goals, { id: uid(), text: t.trim(), done: false }] }); setText(""); } };
  const save = async () => { await db.weekResets.put({ ...r, good: r.good?.trim() || undefined, hard: r.hard?.trim() || undefined }); toast("Your week is ready!"); nav("/nutrition/shopping"); };
  const ideas = ["Finish my planned workouts", "Walk 3 times", "Stretch twice", "Cook 3 dinners at home", "Lights out by 11", "Do something just for fun"].filter((x) => !r.goals.some((g) => g.text === x));
  return (
    <div className="space-y-4">
      <PageHead title="Weekly reset" sub={`For ${shortDay(week)} to ${shortDay(addDays(week, 6))}`} back />
      <div><Bar label="Steps done" value={step + 1} max={STEPS.length} blocks={STEPS.length} /><p className="mt-1 text-sm text-dim">Step {step + 1} of {STEPS.length}: {STEPS[step]}</p></div>
      {step === 0 && <>
        <CoachBox mood={back.mood} title={back.title} message={back.text} />
        <Card><CardHead icon="calendar" title={`${shortDay(last)} to ${shortDay(addDays(last, 6))}`} /><div className="grid grid-cols-3 gap-4"><Big n={w.workouts} label="Workouts" /><Big n={w.mobility} label="Stretch sessions" /><Big n={w.records} label="New records" />{w.runs > 0 && <Big n={w.runs} label="Runs" />}{w.foodDays > 0 && <Big n={w.foodDays} label="Days with food logged" />}</div></Card>
        {saved.before && saved.before.goals.length > 0 && <Card><CardHead icon="star" title="Last week's goals" /><GoalList reset={saved.before} /></Card>}
      </>}
      {step === 1 && <Card className="space-y-4">
        <div><p className="mb-2 font-bold">How was your energy?</p><div className="grid grid-cols-5 gap-1.5" role="group" aria-label="Energy">{["Very low", "Low", "Okay", "Good", "Great"].map((n, i) => <button key={n} type="button" aria-pressed={r.energy === i + 1} onClick={() => change({ energy: i + 1 })} className={cx("flex min-h-14 items-center justify-center rounded-xl border-2 px-0.5 text-center text-xs font-bold", r.energy === i + 1 ? "border-main bg-main text-night" : "border-line bg-raised")}>{n}</button>)}</div></div>
        <Field label="Something that went well (optional)"><textarea className="field" rows={2} maxLength={1000} value={r.good ?? ""} onChange={(e) => change({ good: e.target.value })} /></Field>
        <Field label="Something that was hard (optional)"><textarea className="field" rows={2} maxLength={1000} value={r.hard ?? ""} onChange={(e) => change({ hard: e.target.value })} /></Field>
        {r.energy !== undefined && r.energy <= 2 && <p className="text-sm text-peach">Sounds like a tiring week. It's fine to plan a lighter one: fewer workouts, or just walks and stretching.</p>}
        <p className="text-xs text-dim">Only saved on this phone.</p>
      </Card>}
      {step === 2 && <PantryCheck />}
      {step === 3 && <>
        <Card><CardHead icon="bag" title="Meals" /><p className="text-dim">{saved.meals ? `${plural(saved.meals, "meal")} planned for this week so far.` : "Nothing planned yet. Pick one week, or the next few, and get one grocery list for all of it."}</p><Btn className="mt-3 w-full" onClick={() => setPlanning(true)}>{saved.meals ? "Plan more meals" : "Plan my meals"}</Btn></Card>
        <p className="text-center text-sm text-dim">Your grocery list opens when you finish.</p>
      </>}
      {step === 4 && <>
        <Card><CardHead icon="dumbbell" title="Workouts" />{program && isRunning(program, addDays(week, 6)) ? <List>{DAY_SHORT.map((n, i) => { const p = planFor(program, addDays(week, i)); return <div key={n} className="flex min-h-11 items-center gap-3"><span className="w-10 font-pixel text-dim">{n}</span><span className={p.type === "rest" ? "text-dim" : "font-bold"}>{p.type === "rest" ? "Rest" : p.type === "mobility" ? "Mobility" : saved.templates.get(p.templateId ?? "") ?? "Workout"}</span></div>; })}</List> : <p className="text-sm text-dim">No program is running for this week.</p>}</Card>
        <MobilityFocus focus={r.focus} onPick={(focus) => change({ focus })} />
        <Card><List><Row to="/workouts" title={program ? "Change my workout plan" : "Set up a program"} /><Row to="/workouts/quests" title="Side Quests" sub={saved.quests ? `${num(saved.quests)} on the go` : "Pick one if you like"} /></List>
          <Btn look="soft" className="mt-2 w-full" onClick={async () => { await db.weekResets.put(r); setDraft({}); toast("Saved so far"); }}>Save so far</Btn><p className="mt-2 text-xs text-dim">These two open another page, so save first if you wrote something.</p></Card>
      </>}
      {step === LAST && <Card className="space-y-3">
        <p>Pick up to 3 small things for the week. Small ones are the ones that happen.</p>
        <List>{r.goals.map((g) => <div key={g.id} className="flex items-center gap-2 py-1"><span className="min-w-0 flex-1 font-bold break-words">{g.text}</span><IconBtn label={`Remove ${g.text}`} onClick={() => change({ goals: r.goals.filter((x) => x.id !== g.id) })}><X size={18} /></IconBtn></div>)}</List>
        {r.goals.length < 3 && <><form className="flex gap-2" onSubmit={(e) => { e.preventDefault(); addGoal(text); }}><input className="field flex-1" aria-label="Your goal" placeholder="Type your own" value={text} maxLength={200} onChange={(e) => setText(e.target.value)} /><Btn type="submit" aria-label="Add goal" disabled={!text.trim()}><Plus size={20} /></Btn></form>
          <div className="flex flex-wrap gap-2">{ideas.map((x) => <button key={x} type="button" className="min-h-11 rounded-xl border-2 border-line bg-raised px-3 text-sm font-bold" onClick={() => addGoal(x)}>{x}</button>)}</div></>}
      </Card>}
      <div className="flex gap-2">{step > 0 && <Btn look="soft" className="flex-1" onClick={() => setStep(step - 1)}>Back</Btn>}{step < LAST ? <Btn className="flex-1" onClick={() => setStep(step + 1)}>Next</Btn> : <Btn className="flex-1" onClick={() => void save()}><Check size={18} /> Save and see my list</Btn>}</div>
      {step === 0 && <Card><Reminder /></Card>}
      <Sheet open={planning} onClose={() => setPlanning(false)} title="Plan my meals">{planning && <PeriodPlanner start={week} onDone={() => setPlanning(false)} />}</Sheet>
      <p className="text-center text-xs text-dim">Missed a week? No problem, just start from this one.</p>
    </div>
  );
}
export function GoalList({ reset }: { reset: WeekReset }) {
  return <List>{reset.goals.map((g) => <label key={g.id} className="flex min-h-12 items-center gap-3 py-1"><input type="checkbox" className="size-6 flex-none accent-[var(--main)]" checked={g.done} onChange={() => void setGoalDone(reset.id, g.id, !g.done)} /><span className={cx("min-w-0 font-bold break-words", g.done && "text-dim line-through")}>{g.text}</span></label>)}</List>;
}
