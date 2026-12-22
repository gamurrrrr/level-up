export const uid = (): string =>
  typeof crypto.randomUUID === "function" ? crypto.randomUUID() : Array.from(crypto.getRandomValues(new Uint8Array(16)), (b) => b.toString(16).padStart(2, "0")).join("");

const KG_PER_LB = 0.45359237;
export type Unit = "kg" | "lb";
/** Weights are stored in kg. These two convert only for showing and typing. */
export const fromKg = (kg: number, unit: Unit): number => {
  const v = unit === "kg" ? kg : kg / KG_PER_LB;
  return Math.round(v * 100) / 100;
};
export const toKg = (v: number, unit: Unit): number => (unit === "kg" ? v : v * KG_PER_LB);
const tidy = (n: number, digits = 1) => String(Number(n.toFixed(digits)));
export const showWeight = (kg: number, unit: Unit): string => `${tidy(fromKg(kg, unit), 2)} ${unit}`;
export const showVolume = (kg: number, unit: Unit): string => `${Math.round(fromKg(kg, unit)).toLocaleString()} ${unit}`;
export const num = (n: number, digits = 0): string => Number(n.toFixed(digits)).toLocaleString();
export const plural = (n: number, one: string, many = `${one}s`): string => `${num(n)} ${n === 1 ? one : many}`;
export const sum = (xs: number[]): number => xs.reduce((a, b) => a + b, 0);
export const mean = (xs: number[]): number | null => (xs.length ? sum(xs) / xs.length : null);
export const cx = (...parts: (string | false | null | undefined)[]): string => parts.filter(Boolean).join(" ");
/** Reads what someone typed into a number box. Accepts a comma as the decimal mark. */
export const parseNum = (s: string): number | null => {
  const t = s.trim().replace(",", ".");
  if (!t) return null;
  const n = Number(t);
  return Number.isFinite(n) && n >= 0 ? n : null;
};
export const move = <T>(xs: T[], from: number, to: number): T[] => {
  if (to < 0 || to >= xs.length) return xs;
  const copy = [...xs];
  copy.splice(to, 0, ...copy.splice(from, 1));
  return copy;
};
/** Only web links are ever opened. Stops things like "javascript:" links from a bad backup file. */
export const safeUrl = (s: string | undefined): string | null => {
  if (!s) return null;
  try {
    const u = new URL(s);
    return u.protocol === "https:" || u.protocol === "http:" ? u.href : null;
  } catch {
    return null;
  }
};
