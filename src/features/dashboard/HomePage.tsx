import { useState, type ReactNode } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useLiveQuery } from "dexie-react-hooks";
import { ArrowDown, ArrowUp, Check, Play, SlidersHorizontal } from "lucide-react";
import { db, saveSettings } from "@/database/db";
import type { DashCard, MetricKind } from "@/types/schema";
import { useActiveProgram, useActiveSession, useGameData, useSettings, useToday } from "@/hooks/data";
import { Bar, Btn, Card, CardHead, IconBtn, LinkBtn, List, Note, Row, Sheet, Toggle } from "@/components/ui";
import { Icon } from "@/pixel/Px";
import type { IconName } from "@/pixel/sprites";
import { CoachBox, CoachSpot } from "../coach/CoachBox";
import { useStart } from "../workouts/WorkoutsPage";
import { isRunning, planFor, programWeek, trainingDays, weekPlan } from "../workouts/logic";
import { dailyStreak, habitDone, productsFor, realWorkouts, weeklyStreak } from "../gamification/logic";
import { addDays, DAY_SHORT, fromDay, niceDay, weekday, weekStart, midDay } from "@/utils/dates";
import { cx, move, num, plural } from "@/utils/misc";
import { totals } from "@/services/nutrition/logic";
import { addWater, setHabit } from "../daily";
import { MetricSheet } from "../MetricSheet";
import { useQuests } from "../quests/data";
import { dueToday } from "../quests/logic";
import { HabitRow } from "../selfcare/HabitRow";
import { GoalList } from "../reset/ResetPage";
import { resetDue, resetWeek } from "../reset/logic";
import { atePlanned } from "../meals/actions";
import { MEAL_LABEL } from "../nutrition/actions";
import { TodayPlan } from "./TodayPlan";
import { needsInstall } from "@/hooks/install";
import { PREVIEW } from "@/utils/preview";
import { backupNow } from "@/database/backup";

const CARD_NAME: Record<DashCard, string> = { today: "Today plan", workout: "Today's workout", quests: "Side Quests", nutrition: "Calories and macros", water: "Water", steps: "Steps", habits: "Habits", mobility: "Mobility", skincare: "Skincare", streak: "Streak", week: "This week", upcoming: "Coming up", reset: "Weekly reset and goals", meals: "Planned meals" };

export function HomePage() {
  const settings = useSettings();
  const today = useToday();
  const [editing, setEditing] = useState(false);
  const [metric, setMetric] = useState<MetricKind | null>(null);
  const [quick, setQuick] = useState<"water" | "habit" | null>(null);
  const hour = new Date().getHours();
  const hello = hour < 5 ? "Still up?" : hour < 12 ? "Good morning!" : hour < 18 ? "Good afternoon!" : "Good evening!";
  const cards: Record<DashCard, ReactNode> = {
    today: <TodayPlan />, workout: <WorkoutCard />, quests: <QuestCard />, nutrition: <FoodCard />, water: <WaterCard onAdd={() => setQuick("water")} />, steps: <StepsCard onLog={() => setMetric("steps")} />, habits: <HabitsCard />,
    mobility: <MobilityCard />, skincare: <SkinCard />, streak: settings.gamification ? <StreakCard /> : null, week: <WeekCard />, upcoming: <UpcomingCard />, reset: <ResetCard />, meals: <MealsCard />,
  };
  return (
    <div className="space-y-4">
      <header className="flex items-end justify-between"><div><p className="text-sm text-dim">{fromDay(today).toLocaleDateString(undefined, { weekday: "long", month: "long", day: "numeric" })}</p><h1 className="text-[28px]">{hello}</h1></div><IconBtn label="Choose cards" onClick={() => setEditing(true)}><SlidersHorizontal size={20} /></IconBtn></header>
      {!settings.welcomed && <Welcome />}
      {!settings.welcomed && needsInstall() && <Note tone="warn">Put Level Up on your Home Screen before you start: open it in Safari, tap Share, then "Add to Home Screen". The Home Screen app keeps its own data, separate from this Safari page.</Note>}
      <QuickActions onWater={() => setQuick("water")} onWeight={() => setMetric("weight")} onHabit={() => setQuick("habit")} />
      {settings.welcomed && <CoachSpot />}
      {settings.cards.some((c) => c.id === "reset" && c.on) && <ResetInvite />}
      <BackupNudge />
      {settings.cards.filter((c) => c.on).map((c) => <div key={c.id} className="empty:hidden">{cards[c.id]}</div>)}
      <Sheet open={editing} onClose={() => setEditing(false)} title="Home cards">
        <p className="text-sm text-dim">Today plan already covers your workout, side quests, mobility, skincare and habits. You can still switch on their own cards.</p>
        <List>{settings.cards.map((c, i) => <div key={c.id} className="flex items-center"><div className="flex-1"><Toggle label={CARD_NAME[c.id]} on={c.on} onChange={(on) => void saveSettings({ cards: settings.cards.map((x) => (x.id === c.id ? { ...x, on } : x)) })} /></div><IconBtn label={`Move ${CARD_NAME[c.id]} up`} disabled={!i} onClick={() => void saveSettings({ cards: move(settings.cards, i, i - 1) })}><ArrowUp size={18} /></IconBtn><IconBtn label={`Move ${CARD_NAME[c.id]} down`} disabled={i === settings.cards.length - 1} onClick={() => void saveSettings({ cards: move(settings.cards, i, i + 1) })}><ArrowDown size={18} /></IconBtn></div>)}</List>
      </Sheet>
      <MetricSheet kind={metric} onClose={() => setMetric(null)} />
      <WaterSheet open={quick === "water"} onClose={() => setQuick(null)} />
      <Sheet open={quick === "habit"} onClose={() => setQuick(null)} title="Today's habits"><HabitList /></Sheet>
    </div>
  );
}
function Welcome() {
  const { unit } = useSettings();
  return (
    <CoachBox mood="cheer" title="Hi, I'm Pip!" message="I look at the workouts you log and share useful tips. First, which weight unit do you use?" actions={<>
      <div className="flex gap-2">{(["lb", "kg"] as const).map((u) => <Btn key={u} look={unit === u ? "main" : "soft"} className="min-h-11" aria-pressed={unit === u} onClick={() => void saveSettings({ unit: u })}>{u === "lb" ? "Pounds" : "Kilograms"}</Btn>)}</div>
      <LinkBtn to="/workouts" look="soft" className="min-h-11">Set up my training</LinkBtn>
      <Btn look="ghost" onClick={() => void saveSettings({ welcomed: true })}>Done</Btn>
    </>} />
  );
}
function QuickActions({ onWater, onWeight, onHabit }: { onWater: () => void; onWeight: () => void; onHabit: () => void }) {
  const nav = useNavigate();
  const items: [string, IconName, () => void][] = [["Workout", "dumbbell", () => nav("/workouts")], ["Food", "apple", () => nav("/nutrition/add")], ["Scan", "barcode", () => nav("/nutrition/scan")], ["Water", "drop", onWater], ["Weight", "scale", onWeight], ["Habit", "check", onHabit]];
  return <div className="grid grid-cols-6 gap-1.5" role="group" aria-label="Quick actions">{items.map(([n, icon, go]) => <button key={n} type="button" onClick={go} className="card flex min-h-[68px] flex-col items-center justify-center gap-1.5 px-0 text-xs font-bold active:translate-y-0.5"><Icon name={icon} size={24} />{n}</button>)}</div>;
}
function BackupNudge() {
  const { lastBackupAt } = useSettings();
  const n = useLiveQuery(() => db.sessions.where("status").equals("done").count(), []);
  if (PREVIEW || !n || n < 5 || (lastBackupAt && Date.now() - lastBackupAt < 30 * 86_400_000)) return null;
  return <Note tone="warn">{lastBackupAt ? "Your last backup is over a month old." : "You have no backup yet."} Your data lives only on this phone. <button type="button" className="min-h-8 font-bold underline" onClick={() => void backupNow()}>Save a backup</button></Note>;
}

function WorkoutCard() {
  const today = useToday();
  const program = useActiveProgram();
  const active = useActiveSession();
  const start = useStart();
  const data = useLiveQuery(async () => {
    const day = program && isRunning(program, today) ? planFor(program, today) : null;
    return { day, template: day?.templateId ? await db.templates.get(day.templateId) : undefined, done: (await db.sessions.where("date").equals(today).toArray()).filter((s) => s.status === "done") };
  }, [program, today]);
  if (!data || program === undefined || active === undefined) return null;
  const { day, template, done } = data;
  const finished = done.find((s) => s.templateId === template?.id) ?? done[0];
  return (
    <Card>
      <CardHead icon="dumbbell" title="Today's workout" right={program && isRunning(program, today) && <span className="chip">Week {programWeek(program, today)} of {program.weeks}</span>} />
      {active ? <><p className="font-bold">{active.name}</p><p className="text-sm text-dim">In progress</p><LinkBtn to="/session" className="mt-3 w-full"><Play size={18} /> Continue</LinkBtn></>
        : finished ? <Row className="py-0" to={`/workouts/summary/${finished.id}`} left={<Icon name="check" size={32} />} title={`${finished.name} done!`} sub="See your summary" />
        : day?.type === "workout" && template ? <><p className="text-lg font-bold">{template.name}</p><p className="text-sm text-dim">{plural(template.exercises.length, "exercise")}, {plural(template.exercises.reduce((n, e) => n + e.sets, 0), "set")}{day.optional ? ", optional" : ""}</p><Btn className="mt-3 w-full" onClick={() => void start({ template, program: program! })}><Play size={18} /> Start workout</Btn></>
        : day?.type === "rest" ? <div className="flex items-center gap-3"><Icon name="moon" size={36} /><div><p className="font-bold">Rest day</p><p className="text-sm text-dim">Resting is part of getting stronger.</p></div></div>
        : day?.type === "mobility" ? <Row className="py-0" to="/mobility" left={<Icon name="stretch" size={32} />} title="Mobility day" sub="Pick a routine" />
        : <><p className="text-sm text-dim">{program ? "Nothing planned for today." : "You have no program yet."}</p><LinkBtn to="/workouts" look="soft" className="mt-3 w-full">{program ? "Open my plan" : "Set up a program"}</LinkBtn></>}
    </Card>
  );
}
/** Invites you to the reset on Sunday and Monday. The rest of the week it shows your small goals. */
function ResetCard() {
  const today = useToday();
  const data = useLiveQuery(async () => ({ now: (await db.weekResets.get(weekStart(today))) ?? null, planned: !!(await db.weekResets.get(resetWeek(today))) }), [today]);
  if (!data) return null;
  const goals = data.now?.goals.length ? data.now : null;
  if (!goals) return null;
  return (
    <Card><CardHead icon="star" title="This week's goals" right={<span className="chip">{goals.goals.filter((g) => g.done).length}/{goals.goals.length}</span>} />
      <GoalList reset={goals} /></Card>
  );
}
/** On Sunday and Monday, until it's done, this sits at the top of Home. */
function ResetInvite() {
  const today = useToday();
  const done = useLiveQuery(async () => !!(await db.weekResets.get(resetWeek(today))), [today]);
  if (done !== false || !resetDue(today)) return null;
  return <Card className="border-main"><CardHead icon="star" title={weekday(today) === 6 ? "It's reset Sunday!" : "Weekly reset"} /><p className="mb-3 text-dim">Check your pantry, plan meals and movement, and get one grocery list.</p><LinkBtn to="/reset" className="w-full">Plan my week</LinkBtn></Card>;
}
function MealsCard() {
  const today = useToday();
  const meals = useLiveQuery(async () => (await db.plannedMeals.where("date").equals(today).toArray()).filter((m) => !m.eatenAt), [today]);
  if (!meals?.length) return null;
  return <Card><CardHead icon="bag" title="Planned to eat" right={<LinkBtn to="/nutrition/plan" look="ghost" className="-my-2 text-sm">See plan</LinkBtn>} /><List>{meals.map((m) => <Row key={m.id} title={m.name} sub={MEAL_LABEL[m.meal]} right={<Btn look="soft" className="min-h-11 px-3 text-sm" aria-label={`I ate ${m.name}`} onClick={() => void atePlanned(m)}>I ate this</Btn>} />)}</List></Card>;
}
function QuestCard() {
  const today = useToday();
  const q = useQuests();
  if (!q) return null;
  const on = q.open.filter((o) => o.run.status === "active");
  return (
    <Card>
      <CardHead icon="quest" title="Side Quests" right={on.length > 0 && <LinkBtn to="/workouts/quests" look="ghost" className="-my-2 text-sm">See all</LinkBtn>} />
      {on.length ? <List>{on.map((o) => {
        const did = o.logs.some((l) => l.date === today && l.enough), due = dueToday(o.run, o.now, o.logs, today);
        return <Row key={o.run.id} to={`/quests/${o.def.id}`} left={<Icon name={o.def.icon} size={32} />} title={o.def.name} sub={o.now.weekDone ? `Week ${o.run.week + 1} done! Pick what's next` : did ? "Done for today. Nice!" : due ? `Today: ${o.now.next!.session.name}` : `Week ${o.run.week + 1}, next: ${o.now.next?.session.name ?? ""}`} right={due ? <span className="btn btn-main min-h-11 px-3 text-sm">Go</span> : undefined} />;
      })}</List> : <Row className="py-0" to="/workouts/quests" title="Pick a goal to follow" sub="Pull-ups, splits, pilates and more" />}
    </Card>
  );
}
function FoodCard() {
  const today = useToday();
  const { targets } = useSettings();
  const items = useLiveQuery(() => db.diary.where("date").equals(today).toArray(), [today]);
  if (!items) return null;
  const t = totals(items).sum;
  return (
    <Link to="/nutrition" className="block"><Card>
      <CardHead icon="apple" title="Food today" right={<span className="text-sm text-dim">{items.length ? plural(items.length, "item") : "Nothing yet"}</span>} />
      <p><span className="font-pixel text-3xl">{num(t.kcal)}</span> <span className="text-dim">{targets.kcal ? `of ${num(targets.kcal)} ` : ""}kcal</span></p>
      {targets.kcal && <div className="mt-2"><Bar label="Calories" value={t.kcal} max={targets.kcal} blocks={20} /></div>}
      <div className="mt-3 grid grid-cols-3 gap-3">{([["Protein", "protein", "var(--color-mint)"], ["Carbs", "carbs", "var(--color-peach)"], ["Fat", "fat", "var(--color-sky)"]] as const).map(([n, k, c]) => <div key={k}><p className="text-sm font-bold">{num(t[k])}{targets[k] ? <span className="text-dim">/{num(targets[k]!)}</span> : ""} g</p>{targets[k] && <Bar label={n} value={t[k]} max={targets[k]!} blocks={7} color={c} />}<p className="text-xs text-dim">{n}</p></div>)}</div>
    </Card></Link>
  );
}
export function useWaterToday(date: string) { return useLiveQuery(async () => (await db.water.where("date").equals(date).toArray()).reduce((n, w) => n + w.ml, 0), [date]); }
function WaterCard({ onAdd }: { onAdd: () => void }) {
  const today = useToday();
  const { targets } = useSettings();
  const ml = useWaterToday(today);
  return <Card><CardHead icon="drop" title="Water" right={<Btn look="soft" className="min-h-11 px-3 text-sm" onClick={() => void addWater(250)}>+250 ml</Btn>} /><button type="button" className="block w-full text-left" onClick={onAdd}><p className="mb-2"><span className="font-pixel text-2xl">{num(ml ?? 0)}</span> <span className="text-dim">of {num(targets.waterMl)} ml</span></p><Bar label="Water" value={ml ?? 0} max={targets.waterMl} blocks={16} color="var(--color-sky)" /></button></Card>;
}
export function WaterSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  const today = useToday();
  const list = useLiveQuery(async () => (await db.water.where("date").equals(today).toArray()).sort((a, b) => b.createdAt - a.createdAt), [today]);
  return <Sheet open={open} onClose={onClose} title="Log water"><div className="grid grid-cols-2 gap-2">{[250, 350, 500, 750].map((ml) => <Btn key={ml} look="soft" onClick={() => { void addWater(ml); onClose(); }}><Icon name="drop" size={18} /> {ml} ml</Btn>)}</div>{!!list?.length && <List>{list.map((w) => <Row key={w.id} title={`${w.ml} ml`} sub={new Date(w.createdAt).toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" })} right={<Btn look="ghost" className="text-sm" onClick={() => void db.water.delete(w.id)}>Remove</Btn>} />)}</List>}</Sheet>;
}
function StepsCard({ onLog }: { onLog: () => void }) {
  const today = useToday();
  const { targets } = useSettings();
  const steps = useLiveQuery(async () => (await db.metrics.get(`steps:${today}`))?.value ?? null, [today]);
  return <Card><CardHead icon="shoe" title="Steps" right={<Btn look="soft" className="min-h-11 px-3 text-sm" onClick={onLog}>{steps ? "Update" : "Add"}</Btn>} />{steps ? <><p className="mb-2"><span className="font-pixel text-2xl">{num(steps)}</span> <span className="text-dim">of {num(targets.steps)}</span></p><Bar label="Steps" value={steps} max={targets.steps} blocks={16} color="var(--color-peach)" /></> : <p className="text-sm text-dim">Not logged today.</p>}</Card>;
}
function HabitList() {
  const today = useToday();
  const data = useLiveQuery(async () => ({ habits: (await db.habits.toArray()).filter((h) => !h.archived && h.days.includes(weekday(today))), logs: await db.habitLogs.where("date").equals(today).toArray() }), [today]);
  if (!data) return null;
  if (!data.habits.length) return <><p className="text-sm text-dim">No habits for today yet.</p><LinkBtn to="/selfcare/habits" look="soft" className="mt-3 w-full">Add a habit</LinkBtn></>;
  return <List>{data.habits.map((h) => <HabitRow key={h.id} habit={h} value={data.logs.find((l) => l.habitId === h.id)?.value ?? 0} onChange={(v) => void setHabit(h, today, v)} />)}</List>;
}
function HabitsCard() {
  const today = useToday();
  const n = useLiveQuery(async () => { const hs = (await db.habits.toArray()).filter((h) => !h.archived && h.days.includes(weekday(today))); const logs = await db.habitLogs.where("date").equals(today).toArray(); return [hs.filter((h) => habitDone(h, logs.find((l) => l.habitId === h.id)?.value ?? 0)).length, hs.length]; }, [today]);
  return <Card><CardHead icon="heart" title="Habits" right={n?.[1] ? <span className="chip">{n[0]}/{n[1]}</span> : null} /><HabitList /></Card>;
}
function MobilityCard() {
  const today = useToday();
  const data = useLiveQuery(async () => ({ done: await db.mobilitySessions.where("date").equals(today).toArray(), due: (await db.routines.toArray()).filter((r) => r.days.includes(weekday(today))) }), [today]);
  if (!data) return null;
  return <Card><CardHead icon="stretch" title="Mobility" />{data.done.length ? <Row className="py-0" to="/mobility" left={<Icon name="check" size={28} />} title={data.done.at(-1)!.name} sub={`${plural(Math.max(1, Math.round(data.done.reduce((n, d) => n + d.seconds, 0) / 60)), "minute")} today`} /> : data.due.length ? <List>{data.due.map((r) => <Row key={r.id} className="py-1" title={r.name} sub={plural(r.items.length, "movement")} right={<LinkBtn to={`/mobility/play/${r.id}`} look="soft" className="min-h-11 text-sm"><Play size={16} /> Start</LinkBtn>} />)}</List> : <Row className="py-0" to="/mobility" title="Nothing planned today" sub="Pick a routine any time" />}</Card>;
}
function SkinCard() {
  const today = useToday();
  const data = useLiveQuery(async () => ({ products: await db.products.toArray(), uses: await db.productUses.where("date").equals(today).toArray() }), [today]);
  if (!data) return null;
  if (!data.products.some((p) => !p.archived)) return <Card><CardHead icon="bottle" title="Skincare" /><Row className="py-0" to="/selfcare" title="Set up your routine" sub="Add your morning and evening products" /></Card>;
  return <Card><CardHead icon="bottle" title="Skincare" /><div className="grid grid-cols-2 gap-2">{(["am", "pm"] as const).map((slot) => { const due = productsFor(data.products, today, slot); const done = due.filter((p) => data.uses.some((u) => u.slot === slot && u.productId === p.id)).length; const all = due.length > 0 && done === due.length; return <Link key={slot} to="/selfcare" className="flex min-h-16 items-center gap-2.5 rounded-xl border-2 border-line bg-raised px-3"><Icon name={slot === "am" ? "sun" : "moon"} size={26} /><span className="flex-1"><span className="block font-bold">{slot === "am" ? "Morning" : "Evening"}</span><span className="text-xs text-dim">{due.length ? `${done} of ${due.length}` : "Nothing due"}</span></span>{all && <Check className="text-mint" strokeWidth={3} />}</Link>; })}</div></Card>;
}
function StreakCard() {
  const d = useGameData();
  if (!d) return null;
  const days = dailyStreak(d), weeks = weeklyStreak(d);
  return <Card><CardHead icon="flame" title="Streak" /><div className="grid grid-cols-2 gap-3"><div><p className="font-pixel text-2xl">{plural(days, "day")}</p><p className="text-xs text-dim">of tracking</p></div><div><p className="font-pixel text-2xl">{plural(weeks, "week")}</p><p className="text-xs text-dim">of moving</p></div></div><p className="mt-2 text-xs text-dim">Rest is welcome. Up to 2 quiet days in a row only pause your streak.</p></Card>;
}
function WeekCard() {
  const d = useGameData();
  if (!d) return null;
  const start = weekStart(d.today);
  const program = d.programs.find((p) => isRunning(p, d.today));
  const w = realWorkouts(d.sessions).filter((s) => s.date >= start), m = d.mobility.filter((s) => s.date >= start && s.kind !== "run"), runs = d.mobility.filter((s) => s.date >= start && s.kind === "run");
  return (
    <Card><CardHead icon="calendar" title="This week" right={program ? <span className="chip">{weekPlan(program, d.sessions, d.today).filter((x) => x.session).length}/{trainingDays(program)} planned</span> : null} />
      <div className="grid grid-cols-7 gap-1.5 text-center">{DAY_SHORT.map((n, i) => { const date = addDays(start, i); const a = w.some((s) => s.date === date), b = m.some((s) => s.date === date), r = runs.some((s) => s.date === date), what = [a && "workout", r && "run", b && "mobility"].filter(Boolean).join(" and "); return <div key={n}><div role="img" aria-label={`${n}: ${what || "nothing logged"}`} className={cx("flex h-11 items-center justify-center rounded-lg border-2", date === d.today ? "border-main" : "border-line", what && "bg-raised")}>{a ? <Icon name="dumbbell" size={22} /> : r ? <Icon name="shoe" size={22} /> : b ? <Icon name="stretch" size={22} /> : null}</div><p className="mt-1 text-xs text-dim">{n}</p></div>; })}</div>
      <p className="mt-2 text-sm text-dim">{plural(w.length, "workout")}, {runs.length > 0 && `${plural(runs.length, "run")}, `}{plural(m.length, "mobility session")}</p></Card>
  );
}
function UpcomingCard() {
  const today = useToday();
  const items = useLiveQuery(async () => {
    const out: { date: string; title: string; to: string; icon: IconName }[] = [];
    const [treatments, programs, templates, products] = await Promise.all([db.treatments.toArray(), db.programs.where("status").equals("active").toArray(), db.templates.toArray(), db.products.toArray()]);
    for (const t of treatments) if (t.nextDate && t.nextDate <= addDays(today, 30)) out.push({ date: t.nextDate, title: t.name, to: "/selfcare/beauty", icon: "sparkle" });
    for (const p of products) if (!p.archived && p.replaceDate && p.replaceDate <= addDays(today, 14)) out.push({ date: p.replaceDate, title: `Replace ${p.name}`, to: "/selfcare", icon: "bottle" });
    for (const p of programs) for (let i = 1; i <= 7; i++) { const date = addDays(today, i); if (!isRunning(p, date)) continue; const day = planFor(p, date), t = templates.find((x) => x.id === day.templateId); if (t) { out.push({ date, title: t.name, to: "/workouts", icon: "dumbbell" }); break; } }
    return out.sort((a, b) => a.date.localeCompare(b.date)).slice(0, 5);
  }, [today]);
  if (!items) return null;
  return <Card><CardHead icon="clock" title="Coming up" />{items.length ? <List>{items.map((x, i) => <Row key={i} to={x.to} left={<Icon name={x.icon} size={22} />} title={x.title} sub={x.date < today ? `Was due ${midDay(x.date)}` : niceDay(x.date)} />)}</List> : <p className="text-sm text-dim">Nothing coming up.</p>}</Card>;
}
