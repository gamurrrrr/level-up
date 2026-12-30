/** Brings steps from a Garmin watch in through Apple Health and an iPhone shortcut. No Garmin password or key is involved. */
import { useState } from "react";
import { useLiveQuery } from "dexie-react-hooks";
import { ClipboardPaste } from "lucide-react";
import { db } from "@/database/db";
import { useToday } from "@/hooks/data";
import { Btn, Card, CardHead, Field, List, Note, PageHead } from "@/components/ui";
import { niceDay } from "@/utils/dates";
import { num, plural } from "@/utils/misc";
import { toast } from "@/store/ui";
import { saveSteps } from "../daily";
import { readSteps, type StepDay } from "./read";

export function GarminPage() {
  const today = useToday();
  const [text, setText] = useState("");
  const [say, setSay] = useState("");
  /** Days you ticked or unticked yourself. Otherwise every day is on, except when it would lower a number you already have. */
  const [mine, setMine] = useState<Record<string, boolean>>({});
  const saved = useLiveQuery(async () => new Map((await db.metrics.where("[kind+date]").between(["steps", ""], ["steps", "\uffff"]).toArray()).map((m) => [m.date, m.value])), []);
  if (!saved) return null;
  const days = text.trim() ? readSteps(text, today) : [];
  const isOn = (d: StepDay) => mine[d.date] ?? d.steps > (saved.get(d.date) ?? 0);
  const on = (days ?? []).filter(isOn);
  const paste = async () => { setSay(""); setMine({}); try { setText(await navigator.clipboard.readText()); } catch { setSay("Press and hold in the box, then tap Paste."); } };
  const save = async () => { const undo = await saveSteps(on); toast(`Steps saved for ${plural(on.length, "day")}`, () => void undo()); setText(""); setMine({}); };
  return (
    <div className="space-y-4">
      <PageHead back={true} title="Garmin steps" sub="From your watch, in a few taps" />
      <Card className="space-y-3">
        <CardHead icon="shoe" title="Bring in my steps" />
        <p className="text-sm text-dim">Run your "Copy steps" shortcut, come back here and tap Paste.</p>
        <Btn className="w-full" onClick={() => void paste()}><ClipboardPaste size={18} /> Paste my steps</Btn>
        {say && <p role="status" className="text-sm text-peach">{say}</p>}
        <Field label="Or paste here yourself"><textarea className="field" rows={3} value={text} onChange={(e) => { setText(e.target.value); setMine({}); }} /></Field>
        {days === null && <Note tone="warn">I couldn't tell which number belongs to which day, so nothing was saved. Each day needs a date and one number, like 2026-12-30 8412. A single number on its own counts as today.</Note>}
        {!!days?.length && <>
          <List>{days.map((d) => { const was = saved.get(d.date); return <label key={d.date} className="flex min-h-12 items-center gap-3 py-1.5"><input type="checkbox" className="size-6 flex-none accent-[var(--main)]" checked={isOn(d)} onChange={() => setMine({ ...mine, [d.date]: !isOn(d) })} /><span className="min-w-0 flex-1"><span className="block font-bold">{niceDay(d.date, today)}</span>{was !== undefined && <span className="block text-sm text-dim">{was === d.steps ? "Already saved" : `Saved now: ${num(was)}`}</span>}</span><span className="font-bold tabular-nums">{num(d.steps)}</span></label>; })}</List>
          <Btn className="w-full" disabled={!on.length} onClick={() => void save()}>{on.length ? `Save ${plural(on.length, "day")}` : "Nothing new to save"}</Btn>
        </>}
      </Card>
      <Card className="space-y-3">
        <CardHead icon="sparkle" title="Set it up once" />
        <p className="font-bold">1. Send Garmin steps to Apple Health</p>
        <p className="text-sm text-dim">In the Garmin Connect app, tap More, Settings, Connected Apps, Apple Health, and allow Steps.</p>
        <p className="font-bold">2. Make the shortcut</p>
        <ol className="list-decimal space-y-2 pl-5 text-sm">
          <li>Open Apple's <b>Shortcuts</b> app and tap <b>+</b>.</li>
          <li>Add <b>Find Health Samples</b>. Set the type to <b>Steps</b> and the start date to <b>is in the last 7 days</b>.</li>
          <li>Tap <b>Add Filter</b> and choose <b>Source</b> is <b>Connect</b>. That's Garmin. Without it, steps your iPhone counted are added on top.</li>
          <li>Set <b>Group By</b> to <b>Day</b>.</li>
          <li>Add <b>Repeat with Each</b>. Inside it, add <b>Text</b>.</li>
          <li>In the Text box, put <b>Repeat Item</b>, a space, and <b>Repeat Item</b> again. Tap the first one and choose <b>Start Date</b>. Tap the second and choose <b>Value</b>.</li>
          <li>Under <b>End Repeat</b>, add <b>Copy to Clipboard</b> and make sure it copies <b>Repeat Results</b>.</li>
          <li>Name it "Copy steps". Run it once and allow it to read your steps.</li>
        </ol>
        <p className="text-sm text-dim">Tip: open Garmin Connect first so your watch can sync. Some names can differ a little between iPhone versions. This is free, and your steps stay on this phone.</p>
      </Card>
    </div>
  );
}
