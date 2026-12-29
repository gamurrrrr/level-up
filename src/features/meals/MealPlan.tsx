/** The week's meals. A plan is only a plan: the food diary changes when you tap "I ate this". */
import { useState } from "react";
import { useLiveQuery } from "dexie-react-hooks";
import { Link } from "react-router-dom";
import { Check, ChevronLeft, ChevronRight, ListChecks, Plus, Sparkles } from "lucide-react";
import { db } from "@/database/db";
import { MEALS, type MealName, type PlannedMeal } from "@/types/schema";
import { useSettings, useToday } from "@/hooks/data";
import { Btn, Card, CardHead, Field, IconBtn, LinkBtn, List, NumInput, Row, Segments, Sheet } from "@/components/ui";
import { addDays, midDay, niceDay, shortDay, weekStart } from "@/utils/dates";
import { cx, num, plural } from "@/utils/misc";
import { totals } from "@/services/nutrition/logic";
import { MEAL_LABEL } from "../nutrition/actions";
import { atePlanned, moveMeals, planMeals, removeMeals, uneat } from "./actions";
import { IDEA_BY_ID, ideaItems } from "./ideas";
import { IdeaDetails } from "./Ideas";
import { AddMeals, SelectBar, TickRow } from "./Batch";
import { matchIdeas, suggestWeek, weekDays } from "./logic";

export function MealPlan() {
  const today = useToday();
  const [start, setStart] = useState(weekStart(today));
  const days = weekDays(start);
  const planned = useLiveQuery(() => db.plannedMeals.where("date").between(days[0], days[6], true, true).toArray(), [start]);
  const diary = useLiveQuery(() => db.diary.where("date").between(days[0], days[6], true, true).toArray(), [start]);
  const [adding, setAdding] = useState<string[] | null>(null);
  const [open, setOpen] = useState<PlannedMeal | null>(null);
  const [helping, setHelping] = useState(false);
  /** The ticked meals while selecting, or null when not selecting. */
  const [ticked, setTicked] = useState<string[] | null>(null);
  if (!planned || !diary) return null;
  /** Food logged on its own, so not through a planned meal. Older logs have no link to their plan, so those are matched by name. */
  const alsoAte = (d: string) => diary.filter((e) => e.date === d && !e.planId && !planned.some((p) => p.eatenAt && p.date === d && p.meal === e.meal && p.items.some((i) => i.name === e.name)));
  const shown = days.filter((d) => d >= today || planned.some((p) => p.date === d) || alsoAte(d).length > 0);
  const free = days.filter((d) => d >= today);
  const chosen = planned.filter((p) => ticked?.includes(p.id));
  const go = (to: string) => { setStart(to); if (ticked) setTicked([]); };
  const toggle = (ids: string[]) => setTicked((t) => ids.every((i) => t?.includes(i)) ? (t ?? []).filter((i) => !ids.includes(i)) : [...new Set([...(t ?? []), ...ids])]);
  return (
    <>
      <div className="flex items-center justify-between"><IconBtn label="Week before" onClick={() => go(addDays(start, -7))}><ChevronLeft /></IconBtn><p className="font-pixel text-lg">{start === weekStart(today) ? "This week" : start === addDays(weekStart(today), 7) ? "Next week" : `${shortDay(days[0])} to ${shortDay(days[6])}`}</p><IconBtn label="Week after" onClick={() => go(addDays(start, 7))}><ChevronRight /></IconBtn></div>
      {ticked ? <div className="flex items-center justify-between gap-2"><p className="text-dim">Tick the meals you want to change.</p><Btn look="soft" className="min-h-11 flex-none px-3 text-sm" disabled={!planned.length} onClick={() => toggle(planned.map((p) => p.id))}>{planned.length > 0 && chosen.length === planned.length ? "Untick all" : "Tick all"}</Btn></div>
        : <div className="grid grid-cols-2 gap-2"><Btn disabled={!free.length} onClick={() => setAdding([])}><Plus size={18} /> Add meals</Btn><Btn look="soft" disabled={!planned.length} onClick={() => setTicked([])}><ListChecks size={18} /> Select</Btn><Btn look="soft" disabled={!free.length} onClick={() => setHelping(true)}><Sparkles size={18} /> Help me plan</Btn><LinkBtn to="/nutrition/period" look="soft">Plan more days</LinkBtn></div>}
      {!shown.length && <Card><p className="text-dim">Nothing was planned this week.</p></Card>}
      {shown.map((d) => {
        const mine = planned.filter((p) => p.date === d).sort((a, b) => MEALS.indexOf(a.meal) - MEALS.indexOf(b.meal) || a.createdAt - b.createdAt);
        return (
          <Card key={d} className={cx(d === today && "border-main")}>
            <CardHead title={niceDay(d, today)} right={ticked ? mine.length > 1 && <Btn look="soft" className="min-h-11 px-3 text-sm" aria-label={`Tick or untick every meal, ${midDay(d, today)}`} onClick={() => toggle(mine.map((p) => p.id))}>Whole day</Btn> : d >= today && <Btn look="soft" className="min-h-11 px-3 text-sm" aria-label={`Add a meal, ${midDay(d, today)}`} onClick={() => setAdding([d])}><Plus size={16} /> Add</Btn>} />
            {mine.length ? <List>{mine.map((p) => {
              const sub = `${MEAL_LABEL[p.meal]}${p.scale === 0 ? ", leftovers" : ""}${p.items.length && totals(p.items).unknown.kcal === 0 ? `, about ${num(totals(p.items).sum.kcal)} kcal` : ""}`;
              const eaten = p.eatenAt ? <span className="flex flex-none items-center gap-1 text-sm font-bold text-mint"><Check size={16} /> Eaten</span> : null;
              return ticked ? <TickRow key={p.id} on={ticked.includes(p.id)} onChange={() => toggle([p.id])} title={p.name} sub={sub} right={eaten} /> : <Row key={p.id} onClick={() => setOpen(p)} title={p.name} sub={sub} {...(eaten ? { right: eaten } : {})} />;
            })}</List> : <p className="text-sm text-dim">Nothing planned.</p>}
            {!ticked && alsoAte(d).length > 0 && <Link to={`/nutrition?date=${d}`} className="mt-2 block border-t-2 border-line pt-2 text-sm text-dim">Also in your diary: {alsoAte(d).map((e) => e.name).join(", ")}</Link>}
          </Card>
        );
      })}
      {!ticked && planned.some((p) => p.date >= today && !p.eatenAt) && <LinkBtn to={`/nutrition/shopping?for=${start}`} look="soft" className="w-full">Shopping list for these meals</LinkBtn>}
      <p className="text-xs text-dim">These meals also show in your diary, marked as planned. They count as eaten once you tap "I ate this".</p>
      {ticked && <SelectBar rows={chosen} week={start} onDone={() => setTicked(null)} />}
      <Sheet open={!!open} onClose={() => setOpen(null)} title={open?.name ?? ""}>{open && <Planned p={open} onClose={() => setOpen(null)} />}</Sheet>
      {adding && <AddMeals week={start} first={adding} onClose={() => setAdding(null)} />}
      <Sheet open={helping} onClose={() => setHelping(false)} title="Help me plan">{helping && <Help days={free} planned={planned} onClose={() => setHelping(false)} />}</Sheet>
    </>
  );
}
export function Planned({ p, onClose }: { p: PlannedMeal; onClose: () => void }) {
  const today = useToday();
  const groceries = useLiveQuery(() => db.groceries.toArray(), []);
  const idea = p.ideaId ? IDEA_BY_ID.get(p.ideaId) : undefined;
  const linked = useLiveQuery(() => db.diary.where("date").equals(p.date).filter((d) => d.planId === p.id).count(), [p.id]);
  const [items, setItems] = useState(p.items);
  const amount = (n: number, qty: number) => { const next = items.map((i, k) => (k === n ? { ...i, qty } : i)); setItems(next); void db.plannedMeals.update(p.id, { items: next }); };
  const m = idea && groceries ? matchIdeas(groceries, { avoid: [], goal: null }).find((x) => x.idea.id === idea.id) : undefined;
  return (
    <>
      <p className="text-dim">{MEAL_LABEL[p.meal]}, {midDay(p.date, today)}</p>
      {p.eatenAt ? <p className="font-bold text-mint">Eaten{p.items.length ? " and in your diary" : ""}</p> : p.date <= today && <Btn className="w-full" onClick={() => { void atePlanned({ ...p, items }); onClose(); }}><Check size={18} /> I ate this</Btn>}
      {p.eatenAt && (!!linked || !p.items.length) && <Btn look="soft" className="w-full" onClick={() => { void uneat(p.id); onClose(); }}>I didn't eat this after all</Btn>}
      {p.recipeId && <LinkBtn to={`/recipes/${p.recipeId}`} look="soft" className="w-full">Open the recipe</LinkBtn>}
      {!m && !p.recipeId && p.items.length > 0 && <List>{items.map((i, n) => p.eatenAt ? <Row key={n} title={i.name} sub={`${num(i.qty, 2)} x ${i.servingLabel}`} /> : <div key={n} className="flex items-center gap-3 py-2"><span className="min-w-0 flex-1"><span className="block font-bold break-words">{i.name}</span><span className="block text-sm text-dim">How many? One is {i.servingLabel}</span></span><div className="w-20 flex-none"><NumInput aria-label={`Amount of ${i.name}`} value={i.qty} onChange={(v) => v && amount(n, v)} /></div></div>)}</List>}
      {!p.eatenAt && <Field label="Move to another day"><input type="date" className="field" value={p.date} onChange={(e) => { if (e.target.value) { void moveMeals([p], { date: e.target.value, keepGaps: false, meal: null }); onClose(); } }} /></Field>}
      <Btn look="danger" className="w-full" onClick={() => { void removeMeals([p]); onClose(); }}>Take off the plan</Btn>
      {m && <IdeaDetails m={m} meal={p.meal} onClose={onClose} />}
    </>
  );
}
/** Suggests meals for the empty days. Nothing is saved until you say so, and each day can be swapped. */
function Help({ days, planned, onClose }: { days: string[]; planned: PlannedMeal[]; onClose: () => void }) {
  const today = useToday();
  const { goal, avoid } = useSettings();
  const groceries = useLiveQuery(() => db.groceries.toArray(), []);
  const [meal, setMeal] = useState<MealName>("dinner");
  const [swaps, setSwaps] = useState<Record<string, string>>({});
  const [off, setOff] = useState<string[]>([]);
  if (!groceries) return null;
  const matches = matchIdeas(groceries, { meal, avoid, goal });
  const base = suggestWeek(days, meal, planned, matches);
  const list = base.map((b) => ({ ...b, idea: matches.find((m) => m.idea.id === swaps[b.date])?.idea ?? b.idea }));
  /** The next idea down the sorted list that no other day is already using. */
  const swap = (date: string, id: string) => {
    const at = matches.findIndex((m) => m.idea.id === id), busy = new Set(list.map((l) => l.idea.id));
    const next = matches.map((_, i) => matches[(at + 1 + i) % matches.length].idea).find((i) => !busy.has(i.id)) ?? matches[(at + 1) % matches.length].idea;
    setSwaps({ ...swaps, [date]: next.id });
  };
  const on = list.filter((l) => !off.includes(l.date));
  return (
    <>
      <p className="text-dim">Here are ideas for your empty days. They use what you have at home first{goal ? ", then what suits your goal" : ""}. Swap any you don't fancy.</p>
      <Segments label="Meal" value={meal} onChange={(m) => { setMeal(m); setSwaps({}); setOff([]); }} options={MEALS.map((m) => ({ id: m, name: MEAL_LABEL[m] }))} />
      {!list.length && <p className="font-bold">{matches.length ? "Every day already has one planned." : "Nothing fits the foods you leave out."}</p>}
      <List>{list.map((l) => <div key={l.date} className="flex items-center gap-2 py-1.5"><label className="flex min-h-12 min-w-0 flex-1 items-center gap-3"><input type="checkbox" className="size-6 flex-none accent-[var(--main)]" checked={!off.includes(l.date)} onChange={() => setOff(off.includes(l.date) ? off.filter((x) => x !== l.date) : [...off, l.date])} /><span className="min-w-0"><span className="block text-sm text-dim">{niceDay(l.date, today)}</span><span className="block font-bold">{l.idea.name}</span></span></label><Btn look="soft" className="min-h-11 px-3 text-sm" aria-label={`Swap ${l.idea.name}`} onClick={() => swap(l.date, l.idea.id)}>Swap</Btn></div>)}</List>
      {list.length > 0 && <Btn className="w-full" disabled={!on.length} onClick={() => { void planMeals(on.map((l) => ({ date: l.date, meal, name: l.idea.name, ideaId: l.idea.id, items: ideaItems(l.idea) }))); onClose(); }}>Add {plural(on.length, "meal")} to my plan</Btn>}
    </>
  );
}
