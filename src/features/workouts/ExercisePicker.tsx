import { useMemo, useState } from "react";
import { Plus, Search } from "lucide-react";
import { db } from "@/database/db";
import { EQUIPMENT, MUSCLES, type Exercise, type Muscle } from "@/types/schema";
import { useExercises } from "@/hooks/data";
import { Btn, Empty, Field, List, Row, Segments, Sheet } from "@/components/ui";
import { cx, uid } from "@/utils/misc";
import { DemoCanvas } from "@/pixel/Px";

export const Thumb = ({ ex }: { ex: Exercise }) => <span className="flex h-12 w-16 flex-none items-center justify-center overflow-hidden rounded-lg bg-[#171120]"><DemoCanvas demo={ex.demo} name={ex.name} className="w-full" />{!ex.demo && <span className="font-pixel text-xl text-dim">{ex.name[0]}</span>}</span>;

export function useExerciseSearch(category: "strength" | "mobility", first?: Muscle) {
  const { list } = useExercises();
  const [q, setQ] = useState("");
  const [muscle, setMuscle] = useState<Muscle | "all">(first ?? "all");
  const found = useMemo(() => {
    const words = q.toLowerCase().split(/\s+/).filter(Boolean);
    return list.filter((e) => e.category === category && (muscle === "all" || e.primary === muscle || e.secondary.includes(muscle))
      && words.every((w) => `${e.name} ${e.primary} ${e.secondary.join(" ")} ${e.equipment} ${e.area ?? ""}`.toLowerCase().includes(w)))
      .sort((a, b) => Number(b.primary === muscle) - Number(a.primary === muscle) || a.name.localeCompare(b.name));
  }, [list, q, muscle, category]);
  return { q, setQ, muscle, setMuscle, found, all: list };
}
export function SearchTools({ s, muscles = true }: { s: ReturnType<typeof useExerciseSearch>; muscles?: boolean }) {
  return (
    <div className="space-y-3">
      <div className="relative"><Search size={18} className="pointer-events-none absolute top-3.5 left-3 text-dim" /><input type="search" className="field pl-10" placeholder="Search name, muscle or equipment" aria-label="Search exercises" value={s.q} onChange={(e) => s.setQ(e.target.value)} /></div>
      {muscles && <div className="scroll-x -mx-1 flex gap-1.5 px-1">{(["all", ...MUSCLES.filter((m) => !["hips", "ankles"].includes(m))] as const).map((m) => <button key={m} type="button" aria-pressed={s.muscle === m} onClick={() => s.setMuscle(m)} className={cx("min-h-10 flex-none rounded-full border-2 px-3 text-sm font-bold capitalize", s.muscle === m ? "border-main bg-main text-night" : "border-line text-dim")}>{m}</button>)}</div>}
    </div>
  );
}
export function ExercisePicker({ open, onClose, onPick, title = "Add an exercise", category = "strength", muscle }: { open: boolean; onClose: () => void; onPick: (e: Exercise) => void; title?: string; category?: "strength" | "mobility"; muscle?: Muscle }) {
  return <Sheet open={open} onClose={onClose} title={title}>{open && <PickerBody {...{ onPick, category }} {...(muscle ? { muscle } : {})} />}</Sheet>;
}
function PickerBody({ onPick, category, muscle }: { onPick: (e: Exercise) => void; category: "strength" | "mobility"; muscle?: Muscle }) {
  const s = useExerciseSearch(category, muscle);
  const [making, setMaking] = useState(false);
  return (
    <>
      <SearchTools s={s} muscles={category === "strength"} />
      <List>{s.found.map((e) => <Row key={e.id} left={<Thumb ex={e} />} title={e.name} sub={<span className="capitalize">{category === "mobility" ? e.area : `${e.primary}, ${e.equipment}`}</span>} right={<Plus size={20} className="text-main" />} onClick={() => onPick(e)} />)}</List>
      {!s.found.length && <Empty icon="dumbbell" title="Nothing found">Try another word, or make your own.</Empty>}
      <Btn look="soft" className="w-full" onClick={() => setMaking(true)}><Plus size={18} /> Make my own exercise</Btn>
      <CustomExercise open={making} onClose={() => setMaking(false)} category={category} name={s.q} onSaved={onPick} />
    </>
  );
}
export function CustomExercise({ open, onClose, category = "strength", name = "", onSaved, existing }: { open: boolean; onClose: () => void; category?: "strength" | "mobility"; name?: string; onSaved?: (e: Exercise) => void; existing?: Exercise }) {
  return <Sheet open={open} onClose={onClose} title={existing ? "Edit exercise" : "New exercise"}>{open && <CustomForm {...{ onClose, category, name }} {...(onSaved ? { onSaved } : {})} {...(existing ? { existing } : {})} />}</Sheet>;
}
function CustomForm({ onClose, category, name, onSaved, existing }: { onClose: () => void; category: "strength" | "mobility"; name: string; onSaved?: (e: Exercise) => void; existing?: Exercise }) {
  const [f, set] = useState<Exercise>(existing ?? { id: `my-${uid()}`, name, category, primary: category === "mobility" ? "hips" : "chest", secondary: [], equipment: category === "mobility" ? "bodyweight" : "dumbbell", tracking: category === "mobility" ? "time" : "weight", instructions: [], mistakes: [], custom: true, ...(category === "mobility" ? { area: "hips", seconds: 40 } : {}) });
  const areas = ["hips", "ankles", "shoulders", "back", "hamstrings", "glutes", "full body"] as const;
  const save = async () => { const e = { ...f, name: f.name.trim(), instructions: f.instructions.filter((x) => x.trim()) }; await db.exercises.put(e); onSaved?.(e); onClose(); };
  return (
    <>
      <Field label="Name"><input className="field" value={f.name} maxLength={120} onChange={(e) => set({ ...f, name: e.target.value })} /></Field>
      {category === "strength" ? <>
        <Field label="Main muscle"><select className="field capitalize" value={f.primary} onChange={(e) => set({ ...f, primary: e.target.value as Muscle })}>{MUSCLES.map((m) => <option key={m}>{m}</option>)}</select></Field>
        <Field label="Equipment"><select className="field capitalize" value={f.equipment} onChange={(e) => set({ ...f, equipment: e.target.value as Exercise["equipment"] })}>{EQUIPMENT.map((m) => <option key={m}>{m}</option>)}</select></Field>
        <div><p className="mb-1 text-sm font-bold text-dim">How do you count it?</p><Segments label="Counting" value={f.tracking} onChange={(tracking) => set({ ...f, tracking })} options={[{ id: "weight", name: "Weight + reps" }, { id: "reps", name: "Reps" }, { id: "time", name: "Seconds" }]} /></div>
      </> : <Field label="Body area"><select className="field capitalize" value={f.area} onChange={(e) => { const area = e.target.value as (typeof areas)[number]; set({ ...f, area, primary: area }); }}>{areas.map((m) => <option key={m}>{m}</option>)}</select></Field>}
      <Field label="Instructions (optional, one step per line)"><textarea className="field" rows={3} value={f.instructions.join("\n")} onChange={(e) => set({ ...f, instructions: e.target.value.split("\n") })} /></Field>
      <Btn className="w-full" disabled={!f.name.trim()} onClick={() => void save()}>Save exercise</Btn>
    </>
  );
}
