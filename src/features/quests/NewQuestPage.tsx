/** Make your own Side Quest out of workouts and routines you already have. */
import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { useLiveQuery } from "dexie-react-hooks";
import { Plus, Trash2 } from "lucide-react";
import { db } from "@/database/db";
import type { QuestPlan } from "@/types/schema";
import { Btn, Card, CardHead, Field, IconBtn, LinkBtn, List, PageHead, Row, Sheet, Stepper } from "@/components/ui";
import { Icon } from "@/pixel/Px";
import { uid } from "@/utils/misc";
import { SUGGESTED } from "../mobility/routines";

type Part = QuestPlan["parts"][number];
export function NewQuestPage() {
  const nav = useNavigate();
  const [name, setName] = useState("");
  const [goal, setGoal] = useState("");
  const [weeks, setWeeks] = useState(8);
  const [parts, setParts] = useState<Part[]>([]);
  const [check, setCheck] = useState("");
  const [picking, setPicking] = useState(false);
  const mine = useLiveQuery(async () => ({ workouts: await db.templates.toArray(), routines: await db.routines.toArray() }), []);
  const add = (type: Part["type"], refId: string, n: string) => { setParts([...parts, { id: uid(), type, refId, name: n }]); setPicking(false); };
  const save = async () => {
    const id = `own-${uid()}`;
    await db.questPlans.add({ id, name: name.trim(), goal: goal.trim(), weeks, parts, ...(check.trim() ? { checkLabel: check.trim() } : {}), createdAt: Date.now() });
    nav(`/quests/${id}`, { replace: true });
  };
  const routines = mine ? [...mine.routines, ...SUGGESTED.filter((s) => !mine.routines.some((r) => r.id === s.id))].filter((r) => r.items.length) : [];
  const workouts = mine?.workouts.filter((t) => t.exercises.length) ?? [];
  return (
    <div className="space-y-4">
      <PageHead back="/workouts/quests" title="My own quest" sub="Pick a goal and the sessions that take you there" />
      <Card className="space-y-4">
        <Field label="Quest name"><input className="field" value={name} maxLength={80} placeholder="Cartwheel comeback" onChange={(e) => setName(e.target.value)} /></Field>
        <Field label="Your goal"><input className="field" value={goal} maxLength={200} placeholder="Do a cartwheel I'm proud of" onChange={(e) => setGoal(e.target.value)} /></Field>
        <div><p className="mb-1 text-sm font-bold text-dim">How long?</p><Stepper label="weeks" min={1} max={52} value={weeks} onChange={setWeeks} show={(v) => `${v} week${v === 1 ? "" : "s"}`} /></div>
      </Card>
      <Card>
        <CardHead icon="calendar" title="Each week" />
        {parts.length ? <List>{parts.map((p) => <Row key={p.id} left={<Icon name={p.type === "workout" ? "dumbbell" : "stretch"} size={26} />} title={p.name} sub={p.type === "workout" ? "Workout" : "Routine"} right={<IconBtn label={`Remove ${p.name}`} onClick={() => setParts(parts.filter((x) => x.id !== p.id))}><Trash2 size={18} /></IconBtn>} />)}</List> : <p className="text-sm text-dim">Add 1 to 7 sessions. You can add the same one more than once.</p>}
        <Btn look="soft" className="mt-3 w-full" disabled={parts.length >= 7} onClick={() => setPicking(true)}><Plus size={18} /> Add a session</Btn>
      </Card>
      <Card><Field label="Number to track (optional)" hint="Something you can measure now and then, where a bigger number is better."><input className="field" value={check} maxLength={80} placeholder="Cartwheels in a row" onChange={(e) => setCheck(e.target.value)} /></Field></Card>
      <Btn className="w-full" disabled={!name.trim() || !goal.trim() || !parts.length} onClick={() => void save()}>Save quest</Btn>
      <Sheet open={picking} onClose={() => setPicking(false)} title="Add a session">
        <h3 className="text-lg">Workouts</h3>
        {workouts.length ? <List>{workouts.map((t) => <Row key={t.id} left={<Icon name="dumbbell" size={24} />} title={t.name} right={<Plus size={20} className="text-main" />} onClick={() => add("workout", t.id, t.name)} />)}</List> : <><p className="text-sm text-dim">You have no workouts yet.</p><LinkBtn to="/workouts/templates" look="soft" className="w-full">Make a workout first</LinkBtn></>}
        <h3 className="text-lg">Mobility routines</h3>
        <List>{routines.map((r) => <Row key={r.id} left={<Icon name="stretch" size={24} />} title={r.name} right={<Plus size={20} className="text-main" />} onClick={() => add("routine", r.id, r.name)} />)}</List>
      </Sheet>
    </div>
  );
}
