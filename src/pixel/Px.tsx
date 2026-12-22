import { memo, useEffect, useRef } from "react";
import { DEMOS, DEMO_H, DEMO_W, drawDemo } from "./demos";
import { coachGrid, ICONS, PALETTE, type IconName, type Mood } from "./sprites";

/** Draws a text grid as crisp SVG squares. Side-by-side squares of one colour become one rectangle. */
export const Px = memo(function Px({ grid, size, label, className }: { grid: readonly string[]; size: number; label?: string; className?: string }) {
  const w = grid[0].length, h = grid.length;
  const rects: { x: number; y: number; n: number; c: string }[] = [];
  grid.forEach((row, y) => { for (let x = 0; x < row.length; ) { const c = row[x]; let n = 1; while (row[x + n] === c) n++; if (c !== ".") rects.push({ x, y, n, c }); x += n; } });
  return (
    <svg viewBox={`0 0 ${w} ${h}`} width={size} height={(size * h) / w} shapeRendering="crispEdges" className={className} style={{ flex: "none" }} {...(label ? { role: "img", "aria-label": label } : { "aria-hidden": true })}>
      {rects.map((r) => <rect key={`${r.x},${r.y}`} x={r.x} y={r.y} width={r.n} height={1} fill={PALETTE[r.c]} />)}
    </svg>
  );
});
export const Icon = ({ name, size = 24, className, label }: { name: IconName; size?: number; className?: string; label?: string }) => <Px grid={ICONS[name] ?? ICONS.star} size={size} className={className} label={label} />;

const COACH = Object.fromEntries((["happy", "cheer", "think", "care", "rest", "wink"] as Mood[]).map((m) => [m, coachGrid(m)])) as Record<Mood, string[]>;
export const isMood = (s: string): s is Mood => s in COACH;
export const CoachSprite = ({ mood = "happy", size = 72, still }: { mood?: Mood; size?: number; still?: boolean }) => <Px grid={COACH[mood]} size={size} className={still ? "" : "bob"} label="Pip the coach" />;

/** The looping pixel demonstration of an exercise. Pauses when off screen to save battery. */
export function DemoCanvas({ demo, name, className }: { demo?: string; name: string; className?: string }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const d = demo ? DEMOS[demo] : undefined;
  useEffect(() => {
    const canvas = ref.current, ctx = canvas?.getContext("2d");
    if (!canvas || !ctx || !d) return;
    drawDemo(ctx, d, 0);
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) { drawDemo(ctx, d, 1); return; }
    let frame = 0, last = 0, visible = true;
    const tick = (now: number) => {
      frame = requestAnimationFrame(tick);
      if (!visible || now - last < 80) return; // about 12 pictures a second, like an old game
      last = now;
      const phase = (now % 3200) / 3200;
      const t = d.still ? (1 - Math.cos(phase * 2 * Math.PI)) / 8 : (1 - Math.cos(phase * 2 * Math.PI)) / 2;
      drawDemo(ctx, d, t);
    };
    const seen = new IntersectionObserver(([e]) => { visible = e.isIntersecting; });
    seen.observe(canvas);
    frame = requestAnimationFrame(tick);
    return () => { cancelAnimationFrame(frame); seen.disconnect(); };
  }, [d]);
  if (!d) return null;
  return <canvas ref={ref} width={DEMO_W} height={DEMO_H} className={className} style={{ imageRendering: "pixelated", aspectRatio: "4 / 3" }} role="img" aria-label={`Pixel animation of ${name}`} />;
}
