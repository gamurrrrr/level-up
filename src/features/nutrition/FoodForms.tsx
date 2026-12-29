/** Forms for a portion, a custom food and a recipe. */
import { useState } from "react";
import { useLiveQuery } from "dexie-react-hooks";
import { Heart, Plus, Trash2 } from "lucide-react";
import { db } from "@/database/db";
import type { Food, Nutrients } from "@/types/schema";
import { Btn, Field, IconBtn, List, Note, NumInput, Row, Segments, Sheet, Stepper } from "@/components/ui";
import { EMPTY, foodToDraft, NUTRIENT_LABEL, NUTRIENTS, pickNutrients, recipePerServing, scale, type DraftItem } from "@/services/nutrition/logic";
import { cx, num, uid } from "@/utils/misc";
import { toast } from "@/store/ui";
import { setFavourite } from "./actions";
import { FoodSearch } from "./FoodSearch";

export const kcalText = (n: number | null) => (n === null ? "calories unknown" : `${num(n)} kcal`);
export function Facts({ n }: { n: Nutrients }) {
  return <div className="grid grid-cols-5 gap-1 rounded-xl border-2 border-line bg-[#171120] p-2 text-center">{NUTRIENTS.map((k) => <div key={k}><p className="font-bold tabular-nums">{n[k] === null ? "?" : num(n[k]!, k === "kcal" ? 0 : 1)}{n[k] !== null && k !== "kcal" && <span className="text-xs text-dim"> g</span>}</p><p className="text-[11px] text-dim">{k === "kcal" ? "kcal" : NUTRIENT_LABEL[k]}</p></div>)}</div>;
}
/** Choose how much you had, by servings or by weight. */
export function Portion({ food, onAdd, action = "Add to diary", onEdit, startQty = 1 }: { food: Food; onAdd: (d: DraftItem) => void; action?: string; onEdit?: () => void; startQty?: number }) {
  const g = food.servingGrams;
  const [by, setBy] = useState<"servings" | "grams">("servings");
  const [qty, setQty] = useState<number | null>(startQty);
  const fav = useLiveQuery(async () => !!(await db.foods.get(food.id))?.favourite, [food.id]);
  const n = scale(pickNutrients(food), qty ?? 0);
  return (
    <>
      <div className="flex items-start gap-2"><div className="min-w-0 flex-1">{food.brand && <p className="text-sm text-dim">{food.brand}</p>}<p className="text-sm text-dim">One serving: {food.servingLabel}{g && !food.servingLabel.includes(`${g} g`) ? ` (${num(g, 1)} g)` : ""}</p></div><IconBtn label={fav ? "Remove from favourites" : "Add to favourites"} aria-pressed={!!fav} onClick={() => void setFavourite(food, !fav)}><Heart className={cx(fav && "fill-pop text-pop")} /></IconBtn></div>
      {!!g && <Segments label="Measure by" value={by} onChange={setBy} options={[{ id: "servings", name: "Servings" }, { id: "grams", name: "Grams" }]} />}
      {by === "servings" || !g ? <div className="flex items-end gap-2"><div className="flex-1"><Field label="Servings"><NumInput value={qty} onChange={setQty} /></Field></div><Stepper label="servings" value={qty ?? 0} step={0.5} min={0} onChange={setQty} /></div>
        : <Field label="Grams"><NumInput value={qty === null ? null : Math.round(qty * g * 10) / 10} onChange={(v) => setQty(v === null ? null : v / g)} /></Field>}
      <Facts n={n} />
      {NUTRIENTS.some((k) => food[k] === null) && <p className="text-sm text-dim">"?" means the source does not list it. It is left out of your totals, not counted as zero.</p>}
      {food.source === "openfoodfacts" && <p className="text-xs text-dim">From Open Food Facts. Check it against the label.</p>}
      <div className="flex gap-2">{onEdit && <Btn look="soft" onClick={onEdit}>Edit food</Btn>}<Btn className="flex-1" disabled={!qty} onClick={() => qty && onAdd(foodToDraft(food, Math.round(qty * 1000) / 1000))}>{action}</Btn></div>
    </>
  );
}
export const NutrientInputs = ({ value, onChange }: { value: Nutrients; onChange: (n: Nutrients) => void }) => <div className="grid grid-cols-2 gap-3">{NUTRIENTS.map((k) => <Field key={k} label={`${NUTRIENT_LABEL[k]} (${k === "kcal" ? "kcal" : "g"})`}><NumInput value={value[k]} placeholder="Unknown" onChange={(v) => onChange({ ...value, [k]: v })} /></Field>)}</div>;

export const newFood = (x: Partial<Food> = {}): Food => ({ ...EMPTY, id: `my-${uid()}`, name: "", source: "custom", servingLabel: "1 serving", updatedAt: Date.now(), ...x });
export function FoodForm({ food, onSaved }: { food: Food; onSaved: (f: Food) => void }) {
  const [f, set] = useState(food);
  const save = async () => {
    // Editing a built-in food makes your own version, so the original stays right.
    const own: Food = { ...pickNutrients(f), id: f.source === "common" ? `my-${uid()}` : f.id, name: f.name.trim(), source: f.source === "common" ? "custom" : f.source, servingLabel: f.servingLabel.trim() || "1 serving", updatedAt: Date.now(), ...(f.brand ? { brand: f.brand } : {}), ...(f.barcode ? { barcode: f.barcode } : {}), ...(f.servingGrams ? { servingGrams: f.servingGrams } : {}), ...(f.favourite ? { favourite: true } : {}), ...(f.lastUsed ? { lastUsed: f.lastUsed } : {}), ...(f.uses ? { uses: f.uses } : {}) };
    await db.foods.put(own); toast("Food saved"); onSaved(own);
  };
  return (
    <>
      <Field label="Name"><input className="field" value={f.name} onChange={(e) => set({ ...f, name: e.target.value })} /></Field>
      <Field label="Brand (optional)"><input className="field" value={f.brand ?? ""} onChange={(e) => set({ ...f, brand: e.target.value || undefined })} /></Field>
      <div className="grid grid-cols-2 gap-3"><Field label="One serving is"><input className="field" value={f.servingLabel} placeholder="1 cup" onChange={(e) => set({ ...f, servingLabel: e.target.value })} /></Field><Field label="Weight in grams"><NumInput value={f.servingGrams ?? null} placeholder="Optional" onChange={(v) => set({ ...f, servingGrams: v || undefined })} /></Field></div>
      <p className="text-sm text-dim">Copy the numbers for one serving from the label. Leave a box empty if you don't know.</p>
      <NutrientInputs value={f} onChange={(n) => set({ ...f, ...n })} />
      {f.barcode && <p className="text-sm text-dim">Barcode {f.barcode}. Next time you scan it, this food comes up.</p>}
      <Btn className="w-full" disabled={!f.name.trim()} onClick={() => void save()}>Save food</Btn>
    </>
  );
}
export function RecipeForm({ food, onSaved }: { food?: Food; onSaved: (f: Food) => void }) {
  const [name, setName] = useState(food?.name ?? "");
  const [servings, setServings] = useState(food?.recipe?.servings ?? 2);
  const [items, setItems] = useState(food?.recipe?.items ?? []);
  const [picking, setPicking] = useState(false);
  const [chosen, setChosen] = useState<Food | null>(null);
  const per = items.length ? recipePerServing(items, servings) : EMPTY;
  const save = async () => { const f: Food = { ...(food ?? newFood({ id: `my-${uid()}` })), ...per, source: "recipe", name: name.trim(), servingLabel: food?.servingLabel ?? "1 serving", recipe: { servings, items }, updatedAt: Date.now() }; await db.foods.put(f); toast("Recipe saved"); onSaved(f); };
  return (
    <>
      <Field label="Recipe name"><input className="field" value={name} onChange={(e) => setName(e.target.value)} /></Field>
      <div><p className="mb-1 text-sm font-bold text-dim">It makes how many servings?</p><Stepper label="servings" value={servings} min={1} max={50} onChange={setServings} /></div>
      <List>{items.map((x, i) => <Row key={i} title={x.name} sub={kcalText(x.food.kcal === null ? null : x.food.kcal * x.qty)} right={<><span className="flex flex-none items-center gap-1 text-dim">×<span className="w-16"><NumInput aria-label={`How many portions of ${x.name}`} className="px-1 text-center" value={x.qty} onChange={(v) => { if (v) setItems(items.map((y, n) => (n === i ? { ...y, qty: v } : y))); }} /></span></span><IconBtn label={`Remove ${x.name}`} onClick={() => setItems(items.filter((_, n) => n !== i))}><Trash2 size={18} /></IconBtn></>} />)}</List>
      <Btn look="soft" className="w-full" onClick={() => setPicking(true)}><Plus size={18} /> Add ingredient</Btn>
      {items.length > 0 && <div><p className="mb-1 text-sm font-bold text-dim">Per serving</p><Facts n={per} /></div>}
      <Btn className="w-full" disabled={!name.trim() || !items.length} onClick={() => void save()}>Save recipe</Btn>
      <Sheet open={picking} onClose={() => { setPicking(false); setChosen(null); }} title={chosen ? chosen.name : "Add ingredient"}>{chosen ? <Portion food={chosen} action="Add ingredient" onAdd={(d) => { setItems([...items, { name: d.name, qty: d.qty, food: pickNutrients(d) }]); setPicking(false); setChosen(null); }} /> : <FoodSearch onPick={setChosen} />}</Sheet>
    </>
  );
}
export const EstimateNote = () => <Note>These are estimates. Change anything that looks off before you save.</Note>;
