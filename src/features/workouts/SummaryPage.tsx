import { useMemo, useState } from "react";
import { useNavigate, useParams, useSearchParams } from "react-router-dom";
import { useLiveQuery } from "dexie-react-hooks";
import { Trash2 } from "lucide-react";
import { db } from "@/database/db";
import type { SetEntry } from "@/types/schema";
import { useDoneSessions, useSettings } from "@/hooks/data";
import { Big, Btn, Card, CardHead, Confirm, Empty, Field, LinkBtn, List, NumInput, PageHead, Row, Sheet } from "@/components/ui";
import { Confetti } from "@/components/Party";
import { CoachSprite, Icon } from "@/pixel/Px";
import { clock, niceDay, midDay } from "@/utils/dates";
import { fromKg, mean, num, plural, showVolume, showWeight, toKg } from "@/utils/misc";
import { CoachSpot } from "../coach/CoachBox";
import { refreshInsights } from "../coach/store";
import { editSessionExercise } from "./actions";
import { activeTime, findRecords, sessionSets, sessionVolume, type PersonalRecord } from "./logic";

export const recordText = (p: PersonalRecord, unit: "kg" | "lb"): string => {
  const w = (v: number) => showWeight(v, unit);
  return p.kind === "time" ? `${p.value} sec (was ${p.previous})` : p.kind === "reps" ? `${plural(p.value, "rep")}${p.weight ? ` at ${w(p.weight)}` : ""} (was ${p.previous})` : `${w(p.value)}${p.kind === "strength" ? " estimated max" : ""} (was ${w(p.previous)})`;
};
export function SummaryPage() {
  const { id = "" } = useParams();
  const fresh = useSearchParams()[0].has("new");
  const nav = useNavigate();
  const { unit } = useSettings();
  const all = useDoneSessions();
  const s = useLiveQuery(async () => (await db.sessions.get(id)) ?? null, [id]);
  const questId = useLiveQuery(async () => (s?.quest ? (await db.questRuns.get(s.quest.run))?.questId : undefined), [s?.quest?.run]);
  const [del, setDel] = useState(false);
  const [edit, setEdit] = useState<{ ex: string; set: SetEntry } | null>(null);
  const records = useMemo(() => (s && all ? findRecords(s, all) : []), [s, all]);
  if (s === undefined || !all) return null;
  if (s === null || s.status !== "done") return <Card><Empty icon="book" title="Workout not found" action={<LinkBtn to="/workouts/history">See history</LinkBtn>} /></Card>;
  const before = all.filter((x) => x.id !== s.id && x.startedAt < s.startedAt && (s.quest && !s.templateId ? x.quest?.run === s.quest.run && x.name === s.name : s.templateId ? x.templateId === s.templateId : false)).sort((a, b) => b.startedAt - a.startedAt);
  const prev = before[0];
  const volume = sessionVolume(s), minutes = activeTime(s, s.startedAt) / 1000, paused = Math.round((s.pausedMs ?? 0) / 60_000);
  const usual = mean(before.slice(0, 4).map(sessionVolume));
  const diff = (a: number, b: number, f: (n: number) => string) => (Math.abs(a - b) < 0.5 ? "same" : `${a > b ? "+" : "-"}${f(Math.abs(a - b))}`);
  return (
    <div className="space-y-4">
      {fresh && <Confetti />}
      {fresh ? (
        <div className="flex flex-col items-center pt-4 text-center"><div className="pop"><CoachSprite mood="cheer" size={120} /></div><h1 className="mt-2 text-3xl">Workout complete!</h1><p className="text-dim">{s.name}</p></div>
      ) : <PageHead back={true} title={s.name} sub={niceDay(s.date)} />}
      <Card><div className="grid grid-cols-2 gap-x-3 gap-y-5">
        <Big n={clock(minutes)} label={paused ? `Total time, without ${plural(paused, "minute")} paused` : "Total time"} /><Big n={s.exercises.length} label={s.exercises.length === 1 ? "Exercise" : "Exercises"} />
        <Big n={sessionSets(s)} label="Sets completed" /><Big n={num(fromKg(volume, unit))} unit={unit} label="Total volume" />
      </div>{s.note && <p className="mt-4 rounded-lg bg-raised p-3 text-sm">{s.note}</p>}</Card>
      {records.length > 0 && <Card className="border-sun/60"><CardHead icon="medal" title={records.length === 1 ? "New personal record" : `${records.length} new personal records`} /><List>{records.map((p) => <Row key={p.exerciseId} title={p.name} sub={recordText(p, unit)} left={<Icon name="star" size={22} />} />)}</List></Card>}
      <Card>
        <CardHead icon="chart" title="Compared with before" />
        {prev ? <><dl className="space-y-2">{([["Volume", diff(volume, sessionVolume(prev), (n) => showVolume(n, unit))], ["Sets", diff(sessionSets(s), sessionSets(prev), (n) => num(n))], ["Time", diff(minutes, activeTime(prev, prev.startedAt) / 1000, clock)]] as const).map(([k, v]) => <div key={k} className="flex justify-between"><dt className="text-dim">{k} vs {midDay(prev.date)}</dt><dd className="font-bold tabular-nums">{v}</dd></div>)}</dl>
          {before.length > 1 && usual !== null && <p className="mt-3 text-sm text-dim">Your average volume over the last {Math.min(4, before.length)} times was {showVolume(usual, unit)}.</p>}</>
          : <p className="text-sm text-dim">This is the first time you logged this workout. Next time you will see how it compares.</p>}
      </Card>
      {fresh && <CoachSpot rules={["top", "week", "row", "deload", "volume"]} />}
      <Card>
        <CardHead icon="dumbbell" title="What you did" />
        <List>{s.exercises.map((e) => <div key={e.id} className="py-3"><button type="button" className="text-left font-bold text-main underline underline-offset-4" onClick={() => nav(`/workouts/exercise/${e.exerciseId}`)}>{e.name}</button>
          <div className="mt-2 flex flex-wrap gap-1.5">{e.sets.map((x) => <button key={x.id} type="button" aria-label="Edit this set" className="chip min-h-10 text-ink" onClick={() => setEdit({ ex: e.id, set: x })}>{x.warmup && <span className="text-dim">Warm-up</span>}{e.tracking === "time" ? `${x.reps} sec` : x.weight ? `${showWeight(x.weight, unit)} × ${x.reps}` : `${x.reps} reps`}</button>)}</div>{e.note && <p className="mt-2 text-sm text-dim">{e.note}</p>}</div>)}</List>
        <p className="mt-2 text-xs text-dim">Typed something wrong? Tap a set to fix it.</p>
      </Card>
      {fresh && <LinkBtn to={questId ? `/quests/${questId}` : "/"} className="w-full">{questId ? "Back to my quest" : "Done"}</LinkBtn>}
      <Btn look="ghost" className="w-full text-rose" onClick={() => setDel(true)}><Trash2 size={16} /> Delete this workout</Btn>
      <Confirm open={del} onClose={() => setDel(false)} title="Delete this workout?" text="Its sets, records and XP are removed too. This cannot be undone." yes="Delete" danger onYes={async () => { await db.sessions.delete(s.id); await refreshInsights(); nav("/workouts/history", { replace: true }); }} />
      <Sheet open={edit !== null} onClose={() => setEdit(null)} title="Fix this set" foot={<><Btn look="danger" onClick={async () => { await editSessionExercise(s.id, edit!.ex, (x) => { x.sets = x.sets.filter((q) => q.id !== edit!.set.id); }); setEdit(null); }}>Delete set</Btn><Btn disabled={!edit?.set.reps} onClick={async () => { await editSessionExercise(s.id, edit!.ex, (x) => { x.sets = x.sets.map((q) => (q.id === edit!.set.id ? edit!.set : q)); }); await refreshInsights(); setEdit(null); }}>Save</Btn></>}>
        {edit && <div className="grid grid-cols-2 gap-3">
          {s.exercises.find((e) => e.id === edit.ex)?.tracking === "weight" && <Field label={`Weight (${unit})`}><NumInput value={edit.set.weight === null ? null : fromKg(edit.set.weight, unit)} onChange={(v) => setEdit({ ...edit, set: { ...edit.set, weight: v === null ? null : toKg(v, unit) } })} /></Field>}
          <Field label={s.exercises.find((e) => e.id === edit.ex)?.tracking === "time" ? "Seconds" : "Reps"}><NumInput whole value={edit.set.reps} onChange={(v) => setEdit({ ...edit, set: { ...edit.set, reps: v } })} /></Field>
        </div>}
      </Sheet>
    </div>
  );
}
