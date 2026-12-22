import { useState } from "react";
import { useLiveQuery } from "dexie-react-hooks";
import { db } from "@/database/db";
import type { MetricKind } from "@/types/schema";
import { useSettings, useToday } from "@/hooks/data";
import { Btn, Field, NumInput, Sheet } from "@/components/ui";
import { fromKg, num, toKg, type Unit } from "@/utils/misc";
import { midDay } from "@/utils/dates";
import { toast } from "@/store/ui";
import { saveMetric } from "./daily";

export const METRIC_NAME: Record<MetricKind, string> = { weight: "Body weight", steps: "Steps", waist: "Waist", hips: "Hips", chest: "Chest", arm: "Arm", thigh: "Thigh" };
/** Body weight follows your kg or lb choice. Tape measurements are in cm with kg, and inches with lb. */
export const metricUnit = (k: MetricKind, u: Unit): string => (k === "weight" ? u : k === "steps" ? "steps" : u === "kg" ? "cm" : "in");
export const showMetric = (k: MetricKind, v: number, u: Unit): number => (k === "weight" ? Math.round(fromKg(v, u) * 10) / 10 : k === "steps" || u === "kg" ? v : Math.round((v / 2.54) * 10) / 10);
const store = (k: MetricKind, v: number, u: Unit) => (k === "weight" ? toKg(v, u) : k === "steps" || u === "kg" ? v : v * 2.54);

export function MetricSheet({ kind, onClose }: { kind: MetricKind | null; onClose: () => void }) {
  return <Sheet open={kind !== null} onClose={onClose} title={kind ? METRIC_NAME[kind] : ""}>{kind && <Form key={kind} kind={kind} onClose={onClose} />}</Sheet>;
}
function Form({ kind, onClose }: { kind: MetricKind; onClose: () => void }) {
  const { unit } = useSettings();
  const today = useToday();
  const [date, setDate] = useState(today);
  const [value, setValue] = useState<number | null>(null);
  const last = useLiveQuery(async () => (await db.metrics.where("[kind+date]").between([kind, ""], [kind, "\uffff"]).last()) ?? null, [kind]);
  const u = metricUnit(kind, unit);
  return (
    <>
      <Field label={`${METRIC_NAME[kind]} (${u})`} hint={last ? `Last: ${num(showMetric(kind, last.value, unit), 1)} ${u}, ${midDay(last.date)}` : undefined}><NumInput whole={kind === "steps"} value={value} onChange={setValue} /></Field>
      <Field label="Day"><input type="date" className="field" value={date} max={today} onChange={(e) => e.target.value && setDate(e.target.value)} /></Field>
      {kind === "steps" && <p className="text-sm text-dim">Web apps cannot read Apple Health, so copy the number from your Health app.</p>}
      <Btn className="w-full" disabled={!value} onClick={async () => { await saveMetric(kind, store(kind, value!, unit), date); toast("Saved"); onClose(); }}>Save</Btn>
    </>
  );
}
