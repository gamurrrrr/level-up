/** Body progress photos: dated, tagged by angle, with a side-by-side view. They never leave the phone. */
import { useRef, useState } from "react";
import { useLiveQuery } from "dexie-react-hooks";
import { Camera, Trash2 } from "lucide-react";
import { db } from "@/database/db";
import { ANGLES, type Angle, type Photo } from "@/types/schema";
import { useToday } from "@/hooks/data";
import { BlobImg, Btn, Card, CardHead, Empty, Field, Note, Segments, Sheet } from "@/components/ui";
import { shrink } from "@/services/ai/client";
import { daysBetween, yearDay } from "@/utils/dates";
import { cx, plural, uid } from "@/utils/misc";
import { toast } from "@/store/ui";
import { firstAndLast, nextAngle } from "./photos";

const ANGLE_NAME: Record<Angle, string> = { front: "Front", side: "Side", back: "Back" };
const options = ANGLES.map((id) => ({ id, name: ANGLE_NAME[id] }));
type Draft = { blob: Blob; date: string; angle: Angle; note: string };

export function BodyPhotos() {
  const today = useToday();
  const all = useLiveQuery(async () => (await db.photos.where("kind").equals("progress").toArray()).sort((a, b) => a.date.localeCompare(b.date) || a.createdAt - b.createdAt), []);
  const input = useRef<HTMLInputElement>(null);
  const [only, setOnly] = useState<Angle | "all">("all");
  const [draft, setDraft] = useState<Draft | null>(null);
  const [openId, setOpenId] = useState<string | null>(null);
  const [pick, setPick] = useState<[string, string] | null>(null);
  const [choosing, setChoosing] = useState<0 | 1 | null>(null);
  if (!all) return null;
  const photos = only === "all" ? all : all.filter((p) => p.angle === only);
  const name = (p: Photo) => `${yearDay(p.date, today)}${p.angle ? `, ${ANGLE_NAME[p.angle].toLowerCase()}` : ""}`;
  const auto = firstAndLast(photos);
  const before = photos.find((p) => p.id === pick?.[0]) ?? auto?.[0], after = photos.find((p) => p.id === pick?.[1]) ?? auto?.[1];
  const open = all.find((p) => p.id === openId);
  const load = async (f: File) => { try { setDraft({ blob: await shrink(f, 1600), date: today, angle: only === "all" ? nextAngle(all, today) : only, note: "" }); } catch { toast("That photo could not be opened"); } };
  const save = async () => {
    if (!draft) return;
    const { note, ...rest } = draft;
    try { await db.photos.add({ id: uid(), kind: "progress", ...rest, ...(note.trim() ? { note: note.trim() } : {}), createdAt: Date.now() }); setDraft(null); toast("Photo saved"); } catch { toast("There was not enough space to save this photo"); }
  };
  return (
    <>
      {all.some((p) => p.angle) && <Segments label="Angle" value={only} onChange={(a) => { setOnly(a); setPick(null); }} options={[{ id: "all", name: "All" }, ...options]} />}
      {before && after && before.id !== after.id && <Card>
        <CardHead icon="sparkle" title="Then and now" />
        <div className="grid grid-cols-2 gap-2">{([before, after] as const).map((p, i) => <button key={i} type="button" className="text-left" onClick={() => setChoosing(i as 0 | 1)}><BlobImg blob={p.blob} alt={`${i ? "Now" : "Then"}, ${name(p)}`} className="aspect-[3/4] w-full rounded-xl border-2 border-line object-cover" /><span className="mt-1 block text-sm font-bold">{name(p)}</span><span className="text-xs text-main underline">Change</span></button>)}</div>
        <p className="mt-2 text-sm text-dim">{plural(Math.abs(daysBetween(before.date, after.date)), "day")} apart. Light, posture and time of day change how a photo looks, so don't read too much into one.</p>
      </Card>}
      <Card>
        <CardHead icon="heart" title="Body progress" right={<Btn className="min-h-11 text-sm" onClick={() => input.current?.click()}><Camera size={16} /> Add</Btn>} />
        {photos.length ? <div className="grid grid-cols-3 gap-2">{[...photos].reverse().map((p) => <button key={p.id} type="button" className="text-left" onClick={() => setOpenId(p.id)}><BlobImg blob={p.blob} alt={`Photo from ${name(p)}`} className="aspect-[3/4] w-full rounded-lg border-2 border-line object-cover" /><span className="text-xs text-dim">{name(p)}</span></button>)}</div>
          : <Empty icon="heart" title={only === "all" ? "No photos yet" : `No ${only} photos yet`}>Every 2 to 4 weeks is plenty. Same spot, same light, same angle. Only if it feels good to you!</Empty>}
        <p className="mt-3 text-xs text-dim">Photos stay on this phone. They are only copied if you save a backup with photos in it.</p>
        <input ref={input} type="file" accept="image/*" hidden aria-label="Choose a body progress photo" onChange={(e) => { const f = e.target.files?.[0]; if (f) void load(f); e.target.value = ""; }} />
      </Card>
      <Sheet open={!!draft} onClose={() => setDraft(null)} title="Add photo" foot={<Btn onClick={() => void save()}>Save photo</Btn>}>{draft && <>
        <BlobImg blob={draft.blob} alt="Your new photo" className="mx-auto max-h-[40dvh] rounded-xl" />
        <Segments label="Angle of this photo" value={draft.angle} onChange={(angle) => setDraft({ ...draft, angle })} options={options} />
        <Field label="Date"><input type="date" className="field" max={today} value={draft.date} onChange={(e) => e.target.value && setDraft({ ...draft, date: e.target.value })} /></Field>
        <Field label="Note (optional)"><input className="field" value={draft.note} onChange={(e) => setDraft({ ...draft, note: e.target.value })} /></Field>
      </>}</Sheet>
      <Sheet open={!!open} onClose={() => setOpenId(null)} title={open ? yearDay(open.date, today) : ""}>{open && <>
        <BlobImg blob={open.blob} alt={`Photo from ${name(open)}`} className="mx-auto max-h-[60dvh] rounded-xl" />
        {open.note && <Note>{open.note}</Note>}
        <Segments label="Angle of this photo" value={open.angle ?? ("" as Angle)} onChange={(angle) => void db.photos.update(open.id, { angle })} options={options} />
        <Btn look="danger" className="w-full" onClick={() => { const p = open; void db.photos.delete(p.id); setOpenId(null); toast("Photo deleted", () => void db.photos.put(p)); }}><Trash2 size={18} /> Delete photo</Btn>
      </>}</Sheet>
      <Sheet open={choosing !== null} onClose={() => setChoosing(null)} title={choosing ? "Choose the now photo" : "Choose the then photo"}><div className="grid grid-cols-3 gap-2">{photos.map((p) => { const on = p.id === (choosing ? after : before)?.id; return <button key={p.id} type="button" className="text-left" onClick={() => { setPick(choosing ? [before!.id, p.id] : [p.id, after!.id]); setChoosing(null); }}><BlobImg blob={p.blob} alt={name(p)} className={cx("aspect-[3/4] w-full rounded-lg border-2 object-cover", on ? "border-main" : "border-line")} /><span className="text-xs">{name(p)}</span></button>; })}</div></Sheet>
    </>
  );
}
