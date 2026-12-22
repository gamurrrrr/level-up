/**
 * Turns something you found into a recipe. It reads three things:
 *  1. Recipe data. Most food websites hide a neat copy of the recipe in the page for Google. This is the most exact.
 *  2. The recipe box of a WordPress page (three common recipe plugins).
 *  3. Plain text, like a caption you copied.
 * It only sorts what is there. It never makes up an amount or a step, and lines it can't place go in `left` so you can see them.
 */
import type { Nutrients, RecipeLine } from "@/types/schema";
import { EMPTY } from "@/services/nutrition/logic";

export interface RecipeDraft {
  name: string; by?: string; url?: string; video?: string; servings: number | null; minutes: number | null;
  ingredients: RecipeLine[]; steps: RecipeLine[]; nutrition: Nutrients; notes?: string; original?: string;
  /** Where it came from: "data" was already sorted by the website, "text" was sorted by us. */
  how: "data" | "page" | "text"; left: string[];
}
export const blankDraft = (): RecipeDraft => ({ name: "", servings: null, minutes: null, ingredients: [], steps: [], nutrition: EMPTY, how: "text", left: [] });

/* ---------- small helpers ---------- */
/** Web text can hold codes like &amp; and tags like <b>. This gives the plain words, one line per block. */
export function plain(html: string): string {
  if (!/[<&]/.test(html)) return html.replace(/[ \t\u00a0]+/g, " ").trim();
  const doc = new DOMParser().parseFromString(html.replace(/<(br|\/p|\/li|\/div|\/h\d)\b[^>]*>/gi, "\n$&"), "text/html");
  doc.querySelectorAll("script,style").forEach((x) => x.remove());
  return (doc.body.textContent ?? "").replace(/[ \t\u00a0]+/g, " ").replace(/ *\n\s*/g, "\n").trim();
}
const one = (s: string) => plain(s).replace(/\s+/g, " ").trim();
export const webLink = (s: unknown): string | undefined => {
  if (typeof s !== "string") return undefined;
  try { const u = new URL(s.trim()); return u.protocol === "https:" || u.protocol === "http:" ? u.href : undefined; } catch { return undefined; }
};
const firstNumber = (v: unknown): number | null => {
  const m = /\d+(?:[.,]\d+)?/.exec(Array.isArray(v) ? v.join(" ") : String(v ?? ""));
  const n = m ? Number(m[0].replace(",", ".")) : NaN;
  return n > 0 ? n : null;
};
/** "PT1H30M" is how websites write 1 hour 30 minutes. */
export const isoMinutes = (v: unknown): number | null => {
  const m = /^P(?:(\d+)D)?(?:T(?:(\d+(?:\.\d+)?)H)?(?:(\d+(?:\.\d+)?)M)?(?:\d+(?:\.\d+)?S)?)?$/i.exec(String(v ?? "").trim());
  const n = m ? Number(m[1] ?? 0) * 1440 + Number(m[2] ?? 0) * 60 + Number(m[3] ?? 0) : 0;
  return n > 0 ? Math.round(n) : null;
};

/* ---------- 1. recipe data ---------- */
type Obj = Record<string, unknown>;
const isObj = (v: unknown): v is Obj => typeof v === "object" && v !== null && !Array.isArray(v);
const list = (v: unknown): unknown[] => (Array.isArray(v) ? v : v === undefined || v === null ? [] : [v]);
const isType = (o: Obj, t: string) => list(o["@type"]).some((x) => String(x).replace(/^.*[/:]/, "") === t);

/** Looks through nested data for the recipe with the most in it. */
function findRecipe(v: unknown, depth = 0): Obj | null {
  if (depth > 8) return null;
  let best: Obj | null = null;
  const size = (o: Obj | null) => (o ? list(o.recipeIngredient ?? o.ingredients).length + list(o.recipeInstructions).length : -1);
  const take = (o: Obj | null) => { if (size(o) > size(best)) best = o; };
  if (Array.isArray(v)) v.forEach((x) => take(findRecipe(x, depth + 1)));
  else if (isObj(v)) { if (isType(v, "Recipe")) take(v); for (const x of Object.values(v)) if (typeof x === "object") take(findRecipe(x, depth + 1)); }
  return best;
}
const nameOf = (v: unknown): string | undefined => { const x = list(v)[0]; const n = isObj(x) ? x.name : x; return typeof n === "string" && n.trim() && !/^https?:/.test(n) ? one(n) : undefined; };

function readSteps(v: unknown, section?: string): RecipeLine[] {
  const line = (t: unknown): RecipeLine[] => plain(String(t ?? "")).split("\n").map((s) => s.replace(/^\s*(?:step\s*)?\d{1,2}\s*[.):]\s+/i, "").trim()).filter(Boolean).map((text) => ({ text, ...(section ? { section } : {}) }));
  return list(v).flatMap((x) => {
    if (typeof x === "string") return line(x);
    if (!isObj(x)) return [];
    if (isType(x, "HowToSection") || (x.itemListElement && !x.text)) { const n = nameOf(x.name); return readSteps(x.itemListElement, isType(x, "HowToSection") && n ? n : section); }
    return line(x.text ?? x.name ?? x.description);
  });
}
function readNutrition(v: unknown): Nutrients {
  if (!isObj(v)) return EMPTY;
  const n = (k: string) => { const m = /\d+(?:[.,]\d+)?/.exec(String(v[k] ?? "")); return m ? Number(m[0].replace(",", ".")) : null; };
  const kj = /\bkj\b/i.test(String(v.calories)) && !/cal/i.test(String(v.calories));
  return { kcal: kj ? null : n("calories"), protein: n("proteinContent"), carbs: n("carbohydrateContent"), fat: n("fatContent"), fibre: n("fiberContent") };
}
const videoIn = (v: unknown): string | undefined => { const x = list(v)[0]; return isObj(x) ? webLink(x.embedUrl) ?? webLink(x.contentUrl) ?? webLink(x.url) : undefined; };

/** Recipe data as an object, or a list that has a recipe somewhere inside. */
export function fromData(data: unknown, url?: string): RecipeDraft | null {
  const r = findRecipe(data);
  if (!r) return null;
  const ingredients = list(r.recipeIngredient ?? r.ingredients).flatMap((x) => (typeof x === "string" ? plain(x).split("\n") : [])).map((s) => s.replace(/\s+/g, " ").trim()).filter(Boolean).map((text) => ({ text }));
  const steps = readSteps(r.recipeInstructions);
  if (!ingredients.length && !steps.length) return null;
  const parts = [isoMinutes(r.prepTime), isoMinutes(r.cookTime)].filter((x) => x !== null);
  const by = nameOf(r.author), video = videoIn(r.video), link = webLink(url) ?? webLink(r.url);
  return {
    ...blankDraft(), how: "data", name: nameOf(r.name) ?? "", ...(by ? { by } : {}), ...(link ? { url: link } : {}), ...(video ? { video } : {}),
    servings: firstNumber(r.recipeYield ?? r.yield), minutes: isoMinutes(r.totalTime) ?? (parts.length ? parts.reduce((a, b) => a + b, 0) : null),
    ingredients, steps, nutrition: readNutrition(r.nutrition),
  };
}
const looseJson = (s: string): unknown => {
  try { return JSON.parse(s); } catch { /* some sites leave raw line breaks inside the text */ }
  try { return JSON.parse(s.replace(/[\u0000-\u001f]+/g, " ")); } catch { return null; }
};

/* ---------- 2. a page's recipe box ---------- */
const BOXES = [
  { box: ".wprm-recipe-container, .wprm-recipe", name: ".wprm-recipe-name", ing: ".wprm-recipe-ingredient", step: ".wprm-recipe-instruction-text", group: ".wprm-recipe-ingredient-group, .wprm-recipe-instruction-group", head: ".wprm-recipe-group-name", serves: ".wprm-recipe-servings" },
  { box: ".tasty-recipes", name: ".tasty-recipes-title", ing: ".tasty-recipes-ingredients li, .tasty-recipes-ingredients-body li", step: ".tasty-recipes-instructions li, .tasty-recipes-instructions-body li", group: "", head: "", serves: ".tasty-recipes-yield" },
  { box: ".mv-create-card", name: ".mv-create-title", ing: ".mv-create-ingredients li", step: ".mv-create-instructions li", group: "", head: "", serves: ".mv-create-yield" },
];
/** Reads a whole web page, or just the article part of one. */
export function fromHtml(html: string, url?: string): RecipeDraft | null {
  const doc = new DOMParser().parseFromString(html, "text/html");
  for (const s of doc.querySelectorAll('script[type="application/ld+json"]')) { const d = fromData(looseJson(s.textContent ?? ""), url); if (d) return withVideo(d, doc); }
  for (const b of BOXES) {
    const box = doc.querySelector(b.box);
    if (!box) continue;
    const lines = (sel: string): RecipeLine[] => [...box.querySelectorAll(sel)].flatMap((el) => {
      el.querySelectorAll("input,button,svg,script,style,noscript,.screen-reader-text,.sr-only").forEach((x) => x.remove());
      const text = one(el.innerHTML).replace(/^[▢□☐•\s]+/, "").replace(/ ([,.;)])/g, "$1");
      const section = b.group ? one(el.closest(b.group)?.querySelector(b.head)?.innerHTML ?? "") : "";
      return text ? [{ text, ...(section ? { section } : {}) }] : [];
    });
    const ingredients = lines(b.ing), steps = lines(b.step);
    if (!ingredients.length) continue;
    const link = webLink(url);
    return withVideo({ ...blankDraft(), how: "page", name: one(box.querySelector(b.name)?.innerHTML ?? ""), servings: firstNumber(box.querySelector(b.serves)?.textContent), ingredients, steps, ...(link ? { url: link } : {}) }, doc);
  }
  return null;
}
function withVideo(d: RecipeDraft, doc: Document): RecipeDraft {
  if (d.video) return d;
  const src = [...doc.querySelectorAll("iframe")].map((f) => f.getAttribute("src") ?? f.getAttribute("data-src")).find((s) => playerFor(s?.startsWith("//") ? `https:${s}` : s));
  return src ? { ...d, video: src.startsWith("//") ? `https:${src}` : src } : d;
}

/* ---------- videos ---------- */
export interface Player { site: "YouTube" | "Instagram"; src: string; watch: string }
/** The official player for a YouTube or Instagram link. We never copy the video itself. */
export function playerFor(link: string | null | undefined): Player | null {
  const href = webLink(link);
  if (!href) return null;
  const u = new URL(href), host = u.hostname.replace(/^(www|m)\./, "");
  if (["youtube.com", "youtube-nocookie.com", "youtu.be"].includes(host)) {
    const id = host === "youtu.be" ? u.pathname.slice(1).split("/")[0] : u.searchParams.get("v") ?? /^\/(?:embed|shorts|live)\/([\w-]+)/.exec(u.pathname)?.[1];
    return id && /^[\w-]{11}$/.test(id) ? { site: "YouTube", src: `https://www.youtube-nocookie.com/embed/${id}?playsinline=1`, watch: `https://www.youtube.com/watch?v=${id}` } : null;
  }
  if (host === "instagram.com") {
    const m = /^\/(?:[\w.]+\/)?(reel|reels|p|tv)\/([\w-]+)/.exec(u.pathname);
    if (!m) return null;
    const kind = m[1] === "p" ? "p" : m[1] === "tv" ? "tv" : "reel";
    return { site: "Instagram", src: `https://www.instagram.com/${kind}/${m[2]}/embed/`, watch: `https://www.instagram.com/${kind}/${m[2]}/` };
  }
  return null;
}

/* ---------- 3. plain text ---------- */
const UNITS = "cups?|c|tbsps?|tbs|tablespoons?|tsps?|teaspoons?|g|grams?|kg|mg|ml|l|liters?|litres?|oz|ounces?|fl oz|lbs?|pounds?|cloves?|cans?|tins?|jars?|packs?|packets?|packages?|pkgs?|slices?|sticks?|pinch(?:es)?|handfuls?|bunch(?:es)?|dash(?:es)?|scoops?|heads?|stalks?|sprigs?|fillets?|pieces?|squares?|sheets?|drizzle|splash|knob|bags?|containers?|bottles?|servings?|large|medium|small";
const FRACTION: Record<string, number> = { "½": 0.5, "⅓": 1 / 3, "⅔": 2 / 3, "¼": 0.25, "¾": 0.75, "⅕": 0.2, "⅖": 0.4, "⅗": 0.6, "⅘": 0.8, "⅙": 1 / 6, "⅚": 5 / 6, "⅛": 0.125, "⅜": 0.375, "⅝": 0.625, "⅞": 0.875 };
const FR = Object.keys(FRACTION).join("");
const NUM = `(?:\\d+\\s*[${FR}]|[${FR}]|\\d+\\s+\\d+\\s*[/⁄]\\s*\\d+|\\d+\\s*[/⁄]\\s*\\d+|\\d+(?:[.,]\\d+)?)`;
const toNumber = (s: string): number => {
  const t = s.trim().replace("⁄", "/");
  const u = new RegExp(`^(\\d*)\\s*([${FR}])$`).exec(t);
  if (u) return Number(u[1] || 0) + FRACTION[u[2]];
  const f = /^(?:(\d+)\s+)?(\d+)\s*\/\s*(\d+)$/.exec(t);
  if (f) return Number(f[1] ?? 0) + Number(f[2]) / Number(f[3]);
  return Number(t.replace(",", "."));
};
export interface Amount { from: number; to?: number; unit: string; name: string; rest: string }
const LEAD = new RegExp(`^(?:about |approx\\.? |~ ?)?(${NUM})(?:\\s*(?:-|–|—|to)\\s*(${NUM}))?\\s*(?:x\\s+)?(?:(${UNITS})\\b\\.?)?\\s*`, "i");
/** Pulls the amount off the front of an ingredient line. The line itself is never changed. */
export function readAmount(text: string): Amount | null {
  // "1 (14 oz) can beans" is one can. The size in brackets isn't the amount.
  const m = LEAD.exec(text.trim().replace(/^(\S+)\s*\([^)]*\)\s*(?=(?:cans?|tins?|jars?|packs?|packages?|packets?|bags?|bottles?|containers?)\b)/i, (all, n: string) => n.padEnd(all.length)));
  if (!m) return null;
  const rest = text.trim().slice(m[0].length);
  const from = toNumber(m[1]);
  if (!Number.isFinite(from) || from <= 0 || !rest) return null;
  return { from, ...(m[2] ? { to: toNumber(m[2]) } : {}), unit: (m[3] ?? "").toLowerCase(), name: foodName(rest), rest };
}
/** "(14 oz) chicken breast, diced" becomes "chicken breast". */
export function foodName(text: string): string {
  const tin = /\b(?:cans?|tins?|canned|tinned)\b/i.test(text) && /\b(?:tomato|corn|peach|pineapple|pumpkin)/i.test(text) ? "canned " : ""; // not the same as fresh
  const body = text.replace(LEAD, "").replace(/\([^)]*\)/g, " ").replace(/\*+/g, "").split(/,| - | – |;| or /)[0].replace(/^\s*(?:of|a|an|some)\s+/i, "").replace(/\b(?:to taste|for serving|for garnish|optional|as needed)\b.*$/i, "");
  return body.replace(/\s+/g, " ").trim().replace(/^(?:cans?|tins?|jars?|packs?|packets?|packages?|bags?|bottles?|containers?)\s+(?:of\s+)?(?=\w)/i, "").replace(/^(?:canned|tinned)\s+/i, "").toLowerCase().replace(/^(?=.)/, tin) || text.trim().toLowerCase();
}
const NICE: [number, string][] = [[0, ""], [0.125, "⅛"], [0.25, "¼"], [1 / 3, "⅓"], [0.375, "⅜"], [0.5, "½"], [0.625, "⅝"], [2 / 3, "⅔"], [0.75, "¾"], [0.875, "⅞"], [1, ""]];
const METRIC = /^(g|grams?|kg|mg|ml|l|liters?|litres?)$/;
export function niceNumber(n: number, unit = ""): string {
  if (METRIC.test(unit) || n >= 20) return String(Math.round(n * (n >= 20 ? 1 : 100)) / (n >= 20 ? 1 : 100));
  const whole = Math.floor(n), near = NICE.reduce((a, b) => (Math.abs(b[0] - (n - whole)) < Math.abs(a[0] - (n - whole)) ? b : a));
  if (Math.abs(near[0] - (n - whole)) > 0.03) return String(Math.round(n * 100) / 100);
  const w = whole + (near[0] === 1 ? 1 : 0);
  return `${w || !near[1] ? w : ""}${near[1]}`;
}
/** The line with its first amount multiplied. A second amount, like "(200 g)", can't be trusted after that, so the screen warns about it. */
export function scaleLine(text: string, by: number): { text: string; second: boolean } {
  const a = by === 1 ? null : readAmount(text);
  if (!a) return { text, second: false };
  const amount = niceNumber(a.from * by, a.unit) + (a.to ? ` to ${niceNumber(a.to * by, a.unit)}` : "");
  return { text: `${amount}${a.unit ? ` ${a.unit}` : ""} ${a.rest}`, second: new RegExp(`${NUM}\\s*(?:${UNITS})\\b`, "i").test(a.rest) };
}

const ING_HEAD = /^(?:the\s+)?(?:ingredients?|ingredient list|what you(?:'|’)?(?:ll)? need|you(?:'|’)?(?:ll)? need|shopping list|recipe)(?:\s+list)?\b/i;
const STEP_HEAD = /^(?:the\s+)?(?:instructions?|directions?|method|steps?|preparation|how to(?: make| cook)?(?: it| this)?|to make(?: it)?|what to do)\s*(?:$|[:\-–(])/i;
const NOTE_HEAD = /^(?:notes?|tips?|storage|to store|pro tips?)\s*(?:$|[:\-–])/i;
const OTHER_HEAD = /^(?:nutrition(?:al)?(?: facts| info(?:rmation)?)?|macros?|equipment|video|did you make this|print|jump to)\b/i;
const NOISE = /^(?:[#@][\w.]+[\s,]*)+$|^(?:follow|save this|comment|link in bio|share this|tag (?:a|someone|me)|like (?:and|&))\b|^https?:\/\/\S+$|^[.\-_–—•·*~=]+$/i;
const VERB = /^(?:add|bake|beat|blend|boil|bring|broil|brown|brush|chill|chop|coat|combine|cook|cool|cover|cream|crush|cut|dice|divide|drain|drizzle|drop|enjoy|fill|finish|flip|fold|form|fry|garnish|grate|grease|grill|heat|in (?:a|the)|knead|layer|leave|let|line|marinate|mash|meanwhile|melt|microwave|mince|mix|once|peel|place|pour|preheat|prepare|press|put|reduce|refrigerate|remove|repeat|rest|return|rinse|roast|roll|saut[eé]|scoop|sear|season|serve|set|shred|simmer|slice|soak|spoon|spread|sprinkle|squeeze|steam|stir|store|strain|taste|then|toast|top|toss|transfer|turn|use|warm|wash|when|whisk|wrap)\b/i;
const NUMBERED = /^(?:step\s*)?(\d{1,2})(?:\s*[.):]\s+|\s*[.)](?=[A-Za-z])|\s*[:\-–]\s+)|^step\s*\d{1,2}\s+/i;

const tidyLine = (s: string) => s.replace(/([0-9])\ufe0f?\u20e3/g, "$1. ").replace(/[\u200b-\u200d\u2060\ufeff\ufe0f]/g, "").replace(/^[\s▢□☐✓✔✅•●○◦▪▫‣·*–—>-]+(?=\S)/, "").replace(/^\p{Extended_Pictographic}+\s*/u, (e) => (/^[0-9]/.test(e) ? e : "")).replace(/(?:\s*\p{Extended_Pictographic})+\s*$/u, (e) => (/^\s*[0-9]/.test(e) ? e : "")).replace(/\s+/g, " ").trim();
const wordCount = (s: string) => s.split(" ").length;
const looksIngredient = (s: string) => (!!readAmount(s) && wordCount(s) <= 22) || /\b(?:to taste|for garnish|for serving|as needed)\b/i.test(s) && wordCount(s) <= 12;

export function fromText(raw: string): RecipeDraft | null {
  const d: RecipeDraft = { ...blankDraft(), original: raw.slice(0, 40000) };
  const link = /https?:\/\/[^\s<>"]+/.exec(raw)?.[0];
  if (link) { if (playerFor(link)) d.video = link; d.url = link; }
  let part: "" | "ing" | "step" | "note" | "other" = "", section: string | undefined;
  const notes: string[] = [];
  const text = raw.replace(/\r/g, "").replace(/([^\n])(?=\n?[0-9]\ufe0f?\u20e3)/g, "$1\n");
  const lines = text.split("\n").map(tidyLine).filter(Boolean);
  const push = (to: RecipeLine[], t: string) => to.push({ text: t, ...(section ? { section } : {}) });
  for (const [n, line] of lines.entries()) {
    const facts = readFacts(line, d);
    const head = line.replace(/[*_#]+/g, "").trim();
    const short = wordCount(head) <= 7;
    const inline = (re: RegExp) => head.replace(re, "").replace(/^\s*(?:\([^)]*\))?\s*[:\-–]?\s*/, "");
    if (ING_HEAD.test(head) && (short || /^[^:]{0,40}:/.test(head)) && !(n === 0 && !/^\W*ingredients?\W*(?:\([^)]*\))?\W*$/i.test(head) && !head.includes(":"))) {
      part = "ing"; section = undefined;
      const rest = inline(ING_HEAD);
      if (rest && head.includes(":")) rest.split(/,\s+(?![^(]*\))|;\s*/).forEach((x) => x.trim() && push(d.ingredients, x.trim()));
      continue;
    }
    if (STEP_HEAD.test(head) && (short || /^[^:]{0,40}:/.test(head))) {
      part = "step"; section = undefined;
      const rest = head.includes(":") ? head.slice(head.indexOf(":") + 1).trim() : "";
      if (rest) push(d.steps, rest);
      continue;
    }
    if (NOTE_HEAD.test(head)) { part = "note"; const rest = head.replace(NOTE_HEAD, "").trim(); if (rest) notes.push(rest); continue; }
    if (OTHER_HEAD.test(head) && short) { part = "other"; if (!facts && !/^\W*\w+\W*(?:facts|info\w*)?\W*$/i.test(head)) d.left.push(line); continue; }
    if (NOISE.test(line)) { if (!/^https?:/.test(line) && !/^[^\p{L}\p{N}]+$/u.test(line)) d.left.push(line); continue; }
    if (facts && (/\b(?:k?cals?|calories)\b|\d\s*g\s*(?:of\s*)?protein\b/i.test(line) || !looksIngredient(line) || /^\d+\s*(?:servings|portions|h|hrs?|hours?|m|mins?|minutes?)\b/i.test(line))) {
      const more = line.replace(/[\d.,]+\s*g?\b/g, " ").replace(/\b(?:serves|servings?|portions?|yields?|makes|total|ready in|cook(?:ing)?|prep|time|min(?:ute)?s?|h(?:ou)?rs?|k?cals?|calories|protein|carb\w*|fats?|fib(?:er|re)|macros?|per|of|about|each|and)\b/gi, " ").match(/\p{L}{2,}/gu) ?? [];
      if (more.length >= 3) d.left.push(line);
      continue;
    }
    const numbered = NUMBERED.exec(line), body = numbered ? line.slice(numbered[0].length).trim() : line;
    if (!body) continue;
    if (!d.name && n <= 2 && !part && !numbered && !looksIngredient(line) && (!VERB.test(line) || (n === 0 && wordCount(line) <= 6 && !/[.!]$/.test(line)))) { d.name = line.length <= 90 ? line.replace(/[:.!]+$/, "") : ""; if (d.name) continue; }
    if (part !== "note" && /:$/.test(head) && wordCount(head) <= 8 && !numbered) { section = head.replace(/:$/, "").trim(); if (!part) part = "ing"; continue; }
    if (part === "ing") {
      // Captions often go straight from the list into the steps without a heading.
      if (numbered && !looksIngredient(body) || (VERB.test(body) && !looksIngredient(line) && wordCount(body) >= 5)) { part = "step"; section = undefined; push(d.steps, body); }
      else push(d.ingredients, numbered && looksIngredient(body) ? body : line);
    } else if (part === "step") push(d.steps, body);
    else if (part === "note") notes.push(line);
    else if (part === "other") { if (!facts) d.left.push(line); }
    else if (looksIngredient(line) && !numbered) push(d.ingredients, line);
    else if (numbered || (d.ingredients.length && VERB.test(body))) { push(d.steps, body); }
    else d.left.push(line);
  }
  if (notes.length) d.notes = notes.join("\n").slice(0, 10000);
  return d.ingredients.length || d.steps.length ? d : null;
}
/** Servings, time and nutrition written in a line. Returns true when it found any. */
function readFacts(line: string, d: RecipeDraft): boolean {
  let hit = false;
  const s = /\b(?:serves|servings?|yields?|makes)\s*[:\-–]?\s*(?:about\s*)?(\d{1,2})\b(?!\s*(?:g|oz|ml|%|cal|kcal|min))/i.exec(line) ?? /\b(\d{1,2})\s+(?:servings|portions)\b/i.exec(line);
  if (s && !d.servings) { d.servings = Number(s[1]) || null; hit = true; }
  const t = /^(?:total|ready in|cook(?:ing)?|prep)?\s*(?:time)?\s*[:\-–]?\s*(?:(\d+)\s*(?:h|hrs?|hours?))?\s*(?:and\s*)?(?:(\d+)\s*(?:m|mins?|minutes?))?\s*(?:total)?$/i.exec(line);
  if (t && (t[1] || t[2])) { hit = true; const mins = Number(t[1] ?? 0) * 60 + Number(t[2] ?? 0); if (/total|ready/i.test(line) || !d.minutes) d.minutes = mins; else if (/prep|cook/i.test(line)) d.minutes += mins; }
  const n = { ...d.nutrition };
  const grab = (k: keyof Nutrients, re: RegExp) => { const m = re.exec(line); const v = m ? Number((m[1] ?? m[2]).replace(",", "")) : NaN; if (n[k] === null && Number.isFinite(v)) { n[k] = v; hit = true; } };
  if (/\b(?:k?cals?|calories|protein|macros?)\b/i.test(line)) {
    grab("kcal", /(\d[\d,]*)\s*(?:k?cals?|calories)\b|\b(?:k?cals?|calories)\s*[:\-–]?\s*(\d[\d,]*)/i);
    if (!/\bprotein powder\b/i.test(line)) grab("protein", /(\d+(?:\.\d+)?)\s*g?\s*(?:of\s*)?protein\b|\bprotein\s*[:\-–]?\s*(\d+(?:\.\d+)?)/i);
  }
  if (n.kcal !== null || /protein|macros?/i.test(line) || (d.nutrition.kcal !== null)) {
    grab("carbs", /(\d+(?:\.\d+)?)\s*g\s*(?:of\s*)?carb\w*|\bcarb\w*\s*[:\-–]?\s*(\d+(?:\.\d+)?)\s*g/i);
    grab("fat", /(\d+(?:\.\d+)?)\s*g\s*(?:of\s*)?fat\b|\bfat\s*[:\-–]?\s*(\d+(?:\.\d+)?)\s*g/i);
    grab("fibre", /(\d+(?:\.\d+)?)\s*g\s*(?:of\s*)?fib(?:er|re)\b|\bfib(?:er|re)\s*[:\-–]?\s*(\d+(?:\.\d+)?)\s*g/i);
  }
  d.nutrition = n;
  return hit;
}

/** The front door: give it anything you pasted. */
export function readRecipe(raw: string): RecipeDraft | null {
  const t = raw.trim();
  if (!t) return null;
  if (/^[[{]/.test(t)) {
    const j = looseJson(t);
    if (isObj(j) && j.levelUp === 1) { // made by the iPhone shortcut
      const url = webLink(j.url);
      for (const s of list(j.ld)) { const d = fromData(typeof s === "string" ? looseJson(s) : s, url); if (d) return d; }
      const d = typeof j.text === "string" ? fromText(j.text) : null;
      if (d) { if (url) d.url = url; return d; }
      return null;
    }
    const d = fromData(j);
    if (d) return d;
  }
  if (/<(?:html|body|script|div|ul|ol|p)\b/i.test(t)) return fromHtml(t) ?? fromText(plain(t));
  return fromText(t);
}

/* ---------- checking ---------- */
/** Things worth a look before saving. These are hints, never a promise that the rest is right. */
export function lookOver(d: Pick<RecipeDraft, "ingredients" | "steps" | "how" | "original" | "servings">): string[] {
  const out: string[] = [];
  if (!d.ingredients.length) out.push("No ingredients were found. Type or paste them below.");
  if (!d.steps.length) out.push("No steps were found. They may only be spoken in the video, so add them below.");
  const bare = d.ingredients.filter((i) => !/[\d½⅓⅔¼¾⅕⅖⅗⅘⅙⅚⅛⅜⅝⅞]/.test(i.text) && !/taste|garnish|serving|salt|pepper|pinch|handful|drizzle|splash|optional/i.test(i.text));
  if (bare.length) out.push(`No amount for: ${bare.slice(0, 4).map((i) => i.text).join(", ")}${bare.length > 4 ? ` and ${bare.length - 4} more` : ""}.`);
  if (!d.servings) out.push("It doesn't say how many it serves.");
  if (d.how === "text") out.push("This was sorted from plain text, so compare it with the original once.");
  return out;
}

/* ---------- edit boxes ---------- */
/** One line each, with section names ending in ":" */
export const toBox = (lines: RecipeLine[]): string => lines.flatMap((l, i) => (l.section && l.section !== lines[i - 1]?.section ? [`${l.section}:`, l.text] : [l.text])).join("\n");
export function fromBox(text: string): RecipeLine[] {
  let section: string | undefined;
  return text.split("\n").map((s) => s.trim()).filter(Boolean).flatMap((s) => {
    if (/:$/.test(s) && s.split(" ").length <= 8) { section = s.slice(0, -1).trim().slice(0, 200) || undefined; return []; }
    return [{ text: s.slice(0, 2000), ...(section ? { section } : {}) }];
  }).slice(0, 200);
}
