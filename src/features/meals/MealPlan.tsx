/** The week's meals. A plan is only a plan: the food diary changes when you tap "I ate this". */
import { useState } from "react";
import { useLiveQuery } from "dexie-react-hooks";
import { Check, ChevronLeft, ChevronRight, Plus, Sparkles } from "lucide-react";
import { db } from "@/database/db";
import { MEALS, type MealName, type PlannedMeal } from "@/types/schema";
import { useSettings, useToday } from "@/hooks/data";
import { Btn, Card, CardHead, Field, IconBtn, LinkBtn, List, Row, Segments, Sheet } from "@/components/ui";
import { addDays, midDay, niceDay, shortDay, weekStart } from "@/utils/dates";
import { cx, num, plural } from "@/utils/misc";
import { foodToDraft, totals, type DraftItem } from "@/services/nutrition/logic";
import { toast } from "@/store/ui";
import { MEAL_LABEL } from "../nutrition/actions";
import { atePlanned, planMeals } from "./actions";
import { IDEA_BY_ID, ideaItems, type Idea } from "./ideas";
import { IdeaDetails, IdeaList } from "./Ideas";
import { planRecipe } from "../recipes/actions";
import { matchIdeas, suggestWeek, weekDays } from "./logic";

type Spot = { date: string; meal: MealName };
export function MealPlan() {
  const today = useToday();
  const [start, setStart] = useState(weekStart(today));
  const days = weekDays(start);
  const planned = useLiveQuery(() => db.plannedMeals.where("date").between(days[0], days[6], true, true).toArray(), [start]);
  const [adding, setAdding] = useState<Spot | null>(null);
  const [open, setOpen] = useState<PlannedMeal | null>(null);
  const [helping, setHelping] = useState(false);
  if (!planned) return null;
  const shown = days.filter((d) => d >= today || planned.some((p) => p.date === d));
  return (
    <>
      <div className="flex items-center justify-between"><IconBtn label="Week before" onClick={() => setStart(addDays(start, -7))}><ChevronLeft /></IconBtn><p className="font-pixel text-lg">{start === weekStart(today) ? "This week" : start === addDays(weekStart(today), 7) ? "Next week" : `${shortDay(days[0])} to ${shortDay(days[6])}`}</p><IconBtn label="Week after" onClick={() => setStart(addDays(start, 7))}><ChevronRight /></IconBtn></div>
      <div className="grid grid-cols-2 gap-2"><Btn disabled={days[6] < today} onClick={() => setHelping(true)}><Sparkles size={18} /> Help me plan</Btn><LinkBtn to="/nutrition/period" look="soft">Plan more days</LinkBtn></div>
      {!shown.length && <Card><p className="text-dim">Nothing was planned this week.</p></Card>}
      {shown.map((d) => {
        const mine = planned.filter((p) => p.date === d).sort((a, b) => MEALS.indexOf(a.meal) - MEALS.indexOf(b.meal) || a.createdAt - b.createdAt);
        return (
          <Card key={d} className={cx(d === today && "border-main")}>
            <CardHead title={niceDay(d, today)} right={d >= today && <Btn look="soft" className="min-h-11 px-3 text-sm" aria-label={`Add a meal, ${midDay(d, today)}`} onClick={() => setAdding({ date: d, meal: "dinner" })}><Plus size={16} /> Add</Btn>} />
            {mine.length ? <List>{mine.map((p) => <Row key={p.id} onClick={() => setOpen(p)} title={p.name} sub={`${MEAL_LABEL[p.meal]}${p.scale === 0 ? ", leftovers" : ""}${p.items.length && totals(p.items).unknown.kcal === 0 ? `, about ${num(totals(p.items).sum.kcal)} kcal` : ""}`} {...(p.eatenAt ? { right: <span className="flex items-center gap-1 text-sm font-bold text-mint"><Check size={16} /> Eaten</span> } : {})} />)}</List> : <p className="text-sm text-dim">Nothing planned.</p>}
          </Card>
        );
      })}
      <p className="text-xs text-dim">Planned meals don't count as eaten. Open one and tap "I ate this" to add it to your diary.</p>
      <Sheet open={!!adding} onClose={() => setAdding(null)} title={adding ? `Add to ${midDay(adding.date, today)}` : ""}>{adding && <AddMeal spot={adding} onClose={() => setAdding(null)} />}</Sheet>
      <Sheet open={!!open} onClose={() => setOpen(null)} title={open?.name ?? ""}>{open && <Planned p={open} onClose={() => setOpen(null)} />}</Sheet>
      <Sheet open={helping} onClose={() => setHelping(false)} title="Help me plan">{helping && <Help days={days.filter((d) => d >= today)} planned={planned} onClose={() => setHelping(false)} />}</Sheet>
    </>
  );
}
function AddMeal({ spot, onClose }: { spot: Spot; onClose: () => void }) {
  const [meal, setMeal] = useState(spot.meal);
  const [from, setFrom] = useState<"recipes" | "ideas" | "mine" | "type">("ideas");
  const [name, setName] = useState("");
  const mine = useLiveQuery(async () => {
    const [foods, meals] = await Promise.all([db.foods.toArray(), db.savedMeals.toArray()]);
    return [...meals.map((m) => ({ id: m.id, name: m.name, items: m.items as DraftItem[] })), ...foods.filter((f) => f.source === "recipe").map((f) => ({ id: f.id, name: f.name, items: [foodToDraft(f)] }))];
  }, []);
  const recipes = useLiveQuery(() => db.recipes.orderBy("name").toArray(), []);
  const add = (n: string, items: DraftItem[], ideaId?: string) => { void planMeals([{ date: spot.date, meal, name: n, items, ...(ideaId ? { ideaId } : {}) }]); onClose(); };
  return (
    <>
      <Field label="Which meal?"><select className="field" value={meal} onChange={(e) => setMeal(e.target.value as MealName)}>{MEALS.map((m) => <option key={m} value={m}>{MEAL_LABEL[m]}</option>)}</select></Field>
      <Segments label="Where from" value={from} onChange={setFrom} options={[{ id: "recipes", name: "Recipes" }, { id: "ideas", name: "Ideas" }, { id: "mine", name: "My meals" }, { id: "type", name: "Type it" }]} />
      {from === "recipes" ? recipes?.length ? <List>{recipes.map((r) => <Row key={r.id} title={r.name} sub={r.minutes ? `${r.minutes} min` : undefined} onClick={() => { void planRecipe(r, spot.date, meal); onClose(); }} right={<Plus size={20} />} />)}</List> : <p className="text-sm text-dim">No recipes yet. Add them under Nutrition, Recipes.</p>
        : from === "ideas" ? <IdeaList key={meal} first={meal} onPick={(i: Idea) => add(i.name, ideaItems(i), i.id)} />
        : from === "mine" ? mine?.length ? <List>{mine.map((m) => <Row key={m.id} title={m.name} sub={`${num(totals(m.items).sum.kcal)} kcal`} onClick={() => add(m.name, m.items)} right={<Plus size={20} />} />)}</List> : <p className="text-sm text-dim">Your saved meals and recipes show up here. Make them under Nutrition, My foods.</p>
        : <><Field label="Meal" hint="Like Dinner at a friend's, or leftovers. It has no ingredients, so it adds nothing to the shopping list."><input className="field" value={name} maxLength={100} onChange={(e) => setName(e.target.value)} /></Field><Btn className="w-full" disabled={!name.trim()} onClick={() => add(name.trim(), [])}>Add to plan</Btn></>}
    </>
  );
}
function Planned({ p, onClose }: { p: PlannedMeal; onClose: () => void }) {
  const today = useToday();
  const groceries = useLiveQuery(() => db.groceries.toArray(), []);
  const idea = p.ideaId ? IDEA_BY_ID.get(p.ideaId) : undefined;
  const m = idea && groceries ? matchIdeas(groceries, { avoid: [], goal: null }).find((x) => x.idea.id === idea.id) : undefined;
  return (
    <>
      <p className="text-dim">{MEAL_LABEL[p.meal]}, {midDay(p.date, today)}</p>
      {p.eatenAt ? <p className="font-bold text-mint">Eaten{p.items.length ? " and in your diary" : ""}</p> : p.date <= today && <Btn className="w-full" onClick={() => { void atePlanned(p); onClose(); }}><Check size={18} /> I ate this</Btn>}
      {p.recipeId && <LinkBtn to={`/recipes/${p.recipeId}`} look="soft" className="w-full">Open the recipe</LinkBtn>}
      {!m && !p.recipeId && p.items.length > 0 && <List>{p.items.map((i, n) => <Row key={n} title={i.name} sub={`${num(i.qty, 2)} x ${i.servingLabel}`} />)}</List>}
      {!p.eatenAt && <Field label="Move to another day"><input type="date" className="field" value={p.date} onChange={(e) => { if (e.target.value) { void db.plannedMeals.update(p.id, { date: e.target.value }); onClose(); toast("Meal moved"); } }} /></Field>}
      <Btn look="danger" className="w-full" onClick={() => { void db.plannedMeals.delete(p.id); onClose(); toast("Taken off the plan", () => void db.plannedMeals.put(p)); }}>Take off the plan</Btn>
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
