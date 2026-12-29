/** Meal ideas, sorted by what you already have at home. */
import { useState } from "react";
import { useSearchParams } from "react-router-dom";
import { useLiveQuery } from "dexie-react-hooks";
import { Check, Plus } from "lucide-react";
import { db, saveSettings } from "@/database/db";
import { AVOID, MEALS, type AvoidTag, type MealName } from "@/types/schema";
import { useSettings, useToday } from "@/hooks/data";
import { Btn, Card, CardHead, Empty, List, Note, PageHead, Row, Segments, Sheet } from "@/components/ui";
import { addDays, niceDay } from "@/utils/dates";
import { cx, num } from "@/utils/misc";
import { asMeal, logItems, MEAL_LABEL } from "../nutrition/actions";
import { recipeFit } from "../recipes/match";
import { planIdea } from "./actions";
import { BUY, ideaItems, ideaTotals, type Idea } from "./ideas";
import { matchIdeas, type Match } from "./logic";

const AVOID_LABEL: Record<AvoidTag, string> = { meat: "Meat", fish: "Fish and seafood", dairy: "Dairy", egg: "Eggs", gluten: "Gluten", nuts: "Nuts", soy: "Soy" };

export function IdeasPage() {
  const [params] = useSearchParams();
  return <div className="space-y-4"><PageHead title="Meal ideas" sub="Simple meals for one" back /><IdeaList first={asMeal(params.get("meal"))} /></div>;
}
/** The list on its own. With onPick you tick ideas for the meal plan, for the time of day given in first. */
export function IdeaList({ first, onPick, picked = [] }: { first: MealName; onPick?: (i: Idea) => void; picked?: string[] }) {
  const { goal, avoid } = useSettings();
  const groceries = useLiveQuery(() => db.groceries.toArray(), []);
  const [meal, setMeal] = useState<MealName>(first);
  const [open, setOpen] = useState<Match | null>(null);
  const [filter, setFilter] = useState(false);
  const mine = useLiveQuery(() => db.recipes.toArray(), []);
  if (!groceries || !mine) return null;
  const own = onPick ? [] : mine.filter((r) => r.meals.includes(meal)).map((r) => ({ r, f: recipeFit(r, groceries) })).filter((x) => x.f.have.length).sort((a, b) => a.f.missing.length - b.f.missing.length).slice(0, 4);
  const list = matchIdeas(groceries, { meal, avoid, goal });
  const home = groceries.filter((g) => !g.used).length;
  return (
    <>
      {!onPick && <Segments label="Meal" value={meal} onChange={setMeal} options={MEALS.map((m) => ({ id: m, name: MEAL_LABEL[m] }))} />}
      <div className="flex items-center justify-between gap-2"><p className="text-sm text-dim">{home ? `Sorted by what you have at home${goal ? " and your goal" : ""}.` : "Add groceries to sort these by what you have."}</p><Btn look="soft" className="min-h-11 flex-none px-3 text-sm" onClick={() => setFilter(true)}>{avoid.length ? `Leaving out ${avoid.length}` : "Leave out"}</Btn></div>
      {own.length > 0 && <Card><CardHead icon="book" title="From your recipes" /><List>{own.map(({ r, f }) => <Row key={r.id} to={`/recipes/${r.id}`} title={r.name} sub={f.missing.length ? `Need ${f.missing.slice(0, 4).join(", ")}${f.missing.length > 4 ? ` and ${f.missing.length - 4} more` : ""}` : "You have everything"} />)}</List></Card>}
      {list.map((m) => onPick
        ? <div key={m.idea.id} className="flex items-stretch gap-1"><label className="flex w-11 flex-none items-center justify-center"><input type="checkbox" className="size-6 accent-[var(--main)]" aria-label={`Pick ${m.idea.name}`} checked={picked.includes(m.idea.id)} onChange={() => onPick(m.idea)} /></label><div className="min-w-0 flex-1"><IdeaCard m={m} onOpen={() => setOpen(m)} /></div></div>
        : <IdeaCard key={m.idea.id} m={m} onOpen={() => setOpen(m)} />)}
      {!list.length && <Card><Empty icon="apple" title="Nothing fits">Try leaving out fewer foods.</Empty></Card>}
      <Sheet open={!!open} onClose={() => setOpen(null)} title={open?.idea.name ?? ""}>{open && <IdeaDetails m={open} meal={meal} {...(onPick ? { onPick: (i: Idea) => { onPick(i); setOpen(null); }, on: picked.includes(open.idea.id) } : {})} onClose={() => setOpen(null)} />}</Sheet>
      <Sheet open={filter} onClose={() => setFilter(false)} title="Leave out">
        <p className="text-dim">Meals with these are hidden.</p>
        <div className="grid grid-cols-2 gap-2">{AVOID.map((a) => { const on = avoid.includes(a); return <Btn key={a} look={on ? "main" : "soft"} aria-pressed={on} onClick={() => void saveSettings({ avoid: on ? avoid.filter((x) => x !== a) : [...avoid, a] })}>{on && <Check size={16} />}{AVOID_LABEL[a]}</Btn>; })}</div>
        <Note tone="warn">If you have an allergy, always check the labels too. Brands differ, and sauces and spice mixes often contain gluten, soy or milk.</Note>
      </Sheet>
    </>
  );
}
function IdeaCard({ m, onOpen }: { m: Match; onOpen: () => void }) {
  const n = ideaTotals(m.idea), all = m.idea.items.length;
  return (
    <button type="button" onClick={onOpen} className="card block w-full p-4 text-left active:translate-y-0.5">
      <span className="flex items-start justify-between gap-3"><span className="font-pixel text-lg">{m.idea.name}</span><span className="flex-none text-sm text-dim">{m.idea.minutes} min</span></span>
      <span className={cx("mt-0.5 block text-sm font-bold", m.have.length === all ? "text-mint" : m.have.length ? "text-peach" : "text-dim")}>{m.have.length === all ? "You have everything" : `You have ${m.have.length} of ${all}`}</span>
      {m.have.length > 0 && m.missing.length > 0 && <span className="block text-sm text-dim">Need {m.missing.map((k) => BUY[k].name.toLowerCase()).join(", ")}</span>}
      <span className="mt-2 flex flex-wrap gap-1.5"><span className="chip">{num(n.kcal)} kcal</span><span className="chip">{num(n.protein)} g protein</span>{m.reasons.map((r) => <span key={r} className="chip">{r}</span>)}</span>
    </button>
  );
}
export function IdeaDetails({ m, meal, onPick, on, onClose }: { m: Match; meal: MealName; onPick?: (i: Idea) => void; on?: boolean; onClose: () => void }) {
  const today = useToday();
  const [day, setDay] = useState(today);
  const { idea } = m, n = ideaTotals(idea);
  return (
    <>
      <p className="text-dim">{idea.minutes} minutes, serves 1. About {num(n.kcal)} kcal, {num(n.protein)} g protein, {num(n.carbs)} g carbs, {num(n.fat)} g fat, {num(n.fibre)} g fibre.</p>
      <div><h3 className="mb-2 text-lg">What you need</h3><ul className="space-y-1.5">{idea.items.map(([k, g]) => <li key={k} className="flex items-center gap-2"><span className={cx("flex size-6 flex-none items-center justify-center rounded border-2", m.have.includes(k) ? "border-mint text-mint" : "border-line")}>{m.have.includes(k) && <Check size={14} aria-label="At home" />}</span><span className="flex-1">{BUY[k].name}</span><span className="text-sm text-dim">{g} g{k.endsWith("-cooked") ? " cooked" : ""}</span></li>)}</ul>{idea.extra && <p className="mt-2 text-sm text-dim">Also nice: {idea.extra}.</p>}</div>
      <div><h3 className="mb-2 text-lg">How to make it</h3><ol className="space-y-2">{idea.steps.map((s, i) => <li key={i} className="flex gap-3"><span className="flex size-6 flex-none items-center justify-center rounded bg-main font-pixel text-night">{i + 1}</span><span>{s}</span></li>)}</ol></div>
      {onPick ? <Btn className="w-full" look={on ? "soft" : "main"} onClick={() => onPick(idea)}>{on ? "Take out of my picks" : <><Plus size={18} /> Pick this</>}</Btn> : <>
        <div className="flex gap-2"><select className="field flex-1" aria-label="Day" value={day} onChange={(e) => setDay(e.target.value)}>{Array.from({ length: 7 }, (_, i) => addDays(today, i)).map((d) => <option key={d} value={d}>{niceDay(d, today)}</option>)}</select><Btn className="flex-1" onClick={() => { void planIdea(idea, day, meal); onClose(); }}>Plan it</Btn></div>
        <Btn look="soft" className="w-full" onClick={() => { void logItems(ideaItems(idea), today, meal); onClose(); }}>I'm eating this now, add to diary</Btn>
      </>}
      <p className="text-xs text-dim">Numbers are estimates from USDA foods and don't count extras like sauces. Have more if you're hungrier.</p>
    </>
  );
}
