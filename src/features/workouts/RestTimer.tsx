import { useEffect, useRef } from "react";
import { useRest } from "@/store/ui";
import { useNow, useSettings } from "@/hooks/data";
import { Bar, Btn } from "@/components/ui";
import { clock } from "@/utils/dates";
import { playTune } from "@/utils/sound";

export function RestTimer() {
  const { rest, add, stop } = useRest();
  const { rest: opts } = useSettings();
  const now = useNow(!!rest, 250);
  const rang = useRef(0);
  const left = rest ? (rest.endsAt - now) / 1000 : 0;
  useEffect(() => {
    if (!rest || left > 0 || rang.current === rest.endsAt) return;
    rang.current = rest.endsAt;
    // Only ring if it ended just now, not if you come back an hour later.
    if (left > -3) { if (opts.sound) playTune("rest"); navigator.vibrate?.([200, 100, 200]); }
    const t = setTimeout(stop, left > -3 ? 4000 : 0);
    return () => clearTimeout(t);
  }, [rest, left <= 0, opts.sound, stop]);
  if (!rest) return null;
  const over = left <= 0;
  return (
    <div className="rise card border-main bg-raised p-3" role="timer" aria-label="Rest timer">
      <div className="mb-2 flex items-center gap-3">
        <span className="font-pixel text-3xl leading-none tabular-nums">{over ? "Go!" : clock(Math.ceil(left))}</span>
        <span className="min-w-0 flex-1 truncate text-sm text-dim">{over ? "Rest is over" : `Rest after ${rest.label}`}</span>
        <Btn look="soft" className="min-h-11 px-2.5 text-sm" aria-label="15 seconds less" onClick={() => add(-15)}>-15</Btn>
        <Btn look="soft" className="min-h-11 px-2.5 text-sm" aria-label="15 seconds more" onClick={() => add(15)}>+15</Btn>
        <Btn className="min-h-11 px-3 text-sm" onClick={stop}>{over ? "OK" : "Skip"}</Btn>
      </div>
      <Bar label="Rest left" value={Math.max(0, left)} max={rest.total} blocks={24} color="var(--color-mint)" />
    </div>
  );
}
