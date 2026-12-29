/** Working on many planned meals at once: adding several in one go, and moving, copying or removing the ticked ones. */
import { useState, type ReactNode } from "react";
import { useLiveQuery } from "dexie-react-hooks";
import { Copy, MoveRight, Trash2, X } from "lucide-react";
import { db } from "@/database/db";
import { MEALS, type MealName, type PlannedMeal } from "@/types/schema";
import { useActiveSession, useToday } from "@/hooks/data";
import { Btn, Field, IconBtn, List, Segments, Sheet } from "@/components/ui";
import { addDays, fromDay, midDay, niceDay } from "@/utils/dates";
import { cx, num, plural } from "@/utils/misc";
import { foodToDraft, totals } from "@/services/nutrition/logic";
import { MEAL_LABEL } from "../nutrition/actions";
import { recipeItem } from "../recipes/actions";
import { copyMeals, moveMeals, planMeals, removeMeals } from "./actions";
import { copiesOf, landOn, layOut, type Choice, type NewMeal } from "./batch";
import { ideaItems } from "./ideas";
import { IdeaList } from "./Ideas";
import { weekDays } from "./logic";

export function TickRow({ on, onChange, title, sub, right }: { on: boolean; onChange: () => void; title: string; sub?: string | undefined; right?: ReactNode }) {
  return <label className="flex min-h-14 items-center gap-3 py-1.5"><input type="checkbox" className="size-6 flex-none accent-[var(--main)]" checked={on} onChange={onChange} /><span className="min-w-0 flex-1"><span className="block font-bold break-words">{title}</span>{sub && <span className="block text-sm text-dim">{sub}</span>}</span>{right}</label>;
}
/** Two weeks of day buttons, starting with the week on screen. Days that have passed can't be chosen. */
function Days({ week, value, onChange, one }: { week: string; value: string[]; onChange: (v: string[]) => void; one?: boolean }) {
  const today = useToday();
  return <div className="space-y-2">{[week, addDays(week, 7)].map((w) => weekDays(w)).filter((ds) => ds[6] >= today).map((ds) => (
    <div key={ds[0]} className="grid grid-cols-7 gap-1" role="group" aria-label={`Week of ${midDay(ds[0], today)}`}>{ds.map((d) => {
      const on = value.includes(d);
      return <button key={d} type="button" disabled={d < today} aria-pressed={on} aria-label={niceDay(d, today)} onClick={() => onChange(one ? [d] : on ? value.filter((x) => x !== d) : [...value, d])} className={cx("flex min-h-13 flex-col items-center justify-center rounded-lg border-2 text-xs font-extrabold disabled:opacity-30", on ? "border-main bg-main text-night" : "border-line text-dim")}><span>{fromDay(d).toLocaleDateString(undefined, { weekday: "short" }).slice(0, 2)}</span><span className="text-sm">{fromDay(d).getDate()}</span></button>;
    })}</div>))}</div>;
}
/** Shows exactly what will be saved, day by day. */
function Preview({ rows }: { rows: Pick<NewMeal, "date" | "meal" | "name" | "scale">[] }) {
  const today = useToday();
  return <ul className="space-y-2 rounded-xl border-2 border-line p-3 text-sm">{[...new Set(rows.map((r) => r.date))].sort().map((d) => <li key={d}><span className="font-bold">{niceDay(d, today)}</span>{rows.filter((r) => r.date === d).sort((a, b) => MEALS.indexOf(a.meal) - MEALS.indexOf(b.meal)).map((r, i) => <span key={i} className="block text-dim">{MEAL_LABEL[r.meal]}: {r.name}{r.scale === 0 ? " (leftovers)" : ""}</span>)}</li>)}</ul>;
}

export function AddMeals({ week, first, onClose }: { week: string; first: string[]; onClose: () => void }) {
  const [meal, setMeal] = useState<MealName>("dinner");
  const [from, setFrom] = useState<"recipes" | "ideas" | "mine" | "type">("ideas");
  const [name, setName] = useState("");
  const [picks, setPicks] = useState<Choice[]>([]);
  const [days, setDays] = useState(first);
  const [how, setHow] = useState<"turns" | "all">("turns");
  const [leftovers, setLeftovers] = useState(true);
  const mine = useLiveQuery(async () => {
    const [foods, meals] = await Promise.all([db.foods.toArray(), db.savedMeals.toArray()]);
    return [...meals.map((m) => ({ id: m.id, name: m.name, items: m.items })), ...foods.filter((f) => f.source === "recipe").map((f) => ({ id: f.id, name: f.name, items: [foodToDraft(f)] }))];
  }, []);
  const recipes = useLiveQuery(() => db.recipes.orderBy("name").toArray(), []);
  const keyOf = (id: string) => `${meal}:${id}`, on = (id: string) => picks.some((p) => p.key === keyOf(id));
  const toggle = (id: string, c: Omit<Choice, "key" | "meal">) => setPicks(on(id) ? picks.filter((p) => p.key !== keyOf(id)) : [...picks, { ...c, key: keyOf(id), meal }]);
  // A name still in the box counts too, so it isn't lost if you go straight to Add.
  const typed: Choice[] = name.trim() ? [{ key: keyOf(`typed-${name.trim()}`), name: name.trim(), meal, items: [] }] : [];
  const all = [...picks, ...typed.filter((t) => !picks.some((p) => p.key === t.key))];
  const manyDays = days.length > 1, crowded = manyDays && MEALS.some((m) => all.filter((p) => p.meal === m).length > 1);
  const mode = crowded ? how : "turns";
  const canShare = layOut(all, days, mode, true).some((r) => r.scale === 0);
  const rows = layOut(all, days, mode, leftovers);
  const [checking, setChecking] = useState(false);
  const save = () => { void planMeals(rows); onClose(); };
  if (checking) return (
    <Sheet open onClose={onClose} title="Check and add" foot={<><Btn look="soft" onClick={() => setChecking(false)}>Back</Btn><Btn disabled={!rows.length} onClick={save}>Add {plural(rows.length, "meal")}</Btn></>}>
      {all.length > 0 && <div><h3 className="mb-1 text-lg">Your picks</h3><List>{all.map((p) => <div key={p.key} className="flex items-center gap-2"><span className="min-w-0 flex-1"><span className="block font-bold break-words">{p.name}</span><span className="block text-sm text-dim">{MEAL_LABEL[p.meal]}</span></span><IconBtn label={`Take out ${p.name}, ${MEAL_LABEL[p.meal]}`} onClick={() => { if (picks.some((x) => x.key === p.key)) setPicks(picks.filter((x) => x.key !== p.key)); else setName(""); }}><X size={18} /></IconBtn></div>)}</List></div>}
      {crowded && <Segments label="How to share them out" value={how} onChange={setHow} options={[{ id: "turns", name: "Take turns" }, { id: "all", name: "All of them, every day" }]} />}
      {canShare && <TickRow on={leftovers} onChange={() => setLeftovers(!leftovers)} title="Cook once, eat leftovers" sub="For recipes that serve more than one. The food is only on your shopping list once." />}
      {rows.length > 0 && <Preview rows={rows} />}
    </Sheet>
  );
  return (
    <Sheet open onClose={onClose} title="Add meals" foot={<Btn disabled={!rows.length} onClick={() => (rows.length === 1 ? save() : setChecking(true))}>{!all.length ? "Tick a meal first" : !days.length ? "Choose a day first" : rows.length === 1 ? "Add 1 meal" : `Next: check ${plural(all.length, "pick")}, ${plural(days.length, "day")}`}</Btn>}>
      <div><h3 className="mb-2 text-lg">1. Which days?</h3><Days week={week} value={days} onChange={setDays} /></div>
      <div className="space-y-3"><h3 className="text-lg">2. Tick your meals</h3>
        <Segments label="Which meal?" value={meal} onChange={setMeal} options={MEALS.map((m) => ({ id: m, name: MEAL_LABEL[m] }))} />
        <Segments label="Where from" value={from} onChange={setFrom} options={[{ id: "recipes", name: "Recipes" }, { id: "ideas", name: "Ideas" }, { id: "mine", name: "My meals" }, { id: "type", name: "Type it" }]} />
      </div>
      {from === "recipes" ? recipes?.length ? <List>{recipes.map((r) => <TickRow key={r.id} on={on(r.id)} onChange={() => toggle(r.id, { name: r.name, recipeId: r.id, items: [recipeItem(r)], servings: r.servings })} title={r.name} sub={[r.minutes ? `${r.minutes} min` : "", r.servings ? `serves ${r.servings}` : ""].filter(Boolean).join(", ") || undefined} />)}</List> : <p className="text-sm text-dim">No recipes yet. Add them under Nutrition, Recipes.</p>
        : from === "ideas" ? <IdeaList key={meal} first={meal} picked={picks.filter((p) => p.meal === meal && p.ideaId).map((p) => p.ideaId!)} onPick={(i) => toggle(i.id, { name: i.name, ideaId: i.id, items: ideaItems(i) })} />
        : from === "mine" ? mine?.length ? <List>{mine.map((m) => <TickRow key={m.id} on={on(m.id)} onChange={() => toggle(m.id, { name: m.name, items: m.items })} title={m.name} sub={`${num(totals(m.items).sum.kcal)} kcal`} />)}</List> : <p className="text-sm text-dim">Your saved meals and recipes show up here. Make them under Nutrition, My foods.</p>
        : <><Field label="Meal" hint="Like Dinner at a friend's, or leftovers. It has no ingredients, so it adds nothing to the shopping list."><input className="field" value={name} maxLength={100} onChange={(e) => setName(e.target.value)} /></Field><Btn look="soft" className="w-full" disabled={!name.trim()} onClick={() => { setPicks(all); setName(""); }}>Keep this and type another</Btn></>}
    </Sheet>
  );
}

/** Sits just above the menu while you select meals. */
export function SelectBar({ rows, week, onDone }: { rows: PlannedMeal[]; week: string; onDone: () => void }) {
  const [doing, setDoing] = useState<"move" | "copy" | null>(null);
  const busy = useActiveSession(); // the "Resume workout" bar needs room under this one
  const movable = rows.filter((r) => !r.eatenAt);
  return (
    <>
      <div className="h-28" />
      <div className={cx("fixed inset-x-0 z-20 mx-auto max-w-lg px-3", busy ? "bottom-[calc(env(safe-area-inset-bottom)+128px)]" : "bottom-[calc(env(safe-area-inset-bottom)+70px)]")}>
        <div role="toolbar" aria-label="Selected meals" className="space-y-2 rounded-xl border-2 border-main bg-raised p-3 shadow-xl">
          <div className="flex items-center justify-between"><p className="font-bold" aria-live="polite">{plural(rows.length, "meal")} ticked</p><Btn look="soft" className="min-h-11 px-4 text-sm" onClick={onDone}>Done</Btn></div>
          <div className="grid grid-cols-3 gap-2 [&>*]:px-2 [&>*]:text-sm"><Btn disabled={!movable.length} onClick={() => setDoing("move")}><MoveRight size={16} /> Move</Btn><Btn disabled={!rows.length} onClick={() => setDoing("copy")}><Copy size={16} /> Copy</Btn><Btn look="danger" disabled={!rows.length} onClick={() => { void removeMeals(rows); onDone(); }}><Trash2 size={16} /> Remove</Btn></div>
        </div>
      </div>
      {doing && <Place copy={doing === "copy"} rows={doing === "copy" ? rows : movable} stay={doing === "copy" ? 0 : rows.length - movable.length} week={week} onClose={() => setDoing(null)} onDone={onDone} />}
    </>
  );
}
function Place({ copy, rows, stay, week, onClose, onDone }: { copy: boolean; rows: PlannedMeal[]; stay: number; week: string; onClose: () => void; onDone: () => void }) {
  const [days, setDays] = useState<string[]>([]);
  const [gaps, setGaps] = useState<"keep" | "same">("keep");
  const [meal, setMeal] = useState<MealName | "">("");
  const spread = new Set(rows.map((r) => r.date)).size > 1, keepGaps = spread && gaps === "keep";
  const to = { dates: days, keepGaps, meal: meal || null };
  const preview = copy ? copiesOf(rows, to) : landOn(rows, to).map((l) => ({ ...l.from, date: l.date, meal: l.meal }));
  const word = copy ? "Copy" : "Move";
  return (
    <Sheet open onClose={onClose} title={`${word} ${plural(rows.length, "meal")}`} foot={<Btn disabled={!days.length} onClick={() => { void (copy ? copyMeals(rows, to) : moveMeals(rows, { date: days[0], keepGaps, meal: to.meal })); onDone(); }}>{!days.length ? "Choose a day first" : copy ? `Add ${plural(preview.length, "copy", "copies")}` : `Move ${plural(rows.length, "meal")}`}</Btn>}>
      {stay > 0 && <p className="text-sm text-dim">{plural(stay, "meal")} you already ate will stay where {stay === 1 ? "it is" : "they are"}.</p>}
      {spread && <Segments label="How to place them" value={gaps} onChange={setGaps} options={[{ id: "keep", name: "Separate days" }, { id: "same", name: "All on one day" }]} />}
      <div><h3 className="mb-1 text-lg">{keepGaps ? "Which day does the first one go on?" : "Which day?"}</h3>{copy && <p className="mb-2 text-sm text-dim">You can tick more than one day.</p>}<Days week={week} value={days} onChange={setDays} one={!copy} /></div>
      <Field label="Meal"><select className="field" value={meal} onChange={(e) => setMeal(e.target.value as MealName | "")}><option value="">Keep as they are</option>{MEALS.map((m) => <option key={m} value={m}>Change to {MEAL_LABEL[m].toLowerCase()}</option>)}</select></Field>
      {preview.length > 0 && <Preview rows={preview} />}
    </Sheet>
  );
}
