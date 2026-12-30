/**
 * The coach's brain. Every rule here is plain arithmetic on workouts you really logged.
 * A rule returns what it noticed plus the exact numbers behind it, or nothing at all when there is not enough data.
 * This file knows nothing about screens, and it never changes a workout or program.
 */
import type { Insight, Metric, MobilitySession, Program, Session } from "@/types/schema";
import { addDays, daysBetween, shortDay, weekStart } from "@/utils/dates";
import { mean, num, plural, showVolume, showWeight, sum, type Unit } from "@/utils/misc";
import { droppingFast, latestWeight, weightTrend } from "../goals/logic";
import { exerciseHistory, findRecords, programWeek, sessionVolume, type HistoryPoint } from "../workouts/logic";

export interface CoachData { sessions: Session[]; programs: Program[]; mobility: MobilitySession[]; today: string; now: number; unit: Unit; stallWeeks: number; metrics?: Metric[] }
export type Finding = Omit<Insight, "status" | "createdAt">;

const setsText = (h: HistoryPoint, unit: Unit) =>
  h.sets.map((s) => (h.tracking === "time" ? `${s.reps} sec` : s.weight ? `${showWeight(s.weight, unit)} × ${s.reps}` : `${s.reps} reps`)).join(", ");
const inWindow = (sessions: Session[], from: string, to: string) => sessions.filter((s) => s.date >= from && s.date <= to);

export function analyse(data: CoachData): Finding[] {
  const sessions = data.sessions.filter((s) => s.status === "done" && s.date <= data.today).sort((a, b) => a.startedAt - b.startedAt);
  const care = fastDrop(data);
  if (!sessions.length) return care ? [care] : [];
  const d = { ...data, sessions };
  const names = new Map<string, string>();
  for (const s of sessions) for (const e of s.exercises) names.set(e.exerciseId, e.name);

  const out: (Finding | null)[] = [];
  for (const [id, name] of names) {
    const history = exerciseHistory(sessions, id);
    const progress = topOfRange(id, name, history, d);
    out.push(progress);
    if (!progress) out.push(plateau(id, name, history, d));
  }
  out.push(care, records(d), lighterWeek(d), blockReview(d), volumeChange(d), bestWeek(d), frequencyChange(d), manyDaysInARow(d), shortSessions(d));
  return out.filter((x): x is Finding => x !== null).sort((a, b) => b.priority - a.priority);
}

/** Weight going down faster than about 1% a week, from your own weigh-ins. Shown whatever the goal is. */
function fastDrop({ metrics = [], today, unit }: CoachData): Finding | null {
  const trend = weightTrend(metrics, today), kg = latestWeight(metrics);
  if (!droppingFast(trend, kg)) return null;
  return {
    id: `fastdrop:${weekStart(today)}`, rule: "fastdrop", kind: "recommendation", mood: "care", priority: 95,
    title: "A little check-in",
    message: "Your weight has been going down quite fast. Eating a bit more will help you feel good and keep your strength. If you're not trying to lose weight, please talk to a doctor.",
    why: "Losing about 1 to 2 pounds (0.5 to 1 kg) a week at most is the usual guidance, and less if you're smaller. Going faster can cost muscle and energy.",
    evidence: [{ label: "Change over the last 4 weeks", value: `about ${showWeight(Math.round(-trend! * 10) / 10, unit)} down a week` }, { label: "Latest weigh-in", value: showWeight(Math.round(kg! * 10) / 10, unit) }],
    link: "/goal", linkLabel: "Look at my goal", acceptLabel: "Okay, thanks",
  };
}

/** All planned sets at the top of the rep range, at the same weight, two sessions running. */
function topOfRange(id: string, name: string, h: HistoryPoint[], { today, unit }: CoachData): Finding | null {
  if (h.length < 2) return null;
  const last = h.slice(-2);
  if (daysBetween(last[1].date, today) > 21) return null;
  const full = last.every((p) => p.target.repMax > 0 && p.sets.length >= p.target.sets && p.sets.every((s) => (s.reps ?? 0) >= p.target.repMax));
  if (!full) return null;
  const weights = last.flatMap((p) => p.sets.map((s) => s.weight ?? 0));
  if (Math.max(...weights) - Math.min(...weights) > 0.01) return null;
  const { repMax, sets } = last[1].target;
  const timed = last[1].tracking === "time";
  const loaded = weights[0] > 0;
  return {
    id: `top:${id}:${last[1].sessionId}`, rule: "top", kind: "recommendation", exerciseId: id, mood: "happy", priority: 80,
    title: "Ready for a bit more?",
    message: `You hit ${repMax} ${timed ? "seconds" : "reps"} on all ${sets} sets of ${name} in your last two sessions. That is the top of your range. ${loaded ? "Want to try a little more weight next time?" : timed ? "Want to try holding a little longer, or a harder version?" : "Want to try more reps, or a harder version?"}`,
    why: `When every set reaches the top of the range twice in a row, the weight has probably become comfortable. A small step up keeps you progressing. If anything hurts, or the last sets already felt very hard, stay where you are.`,
    evidence: last.map((p) => ({ label: shortDay(p.date), value: setsText(p, unit) })),
    link: `/workouts/exercise/${id}`, linkLabel: "See history", acceptLabel: "Remind me next time",
  };
}

/** Best performance has not moved over the chosen number of weeks. */
function plateau(id: string, name: string, h: HistoryPoint[], { today, unit, stallWeeks }: CoachData): Finding | null {
  const from = addDays(today, -stallWeeks * 7);
  const recent = h.filter((p) => p.date >= from);
  if (recent.length < 4 || daysBetween(recent[0].date, recent[recent.length - 1].date) < (stallWeeks - 1) * 7 - 2) return null;
  const score = (p: HistoryPoint) => (p.topWeight > 0 ? p.best1RM ?? p.topWeight : p.topReps);
  const half = Math.ceil(recent.length / 2);
  const early = Math.max(...recent.slice(0, half).map(score));
  const late = Math.max(...recent.slice(half).map(score));
  // Flat means within 2 percent, and total work has not grown either.
  const volumeEarly = mean(recent.slice(0, half).map((p) => p.volume)) ?? 0;
  const volumeLate = mean(recent.slice(half).map((p) => p.volume)) ?? 0;
  if (Math.abs(late - early) > early * 0.02 || volumeLate > volumeEarly * 1.05) return null;
  return {
    id: `plateau:${id}:${weekStart(today)}`, rule: "plateau", kind: "recommendation", exerciseId: id, mood: "think", priority: 60,
    title: "Holding steady",
    message: `Your ${name} has stayed about the same for ${stallWeeks} weeks. Want to look at your sets, rest days or how you add weight?`,
    why: `Your best set in the first half of this stretch and in the second half are within 2 percent of each other, and your total work has not grown. This is normal and happens to everyone. Common things to review are sleep and rest, number of sets, or a different rep range.`,
    evidence: recent.slice(-5).map((p) => ({ label: shortDay(p.date), value: setsText(p, unit) })),
    link: `/workouts/exercise/${id}`, linkLabel: "Review exercise", acceptLabel: "I'll review it",
  };
}

function records({ sessions, unit, today }: CoachData): Finding | null {
  const last = sessions[sessions.length - 1];
  if (daysBetween(last.date, today) > 3) return null;
  const prs = findRecords(last, sessions);
  if (!prs.length) return null;
  const say = (p: (typeof prs)[number], v: number) => (p.kind === "time" ? `${v} sec` : p.kind === "reps" ? `${plural(v, "rep")}${p.weight ? ` at ${showWeight(p.weight, unit)}` : ""}` : `${showWeight(Math.round(v * 10) / 10, unit)}${p.kind === "strength" ? " estimated max" : ""}`);
  return {
    id: `pr:${last.id}`, rule: "pr", kind: "observation", mood: "cheer", priority: 70,
    title: prs.length === 1 ? "New personal record!" : `${prs.length} new personal records!`,
    message: `In ${last.name} you set a new best on ${prs.slice(0, 3).map((p) => p.name).join(", ")}${prs.length > 3 ? " and more" : ""}. Nice work!`,
    why: "These are your best recorded results compared with every earlier session you logged. Estimated max uses weight × (1 + reps ÷ 30).",
    evidence: prs.map((p) => ({ label: p.name, value: `${say(p, p.value)} (before: ${say(p, p.previous)})` })),
    link: `/workouts/summary/${last.id}`, linkLabel: "See workout",
  };
}

/** Work is up a lot while performance dips on at least two exercises. */
function lighterWeek({ sessions, today, unit }: CoachData): Finding | null {
  const recent = inWindow(sessions, addDays(today, -6), today);
  const before = inWindow(sessions, addDays(today, -34), addDays(today, -7));
  if (recent.length < 2 || before.length < 6) return null;
  const weeksBefore = new Set(before.map((s) => weekStart(s.date))).size;
  if (weeksBefore < 3) return null;
  const now = sum(recent.map(sessionVolume));
  const usual = sum(before.map(sessionVolume)) / 4;
  if (usual <= 0 || now < usual * 1.2) return null;
  const dips: { name: string; now: number; before: number }[] = [];
  for (const id of new Set(recent.flatMap((s) => s.exercises.map((e) => e.exerciseId)))) {
    const a = exerciseHistory(recent, id).map((p) => p.best1RM ?? 0);
    const b = exerciseHistory(before, id).slice(-4).map((p) => p.best1RM ?? 0);
    const bestNow = Math.max(0, ...a);
    const bestBefore = Math.max(0, ...b);
    if (bestNow && b.length >= 2 && bestNow < bestBefore * 0.97) dips.push({ name: recent.flatMap((s) => s.exercises).find((e) => e.exerciseId === id)!.name, now: bestNow, before: bestBefore });
  }
  if (dips.length < 2) return null;
  return {
    id: `deload:${weekStart(today)}`, rule: "deload", kind: "recommendation", mood: "care", priority: 85,
    title: "Fancy a lighter week?",
    message: "Your training volume is higher than usual and a few lifts have dipped. Would you like to consider a lighter recovery week?",
    why: "When work goes up and performance goes down together, extra rest often helps. A lighter week usually means fewer sets or lighter weights. This is only a suggestion about training load, not medical advice.",
    evidence: [
      { label: "Last 7 days", value: showVolume(now, unit) }, { label: "Usual week before that", value: showVolume(usual, unit) },
      ...dips.slice(0, 3).map((x) => ({ label: `${x.name}, estimated max`, value: `${showWeight(Math.round(x.now), unit)} (was ${showWeight(Math.round(x.before), unit)})` })),
    ],
    link: "/workouts", linkLabel: "Open my plan", acceptLabel: "I'll go lighter",
  };
}

/** The program is ending, or many steady weeks went by. */
function blockReview({ sessions, programs, today }: CoachData): Finding | null {
  const active = programs.find((p) => p.status === "active");
  if (active) {
    const week = programWeek(active, today);
    if (week >= active.weeks) {
      const done = sessions.filter((s) => s.programId === active.id && s.startedAt >= (active.restartedAt ?? 0)).length;
      if (done < 3) return null;
      return {
        id: `block:${active.id}${active.restartedAt ? `:${active.restartedAt}` : ""}`, rule: "block", kind: "recommendation", mood: "happy", priority: 75,
        title: week > active.weeks ? "Program complete" : "Last week of your program",
        message: `You have logged ${plural(done, "workout")} in ${active.name}. It might be a good time to look back and plan your next phase.`,
        why: "Training in blocks, with a review in between, helps you choose what to change next: exercises, rep ranges or number of days.",
        evidence: [{ label: "Program length", value: plural(active.weeks, "week") }, { label: "Current week", value: num(week) }, { label: "Workouts logged", value: num(done) }],
        link: `/workouts/program/${active.id}`, linkLabel: "Open program", acceptLabel: "I'll plan it",
      };
    }
  }
  let streak = 0;
  let start = addDays(weekStart(today), -7);
  while (sessions.filter((s) => weekStart(s.date) === start).length >= 2) { streak++; start = addDays(start, -7); }
  if (streak < 8 || active) return null;
  return {
    id: `block:streak:${Math.floor(streak / 4)}:${addDays(start, 7)}`, rule: "block", kind: "recommendation", mood: "think", priority: 55,
    title: "Time to review your plan?",
    message: `You have trained at least twice a week for ${streak} weeks in a row. It might be worth reviewing your training and planning your next phase.`,
    why: "After about two months of steady training, many people benefit from changing rep ranges or exercises, or taking an easier week.",
    evidence: [{ label: "Steady weeks in a row", value: num(streak) }], link: "/workouts", linkLabel: "Open my plan", acceptLabel: "I'll review it",
  };
}

function volumeChange({ sessions, today, unit }: CoachData): Finding | null {
  const now = inWindow(sessions, addDays(today, -27), today);
  const before = inWindow(sessions, addDays(today, -55), addDays(today, -28));
  // The earlier period must be fully covered by your history, or the comparison would be unfair.
  if (now.length < 3 || before.length < 3 || sessions[0].date > addDays(today, -49)) return null;
  const a = sum(now.map(sessionVolume));
  const b = sum(before.map(sessionVolume));
  if (b <= 0 || Math.abs(a - b) / b < 0.1) return null;
  const pct = Math.round((Math.abs(a - b) / b) * 100);
  const up = a > b;
  return {
    id: `volume:${weekStart(today)}`, rule: "volume", kind: "observation", mood: up ? "happy" : "rest", priority: up ? 45 : 30,
    title: up ? "Your training volume is up" : "Your training volume is lower",
    message: up ? `You lifted ${pct}% more in total over the last 4 weeks than in the 4 weeks before. Nice work!` : `You lifted ${pct}% less in total over the last 4 weeks than in the 4 weeks before. Easier stretches are a normal part of training.`,
    why: "Total volume is weight × reps added up over every completed set.",
    evidence: [{ label: "Last 4 weeks", value: `${showVolume(a, unit)} in ${plural(now.length, "workout")}` }, { label: "4 weeks before", value: `${showVolume(b, unit)} in ${plural(before.length, "workout")}` }],
    link: "/progress", linkLabel: "See progress",
  };
}

function bestWeek({ sessions, today }: CoachData): Finding | null {
  const start = weekStart(today);
  const count = (w: string) => sessions.filter((s) => weekStart(s.date) === w).length;
  const now = count(start);
  const earlier = [1, 2, 3, 4].map((i) => ({ week: addDays(start, -7 * i), n: count(addDays(start, -7 * i)) }));
  if (now < 2 || sessions[0].date >= start || earlier.some((e) => e.n >= now)) return null;
  return {
    id: `week:${start}:${now}`, rule: "week", kind: "observation", mood: "cheer", priority: 50,
    title: "Most consistent week lately",
    message: `You have completed ${now} workouts this week. That is more than in any of the last four weeks!`,
    why: "This compares the number of finished workouts in each week, Monday to Sunday.",
    evidence: [{ label: "This week", value: num(now) }, ...earlier.filter((e) => addDays(e.week, 6) >= sessions[0].date).map((e) => ({ label: `Week of ${shortDay(e.week)}`, value: num(e.n) }))],
    link: "/progress", linkLabel: "See progress",
  };
}

function frequencyChange({ sessions, today }: CoachData): Finding | null {
  if (sessions[0].date > addDays(today, -55)) return null;
  const now = inWindow(sessions, addDays(today, -27), today).length;
  const before = inWindow(sessions, addDays(today, -55), addDays(today, -28)).length;
  if (before < 4 || now > before * 0.6) return null;
  return {
    id: `freq:${weekStart(today)}`, rule: "freq", kind: "recommendation", mood: "care", priority: 40,
    title: "Fewer workouts lately",
    message: "You have trained less often than the month before. If life is busy, a shorter plan with fewer days may fit better right now.",
    why: "A plan that fits your week is easier to keep than a perfect one. There is nothing to catch up on.",
    evidence: [{ label: "Last 4 weeks", value: plural(now, "workout") }, { label: "4 weeks before", value: plural(before, "workout") }],
    link: "/workouts", linkLabel: "Adjust my plan", acceptLabel: "I'll adjust it",
  };
}

function manyDaysInARow({ sessions, today }: CoachData): Finding | null {
  const days = new Set(sessions.map((s) => s.date));
  let day = days.has(today) ? today : addDays(today, -1);
  const last = day;
  let n = 0;
  while (days.has(day)) { n++; day = addDays(day, -1); }
  if (n < 6) return null;
  return {
    id: `row:${last}`, rule: "row", kind: "recommendation", mood: "rest", priority: 65,
    title: "Rest counts too",
    message: `You have trained ${n} days in a row. A rest day is part of the plan, and your streak is safe.`,
    why: "Muscles recover and get stronger between sessions. A day off, or some gentle mobility, is a good choice.",
    evidence: [{ label: "Days in a row", value: num(n) }], link: "/mobility", linkLabel: "Gentle mobility", acceptLabel: "Good idea",
  };
}

function shortSessions({ sessions, today }: CoachData): Finding | null {
  const last = sessions.filter((s) => s.templateId && s.date >= addDays(today, -21)).slice(-3);
  if (last.length < 3) return null;
  const rows = last.map((s) => ({ s, planned: s.plannedSets ?? sum(s.exercises.map((e) => e.target.sets)), done: sum(s.exercises.map((e) => e.sets.filter((x) => x.done && !x.warmup).length)) }));
  if (rows.filter((r) => r.planned > 0 && r.done / r.planned < 0.7).length < 2) return null;
  return {
    id: `short:${last[2].id}`, rule: "short", kind: "recommendation", mood: "think", priority: 42,
    title: "Is this workout too long?",
    message: "You finished less than 70% of the planned sets in most of your recent workouts. Would a shorter version suit you better?",
    why: "Doing a shorter plan fully is often more satisfying than cutting a long one short.",
    evidence: rows.map((r) => ({ label: `${r.s.name}, ${shortDay(r.s.date)}`, value: `${r.done} of ${r.planned} sets` })),
    link: "/workouts/templates", linkLabel: "Edit workouts", acceptLabel: "I'll shorten it",
  };
}
