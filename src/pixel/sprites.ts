/**
 * All the little pictures, drawn as text. Each letter is one coloured square and "." is see-through.
 * Keeping art as text means it stays sharp at any size and needs no image files.
 */
export const PALETTE: Record<string, string> = {
  o: "#2b1c3f", l: "#d2bbf8", d: "#a88ae0", w: "#fff4fb", p: "#ffa9d0", P: "#f277b3", k: "#2b1c3f",
  m: "#a6ebd4", M: "#5fc3a4", y: "#ffe08a", Y: "#f2b34f", b: "#a5d8ff", B: "#6aa9e8", r: "#ff8f8f", c: "#ffc9a3", C: "#e8996a", g: "#8f82a6", s: "#fff4fb",
};

const BODY = [
  "......oo........oo......",
  ".....olpo......oplo.....",
  ".....olpo......oplo.....",
  ".....olpo......oplo.....",
  ".....ollo......ollo.....",
  ".....olloooooooollo.....",
  "....ollllllllllllllo....",
  "...oPPPPPPPPPPPPPPPPo...",
  "...oppppppppppppppppo...",
  "...ollllllllllllllllo...",
  "...ollllllllllllllllo...",
  "...ollllllllllllllllo...",
  "...ollllllllllllllllo...",
  "...ollllllllllllllllo...",
  "....ollllllllllllllo....",
  ".....oolllllllllloo.....",
  "......olwwwmmwwwlo......",
  "......olwwwMMwwwlo......",
  "......olwwwwwwwwlo......",
  "......ollllllllllo......",
  "......olllo..olllo......",
  "......oooo....oooo......",
];
type Dot = [x: number, y: number, c: string];
const row = (x: number, y: number, s: string): Dot[] => [...s].map((c, i): Dot => [x + i, y, c]).filter((d) => d[2] !== ".");
const both = (f: (mirror: (x: number, w: number) => number) => Dot[]): Dot[] => [...f((x) => x), ...f((x, w) => 24 - x - w)];

const CHEEKS = both((m) => row(m(5, 2), 13, "pp"));
const EYES = both((m) => [...row(m(7, 2), 10, "kk"), ...row(m(7, 2), 11, "kk"), ...row(m(7, 2), 12, "kk")]).concat([[7, 10, "w"], [16, 10, "w"]]);
const SMILE = [...row(10, 12, "k..k"), ...row(11, 13, "kk")];
const ARMS_DOWN = both((m) => [...row(m(4, 2), 16, "oo"), ...row(m(4, 2), 17, "ll"), ...row(m(4, 2), 18, "oo")]).concat([[3, 17, "o"], [20, 17, "o"]]);
const ARMS_UP = both((m) => [...row(m(1, 2), 9, "oo"), ...row(m(1, 2), 10, "ll"), ...row(m(1, 2), 11, "ll"), ...row(m(2, 2), 12, "ll"), ...row(m(2, 2), 13, "ll"), ...row(m(3, 2), 14, "oo"), ...row(m(4, 2), 15, "oo")]).concat([[0, 10, "o"], [0, 11, "o"], [23, 10, "o"], [23, 11, "o"]]);

export type Mood = "happy" | "cheer" | "think" | "care" | "rest" | "wink";
const FACES: Record<Mood, Dot[]> = {
  happy: [...CHEEKS, ...EYES, ...SMILE, ...ARMS_DOWN],
  cheer: [...CHEEKS, ...both((m) => [...row(m(7, 2), 10, "kk"), [m(6, 1), 11, "k"], [m(9, 1), 11, "k"]]), ...row(10, 11, "kkkk"), ...row(10, 12, "kPPk"), ...row(11, 13, "kk"), ...ARMS_UP],
  think: [...CHEEKS, ...both((m) => [...row(m(7, 2), 9, "ww"), ...row(m(7, 2), 10, "kk"), ...row(m(7, 2), 11, "kk")]), ...row(11, 13, "kkk"), ...ARMS_DOWN, ...row(15, 15, "ooo"), ...row(15, 14, "olo")],
  care: [...CHEEKS, ...EYES, ...row(11, 13, "kk"), ...ARMS_DOWN, [19, 9, "b"], ...row(18, 10, "bb"), [19, 11, "B"]],
  rest: [...CHEEKS, ...both((m) => row(m(6, 4), 11, "kkkk")), ...row(11, 13, "kk"), ...ARMS_DOWN, ...row(20, 0, "www"), [21, 1, "w"], ...row(20, 2, "www")],
  wink: [...CHEEKS, ...row(7, 10, "wk"), ...row(7, 11, "kk"), ...row(7, 12, "kk"), ...row(14, 11, "kkkk"), ...SMILE, ...ARMS_DOWN],
};
export function coachGrid(mood: Mood): string[] {
  const grid = BODY.map((r) => [...r]);
  for (const [x, y, c] of FACES[mood]) if (grid[y]?.[x] !== undefined) grid[y][x] = c;
  return grid.map((r) => r.join(""));
}

const I = (s: string): string[] => s.trim().split("\n").map((r) => r.trim());
export const ICONS = {
  home: I(`............
    .....PP.....
    ....PppP....
    ...PppppP...
    ..PppppppP..
    .PppppppppP.
    ..llllllll..
    ..lwwllddl..
    ..lwwllddl..
    ..llllldyl..
    ..lllllddl..
    ............`),
  dumbbell: I(`............
    ............
    ..dd....dd..
    .ddd....ddd.
    .dld....dld.
    dddlwwwwlddd
    dddlwwwwlddd
    .dld....dld.
    .ddd....ddd.
    ..dd....dd..
    ............
    ............`),
  apple: I(`............
    ......MM....
    .....MM.....
    ..PPPCPPPP..
    .PpwPPPPPPP.
    .PwwPPPPPPP.
    .PwPPPPPPPP.
    .PPPPPPPPPP.
    .PPPPPPPPPP.
    ..PPPPPPPP..
    ...PPPPPP...
    ....PP.PP...`),
  stretch: I(`....ww......
    ....ww...l..
    .........l..
    .llPPPPll...
    l..PPPP.....
    l..PPPP.....
    ...dddd.....
    ...ll.lll...
    ..ll....ll..
    .ll......ll.
    .ll......ll.
    ............`),
  bottle: I(`....dddd....
    ....dllld...
    .....dd.....
    ...bbbbbb...
    ..bwbbbbBb..
    ..bwwwwwwb..
    ..bwPwwPwb..
    ..bwwPPwwb..
    ..bwwwwwwb..
    ..bbbbbbBb..
    ..bbbbbBBb..
    ...bbbbbb...`),
  chart: I(`............
    .........mm.
    .........mm.
    ......pp.mm.
    ......pp.mm.
    ...ll.pp.mm.
    ...ll.pp.mm.
    yy.ll.pp.mm.
    yy.ll.pp.mm.
    yy.ll.pp.mm.
    gggggggggggg
    ............`),
  flame: I(`.....r......
    .....rr.....
    ....rrr.....
    ...rrYrr.r..
    ..rrYYrrrr..
    ..rYYYYrrr..
    .rrYyyYYrr..
    .rYyyyyYYrr.
    .rYyywyyYrr.
    .rrYywwyYr..
    ..rrYyyYrr..
    ...rrrrrr...`),
  star: I(`.....yy.....
    .....yy.....
    ....yyyy....
    ....ywyy....
    yyyyywyyyyyy
    .yyyyyyyyyY.
    ..yyyyyyyY..
    ...yyyyyY...
    ..yyyyyyyY..
    ..yyyYYyyY..
    .yyY....YyY.
    .Y........Y.`),
  drop: I(`.....bb.....
    .....bb.....
    ....bbbb....
    ....bbbb....
    ...bbbbbb...
    ..bbwbbbbb..
    ..bwwbbbbb..
    .bbwbbbbbBb.
    .bbbbbbbbBb.
    .bbbbbbbBBb.
    ..bbbbBBBb..
    ...bbbbbb...`),
  shoe: I(`............
    ............
    .ppp........
    .pppp.......
    .ppppw......
    .pppppw.....
    .ppPpppwpp..
    .pPPPpppppp.
    .pppppppppp.
    wwwwwwwwwwww
    .gg.gg.gg.g.
    ............`),
  heart: I(`............
    ..PPP..PPP..
    .PpwpPPpppP.
    .PwpppppppP.
    .PppppppppP.
    .PppppppppP.
    ..PppppppP..
    ...PppppP...
    ....PppP....
    .....PP.....
    ............
    ............`),
  trophy: I(`..yyyyyyyy..
    Y.ywyyyyyY.Y
    Y.ywyyyyyY.Y
    Y.ywyyyyyY.Y
    .YyyyyyyyYY.
    ...yyyyyY...
    ....yyyY....
    .....yY.....
    .....yY.....
    ....yyyY....
    ...dddddd...
    ...dddddd...`),
  moon: I(`....yyy.....
    ..yyy.......
    .yyy........
    .yyy.....w..
    yyyy....www.
    yyyy.....w..
    yyyyy.......
    yyyyyy....y.
    .yyyyyyyyyy.
    .yyyyyyyyy..
    ..yyyyyyy...
    ....yyy.....`),
  sun: I(`.....yy.....
    .y...yy...y.
    ..y......y..
    ....YYYY....
    ...YyyyyY...
    yy.YywyyY.yy
    yy.YyyyyY.yy
    ...YyyyyY...
    ....YYYY....
    ..y......y..
    .y...yy...y.
    .....yy.....`),
  barcode: I(`ww........ww
    w..........w
    ............
    .w.ww.w.www.
    .w.ww.w.www.
    PPPPPPPPPPPP
    .w.ww.w.www.
    .w.ww.w.www.
    .w.ww.w.www.
    ............
    w..........w
    ww........ww`),
  scale: I(`............
    .llllllllll.
    lllwwwwwwlll
    llwwwPwwwwll
    llwwwwPwwwll
    lllwwwwwwlll
    llllllllllll
    llllllllllll
    llllllllllll
    llllllllllll
    .dddddddddd.
    ............`),
  check: I(`............
    ..........m.
    .........mm.
    ........mmm.
    .m.....mmm..
    .mm...mmm...
    .mmm.mmm....
    ..mmmmm.....
    ...mmm......
    ....m.......
    ............
    ............`),
  calendar: I(`..g......g..
    PPPPPPPPPPPP
    PPPPPPPPPPPP
    wwwwwwwwwwww
    wllwllwllwww
    wllwllwllwww
    wwwwwwwwwwww
    wllwPPwllwww
    wllwPPwllwww
    wwwwwwwwwwww
    wwwwwwwwwwww
    ............`),
  bag: I(`....dddd....
    ...d....d...
    ...d....d...
    .cccccccccc.
    .cwccccccCc.
    .cccMcccpCc.
    .ccMMMcpppc.
    .ccMMMcpPpc.
    .cccMccppcc.
    .cccccccCCc.
    .ccccccCCCc.
    ..cccccccc..`),
  lock: I(`............
    ....gggg....
    ...g....g...
    ...g....g...
    ..gggggggg..
    ..gggggggg..
    ..ggg..ggg..
    ..ggg..ggg..
    ..gggggggg..
    ..gggggggg..
    ............
    ............`),
  medal: I(`.PP......PP.
    .PpP....PpP.
    ..PpP..PpP..
    ...PpPPpP...
    ....yyyy....
    ...yyyyyy...
    ..yywwyyyY..
    ..ywyyyyyY..
    ..yyyyyyyY..
    ..yyyyyyYY..
    ...yyyyYY...
    ....YYYY....`),
  book: I(`............
    .dddd..dddd.
    dwwwwddwwwwd
    dwllwwwwllwd
    dwwwwddwwwwd
    dwllwwwwllwd
    dwwwwddwwwwd
    dwllwwwwllwd
    dwwwwddwwwwd
    ddddddddddd.
    .....dd.....
    ............`),
  sparkle: I(`.....w......
    .....w......
    ....www.....
    ..wwwwwww...
    ....www...p.
    .....w...ppp
    .....w....p.
    ............
    ..m.........
    .mmm....l...
    ..m.........
    ............`),
  clock: I(`....llll....
    ..llwwwwll..
    .lwwwkwwwwl.
    .lwwwkwwwwl.
    lwwwwkwwwwwl
    lwwwwkkkwwwl
    lwwwwwwwwwwl
    lwwwwwwwwwwl
    .lwwwwwwwwl.
    .lwwwwwwwwl.
    ..llwwwwll..
    ....llll....`),
  gear: I(`.....ll.....
    .ll.llll.ll.
    .llllllllll.
    ..lllddlll..
    .llld..dlll.
    llld....dlll
    llld....dlll
    .llld..dlll.
    ..lllddlll..
    .llllllllll.
    .ll.llll.ll.
    .....ll.....`),
  quest: I(`............
    .gg.........
    .ggPPP......
    .ggPppPPPP..
    .ggPppppppP.
    .ggPppyppP..
    .ggPpppppP..
    .ggPPPppppP.
    .gg...PPPP..
    .gg.........
    .gg.........
    ............`),
  mat: I(`............
    ............
    ...PPPPPP...
    ..PppppppP..
    .PppPPPPppP.
    .PpPppppPpP.
    .PpPpPPpPpP.
    .PpPpPppPpP.
    .PppPPppppP.
    ..PppppppPMM
    ...PPPPPPMmm
    ............`),
  bar: I(`............
    .MMMMMMMMMM.
    .mmmmmmmmmm.
    ..ll....ll..
    ..ll.ww.ll..
    ..llwwwwll..
    ..llwwwwll..
    ...lpppp....
    ....pppp....
    ....dddd....
    ....d..d....
    ....d..d....`),
  split: I(`............
    .....ww.....
    ....wwww....
    ....wwww....
    .....pp.....
    ...pppppp...
    ..p.pppp.p..
    ..p.pppp.p..
    ....dddd....
    llllddddllll
    llll....llll
    ............`),
  hands: I(`...ll..ll...
    ...ll..ll...
    ...ll..ll...
    ...dddddd...
    ....dddd....
    ....pppp....
    ....pppp....
    ...pppppp...
    ..ll.ww.ll..
    ..l.wwww.l..
    ..l.wwww.l..
    ..l..ww..l..`),
  peach: I(`......M.....
    .....MMmm...
    ...CCMmCC...
    ..CccCCcccC.
    .CcwccCccccC
    .CwccccCcccC
    .CccccccCccC
    .CccccccCccC
    .CcccccCcccC
    ..CccccCccC.
    ...CCccccC..
    .....CCCC...`),
  push: I(`............
    ............
    ............
    .ww.........
    wwwwpp......
    wwwwppppdd..
    .ww.pppppddd
    ...ll..pppdl
    ...ll.....ll
    ...ll......l
    ..lll.....ll
    gggggggggggg`),
} as const;
export type IconName = keyof typeof ICONS;
export const HABIT_ICONS: IconName[] = ["check", "drop", "moon", "shoe", "book", "heart", "sun", "sparkle", "star", "apple"];
