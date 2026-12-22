/** The shopping list: what the meal plan needs that you don't have, plus anything you type in. */
import { useState } from "react";
import { useLiveQuery } from "dexie-react-hooks";
import { Plus, X } from "lucide-react";
import { db } from "@/database/db";
import { useToday } from "@/hooks/data";
import { Btn, Card, CardHead, Empty, IconBtn, LinkBtn, List, Segments } from "@/components/ui";
import { addDays, weekStart } from "@/utils/dates";
import { cx, plural } from "@/utils/misc";
import { toast } from "@/store/ui";
import { addShop, putAway, tickRow } from "./actions";
import { shoppingNeeds, shopRows } from "./logic";

export function Shopping() {
  const today = useToday();
  const [which, setWhich] = useState<"this" | "next">("this");
  const [text, setText] = useState("");
  const week = which === "this" ? weekStart(today) : addDays(weekStart(today), 7);
  const data = useLiveQuery(async () => {
    const [planned, groceries, saved] = await Promise.all([db.plannedMeals.where("date").between(which === "this" ? today : week, addDays(week, 6), true, true).toArray(), db.groceries.toArray(), db.shopItems.toArray()]);
    return { rows: shopRows(shoppingNeeds(planned, groceries), saved, week), planned: planned.length };
  }, [week, today, which]);
  if (!data) return null;
  const { rows } = data, bought = rows.filter((r) => r.bought);
  const add = async () => { if (text.trim()) { await addShop(text); setText(""); } };
  const share = async () => {
    const list = rows.filter((r) => !r.bought).map((r) => `- ${r.name}`).join("\n");
    try { if (navigator.share) await navigator.share({ title: "Shopping list", text: list }); else { await navigator.clipboard.writeText(list); toast("List copied"); } } catch { /* closing the share menu is fine */ }
  };
  return (
    <>
      <Segments label="Week" value={which} onChange={setWhich} options={[{ id: "this", name: "This week" }, { id: "next", name: "Next week" }]} />
      <form className="flex gap-2" onSubmit={(e) => { e.preventDefault(); void add(); }}><input className="field flex-1" aria-label="Add something" placeholder="Add something else" value={text} maxLength={120} onChange={(e) => setText(e.target.value)} /><Btn type="submit" disabled={!text.trim()} aria-label="Add to list"><Plus size={20} /></Btn></form>
      {!rows.length && <Card><Empty icon="bag" title={data.planned ? "You have it all!" : "Your list is empty"} action={<LinkBtn to="/nutrition/plan">Plan some meals</LinkBtn>}>{data.planned ? "Everything for your planned meals is in your groceries." : "Plan meals and their ingredients show up here. Things you have at home are skipped."}</Empty></Card>}
      {[...new Set(rows.map((r) => r.category))].map((c) => <Card key={c}><CardHead title={c} /><List>{rows.filter((r) => r.category === c).map((r) => <div key={r.id} className="flex items-center gap-1"><label className="flex min-h-14 min-w-0 flex-1 items-center gap-3 py-1.5"><input type="checkbox" className="size-6 flex-none accent-[var(--main)]" checked={r.bought} onChange={() => void tickRow(r, week, r.bought ? "todo" : "bought")} /><span className="min-w-0"><span className={cx("block font-bold break-words", r.bought && "text-dim line-through")}>{r.name}</span>{r.note && <span className="block text-sm text-dim">{r.note}</span>}</span></label><IconBtn label={`Take ${r.name} off the list`} onClick={() => { if (r.mine) void db.shopItems.delete(r.id); else void tickRow(r, week, "skip"); toast("Taken off the list", () => void tickRow(r, week, r.bought ? "bought" : "todo")); }}><X size={18} /></IconBtn></div>)}</List></Card>)}
      {bought.length > 0 && <Btn className="w-full" onClick={() => void putAway(bought)}>Put {plural(bought.length, "ticked item")} in my groceries</Btn>}
      {rows.some((r) => !r.bought) && <Btn look="soft" className="w-full" onClick={() => void share()}>Send or copy the list</Btn>}
      {rows.length > 0 && <p className="text-xs text-dim">Amounts are a rough guide for one person. Spices and sauces aren't listed, so check the recipe.</p>}
    </>
  );
}
