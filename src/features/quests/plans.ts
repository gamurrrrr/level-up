/**
 * The Side Quests that come with the app. To add another one, add an entry to QUESTS: the screens build themselves from it.
 * A quest has stages, a stage has weeks, and a week has sessions. "w" is the week inside the stage, starting at 0,
 * so a stage can grow a little each week without writing every week out by hand.
 */
import type { IconName } from "@/pixel/sprites";

/** Seconds are per side for one-sided moves. */
export type FlowItem = [exerciseId: string, seconds: number, note?: string];
export type SetItem = [exerciseId: string, sets: number, min: number, max: number, restSec: number, note?: string];
export type QuestSession = { name: string; optional?: boolean } & (
  | { kind: "flow"; items: FlowItem[] } // follow along with a timer
  | { kind: "run"; items: FlowItem[] } // walk and run intervals, no pause between parts
  | { kind: "sets"; items: SetItem[] } // logged like a workout
  | { kind: "workout"; refId: string } | { kind: "routine"; refId: string }); // your own, used by quests you make
export interface Stage { name: string; weeks: number; aim: string; ready: string[]; sessions: (w: number) => QuestSession[] }
export interface Check { label: string; unit: "reps" | "seconds" | "minutes" | "cm" | "weight" | "of 10" | ""; better: "up" | "down"; how: string }
export interface QuestDef {
  id: string; name: string; icon: IconName; goal: string; about: string; needs: string; perWeek: string; days: number[];
  careful?: string; check?: Check; stages: Stage[]; source?: string; own?: boolean;
}
export const SAFE = "Working hard is fine. Pain is not. Stop if something hurts, and check with a doctor or physio if it keeps hurting or you have an injury.";

const pick = (w: number, ...xs: number[]) => xs[Math.min(w, xs.length - 1)];
const REST: FlowItem = ["m-child", 30, "Rest here and breathe."];

// ---------- Pilates Studio ----------
const pilates: QuestDef = {
  id: "pilates", name: "Pilates Studio", icon: "mat", goal: "Flow through a full mat pilates class with control",
  about: "Three short classes a week on your mat. You learn the basics first, then the classic beginner moves, then put them together into one smooth class.",
  needs: "A mat. That's it!", perWeek: "3 classes a week, about 10 to 20 min", days: [0, 2, 4],
  careful: "If you are pregnant, had a baby recently, or have a back, neck or bone condition, ask a professional which moves suit you first.",
  check: { label: "Slow roll-ups in a row", unit: "reps", better: "up", how: "Lie long, roll up to sitting and back down without jerking or using your hands. Count only the smooth ones. Zero is a normal place to start." },
  source: "Follows the usual beginner to intermediate order of classic mat pilates.",
  stages: [
    { name: "Find your centre", weeks: 2, aim: "Learn to breathe, keep your back still and move slowly.", ready: ["Toe taps feel steady, with your back quiet", "You can breathe the whole time"],
      sessions: (w) => { const s = pick(w, 50, 55); return [
        { name: "Core basics", kind: "flow", items: [["m-breath", 60], ["m-cat-cow", s], ["m-toe-tap", s], ["m-glute-bridge", s, "Peel up slowly, bone by bone."], ["m-half-roll", s], ["m-toe-tap", s], ["m-bird-dog", s], ["m-cobra", 30], REST] },
        { name: "Hips and legs", kind: "flow", items: [["m-breath", 60], ["m-glute-bridge", s], ["m-clam", s], ["m-side-kick", s], ["m-leg-circle", s, "Tiny circles are perfect."], ["m-bird-dog", s], ["m-mermaid", 30], REST] },
        { name: "Stretch and lengthen", kind: "flow", items: [["m-breath", 60], ["m-cat-cow", s], ["m-spine-stretch", s], ["m-half-roll", s], ["m-swimming", 30], REST, ["m-mermaid", 40], ["m-seated-fold", s]] },
      ]; } },
    { name: "Classic beginner class", weeks: 3, aim: "Meet the famous moves, like the hundred and rolling like a ball.", ready: ["You can do most of the hundred without neck strain", "Half roll-backs feel smooth"],
      sessions: (w) => { const s = pick(w, 50, 55, 60); return [
        { name: "Classic core", kind: "flow", items: [["m-breath", 45], ["m-hundred", 60, "Head down is always allowed."], ["m-half-roll", s], ["m-leg-circle", s], ["m-roll-ball", s], ["m-single-leg", s], ["m-spine-stretch", s], ["m-cobra", 30], REST] },
        { name: "Side body and seat", kind: "flow", items: [["m-breath", 45], ["m-glute-bridge", s], ["m-hundred", 60], ["m-side-kick", s], ["m-clam", s], ["m-swimming", s], REST, ["m-mermaid", 40]] },
        { name: "Full class", kind: "flow", items: [["m-breath", 45], ["m-hundred", 60], ["m-half-roll", s], ["m-glute-bridge", s], ["m-leg-circle", s], ["m-roll-ball", s], ["m-single-leg", s], ["m-spine-stretch", s], ["m-side-kick", s], ["m-swimming", s], REST, ["m-mermaid", 40]] },
      ]; } },
    { name: "Strong and smooth", weeks: 3, aim: "Add roll-ups, double leg stretch and criss-cross.", ready: ["Double leg stretch with your back staying down", "At least a couple of smooth roll-ups, bent knees are fine"],
      sessions: (w) => { const s = pick(w, 50, 55, 60); return [
        { name: "Core power", kind: "flow", items: [["m-breath", 30], ["m-hundred", 75], ["m-roll-up", s], ["m-leg-circle", s], ["m-roll-ball", s], ["m-single-leg", s], ["m-double-leg", s], ["m-criss-cross", 30], ["m-spine-stretch", s], ["m-cobra", 30], REST] },
        { name: "Back and hips", kind: "flow", items: [["m-cat-cow", 45], ["m-glute-bridge", s], ["m-side-kick", s], ["m-clam", s], ["m-swimming", s], REST, ["m-leg-pull", 25], ["m-bird-dog", s], ["m-mermaid", 40]] },
        { name: "Full class", kind: "flow", items: [["m-breath", 30], ["m-hundred", 75], ["m-roll-up", s], ["m-leg-circle", s], ["m-roll-ball", s], ["m-single-leg", s], ["m-double-leg", s], ["m-spine-stretch", s], ["m-saw", s], ["m-cobra", 30], ["m-side-kick", s], ["m-swimming", s], REST] },
      ]; } },
    { name: "Studio flow", weeks: 2, aim: "One flowing class, with a playful try at the teaser.", ready: ["You finished a full class and could have a chat afterwards!"],
      sessions: (w) => { const s = pick(w, 55, 60); return [
        { name: "Teaser club", kind: "flow", items: [["m-breath", 30], ["m-hundred", 90], ["m-roll-up", s], ["m-single-leg", s], ["m-double-leg", s], ["m-criss-cross", 40], ["m-teaser", 40], ["m-spine-stretch", s], ["m-cobra", 30], REST] },
        { name: "Long and strong", kind: "flow", items: [["m-cat-cow", 45], ["m-glute-bridge", s], ["m-leg-circle", s], ["m-side-kick", s], ["m-clam", s], ["m-swimming", s], REST, ["m-leg-pull", 30], ["m-saw", s], ["m-mermaid", 45]] },
        { name: "The full studio class", kind: "flow", items: [["m-breath", 30], ["m-hundred", 90], ["m-roll-up", s], ["m-leg-circle", s], ["m-roll-ball", s], ["m-single-leg", s], ["m-double-leg", s], ["m-criss-cross", 40], ["m-spine-stretch", s], ["m-saw", s], ["m-swimming", s], REST, ["m-side-kick", s], ["m-teaser", 40], ["m-mermaid", 45]] },
      ]; } },
  ],
};

// ---------- Pull-Up Journey ----------
const pullup: QuestDef = {
  id: "pullup", name: "Pull-Up Journey", icon: "bar", goal: "Do your first full pull-up",
  about: "You build grip first, then back strength, then learn to lower yourself slowly. A first pull-up often takes longer than 12 weeks, so repeating weeks is part of the plan, not a step back.",
  needs: "A sturdy pull-up bar, a step or box, and a band or an assisted pull-up machine. A gym has all of this.", perWeek: "2 sessions a week, plus 1 optional", days: [0, 3, 5],
  careful: "If you have a shoulder, elbow or wrist problem, ask a physio before hanging or doing slow lowers.",
  check: { label: "Longest dead hang", unit: "seconds", better: "up", how: "Hang with straight arms from a step, with a calm breath. Stop the clock when your grip starts to slip, then step down." },
  source: "Uses the common order: hang, row, assisted reps, slow lowers, then the full rep.",
  stages: [
    { name: "Hang around", weeks: 3, aim: "Get comfortable on the bar and wake up your back.", ready: ["Three dead hangs of about 30 seconds", "3 sets of 8 slow shoulder blade pull-ups"],
      sessions: (w) => { const lo = pick(w, 10, 15, 20), hi = pick(w, 20, 30, 40); return [
        { name: "Bar time", kind: "sets", items: [["dead-hang", 3, lo, hi, 75], ["scap-pull-up", 3, 5, 8, 75], ["inverted-row", 3, 6, 10, 90, "Raise the bar to make it easier."], ["hollow-hold", 3, 10, 20, 45, "Bend your knees if you need to."]] },
        { name: "Back builder", kind: "sets", items: [["lat-pulldown", 3, 8, 12, 90], ["db-row", 3, 8, 12, 75, "Count one side, then do the same on the other."], ["db-curl", 2, 10, 12, 60], ["dead-hang", 2, lo, hi, 60]] },
        { name: "Easy extra", kind: "sets", optional: true, items: [["scap-pull-up", 2, 5, 8, 60], ["face-pull", 2, 12, 15, 60], ["dead-bug", 2, 8, 12, 45]] },
      ]; } },
    { name: "Helped pull-ups", weeks: 3, aim: "Practise the whole movement with a band or the machine taking some weight.", ready: ["3 sets of 8 helped pull-ups with straight arms at the bottom", "A 10 second hold with your chin over the bar"],
      sessions: (w) => [
        { name: "Pull practice", kind: "sets", items: [["scap-pull-up", 2, 6, 10, 60], ["band-pull-up", pick(w, 3, 3, 4), 5, 8, 120, "Swap to the assisted machine if your gym has one."], ["top-hold", 3, 5, 10, 90], ["inverted-row", 3, 8, 12, 90]] },
        { name: "Back builder", kind: "sets", items: [["lat-pulldown", 3, 8, 10, 90], ["db-row", 3, 8, 12, 75], ["hollow-hold", 3, 15, 30, 45], ["hammer-curl", 2, 10, 12, 60]] },
        { name: "Easy extra", kind: "sets", optional: true, items: [["dead-hang", 3, 20, 40, 60], ["face-pull", 2, 12, 15, 60], ["plank", 2, 20, 40, 45]] },
      ] },
    { name: "Slow lowers", weeks: 3, aim: "Own the way down. This is where a lot of pull-up strength comes from.", ready: ["3 sets of 3 slow lowers, each about 5 seconds", "Helped pull-ups with much less help than before"],
      sessions: (w) => [
        { name: "Slow lowers", kind: "sets", items: [["scap-pull-up", 2, 6, 10, 60], ["negative-pull-up", pick(w, 2, 3, 3), pick(w, 2, 2, 3), pick(w, 3, 3, 5), 150, "Aim for 3 to 5 seconds each. Stop when you cannot control it."], ["inverted-row", 3, 8, 12, 90], ["hollow-hold", 3, 20, 30, 45]] },
        { name: "Helped pull-ups", kind: "sets", items: [["band-pull-up", 3, 5, 8, 120, "Try a little less help than last stage."], ["top-hold", 3, 8, 15, 90], ["db-row", 3, 8, 12, 75], ["hammer-curl", 2, 8, 12, 60]] },
        { name: "Easy extra", kind: "sets", optional: true, items: [["dead-hang", 2, 20, 40, 60], ["face-pull", 2, 12, 15, 60], ["dead-bug", 2, 8, 12, 45]] },
      ] },
    { name: "First rep club", weeks: 3, aim: "Try the real thing while you are fresh, then keep building.", ready: ["One pull-up from straight arms to chin over the bar!"],
      sessions: () => [
        { name: "Pull-up attempts", kind: "sets", items: [["scap-pull-up", 2, 5, 8, 60], ["pull-up", 3, 1, 2, 180, "One good try per set. If it stops halfway, that still counts as practice. Untick or delete the sets you skip."], ["negative-pull-up", 3, 2, 3, 150], ["inverted-row", 2, 8, 12, 90]] },
        { name: "Helped pull-ups", kind: "sets", items: [["band-pull-up", 4, 3, 6, 120, "Use the lightest help that still gives clean reps."], ["lat-pulldown", 3, 6, 10, 90], ["db-row", 3, 8, 10, 75], ["hollow-hold", 2, 20, 40, 45]] },
        { name: "Easy extra", kind: "sets", optional: true, items: [["dead-hang", 2, 20, 40, 60], ["chin-up", 2, 1, 2, 150, "Palms facing you. Many people get this one first."], ["face-pull", 2, 12, 15, 60]] },
      ] },
  ],
};

// ---------- Road to the Splits ----------
const WARM: FlowItem[] = [["m-march", 180, "Get warm first. Stretching cold muscles deeply is a bad deal."], ["m-leg-swing", 30], ["m-worlds-greatest", 30]];
const splits: QuestDef = {
  id: "splits", name: "Road to the Splits", icon: "split", goal: "Slide toward a front split, safely",
  about: "Gentle, regular stretching for your hamstrings and hip flexors, with some strength so the new range feels stable. Splits can take months or longer, and hip shape differs from person to person, so follow your own measurements.",
  needs: "A mat, a cushion, and two books, yoga blocks or steady chairs.", perWeek: "3 sessions a week, plus 1 optional", days: [0, 2, 4, 6],
  careful: "Never bounce or force it, and don't let anyone push you down. If you have a hip, hamstring, knee or back problem, or very bendy joints, ask a physio first.",
  check: { label: "Hips to floor in your front split", unit: "cm", better: "down", how: "Warm up, hold yourself on books or chairs, and stop at a mild stretch. Measure or guess the gap under you. Use the same side each time." },
  source: "Built on common stretching advice: 2 to 3 or more days a week, warm muscles, about a minute or more per muscle.",
  stages: [
    { name: "Loosen up", weeks: 3, aim: "Build the habit with short, easy holds.", ready: ["Half split feels like a mild stretch, not a fight", "You are rarely sore the next day"],
      sessions: (w) => { const s = pick(w, 30, 35, 40); return [
        { name: "Hamstrings", kind: "flow", items: [...WARM, ["m-half-split", s], ["m-seated-fold", s], ["m-half-split", s, "Second round. Breathe out as you sink."], ["m-leg-raise", 30], REST] },
        { name: "Hip flexors", kind: "flow", items: [...WARM, ["m-hip-flexor", s, "Tuck your hips under before you lean."], ["m-lizard", s], ["m-hip-flexor", s, "Second round."], ["m-glute-bridge", 40, "Strength for the front of your hips."], REST] },
        { name: "Both together", kind: "flow", items: [...WARM, ["m-hip-flexor", s], ["m-half-split", s], ["m-pigeon", s], ["m-seated-fold", s], REST] },
        { name: "Easy extra", kind: "flow", optional: true, items: [["m-cat-cow", 45], ["m-butterfly", 45], ["m-figure-four", 40], ["m-seated-fold", 40], ["m-child", 45]] },
      ]; } },
    { name: "Longer holds", weeks: 4, aim: "Stay longer and add squeeze-and-relax.", ready: ["45 second holds with calm breathing", "Your check-in number is slowly moving, or your stretch feels easier"],
      sessions: (w) => { const s = pick(w, 40, 45, 45, 50); const squeeze = "Press your front heel into the floor for 5 seconds, relax, then sink a tiny bit. Repeat."; return [
        { name: "Hamstrings", kind: "flow", items: [...WARM, ["m-half-split", s], ["m-half-split", s, squeeze], ["m-seated-fold", s], ["m-leg-raise", 40], REST] },
        { name: "Hip flexors", kind: "flow", items: [...WARM, ["m-hip-flexor", s], ["m-lizard", s], ["m-hip-flexor", s, "Squeeze the back glute for 5 seconds, relax, then sink a tiny bit. Repeat."], ["m-glute-bridge", 45], REST] },
        { name: "First split practice", kind: "flow", items: [...WARM, ["m-hip-flexor", s], ["m-half-split", s], ["m-front-split", 30, "Hands on books or chairs. Stop well before your limit."], ["m-pigeon", s], REST] },
        { name: "Easy extra", kind: "flow", optional: true, items: [["m-cat-cow", 45], ["m-butterfly", 45], ["m-figure-four", 40], ["m-down-dog", 40], ["m-child", 45]] },
      ]; } },
    { name: "Split practice", weeks: 5, aim: "Spend calm time in a supported split, twice a week.", ready: ["Your hips stay facing forward", "You can slide in and out with control", "Down on the floor, or lower than when you began. Both are wins"],
      sessions: (w) => { const s = pick(w, 45, 45, 50, 50, 60), f = pick(w, 30, 35, 40, 45, 45); return [
        { name: "Split day", kind: "flow", items: [...WARM, ["m-hip-flexor", s], ["m-half-split", s], ["m-front-split", f], ["m-front-split", f, "Second round. Press both legs into the floor for 5 seconds, relax, and sink only if it feels easy."], REST] },
        { name: "Strong and bendy", kind: "flow", items: [...WARM, ["m-leg-raise", 40], ["m-lizard", s], ["m-glute-bridge", 45], ["m-pigeon", s], ["m-seated-fold", s], REST] },
        { name: "Split day two", kind: "flow", items: [...WARM, ["m-lizard", s], ["m-half-split", s, "Press the front heel down for 5 seconds, relax, repeat."], ["m-front-split", f], ["m-figure-four", 40], REST] },
        { name: "Easy extra", kind: "flow", optional: true, items: [["m-cat-cow", 45], ["m-butterfly", 45], ["m-seated-twist", 30], ["m-seated-fold", 40], ["m-child", 45]] },
      ]; } },
  ],
};

// ---------- Push-Up Power ----------
const pushup: QuestDef = {
  id: "pushup", name: "Push-Up Power", icon: "push", goal: "Do your first full push-up from your toes",
  about: "You start with your hands up high, where push-ups are easier, and slowly bring them closer to the floor. Same movement, just harder over time.",
  needs: "A wall, a sturdy counter or bench, and a mat. Great at home.", perWeek: "3 sessions a week, about 15 min", days: [0, 2, 4],
  careful: "If your wrists get sore, hold two sturdy dumbbells or use a higher surface.",
  check: { label: "Best set of push-ups", unit: "reps", better: "up", how: "Count clean reps in one go, and write in the note which kind you did (wall, counter, knees or toes)." },
  source: "Uses the common raised-hands progression, lowering the surface over time.",
  stages: [
    { name: "High hands", weeks: 2, aim: "Learn a straight body line at the wall or a high counter.", ready: ["3 sets of 12 at the wall feels easy"],
      sessions: (w) => [
        { name: "Push basics", kind: "sets", items: [["wall-push-up", 3, 8, pick(w, 10, 12), 60], ["plank", 3, 15, 30, 45], ["glute-bridge", 2, 10, 15, 45]] },
        { name: "Counter try", kind: "sets", items: [["incline-push-up", 3, 5, 8, 75, "Use a high, steady surface like a kitchen counter."], ["dead-bug", 3, 6, 10, 45], ["wall-push-up", 1, 10, 15, 60]] },
        { name: "Push basics", kind: "sets", items: [["wall-push-up", 3, 8, pick(w, 10, 12), 60], ["side-plank", 2, 10, 20, 45, "Each side."], ["dead-bug", 2, 8, 12, 45]] },
      ] },
    { name: "Lower the surface", weeks: 3, aim: "Move from a counter to a bench or sofa-height surface.", ready: ["3 sets of 8 clean push-ups on a bench-height surface"],
      sessions: (w) => [
        { name: "Bench push", kind: "sets", items: [["incline-push-up", pick(w, 3, 4, 4), 6, 10, 75, "Pick a height where the last two reps are hard but tidy."], ["plank", 3, 20, 40, 45], ["shoulder-tap", 2, 8, 12, 60]] },
        { name: "Knee push", kind: "sets", items: [["knee-push-up", 3, 5, 8, 75], ["dead-bug", 3, 8, 12, 45], ["glute-bridge", 2, 12, 15, 45]] },
        { name: "Bench push", kind: "sets", items: [["incline-push-up", 3, 6, 10, 75], ["side-plank", 2, 15, 25, 45, "Each side."], ["shoulder-tap", 2, 8, 12, 60]] },
      ] },
    { name: "Slow lowers", weeks: 3, aim: "Lower from your toes with control, then push up from your knees.", ready: ["3 sets of 5 slow lowers of about 5 seconds"],
      sessions: (w) => [
        { name: "Slow lowers", kind: "sets", items: [["negative-push-up", 3, pick(w, 3, 3, 4), pick(w, 4, 5, 6), 90], ["incline-push-up", 2, 8, 12, 75, "Go lower than last stage if you can."], ["plank", 3, 30, 45, 45]] },
        { name: "Strong knees", kind: "sets", items: [["knee-push-up", 4, 6, 10, 75], ["shoulder-tap", 3, 10, 16, 60], ["dead-bug", 2, 10, 12, 45]] },
        { name: "Slow lowers", kind: "sets", items: [["negative-push-up", 3, 3, 5, 90], ["incline-push-up", 2, 6, 10, 75], ["side-plank", 2, 15, 30, 45, "Each side."]] },
      ] },
    { name: "Toe time", weeks: 2, aim: "Try full push-ups when you are fresh.", ready: ["One full push-up, chest close to the floor, body in a line!"],
      sessions: () => [
        { name: "Full push-ups", kind: "sets", items: [["push-up", 3, 1, 3, 120, "Even one is brilliant. Switch to a low bench if it is not there yet."], ["negative-push-up", 2, 3, 5, 90], ["plank", 2, 30, 60, 45]] },
        { name: "Low bench", kind: "sets", items: [["incline-push-up", 3, 6, 10, 90, "Lowest surface you can do cleanly."], ["shoulder-tap", 3, 10, 16, 60], ["dead-bug", 2, 10, 12, 45]] },
        { name: "Full push-ups", kind: "sets", items: [["push-up", 3, 1, 4, 120], ["knee-push-up", 2, 8, 12, 75], ["side-plank", 2, 20, 30, 45, "Each side."]] },
      ] },
  ],
};

// ---------- First 5K ----------
const W = (min: number): FlowItem => ["treadmill-walk", min * 60, "Walk"];
const R = (min: number): FlowItem => ["easy-run", min * 60, "Run, slow enough to chat"];
const run = (name: string, ...mid: FlowItem[]): QuestSession => ({ name, kind: "run", items: [["treadmill-walk", 300, "Warm-up walk"], ...mid, ["treadmill-walk", 300, "Cool-down walk"]] });
const times = (n: number, ...xs: FlowItem[]) => Array.from({ length: n }, () => xs).flat();
const three = (...mid: FlowItem[]) => [1, 2, 3].map((n) => run(`Run ${n}`, ...mid));
const RUNS: QuestSession[][] = [
  three(...times(7, R(1), W(1.5)), R(1)),
  three(...times(5, R(1.5), W(2)), R(1.5)),
  three(R(1.5), W(1.5), R(3), W(3), R(1.5), W(1.5), R(3)),
  three(R(3), W(1.5), R(5), W(2.5), R(3), W(1.5), R(5)),
  [run("Run 1", R(5), W(3), R(5), W(3), R(5)), run("Run 2", R(8), W(5), R(8)), run("Run 3", R(20))],
  [run("Run 1", R(5), W(3), R(8), W(3), R(5)), run("Run 2", R(10), W(3), R(10)), run("Run 3", R(25))],
  three(R(25)), three(R(28)), three(R(30)),
];
const first5k: QuestDef = {
  id: "first-5k", name: "First 5K", icon: "shoe", goal: "Run for 30 minutes without stopping",
  about: "Walk and run in turns, with a little more running each week. The app beeps when it is time to switch. 30 minutes may or may not be a full 5K at first, and that is fine. Distance comes later.",
  needs: "Comfy running shoes. Outdoors or a treadmill both work.", perWeek: "3 runs a week, 25 to 40 min", days: [1, 3, 5],
  careful: "Leave a rest day between runs. If you have a heart or lung condition, or get chest pain, dizziness or unusual breathlessness, stop and talk to a doctor. Outside, keep one ear free and choose well-lit places.",
  check: { label: "Longest run without walking", unit: "minutes", better: "up", how: "Write down your longest non-stop run so far. Speed does not matter." },
  source: "Run and walk times follow the NHS Couch to 5K plan. This app is not connected to the NHS.",
  stages: [
    { name: "Run a little, walk a lot", weeks: 2, aim: "Short, easy runs with walking breaks.", ready: ["You finish and feel you could do a bit more"], sessions: (w) => RUNS[w] },
    { name: "Building up", weeks: 2, aim: "Runs of 3, then 5 minutes.", ready: ["5 minutes of running at a pace where you can talk"], sessions: (w) => RUNS[2 + w] },
    { name: "The big jump", weeks: 2, aim: "Your first 20 minute run. It sounds wild now, but you build up to it.", ready: ["20 to 25 minutes without walking, however slow"], sessions: (w) => RUNS[4 + w] },
    { name: "Non-stop", weeks: 3, aim: "25, 28, then 30 minutes.", ready: ["30 minutes of running. You are a runner!"], sessions: (w) => RUNS[6 + w] },
  ],
};

// ---------- Handstand Hello ----------
const handstand: QuestDef = {
  id: "handstand", name: "Handstand Hello", icon: "hands", goal: "Hold a calm wall handstand for 30 seconds",
  about: "Wrists first, then shoulders, then going upside down bit by bit with your tummy facing the wall. Short, fresh practice beats long, tired practice.",
  needs: "A clear wall, a non-slip floor and space around you.", perWeek: "3 short sessions a week", days: [1, 3, 5],
  careful: "Skip this one, or ask a doctor first, if you are pregnant or have high blood pressure, a heart or eye condition such as glaucoma, dizziness, or a neck, shoulder or wrist problem.",
  check: { label: "Longest wall hold", unit: "seconds", better: "up", how: "Tummy to the wall. Come down while you still feel strong. Write in the note if it was the L-shape or the full handstand." },
  source: "Uses the usual order: wrist care, plank strength, wall walks, then wall holds.",
  stages: [
    { name: "Strong hands", weeks: 3, aim: "Get wrists and shoulders used to holding you.", ready: ["A 45 second plank", "10 slow shoulder taps on each side", "No wrist pain afterwards"],
      sessions: (w) => { const p = pick(w, 20, 25, 30); return [
        { name: "Wrists and planks", kind: "sets", items: [["m-wrist-rock", 2, 30, 45, 20, "Always do this first."], ["plank", 3, p, p + 15, 60], ["shoulder-tap", 3, 8, 12, 60], ["hollow-hold", 3, 10, 20, 45]] },
        { name: "Shoulders up high", kind: "sets", items: [["m-wrist-rock", 2, 30, 45, 20], ["m-down-dog", 3, 20, 40, 45, "Push the floor away."], ["pike-push-up", 3, 3, 6, 90, "A small bend is plenty."], ["dead-bug", 2, 8, 12, 45]] },
        { name: "Wrists and planks", kind: "sets", items: [["m-wrist-rock", 2, 30, 45, 20], ["shoulder-tap", 3, 8, 14, 60], ["m-down-dog", 2, 30, 45, 45], ["hollow-hold", 3, 10, 25, 45]] },
      ]; } },
    { name: "Half upside down", weeks: 3, aim: "Get used to hips over your head with the L-shape.", ready: ["Three L-shape holds of 20 to 30 seconds", "You can walk down slowly every time"],
      sessions: (w) => { const h = pick(w, 10, 15, 20); return [
        { name: "L-shape", kind: "sets", items: [["m-wrist-rock", 2, 30, 45, 20], ["wall-l-hold", 4, h, h + 10, 90], ["shoulder-tap", 3, 10, 16, 60], ["hollow-hold", 2, 20, 30, 45]] },
        { name: "Small wall walks", kind: "sets", items: [["m-wrist-rock", 2, 30, 45, 20], ["wall-walk", 3, 1, 3, 120, "Only halfway up. Practise walking down."], ["pike-push-up", 3, 4, 8, 90], ["m-down-dog", 2, 30, 45, 45]] },
        { name: "L-shape", kind: "sets", items: [["m-wrist-rock", 2, 30, 45, 20], ["wall-l-hold", 4, h, h + 10, 90], ["plank", 2, 30, 60, 60], ["dead-bug", 2, 8, 12, 45]] },
      ]; } },
    { name: "Tummy to the wall", weeks: 4, aim: "Walk higher and hold a little longer each week.", ready: ["A 30 second hold with steady breathing", "A slow, controlled way down"],
      sessions: (w) => { const h = pick(w, 5, 10, 15, 20); return [
        { name: "Wall handstands", kind: "sets", items: [["m-wrist-rock", 2, 30, 45, 20], ["wall-walk", 2, 1, 2, 120], ["wall-handstand", 4, h, h + 10, 120, "Come down with energy left."], ["hollow-hold", 2, 20, 40, 45]] },
        { name: "Shoulder strength", kind: "sets", items: [["m-wrist-rock", 2, 30, 45, 20], ["pike-push-up", 3, 5, 10, 90], ["wall-l-hold", 3, 20, 40, 90], ["shoulder-tap", 2, 12, 20, 60]] },
        { name: "Wall handstands", kind: "sets", items: [["m-wrist-rock", 2, 30, 45, 20], ["wall-handstand", 5, h, h + 10, 120], ["m-down-dog", 2, 30, 45, 45], ["plank", 2, 30, 60, 60]] },
      ]; } },
  ],
};

// ---------- Peach Power ----------
const peach: QuestDef = {
  id: "peach", name: "Peach Power", icon: "peach", goal: "Build strong glutes and a confident hip thrust",
  about: "Two glute-focused gym days, plus an optional lighter one. You practise the same key lifts and add reps first, then a little weight. How your body changes depends on lots of things, so this quest tracks strength.",
  needs: "A gym with dumbbells, a bench, a barbell and a cable or hip machine. Swap anything you don't have.", perWeek: "2 sessions a week, plus 1 optional", days: [1, 4, 6],
  careful: "This is a full leg workout. If you already train legs twice a week, use it instead of those days, not on top.",
  check: { label: "Hip thrust for 8 tidy reps", unit: "weight", better: "up", how: "The most weight you did for 8 clean reps, including the bar. A normal barbell is 20 kg or 45 lb. No need to test your limit." },
  source: "Uses standard strength training ideas: a few big lifts, 8 to 15 reps, and small steps up.",
  stages: [
    { name: "Learn the moves", weeks: 2, aim: "Find the right muscles with light weights.", ready: ["You feel your glutes more than your lower back", "You know a starting weight for each lift"],
      sessions: () => [
        { name: "Glutes and hinge", kind: "sets", items: [["glute-bridge", 3, 12, 15, 60, "Pause for a second at the top."], ["db-romanian-deadlift", 3, 8, 12, 90], ["hip-abduction", 2, 12, 15, 60], ["dead-bug", 2, 8, 12, 45]] },
        { name: "Glutes and squat", kind: "sets", items: [["hip-thrust", 3, 8, 12, 120, "Start with just the bar or a dumbbell."], ["goblet-squat", 3, 8, 12, 90], ["cable-kickback", 2, 12, 15, 45, "Each side."], ["plank", 2, 20, 40, 45]] },
        { name: "Light extra", kind: "sets", optional: true, items: [["glute-bridge", 3, 15, 20, 45], ["step-up", 2, 8, 12, 75, "Each side."], ["side-plank", 2, 15, 30, 45, "Each side."]] },
      ] },
    { name: "Build", weeks: 3, aim: "Reach the top of the reps, then add a little weight.", ready: ["3 sets of 12 hip thrusts at one weight, twice in a row"],
      sessions: (w) => [
        { name: "Thrust day", kind: "sets", items: [["hip-thrust", pick(w, 3, 3, 4), 8, 12, 120], ["db-romanian-deadlift", 3, 8, 12, 90], ["cable-kickback", 3, 12, 15, 45, "Each side."], ["hip-abduction", 2, 15, 20, 45]] },
        { name: "Squat day", kind: "sets", items: [["goblet-squat", 3, 8, 12, 90], ["bulgarian-split-squat", 3, 6, 10, 90, "Each side. Body weight first."], ["hip-thrust", 2, 10, 15, 90, "Lighter than thrust day."], ["plank", 2, 30, 45, 45]] },
        { name: "Light extra", kind: "sets", optional: true, items: [["glute-bridge", 3, 15, 20, 45], ["step-up", 2, 8, 12, 75, "Each side."], ["hip-abduction", 2, 15, 20, 45]] },
      ] },
    { name: "Peach power", weeks: 3, aim: "A bit heavier with fewer reps, then an easier last week.", ready: ["Your hip thrust number is up from the start"],
      sessions: (w) => { const n = pick(w, 4, 4, 2); return [
        { name: "Thrust day", kind: "sets", items: [["hip-thrust", n, 6, 10, 150, w === 2 ? "Easier week: use a lighter weight and enjoy it." : "A little heavier than last stage if your form stays tidy."], ["db-romanian-deadlift", Math.min(n, 3), 8, 10, 90], ["cable-kickback", 2, 12, 15, 45, "Each side."], ["hip-abduction", 2, 15, 20, 45]] },
        { name: "Squat day", kind: "sets", items: [["bulgarian-split-squat", Math.min(n, 3), 8, 10, 90, "Each side."], ["goblet-squat", Math.min(n, 3), 8, 12, 90], ["hip-thrust", 2, 10, 15, 90, "Lighter than thrust day."], ["side-plank", 2, 20, 30, 45, "Each side."]] },
        { name: "Light extra", kind: "sets", optional: true, items: [["glute-bridge", 2, 15, 20, 45], ["step-up", 2, 8, 12, 75, "Each side."]] },
      ]; } },
  ],
};

// ---------- Gym Confidence ----------
const gym: QuestDef = {
  id: "gym", name: "Gym Confidence", icon: "dumbbell", goal: "Walk into any gym and know what to do",
  about: "Start with friendly machines, add dumbbells, then try a barbell. Everyone was new once, and most people in the gym are only thinking about their own workout.",
  needs: "Any gym. Bring water and a towel.", perWeek: "2 sessions a week, plus 1 optional", days: [0, 3, 5],
  careful: "Ask a staff member to show you the seat and safety settings the first time. That is their job, and it is a very normal question.",
  check: { label: "How confident do you feel at the gym?", unit: "of 10", better: "up", how: "0 means you want to hide in the changing room. 10 means you own the place. Just your honest feeling today." },
  source: "A simple full-body start: machines first, then free weights.",
  stages: [
    { name: "Friendly machines", weeks: 2, aim: "Learn how to set up a seat, pick a weight and rest between sets.", ready: ["You can set up each machine without help", "You wrote down a weight for each one"],
      sessions: () => [
        { name: "Machine tour A", kind: "sets", items: [["treadmill-walk", 1, 300, 300, 30, "Easy walk to warm up and look around."], ["leg-press", 2, 10, 12, 90], ["chest-press-machine", 2, 10, 12, 90], ["lat-pulldown", 2, 10, 12, 90], ["plank", 2, 15, 30, 45]] },
        { name: "Machine tour B", kind: "sets", items: [["treadmill-walk", 1, 300, 300, 30], ["leg-curl", 2, 10, 12, 75], ["seated-cable-row", 2, 10, 12, 90], ["shoulder-press-machine", 2, 8, 12, 90], ["hip-abduction", 2, 12, 15, 60]] },
        { name: "Easy visit", kind: "sets", optional: true, items: [["treadmill-walk", 1, 900, 1200, 30, "Just show up and walk. Getting used to the place counts."], ["dead-bug", 2, 8, 12, 45]] },
      ] },
    { name: "Dumbbell days", weeks: 2, aim: "Take a pair of dumbbells to a bench and make it your spot.", ready: ["You can find your dumbbells and set the bench", "Goblet squats feel steady"],
      sessions: () => [
        { name: "Dumbbells A", kind: "sets", items: [["treadmill-walk", 1, 300, 300, 30], ["goblet-squat", 3, 8, 12, 90], ["db-bench-press", 3, 8, 12, 90], ["db-row", 3, 8, 12, 75, "Each side."], ["plank", 2, 20, 40, 45]] },
        { name: "Dumbbells B", kind: "sets", items: [["treadmill-walk", 1, 300, 300, 30], ["db-romanian-deadlift", 3, 8, 12, 90], ["db-shoulder-press", 3, 8, 12, 90], ["lat-pulldown", 3, 8, 12, 90], ["db-curl", 2, 10, 12, 60]] },
        { name: "Pick your favourites", kind: "sets", optional: true, items: [["leg-press", 2, 10, 12, 90, "Swap in anything you enjoyed."], ["cable-kickback", 2, 12, 15, 45, "Each side."], ["face-pull", 2, 12, 15, 60]] },
      ] },
    { name: "Hello, barbell", weeks: 2, aim: "Try the big lifts with a light bar and safety arms set.", ready: ["You tried a squat, a bench press and a deadlift with a light bar", "You can plan your own visit from here"],
      sessions: () => [
        { name: "Barbell A", kind: "sets", items: [["treadmill-walk", 1, 300, 300, 30], ["back-squat", 3, 5, 8, 150, "Empty bar or lighter. Set the safety arms, or ask someone to show you."], ["bench-press", 3, 5, 8, 150, "Use safety arms or ask for a spotter."], ["seated-cable-row", 2, 8, 12, 90]] },
        { name: "Barbell B", kind: "sets", items: [["treadmill-walk", 1, 300, 300, 30], ["deadlift", 3, 5, 6, 150, "Start light, with the bar raised on blocks or light big plates."], ["overhead-press", 2, 6, 8, 120, "The empty bar may be plenty. Dumbbells are fine too."], ["lat-pulldown", 2, 8, 12, 90]] },
        { name: "Your own mix", kind: "sets", optional: true, items: [["goblet-squat", 2, 8, 12, 90, "Swap and add anything you like."], ["db-row", 2, 8, 12, 75, "Each side."], ["cable-kickback", 2, 12, 15, 45, "Each side."]] },
      ] },
  ],
};

export const QUESTS: QuestDef[] = [pilates, pullup, splits, pushup, first5k, peach, handstand, gym];
