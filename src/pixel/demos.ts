/**
 * Original pixel animations that show how each exercise moves.
 * A demo is two poses. We only store where the hips, shoulders, hands and feet go;
 * the elbows and knees are worked out with a little geometry, then drawn as chunky pixels.
 */
type P = [number, number];
export interface Pose { hip: P; sh: P; hand: P; foot: P; hand2?: P; foot2?: P; arch?: number }
export interface Demo {
  view: "side" | "front"; a: Pose; b: Pose;
  knee?: 1 | -1; elbow?: 1 | -1;
  props?: string[]; still?: boolean; noFloor?: boolean;
}
const stand: Pose = { hip: [30, 26], sh: [30, 13], hand: [31, 27], foot: [30, 43] };
const side = (a: Partial<Pose>, b: Partial<Pose>, extra: Partial<Demo> = {}): Demo => ({ view: "side", a: { ...stand, ...a }, b: { ...stand, ...a, ...b }, ...extra });
/** In front view, hand and foot x are distances from the middle; the other side mirrors them. */
const fstand: Pose = { hip: [32, 28], sh: [32, 16], hand: [9, 29], foot: [4, 43] };
const front = (a: Partial<Pose>, b: Partial<Pose>, extra: Partial<Demo> = {}): Demo => ({ view: "front", a: { ...fstand, ...a }, b: { ...fstand, ...a, ...b }, ...extra });
const quad: Partial<Pose> = { hip: [37, 30], sh: [21, 29], hand: [21, 43], foot: [47, 43] };

export const DEMOS: Record<string, Demo> = {
  squat: side({ hand: [34, 16] }, { hip: [23, 35], sh: [30, 23], hand: [34, 26] }, { props: ["plate@sh"] }),
  goblet: side({ hand: [35, 18] }, { hip: [23, 35], sh: [29, 23], hand: [34, 28] }, { props: ["db@hand"] }),
  hinge: side({}, { hip: [23, 27], sh: [35, 20], hand: [35, 34] }, { props: ["plate@hand"] }),
  deadlift: side({ hip: [23, 32], sh: [34, 23], hand: [34, 37] }, { hip: [30, 26], sh: [30, 13], hand: [32, 27] }, { props: ["plate@hand"] }),
  lunge: side({ hip: [29, 27], sh: [29, 14], hand: [29, 28], foot: [39, 43], foot2: [21, 43] }, { hip: [29, 34], sh: [29, 21], hand: [29, 35] }, { props: ["db@hand"] }),
  splitsquat: side({ hip: [31, 27], sh: [32, 14], hand: [32, 28], foot: [37, 43], foot2: [17, 34] }, { hip: [28, 34], sh: [31, 21], hand: [31, 35] }, { props: ["db@hand", "box:10,36,12,8"] }),
  stepup: side({ hip: [26, 27], sh: [27, 14], hand: [27, 28], foot: [38, 35], foot2: [26, 43] }, { hip: [37, 18], sh: [37, 6], hand: [37, 19], foot2: [34, 33] }, { props: ["box:32,36,16,8"] }),
  hipthrust: side({ sh: [18, 31], hip: [29, 39], hand: [28, 36], foot: [41, 43] }, { hip: [31, 30], hand: [30, 29] }, { props: ["box:9,34,10,10", "plate@hip"] }),
  legpress: side({ sh: [14, 27], hip: [20, 38], hand: [22, 34], foot: [35, 30] }, { foot: [36, 28.5] }, { props: ["back:9,24,18,41", "pad@foot"] }),
  legext: side({ sh: [22, 18], hip: [24, 31], hand: [26, 32], foot: [34, 39] }, { foot: [42, 31] }, { props: ["box:18,34,14,10", "back:18,17,20,34"] }),
  legcurl: side({ sh: [15, 29], hip: [28, 30], hand: [17, 40], foot: [46, 30] }, { foot: [37, 20] }, { props: ["box:12,33,24,3"], knee: -1 }),
  calf: side({}, { hip: [30, 23], sh: [30, 10], hand: [31, 24], foot: [30, 40] }, { props: ["db@hand"] }),
  bench: side({ sh: [24, 31], hip: [37, 32], foot: [47, 43], hand: [25, 17] }, { hand: [27, 28] }, { props: ["box:14,35,28,3", "leg:18", "leg:38", "plate@hand"], elbow: -1 }),
  incline: side({ sh: [25, 24], hip: [35, 34], foot: [46, 43], hand: [30, 11] }, { hand: [32, 22] }, { props: ["back:18,21,32,39", "box:30,38,12,3", "db@hand"], elbow: -1 }),
  pushup: side({ sh: [20, 28], hip: [33, 32], foot: [50, 42], hand: [20, 42] }, { sh: [21, 37], hip: [34, 38] }, { elbow: -1 }),
  plank: side({ sh: [20, 33], hip: [34, 35], foot: [51, 42], hand: [27, 42] }, { hip: [34, 34] }, { still: true, elbow: -1 }),
  sideplank: side({ sh: [20, 31], hip: [34, 36], foot: [51, 42], hand: [24, 42], hand2: [20, 17] }, { hip: [34, 35] }, { still: true, elbow: -1 }),
  dip: side({ sh: [30, 14], hip: [30, 27], hand: [31, 27], foot: [24, 39] }, { sh: [31, 22], hip: [28, 34], foot: [22, 43] }, { props: ["box:28,28,8,2", "leg:32"], elbow: -1, knee: 1 }),
  press: front({ hand: [9, 14] }, { hand: [7, 3] }, { props: ["db@hand"] }),
  barpress: front({ hand: [9, 14] }, { hand: [9, 3] }, { props: ["bar@hand"] }),
  lateral: front({}, { hand: [18, 16] }, { props: ["db@hand"] }),
  pulldown: front({ sh: [32, 20], hip: [32, 33], hand: [13, 8], foot: [7, 43] }, { hand: [11, 19] }, { props: ["bar@hand", "topcable", "box:25,36,14,8"] }),
  pullup: front({ sh: [32, 18], hip: [32, 30], hand: [11, 6], foot: [3, 46] }, { sh: [32, 9], hip: [32, 21], foot: [3, 37] }, { props: ["bar@hand"], noFloor: true }),
  row: side({ hip: [23, 28], sh: [35, 21], hand: [35, 35] }, { hand: [29, 29] }, { props: ["db@hand"], elbow: -1 }),
  cablerow: side({ sh: [21, 22], hip: [21, 35], foot: [38, 37], hand: [35, 25] }, { hand: [25, 28] }, { props: ["cable:56,26", "box:14,38,14,6"], elbow: 1 }),
  facepull: side({ hand: [43, 12] }, { hand: [33, 10] }, { props: ["cable:58,8"], elbow: 1 }),
  pushdown: side({ hand: [38, 19] }, { hand: [33, 27] }, { props: ["cable:38,1"], elbow: 1 }),
  curl: side({}, { hand: [36, 15] }, { props: ["db@hand"], elbow: 1 }),
  ohext: side({ sh: [28, 21], hip: [28, 34], foot: [40, 43], hand: [20, 14] }, { hand: [29, 7] }, { props: ["db@hand", "box:21,37,14,7"], elbow: -1 }),
  fly: front({ hand: [18, 15] }, { hand: [3, 21] }, { props: ["sidecables"] }),
  reversefly: front({ hand: [3, 20] }, { hand: [18, 15] }, { props: ["db@hand"] }),
  kickback: side({ sh: [33, 14], hand: [44, 20], foot: [30, 43], foot2: [28, 43] }, { foot2: [15, 36] }, { props: ["cable2:54,42", "post:46"] }),
  abduction: front({ sh: [32, 20], hip: [32, 33], hand: [5, 33], foot: [4, 43] }, { foot: [13, 43] }, { props: ["box:22,37,20,7"] }),
  crunch: side({ sh: [18, 41], hip: [31, 41], foot: [43, 43], hand: [15, 36] }, { sh: [21, 33], hand: [20, 27] }, {}),
  hangraise: side({ hand: [28, 3], sh: [28, 16], hip: [28, 28], foot: [28, 45] }, { foot: [43, 23] }, { noFloor: true, props: ["barspot"] }),
  deadbug: side({ sh: [18, 40], hip: [31, 41], hand: [18, 26], hand2: [18, 26], foot: [40, 32], foot2: [40, 32] }, { hand2: [6, 36], foot2: [49, 40] }, {}),
  walk: side({ foot: [37, 42], foot2: [23, 43], hand: [24, 25], hand2: [36, 24] }, { foot: [23, 43], foot2: [37, 42], hand: [36, 24], hand2: [24, 25] }, {}),
  catcow: side({ ...quad, arch: 5 }, { arch: -5 }, { knee: -1 }),
  child: side(quad, { hip: [44, 36], sh: [28, 39], hand: [15, 42] }, { knee: -1 }),
  hipflexor: side({ hip: [28, 33], sh: [28, 20], hand: [32, 32], foot: [41, 43], foot2: [14, 43] }, { hip: [32, 34], sh: [31, 21], hand: [36, 33] }, {}),
  worldgreatest: side({ hip: [30, 34], sh: [39, 26], hand: [40, 40], foot: [42, 43], foot2: [12, 42], hand2: [41, 39] }, { hand2: [38, 12] }, {}),
  fold: side({}, { hip: [25, 27], sh: [35, 33], hand: [32, 43] }, {}),
  downdog: side({ sh: [20, 28], hip: [33, 32], foot: [50, 42], hand: [20, 42] }, { sh: [25, 32], hip: [35, 23], hand: [17, 42], foot: [45, 42] }, {}),
  anklerock: side({ hip: [27, 32], sh: [28, 19], hand: [35, 32], foot: [37, 43], foot2: [17, 43] }, { hip: [31, 33], sh: [33, 20], hand: [41, 33] }, {}),
  wallcalf: side({ sh: [32, 16], hip: [28, 28], hand: [44, 18], foot: [34, 43], foot2: [18, 43] }, { sh: [34, 18], hip: [31, 30] }, { props: ["wall:47"] }),
  threadneedle: side({ ...quad, hand2: [21, 14] }, { sh: [22, 34], hand2: [33, 41] }, { knee: -1 }),
  armcircle: front({ hand: [9, 29] }, { hand: [9, 3] }, {}),
  crossbody: front({ hand: [6, 21] }, { hand: [2, 18] }, { still: true }),
  chestopen: front({ hand: [14, 12] }, { hand: [17, 14] }, {}),
  cobra: side({ sh: [19, 41], hip: [33, 41], foot: [51, 42], hand: [22, 43] }, { sh: [21, 30], hand: [20, 43] }, { elbow: -1 }),
  bridge: side({ sh: [17, 41], hip: [29, 41], hand: [28, 43], foot: [41, 43] }, { hip: [30, 33] }, {}),
  kneehug: side({ sh: [17, 40], hip: [30, 41], foot: [47, 42], hand: [28, 38] }, { foot: [36, 32], hand: [30, 32] }, {}),
  seatedfold: side({ sh: [21, 27], hip: [21, 40], foot: [39, 42], hand: [30, 34] }, { sh: [31, 32], hand: [40, 38] }, {}),
  twist: front({ sh: [32, 22], hip: [32, 38], hand: [8, 26], foot: [13, 43] }, { sh: [35, 23] }, {}),
  deepsquat: front({ sh: [32, 25], hip: [32, 38], hand: [3, 29], foot: [10, 43] }, { hip: [32, 37], sh: [32, 24] }, { still: true }),
  legswing: side({ foot2: [22, 40], hand: [40, 24] }, { foot2: [44, 34] }, { props: ["post:42"] }),
  // Side Quests: hanging and pulling
  hang: front({ sh: [32, 18], hip: [32, 30], hand: [11, 6], foot: [3, 46] }, { hip: [33, 30] }, { props: ["bar@hand"], noFloor: true, still: true }),
  scappull: front({ sh: [32, 18], hip: [32, 30], hand: [11, 6], foot: [3, 46] }, { sh: [32, 14], hip: [32, 26], foot: [3, 42] }, { props: ["bar@hand"], noFloor: true }),
  negative: front({ sh: [32, 9], hip: [32, 21], hand: [11, 6], foot: [3, 37] }, { sh: [32, 18], hip: [32, 30], foot: [3, 46] }, { props: ["bar@hand"], noFloor: true }),
  bandpullup: front({ sh: [32, 18], hip: [32, 30], hand: [11, 6], foot: [2, 45] }, { sh: [32, 9], hip: [32, 21], foot: [2, 36] }, { props: ["loop", "bar@hand"], noFloor: true }),
  tophold: front({ sh: [32, 9], hip: [32, 21], hand: [11, 6], foot: [3, 37] }, { sh: [32, 11], hip: [32, 23], foot: [3, 39] }, { props: ["bar@hand"], noFloor: true, still: true }),
  invrow: side({ sh: [20, 33], hip: [33, 37], foot: [51, 42], hand: [21, 19] }, { sh: [20, 26], hip: [33, 32] }, { props: ["box:12,17,20,2", "box:12,17,2,28", "box:30,17,2,28"], elbow: -1 }),
  hollow: side({ sh: [20, 37], hip: [32, 41], hand: [7, 32], foot: [50, 35] }, { foot: [50, 38] }, { still: true }),
  // Side Quests: pushing and balancing
  wallpush: side({ sh: [33, 15], hip: [28, 27], foot: [19, 43], hand: [46, 18] }, { sh: [39, 18], hip: [32, 28] }, { props: ["wall:47"] }),
  inclinepush: side({ sh: [19, 21], hip: [31, 28], foot: [47, 41], hand: [16, 34] }, { sh: [17, 29], hip: [30, 33] }, { props: ["box:9,36,14,9"], elbow: -1 }),
  kneepush: side({ sh: [20, 28], hip: [32, 34], foot: [46, 38], hand: [20, 42] }, { sh: [20, 37], hip: [33, 36] }, { elbow: -1, knee: -1 }),
  taps: side({ sh: [20, 28], hip: [33, 32], foot: [50, 42], hand: [20, 42], hand2: [22, 42] }, { hand2: [25, 30] }, { elbow: -1 }),
  pikepush: side({ sh: [25, 32], hip: [35, 23], hand: [16, 42], foot: [45, 42] }, { sh: [22, 37], hip: [33, 26] }, { elbow: -1 }),
  wallwalk: side({ hand: [45, 43], sh: [41, 30], hip: [29, 26], foot: [13, 19] }, { hand: [25, 43], sh: [23, 31], hip: [20, 20], foot: [13, 2] }, { props: ["wall:8"] }),
  lshape: side({ hand: [33, 43], sh: [31, 29], hip: [30, 17], foot: [11, 17] }, { hip: [29, 16] }, { props: ["wall:8"], still: true }),
  wallstand: side({ hand: [23, 43], sh: [21, 31], hip: [19, 20], foot: [13, 2] }, { hip: [20, 20] }, { props: ["wall:8"], still: true }),
  wristrock: side({ ...quad }, { hip: [32, 30], sh: [16, 29] }, { knee: -1 }),
  // Side Quests: splits
  halfsplit: side({ hip: [28, 31], sh: [31, 18], hand: [36, 31], foot: [45, 42], foot2: [14, 43] }, { hip: [26, 31], sh: [36, 24], hand: [42, 37] }, {}),
  lizard: side({ hip: [28, 35], sh: [40, 29], hand: [45, 43], foot: [40, 43], foot2: [10, 43] }, { hip: [28, 37], sh: [40, 32] }, { still: true }),
  pigeon: side({ hip: [30, 39], sh: [33, 26], hand: [39, 39], foot: [38, 42], foot2: [11, 42] }, { sh: [41, 33], hand: [52, 42] }, {}),
  frontsplit: side({ hip: [30, 32], sh: [31, 19], hand: [36, 32], foot: [46, 42], foot2: [15, 43] }, { hip: [30, 37], sh: [30, 24], hand: [36, 36], foot: [49, 42], foot2: [12, 43] }, { props: ["box:33,37,6,8"] }),
  legraise: side({ sh: [17, 41], hip: [30, 41], hand: [27, 43], foot: [49, 42], foot2: [49, 42] }, { foot: [36, 23] }, { elbow: -1 }),
  // Side Quests: pilates
  breath: side({ sh: [17, 41], hip: [30, 41], hand: [25, 38], foot: [41, 43] }, { hand: [25, 36] }, { elbow: -1, still: true }),
  toetap: side({ sh: [18, 41], hip: [31, 41], hand: [29, 43], foot: [43, 32], foot2: [43, 32] }, { foot: [44, 43] }, { elbow: -1 }),
  hundred: side({ sh: [19, 37], hip: [31, 41], hand: [33, 35], foot: [43, 31] }, { hand: [33, 39] }, {}),
  halfroll: side({ hip: [26, 40], sh: [26, 27], hand: [38, 32], foot: [43, 43] }, { sh: [16, 32], hand: [30, 31] }, {}),
  rollup: side({ hip: [30, 41], sh: [17, 41], hand: [4, 38], foot: [49, 42] }, { sh: [35, 29], hand: [48, 35] }, {}),
  rollball: side({ hip: [31, 40], sh: [29, 28], hand: [39, 36], foot: [41, 41] }, { hip: [32, 33], sh: [21, 37], hand: [34, 29], foot: [38, 25] }, {}),
  singleleg: side({ sh: [19, 37], hip: [31, 41], hand: [33, 34], foot: [39, 34], foot2: [49, 34] }, { foot: [49, 34], foot2: [39, 34] }, {}),
  doubleleg: side({ sh: [19, 37], hip: [31, 41], hand: [33, 34], foot: [39, 34] }, { hand: [9, 28], foot: [49, 32] }, {}),
  crisscross: side({ sh: [19, 37], hip: [31, 41], hand: [14, 32], foot: [39, 34], foot2: [49, 34] }, { sh: [21, 35], hand: [17, 29], foot: [49, 34], foot2: [39, 34] }, {}),
  swim: side({ sh: [20, 39], hip: [33, 41], hand: [6, 35], hand2: [6, 42], foot: [51, 42], foot2: [51, 36] }, { hand: [6, 42], hand2: [6, 35], foot: [51, 36], foot2: [51, 42] }, {}),
  sidelift: side({ sh: [17, 39], hip: [30, 41], hand: [12, 43], foot: [49, 41], foot2: [49, 43] }, { foot: [47, 31] }, {}),
  clam: side({ sh: [17, 39], hip: [30, 41], hand: [12, 43], foot: [43, 42], foot2: [44, 43] }, { foot: [37, 39] }, {}),
  birddog: side({ ...quad, hand2: [21, 43], foot2: [47, 43] }, { hand2: [7, 28], foot2: [55, 29] }, { knee: -1 }),
  legpull: side({ sh: [20, 28], hip: [33, 32], foot: [50, 42], hand: [20, 42], foot2: [50, 42] }, { foot2: [51, 32] }, { elbow: -1 }),
  teaser: side({ hip: [30, 41], sh: [17, 41], hand: [5, 36], foot: [47, 35] }, { sh: [23, 30], hand: [36, 28], foot: [43, 28] }, {}),
  mermaid: front({ sh: [32, 24], hip: [32, 38], hand: [10, 34], foot: [12, 43] }, { sh: [38, 26], hand: [10, 30] }, {}),
  run: side({ hip: [31, 28], sh: [33, 15], foot: [40, 41], foot2: [17, 38], hand: [27, 24], hand2: [42, 21] }, { foot: [17, 38], foot2: [40, 41], hand: [42, 21], hand2: [27, 24] }, {}),
};

const mix = (a: number, b: number, t: number) => a + (b - a) * t;
const mixP = (a: P, b: P, t: number): P => [mix(a[0], b[0], t), mix(a[1], b[1], t)];

/** Finds the middle joint (knee or elbow) between two points, given both bone lengths. */
function joint(from: P, to: P, l1: number, l2: number, dir: number): P {
  const dx = to[0] - from[0];
  const dy = to[1] - from[1];
  const d = Math.max(0.01, Math.min(Math.hypot(dx, dy), l1 + l2 - 0.01));
  const along = (l1 * l1 - l2 * l2 + d * d) / (2 * d);
  const off = Math.sqrt(Math.max(0, l1 * l1 - along * along)) * dir;
  const len = Math.hypot(dx, dy) || 1;
  const ux = dx / len;
  const uy = dy / len;
  return [from[0] + ux * along + uy * off, from[1] + uy * along - ux * off];
}

export const DEMO_W = 64;
export const DEMO_H = 48;
const C = { far: "#8d6fc0", limb: "#c3a6f2", torso: "#ff9ecb", hips: "#7f5bb8", head: "#f3e3ff", band: "#ff7fb6", gear: "#9fe6cf", gearDark: "#5fae9b", bench: "#4a3a63", floor: "#3a2d50" };

export function drawDemo(ctx: CanvasRenderingContext2D, demo: Demo, t: number): void {
  const px = (x: number, y: number, w: number, h: number, c: string) => { ctx.fillStyle = c; ctx.fillRect(Math.round(x), Math.round(y), w, h); };
  const line = (a: P, b: P, w: number, c: string) => {
    const n = Math.max(1, Math.ceil(Math.max(Math.abs(b[0] - a[0]), Math.abs(b[1] - a[1]))));
    for (let i = 0; i <= n; i++) { const p = mixP(a, b, i / n); px(p[0] - w / 2, p[1] - w / 2, w, w, c); }
  };
  ctx.clearRect(0, 0, DEMO_W, DEMO_H);
  const { a, b } = demo;
  const pt = (k: "hip" | "sh" | "hand" | "foot"): P => mixP(a[k], b[k], t);
  const opt = (k: "hand2" | "foot2"): P | undefined => (a[k] && b[k] ? mixP(a[k], b[k], t) : undefined);
  const hip = pt("hip"), sh = pt("sh"), hand = pt("hand"), foot = pt("foot"), hand2 = opt("hand2"), foot2 = opt("foot2");
  const knee = demo.knee ?? 1, elbow = demo.elbow ?? 1;
  const props = demo.props ?? [];
  if (!demo.noFloor) px(4, 45, 56, 1, C.floor);

  for (const p of props) {
    const [name, arg = ""] = p.split(":");
    const v = arg.split(",").map(Number);
    if (name === "box") px(v[0], v[1], v[2], v[3], C.bench);
    if (name === "leg") px(v[0], 38, 2, 7, C.bench);
    if (name === "post") px(v[0], 18, 2, 27, C.bench);
    if (name === "wall") px(v[0], 2, 3, 43, C.bench);
    if (name === "back") line([v[0], v[1]], [v[2], v[3]], 3, C.bench);
    if (name === "cable") line([v[0], v[1]], hand, 1, C.gearDark);
    if (name === "cable2" && foot2) line([v[0], v[1]], foot2, 1, C.gearDark);
    if (name === "topcable") line([32, 0], [32, hand[1]], 1, C.gearDark);
    if (name === "sidecables") { line([4, 6], [32 - hand[0], hand[1]], 1, C.gearDark); line([60, 6], [32 + hand[0], hand[1]], 1, C.gearDark); }
    if (name === "loop") { const y = 32 + foot[1] - 46; line([32, 6], [32, Math.max(12, y + 13)], 1, C.gear); }
    if (name === "barspot") px(18, 1, 22, 2, C.gearDark);
  }

  if (demo.view === "side") {
    // For a side view facing right, knees bend forward and elbows bend back unless a demo says otherwise.
    const leg = (f: P, c: string) => { const k = joint(hip, f, 9.5, 9.5, knee); line(hip, k, 4, c); line(k, f, 3, c); px(f[0] - 1, f[1], 5, 2, c); };
    const arm = (h: P, c: string) => { const e = joint(sh, h, 7.5, 7.5, elbow === 1 ? -1 : 1); line(sh, e, 3, c); line(e, h, 2, c); };
    if (foot2) leg(foot2, C.far);
    if (hand2) arm(hand2, C.far);
    leg(foot, C.limb);
    const arch = mix(a.arch ?? 0, b.arch ?? 0, t);
    const mid: P = [(hip[0] + sh[0]) / 2, (hip[1] + sh[1]) / 2 + arch];
    line(sh, mid, 5, C.torso); line(mid, hip, 5, C.torso);
    px(hip[0] - 2.5, hip[1] - 2.5, 5, 5, C.hips);
    const L = Math.hypot(sh[0] - hip[0], sh[1] - hip[1]) || 1;
    const head: P = [sh[0] + ((sh[0] - hip[0]) / L) * 6.5, sh[1] + ((sh[1] - hip[1]) / L) * 6.5];
    px(head[0] - 3, head[1] - 3, 7, 6, C.head); px(head[0] - 2, head[1] - 4, 5, 8, C.head); px(head[0] - 3, head[1] - 2, 7, 1, C.band);
    arm(hand, C.limb);
  } else {
    for (const s of [-1, 1]) {
      const h: P = [hip[0] + s * 3, hip[1]];
      const f: P = [32 + s * foot[0], foot[1]];
      const k = joint(h, f, 8.5, 8.5, s * (Math.abs(foot[0]) > 8 ? 1 : 0.4));
      line(h, k, 4, C.limb); line(k, f, 3, C.limb); px(f[0] - 2, f[1], 4, 2, C.limb);
    }
    px(sh[0] - 5, sh[1] - 1, 10, 6, C.torso); px((sh[0] + hip[0]) / 2 - 4, sh[1] + 4, 8, Math.max(2, hip[1] - sh[1] - 4), C.torso); px(hip[0] - 5, hip[1] - 2, 10, 4, C.hips);
    px(sh[0] - 3, sh[1] - 9, 7, 6, C.head); px(sh[0] - 2, sh[1] - 10, 5, 8, C.head); px(sh[0] - 3, sh[1] - 8, 7, 1, C.band);
    for (const s of [-1, 1]) {
      const o: P = [sh[0] + s * 5, sh[1] + 1];
      const h: P = [32 + s * hand[0], hand[1]];
      const e = joint(o, h, 7.5, 7.5, -s);
      line(o, e, 3, C.limb); line(e, h, 2, C.limb);
    }
  }

  for (const p of props) {
    const [name, at] = p.split("@");
    if (!at) continue;
    const spots: P[] = demo.view === "front" && at === "hand" ? [[32 - hand[0], hand[1]], [32 + hand[0], hand[1]]] : [at === "hand" ? hand : at === "sh" ? [sh[0] - 3, sh[1]] : at === "hip" ? [hip[0], hip[1] - 4] : foot];
    if (name === "bar") { const y = spots[0][1]; px(10, y - 1, 44, 2, C.gear); px(9, y - 4, 3, 8, C.gearDark); px(52, y - 4, 3, 8, C.gearDark); }
    for (const [x, y] of name === "bar" ? [] : spots) {
      if (name === "db") { px(x - 3, y - 1, 7, 2, C.gear); px(x - 4, y - 2, 2, 4, C.gearDark); px(x + 3, y - 2, 2, 4, C.gearDark); }
      if (name === "plate") { px(x - 4, y - 3, 8, 6, C.gearDark); px(x - 3, y - 4, 6, 8, C.gearDark); px(x - 1, y - 1, 2, 2, C.gear); }
      if (name === "pad") line([x + 4, y - 7], [x - 1, y + 6], 3, C.gear);
    }
  }
}
