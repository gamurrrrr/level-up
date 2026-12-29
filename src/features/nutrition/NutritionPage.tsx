import { useState } from "react";
import { useNavigate, useParams, useSearchParams } from "react-router-dom";
import { useLiveQuery } from "dexie-react-hooks";
import { Copy, Heart, Plus } from "lucide-react";
import { db } from "@/database/db";
import { MEALS, type DiaryEntry, type Food, type MealName, type PlannedMeal } from "@/types/schema";
import { useSettings, useToday } from "@/hooks/data";
import { Bar, Btn, Card, CardHead, Empty, Field, LinkBtn, List, NumInput, PageHead, Row, Segments, Sheet } from "@/components/ui";
import { DayNav } from "@/components/DayNav";
import { addDays } from "@/utils/dates";
import { num, plural, uid } from "@/utils/misc";
import { toast } from "@/store/ui";
import { NUTRIENT_LABEL, NUTRIENTS, pickNutrients, scale, totals } from "@/services/nutrition/logic";
import { logItems, MEAL_LABEL } from "./actions";
import { Facts, FoodForm, kcalText, newFood, NutrientInputs, RecipeForm } from "./FoodForms";
import { FoodRow } from "./FoodSearch";
import { Groceries } from "./Groceries";
import { GoalRow } from "../goals/GoalRow";
import { MealPlan, Planned } from "../meals/MealPlan";
import { atePlanned, removeEntry } from "../meals/actions";
import { RecipeList } from "../recipes/Recipes";
import { Shopping } from "../meals/Shopping";

type Tab = "diary" | "plan" | "recipes" | "shopping" | "groceries" | "foods";
export function NutritionPage() {
  const tab = (useParams().tab ?? "diary") as Tab;
  const nav = useNavigate();
  return (
    <div className="space-y-4">
      <PageHead title="Nutrition" />
      <Segments label="Nutrition sections" value={tab} onChange={(t) => nav(t === "diary" ? "/nutrition" : `/nutrition/${t}`, { replace: true })} options={[{ id: "diary", name: "Diary" }, { id: "plan", name: "Meal plan" }, { id: "recipes", name: "Recipes" }, { id: "shopping", name: "Shopping" }, { id: "groceries", name: "Pantry" }, { id: "foods", name: "My foods" }]} />
      {tab === "plan" ? <MealPlan /> : tab === "recipes" ? <RecipeList /> : tab === "shopping" ? <Shopping /> : tab === "foods" ? <MyFoods /> : tab === "groceries" ? <Groceries /> : <Diary />}
    </div>
  );
}
const COLOR = { kcal: "var(--main)", protein: "var(--color-mint)", carbs: "var(--color-peach)", fat: "var(--color-sky)", fibre: "var(--color-sun)" };
function Diary() {
  const today = useToday();
  const [params, setParams] = useSearchParams();
  const date = params.get("date") ?? today;
  const { targets } = useSettings();
  const items = useLiveQuery(async () => (await db.diary.where("date").equals(date).toArray()).sort((a, b) => a.createdAt - b.createdAt), [date]);
  // The same planned meals as on the Meal plan tab. They only count as eaten after "I ate this".
  const planned = useLiveQuery(async () => (await db.plannedMeals.where("date").equals(date).toArray()).filter((p) => !p.eatenAt).sort((a, b) => a.createdAt - b.createdAt), [date]);
  const [edit, setEdit] = useState<DiaryEntry | null>(null);
  const [open, setOpen] = useState<PlannedMeal | null>(null);
  if (!items || !planned) return null;
  const future = date > today, plan = planned.flatMap((p) => p.items);
  const t = totals(future ? [...items, ...plan] : items), both = totals([...items, ...plan]).sum;
  const missing = NUTRIENTS.filter((k) => t.unknown[k] > 0);
  return (
    <>
      <DayNav future date={date} onChange={(d) => setParams(d === today ? {} : { date: d }, { replace: true })} />
      <Card>
        <div className="flex items-end justify-between"><p><span className="font-pixel text-4xl">{num(t.sum.kcal)}</span> <span className="text-dim">{targets.kcal ? `of ${num(targets.kcal)} ` : ""}kcal{future ? " planned" : ""}</span></p></div>
        {!future && plan.length > 0 && <p className="mt-1 text-sm text-dim">Eaten so far. With your planned meals: about {num(both.kcal)} kcal, {num(both.protein)} g protein.</p>}
        {targets.kcal && <div className="mt-2"><Bar label="Calories" value={t.sum.kcal} max={targets.kcal} blocks={22} /></div>}
        <div className="mt-4 grid grid-cols-2 gap-x-5 gap-y-3">{(["protein", "carbs", "fat", "fibre"] as const).map((k) => <div key={k}><p className="mb-1 flex justify-between text-sm"><b>{NUTRIENT_LABEL[k]}</b><span className="tabular-nums">{num(t.sum[k])}{targets[k] ? <span className="text-dim"> / {num(targets[k]!)}</span> : ""} g</span></p>{targets[k] ? <Bar label={NUTRIENT_LABEL[k]} value={t.sum[k]} max={targets[k]!} blocks={12} color={COLOR[k]} /> : null}</div>)}</div>
        {missing.length > 0 && <p className="mt-3 text-xs text-dim">Some foods don't list {missing.map((k) => NUTRIENT_LABEL[k].toLowerCase()).join(", ")}, so the real total is higher.</p>}
        {!targets.kcal && !targets.protein && <LinkBtn to="/goal" look="ghost" className="mt-1 -ml-2.5 text-sm">Set a goal and daily targets</LinkBtn>}
      </Card>
      <GoalRow />
      {MEALS.map((m) => <MealCard key={m} meal={m} date={date} items={items.filter((i) => i.meal === m)} planned={planned.filter((p) => p.meal === m)} onEdit={setEdit} onOpen={setOpen} />)}
      <Sheet open={!!edit} onClose={() => setEdit(null)} title={edit?.name ?? ""}>{edit && <EntryForm key={edit.id} entry={edit} onClose={() => setEdit(null)} />}</Sheet>
      <Sheet open={!!open} onClose={() => setOpen(null)} title={open?.name ?? ""}>{open && <Planned p={open} onClose={() => setOpen(null)} />}</Sheet>
    </>
  );
}
function MealCard({ meal, date, items, planned, onEdit, onOpen }: { meal: MealName; date: string; items: DiaryEntry[]; planned: PlannedMeal[]; onEdit: (e: DiaryEntry) => void; onOpen: (p: PlannedMeal) => void }) {
  const today = useToday();
  const [naming, setNaming] = useState<string | null>(null);
  const before = useLiveQuery(() => db.diary.where("[date+meal]").equals([addDays(date, -1), meal]).toArray(), [date, meal]);
  const strip = (e: DiaryEntry) => { const { id: _i, date: _d, meal: _m, createdAt: _c, planId: _p, ...x } = e; return x; };
  const save = async () => { const id = uid(); await db.savedMeals.add({ id, name: naming!.trim(), items: items.map(strip), createdAt: Date.now() }); setNaming(null); toast("Meal saved. Find it under Add food."); };
  return (
    <Card>
      <CardHead title={MEAL_LABEL[meal]} right={<>{items.length > 0 && <span className="text-sm text-dim">{num(totals(items).sum.kcal)} kcal</span>}<LinkBtn to={`/nutrition/add?date=${date}&meal=${meal}`} look="soft" className="size-11 px-0"><Plus size={20} aria-label={`Add to ${meal}`} /></LinkBtn></>} />
      <List>{items.map((i) => { const n = scale(pickNutrients(i), i.qty); return <Row key={i.id} onClick={() => onEdit(i)} title={i.name} sub={<>{i.servingGrams && (i.qty * 4) % 1 ? `${num(i.qty * i.servingGrams)} g` : `${num(i.qty, 2)} x ${i.servingLabel}`}{i.brand ? `, ${i.brand}` : ""}{i.estimated && <span className="ml-1.5 rounded bg-raised px-1.5 text-xs text-peach">estimate</span>}</>} right={<span className="flex-none text-right text-sm"><b>{n.kcal === null ? "?" : num(n.kcal)}</b> <span className="text-dim">kcal</span><span className="block text-xs text-dim">{n.protein === null ? "?" : num(n.protein)} g protein</span></span>} />; })}</List>
      {planned.length > 0 && <List>{planned.map((p) => { const n = totals(p.items); return <div key={p.id} className="flex items-center gap-2"><button type="button" onClick={() => onOpen(p)} className="min-h-14 min-w-0 flex-1 py-2 text-left"><span className="block font-bold break-words">{p.name}</span><span className="block text-sm text-dim"><span className="mr-1.5 rounded bg-raised px-1.5 text-xs text-main">planned</span>{p.scale === 0 ? "leftovers, " : ""}{p.items.length > 0 && n.unknown.kcal === 0 ? `about ${num(n.sum.kcal)} kcal` : ""}</span></button>{date <= today && <Btn look="soft" className="min-h-11 flex-none px-3 text-sm" aria-label={`I ate ${p.name}`} onClick={() => void atePlanned(p)}>I ate this</Btn>}</div>; })}</List>}
      <div className="flex flex-wrap gap-x-2">
        {!items.length && !planned.length && !!before?.length && <Btn look="ghost" className="-ml-2.5 text-sm" onClick={() => void logItems(before.map(strip), date, meal)}><Copy size={15} /> Copy from the day before</Btn>}
        {items.length > 1 && <Btn look="ghost" className="-ml-2.5 text-sm" onClick={() => setNaming(`My ${MEAL_LABEL[meal].toLowerCase()}`)}><Heart size={15} /> Save as a meal</Btn>}
      </div>
      <Sheet open={naming !== null} onClose={() => setNaming(null)} title="Save this meal" foot={<Btn disabled={!naming?.trim()} onClick={() => void save()}>Save meal</Btn>}><Field label="Name"><input className="field" value={naming ?? ""} onChange={(e) => setNaming(e.target.value)} /></Field></Sheet>
    </Card>
  );
}
function EntryForm({ entry, onClose }: { entry: DiaryEntry; onClose: () => void }) {
  const [e, set] = useState(entry);
  const [more, setMore] = useState(false);
  return (
    <>
      <div className="grid grid-cols-2 gap-3"><Field label={`Amount (x ${e.servingLabel})`}><NumInput value={e.qty} onChange={(v) => v && set({ ...e, qty: v })} /></Field>{e.servingGrams ? <Field label="Grams"><NumInput value={Math.round(e.qty * e.servingGrams * 10) / 10} onChange={(v) => v && set({ ...e, qty: v / e.servingGrams! })} /></Field> : null}</div>
      <Facts n={scale(pickNutrients(e), e.qty)} />
      <Segments label="Meal" value={e.meal} onChange={(meal) => set({ ...e, meal })} options={MEALS.map((m) => ({ id: m, name: MEAL_LABEL[m] }))} />
      {more ? <><p className="text-sm text-dim">Numbers for one serving:</p><NutrientInputs value={pickNutrients(e)} onChange={(n) => set({ ...e, ...n })} /></> : <Btn look="ghost" className="-ml-2.5 text-sm" onClick={() => setMore(true)}>Correct the nutrition numbers</Btn>}
      <div className="flex gap-2"><Btn look="danger" onClick={() => { void removeEntry(entry); onClose(); }}>Remove</Btn><Btn className="flex-1" onClick={() => { void db.diary.put(e); onClose(); }}>Save</Btn></div>
    </>
  );
}
function MyFoods() {
  const foods = useLiveQuery(async () => (await db.foods.toArray()).filter((f) => f.source !== "common").sort((a, b) => a.name.localeCompare(b.name)), []);
  const meals = useLiveQuery(() => db.savedMeals.orderBy("name").toArray(), []);
  const [form, setForm] = useState<{ kind: "food" | "recipe"; food?: Food } | null>(null);
  if (!foods || !meals) return null;
  const recipes = foods.filter((f) => f.source === "recipe"), mine = foods.filter((f) => f.source === "custom"), web = foods.filter((f) => f.source === "openfoodfacts" || f.source === "usda");
  const open = (f: Food) => setForm({ kind: f.source === "recipe" ? "recipe" : "food", food: f });
  const cur = form?.food;
  return (
    <>
      <div className="grid grid-cols-2 gap-2"><Btn look="soft" onClick={() => setForm({ kind: "food" })}><Plus size={18} /> New food</Btn><Btn look="soft" onClick={() => setForm({ kind: "recipe" })}><Plus size={18} /> New mix</Btn></div>
      {!foods.length && !meals.length && <Card><Empty icon="apple" title="Nothing saved yet">Make a food from a label, or mix foods together to get the numbers for one serving. Recipes with steps live in the Recipes tab.</Empty></Card>}
      {recipes.length > 0 && <Card><CardHead icon="book" title="My food mixes" /><List>{recipes.map((f) => <FoodRow key={f.id} f={f} onPick={open} />)}</List></Card>}
      {mine.length > 0 && <Card><CardHead icon="apple" title="My foods" /><List>{mine.map((f) => <FoodRow key={f.id} f={f} onPick={open} />)}</List></Card>}
      {meals.length > 0 && <Card><CardHead icon="heart" title="Saved meals" /><List>{meals.map((m) => <Row key={m.id} title={m.name} sub={`${plural(m.items.length, "food")}, ${kcalText(totals(m.items).sum.kcal)}`} right={<Btn look="ghost" className="text-sm" onClick={() => { void db.savedMeals.delete(m.id); toast("Meal deleted", () => void db.savedMeals.put(m)); }}>Delete</Btn>} />)}</List></Card>}
      {web.length > 0 && <Card><CardHead icon="barcode" title="Saved from online" /><List>{web.map((f) => <FoodRow key={f.id} f={f} onPick={open} />)}</List></Card>}
      <Sheet open={!!form} onClose={() => setForm(null)} title={form?.kind === "recipe" ? "Food mix" : "Food"}>{form && <>
        {form.kind === "recipe" ? <RecipeForm {...(cur ? { food: cur } : {})} onSaved={() => setForm(null)} /> : <FoodForm food={cur ?? newFood()} onSaved={() => setForm(null)} />}
        {cur && <Btn look="danger" className="w-full" onClick={() => { void db.foods.delete(cur.id); setForm(null); toast("Deleted. Your diary keeps what you logged.", () => void db.foods.put(cur)); }}>Delete</Btn>}
      </>}</Sheet>
    </>
  );
}
