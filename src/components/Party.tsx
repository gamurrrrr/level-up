/** Pixel confetti and the celebration pop-up. */
import { useMemo } from "react";
import { useUi } from "@/store/ui";
import { CoachSprite, Icon } from "@/pixel/Px";
import { Btn } from "./ui";

export function Confetti() {
  const bits = useMemo(() => Array.from({ length: 40 }, (_, i) => ({ left: Math.random() * 100, dx: `${Math.random() * 120 - 60}px`, delay: Math.random() * 0.5, time: 1.4 + Math.random(), size: 6 + Math.round(Math.random() * 2) * 2, c: ["#c9adf7", "#ff9ecb", "#9fe6cf", "#ffe08a", "#a5d8ff"][i % 5] })), []);
  return <div aria-hidden className="pointer-events-none fixed inset-0 z-60 overflow-hidden motion-reduce:hidden">{bits.map((b, i) => <span key={i} className="absolute -top-3" style={{ left: `${b.left}%`, width: b.size, height: b.size, background: b.c, ["--dx" as string]: b.dx, animation: `confetti ${b.time}s steps(24) ${b.delay}s both` }} />)}</div>;
}
export function PartyLayer() {
  const p = useUi((s) => s.party[0]);
  const next = useUi((s) => s.nextParty);
  if (!p) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-6" role="dialog" aria-modal="true" aria-label={p.title} onClick={next}>
      <Confetti key={p.id} />
      <div className="pop card w-full max-w-80 border-sun p-6 text-center" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-end justify-center gap-3"><CoachSprite mood={p.mood ?? "cheer"} size={96} />{p.icon && <Icon name={p.icon} size={56} />}</div>
        <h2 className="mt-4 text-2xl">{p.title}</h2><p className="mt-1 text-dim">{p.text}</p>
        <Btn autoFocus className="mt-5 w-full" onClick={next}>Yay!</Btn>
      </div>
    </div>
  );
}
