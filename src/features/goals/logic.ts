/**
 * What your goal means in practice. Everything here is plain arithmetic, so the app can always show its reasons.
 *
 * The numbers are gentle on purpose:
 * - Losing weight never means more than 15% (or 500 kcal) below what you burn, and there is a floor it won't go under.
 * - It never suggests eating less to someone who is already at a low weight, or who is under 18.
 * - Nothing here is saved or changed until the person taps a button.
 */
import type { Body, DiaryEntry, GoalKind, Metric, Session } from "@/types/schema";
import { addDays, daysBetween } from "@/utils/dates";
import { mean, num, plural, showWeight, type Unit } from "@/utils/misc";
import { foodDays, muscleSets } from "../progress/stats";
import { realWorkouts } from "../gamification/logic";

export const GOAL_INFO: Record<GoalKind, { name: string; icon: "heart" | "scale" | "dumbbell"; short: string; training: string; food: string }> = {
  lose: { name: "Lose weight", icon: "heart", short: "Slow and steady, while keeping your strength", training: "Keep lifting so you hold on to muscle, and add easy movement like walking.", food: "Eat a little less than you burn, with plenty of protein and fibre so you stay full." },
  maintain: { name: "Maintain", icon: "scale", short: "Stay where you are and feel good", training: "Train everything about twice a week and keep doing what you enjoy.", food: "Eat about what you burn, with regular meals and enough protein." },
  muscle: { name: "Grow muscle", icon: "dumbbell", short: "Get stronger and build shape", training: "Do more hard sets for each muscle, and add weight or reps slowly.", food: "Eat a little more than you burn, with protein spread over the day." },
};

const ACTIVITY = { low: 1.2, light: 1.375, medium: 1.55, high: 1.725 } as const;
export const ACTIVITY_LABEL: Record<Body["activity"], string> = { low: "Mostly sitting", light: "Some walking or 1 to 3 workouts a week", medium: "On my feet a lot or 3 to 5 workouts a week", high: "Physical job or hard training most days" };
export const LOWEST_KCAL = 1400;

export interface DailyNumbers { kcal: number; protein: number; carbs: number; fat: number; fibre: number }
export interface GoalPlan { resting: number; burn: number; numbers: DailyNumbers; reasons: string[]; held: boolean }
const round = (n: number, to: number) => Math.round(n / to) * to;

/** Daily numbers for a goal, or the reason there are none. */
export function goalPlan(goal: GoalKind, body: Body, weightKg: number | null): GoalPlan | { missing: string } {
  const { heightCm, age } = body;
  if (body.skipNumbers) return { missing: "Numbers are switched off. The tips still work without them." };
  if (!weightKg || !heightCm || !age) return { missing: "Fill in your weight, height and age to see daily numbers." };
  if (age < 18) return { missing: "These formulas are made for adults. If you're under 18, a doctor or dietitian is the right person to ask." };
  if (weightKg < 30 || weightKg > 300 || heightCm < 120 || heightCm > 230 || age > 100) return { missing: "One of those numbers looks off. Check your weight, height and age." };
  const bmi = weightKg / (heightCm / 100) ** 2;
  const resting = 10 * weightKg + 6.25 * heightCm - 5 * age + { female: -161, male: 5, middle: -78 }[body.formula];
  const burn = resting * ACTIVITY[body.activity];
  const reasons = [`Your body uses about ${num(round(resting, 10))} kcal a day at rest, and about ${num(round(burn, 10))} with your activity. This is an estimate and can easily be 10% off.`];
  let kcal = burn, held = false;
  if (goal === "lose") {
    if (bmi < 20) { held = true; reasons.push("You're already towards the lower end of the usual weight range for your height, so I won't suggest eating less. These numbers keep you steady."); }
    else {
      kcal = Math.max(burn - Math.min(burn * 0.15, 500), resting, Math.min(LOWEST_KCAL, burn));
      held = burn - kcal < 50;
      reasons.push(held ? "What you burn is already close to the lowest amount I'd suggest, so I won't go under it. A bit more walking is a better lever for you than less food." : `That's about ${num(round(burn - kcal, 10))} kcal under what you burn. Small steps are easier to keep up and help you hold on to muscle.`);
    }
  } else if (goal === "muscle") {
    kcal = burn + Math.min(burn * 0.1, 250);
    reasons.push(`That's about ${num(round(kcal - burn, 10))} kcal over what you burn. A small extra is enough: more food mostly adds fat, not faster muscle.`);
  }
  // Very high body weights would push protein far past what is useful, so it is worked out from a capped weight.
  const forProtein = Math.min(weightKg, 27 * (heightCm / 100) ** 2);
  const perKg = goal === "maintain" ? 1.4 : 1.6;
  const protein = round(forProtein * perKg, 5);
  kcal = round(kcal, 10);
  const fat = round((kcal * 0.3) / 9, 5);
  const carbs = Math.max(0, round((kcal - protein * 4 - fat * 9) / 4, 5));
  const fibre = Math.max(25, round((kcal / 1000) * 14, 1));
  reasons.push(`Protein is ${perKg} g for each kg of body weight. Sports nutrition guidance for active people is 1.4 to 2 g.`, "About 30% of the calories come from fat, and carbs fill the rest. Those two are flexible.");
  return { resting, burn, numbers: { kcal, protein, carbs, fat, fibre }, reasons, held };
}

/** How your weight is moving, in kg a week, from a straight line through the last four weeks. Null without enough weigh-ins. */
export function weightTrend(metrics: Metric[], today: string): number | null {
  const pts = metrics.filter((m) => m.kind === "weight" && m.value > 0 && m.date > addDays(today, -28) && m.date <= today).map((m) => ({ x: daysBetween(today, m.date) / 7, y: m.value }));
  if (pts.length < 4 || Math.max(...pts.map((p) => p.x)) - Math.min(...pts.map((p) => p.x)) < 2) return null;
  const mx = mean(pts.map((p) => p.x))!, my = mean(pts.map((p) => p.y))!;
  return pts.reduce((n, p) => n + (p.x - mx) * (p.y - my), 0) / pts.reduce((n, p) => n + (p.x - mx) ** 2, 0);
}
export const latestWeight = (metrics: Metric[]): number | null => metrics.filter((m) => m.kind === "weight" && m.value > 0).sort((a, b) => b.date.localeCompare(a.date))[0]?.value ?? null;

export interface GoalTip { id: string; good: boolean; title: string; text: string; why: string; to?: string; toLabel?: string }
export interface GoalData { goal: GoalKind; sessions: Session[]; metrics: Metric[]; diary: DiaryEntry[]; muscleOf: (id: string) => string | undefined; protein: number | null; today: string; unit: Unit }
const MAIN = ["chest", "back", "shoulders", "glutes", "quads", "hamstrings"];

export function trainingTips(d: GoalData): GoalTip[] {
  const out: GoalTip[] = [];
  const recent = realWorkouts(d.sessions).filter((s) => s.date > addDays(d.today, -14) && s.date <= d.today);
  const perWeek = recent.length / 2;
  out.push({
    id: "days", good: perWeek >= 2, title: perWeek >= 2 ? "You're training often enough" : "Aim for 2 or 3 strength days a week",
    text: `You logged ${plural(recent.length, "workout")} in the last 2 weeks.${perWeek >= 2 ? " Keep that rhythm." : d.goal === "muscle" ? " Four shorter days also works well if you like that better." : " Short ones count too."}`,
    why: "Current guidance is to train every main muscle at least twice a week.", to: "/workouts", toLabel: "Open my plan",
  });
  if (d.goal === "muscle") {
    const sets = new Map(muscleSets(d.sessions, addDays(d.today, -13), d.muscleOf).map((m) => [m.muscle, m.sets / 2]));
    const low = MAIN.map((m) => ({ m, n: sets.get(m) ?? 0 })).filter((x) => x.n < 10).sort((a, b) => a.n - b.n).slice(0, 3);
    if (recent.length) out.push(low.length
      ? { id: "sets", good: false, title: `More sets for ${low.map((x) => x.m).join(", ")}`, text: `Your weekly average is ${low.map((x) => `${num(x.n, 1)} for ${x.m}`).join(", ")}. Add 1 or 2 sets a week and see how you recover, rather than jumping straight to 10.`, why: "Around 10 hard sets a week for each muscle is a common target for growth. Sets that hit a muscle indirectly aren't counted here, so your real number is a bit higher.", to: "/workouts/library", toLabel: "Find exercises" }
      : { id: "sets", good: true, title: "Plenty of sets for every main muscle", text: "Each main muscle is getting about 10 or more sets a week.", why: "Around 10 hard sets a week for each muscle is a common target for growth." });
    out.push({ id: "effort", good: true, title: "Finish sets with 1 to 3 reps left", text: "Pick a weight that feels hard at the end of 6 to 15 reps. When every set reaches the top of your range, go up a little.", why: "Muscles grow well over a wide range of reps, as long as the sets are challenging. You don't need to go all the way to failure." });
  } else if (d.goal === "lose") {
    const steps = d.metrics.filter((m) => m.kind === "steps" && m.date > addDays(d.today, -14)).map((m) => m.value), avg = mean(steps);
    out.push({ id: "keep", good: true, title: "Keep your weights up", text: "Try to hold on to the weights you use now. If you feel tired, drop a set before you drop the weight.", why: "Lifting tells your body to keep its muscle while you eat a little less." });
    out.push({ id: "walk", good: avg !== null && avg >= 7000, title: "Add easy movement", text: avg === null ? "A 20 to 30 minute walk most days is a great start. You can log steps on Home." : `You average ${num(avg)} steps on the days you log. ${avg >= 7000 ? "Lovely." : "Try about 1,000 more than that, not a huge jump."}`, why: "Health guidance is at least 150 minutes of moderate movement a week, like brisk walking. You don't have to earn your food with it." });
  } else {
    out.push({ id: "fun", good: true, title: "Room to play", text: "Maintaining takes less training than building, so this is a nice time for a Side Quest like the splits or a first pull-up.", why: "Strength is kept with fewer sets than it took to gain it.", to: "/workouts/quests", toLabel: "See Side Quests" });
  }
  return out;
}

/** A person's weight is dropping faster than about 1% a week. That is worth a kind word, whatever the goal. */
export const droppingFast = (trend: number | null, weightKg: number | null): boolean => trend !== null && !!weightKg && -trend > weightKg * 0.01;

export function foodTips(d: GoalData): GoalTip[] {
  const out: GoalTip[] = [];
  const kg = latestWeight(d.metrics), trend = weightTrend(d.metrics, d.today);
  if (droppingFast(trend, kg)) out.push({ id: "fast", good: false, title: "That's quite fast. Eat a bit more?", text: `Your weight has been going down about ${showWeight(Math.round(-trend! * 10) / 10, d.unit)} a week. Slower is safer and easier to keep. If you're not trying to lose weight, please talk to a doctor.`, why: "Health guidance is about 1 to 2 pounds (0.5 to 1 kg) a week at most, and less if you're smaller. Dropping faster can cost muscle and energy." });
  else if (trend !== null && kg) {
    const flat = Math.abs(trend) < kg * 0.0015, move = `${showWeight(Math.round(Math.abs(trend) * 100) / 100, d.unit)} a week`;
    if (d.goal === "muscle" && trend <= 0) out.push({ id: "pace", good: false, title: "Your weight isn't going up yet", text: "That's fine if your lifts are improving. If they're stuck too, try one extra snack a day.", why: "From the weigh-ins you logged in the last 4 weeks. Muscle is easier to build with a little extra food." });
    else out.push({ id: "pace", good: true, title: flat ? "Your weight is steady" : `Weight ${trend > 0 ? "up" : "down"} about ${move}`, text: d.goal === "lose" && flat ? "Weight goes up and down for lots of reasons, so give it a few weeks. Your measurements and strength count too." : d.goal === "maintain" && !flat ? "A small drift is normal. No need to react to one week." : "Right on track.", why: "From the weigh-ins you logged in the last 4 weeks." });
  }
  const days = foodDays(d.diary, addDays(d.today, -14), addDays(d.today, -1), "protein"), avg = mean(days.map((x) => x.value));
  if (d.protein && days.length >= 3 && avg !== null) out.push(avg >= d.protein * 0.9
    ? { id: "protein", good: true, title: "Protein looks good", text: `About ${num(avg)} g on the days you logged.`, why: `Your target is ${num(d.protein)} g.` }
    : { id: "protein", good: false, title: "A little more protein", text: `You average about ${num(avg)} g on the days you logged. Greek yogurt, eggs, chicken, tofu or beans are easy adds.`, why: `Your target is ${num(d.protein)} g. Days with unlogged food count as lower than they really were.`, to: "/nutrition/ideas", toLabel: "See meal ideas" });
  else out.push({ id: "protein", good: true, title: "Protein with every meal", text: "Aim for a palm-size piece of meat or fish, or a good scoop of yogurt, tofu, eggs or beans each time.", why: "Protein spread over the day helps your muscles recover, and it keeps you full.", to: "/nutrition/ideas", toLabel: "See meal ideas" });
  if (d.goal === "lose") out.push({ id: "full", good: true, title: "Eat meals that fill you up", text: "Half a plate of vegetables or fruit, some protein, some carbs. Don't skip meals to make a number.", why: "Fibre and protein keep you full longer, and regular meals make it easier to stick with." });
  if (d.goal === "muscle") out.push({ id: "carbs", good: true, title: "Carbs are on your side", text: "Rice, oats, potatoes, pasta and fruit give you energy to train hard. Have some in the few hours before a workout.", why: "Hard sets run mostly on carbs." });
  if (d.goal === "maintain") out.push({ id: "regular", good: true, title: "Keep it regular", text: "Similar meal times and a few favourite meals do most of the work.", why: "A steady routine is easier to keep than strict rules." });
  return out;
}
/** Which example program fits the goal. The order matches EXAMPLES in workouts/actions.ts. */
export const GOAL_PROGRAM: Record<GoalKind, { index: number; why: string }> = {
  lose: { index: 1, why: "Three full body days keep your strength and leave energy for walks." },
  maintain: { index: 1, why: "Three days cover every muscle, with lots of free time left." },
  muscle: { index: 0, why: "Four days fit in more sets for each muscle, twice a week." },
};
