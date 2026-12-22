/** Your recipe collection: the list, one recipe, and adding or editing one. */
import { useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { useLiveQuery } from "dexie-react-hooks";
import { ClipboardPaste, Copy, Heart, Pencil, Play, Plus } from "lucide-react";
import { db } from "@/database/db";
import { MEALS, type MealName, type Recipe, type RecipeLine } from "@/types/schema";
import { useSettings, useToday } from "@/hooks/data";
import { useKeepAwake } from "@/hooks/device";
import { Btn, Card, CardHead, Confirm, Empty, Field, IconBtn, LinkBtn, List, Note, NumInput, PageHead, Sheet, Stepper } from "@/components/ui";
import { addDays, niceDay } from "@/utils/dates";
import { cx, num, plural, safeUrl } from "@/utils/misc";
import { toast } from "@/store/ui";
import { NUTRIENT_LABEL, NUTRIENTS } from "@/services/nutrition/logic";
import { logItems, MEAL_LABEL } from "../nutrition/actions";
import { deleteRecipe, draftToRecipe, guessMeals, planRecipe, recipeItem } from "./actions";
import { recipeFit } from "./match";
import { blankDraft, fromBox, lookOver, playerFor, readRecipe, scaleLine, toBox, webLink, type RecipeDraft } from "./read";
import { fromLink } from "./web";

const siteOf = (url: string | undefined) => { const u = safeUrl(url); return u ? new URL(u).hostname.replace(/^www\./, "") : ""; };
const share = (f: { have: string[]; missing: string[] }) => (f.have.length + f.missing.length ? f.have.length / (f.have.length + f.missing.length) : 0);

export function RecipeList() {
  const data = useLiveQuery(async () => ({ recipes: await db.recipes.toArray(), pantry: await db.groceries.toArray() }), []);
  const [find, setFind] = useState("");
  const [meal, setMeal] = useState<MealName | "all">("all");
  if (!data) return null;
  const q = find.trim().toLowerCase();
  const list = data.recipes.filter((r) => (meal === "all" || r.meals.includes(meal)) && (!q || r.name.toLowerCase().includes(q) || r.ingredients.some((i) => i.text.toLowerCase().includes(q))))
    .map((r) => ({ r, fit: recipeFit(r, data.pantry) })).sort((a, b) => Number(b.r.favourite) - Number(a.r.favourite) || share(b.fit) - share(a.fit) || b.r.createdAt - a.r.createdAt);
  return (
    <>
      <div className="grid grid-cols-2 gap-2"><LinkBtn to="/recipes/new"><Plus size={18} /> Add recipe</LinkBtn><LinkBtn to="/nutrition/period" look="soft">Plan and shop</LinkBtn></div>
      {!data.recipes.length ? <Card><Empty icon="book" title="Your recipe book is empty">Paste a recipe link, a recipe you copied, or the caption of a reel. You check it before it's saved.</Empty></Card> : <>
        <input className="field" type="search" aria-label="Search recipes" placeholder="Search by name or ingredient" value={find} onChange={(e) => setFind(e.target.value)} />
        <div className="flex flex-wrap gap-1.5" role="group" aria-label="Meal">{(["all", ...MEALS] as const).map((m) => <button key={m} type="button" aria-pressed={meal === m} onClick={() => setMeal(m)} className={cx("min-h-10 rounded-full border-2 px-3 text-sm font-bold", meal === m ? "border-main bg-main text-night" : "border-line text-dim")}>{m === "all" ? "All" : MEAL_LABEL[m]}</button>)}</div>
        {list.map(({ r, fit }) => <RecipeCard key={r.id} r={r} have={fit.have.length} all={fit.have.length + fit.missing.length} />)}
        {!list.length && <Card><p className="text-dim">No recipes match that.</p></Card>}
      </>}
    </>
  );
}
function RecipeCard({ r, have, all }: { r: Recipe; have: number; all: number }) {
  const nav = useNavigate();
  const video = playerFor(r.video);
  return (
    <button type="button" onClick={() => nav(`/recipes/${r.id}`)} className="card block w-full p-4 text-left active:translate-y-0.5">
      <span className="flex items-start justify-between gap-3"><span className="min-w-0 font-pixel text-lg break-words">{r.name}</span>{r.favourite && <Heart size={18} className="mt-1 flex-none fill-pink text-pink" aria-label="Favourite" />}</span>
      {all > 0 && <span className={cx("mt-0.5 block text-sm font-bold", have === all ? "text-mint" : have ? "text-peach" : "text-dim")}>{have === all ? "You have everything" : `${have} of ${all} in your pantry`}</span>}
      <span className="mt-2 flex flex-wrap gap-1.5">{r.minutes && <span className="chip">{r.minutes} min</span>}{r.servings && <span className="chip">Serves {num(r.servings, 1)}</span>}{r.nutrition.kcal !== null && <span className="chip">{num(r.nutrition.kcal)} kcal</span>}{r.nutrition.protein !== null && <span className="chip">{num(r.nutrition.protein)} g protein</span>}{video && <span className="chip">Video</span>}</span>
    </button>
  );
}

/** The official YouTube or Instagram player. It only loads after a tap, because loading it tells that site you're here. */
export function VideoBox({ url }: { url: string | undefined }) {
  const [on, setOn] = useState(false);
  const p = playerFor(url), other = safeUrl(url);
  if (!p) return other ? <a className="btn btn-soft w-full" href={other} target="_blank" rel="noopener noreferrer"><Play size={18} /> Open the video</a> : null;
  return (
    <div className="space-y-2">
      {on ? <iframe title={`${p.site} video`} src={p.src} className={cx("w-full rounded-xl border-2 border-line bg-white", p.site === "YouTube" ? "aspect-video" : "h-[640px]")} sandbox="allow-scripts allow-same-origin allow-popups allow-popups-to-escape-sandbox allow-presentation" allow="encrypted-media; picture-in-picture; fullscreen; web-share" allowFullScreen referrerPolicy="strict-origin-when-cross-origin" />
        : <Btn look="soft" className="w-full" onClick={() => setOn(true)}><Play size={18} /> Play the video here</Btn>}
      <p className="text-sm text-dim">{on ? "Not playing? " : `Loads from ${p.site}, which can see that you watched. `}<a className="underline" href={p.watch} target="_blank" rel="noopener noreferrer">Open in {p.site}</a></p>
    </div>
  );
}

export function RecipePage() {
  const { id = "" } = useParams();
  const nav = useNavigate();
  const data = useLiveQuery(async () => ({ r: (await db.recipes.get(id)) ?? null, pantry: await db.groceries.toArray() }), [id]);
  const { keepAwake } = useSettings();
  const [plates, setPlates] = useState<number | null>(null);
  const [ticked, setTicked] = useState<string[]>([]);
  const [sheet, setSheet] = useState<"plan" | "ate" | null>(null);
  const [gone, setGone] = useState(false);
  useKeepAwake(keepAwake);
  if (!data) return null;
  const { r, pantry } = data;
  if (!r) return <div className="space-y-4"><PageHead title="Recipe" back="/nutrition/recipes" /><Card><Empty icon="book" title="This recipe isn't here">It may have been deleted.</Empty></Card></div>;
  const base = r.servings ?? 1, by = (plates ?? base) / base;
  const lines = r.ingredients.map((i) => scaleLine(i.text, by));
  const fit = recipeFit(r, pantry);
  const tick = (k: string) => setTicked(ticked.includes(k) ? ticked.filter((x) => x !== k) : [...ticked, k]);
  const link = safeUrl(r.url), facts = NUTRIENTS.filter((k) => r.nutrition[k] !== null);
  return (
    <div className="space-y-4">
      <PageHead title={r.name} sub={[r.by, siteOf(r.url)].filter(Boolean).join(", ") || "Your recipe"} back="/nutrition/recipes" right={<><IconBtn label={r.favourite ? "Remove from favourites" : "Add to favourites"} aria-pressed={r.favourite} onClick={() => void db.recipes.update(r.id, { favourite: !r.favourite })}><Heart size={22} className={cx(r.favourite && "fill-pink text-pink")} /></IconBtn><IconBtn label="Edit recipe" onClick={() => nav(`/recipes/${r.id}/edit`)}><Pencil size={20} /></IconBtn></>} />
      <div className="flex flex-wrap gap-1.5">{r.minutes && <span className="chip">{r.minutes} min</span>}{r.meals.map((m) => <span key={m} className="chip">{MEAL_LABEL[m]}</span>)}{fit.have.length > 0 && <span className="chip">{fit.missing.length ? `${fit.have.length} of ${fit.have.length + fit.missing.length} in your pantry` : "You have everything"}</span>}</div>
      {r.video && <Card><CardHead title="Video" /><VideoBox url={r.video} /></Card>}
      <Card>
        <CardHead icon="bag" title="Ingredients" />
        <div className="flex items-center justify-between gap-3"><span className="font-bold">{r.servings ? "Servings" : "Times the recipe"}</span><div className="w-44 flex-none"><Stepper label={r.servings ? "Servings" : "Times the recipe"} value={plates ?? base} min={r.servings ? 1 : 0.5} max={50} step={r.servings ? 1 : 0.5} onChange={setPlates} /></div></div>
        <div className="mt-3"><Ticks lines={r.ingredients} show={(i) => lines[i].text} ticked={ticked} prefix="i" onTick={tick} /></div>
        {by !== 1 && lines.some((l) => l.second) && <p className="mt-2 text-sm text-peach">Some lines have a second amount, like "(200 g)". Only the first one changes.</p>}
        {!r.ingredients.length && <p className="text-dim">None yet. Tap the pencil to add them.</p>}
      </Card>
      <Card><CardHead icon="book" title="Steps" />{r.steps.length ? <Ticks lines={r.steps} numbered ticked={ticked} prefix="s" onTick={tick} /> : <p className="text-dim">None yet. Watch the video and tap the pencil to add them.</p>}{by !== 1 && <p className="mt-2 text-sm text-peach">Amounts and times inside the steps are for the original recipe.</p>}</Card>
      {facts.length > 0 && <Card><CardHead icon="apple" title="Per serving" /><div className="grid grid-cols-2 gap-x-5 gap-y-1">{facts.map((k) => <p key={k} className="flex justify-between"><span className="text-dim">{NUTRIENT_LABEL[k]}</span><b>{num(r.nutrition[k]!)}{k === "kcal" ? "" : " g"}</b></p>)}</div><p className="mt-2 text-xs text-dim">From the recipe, not checked by this app.</p></Card>}
      {r.notes && <Card><CardHead title="Notes" /><p className="whitespace-pre-line break-words">{r.notes}</p></Card>}
      <div className="grid grid-cols-2 gap-2"><Btn onClick={() => setSheet("plan")}>Plan it</Btn><Btn look="soft" onClick={() => setSheet("ate")}>I ate this</Btn></div>
      {link && <a className="btn btn-soft w-full" href={link} target="_blank" rel="noopener noreferrer">See the original{siteOf(r.url) ? ` on ${siteOf(r.url)}` : ""}</a>}
      <Btn look="danger" className="w-full" onClick={() => setGone(true)}>Delete recipe</Btn>
      <Confirm open={gone} title="Delete this recipe?" text="Planned meals stay on your plan, but their ingredients leave the shopping list." yes="Delete" danger onClose={() => setGone(false)} onYes={() => { void deleteRecipe(r); nav("/nutrition/recipes"); toast("Recipe deleted", () => void db.recipes.put(r)); }} />
      <Sheet open={!!sheet} onClose={() => setSheet(null)} title={sheet === "ate" ? "Add to my diary" : "Plan this recipe"}>{sheet && <When r={r} ate={sheet === "ate"} onClose={() => setSheet(null)} />}</Sheet>
    </div>
  );
}
function Ticks({ lines, show, numbered, ticked, prefix, onTick }: { lines: RecipeLine[]; show?: (i: number) => string; numbered?: boolean; ticked: string[]; prefix: string; onTick: (k: string) => void }) {
  return (
    <ul className="space-y-1">{lines.map((l, i) => {
      const k = `${prefix}${i}`, on = ticked.includes(k);
      return <li key={k}>{l.section && l.section !== lines[i - 1]?.section && <h3 className="mt-3 mb-1 text-base text-main">{l.section}</h3>}
        <label className="flex min-h-11 items-start gap-3 py-1.5"><input type="checkbox" className="mt-0.5 size-6 flex-none accent-[var(--main)]" checked={on} onChange={() => onTick(k)} /><span className={cx("min-w-0 break-words", on && "text-dim line-through")}>{numbered && <b className="mr-1.5 font-pixel text-main">{i + 1}.</b>}{show ? show(i) : l.text}</span></label></li>;
    })}</ul>
  );
}
function When({ r, ate, onClose }: { r: Recipe; ate: boolean; onClose: () => void }) {
  const today = useToday();
  const [day, setDay] = useState(today);
  const [meal, setMeal] = useState<MealName>(r.meals.at(-1) ?? "dinner");
  return (
    <>
      <Field label="Which meal?"><select className="field" value={meal} onChange={(e) => setMeal(e.target.value as MealName)}>{MEALS.map((m) => <option key={m} value={m}>{MEAL_LABEL[m]}</option>)}</select></Field>
      {!ate && <Field label="Which day?"><select className="field" value={day} onChange={(e) => setDay(e.target.value)}>{Array.from({ length: 14 }, (_, i) => addDays(today, i)).map((d) => <option key={d} value={d}>{niceDay(d, today)}</option>)}</select></Field>}
      {ate && r.nutrition.kcal === null && <p className="text-sm text-dim">This recipe has no nutrition numbers, so the diary will show it as unknown.</p>}
      <Btn className="w-full" onClick={() => { void (ate ? logItems([recipeItem(r)], today, meal) : planRecipe(r, day, meal)); onClose(); }}>{ate ? "Add 1 serving to today" : "Add to my plan"}</Btn>
    </>
  );
}

/* ---------- adding and editing ---------- */
export function RecipeNewPage() {
  const { onlineLookups } = useSettings();
  const [text, setText] = useState("");
  const [link, setLink] = useState<string>();
  const [busy, setBusy] = useState(false);
  const [say, setSay] = useState<string>();
  const [help, setHelp] = useState(false);
  const [draft, setDraft] = useState<RecipeDraft | null>(null);
  const video = playerFor(link);
  const read = async () => {
    setSay(undefined);
    const only = /^\s*\S+\s*$/.test(text) ? webLink(text) : undefined;
    if (!only) {
      const d = readRecipe(text);
      if (!d) return setSay("I couldn't find a recipe in that. Copy the part with the ingredients and steps, or type it in yourself.");
      return setDraft({ ...d, ...(link ? (playerFor(link) ? { video: link, url: d.url ?? link } : { url: link }) : {}) });
    }
    setLink(only); setText("");
    if (playerFor(only) || /(instagram|tiktok|facebook)\.com/i.test(only)) return;
    if (!onlineLookups) return setSay("Online lookups are switched off in Settings, so I can't open that page. You can paste the recipe text instead.");
    setBusy(true);
    const a = await fromLink(only);
    setBusy(false);
    if (a.ok) return setDraft(a.draft);
    setSay(a.why === "offline" ? "You're offline, so I can't open that page. I kept the link, and you can paste the recipe text now." : a.why === "none" ? "I opened the page but found no recipe on it. I kept the link, so copy the recipe text from the page and paste it below." : "That website doesn't let other apps read its pages. I kept the link. Copy the recipe from the page and paste it below, or use the iPhone shortcut.");
  };
  const paste = async () => { try { setText(await navigator.clipboard.readText()); } catch { setSay("Press and hold in the box, then tap Paste."); } };
  if (draft) return <RecipeForm first={draftToRecipe(draft)} draft={draft} onBack={() => setDraft(null)} />;
  const social = link && (video || /(instagram|tiktok|facebook)\.com/i.test(link));
  return (
    <div className="space-y-4">
      <PageHead title="Add a recipe" sub="You check it before it's saved" back="/nutrition/recipes" />
      {link && <Card><CardHead title={social ? "Your video" : "Your link"} right={<Btn look="ghost" className="-my-2 text-sm" onClick={() => { setLink(undefined); setSay(undefined); }}>Remove</Btn>} /><p className="text-sm break-all text-dim">{link}</p>{video && <div className="mt-3"><VideoBox url={link} /></div>}
        {social && <div className="mt-3 space-y-2"><p>Apps aren't allowed to pull the recipe out of a video, so bring the words over yourself:</p><ol className="list-decimal space-y-1 pl-5 text-sm"><li>Open the caption (or the comment with the recipe) and take a screenshot.</li><li>Open the screenshot in Photos, press on the text, tap Select All, then Copy.</li><li>Come back and paste it below.</li></ol><p className="text-sm text-dim">If the recipe is only spoken, tap "Type it myself" and write it while you watch.</p></div>}</Card>}
      {say && <Note tone="warn">{say}</Note>}
      <Card className="space-y-3">
        <Field label={link ? "Paste the recipe text" : "Paste a link or a recipe"}><textarea className="field" rows={link ? 9 : 5} placeholder={link ? "Ingredients:\n1 cup oats\n...\n\nSteps:\n1. Mix it all" : "https://..."} value={text} onChange={(e) => setText(e.target.value)} /></Field>
        <div className="flex gap-2"><Btn look="soft" onClick={() => void paste()}><ClipboardPaste size={18} /> Paste</Btn><Btn className="flex-1" disabled={busy || !text.trim()} onClick={() => void read()}>{busy ? "Reading the page..." : "Read it"}</Btn></div>
        <Btn look="ghost" className="w-full" onClick={() => setDraft({ ...blankDraft(), ...(link ? (video ? { video: link, url: link } : { url: link }) : {}) })}>Type it myself</Btn>
      </Card>
      <Card><CardHead icon="sparkle" title="Quicker for websites" /><p className="text-sm text-dim">Set up a small iPhone shortcut once. After that, copying a recipe from Safari takes two taps, and it copies the website's own recipe data.</p><Btn look="soft" className="mt-3 w-full" onClick={() => setHelp(true)}>Show me how</Btn></Card>
      <p className="text-xs text-dim">Opening a link asks that website directly from your phone. Nothing is sent to anyone else, and recipes stay on this phone for your own use.</p>
      <Sheet open={help} onClose={() => setHelp(false)} title="The recipe shortcut"><ShortcutHelp /></Sheet>
    </div>
  );
}
/** Runs on the recipe page in Safari. It copies the page's own recipe data, or its text if there is none. */
const SCRIPT = `const ld = [...document.querySelectorAll('script[type="application/ld+json"]')].map(s => s.textContent).filter(t => t.includes("Recipe"));
const picked = String(getSelection());
const page = document.querySelector("article, main") || document.body;
completion(JSON.stringify({ levelUp: 1, url: location.href, ld, text: ld.length ? "" : (picked || page.innerText).slice(0, 30000) }));`;
function ShortcutHelp() {
  const copy = async () => { try { await navigator.clipboard.writeText(SCRIPT); toast("Code copied"); } catch { toast("Press and hold the code to copy it"); } };
  return (
    <>
      <p className="font-bold">Set it up once (about 3 minutes)</p>
      <ol className="list-decimal space-y-2 pl-5"><li>Tap this: <Btn look="soft" className="my-1 w-full" onClick={() => void copy()}><Copy size={18} /> Copy the code</Btn></li><li>Open Apple's <b>Shortcuts</b> app and tap <b>+</b>.</li><li>Search for <b>Run JavaScript on Web Page</b> and add it. Delete the code in it and paste yours.</li><li>Search for <b>Copy to Clipboard</b> and add it under the first one.</li><li>Tap the <b>i</b> (details) button and switch on <b>Show in Share Sheet</b>. Name it "Copy recipe".</li><li>In iPhone Settings, find <b>Shortcuts</b>, then <b>Advanced</b>, and switch on <b>Allow Running Scripts</b>.</li></ol>
      <p className="font-bold">Use it</p>
      <p>On a recipe page in Safari, tap Share, then "Copy recipe". Come back here, tap Paste and Read it.</p>
      <details className="text-sm"><summary className="min-h-11 py-2 font-bold">What does the code do?</summary><p className="mb-2 text-dim">It looks at the page you have open, finds the recipe data the website made for Google, and copies it. It sends nothing anywhere. Some button names can differ a little between iPhone versions.</p><pre className="overflow-x-auto rounded-xl bg-night p-3 text-xs whitespace-pre-wrap break-words select-text">{SCRIPT}</pre></details>
    </>
  );
}

export function RecipeEditPage() {
  const { id = "" } = useParams();
  const nav = useNavigate();
  const r = useLiveQuery(async () => (await db.recipes.get(id)) ?? null, [id]);
  if (r === undefined) return null;
  if (!r) return <PageHead title="Recipe not found" back="/nutrition/recipes" />;
  return <RecipeForm key={r.id} first={r} onBack={() => nav(-1)} />;
}
function RecipeForm({ first, draft, onBack }: { first: Recipe; draft?: RecipeDraft; onBack: () => void }) {
  const nav = useNavigate();
  const [r, setR] = useState(first);
  const [ing, setIng] = useState(toBox(first.ingredients));
  const [steps, setSteps] = useState(toBox(first.steps));
  const [left, setLeft] = useState(draft?.left ?? []);
  const [touched, setTouched] = useState(false);
  const ingredients = fromBox(ing), stepLines = fromBox(steps);
  const hints = draft && (draft.ingredients.length || draft.steps.length) ? lookOver({ ...draft, ingredients, steps: stepLines, servings: r.servings }) : [];
  const change = (p: Partial<Recipe>) => setR({ ...r, ...p });
  const move = (line: string, to: "ing" | "step" | "drop") => { setLeft(left.filter((x) => x !== line)); if (to === "ing") setIng(`${ing}${ing ? "\n" : ""}${line}`); if (to === "step") setSteps(`${steps}${steps ? "\n" : ""}${line}`); };
  const save = async () => {
    const clean: Recipe = { ...r, name: r.name.trim().slice(0, 200), ingredients, steps: stepLines, url: webLink(r.url), video: webLink(r.video), by: r.by?.trim() || undefined, notes: r.notes?.trim() || undefined, updatedAt: Date.now() };
    await db.recipes.put(clean);
    toast("Recipe saved"); nav(`/recipes/${clean.id}`, { replace: true });
  };
  return (
    <div className="space-y-4">
      <PageHead title={draft ? "Check the recipe" : "Edit recipe"} sub={draft?.how === "data" ? "Copied from the website's own recipe data" : draft?.how === "page" ? "Read from the website's recipe box" : undefined} />
      {hints.length > 0 && <Note tone="warn"><b>Worth a look:</b><br />{hints.map((h) => <span key={h} className="block">{h}</span>)}</Note>}
      {first.original && <details className="card p-4"><summary className="min-h-8 font-bold">Compare with the original text</summary><p className="mt-2 max-h-80 overflow-y-auto text-sm whitespace-pre-wrap break-words text-dim">{first.original}</p></details>}
      <Card className="space-y-3">
        <Field label="Name"><input className="field" value={r.name} maxLength={200} onChange={(e) => change({ name: e.target.value, ...(draft && !touched ? { meals: guessMeals(e.target.value) } : {}) })} /></Field>
        <div className="grid grid-cols-2 gap-3"><Field label="Serves"><NumInput value={r.servings} onChange={(servings) => change({ servings: servings && Math.min(100, servings) })} /></Field><Field label="Minutes"><NumInput whole value={r.minutes} onChange={(minutes) => change({ minutes: minutes && Math.min(10000, minutes) })} /></Field></div>
        <div><p className="mb-1 text-sm font-bold text-dim">Good for</p><div className="flex flex-wrap gap-1.5" role="group" aria-label="Good for">{MEALS.map((m) => { const on = r.meals.includes(m); return <button key={m} type="button" aria-pressed={on} onClick={() => { setTouched(true); change({ meals: on ? r.meals.filter((x) => x !== m) : [...r.meals, m] }); }} className={cx("min-h-11 rounded-full border-2 px-3 text-sm font-bold", on ? "border-main bg-main text-night" : "border-line text-dim")}>{MEAL_LABEL[m]}</button>; })}</div></div>
      </Card>
      <Card className="space-y-3">
        <Field label={`Ingredients (${ingredients.length})`} hint="One per line. End a line with : to make it a heading, like Sauce:"><textarea className="field" rows={Math.min(16, Math.max(6, ing.split("\n").length + 1))} value={ing} onChange={(e) => setIng(e.target.value)} /></Field>
        <Field label={`Steps (${stepLines.length})`} hint="One per line. They get their numbers by themselves."><textarea className="field" rows={Math.min(18, Math.max(6, stepLines.length * 3))} value={steps} onChange={(e) => setSteps(e.target.value)} /></Field>
      </Card>
      {left.length > 0 && <Card><CardHead title="Lines I wasn't sure about" /><p className="mb-1 text-sm text-dim">These won't be saved unless you place them.</p><List>{left.map((l) => <div key={l} className="py-2"><p className="break-words">{l}</p><div className="mt-1 flex flex-wrap gap-2"><Btn look="soft" className="min-h-11 px-3 text-sm" onClick={() => move(l, "ing")}>Ingredient</Btn><Btn look="soft" className="min-h-11 px-3 text-sm" onClick={() => move(l, "step")}>Step</Btn><Btn look="ghost" className="min-h-11 px-3 text-sm" onClick={() => move(l, "drop")}>Skip</Btn></div></div>)}</List></Card>}
      <details className="card p-4"><summary className="min-h-8 font-bold">Nutrition, links and notes</summary><div className="mt-3 space-y-3">
        <p className="text-sm text-dim">For one serving. Leave a box empty if you don't know.</p>
        <div className="grid grid-cols-2 gap-3">{NUTRIENTS.map((k) => <Field key={k} label={k === "kcal" ? "Calories" : `${NUTRIENT_LABEL[k]} (g)`}><NumInput value={r.nutrition[k]} onChange={(v) => change({ nutrition: { ...r.nutrition, [k]: v } })} /></Field>)}</div>
        <Field label="By"><input className="field" value={r.by ?? ""} maxLength={200} placeholder="Who made this recipe" onChange={(e) => change({ by: e.target.value })} /></Field>
        <Field label="Link to the recipe"><input className="field" inputMode="url" value={r.url ?? ""} onChange={(e) => change({ url: e.target.value })} /></Field>
        <Field label="Link to the video" hint="YouTube and Instagram videos can play inside the app"><input className="field" inputMode="url" value={r.video ?? ""} onChange={(e) => change({ video: e.target.value })} /></Field>
        <Field label="Notes"><textarea className="field" rows={3} maxLength={10000} value={r.notes ?? ""} onChange={(e) => change({ notes: e.target.value })} /></Field>
      </div></details>
      <div className="flex gap-2"><Btn look="soft" onClick={onBack}>Back</Btn><Btn className="flex-1" disabled={!r.name.trim() || (!ingredients.length && !stepLines.length)} onClick={() => void save()}>Save {plural(ingredients.length, "ingredient")}, {plural(stepLines.length, "step")}</Btn></div>
      {!r.name.trim() && <p className="text-center text-sm text-peach">Give it a name to save it.</p>}
    </div>
  );
}
