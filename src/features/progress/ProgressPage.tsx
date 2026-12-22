import { useMemo, useState, type ReactNode } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { useLiveQuery } from "dexie-react-hooks";
import { Plus, Trash2 } from "lucide-react";
import { db } from "@/database/db";
import { METRICS, type MetricKind } from "@/types/schema";
import { useExercises, useGameData, useSettings, useToday } from "@/hooks/data";
import { Bar, Big, Btn, Card, CardHead, Empty, IconBtn, List, PageHead, Row, Segments } from "@/components/ui";
import { BarsChart, TrendChart } from "@/components/Charts";
import { PhotoJournal } from "@/components/PhotoJournal";
import { CoachBox } from "../coach/CoachBox";
import { METRIC_NAME, metricUnit, MetricSheet, showMetric } from "../MetricSheet";
import { exerciseHistory } from "../workouts/logic";
import { recordText } from "../workouts/SummaryPage";
import { realWorkouts, type GameData } from "../gamification/logic";
import { addDays, niceDay, shortDay, weekStart, midDay } from "@/utils/dates";
import { cx, fromKg, mean, num, plural, showVolume } from "@/utils/misc";
import { toast } from "@/store/ui";
import { NUTRIENT_LABEL, NUTRIENTS, type NutrientKey } from "@/services/nutrition/logic";
import { foodDays, habitRate, metricPoints, muscleSets, RANGES, rangeStart, recordsSince, reviewWeek, skincareRate, volumePoints, workoutsPerWeek, type Range, type Rate } from "./stats";
import { Badges } from "./Badges";

type Tab = "training" | "body" | "daily" | "badges" | "photos";
export function ProgressPage() {
  const { gamification } = useSettings();
  const tab = (useParams().tab ?? "training") as Tab;
  const nav = useNavigate();
  const d = useGameData();
  const [range, setRange] = useState<Range>("90");
  if (!d) return null;
  return (
    <div className="space-y-4">
      <PageHead title="Progress" />
      <Segments label="Progress sections" value={tab} onChange={(t) => nav(t === "training" ? "/progress" : `/progress/${t}`, { replace: true })} options={[{ id: "training", name: "Training" }, { id: "body", name: "Body" }, { id: "daily", name: "Daily" }, ...(gamification ? [{ id: "badges" as const, name: "Badges" }] : []), { id: "photos", name: "Photos" }]} />
      {tab !== "badges" && tab !== "photos" && <div className="scroll-x -mx-1 flex gap-1.5 px-1" role="group" aria-label="Time range">{RANGES.map((r) => <button key={r.id} type="button" aria-pressed={range === r.id} onClick={() => setRange(r.id)} className={cx("min-h-10 flex-none rounded-full border-2 px-3 text-sm font-bold", range === r.id ? "border-main text-main" : "border-line text-dim")}>{r.name}</button>)}</div>}
      {tab === "body" ? <Body range={range} /> : tab === "daily" ? <Daily d={d} range={range} /> : tab === "badges" ? <Badges d={d} /> : tab === "photos" ? <PhotoJournal kind="progress" title="Progress photos" about="Optional. Only add them if they help you." /> : <Training d={d} range={range} />}
    </div>
  );
}
const None = ({ children }: { children: ReactNode }) => <p className="py-4 text-center text-sm text-dim">{children}</p>;

function Training({ d, range }: { d: GameData; range: Range }) {
  const { unit } = useSettings();
  const { byId } = useExercises();
  const from = rangeStart(range, d.today);
  const real = useMemo(() => realWorkouts(d.sessions), [d]);
  const names = useMemo(() => { const m = new Map<string, { name: string; n: number }>(); for (const s of real) for (const e of s.exercises) { const o = m.get(e.exerciseId); m.set(e.exerciseId, { name: byId.get(e.exerciseId)?.name ?? e.name, n: (o?.n ?? 0) + 1 }); } return [...m].sort((a, b) => b[1].n - a[1].n); }, [real, byId]);
  const [picked, setPicked] = useState<string>();
  const records = useMemo(() => recordsSince(d.sessions, from), [d, from]);
  if (!real.length) return <Card><Empty icon="chart" title="Your charts start here">Finish a workout and you'll see your progress grow.</Empty></Card>;
  const id = picked ?? names[0]?.[0] ?? "";
  const hist = exerciseHistory(real, id).filter((h) => h.date >= from);
  const kind = hist.at(-1)?.tracking ?? "weight";
  const points = hist.flatMap((h) => { const v = kind === "weight" ? h.best1RM && fromKg(h.best1RM, unit) : h.topReps; return v ? [{ date: h.date, value: v }] : []; });
  const now = real.filter((s) => s.date >= from), vol = volumePoints(d.sessions, from).map((p) => ({ ...p, value: Math.round(fromKg(p.value, unit)) })), muscles = muscleSets(d.sessions, from, (x) => byId.get(x)?.primary);
  return (
    <>
      <Review d={d} />
      <Card><CardHead icon="calendar" title="Workouts per week" right={<span className="text-sm text-dim">{plural(now.length, "workout")}</span>} /><BarsChart data={workoutsPerWeek(d.sessions, from, d.today)} unit="workouts" label="Workouts" /></Card>
      <Card>
        <CardHead icon="dumbbell" title="Strength" />
        <select className="field mb-2" aria-label="Exercise" value={id} onChange={(e) => setPicked(e.target.value)}>{names.map(([k, v]) => <option key={k} value={k}>{v.name}</option>)}</select>
        {points.length > 1 ? <TrendChart data={points} unit={kind === "weight" ? unit : kind === "time" ? "seconds" : "reps"} label={kind === "weight" ? "Estimated one-rep max" : kind === "time" ? "Longest set" : "Most reps"} /> : <None>{points.length ? "Log it once more to see a line." : "Nothing logged in this range."}</None>}
        {kind === "weight" && <p className="mt-2 text-xs text-dim">Estimated from your best set. It's a guide for spotting trends, not something to test.</p>}
      </Card>
      <Card><CardHead icon="chart" title="Volume per workout" />{vol.length ? <BarsChart data={vol} unit={unit} label="Volume" color="var(--pop)" /> : <None>No weighted sets in this range.</None>}<p className="mt-2 text-xs text-dim">Volume is weight times reps, added up.</p></Card>
      <Card><CardHead icon="heart" title="Sets per muscle" />{muscles.length ? <div className="space-y-2.5">{muscles.map((m) => <div key={m.muscle}><p className="mb-0.5 flex justify-between text-sm"><b className="capitalize">{m.muscle}</b><span className="text-dim">{m.sets}</span></p><Bar label={m.muscle} value={m.sets} max={muscles[0].sets} blocks={22} /></div>)}</div> : <None>Nothing logged in this range.</None>}</Card>
      <Card><CardHead icon="trophy" title="Personal records" right={records.length > 0 && <span className="chip">{records.length}</span>} />{records.length ? <List>{records.slice(0, 15).map((r, i) => <Row key={i} to={`/workouts/summary/${r.sessionId}`} title={r.record.name} sub={`${recordText(r.record, unit)}. ${niceDay(r.date)}`} />)}</List> : <None>No records in this range. The first time you do an exercise is your starting point.</None>}</Card>
    </>
  );
}
function Review({ d }: { d: GameData }) {
  const { unit } = useSettings();
  const [back, setBack] = useState(1);
  const start = addDays(weekStart(d.today), -7 * back);
  const diary = useLiveQuery(() => db.diary.where("date").between(start, addDays(start, 6), true, true).toArray(), [start]);
  const r = useMemo(() => (diary ? reviewWeek(d, diary, start) : null), [d, diary, start]);
  if (!r) return null;
  const change = r.volumeBefore > 0 && r.volume > 0 ? Math.round((r.volume / r.volumeBefore - 1) * 100) : null;
  const lines = [
    r.workouts ? `You did ${plural(r.workouts, "workout")} and ${plural(r.sets, "set")}${r.before ? ` (${plural(r.before, "workout")} the week before)` : ""}.` : r.mobility || r.runs ? "No lifting this week, and that's fine." : back ? "A quiet week. Every week is a fresh start." : "Nothing logged yet this week.",
    r.records ? `${plural(r.records, "new record")}!` : "", r.runs ? `${plural(r.runs, "run")}.` : "", r.mobility ? `${plural(r.mobility, "mobility session")}.` : "",
    r.food.protein !== null ? `On ${plural(r.foodDays, "day")} with food logged, you averaged ${num(r.food.protein)} g of protein.` : "",
  ].filter(Boolean);
  return <CoachBox mood={r.records ? "cheer" : r.workouts ? "happy" : "rest"} title={back ? (back === 1 ? "Last week" : `Week of ${shortDay(start)}`) : "This week so far"} message={lines.join(" ")} details={r.volume > 0 ? <p className="mt-1 text-sm text-dim">Volume {showVolume(r.volume, unit)}{change !== null ? `, ${change === 0 ? "same as" : `${Math.abs(change)}% ${change > 0 ? "more" : "less"} than`} the week before` : ""}</p> : undefined} actions={<><Btn look="soft" className="min-h-11 text-sm" onClick={() => setBack(back + 1)}>Week before</Btn>{back > 0 && <Btn look="soft" className="min-h-11 text-sm" onClick={() => setBack(back - 1)}>{back === 1 ? "This week" : "Next week"}</Btn>}</>} />;
}
function Body({ range }: { range: Range }) {
  const { unit, targets } = useSettings();
  const today = useToday();
  const [kind, setKind] = useState<MetricKind>("weight");
  const [adding, setAdding] = useState(false);
  const rows = useLiveQuery(() => db.metrics.where("[kind+date]").between([kind, ""], [kind, "\uffff"]).toArray(), [kind]);
  if (!rows) return null;
  const u = metricUnit(kind, unit), pts = metricPoints(rows, kind, rangeStart(range, today)).map((p) => ({ ...p, value: showMetric(kind, p.value, unit) }));
  const change = pts.length > 1 ? pts.at(-1)!.value - pts[0].value : null;
  return (
    <>
      <div className="flex flex-wrap gap-1.5" role="group" aria-label="What to show">{METRICS.map((k) => <button key={k} type="button" aria-pressed={k === kind} onClick={() => setKind(k)} className={cx("min-h-10 rounded-full border-2 px-3 text-sm font-bold", k === kind ? "border-main bg-main text-night" : "border-line text-dim")}>{METRIC_NAME[k]}</button>)}</div>
      <Card>
        <CardHead icon={kind === "steps" ? "shoe" : "scale"} title={METRIC_NAME[kind]} right={<Btn className="min-h-11 text-sm" onClick={() => setAdding(true)}><Plus size={16} /> Log</Btn>} />
        {pts.length ? <><div className="mb-3 grid grid-cols-2 gap-3"><Big n={num(pts.at(-1)!.value, 1)} unit={u} label={`Latest, ${midDay(pts.at(-1)!.date)}`} />{kind === "steps" ? <Big n={num(mean(pts.map((p) => p.value))!)} label={`Average of ${plural(pts.length, "logged day")}`} /> : change !== null && <Big n={`${change > 0 ? "+" : ""}${num(change, 1)}`} unit={u} label="Change in this range" />}</div>
          {pts.length > 1 ? kind === "steps" ? <BarsChart data={pts} unit="steps" label="Steps" goal={targets.steps} color="var(--color-peach)" /> : <TrendChart data={pts} unit={u} label={METRIC_NAME[kind]} /> : <None>Log it once more to see a line.</None>}
          {kind === "weight" && <p className="mt-2 text-xs text-dim">Weight goes up and down from day to day because of water and food. Look at the trend, not one day.</p>}</> : <Empty icon="scale" title="Nothing logged in this range">Only log this if it's useful to you.</Empty>}
      </Card>
      {rows.length > 0 && <Card><CardHead title="Entries" /><List>{[...rows].sort((a, b) => b.date.localeCompare(a.date)).slice(0, 20).map((m) => <Row key={m.id} title={`${num(showMetric(kind, m.value, unit), 1)} ${u}`} sub={niceDay(m.date)} right={<IconBtn label={`Delete entry from ${niceDay(m.date)}`} onClick={() => { void db.metrics.delete(m.id); toast("Entry deleted", () => void db.metrics.put(m)); }}><Trash2 size={18} /></IconBtn>} />)}</List></Card>}
      <MetricSheet kind={adding ? kind : null} onClose={() => setAdding(false)} />
    </>
  );
}
const RateRow = ({ name, r }: { name: string; r: Rate }) => <div className="py-2"><p className="mb-1 flex justify-between gap-3 text-sm"><b>{name}</b><span className="flex-none text-dim">{r.done} of {r.planned}</span></p><Bar label={name} value={r.done} max={r.planned} blocks={22} color="var(--color-mint)" /></div>;
function Daily({ d, range }: { d: GameData; range: Range }) {
  const { targets } = useSettings();
  const from = rangeStart(range, d.today);
  const [key, setKey] = useState<NutrientKey>("kcal");
  const diary = useLiveQuery(() => db.diary.where("date").aboveOrEqual(from).toArray(), [from]);
  const water = useLiveQuery(async () => { const m = new Map<string, number>(); for (const w of await db.water.where("date").aboveOrEqual(from).toArray()) m.set(w.date, (m.get(w.date) ?? 0) + w.ml); return [...m].sort(([a], [b]) => a.localeCompare(b)).map(([date, value]) => ({ date, value })); }, [from]);
  if (!diary || !water) return null;
  const pts = foodDays(diary, from, d.today, key), protein = mean(foodDays(diary, from, d.today, "protein").map((p) => p.value)), kcal = mean(foodDays(diary, from, d.today, "kcal").map((p) => p.value)), days = new Set(diary.map((x) => x.date)).size;
  const skin = skincareRate(d, from), habits = d.habits.filter((h) => !h.archived).map((h) => ({ h, r: habitRate(h, d.habitLogs, from, d.today) })).filter((x) => x.r.planned), moves = d.mobility.filter((m) => m.date >= from);
  return (
    <>
      <Card>
        <CardHead icon="apple" title="Food" right={<span className="text-sm text-dim">{plural(days, "day")} logged</span>} />
        {days ? <><div className="mb-3 grid grid-cols-2 gap-3"><Big n={kcal === null ? "?" : num(kcal)} unit="kcal" label="Average on logged days" /><Big n={protein === null ? "?" : num(protein)} unit="g" label="Average protein on logged days" /></div>
          <Segments label="Nutrient" value={key} onChange={setKey} options={NUTRIENTS.map((k) => ({ id: k, name: NUTRIENT_LABEL[k] }))} /><div className="mt-3">{pts.length ? <BarsChart data={pts} unit={key === "kcal" ? "kcal" : "g"} label={NUTRIENT_LABEL[key]} goal={targets[key]} /> : <None>No values for this yet.</None>}</div><p className="mt-2 text-xs text-dim">Days you didn't log are left out, not counted as zero.</p></> : <None>No food logged in this range.</None>}
      </Card>
      <Card><CardHead icon="drop" title="Water" />{water.length ? <BarsChart data={water} unit="ml" label="Water" goal={targets.waterMl} color="var(--color-sky)" /> : <None>No water logged in this range.</None>}</Card>
      <Card><CardHead icon="stretch" title="Mobility" />{moves.length ? <div className="grid grid-cols-2 gap-3"><Big n={moves.length} label={moves.length === 1 ? "session" : "sessions"} /><Big n={num(moves.reduce((n, m) => n + m.seconds, 0) / 60)} unit="min" label="in total" /></div> : <None>No sessions in this range.</None>}</Card>
      <Card><CardHead icon="check" title="Routines and habits" />{skin.planned > 0 || habits.length > 0 ? <>{skin.planned > 0 && <RateRow name="Skincare routines" r={skin} />}{habits.map(({ h, r }) => <RateRow key={h.id} name={h.name} r={r} />)}<p className="mt-1 text-xs text-dim">Counted since you started each one.</p></> : <None>Add habits or skincare under Self-care.</None>}</Card>
    </>
  );
}
