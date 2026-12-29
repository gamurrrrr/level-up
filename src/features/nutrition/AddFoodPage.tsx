import { useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { useLiveQuery } from "dexie-react-hooks";
import { MessageSquareText, Plus } from "lucide-react";
import { db } from "@/database/db";
import { MEALS, type Food, type MealName } from "@/types/schema";
import { useToday } from "@/hooks/data";
import { Btn, Card, CardHead, LinkBtn, List, PageHead, Row, Segments, Sheet } from "@/components/ui";
import { Icon } from "@/pixel/Px";
import { niceDay } from "@/utils/dates";
import { num, plural } from "@/utils/misc";
import { totals, type DraftItem } from "@/services/nutrition/logic";
import { asMeal, logItems, MEAL_LABEL, rememberFood } from "./actions";
import { FoodForm, newFood, Portion } from "./FoodForms";
import { FoodSearch } from "./FoodSearch";
import { Describe } from "./Describe";

export function AddFoodPage() {
  const [params, setParams] = useSearchParams();
  const nav = useNavigate();
  const today = useToday();
  const date = params.get("date") ?? today;
  const [meal, setMeal] = useState<MealName>(() => asMeal(params.get("meal")));
  const [food, setFood] = useState<Food | null>(null);
  const [form, setForm] = useState<Food | null>(null);
  const [describing, setDescribing] = useState(params.get("describe") === "1");
  const saved = useLiveQuery(() => db.savedMeals.orderBy("name").toArray(), []);
  const pick = (m: MealName) => { setMeal(m); setParams({ date, meal: m }, { replace: true }); };
  const back = () => nav(`/nutrition${date === today ? "" : `?date=${date}`}`, { replace: true });
  const add = async (items: DraftItem[], name?: string) => { await logItems(items, date, meal, name); back(); };
  return (
    <div className="space-y-4">
      <PageHead title={date > today ? "Plan food" : "Add food"} back sub={niceDay(date, today)} />
      <Segments label="Meal" value={meal} onChange={pick} options={MEALS.map((m) => ({ id: m, name: MEAL_LABEL[m] }))} />
      <div className="grid grid-cols-3 gap-2">
        <LinkBtn to={`/nutrition/scan?date=${date}&meal=${meal}`} look="soft" className="flex-col gap-1 py-3 text-sm"><Icon name="barcode" size={26} /> Scan</LinkBtn>
        <Btn look="soft" className="flex-col gap-1 py-3 text-sm" onClick={() => setDescribing(true)}><MessageSquareText size={26} className="text-main" /> Describe</Btn>
        <Btn look="soft" className="flex-col gap-1 py-3 text-sm" onClick={() => setForm(newFood())}><Plus size={26} className="text-main" /> New food</Btn>
      </div>
      <Card><FoodSearch onPick={setFood} /></Card>
      {!!saved?.length && <Card><CardHead icon="heart" title="Saved meals" /><List>{saved.map((m) => <Row key={m.id} title={m.name} sub={`${plural(m.items.length, "food")}, ${num(totals(m.items).sum.kcal)} kcal`} right={<Btn look="soft" className="min-h-11 px-3 text-sm" onClick={() => void add(m.items, m.name)}>Add</Btn>} />)}</List></Card>}
      <Sheet open={!!food} onClose={() => setFood(null)} title={food?.name ?? ""}>{food && <Portion key={food.id} food={food} action={`Add to ${MEAL_LABEL[meal].toLowerCase()}`} onEdit={food.source === "recipe" ? undefined : () => { setForm(food); setFood(null); }} onAdd={async (d) => { await rememberFood(food); await add([d]); }} />}</Sheet>
      <Sheet open={!!form} onClose={() => setForm(null)} title={form?.name ? "Edit food" : "New food"}>{form && <FoodForm food={form} onSaved={(f) => { setForm(null); setFood(f); }} />}</Sheet>
      <Sheet open={describing} onClose={() => setDescribing(false)} title="Describe your meal">{describing && <Describe meal={MEAL_LABEL[meal].toLowerCase()} onSave={(i) => void add(i)} />}</Sheet>
    </div>
  );
}
