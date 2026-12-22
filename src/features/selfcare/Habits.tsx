import { useState } from "react";
import { useLiveQuery } from "dexie-react-hooks";
import { Plus } from "lucide-react";
import { db } from "@/database/db";
import type { Habit } from "@/types/schema";
import { useToday } from "@/hooks/data";
import { Btn, Card, CardHead, DayPicker, Empty, Field, List, NumInput, Row, Segments, Sheet } from "@/components/ui";
import { DayNav } from "@/components/DayNav";
import { Icon } from "@/pixel/Px";
import { HABIT_ICONS } from "@/pixel/sprites";
import { addDays, ALL_DAYS, DAY_SHORT, describeDays, weekday } from "@/utils/dates";
import { cx, uid } from "@/utils/misc";
import { toast } from "@/store/ui";
import { setHabit } from "../daily";
import { habitDone } from "../gamification/logic";
import { habitIcon, HabitRow } from "./HabitRow";

const IDEAS: Pick<Habit, "name" | "icon" | "kind" | "target" | "unit">[] = [
  { name: "Drink water", icon: "drop", kind: "count", target: 8, unit: "glasses" }, { name: "Sleep", icon: "moon", kind: "count", target: 8, unit: "hours" },
  { name: "Go for a walk", icon: "shoe", kind: "check", target: 1 }, { name: "Write in my journal", icon: "book", kind: "check", target: 1 },
  { name: "Wear sunscreen", icon: "sun", kind: "check", target: 1 }, { name: "Take vitamins", icon: "heart", kind: "check", target: 1 },
];
export function Habits() {
  const today = useToday();
  const [date, setDate] = useState(today);
  const from = addDays(date, -6);
  const habits = useLiveQuery(() => db.habits.toArray(), []);
  const logs = useLiveQuery(() => db.habitLogs.where("date").between(from, date, true, true).toArray(), [from, date]);
  const [form, setForm] = useState<{ habit: Habit; isNew: boolean } | null>(null);
  if (!habits || !logs) return null;
  const active = habits.filter((h) => !h.archived).sort((a, b) => a.createdAt - b.createdAt), old = habits.filter((h) => h.archived);
  const due = active.filter((h) => h.days.includes(weekday(date)));
  const value = (h: Habit, d: string) => logs.find((l) => l.habitId === h.id && l.date === d)?.value ?? 0;
  const make = (x: Partial<Habit> = {}): Habit => ({ id: uid(), name: "", icon: "star", kind: "check", target: 1, days: ALL_DAYS, createdAt: Date.now(), ...x });
  const ideas = IDEAS.filter((i) => !active.some((h) => h.name === i.name));
  return (
    <>
      <DayNav date={date} onChange={setDate} />
      <Card><CardHead icon="check" title="Habits" right={<Btn className="min-h-11 text-sm" onClick={() => setForm({ habit: make(), isNew: true })}><Plus size={16} /> Add</Btn>} />{due.length ? <List>{due.map((h) => <HabitRow key={h.id} habit={h} value={value(h, date)} onChange={(v) => void setHabit(h, date, v)} />)}</List> : <Empty icon="heart" title={active.length ? "Nothing planned this day" : "No habits yet"}>{active.length ? undefined : "Start with one or two small ones."}</Empty>}</Card>
      {active.length > 0 && <Card>
        <CardHead icon="calendar" title="Last 7 days" />
        <table className="w-full text-sm"><thead><tr><th className="sr-only">Habit</th>{Array.from({ length: 7 }, (_, i) => addDays(from, i)).map((d) => <th key={d} className="pb-1 text-xs font-bold text-dim">{DAY_SHORT[weekday(d)].slice(0, 2)}</th>)}</tr></thead>
          <tbody>{active.map((h) => <tr key={h.id}><th className="py-1 pr-2 text-left"><button type="button" className="flex min-h-10 items-center gap-2 text-left font-bold" onClick={() => setForm({ habit: h, isNew: false })}><Icon name={habitIcon(h)} size={18} /><span className="line-clamp-2">{h.name}</span></button></th>{Array.from({ length: 7 }, (_, i) => addDays(from, i)).map((d) => { const v = value(h, d), done = habitDone(h, v), planned = h.days.includes(weekday(d)); return <td key={d} className="px-0.5"><span role="img" aria-label={done ? "done" : v > 0 ? "partly" : planned ? "not logged" : "not planned"} className={cx("mx-auto block size-6 rounded-md border-2", done ? "border-mint bg-mint" : v > 0 ? "border-mint bg-mint/30" : planned ? "border-line" : "border-transparent bg-raised/50")} /></td>; })}</tr>)}</tbody></table>
        <p className="mt-2 text-xs text-dim">Tap a habit to edit it.</p>
      </Card>}
      {ideas.length > 0 && <Card><CardHead icon="star" title="Ideas" /><div className="flex flex-wrap gap-2">{ideas.map((i) => <Btn key={i.name} look="soft" className="min-h-11 px-3 text-sm" onClick={() => { const h = make(i); void db.habits.add(h); toast(`${h.name} added`, () => void db.habits.delete(h.id)); }}><Icon name={i.icon as "star"} size={18} /> {i.name}</Btn>)}</div></Card>}
      {old.length > 0 && <Card><CardHead title="Paused habits" /><List>{old.map((h) => <Row key={h.id} title={h.name} right={<Btn look="ghost" className="text-sm" onClick={() => void db.habits.update(h.id, { archived: false })}>Use again</Btn>} />)}</List></Card>}
      <Sheet open={!!form} onClose={() => setForm(null)} title={form?.isNew ? "New habit" : "Edit habit"}>{form && <HabitForm {...form} onClose={() => setForm(null)} />}</Sheet>
    </>
  );
}
function HabitForm({ habit, isNew, onClose }: { habit: Habit; isNew: boolean; onClose: () => void }) {
  const [h, set] = useState(habit);
  const save = async () => { await db.habits.put({ ...h, name: h.name.trim(), target: h.kind === "check" ? 1 : h.target, unit: h.kind === "check" ? undefined : h.unit }); onClose(); };
  const remove = async () => {
    const logs = await db.habitLogs.where("habitId").equals(h.id).toArray();
    await db.transaction("rw", db.habits, db.habitLogs, async () => { await db.habits.delete(h.id); await db.habitLogs.bulkDelete(logs.map((l) => l.id)); });
    onClose();
    toast("Habit and its history deleted", () => void db.transaction("rw", db.habits, db.habitLogs, async () => { await db.habits.put(habit); await db.habitLogs.bulkPut(logs); }));
  };
  return (
    <>
      <Field label="Name"><input className="field" value={h.name} maxLength={60} onChange={(e) => set({ ...h, name: e.target.value })} /></Field>
      <div><p className="mb-1 text-sm font-bold text-dim">Icon</p><div className="grid grid-cols-5 gap-2">{HABIT_ICONS.map((i) => <button key={i} type="button" aria-label={i} aria-pressed={h.icon === i} onClick={() => set({ ...h, icon: i })} className={cx("flex min-h-12 items-center justify-center rounded-xl border-2", h.icon === i ? "border-main bg-raised" : "border-line")}><Icon name={i} size={24} /></button>)}</div></div>
      <Segments label="Type" value={h.kind} onChange={(kind) => set({ ...h, kind })} options={[{ id: "check", name: "Just tick it" }, { id: "count", name: "Count something" }]} />
      {h.kind === "count" && <div className="grid grid-cols-2 gap-3"><Field label="Goal"><NumInput value={h.target} onChange={(v) => v && set({ ...h, target: v })} /></Field><Field label="Unit"><input className="field" placeholder="glasses, hours, pages" value={h.unit ?? ""} onChange={(e) => set({ ...h, unit: e.target.value || undefined })} /></Field></div>}
      <div><p className="mb-1 text-sm font-bold text-dim">Which days</p><DayPicker value={h.days} onChange={(days) => set({ ...h, days })} /><p className="mt-1 text-xs text-dim">{describeDays(h.days)}</p></div>
      <Btn className="w-full" disabled={!h.name.trim()} onClick={() => void save()}>Save</Btn>
      {!isNew && <div className="flex gap-2"><Btn look="soft" className="flex-1" onClick={() => { void db.habits.update(h.id, { archived: true }); onClose(); }}>Pause</Btn><Btn look="danger" className="flex-1" onClick={() => void remove()}>Delete</Btn></div>}
    </>
  );
}
