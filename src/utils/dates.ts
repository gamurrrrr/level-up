/** Small date helpers. Days are "YYYY-MM-DD" in the phone's own time zone. */
export const pad = (n: number) => String(n).padStart(2, "0");
export const toDay = (d: Date | number = new Date()): string => {
  const x = new Date(d);
  return `${x.getFullYear()}-${pad(x.getMonth() + 1)}-${pad(x.getDate())}`;
};
/** Noon avoids trouble on the days the clocks change. */
export const fromDay = (s: string): Date => {
  const [y, m, d] = s.split("-").map(Number);
  return new Date(y, m - 1, d, 12);
};
export const addDays = (s: string, n: number): string => {
  const d = fromDay(s);
  d.setDate(d.getDate() + n);
  return toDay(d);
};
export const daysBetween = (a: string, b: string): number => Math.round((fromDay(b).getTime() - fromDay(a).getTime()) / 86_400_000);
/** Monday is 0, Sunday is 6. */
export const weekday = (s: string): number => (fromDay(s).getDay() + 6) % 7;
export const weekStart = (s: string): string => addDays(s, -weekday(s));
export const DAY_NAMES = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];
export const DAY_SHORT = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
export const ALL_DAYS = [0, 1, 2, 3, 4, 5, 6];
export const niceDay = (s: string, today = toDay()): string => {
  const diff = daysBetween(today, s);
  if (diff === 0) return "Today";
  if (diff === -1) return "Yesterday";
  if (diff === 1) return "Tomorrow";
  const sameYear = s.slice(0, 4) === today.slice(0, 4);
  return fromDay(s).toLocaleDateString(undefined, { weekday: "short", month: "short", day: "numeric", ...(sameYear ? {} : { year: "numeric" }) });
};
/** The same, for the middle of a sentence: "today", but still "Sat, Dec 12". */
export const midDay = (s: string, today = toDay()): string => niceDay(s, today).replace(/^(Today|Yesterday|Tomorrow)$/, (w) => w.toLowerCase());
export const shortDay = (s: string): string => fromDay(s).toLocaleDateString(undefined, { month: "short", day: "numeric" });
/** "Dec 12", with the year added when it is not this year. */
export const yearDay = (s: string, today = toDay()): string => (s.slice(0, 4) === today.slice(0, 4) ? shortDay(s) : fromDay(s).toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" }));
export const clock = (totalSec: number): string => {
  const s = Math.max(0, Math.round(totalSec));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  return h ? `${h}:${pad(m)}:${pad(s % 60)}` : `${m}:${pad(s % 60)}`;
};
export const describeDays = (days: number[]): string => {
  if (days.length === 7) return "Every day";
  if (!days.length) return "No set days";
  return [...days].sort().map((d) => DAY_SHORT[d]).join(", ");
};
