/** Common foods that work offline. Values are USDA reference numbers (public domain), via the TempoLife dataset (CC-BY-4.0). */
import raw from "./commonFoods.json";
import type { Food } from "@/types/schema";

export type CommonFood = Food & { aliases: string[] };
export const COMMON_FOODS: CommonFood[] = raw.map(({ ref: _ref, ...f }) => ({ ...f, source: "common" as const, updatedAt: 0 }));
export const COMMON_BY_ID = new Map(COMMON_FOODS.map((f) => [f.id, f]));
const words = (s: string) => s.toLowerCase().normalize("NFKD").replace(/[^a-z0-9% ]/g, " ").split(/\s+/).filter(Boolean);
/** Ranks foods by how well the name matches what was typed. */
export function matchFoods<T extends { name: string; brand?: string; aliases?: string[]; uses?: number }>(foods: T[], query: string, limit = 25): T[] {
  const q = words(query);
  if (!q.length) return [];
  const text = q.join(" ");
  return foods
    .map((f) => {
      const names = [f.name, ...(f.aliases ?? [])].map((n) => words(n).join(" "));
      const all = words([f.name, f.brand ?? "", ...(f.aliases ?? [])].join(" "));
      if (!q.every((w) => all.some((a) => a.startsWith(w) || (w.length > 3 && w.endsWith("s") && a.startsWith(w.slice(0, -1)))))) return null;
      const score = (names.includes(text) ? 100 : 0) + (names[0].startsWith(text) ? 40 : 0) + (names.some((n) => n.startsWith(text)) ? 20 : 0) + Math.min(20, f.uses ?? 0) - names[0].length / 10;
      return { f, score };
    })
    .filter((x) => x !== null).sort((a, b) => b.score - a.score).slice(0, limit).map((x) => x.f);
}
