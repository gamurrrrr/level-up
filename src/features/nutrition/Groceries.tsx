/** Your pantry: what you have at home. This list never adds anything to your food diary by itself. */
import { useRef, useState } from "react";
import { useLiveQuery } from "dexie-react-hooks";
import { Camera, FileUp, Plus, Star } from "lucide-react";
import { db } from "@/database/db";
import type { Food, Grocery } from "@/types/schema";
import { useToday } from "@/hooks/data";
import { Btn, Card, CardHead, Empty, Field, IconBtn, LinkBtn, List, Note, Row, Sheet, Toggle } from "@/components/ui";
import { aiStatus, askAi, shrink } from "@/services/ai/client";
import { GROCERY_CATEGORIES, guessCategory, importCsv, importLines, type ImportedItem } from "@/services/walmart/importList";
import { pickNutrients } from "@/services/nutrition/logic";
import { midDay } from "@/utils/dates";
import { cx, plural, uid } from "@/utils/misc";
import { toast } from "@/store/ui";
import { rememberFood } from "./actions";
import { Facts, FoodForm, newFood } from "./FoodForms";
import { PantryCheck } from "../meals/PantryCheck";
import { FoodSearch } from "./FoodSearch";

export function Groceries() {
  const list = useLiveQuery(() => db.groceries.orderBy("name").toArray(), []);
  const today = useToday();
  const [form, setForm] = useState<{ g: Grocery; isNew: boolean } | null>(null);
  const [importing, setImporting] = useState(false);
  const [checking, setChecking] = useState(false);
  if (!list) return null;
  const add = () => setForm({ isNew: true, g: { id: uid(), name: "", category: "Other", regular: false, origin: "manual", purchaseDate: today, createdAt: Date.now() } });
  const cats = [...new Set(list.map((g) => g.category))].sort();
  return (
    <>
      <div className="grid grid-cols-2 gap-2"><Btn onClick={add}><Plus size={18} /> Add item</Btn><Btn look="soft" onClick={() => setImporting(true)}><FileUp size={18} /> Import a list</Btn></div>
      <div className="grid grid-cols-2 gap-2"><Btn look="soft" onClick={() => setChecking(true)}>Quick check</Btn><LinkBtn to="/nutrition/ideas" look="soft">What can I make?</LinkBtn></div>
      <Note>This is what you have at home. Your grocery list leaves these out, and nothing here counts as eaten. "Quick check" lets you untick what ran out and write how much is left.</Note>
      {!list.length && <Card><Empty icon="bag" title="Your pantry is empty">Tap "Quick check" to add common things fast, or import a shopping list or receipt.</Empty></Card>}
      {cats.map((c) => <Card key={c}><CardHead title={c} /><List>{list.filter((g) => g.category === c).map((g) => <div key={g.id} className="flex items-center"><Row className="flex-1" title={g.name} right={<span />} onClick={() => setForm({ g, isNew: false })} sub={[g.brand, g.quantity && !g.used && `${g.quantity} left`, g.purchaseDate && `Bought ${midDay(g.purchaseDate)}`, g.used && "Used up", g.nutrition ? "Nutrition saved" : "No nutrition yet"].filter(Boolean).join(", ")} /><IconBtn label={g.regular ? `${g.name}: bought often` : `Mark ${g.name} as bought often`} aria-pressed={g.regular} onClick={() => void db.groceries.update(g.id, { regular: !g.regular })}><Star size={20} className={cx(g.regular && "fill-sun text-sun")} /></IconBtn></div>)}</List></Card>)}
      <Sheet open={!!form} onClose={() => setForm(null)} title={form?.isNew ? "Add to pantry" : "Edit item"}>{form && <GroceryForm key={form.g.id} {...form} onClose={() => setForm(null)} />}</Sheet>
      <Sheet open={checking} onClose={() => setChecking(false)} title="Pantry check">{checking && <><PantryCheck /><Btn className="w-full" onClick={() => setChecking(false)}>Done</Btn></>}</Sheet>
      <Sheet open={importing} onClose={() => setImporting(false)} title="Import groceries">{importing && <Import onClose={() => setImporting(false)} />}</Sheet>
    </>
  );
}
function GroceryForm({ g: first, isNew, onClose }: { g: Grocery; isNew: boolean; onClose: () => void }) {
  const [g, set] = useState(first);
  const [linking, setLinking] = useState<"search" | "label" | null>(null);
  const link = async (f: Food) => { await rememberFood(f); set({ ...g, foodId: f.id, nutrition: pickNutrients(f), servingLabel: f.servingLabel, servingGrams: f.servingGrams }); setLinking(null); };
  return (
    <>
      <Field label="Product"><input className="field" value={g.name} onChange={(e) => set({ ...g, name: e.target.value, ...(isNew && g.category === guessCategory(g.name) ? { category: guessCategory(e.target.value) } : {}) })} /></Field>
      <div className="grid grid-cols-2 gap-3"><Field label="Brand (optional)"><input className="field" value={g.brand ?? ""} onChange={(e) => set({ ...g, brand: e.target.value || undefined })} /></Field><Field label="How much is left"><input className="field" value={g.quantity ?? ""} placeholder="2 or 500 g" onChange={(e) => set({ ...g, quantity: e.target.value || undefined })} /></Field>
        <Field label="Category"><select className="field" value={g.category} onChange={(e) => set({ ...g, category: e.target.value })}>{[...new Set([...GROCERY_CATEGORIES, g.category])].map((c) => <option key={c}>{c}</option>)}</select></Field><Field label="Bought on"><input type="date" className="field" value={g.purchaseDate ?? ""} onChange={(e) => set({ ...g, purchaseDate: e.target.value || undefined })} /></Field></div>
      <Toggle label="I have this at home" hint="Meal ideas and the shopping list use this" on={!g.used} onChange={(home) => set({ ...g, used: home ? undefined : true })} />
      <Toggle label="I buy this often" on={g.regular} onChange={(regular) => set({ ...g, regular })} />
      {g.nutrition ? <div><p className="mb-1 text-sm font-bold text-dim">Per {g.servingLabel}</p><Facts n={g.nutrition} /><Btn look="ghost" className="text-sm" onClick={() => set({ ...g, nutrition: undefined, foodId: undefined, servingLabel: undefined, servingGrams: undefined })}>Remove nutrition</Btn></div> : <div className="grid grid-cols-2 gap-2"><Btn look="soft" className="text-sm" onClick={() => setLinking("search")}>Find nutrition</Btn><Btn look="soft" className="text-sm" onClick={() => setLinking("label")}>Copy from label</Btn></div>}
      <Btn className="w-full" disabled={!g.name.trim()} onClick={() => { void db.groceries.put({ ...g, name: g.name.trim() }); onClose(); }}>Save</Btn>
      {!isNew && <Btn look="danger" className="w-full" onClick={() => { void db.groceries.delete(g.id); onClose(); toast("Grocery deleted", () => void db.groceries.put(first)); }}>Delete</Btn>}
      <Sheet open={!!linking} onClose={() => setLinking(null)} title="Nutrition">{linking === "search" ? <FoodSearch onPick={(f) => void link(f)} /> : linking === "label" ? <FoodForm food={newFood({ name: g.name, ...(g.brand ? { brand: g.brand } : {}) })} onSaved={(f) => void link(f)} /> : null}</Sheet>
    </>
  );
}
function Import({ onClose }: { onClose: () => void }) {
  const [text, setText] = useState("");
  const [found, setFound] = useState<(ImportedItem & { on: boolean })[] | null>(null);
  const [origin, setOrigin] = useState<Grocery["origin"]>("receipt");
  const [error, setError] = useState<string>();
  const [busy, setBusy] = useState(false);
  const file = useRef<HTMLInputElement>(null), photo = useRef<HTMLInputElement>(null);
  const ai = useLiveQuery(aiStatus, []);
  const show = async (items: ImportedItem[], from: Grocery["origin"]) => {
    if (!items.length) return setError("No products found in that. You can still add items by hand.");
    const have = new Set((await db.groceries.toArray()).map((g) => g.name.toLowerCase()));
    setError(undefined); setOrigin(from); setFound(items.map((i) => ({ ...i, on: !have.has(i.name.toLowerCase()) })));
  };
  const readFile = async (f: File) => { try { const t = await f.text(); const csv = importCsv(t); await show(csv ?? importLines(t), csv ? "csv" : "receipt"); } catch { setError("That file could not be read."); } };
  const readPhoto = async (f: File) => { setBusy(true); setError(undefined); try { const r = await askAi("receipt", {}, await shrink(f, 1800)); await show(r.items.map((i) => ({ name: i.name, category: guessCategory(i.name), ...(i.brand ? { brand: i.brand } : {}), ...(i.quantity ? { quantity: i.quantity } : {}) })), "receipt"); } catch (e) { setError((e as Error).message); } setBusy(false); };
  const save = async () => {
    const on = found!.filter((f) => f.on), now = Date.now();
    await db.groceries.bulkAdd(on.map(({ on: _o, ...i }, n) => ({ ...i, id: uid(), regular: false, origin, createdAt: now + n })));
    toast(`${plural(on.length, "grocery", "groceries")} added`); onClose();
  };
  if (found) {
    const n = found.filter((f) => f.on).length;
    return <><p className="text-dim">Tick what to keep. Things you already have are unticked.</p><List>{found.map((f, i) => <label key={i} className="flex min-h-14 items-center gap-3 py-1.5"><input type="checkbox" className="size-6 flex-none accent-[var(--main)]" checked={f.on} onChange={() => setFound(found.map((x, k) => (k === i ? { ...x, on: !x.on } : x)))} /><span className="min-w-0"><span className="block font-bold">{f.name}</span><span className="text-sm text-dim">{[f.brand, f.category, f.quantity && `Qty ${f.quantity}`, f.purchaseDate].filter(Boolean).join(", ")}</span></span></label>)}</List><div className="flex gap-2"><Btn look="soft" onClick={() => setFound(null)}>Back</Btn><Btn className="flex-1" disabled={!n} onClick={() => void save()}>Add {plural(n, "item")}</Btn></div></>;
  }
  return (
    <>
      <Note>Walmart does not offer a way for shoppers to connect their purchase history to another app, so there is no Walmart login here. Never type your Walmart password into any other app. You can bring your list in yourself instead:</Note>
      <Btn look="soft" className="w-full" onClick={() => file.current?.click()}><FileUp size={18} /> Choose a CSV or text file</Btn>
      {ai?.via && ai.images && <><Btn look="soft" className="w-full" disabled={busy} onClick={() => photo.current?.click()}><Camera size={18} /> {busy ? "Reading..." : "Read a receipt photo with AI"}</Btn><p className="text-xs text-dim">Sends the photo to {ai.via === "claude" ? "Claude" : "your AI server"}. Cover any card or account numbers first.</p></>}
      <Field label="Or paste a list, one product per line"><textarea className="field" rows={6} placeholder={"Greek yogurt\n2 x Whole wheat bread\nChicken thighs"} value={text} onChange={(e) => setText(e.target.value)} /></Field>
      <Btn className="w-full" disabled={!text.trim()} onClick={() => { const csv = text.includes(",") ? importCsv(text) : null; void show(csv ?? importLines(text), csv ? "csv" : "manual"); }}>Read my list</Btn>
      <p className="text-xs text-dim">Tip: in the Photos app on iPhone you can press on the text in a receipt picture, copy it, and paste it here.</p>
      {error && <Note tone="warn">{error}</Note>}
      <input ref={file} type="file" accept=".csv,.txt,.tsv,text/csv,text/plain" hidden aria-label="List file" onChange={(e) => { const f = e.target.files?.[0]; if (f) void readFile(f); e.target.value = ""; }} />
      <input ref={photo} type="file" accept="image/*" hidden aria-label="Receipt photo" onChange={(e) => { const f = e.target.files?.[0]; if (f) void readPhoto(f); e.target.value = ""; }} />
    </>
  );
}
