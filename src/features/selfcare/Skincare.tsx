import { useState } from "react";
import { useLiveQuery } from "dexie-react-hooks";
import { ArrowDown, ArrowUp, Check, Plus } from "lucide-react";
import { db } from "@/database/db";
import { PRODUCT_CATEGORIES, type Product, type Slot } from "@/types/schema";
import { useToday } from "@/hooks/data";
import { Btn, Card, CardHead, DayPicker, Empty, Field, IconBtn, List, Row, Sheet, Toggle } from "@/components/ui";
import { DayNav } from "@/components/DayNav";
import { ALL_DAYS, describeDays, niceDay } from "@/utils/dates";
import { cx, move, uid } from "@/utils/misc";
import { toast } from "@/store/ui";
import { productsFor } from "../gamification/logic";

const keyOf = (p: string, date: string, slot: Slot) => `${p}:${date}:${slot}`;
export function Skincare() {
  const today = useToday();
  const [date, setDate] = useState(today);
  const products = useLiveQuery(() => db.products.orderBy("order").toArray(), []);
  const uses = useLiveQuery(() => db.productUses.where("date").equals(date).toArray(), [date]);
  const [form, setForm] = useState<Product | null>(null);
  if (!products || !uses) return null;
  const blank = (): Product => ({ id: uid(), name: "", category: "Cleanser", days: ALL_DAYS, am: true, pm: true, order: Math.max(0, ...products.map((p) => p.order)) + 1, createdAt: Date.now() });
  const active = products.filter((p) => !p.archived), old = products.filter((p) => p.archived);
  const swap = async (i: number, to: number) => db.products.bulkPut(move(active, i, to).map((p, n) => ({ ...p, order: n })));
  if (!products.length) return <><Card><Empty icon="bottle" title="Your skincare shelf is empty" action={<Btn onClick={() => setForm(blank())}><Plus size={18} /> Add a product</Btn>}>Add what you use and tick it off each morning and evening.</Empty></Card><ProductSheet product={form} onClose={() => setForm(null)} /></>;
  return (
    <>
      <DayNav date={date} onChange={setDate} />
      {(["am", "pm"] as const).map((slot) => {
        const due = productsFor(products, date, slot);
        const isUsed = (p: Product) => uses.some((u) => u.productId === p.id && u.slot === slot);
        const n = due.filter(isUsed).length;
        const mark = (p: Product, on: boolean) => (on ? db.productUses.put({ id: keyOf(p.id, date, slot), productId: p.id, date, slot, createdAt: Date.now() }) : db.productUses.delete(keyOf(p.id, date, slot)));
        return (
          <Card key={slot}>
            <CardHead icon={slot === "am" ? "sun" : "moon"} title={slot === "am" ? "Morning" : "Evening"} right={due.length > 0 && (n === due.length ? <span className="chip text-mint"><Check size={14} /> Done</span> : <Btn look="ghost" className="text-sm" onClick={() => void Promise.all(due.map((p) => mark(p, true)))}>Tick all</Btn>)} />
            {due.length ? <List>{due.map((p, i) => { const on = isUsed(p); return <button key={p.id} type="button" aria-pressed={on} onClick={() => void mark(p, !on)} className="flex min-h-14 w-full items-center gap-3 py-2 text-left"><span className="w-5 text-center font-pixel text-dim">{i + 1}</span><span className="min-w-0 flex-1"><span className={cx("block font-bold", on && "text-mint")}>{p.name}</span><span className="block text-sm text-dim">{[p.brand, p.category].filter(Boolean).join(", ")}</span>{p.instructions && <span className="block text-sm text-dim">{p.instructions}</span>}</span><span className={cx("flex size-9 flex-none items-center justify-center rounded-lg border-2", on ? "pop border-mint bg-mint text-night" : "border-line")}>{on && <Check size={20} strokeWidth={3} />}</span></button>; })}</List> : <p className="text-sm text-dim">Nothing planned.</p>}
          </Card>
        );
      })}
      <Card>
        <CardHead icon="bottle" title="My products" right={<Btn className="min-h-11 text-sm" onClick={() => setForm(blank())}><Plus size={16} /> Add</Btn>} />
        <List>{active.map((p, i) => <div key={p.id} className="flex items-center"><Row className="flex-1" title={p.name} sub={<>{p.category}. {p.am && p.pm ? "Morning and evening" : p.am ? "Morning" : p.pm ? "Evening" : "No time set"}, {describeDays(p.days).toLowerCase()}{p.replaceDate && <span className={cx("block", p.replaceDate <= today && "text-peach")}>{p.replaceDate <= today ? "Time to replace" : `Replace by ${niceDay(p.replaceDate)}`}</span>}</>} right={<span />} onClick={() => setForm(p)} /><IconBtn label={`Move ${p.name} earlier`} className="w-9" disabled={!i} onClick={() => void swap(i, i - 1)}><ArrowUp size={18} /></IconBtn><IconBtn label={`Move ${p.name} later`} className="w-9" disabled={i === active.length - 1} onClick={() => void swap(i, i + 1)}><ArrowDown size={18} /></IconBtn></div>)}</List>
        {old.length > 0 && <details className="mt-2"><summary className="min-h-11 py-2.5 text-sm font-bold text-dim">Finished products ({old.length})</summary><List>{old.map((p) => <Row key={p.id} title={p.name} sub={p.category} onClick={() => setForm(p)} />)}</List></details>}
      </Card>
      <ProductSheet product={form} onClose={() => setForm(null)} />
    </>
  );
}
function ProductSheet({ product, onClose }: { product: Product | null; onClose: () => void }) {
  return <Sheet open={!!product} onClose={onClose} title={product?.name ? "Edit product" : "Add product"}>{product && <ProductForm key={product.id} product={product} onClose={onClose} />}</Sheet>;
}
function ProductForm({ product, onClose }: { product: Product; onClose: () => void }) {
  const [p, set] = useState(product);
  const exists = !!product.name;
  const save = async (x: Product) => { await db.products.put({ ...x, name: x.name.trim() }); onClose(); };
  return (
    <>
      <Field label="Name"><input className="field" value={p.name} onChange={(e) => set({ ...p, name: e.target.value })} /></Field>
      <div className="grid grid-cols-2 gap-3"><Field label="Brand (optional)"><input className="field" value={p.brand ?? ""} onChange={(e) => set({ ...p, brand: e.target.value || undefined })} /></Field><Field label="Type"><select className="field" value={p.category} onChange={(e) => set({ ...p, category: e.target.value })}>{PRODUCT_CATEGORIES.map((c) => <option key={c}>{c}</option>)}</select></Field></div>
      <Toggle label="Morning" on={p.am} onChange={(am) => set({ ...p, am })} />
      <Toggle label="Evening" on={p.pm} onChange={(pm) => set({ ...p, pm })} />
      <div><p className="mb-1 text-sm font-bold text-dim">Which days</p><DayPicker value={p.days} onChange={(days) => set({ ...p, days })} /></div>
      <Field label="How to use it (optional)"><textarea className="field" rows={2} value={p.instructions ?? ""} onChange={(e) => set({ ...p, instructions: e.target.value || undefined })} /></Field>
      <div className="grid grid-cols-2 gap-3"><Field label="Started on"><input type="date" className="field" value={p.startDate ?? ""} onChange={(e) => set({ ...p, startDate: e.target.value || undefined })} /></Field><Field label="Replace by"><input type="date" className="field" value={p.replaceDate ?? ""} onChange={(e) => set({ ...p, replaceDate: e.target.value || undefined })} /></Field></div>
      <Btn className="w-full" disabled={!p.name.trim()} onClick={() => void save(p)}>Save</Btn>
      {exists && <div className="flex gap-2"><Btn look="soft" className="flex-1" onClick={() => void save({ ...p, archived: !p.archived })}>{p.archived ? "Use again" : "Finished it"}</Btn><Btn look="danger" className="flex-1" onClick={() => { void db.products.delete(p.id); onClose(); toast("Product deleted", () => void db.products.put(product)); }}>Delete</Btn></div>}
    </>
  );
}
