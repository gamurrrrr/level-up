/**
 * Reads a shopping list, order history or receipt that you exported or copied yourself.
 * There is no connection to Walmart here on purpose. See README.md in this folder for why.
 */
import { toDay } from "@/utils/dates";

export interface ImportedItem { name: string; brand?: string; quantity?: string; purchaseDate?: string; category: string }

/** Splits CSV text into rows. Handles quotes, commas inside quotes, and tab or semicolon files. */
export function parseCsv(text: string): string[][] {
  const src = text.replace(/^\uFEFF/, "");
  const first = src.split(/\r?\n/, 1)[0];
  const sep = [",", "\t", ";"].map((s) => [s, first.split(s).length] as const).sort((a, b) => b[1] - a[1])[0][0];
  const rows: string[][] = [];
  let row: string[] = [], cell = "", quoted = false;
  for (let i = 0; i < src.length; i++) {
    const c = src[i];
    if (quoted) { if (c === '"') { if (src[i + 1] === '"') { cell += '"'; i++; } else quoted = false; } else cell += c; }
    else if (c === '"') quoted = true;
    else if (c === sep) { row.push(cell); cell = ""; }
    else if (c === "\n" || c === "\r") { if (c === "\r" && src[i + 1] === "\n") i++; row.push(cell); rows.push(row); row = []; cell = ""; }
    else cell += c;
  }
  if (cell || row.length) { row.push(cell); rows.push(row); }
  return rows.map((r) => r.map((x) => x.trim())).filter((r) => r.some(Boolean));
}

const HEAD = {
  name: /^(product|item|title|description|name)( ?(name|description|title))?$/i,
  brand: /^brand/i, quantity: /^(qty|quantity|count|units?|shipped quantity)$/i, date: /date|ordered|purchased/i, category: /^(category|department|aisle)$/i,
};
const CATEGORIES: [string, RegExp][] = [
  ["Meat and fish", /chicken|beef|turkey|pork|bacon|ham|sausage|salmon|tuna|fish|shrimp|steak/i],
  ["Frozen", /frozen|ice cream|pizza/i],
  ["Dairy and eggs", /milk|yogh?urt|cheese|egg|butter|cream/i],
  ["Fruit and veg", /apple|banana|berry|berries|grape|orange|lettuce|spinach|tomato|potato|onion|pepper|carrot|broccoli|vegetable|fruit|avocado|cucumber|salad/i],
  ["Bread and grains", /bread|rice|pasta|tortilla|oat|cereal|bagel|flour|wrap|noodle/i],
  ["Snacks and drinks", /chips|cookie|chocolate|juice|soda|water|coffee|tea|bar\b|cracker|snack/i],
];
export const GROCERY_CATEGORIES = [...CATEGORIES.map(([n]) => n), "Pantry", "Other"];
export const guessCategory = (name: string): string => CATEGORIES.find(([, re]) => re.test(name))?.[0] ?? "Other";

const readDate = (s: string | undefined): string | undefined => {
  if (!s) return undefined;
  const iso = /^(\d{4}-\d{2}-\d{2})/.exec(s);
  if (iso) return iso[1];
  // 03/04/2026 could be March or April, so a slash date is only used when it can mean one thing.
  const slash = /^(\d{1,2})[/.](\d{1,2})[/.](\d{4})$/.exec(s);
  if (slash) { const [a, b] = [Number(slash[1]), Number(slash[2])]; if (a <= 12 && b <= 12 && a !== b) return undefined; const [m, d] = a > 12 ? [b, a] : [a, b]; return `${slash[3]}-${String(m).padStart(2, "0")}-${String(d).padStart(2, "0")}`; }
  const t = Date.parse(s);
  return Number.isNaN(t) ? undefined : toDay(t);
};

/** Reads a CSV with a header row. Returns null when no product column can be found. */
export function importCsv(text: string): ImportedItem[] | null {
  const rows = parseCsv(text);
  if (rows.length < 2) return null;
  const col = (re: RegExp) => rows[0].findIndex((h) => re.test(h));
  const at = { name: col(HEAD.name), brand: col(HEAD.brand), quantity: col(HEAD.quantity), date: col(HEAD.date), category: col(HEAD.category) };
  if (at.name < 0) return null;
  const seen = new Map<string, ImportedItem>();
  for (const r of rows.slice(1)) {
    const name = r[at.name]?.slice(0, 200);
    if (!name) continue;
    const date = readDate(r[at.date]);
    const item: ImportedItem = {
      name, category: r[at.category] || guessCategory(name),
      ...(r[at.brand] ? { brand: r[at.brand] } : {}), ...(r[at.quantity] ? { quantity: r[at.quantity] } : {}), ...(date ? { purchaseDate: date } : {}),
    };
    const old = seen.get(name.toLowerCase());
    if (!old || (item.purchaseDate ?? "") > (old.purchaseDate ?? "")) seen.set(name.toLowerCase(), item);
  }
  return [...seen.values()];
}

const NOT_FOOD = /\b(sub ?total|total|tax|hst|gst|pst|change|cash|debit|credit|visa|mastercard|amex|balance|approval|account|store|cashier|terminal|thank you|survey|save money|live better|items? sold|tend(er)?|ref(erence)?|tel|phone|manager|receipt|order (number|#|date|total)|delivery|pickup|payment|savings|discount|st#|op#|te#|tr#)\b/i;
/** Reads pasted receipt or list text, one product per line. You tick what to keep before anything is saved. */
export function importLines(text: string): ImportedItem[] {
  const seen = new Set<string>();
  return text.split(/\r?\n/).flatMap((line) => {
    if (NOT_FOOD.test(line) || /https?:|@/.test(line)) return [];
    const qty = /^\s*(\d{1,2})\s*(x|×|@)\s+/i.exec(line);
    const name = line.replace(/^\s*(\d{1,2})\s*(x|×|@)\s+/i, "").replace(/^[\s*•\-–]+/, "")
      .replace(/\s*\$?\d+[.,]\d{2}\s*[A-Z]{0,2}\s*$/, "").replace(/\s\d{8,14}\b.*$/, "").replace(/\s{2,}/g, " ").trim();
    if (name.length < 3 || !/[a-z]{3}/i.test(name) || seen.has(name.toLowerCase())) return [];
    seen.add(name.toLowerCase());
    return [{ name: name.slice(0, 200), category: guessCategory(name), ...(qty ? { quantity: qty[1] } : {}) }];
  });
}
