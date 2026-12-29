/** The shopping list: what the meal plan needs that you don't have, plus anything you type in. */
import { useState } from "react";
import { useSearchParams } from "react-router-dom";
import { useLiveQuery } from "dexie-react-hooks";
import { Plus, X } from "lucide-react";
import { db } from "@/database/db";
import { useSettings, useToday } from "@/hooks/data";
import { Btn, Card, CardHead, Empty, IconBtn, LinkBtn, List, Segments, Sheet } from "@/components/ui";
import { addDays, shortDay, weekStart } from "@/utils/dates";
import { cx, plural } from "@/utils/misc";
import { toast } from "@/store/ui";
import { addShop, putAway, tickRow } from "./actions";
import { hiddenRows, shoppingPlan, shopRows } from "./logic";

export function Shopping() {
  const today = useToday();
  const { trip } = useSettings();
  const [params, setParams] = useSearchParams();
  const tripEnd = trip ? addDays(trip.start, trip.days - 1) : "", hasTrip = !!trip && tripEnd >= today;
  const [text, setText] = useState("");
  const [home, setHome] = useState(false);
  const [off, setOff] = useState(false);
  const monday = weekStart(today);
  const ahead = useLiveQuery(async () => (await db.plannedMeals.where("date").aboveOrEqual(today).toArray()).filter((p) => !p.eatenAt).map((p) => p.date), [today]);
  const asked = params.get("for") ?? "", inTrip = (d: string) => hasTrip && d >= trip!.start && d <= tripEnd;
  const meals = (w: string) => (ahead ?? []).filter((d) => weekStart(d) === w).length;
  // This week, next week, and any later week that has meals planned.
  const weeks = [...new Set([monday, addDays(monday, 7), ...(ahead ?? []).map(weekStart), ...(/^\d{4}-\d\d-\d\d$/.test(asked) && weekStart(asked) >= monday ? [weekStart(asked)] : [])])].sort();
  const wanted = asked === "this" ? monday : asked === "next" ? addDays(monday, 7) : weeks.includes(weekStart(asked || monday)) && asked && asked !== "trip" ? weekStart(asked) : "";
  // A stretch of days you planned has its own list. A week that lies fully inside it opens that list, so nothing is ticked twice.
  const inside = wanted && asked !== "this" && asked !== "next" && inTrip(wanted > today ? wanted : today) && inTrip(addDays(wanted, 6));
  const which = hasTrip && (asked === "trip" || !wanted || inside) ? "trip" : wanted || (meals(monday) ? monday : weeks.find((w) => meals(w)) ?? monday);
  const week = which === "trip" ? trip!.start : which;
  const last = which === "trip" ? tripEnd : addDays(week, 6), from = week > today ? week : today;
  const other = (ahead ?? []).filter((d) => d < from || d > last), otherWeek = other.length ? weekStart([...other].sort()[0]) : "";
  const weekName = (w: string) => (w === monday ? "This week" : w === addDays(monday, 7) ? "Next week" : `${shortDay(w)} to ${shortDay(addDays(w, 6))}`);
  const data = useLiveQuery(async () => {
    const [span, groceries, saved, recipes, foods] = await Promise.all([db.plannedMeals.where("date").between(week, last, true, true).toArray(), db.groceries.toArray(), db.shopItems.toArray(), db.recipes.toArray(), db.foods.toArray()]);
    const planned = span.filter((p) => p.date >= from), plan = shoppingPlan(planned, groceries, recipes, foods);
    const all = shoppingPlan(span.map((p) => ({ ...p, eatenAt: undefined })), [], recipes, foods).needs;
    return { rows: shopRows(plan.needs, saved, week, all), hidden: hiddenRows(plan.needs, saved, week), home: plan.home, planned: planned.length };
  }, [week, from, last]);
  if (!data || !ahead) return null;
  const { rows } = data, bought = rows.filter((r) => r.bought);
  const add = async () => { if (text.trim()) { await addShop(text); setText(""); } };
  const share = async () => {
    const list = rows.filter((r) => !r.bought).map((r) => `- ${r.name}${r.amount ? `: ${r.amount}` : ""}`).join("\n");
    try { if (navigator.share) await navigator.share({ title: "Shopping list", text: list }); else { await navigator.clipboard.writeText(list); toast("List copied"); } } catch { /* closing the share menu is fine */ }
  };
  return (
    <>
      <Segments label="Which days" value={which} onChange={(v) => setParams({ for: v === monday ? "this" : v === addDays(monday, 7) ? "next" : v }, { replace: true })} options={[...(hasTrip ? [{ id: "trip", name: `${shortDay(trip!.start)} to ${shortDay(tripEnd)}` }] : []), ...weeks.map((w) => ({ id: w, name: weekName(w) }))]} />
      <p className="text-sm text-dim">This list follows your meal plan and changes when it does.{other.length > 0 && <> You have {plural(other.length, "more meal")} planned outside these days. <button type="button" className="min-h-11 font-bold text-main underline" onClick={() => setParams({ for: otherWeek === monday ? "this" : otherWeek === addDays(monday, 7) ? "next" : otherWeek }, { replace: true })}>See {weekName(otherWeek).replace(/^[TN]/, (c) => c.toLowerCase())}</button></>}</p>
      <LinkBtn to="/nutrition/period" look="soft" className="w-full">Plan a stretch of days</LinkBtn>
      <form className="flex gap-2" onSubmit={(e) => { e.preventDefault(); void add(); }}><input className="field flex-1" aria-label="Add something" placeholder="Add something else" value={text} maxLength={120} onChange={(e) => setText(e.target.value)} /><Btn type="submit" disabled={!text.trim()} aria-label="Add to list"><Plus size={20} /></Btn></form>
      {!rows.length && <Card><Empty icon="bag" title={data.planned ? "You have it all!" : "Your list is empty"} {...(data.planned ? {} : { action: <LinkBtn to="/nutrition/plan">Plan some meals</LinkBtn> })}>{data.planned ? "Everything for your planned meals is in your pantry." : "Plan meals and their ingredients show up here. Things you have at home are skipped."}</Empty></Card>}
      {[...new Set(rows.map((r) => r.category))].map((c) => <Card key={c}><CardHead title={c} /><List>{rows.filter((r) => r.category === c).map((r) => <div key={r.id} className="flex items-center gap-1"><label className="flex min-h-14 min-w-0 flex-1 items-center gap-3 py-1.5"><input type="checkbox" className="size-6 flex-none accent-[var(--main)]" checked={r.bought} onChange={() => void tickRow(r, week, r.bought ? "todo" : "bought")} /><span className="min-w-0"><span className={cx("block font-bold break-words", r.bought && "text-dim line-through")}>{r.name}{r.amount && <span className="font-normal">, {r.amount}</span>}</span>{r.note && <span className="block text-sm text-dim">{r.note}</span>}</span></label><IconBtn label={`Take ${r.name} off the list`} onClick={() => { if (r.mine || r.extra) void db.shopItems.delete(r.id); else void tickRow(r, week, "skip"); toast("Taken off the list", () => void tickRow(r, week, r.bought ? "bought" : "todo")); }}><X size={18} /></IconBtn></div>)}</List></Card>)}
      {data.home.length > 0 && <Card><CardHead icon="check" title="Already in your pantry" /><p className="text-sm text-dim">{plural(data.home.length, "thing")} left off this list{data.home.some((h) => h.check) ? `. Please check the amount of ${data.home.filter((h) => h.check).length}` : ""}.</p><Btn look="soft" className="mt-3 w-full" onClick={() => setHome(true)}>See them</Btn></Card>}
      {data.hidden.length > 0 && <Btn look="ghost" className="w-full text-sm" onClick={() => setOff(true)}>You took {plural(data.hidden.length, "item")} off this list</Btn>}
      <Sheet open={off} onClose={() => setOff(false)} title="Taken off the list">
        <p className="text-dim">Your meals still use these. Put back anything you need to buy.</p>
        <List>{data.hidden.map((h) => <div key={h.id} className="flex items-center gap-2 py-2"><span className="min-w-0 flex-1 font-bold break-words">{h.name}</span><Btn look="soft" className="min-h-11 flex-none px-3 text-sm" aria-label={`Put back ${h.name}`} onClick={() => void db.shopItems.delete(h.id)}>Put back</Btn></div>)}</List>
      </Sheet>
      <Sheet open={home} onClose={() => setHome(false)} title="Already in your pantry">
        <p className="text-dim">These match something you have at home. If it isn't enough, add it to the list.</p>
        <List>{data.home.map((h) => <div key={h.name} className="flex items-center gap-2 py-2"><span className="min-w-0 flex-1"><span className="block font-bold break-words">{h.name}{h.need && <span className="font-normal">, need {h.need}</span>}</span><span className={cx("block text-sm", h.check ? "text-peach" : "text-dim")}>{h.check ? `Check: is your ${h.as.toLowerCase()} enough?` : `You have ${h.as.toLowerCase()}`}</span></span><Btn look="soft" className="min-h-11 flex-none px-3 text-sm" aria-label={`Buy ${h.name}`} onClick={() => { void addShop(h.need ? `${h.name}, ${h.need}` : h.name); toast(`${h.name} added to the list`); }}>Buy</Btn></div>)}</List>
        <LinkBtn to="/nutrition/groceries" look="ghost" className="w-full">Open my pantry</LinkBtn>
      </Sheet>
      {bought.length > 0 && <Btn className="w-full" onClick={() => void putAway(bought)}>Put {plural(bought.length, "ticked item")} in my pantry</Btn>}
      {rows.some((r) => !r.bought) && <Btn look="soft" className="w-full" onClick={() => void share()}>Send or copy the list</Btn>}
      {rows.length > 0 && <p className="text-xs text-dim">Recipe amounts are added up as written. For the app's own meal ideas they are a rough guide, and spices and sauces aren't listed.</p>}
    </>
  );
}
