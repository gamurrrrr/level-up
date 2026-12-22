/** Pick one routine as this week's focus and the days you'd like to do it. Those days then show on Home. */
import { useLiveQuery } from "dexie-react-hooks";
import { Check } from "lucide-react";
import { db } from "@/database/db";
import type { Routine } from "@/types/schema";
import { Card, CardHead, DayPicker, List } from "@/components/ui";
import { describeDays } from "@/utils/dates";
import { cx, plural } from "@/utils/misc";
import { saveRoutine, SUGGESTED } from "../mobility/routines";

export function MobilityFocus({ focus, onPick }: { focus: string | undefined; onPick: (id: string) => void }) {
  const mine = useLiveQuery(() => db.routines.toArray(), []);
  if (!mine) return null;
  const all: Routine[] = [...mine.filter((r) => r.items.length), ...SUGGESTED.filter((s) => !mine.some((m) => m.id === s.id))];
  return (
    <Card>
      <CardHead icon="stretch" title="Mobility focus" />
      <p className="mb-1 text-sm text-dim">Pick one routine, then the days. The days stay until you change them.</p>
      <List>{all.map((r) => {
        const on = r.id === focus;
        return <div key={r.id} className="py-1"><button type="button" aria-pressed={on} onClick={() => onPick(r.id)} className="flex min-h-12 w-full items-center gap-3 text-left"><span className={cx("flex size-6 flex-none items-center justify-center rounded-full border-2", on ? "border-main bg-main text-night" : "border-line")}>{on && <Check size={16} />}</span><span><span className="block font-bold">{r.name}</span><span className="block text-sm text-dim">{plural(r.items.length, "stretch", "stretches")}{r.days.length ? `. ${describeDays(r.days)}` : ""}</span></span></button>
          {on && <div className="py-2"><DayPicker value={r.days} onChange={(days) => void saveRoutine({ ...r, days })} /></div>}</div>;
      })}</List>
    </Card>
  );
}
