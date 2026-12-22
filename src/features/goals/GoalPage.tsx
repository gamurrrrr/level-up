/** Pick a goal, see what it means, and choose which suggestions to use. Nothing changes without a tap. */
import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { useLiveQuery } from "dexie-react-hooks";
import { Check } from "lucide-react";
import { db, saveSettings } from "@/database/db";
import { GOALS, type Body } from "@/types/schema";
import { useExercises, useSettings, useToday } from "@/hooks/data";
import { Btn, Card, CardHead, Field, LinkBtn, Note, NumInput, PageHead, Segments, Toggle } from "@/components/ui";
import { Icon } from "@/pixel/Px";
import { cx, num, showWeight } from "@/utils/misc";
import { toast } from "@/store/ui";
import { MetricSheet } from "../MetricSheet";
import { addExample, EXAMPLES } from "../workouts/actions";
import { ACTIVITY_LABEL, foodTips, GOAL_INFO, GOAL_PROGRAM, goalPlan, latestWeight, trainingTips, type GoalTip } from "./logic";

export function GoalPage() {
  const s = useSettings();
  const today = useToday();
  const nav = useNavigate();
  const { byId } = useExercises();
  const [weighing, setWeighing] = useState(false);
  const [imperial, setImperial] = useState<boolean | null>(null);
  const data = useLiveQuery(async () => {
    const [sessions, metrics, diary, programs] = await Promise.all([db.sessions.where("status").equals("done").toArray(), db.metrics.toArray(), db.diary.toArray(), db.programs.toArray()]);
    return { sessions, metrics, diary, programs };
  }, []);
  if (!data) return null;
  const { goal, body } = s;
  const kg = latestWeight(data.metrics);
  const setBody = (patch: Partial<Body>) => void saveSettings({ body: { ...body, ...patch } });
  const feet = imperial ?? s.unit === "lb";
  const inches = body.heightCm ? Math.round(body.heightCm / 2.54) : null;
  const plan = goal ? goalPlan(goal, body, kg) : null;
  const numbers = plan && "numbers" in plan ? plan.numbers : null;
  const using = numbers && (Object.keys(numbers) as (keyof typeof numbers)[]).every((k) => s.targets[k] === numbers[k]);
  const tipData = goal && { goal, ...data, muscleOf: (id: string) => byId.get(id)?.primary, protein: body.skipNumbers ? null : s.targets.protein, today, unit: s.unit };
  const program = goal && GOAL_PROGRAM[goal];
  const useNumbers = () => { const before = s.targets; void saveSettings({ targets: { ...before, ...numbers! } }); toast("Daily targets saved", () => void saveSettings({ targets: before })); };
  return (
    <div className="space-y-4">
      <PageHead title="My goal" sub="Change it any time" back />
      <div className="space-y-2" role="group" aria-label="Goal">{GOALS.map((g) => <button key={g} type="button" aria-pressed={goal === g} onClick={() => void saveSettings({ goal: g })} className={cx("card flex min-h-20 w-full items-center gap-3 p-4 text-left", goal === g && "border-main bg-raised")}><Icon name={GOAL_INFO[g].icon} size={32} /><span className="min-w-0 flex-1"><span className="block font-pixel text-lg">{GOAL_INFO[g].name}</span><span className="block text-sm text-dim">{GOAL_INFO[g].short}</span></span>{goal === g && <Check className="flex-none text-main" aria-hidden />}</button>)}</div>
      {!goal && <p className="text-sm text-dim">Pick one to see workout and food suggestions. You can also leave this empty: the rest of the app works the same.</p>}
      {goal && tipData && <>
        <Card><CardHead icon="dumbbell" title="Training for this" /><p className="mb-3">{GOAL_INFO[goal].training}</p><Tips tips={trainingTips(tipData)} />
          <div className="mt-4 border-t-2 border-line/60 pt-3"><p className="font-bold">A plan that fits: {EXAMPLES[program!.index].name}</p><p className="mb-2 text-sm text-dim">{program!.why} Adding it doesn't touch the plan you have now.</p>
            {data.programs.some((p) => p.name === EXAMPLES[program!.index].name) ? <LinkBtn to="/workouts" look="soft" className="w-full">You already have it. Open my plans</LinkBtn> : <Btn look="soft" className="w-full" onClick={async () => { const p = await addExample(program!.index); nav(`/workouts/program/${p.id}`); }}>Add it and take a look</Btn>}</div></Card>
        <Card><CardHead icon="apple" title="Eating for this" /><p className="mb-3">{GOAL_INFO[goal].food}</p><Tips tips={foodTips(tipData)} /></Card>
        <Card><CardHead icon="scale" title="Daily numbers (optional)" />
          <Toggle label="Skip the numbers" hint="A good choice if you're pregnant or breastfeeding, have a health condition, or if counting food has ever felt bad." on={body.skipNumbers} onChange={(skipNumbers) => setBody({ skipNumbers })} />
          {!body.skipNumbers && <div className="mt-2 space-y-3">
            <div className="grid grid-cols-2 gap-3">
              <Field label="Weight"><button type="button" className="field text-left" onClick={() => setWeighing(true)}>{kg ? showWeight(kg, s.unit) : "Add"}</button></Field>
              <Field label="Age"><NumInput whole value={body.age} onChange={(age) => setBody({ age })} /></Field>
            </div>
            <div><div className="mb-1 flex items-center justify-between"><span className="text-sm font-bold text-dim">Height</span><button type="button" className="min-h-8 text-sm font-bold text-main underline underline-offset-4" onClick={() => setImperial(!feet)}>{feet ? "Use cm" : "Use feet"}</button></div>
              {feet ? <div className="grid grid-cols-2 gap-3"><NumInput whole aria-label="Height, feet" placeholder="ft" value={inches === null ? null : Math.floor(inches / 12)} onChange={(f) => setBody({ heightCm: f === null ? null : (f * 12 + ((inches ?? 0) % 12)) * 2.54 })} /><NumInput whole aria-label="Height, inches" placeholder="in" value={inches === null ? null : inches % 12} onChange={(i) => setBody({ heightCm: (Math.floor((inches ?? 0) / 12) * 12 + Math.min(11, i ?? 0)) * 2.54 })} /></div>
                : <NumInput whole aria-label="Height in cm" value={body.heightCm === null ? null : Math.round(body.heightCm)} onChange={(heightCm) => setBody({ heightCm })} />}</div>
            <Field label="How active are your days?"><select className="field" value={body.activity} onChange={(e) => setBody({ activity: e.target.value as Body["activity"] })}>{(Object.keys(ACTIVITY_LABEL) as Body["activity"][]).map((a) => <option key={a} value={a}>{ACTIVITY_LABEL[a]}</option>)}</select></Field>
            <div><p className="mb-1 text-sm font-bold text-dim">Formula</p><Segments label="Formula" value={body.formula} onChange={(formula) => setBody({ formula })} options={[{ id: "female", name: "Female" }, { id: "male", name: "Male" }, { id: "middle", name: "In between" }]} /><p className="mt-1 text-xs text-dim">The formula was measured on men and women separately. Pick what fits your body best.</p></div>
            {plan && "missing" in plan ? <Note>{plan.missing}</Note> : numbers && plan && "reasons" in plan && <>
              <div className="grid grid-cols-3 gap-3 rounded-xl border-2 border-line bg-raised p-3">{([["kcal", "Calories", ""], ["protein", "Protein", " g"], ["carbs", "Carbs", " g"], ["fat", "Fat", " g"], ["fibre", "Fibre", " g"]] as const).map(([k, n, u]) => <div key={k}><p className="font-pixel text-xl">{num(numbers[k])}{u}</p><p className="text-xs text-dim">{n}</p></div>)}</div>
              {using ? <p className="flex items-center gap-2 font-bold text-mint"><Check size={18} /> These are your daily targets</p> : <Btn className="w-full" onClick={useNumbers}>Use these as my daily targets</Btn>}
              <details><summary className="min-h-10 cursor-pointer text-sm font-bold text-main underline underline-offset-4">How were these worked out?</summary><ul className="mt-1 list-disc space-y-1.5 pl-5 text-sm text-dim">{plan.reasons.map((r) => <li key={r}>{r}</li>)}<li>The resting estimate is the Mifflin-St Jeor formula, a common one for adults.</li></ul></details>
            </>}
          </div>}
        </Card>
        <Note>These are general tips, not medical advice. Going over or under a target is never a fail, and you don't get points for eating less. If food or your body is on your mind a lot, talking to a doctor or someone you trust really helps.</Note>
        <Btn look="ghost" className="w-full" onClick={() => void saveSettings({ goal: null })}>Clear my goal</Btn>
      </>}
      <MetricSheet kind={weighing ? "weight" : null} onClose={() => setWeighing(false)} />
    </div>
  );
}
function Tips({ tips }: { tips: GoalTip[] }) {
  return <ul className="space-y-3">{tips.map((t) => <li key={t.id} className="flex gap-3"><Icon name={t.good ? "check" : "star"} size={22} className="mt-0.5 flex-none" /><div className="min-w-0"><p className="font-bold">{t.title}</p><p className="text-sm">{t.text}</p><p className="mt-0.5 text-xs text-dim">{t.why}</p>{t.to && !t.good && <LinkBtn to={t.to} look="ghost" className="-ml-2.5 text-sm">{t.toLabel}</LinkBtn>}</div></li>)}</ul>;
}
