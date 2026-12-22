/** A quick look through the pantry: untick what's gone, and write how much is left if you want exact shopping amounts. */
import { useState } from "react";
import { useLiveQuery } from "dexie-react-hooks";
import { Plus } from "lucide-react";
import { db } from "@/database/db";
import type { Grocery } from "@/types/schema";
import { Btn, Card, CardHead, List } from "@/components/ui";
import { guessCategory } from "@/services/walmart/importList";
import { cx, uid } from "@/utils/misc";
import { toDay } from "@/utils/dates";
import { sameFood } from "../recipes/match";

const STAPLES = ["Salt", "Pepper", "Olive oil", "Butter", "Eggs", "Milk", "Rice", "Pasta", "Flour", "Sugar", "Garlic", "Onions", "Soy sauce", "Honey", "Oats", "Bread"];
/** Adds something you have. If it's already in the pantry but used up, it's switched back on instead of doubled. */
export async function stock(name: string): Promise<void> {
  const n = name.trim().slice(0, 200);
  if (!n) return;
  const old = (await db.groceries.toArray()).find((g) => g.name.toLowerCase() === n.toLowerCase());
  if (old) await db.groceries.put({ ...old, used: undefined, quantity: old.used ? undefined : old.quantity });
  else await db.groceries.add({ id: uid(), name: n, category: guessCategory(n), regular: false, origin: "manual", purchaseDate: toDay(), createdAt: Date.now() });
}
export function PantryCheck() {
  const list = useLiveQuery(() => db.groceries.orderBy("name").toArray(), []);
  const [text, setText] = useState("");
  if (!list) return null;
  const chips = STAPLES.filter((s) => !list.some((g) => !g.used && sameFood(g.name, s)));
  const cats = [...new Set(list.map((g) => g.category))].sort();
  return (
    <>
      <p className="text-dim">Untick what you've run out of. Write how much is left, like "500 g" or "6", to get exact amounts on your grocery list. Empty means "plenty".</p>
      <form className="flex gap-2" onSubmit={(e) => { e.preventDefault(); void Promise.all(text.split(",").map(stock)); setText(""); }}><input className="field flex-1" aria-label="Add to pantry" placeholder="Add things, with commas between" value={text} onChange={(e) => setText(e.target.value)} /><Btn type="submit" disabled={!text.trim()} aria-label="Add to pantry list"><Plus size={20} /></Btn></form>
      {chips.length > 0 && <div><p className="mb-1.5 text-sm font-bold text-dim">Have any of these? Tap to add</p><div className="flex flex-wrap gap-1.5">{chips.map((s) => <button key={s} type="button" className="min-h-11 rounded-full border-2 border-line bg-raised px-3 text-sm font-bold" onClick={() => void stock(s)}>{s}</button>)}</div></div>}
      {cats.map((c) => <Card key={c}><CardHead title={c} /><List>{list.filter((g) => g.category === c).map((g) => <PantryRow key={g.id} g={g} />)}</List></Card>)}
    </>
  );
}
function PantryRow({ g }: { g: Grocery }) {
  const [left, setLeft] = useState(g.quantity ?? "");
  const saveLeft = () => { if (left.trim() !== (g.quantity ?? "")) void db.groceries.put({ ...g, quantity: left.trim().slice(0, 60) || undefined, origin: "manual" }); };
  return (
    <div className="flex items-center gap-2 py-1">
      <label className="flex min-h-12 min-w-0 flex-1 items-center gap-3"><input type="checkbox" className="size-6 flex-none accent-[var(--main)]" checked={!g.used} onChange={() => void db.groceries.put({ ...g, used: g.used ? undefined : true })} /><span className={cx("min-w-0 font-bold break-words", g.used && "text-dim line-through")}>{g.name}</span></label>
      <input className="field w-24 flex-none px-2 text-sm" aria-label={`How much ${g.name} is left`} placeholder="plenty" disabled={g.used} value={left} onChange={(e) => setLeft(e.target.value)} onBlur={saveLeft} />
    </div>
  );
}
