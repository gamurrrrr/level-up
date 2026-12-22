import { Check, Minus, Plus } from "lucide-react";
import type { Habit } from "@/types/schema";
import { Icon } from "@/pixel/Px";
import { HABIT_ICONS, type IconName } from "@/pixel/sprites";
import { IconBtn } from "@/components/ui";
import { habitDone } from "../gamification/logic";
import { cx, num } from "@/utils/misc";

export const habitIcon = (h: Habit): IconName => (HABIT_ICONS as string[]).includes(h.icon) ? (h.icon as IconName) : "check";
export function HabitRow({ habit: h, value, onChange }: { habit: Habit; value: number; onChange: (v: number) => void }) {
  const done = habitDone(h, value);
  // Count in steps that suit the goal: 1 for glasses, 0.5 for hours of sleep.
  const step = h.target >= 1000 ? 500 : h.target >= 100 ? 50 : /hour|hr/i.test(h.unit ?? "") ? 0.5 : 1;
  return (
    <div className="flex min-h-14 items-center gap-3 py-1.5">
      <Icon name={habitIcon(h)} size={24} />
      <span className="min-w-0 flex-1"><span className={cx("block font-bold break-words", done && "text-mint")}>{h.name}</span>{h.kind === "count" && <span className="text-sm text-dim">{num(value, 1)} of {num(h.target, 1)} {h.unit}</span>}</span>
      {h.kind === "check" ? <button type="button" aria-pressed={done} aria-label={h.name} onClick={() => onChange(done ? 0 : 1)} className={cx("flex size-12 flex-none items-center justify-center rounded-xl border-2", done ? "pop border-mint bg-mint text-night" : "border-line bg-raised text-dim")}><Check strokeWidth={3} /></button>
        : <span className="flex">{<IconBtn label={`Less ${h.name}`} disabled={value <= 0} onClick={() => onChange(Math.max(0, value - step))}><Minus size={20} /></IconBtn>}<IconBtn label={`More ${h.name}`} className={cx("border-2", done ? "border-mint text-mint" : "border-line")} onClick={() => onChange(value + step)}><Plus size={20} /></IconBtn></span>}
    </div>
  );
}
