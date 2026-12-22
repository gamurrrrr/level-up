/** The search box and result lists for food. Your phone is searched first; the internet only when you tap the button. */
import { useState, type ReactNode } from "react";
import { useLiveQuery } from "dexie-react-hooks";
import { Globe, Search } from "lucide-react";
import { db } from "@/database/db";
import type { Food } from "@/types/schema";
import { useOnline, useSettings } from "@/hooks/data";
import { Btn, List, Note, Row, Segments } from "@/components/ui";
import { matchFoods } from "@/services/nutrition/common";
import { searchOpenFoodFacts, searchUsda } from "@/services/nutrition/online";
import { groceryFood, knownFoods } from "./actions";
import { PREVIEW } from "@/utils/preview";
import { num } from "@/utils/misc";

type Group = "recent" | "favourites" | "mine" | "groceries";
const SOURCE: Partial<Record<Food["source"], string>> = { custom: "My food", recipe: "Recipe", openfoodfacts: "Open Food Facts", usda: "USDA" };
export const FoodRow = ({ f, onPick }: { f: Food; onPick: (f: Food) => void }) => <Row title={f.name} sub={<>{[f.brand, f.servingLabel].filter(Boolean).join(", ")}{SOURCE[f.source] && <span className="block text-xs">{SOURCE[f.source]}</span>}</>} right={<span className="flex-none text-right text-sm"><b>{f.kcal === null ? "?" : num(f.kcal)}</b> <span className="text-dim">kcal</span><span className="block text-xs text-dim">{f.protein === null ? "?" : num(f.protein, 1)} g protein</span></span>} onClick={() => onPick(f)} />;

export function FoodSearch({ onPick, empty }: { onPick: (f: Food) => void; empty?: (g: Group) => ReactNode }) {
  const [q, setQ] = useState("");
  const [group, setGroup] = useState<Group>("recent");
  const { onlineLookups, usdaKey } = useSettings();
  const online = useOnline();
  const foods = useLiveQuery(knownFoods, []);
  const groceries = useLiveQuery(() => db.groceries.toArray(), []);
  const [web, setWeb] = useState<{ q: string; busy: boolean; list: Food[]; errors: string[] } | null>(null);
  if (!foods || !groceries) return null;
  const text = q.trim();
  const search = async () => {
    setWeb({ q: text, busy: true, list: [], errors: [] });
    const [off, usda] = await Promise.allSettled([searchOpenFoodFacts(text), searchUsda(text, usdaKey)]);
    const list = [...(usda.status === "fulfilled" ? usda.value.slice(0, 8) : []), ...(off.status === "fulfilled" ? off.value : [])];
    const errors = [off.status === "rejected" && `Open Food Facts: ${(off.reason as Error).message}`, usda.status === "rejected" && `USDA: ${(usda.reason as Error).message}`].filter((x) => x !== false);
    setWeb((w) => (w?.q === text ? { q: text, busy: false, list, errors } : w));
  };
  const groups: Record<Group, Food[]> = {
    recent: foods.filter((f) => f.lastUsed).sort((a, b) => b.lastUsed! - a.lastUsed!).slice(0, 25),
    favourites: foods.filter((f) => f.favourite),
    mine: foods.filter((f) => f.source === "custom" || f.source === "recipe").sort((a, b) => a.name.localeCompare(b.name)),
    groceries: groceries.flatMap((g) => groceryFood(g) ?? []),
  };
  const found = matchFoods([...foods, ...groups.groceries.filter((g) => !foods.some((f) => f.id === g.id)).map((g) => ({ ...g, aliases: [] }))], text);
  const showWeb = web?.q === text;
  return (
    <div className="space-y-3">
      <div className="relative"><Search size={18} className="pointer-events-none absolute top-3.5 left-3 text-dim" /><input type="search" className="field pl-10" placeholder="Search foods" aria-label="Search foods" enterKeyHint="search" value={q} onChange={(e) => setQ(e.target.value)} /></div>
      {text ? <>
        <List>{found.map((f) => <FoodRow key={f.id} f={f} onPick={onPick} />)}</List>
        {!found.length && <p className="py-2 text-center text-dim">Nothing on this phone matches "{text}".</p>}
        {PREVIEW ? <p className="text-center text-sm text-dim">Online search works in the real app, not in this preview.</p> : onlineLookups ? showWeb ? <>
          <p className="font-pixel text-lg">{web.busy ? "Searching online..." : `Online results (${web.list.length})`}</p>
          {web.errors.map((e) => <Note key={e} tone="warn">{e}</Note>)}
          <List>{web.list.map((f) => <FoodRow key={f.id} f={f} onPick={onPick} />)}</List>
        </> : <Btn look="soft" className="w-full" disabled={!online || text.length < 2} onClick={() => void search()}><Globe size={18} /> {online ? "Search online" : "Offline: online search is off"}</Btn> : null}
      </> : <>
        <Segments label="Food lists" value={group} onChange={setGroup} options={[{ id: "recent", name: "Recent" }, { id: "favourites", name: "Favourites" }, { id: "mine", name: "My foods" }, { id: "groceries", name: "Groceries" }]} />
        <List>{groups[group].map((f) => <FoodRow key={f.id} f={f} onPick={onPick} />)}</List>
        {!groups[group].length && (empty?.(group) ?? <p className="py-4 text-center text-sm text-dim">{{ recent: "Foods you log show up here. Type above to search.", favourites: "Tap the heart on a food to keep it here.", mine: "Foods and recipes you make show up here.", groceries: "Groceries with nutrition info show up here." }[group]}</p>)}
      </>}
    </div>
  );
}
