/** "14 days, 5 lunches, 13 dinners": pick a stretch of time, get a plan, then one grocery list. */
import { useState, type ComponentProps } from "react";
import { useNavigate } from "react-router-dom";
import { useLiveQuery } from "dexie-react-hooks";
import { db, saveSettings } from "@/database/db";
import { MEALS, type MealName } from "@/types/schema";
import { useSettings, useToday } from "@/hooks/data";
import { Btn, Card, CardHead, Field, LinkBtn, List, Note, PageHead, Segments, Stepper, Toggle } from "@/components/ui";
import { addDays, niceDay, shortDay } from "@/utils/dates";
import { num, plural } from "@/utils/misc";
import { MEAL_LABEL } from "../nutrition/actions";
import { matchIdeas } from "../meals/logic";
import { savePeriod } from "./actions";
import { recipeFit } from "./match";
import { maxMeals, pickId, planPeriod, swapSlot, type Pick, type Slot, type Wish } from "./period";

export function PeriodPage() {
  const nav = useNavigate();
  return <div className="space-y-4"><PageHead title="Plan and shop" sub="One plan, one grocery list" back="/nutrition/recipes" /><PeriodPlanner onDone={() => nav("/nutrition/shopping?for=trip")} /></div>;
}
/** A name on the left, a number on the right. */
const Count = ({ name, ...p }: { name: string } & ComponentProps<typeof Stepper>) => <div className="flex items-center justify-between gap-3"><span className="font-bold">{name}</span><div className="w-44 flex-none"><Stepper {...p} /></div></div>;
type From = "recipes" | "both";
export function PeriodPlanner({ start, onDone }: { start?: string; onDone: () => void }) {
  const today = useToday();
  const { goal, avoid } = useSettings();
  const [w, setW] = useState<Wish>({ start: start && start > today ? start : today, days: 7, counts: { breakfast: 0, lunch: 0, dinner: 7, snacks: 0 }, people: 1, leftovers: true });
  const [from, setFrom] = useState<From>("both");
  const [slots, setSlots] = useState<Slot[] | null>(null);
  const data = useLiveQuery(async () => ({ recipes: await db.recipes.toArray(), pantry: await db.groceries.toArray(), planned: await db.plannedMeals.where("date").between(w.start, addDays(w.start, w.days - 1), true, true).toArray() }), [w.start, w.days]);
  if (!data) return null;
  const part = (r: (typeof data.recipes)[number]) => { const f = recipeFit(r, data.pantry); return f.have.length / Math.max(1, f.have.length + f.missing.length); };
  const mine = data.recipes.map((r) => ({ r, s: Number(r.favourite) + part(r) })).sort((a, b) => b.s - a.s || b.r.createdAt - a.r.createdAt).map((x) => x.r);
  const options = Object.fromEntries(MEALS.map((meal) => [meal, [...mine.filter((r) => r.meals.includes(meal)).map((recipe): Pick => ({ kind: "recipe", recipe })), ...(from === "both" ? matchIdeas(data.pantry, { meal, avoid, goal }).map((m): Pick => ({ kind: "idea", idea: m.idea })) : [])]])) as Record<MealName, Pick[]>;
  const nameOf = (p: Pick) => (p.kind === "recipe" ? p.recipe.name : p.idea.name);
  const setDays = (days: number) => setW({ ...w, days, counts: Object.fromEntries(MEALS.map((m) => [m, m === "dinner" && w.counts.dinner === w.days ? days : Math.min(w.counts[m], maxMeals(m, days))])) as Wish["counts"] });
  const total = MEALS.reduce((n, m) => n + w.counts[m], 0), last = addDays(w.start, w.days - 1);
  if (slots) {
    const short = MEALS.filter((m) => slots.filter((s) => s.meal === m).length < w.counts[m]);
    const save = async () => { await savePeriod(slots); await saveSettings({ trip: { start: w.start, days: w.days } }); onDone(); };
    return (
      <>
        <p className="text-dim">Here's a plan for {shortDay(w.start)} to {shortDay(last)}. Tap a meal to change it. Nothing is saved yet.</p>
        {short.length > 0 && <Note tone="warn">{short.map((m) => { const n = slots.filter((s) => s.meal === m).length; return `${MEAL_LABEL[m]}: ${n} of ${w.counts[m]}.`; }).join(" ")} {short.some((m) => !options[m].length) ? "You have no recipes marked for that meal yet, so add some or include the app's ideas." : "The other days already have one planned."}</Note>}
        {[...new Set(slots.map((s) => s.date))].sort().map((d) => <Card key={d}><CardHead title={niceDay(d, today)} /><div className="space-y-3">{slots.map((s, i) => s.date === d && <Field key={i} label={`${MEAL_LABEL[s.meal]}${s.scale ? s.pick.kind === "recipe" && s.pick.recipe.servings ? `, cook ${plural(s.scale * s.pick.recipe.servings, "serving")}` : "" : ", leftovers"}`}>
          <select className="field" value={pickId(s.pick)} onChange={(e) => { const p = options[s.meal].find((x) => pickId(x) === e.target.value); if (p) setSlots(swapSlot(slots, i, p, w.people)); }}>{options[s.meal].map((p) => <option key={pickId(p)} value={pickId(p)}>{nameOf(p)}</option>)}</select></Field>)}</div></Card>)}
        <div className="flex gap-2"><Btn look="soft" onClick={() => setSlots(null)}>Back</Btn><Btn className="flex-1" disabled={!slots.length} onClick={() => void save()}>Save and make my list</Btn></div>
      </>
    );
  }
  return (
    <>
      <Card className="space-y-4">
        <Field label="Start on"><input type="date" className="field" min={today} value={w.start} onChange={(e) => { if (e.target.value >= today) setW({ ...w, start: e.target.value }); }} /></Field>
        <div><p className="mb-1 text-sm font-bold text-dim">For how long?</p><Segments label="For how long" value={[7, 14, 21].includes(w.days) ? String(w.days) : ""} onChange={(d) => setDays(Number(d))} options={[{ id: "7", name: "1 week" }, { id: "14", name: "2 weeks" }, { id: "21", name: "3 weeks" }]} /></div>
        <Count name="Days" label="Days" value={w.days} min={1} max={31} onChange={setDays} />
      </Card>
      <Card><CardHead icon="calendar" title="How many of each?" /><List>{MEALS.map((m) => <div key={m} className="py-2"><Count name={MEAL_LABEL[m]} label={MEAL_LABEL[m]} value={w.counts[m]} min={0} max={maxMeals(m, w.days)} onChange={(n) => setW({ ...w, counts: { ...w.counts, [m]: n } })} /></div>)}</List></Card>
      <Card className="space-y-3"><Count name="How many people?" label="People" value={w.people} min={1} max={12} onChange={(people) => setW({ ...w, people })} />
        <Toggle label="Cook once, eat leftovers" hint="If a recipe serves more, it fills the next days too, up to 3 days later" on={w.leftovers} onChange={(leftovers) => setW({ ...w, leftovers })} />
        <Segments label="Meals from" value={from} onChange={setFrom} options={[{ id: "both", name: "My recipes, then ideas" }, { id: "recipes", name: "Only my recipes" }]} />
        <p className="text-sm text-dim">{data.recipes.length ? `You have ${plural(data.recipes.length, "recipe")}. Favourites and ones that fit your pantry come first.` : "You have no recipes yet, so this uses the app's meal ideas."}</p></Card>
      <Btn className="w-full" disabled={!total} onClick={() => setSlots(planPeriod(w, options, data.planned))}>Make a plan for {num(total)} meals</Btn>
      {!data.pantry.length && <LinkBtn to="/nutrition/groceries" look="ghost" className="w-full text-sm">Fill in your pantry first, so you don't buy doubles</LinkBtn>}
    </>
  );
}
