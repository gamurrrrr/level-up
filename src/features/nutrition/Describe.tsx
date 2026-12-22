/** Type what you ate, check the draft, then save. Nothing is saved before you confirm. */
import { useRef, useState } from "react";
import { useLiveQuery } from "dexie-react-hooks";
import { Camera, Sparkles, Trash2, Wand2 } from "lucide-react";
import { db } from "@/database/db";
import { Btn, Field, IconBtn, Note, NumInput, Sheet } from "@/components/ui";
import { aiStatus, askAi, shrink } from "@/services/ai/client";
import { describeMeal } from "@/services/nutrition/describe";
import { EMPTY, pickNutrients, scale, totals, type DraftItem } from "@/services/nutrition/logic";
import { num } from "@/utils/misc";
import { knownFoods } from "./actions";
import { EstimateNote, kcalText, NutrientInputs } from "./FoodForms";
import { FoodSearch } from "./FoodSearch";

type Item = DraftItem & { hint?: string };
export function Describe({ onSave, meal }: { onSave: (items: DraftItem[]) => void; meal: string }) {
  const [text, setText] = useState("");
  const [items, setItems] = useState<Item[] | null>(null);
  const [unknown, setUnknown] = useState<string[]>([]);
  const [question, setQuestion] = useState<string | null>(null);
  const [error, setError] = useState<string>();
  const [busy, setBusy] = useState(false);
  const [open, setOpen] = useState<number | null>(null);
  const [fix, setFix] = useState<string | null>(null);
  const [byAi, setByAi] = useState(false);
  const photo = useRef<HTMLInputElement>(null);
  const ai = useLiveQuery(aiStatus, []);

  const local = async () => {
    setError(undefined); setQuestion(null); setByAi(false);
    const [foods, groceries] = await Promise.all([knownFoods(), db.groceries.toArray()]);
    const r = describeMeal(text, foods, groceries);
    setItems(r.items.map(({ typed, fromGrocery, ...i }) => ({ ...i, hint: `You typed "${typed}"${fromGrocery ? ". You often buy this" : ""}` })));
    setUnknown(r.unknown);
  };
  const viaAi = async (image?: Blob) => {
    setBusy(true); setError(undefined);
    try {
      const groceries = await db.groceries.filter((g) => g.regular || !!g.nutrition).limit(60).toArray();
      const r = await askAi("meal", { description: text, groceries: groceries.map((g) => ({ id: g.id, name: g.name, brand: g.brand ?? null })) }, image);
      const byId = new Map(groceries.map((g) => [g.id, g]));
      setItems(r.items.map((i) => {
        const g = i.groceryId ? byId.get(i.groceryId) : undefined;
        // Nutrition you saved for your own product is better than a guess.
        const own = g?.nutrition ? { ...g.nutrition, servingLabel: g.servingLabel ?? "1 serving", servingGrams: g.servingGrams } : null;
        const guess = { kcal: i.kcal, protein: i.protein, carbs: i.carbs, fat: i.fat, fibre: i.fibre, servingLabel: i.serving, servingGrams: i.grams ?? undefined };
        return { name: i.name, qty: i.quantity, ...(own ?? guess), estimated: true, hint: [g && `Matched to your grocery: ${g.name}`, i.note].filter(Boolean).join(". ") || undefined };
      }));
      setQuestion(r.question); setUnknown([]); setByAi(true);
    } catch (e) { setError((e as Error).message); }
    setBusy(false);
  };
  const change = (n: number, patch: Partial<Item>) => setItems(items!.map((x, i) => (i === n ? { ...x, ...patch } : x)));
  const sum = items ? totals(items) : null;
  return (
    <>
      <Field label="What did you have?"><textarea className="field" rows={3} placeholder="Two scrambled eggs, two slices of toast with butter and a small banana" value={text} onChange={(e) => setText(e.target.value)} /></Field>
      <div className="grid gap-2">
        <Btn look={ai?.via ? "soft" : "main"} disabled={!text.trim() || busy} onClick={() => void local()}><Wand2 size={18} /> Match foods on this phone</Btn>
        {ai?.via && <div className="flex gap-2"><Btn className="flex-1" disabled={!text.trim() || busy} onClick={() => void viaAi()}><Sparkles size={18} /> {busy ? "Thinking..." : "Estimate with AI"}</Btn>{ai.images && <Btn look="soft" disabled={busy} aria-label="Estimate from a photo" onClick={() => photo.current?.click()}><Camera size={18} /></Btn>}</div>}
      </div>
      <input ref={photo} type="file" accept="image/*" hidden aria-label="Meal photo" onChange={async (e) => { const f = e.target.files?.[0]; e.target.value = ""; if (!f) return; try { await viaAi(await shrink(f)); } catch { setError("That photo could not be opened."); } }} />
      <p className="text-xs text-dim">{ai?.via ? `The AI button sends your text, a photo if you add one, and the names of groceries you buy to ${ai.via === "claude" ? "Claude" : "your AI server"}.` : "This works offline and knows common foods. It does simple word matching, not AI."}</p>
      {error && <Note tone="warn">{error}</Note>}
      {items && <div className="space-y-3">
        {question && <Note>{question} Add the answer above and try again, or fix it below.</Note>}
        {unknown.map((u) => <div key={u} className="flex items-center gap-2 rounded-xl border-2 border-line px-3 py-1"><span className="flex-1 text-sm">I don't know "{u}"</span><Btn look="ghost" className="text-sm" onClick={() => setFix(u)}>Find it</Btn><Btn look="ghost" className="text-sm" onClick={() => { setItems([...items, { ...EMPTY, name: u, qty: 1, servingLabel: "1 serving", estimated: true }]); setUnknown(unknown.filter((x) => x !== u)); setOpen(items.length); }}>Type it in</Btn></div>)}
        {items.length > 0 && <EstimateNote />}
        {items.map((i, n) => (
          <div key={n} className="rounded-xl border-2 border-line p-3">
            <div className="flex items-center gap-2"><div className="min-w-0 flex-1"><p className="font-bold">{i.name}</p><p className="text-sm text-dim">{i.servingLabel}. {kcalText(scale(i, i.qty).kcal)}</p></div><div className="w-20"><NumInput aria-label={`Servings of ${i.name}`} value={i.qty} onChange={(v) => v && change(n, { qty: v })} /></div><IconBtn label={`Remove ${i.name}`} className="w-9" onClick={() => { setItems(items.filter((_, x) => x !== n)); setOpen(null); }}><Trash2 size={18} /></IconBtn></div>
            {i.hint && <p className="mt-1 text-xs text-dim">{i.hint}</p>}
            <button type="button" className="min-h-10 text-sm font-bold text-main underline" aria-expanded={open === n} onClick={() => setOpen(open === n ? null : n)}>{open === n ? "Close" : "Edit details"}</button>
            {open === n && <div className="space-y-3"><Field label="Name"><input className="field" value={i.name} onChange={(e) => change(n, { name: e.target.value })} /></Field><Field label="One serving is"><input className="field" value={i.servingLabel} onChange={(e) => change(n, { servingLabel: e.target.value })} /></Field><NutrientInputs value={pickNutrients(i)} onChange={(v) => change(n, { ...v, foodId: undefined })} /></div>}
          </div>
        ))}
        {!items.length && !unknown.length && <p className="text-center text-dim">I could not find any food in that.</p>}
        {items.length > 0 && sum && <><p className="text-center font-bold">Total: about {num(sum.sum.kcal)} kcal, {num(sum.sum.protein)} g protein</p><Btn className="w-full" disabled={items.some((i) => !i.name.trim())} onClick={() => onSave(items.map(({ hint: _h, ...i }) => i))}>Save {items.length} to {meal}</Btn>{byAi && <p className="text-center text-xs text-dim">Estimated by AI.</p>}</>}
      </div>}
      <Sheet open={fix !== null} onClose={() => setFix(null)} title={`Find "${fix}"`}>{fix !== null && <FoodSearch onPick={(f) => { setItems([...(items ?? []), { ...pickNutrients(f), foodId: f.id, name: f.name, qty: 1, servingLabel: f.servingLabel, servingGrams: f.servingGrams, estimated: true }]); setUnknown(unknown.filter((x) => x !== fix)); setFix(null); }} />}</Sheet>
    </>
  );
}
