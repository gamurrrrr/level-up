import { useState } from "react";
import { useLiveQuery } from "dexie-react-hooks";
import { Plus, Trash2 } from "lucide-react";
import { db } from "@/database/db";
import type { Treatment, TreatmentVisit } from "@/types/schema";
import { useToday } from "@/hooks/data";
import { Btn, Card, CardHead, Empty, Field, IconBtn, List, NumInput, Row, Sheet } from "@/components/ui";
import { addDays, daysBetween, niceDay, midDay } from "@/utils/dates";
import { cx, num, plural, uid } from "@/utils/misc";
import { toast } from "@/store/ui";

const KINDS = ["Nails", "Lashes", "Brows", "Hair", "Facial", "Hair removal", "Massage", "Other"];
const EVERY: [string, number | undefined][] = [["Does not repeat", undefined], ["Every week", 7], ["Every 2 weeks", 14], ["Every 3 weeks", 21], ["Every 4 weeks", 28], ["Every 6 weeks", 42], ["Every 8 weeks", 56], ["Every 12 weeks", 84]];
export function Beauty() {
  const today = useToday();
  const list = useLiveQuery(async () => (await db.treatments.toArray()).sort((a, b) => (a.nextDate ?? "9").localeCompare(b.nextDate ?? "9")), []);
  const visits = useLiveQuery(() => db.treatmentVisits.orderBy("date").reverse().toArray(), []);
  const [form, setForm] = useState<{ t: Treatment; isNew: boolean } | null>(null);
  const [visit, setVisit] = useState<Treatment | null>(null);
  if (!list || !visits) return null;
  const add = () => setForm({ isNew: true, t: { id: uid(), name: "", category: "Nails", createdAt: Date.now() } });
  const year = today.slice(0, 4), spent = visits.filter((v) => v.date.startsWith(year)).reduce((n, v) => n + (v.cost ?? 0), 0);
  return (
    <>
      <Card>
        <CardHead icon="sparkle" title="Treatments" right={list.length > 0 && <Btn className="min-h-11 text-sm" onClick={add}><Plus size={16} /> Add</Btn>} />
        {list.length ? <List>{list.map((t) => { const d = t.nextDate ? daysBetween(today, t.nextDate) : null; return <div key={t.id} className="flex items-center gap-2"><Row className="flex-1" title={t.name} right={<span />} onClick={() => setForm({ t, isNew: false })} sub={<><span className={cx(d !== null && d <= 0 && "text-peach")}>{d === null ? "No date set" : d < 0 ? `Was planned ${midDay(t.nextDate!)}` : d === 0 ? "Today" : `${niceDay(t.nextDate!)}, in ${plural(d, "day")}`}</span>{t.everyDays && <span className="block">Every {t.everyDays % 7 ? plural(t.everyDays, "day") : t.everyDays === 7 ? "week" : `${t.everyDays / 7} weeks`}</span>}</>} /><Btn look="soft" className="min-h-11 px-3 text-sm" onClick={() => setVisit(t)}>Done</Btn></div>; })}</List>
          : <Empty icon="sparkle" title="Nothing planned" action={<Btn onClick={add}><Plus size={18} /> Add a treatment</Btn>}>Keep track of nails, lashes, hair and other appointments.</Empty>}
      </Card>
      {visits.length > 0 && <Card><CardHead icon="book" title="History" right={spent > 0 && <span className="text-sm text-dim">${num(spent, 2)} in {year}</span>} /><List>{visits.slice(0, 60).map((v) => <Row key={v.id} title={v.name} sub={<>{niceDay(v.date)}{v.cost ? `, $${num(v.cost, 2)}` : ""}{v.notes && <span className="block">{v.notes}</span>}</>} right={<IconBtn label={`Delete ${v.name} visit`} onClick={() => { void db.treatmentVisits.delete(v.id); toast("Visit deleted", () => void db.treatmentVisits.put(v)); }}><Trash2 size={18} /></IconBtn>} />)}</List></Card>}
      <Sheet open={!!form} onClose={() => setForm(null)} title={form?.isNew ? "New treatment" : "Edit treatment"}>{form && <Form {...form} onClose={() => setForm(null)} />}</Sheet>
      <Sheet open={!!visit} onClose={() => setVisit(null)} title={visit ? `${visit.name} done` : ""}>{visit && <VisitForm t={visit} onClose={() => setVisit(null)} />}</Sheet>
    </>
  );
}
function Form({ t: first, isNew, onClose }: { t: Treatment; isNew: boolean; onClose: () => void }) {
  const [t, set] = useState(first);
  return (
    <>
      <Field label="Name"><input className="field" placeholder="Gel manicure" value={t.name} onChange={(e) => set({ ...t, name: e.target.value })} /></Field>
      <Field label="Type"><select className="field" value={t.category} onChange={(e) => set({ ...t, category: e.target.value })}>{KINDS.map((k) => <option key={k}>{k}</option>)}</select></Field>
      <div className="grid grid-cols-2 gap-3"><Field label="Next date"><input type="date" className="field" value={t.nextDate ?? ""} onChange={(e) => set({ ...t, nextDate: e.target.value || undefined })} /></Field><Field label="Repeat"><select className="field" value={t.everyDays ?? ""} onChange={(e) => set({ ...t, everyDays: Number(e.target.value) || undefined })}>{EVERY.map(([n, d]) => <option key={n} value={d ?? ""}>{n}</option>)}</select></Field></div>
      <Field label="Usual cost (optional)"><NumInput value={t.cost ?? null} onChange={(v) => set({ ...t, cost: v ?? undefined })} /></Field>
      <Field label="Notes (optional)"><textarea className="field" rows={2} value={t.notes ?? ""} onChange={(e) => set({ ...t, notes: e.target.value || undefined })} /></Field>
      <Btn className="w-full" disabled={!t.name.trim()} onClick={() => { void db.treatments.put({ ...t, name: t.name.trim() }); onClose(); }}>Save</Btn>
      {!isNew && <Btn look="danger" className="w-full" onClick={() => { void db.treatments.delete(t.id); onClose(); toast("Treatment deleted", () => void db.treatments.put(first)); }}>Delete</Btn>}
    </>
  );
}
function VisitForm({ t, onClose }: { t: Treatment; onClose: () => void }) {
  const today = useToday();
  const [v, set] = useState<TreatmentVisit>({ id: uid(), treatmentId: t.id, name: t.name, date: today, ...(t.cost !== undefined ? { cost: t.cost } : {}) });
  const next = t.everyDays ? addDays(v.date, t.everyDays) : undefined;
  const save = async () => { await db.transaction("rw", db.treatments, db.treatmentVisits, async () => { await db.treatmentVisits.add(v); await db.treatments.update(t.id, { nextDate: next }); }); toast(next ? `Next one: ${niceDay(next)}` : "Saved"); onClose(); };
  return (
    <>
      <Field label="Date"><input type="date" className="field" max={today} value={v.date} onChange={(e) => e.target.value && set({ ...v, date: e.target.value })} /></Field>
      <Field label="Cost (optional)"><NumInput value={v.cost ?? null} onChange={(c) => set({ ...v, cost: c ?? undefined })} /></Field>
      <Field label="Notes (optional)"><textarea className="field" rows={2} placeholder="Colour, shape, who did it" value={v.notes ?? ""} onChange={(e) => set({ ...v, notes: e.target.value || undefined })} /></Field>
      {next && <p className="text-sm text-dim">The next one will be planned for {niceDay(next)}.</p>}
      <Btn className="w-full" onClick={() => void save()}>Save</Btn>
    </>
  );
}
