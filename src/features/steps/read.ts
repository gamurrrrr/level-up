/** Reads step counts out of pasted text, like the list the iPhone shortcut makes. Nothing is saved here. */
import { addDays, pad } from "@/utils/dates";

const MONTHS = ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"];
const M = `(${MONTHS.join("|")})[a-z]*\\.?`;
const DATE = new RegExp(`\\b(\\d{4})-(\\d{1,2})-(\\d{1,2})(?:T[\\d:.]+(?:Z|[+-]\\d\\d:?\\d\\d)?)?|\\b${M} (\\d{1,2})(?:st|nd|rd|th)?,? (\\d{4})|\\b(\\d{1,2})\\.? ${M},? (\\d{4})|\\b(\\d{1,4})[/.](\\d{1,2})[/.](\\d{2,4})\\b`, "gi");
const day = (y: number, m: number, d: number): string | null => {
  const x = new Date(y, m - 1, d, 12);
  return m >= 1 && m <= 12 && x.getMonth() === m - 1 && x.getDate() === d ? `${y}-${pad(m)}-${pad(d)}` : null;
};
export interface StepDay { date: string; steps: number }
/** null means the text couldn't be read for certain. A guess about which day a number belongs to would spoil the chart. */
export function readSteps(text: string, today: string): StepDay[] | null {
  const recent = (d: string | null): d is string => !!d && d <= today && d > addDays(today, -366);
  const dates: (string | null)[] = [];
  const rest = text.replace(/[\u00a0\u202f]/g, " ").replace(DATE, (...a) => {
    const g = a.slice(1, 13) as (string | undefined)[], n = (i: number) => Number(g[i]);
    if (g[0]) dates.push(day(n(0), n(1), n(2)));
    else if (g[3]) dates.push(day(n(5), MONTHS.indexOf(g[3].toLowerCase()) + 1, n(4)));
    else if (g[7]) dates.push(day(n(8), MONTHS.indexOf(g[7].toLowerCase()) + 1, n(6)));
    else if (g[9]!.length === 4) dates.push(day(n(9), n(10), n(11)));
    else {
      // 05/01/2027 can be May 1 or January 5. Only accept it when just one of the two can be right.
      const y = n(11) < 100 ? 2000 + n(11) : n(11), both = [...new Set([day(y, n(9), n(10)), day(y, n(10), n(9))].filter(recent))];
      dates.push(both.length === 1 ? both[0] : null);
    }
    return " ";
  }).replace(/\b\d{1,2}:\d{2}(?::\d{2})?(?:\s*[ap]\.?m\b\.?)?/gi, " ");
  const numbers = [...rest.matchAll(/\d{1,3}(?:,\d{3})+(?:\.\d+)?|\d+(?:\.\d+)?/g)].map((m) => Math.round(Number(m[0].replace(/,/g, ""))));
  if (!numbers.length || numbers.some((n) => n > 200_000)) return null;
  if (!dates.length) return numbers.length === 1 ? [{ date: today, steps: numbers[0] }] : null;
  if (dates.length !== numbers.length || !dates.every(recent) || new Set(dates).size !== dates.length) return null;
  const days = dates.map((date, i) => ({ date: date!, steps: numbers[i] })).filter((d) => d.steps > 0);
  // "The last 7 days" starts in the middle of a day, so the day 7 days ago is only partly counted. Leave it out.
  return (days.length > 1 ? days.filter((d) => d.date !== addDays(today, -7)) : days).sort((a, b) => b.date.localeCompare(a.date));
}
