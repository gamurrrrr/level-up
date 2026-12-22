/** Charts. One series each, with the same quiet style everywhere. Gaps in your data stay gaps. */
import { Bar, BarChart, CartesianGrid, Line, LineChart, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { fromDay, shortDay } from "@/utils/dates";
import { num } from "@/utils/misc";

export interface Point { date: string; value: number }
const axis = { tick: { fill: "#bdaed3", fontSize: 12 }, axisLine: false, tickLine: false } as const;
const tip = { contentStyle: { background: "#2b2139", border: "2px solid #41325a", borderRadius: 10, color: "#f7effe" }, labelStyle: { color: "#bdaed3" }, itemStyle: { color: "#f7effe" }, cursor: { fill: "#ffffff0d", stroke: "#41325a" } } as const;

/** A line over real dates, so a two-week gap looks like two weeks. */
export function TrendChart({ data, unit, color = "var(--main)", digits = 1, goal, label }: { data: Point[]; unit: string; color?: string; digits?: number; goal?: number | null; label: string }) {
  const rows = data.map((d) => ({ t: fromDay(d.date).getTime(), value: d.value }));
  const day = (t: unknown) => { const d = new Date(Number(t)); return d.toLocaleDateString(undefined, { month: "short", day: "numeric" }); };
  return (
    <figure role="img" aria-label={`${label}. ${data.length ? `From ${num(data[0].value, digits)} to ${num(data.at(-1)!.value, digits)} ${unit}` : "No data"}`}>
      <ResponsiveContainer width="100%" height={180}>
        <LineChart data={rows} margin={{ top: 8, right: 10, left: 2, bottom: 0 }}>
          <CartesianGrid stroke="#41325a" strokeOpacity={0.5} vertical={false} />
          <XAxis dataKey="t" type="number" scale="time" domain={["dataMin", "dataMax"]} tickFormatter={day} minTickGap={40} {...axis} />
          <YAxis width={48} domain={["auto", "auto"]} tickFormatter={(v: number) => num(v, v % 1 ? 1 : 0)} {...axis} />
          {goal ? <ReferenceLine y={goal} stroke="#ffe08a" strokeDasharray="4 4" label={{ value: "Goal", fill: "#ffe08a", fontSize: 12, position: "insideTopRight" }} /> : null}
          <Tooltip separator=": " {...tip} labelFormatter={day} formatter={(v) => [`${num(Number(v), digits)} ${unit}`, label]} />
          <Line type="linear" dataKey="value" stroke={color} strokeWidth={2} dot={data.length < 40 ? { r: 4, fill: color, stroke: "#1f1829", strokeWidth: 2 } : false} activeDot={{ r: 6 }} isAnimationActive={false} />
        </LineChart>
      </ResponsiveContainer>
    </figure>
  );
}
export function BarsChart({ data, unit, color = "var(--main)", label, digits = 0, goal }: { data: Point[]; unit: string; color?: string; label: string; digits?: number; goal?: number | null }) {
  return (
    <figure role="img" aria-label={`${label}, ${data.length} bars`}>
      <ResponsiveContainer width="100%" height={180}>
        <BarChart data={data} margin={{ top: 8, right: 10, left: 2, bottom: 0 }}>
          <CartesianGrid stroke="#41325a" strokeOpacity={0.5} vertical={false} />
          <XAxis dataKey="date" tickFormatter={shortDay} minTickGap={24} {...axis} />
          <YAxis width={48} allowDecimals={false} tickFormatter={(v: number) => num(v)} {...axis} />
          {goal ? <ReferenceLine y={goal} stroke="#ffe08a" strokeDasharray="4 4" /> : null}
          <Tooltip separator=": " {...tip} labelFormatter={(d) => shortDay(String(d))} formatter={(v) => [`${num(Number(v), digits)} ${unit}`, label]} />
          <Bar dataKey="value" fill={color} radius={[3, 3, 0, 0]} maxBarSize={28} isAnimationActive={false} />
        </BarChart>
      </ResponsiveContainer>
    </figure>
  );
}
