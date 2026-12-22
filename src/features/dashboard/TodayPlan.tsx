/** One checklist for the day: workout, side quests, mobility, skincare and habits. */
import type { ReactNode } from "react";
import { Link } from "react-router-dom";
import { useLiveQuery } from "dexie-react-hooks";
import { Check, ChevronRight, Play } from "lucide-react";
import { db } from "@/database/db";
import type { Slot } from "@/types/schema";
import { useToday } from "@/hooks/data";
import { Bar, Btn, Card, CardHead, LinkBtn, List, Row } from "@/components/ui";
import { Icon } from "@/pixel/Px";
import type { IconName } from "@/pixel/sprites";
import { cx, plural } from "@/utils/misc";
import { setHabit } from "../daily";
import { loadQuests } from "../quests/data";
import { HabitRow } from "../selfcare/HabitRow";
import { markProducts } from "../selfcare/actions";
import { useStart } from "../workouts/WorkoutsPage";
import { todayPlan, type PlanItem, type TodayPlan as Plan } from "./plan";

const SETUP: Record<Plan["missing"][number], [name: string, to: string]> = { program: ["A workout program", "/workouts"], quest: ["A side quest", "/workouts/quests"], skin: ["Skincare", "/selfcare"], habit: ["Habits", "/selfcare/habits"] };
const usePlan = (today: string) => useLiveQuery(async () => {
  const [programs, templates, active, sessions, moves, quests, routines, products, uses, habits, habitLogs] = await Promise.all([
    db.programs.where("status").equals("active").toArray(), db.templates.toArray(), db.sessions.where("status").equals("active").first(), db.sessions.where("date").equals(today).toArray(), db.mobilitySessions.where("date").equals(today).toArray(),
    loadQuests(), db.routines.toArray(), db.products.toArray(), db.productUses.where("date").equals(today).toArray(), db.habits.toArray(), db.habitLogs.where("date").equals(today).toArray(),
  ]);
  const program = programs[0] ?? null;
  return { program, plan: todayPlan({ today, program, templates, active: active ?? null, sessions, moves, quests: quests.open, routines, products, uses, habits, habitLogs }) };
}, [today]);

export function TodayPlan() {
  const today = useToday();
  const start = useStart();
  const data = usePlan(today);
  if (!data) return null;
  const { program, plan } = data;
  const row = (i: PlanItem): ReactNode => {
    switch (i.type) {
      case "workout":
        return i.template ? <Line key={i.id} item={i} icon="dumbbell" to={`/workouts`} title={i.template.name} sub={`Workout, ${plural(i.template.exercises.length, "exercise")}${i.optional ? ". Optional" : ""}`} go={<Btn className="min-h-11 px-3 text-sm" aria-label={`Start ${i.template.name}`} onClick={() => void start({ template: i.template!, program: program! })}><Play size={16} /> Start</Btn>} />
          : <Line key={i.id} item={i} icon="dumbbell" to={i.active ? "/session" : `/workouts/summary/${i.session!.id}`} title={i.session!.name} sub={i.active ? "Workout in progress" : "Workout done!"} go={<LinkBtn to="/session" className="min-h-11 px-3 text-sm">Continue</LinkBtn>} />;
      case "stretch": return <Line key={i.id} item={i} icon="stretch" to="/mobility" title="Mobility day" sub="Pick any routine" />;
      case "quest": return <Line key={i.id} item={i} icon={i.quest.def.icon} to={`/quests/${i.quest.def.id}`} title={i.quest.def.name} sub={i.done ? "Side quest done for today!" : `Side quest: ${i.quest.now.next?.session.name ?? ""}`} />;
      case "routine": return <Line key={i.id} item={i} icon="stretch" to={i.done ? "/mobility" : `/mobility/play/${i.routine.id}`} title={i.routine.name} sub={`Mobility, ${plural(i.routine.items.length, "movement")}`} />;
      case "skin": return <Line key={i.id} item={i} icon={i.slot === "am" ? "sun" : "moon"} to="/selfcare" title={i.slot === "am" ? "Morning skincare" : "Evening skincare"} sub={`${i.used} of ${plural(i.due.length, "product")}`} go={<Tick label={i.slot === "am" ? "Morning skincare" : "Evening skincare"} on={false} onTick={() => void tickSkin(i, today, i.slot, true)} />} did={<Tick label={i.slot === "am" ? "Morning skincare" : "Evening skincare"} on onTick={() => void tickSkin(i, today, i.slot, false)} />} />;
      case "habit": return <HabitRow key={i.id} habit={i.habit} value={i.value} onChange={(v) => void setHabit(i.habit, today, v)} />;
    }
  };
  return (
    <Card>
      <CardHead icon="star" title="Today" right={plan.total > 0 && <span className="chip">{plan.done}/{plan.total}</span>} />
      {plan.total > 0 && <Bar label="Today's plan" value={plan.done} max={plan.total} blocks={20} color={plan.done === plan.total ? "var(--color-mint)" : undefined} />}
      {plan.total > 0 && plan.done === plan.total && <p className="mt-2 font-bold text-mint">All done for today. Go you!</p>}
      {plan.rest && <Row left={<Icon name="moon" size={24} />} title="Rest day" sub="Resting is part of getting stronger" />}
      {plan.items.length > 0 && <List>{plan.items.map(row)}</List>}
      {plan.weekDone.map((q) => <Row key={q.run.id} to={`/quests/${q.def.id}`} left={<Icon name={q.def.icon} size={24} />} title={q.def.name} sub={`Week ${q.run.week + 1} done! Pick what's next`} />)}
      {!plan.items.length && !plan.rest && !plan.weekDone.length && plan.missing.length < 3 && <p className="text-sm text-dim">Nothing planned today. Enjoy it!</p>}
      {plan.missing.length >= 3 && <div className="mt-2"><p className="mb-2 text-sm text-dim">{plan.missing.length === 4 ? "Your day in one list. Pick something to start with:" : "Want more on your list?"}</p><div className="flex flex-wrap gap-2">{plan.missing.map((m) => <LinkBtn key={m} to={SETUP[m][1]} look="soft" className="min-h-11 px-3 text-sm">{SETUP[m][0]}</LinkBtn>)}</div></div>}
    </Card>
  );
}
const tickSkin = (i: PlanItem & { type: "skin" }, date: string, slot: Slot, on: boolean) => markProducts(i.due, date, slot, on);

/** The name opens the page. The right side starts it, or shows a tick once it's done. */
function Line({ item, icon, to, title, sub, go, did }: { item: PlanItem; icon: IconName; to: string; title: string; sub: string; go?: ReactNode; did?: ReactNode }) {
  return (
    <div className="flex min-h-14 items-center gap-3 py-1.5">
      <Link to={to} className="flex min-h-11 min-w-0 flex-1 items-center gap-3"><Icon name={icon} size={24} /><span className="min-w-0 flex-1"><span className={cx("block font-bold break-words", item.done && "text-mint")}>{title}</span><span className="block text-sm text-dim">{sub}</span></span>{!item.done && !go && <ChevronRight size={20} className="flex-none text-dim" />}</Link>
      {item.done ? did ?? <span role="img" aria-label="Done" className="flex size-12 flex-none items-center justify-center rounded-xl border-2 border-mint bg-mint text-night"><Check strokeWidth={3} /></span> : go}
    </div>
  );
}
function Tick({ label, on, onTick }: { label: string; on: boolean; onTick: () => void }) {
  return <button type="button" aria-pressed={on} aria-label={label} onClick={onTick} className={cx("flex size-12 flex-none items-center justify-center rounded-xl border-2", on ? "pop border-mint bg-mint text-night" : "border-line bg-raised text-dim")}><Check strokeWidth={3} /></button>;
}
