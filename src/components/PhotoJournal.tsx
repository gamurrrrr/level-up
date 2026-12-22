/** Dated photos with a side-by-side view. Used for skin photos and for progress photos. Photos never leave the phone. */
import { useRef, useState } from "react";
import { useLiveQuery } from "dexie-react-hooks";
import { Camera, Trash2 } from "lucide-react";
import { db } from "@/database/db";
import type { Photo } from "@/types/schema";
import { useToday } from "@/hooks/data";
import { BlobImg, Btn, Card, CardHead, Empty, Field, Note, Sheet } from "./ui";
import { shrink } from "@/services/ai/client";
import { daysBetween, shortDay, fromDay } from "@/utils/dates";
import { cx, plural, uid } from "@/utils/misc";
import { toast } from "@/store/ui";

export function PhotoJournal({ kind, title, about }: { kind: Photo["kind"]; title: string; about: string }) {
  const today = useToday();
  const photos = useLiveQuery(async () => (await db.photos.where("kind").equals(kind).toArray()).sort((a, b) => a.date.localeCompare(b.date) || a.createdAt - b.createdAt), [kind]);
  const input = useRef<HTMLInputElement>(null);
  const [draft, setDraft] = useState<{ blob: Blob; date: string; note: string } | null>(null);
  const [open, setOpen] = useState<Photo | null>(null);
  const [pick, setPick] = useState<[string, string] | null>(null);
  const [choosing, setChoosing] = useState<0 | 1 | null>(null);
  if (!photos) return null;
  const year = (d: string) => (d.slice(0, 4) === today.slice(0, 4) ? shortDay(d) : fromDay(d).toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" }));
  const before = photos.find((p) => p.id === pick?.[0]) ?? photos[0];
  const after = photos.find((p) => p.id === pick?.[1]) ?? photos.at(-1);
  const load = async (f: File) => { try { setDraft({ blob: await shrink(f, 1600), date: today, note: "" }); } catch { toast("That photo could not be opened"); } };
  const save = async () => { if (!draft) return; try { await db.photos.add({ id: uid(), kind, date: draft.date, blob: draft.blob, ...(draft.note.trim() ? { note: draft.note.trim() } : {}), createdAt: Date.now() }); setDraft(null); toast("Photo saved"); } catch { toast("There was not enough space to save this photo"); } };
  return (
    <>
      {before && after && before.id !== after.id && <Card>
        <CardHead icon="sparkle" title="Before and after" />
        <div className="grid grid-cols-2 gap-2">{([before, after] as const).map((p, i) => <button key={i} type="button" className="text-left" onClick={() => setChoosing(i as 0 | 1)}><BlobImg blob={p.blob} alt={`${i ? "After" : "Before"}, ${year(p.date)}`} className="aspect-[3/4] w-full rounded-xl border-2 border-line object-cover" /><span className="mt-1 block text-sm font-bold">{year(p.date)}</span><span className="text-xs text-main underline">Change</span></button>)}</div>
        <p className="mt-2 text-sm text-dim">{plural(Math.abs(daysBetween(before.date, after.date)), "day")} apart. Similar light and angle make photos easier to compare.</p>
      </Card>}
      <Card>
        <CardHead icon="heart" title={title} right={<Btn className="min-h-11 text-sm" onClick={() => input.current?.click()}><Camera size={16} /> Add</Btn>} />
        {photos.length ? <div className="grid grid-cols-3 gap-2">{[...photos].reverse().map((p) => <button key={p.id} type="button" onClick={() => setOpen(p)}><BlobImg blob={p.blob} alt={`Photo from ${year(p.date)}`} className="aspect-[3/4] w-full rounded-lg border-2 border-line object-cover" /><span className="text-xs text-dim">{year(p.date)}</span></button>)}</div> : <Empty icon="heart" title="No photos yet">{about}</Empty>}
        <p className="mt-3 text-xs text-dim">Photos stay on this phone and are never sent anywhere.</p>
        <input ref={input} type="file" accept="image/*" hidden aria-label="Choose a photo" onChange={(e) => { const f = e.target.files?.[0]; if (f) void load(f); e.target.value = ""; }} />
      </Card>
      <Sheet open={!!draft} onClose={() => setDraft(null)} title="Add photo" foot={<Btn onClick={() => void save()}>Save photo</Btn>}>{draft && <><BlobImg blob={draft.blob} alt="Your new photo" className="mx-auto max-h-[40dvh] rounded-xl" /><Field label="Date"><input type="date" className="field" max={today} value={draft.date} onChange={(e) => e.target.value && setDraft({ ...draft, date: e.target.value })} /></Field><Field label="Note (optional)"><input className="field" value={draft.note} onChange={(e) => setDraft({ ...draft, note: e.target.value })} /></Field></>}</Sheet>
      <Sheet open={!!open} onClose={() => setOpen(null)} title={open ? year(open.date) : ""}>{open && <><BlobImg blob={open.blob} alt={`Photo from ${year(open.date)}`} className="mx-auto max-h-[60dvh] rounded-xl" />{open.note && <Note>{open.note}</Note>}<Btn look="danger" className="w-full" onClick={() => { const p = open; void db.photos.delete(p.id); setOpen(null); toast("Photo deleted", () => void db.photos.put(p)); }}><Trash2 size={18} /> Delete photo</Btn></>}</Sheet>
      <Sheet open={choosing !== null} onClose={() => setChoosing(null)} title={choosing ? "Choose the after photo" : "Choose the before photo"}><div className="grid grid-cols-3 gap-2">{photos.map((p) => { const on = p.id === (choosing ? after : before)?.id; return <button key={p.id} type="button" onClick={() => { setPick(choosing ? [before!.id, p.id] : [p.id, after!.id]); setChoosing(null); }}><BlobImg blob={p.blob} alt={year(p.date)} className={cx("aspect-[3/4] w-full rounded-lg border-2 object-cover", on ? "border-main" : "border-line")} /><span className="text-xs">{year(p.date)}</span></button>; })}</div></Sheet>
    </>
  );
}
