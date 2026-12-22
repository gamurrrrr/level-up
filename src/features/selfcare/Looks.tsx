/** Photos of past appointments. Made for one moment: sitting in the chair and showing the stylist what you had last time. */
import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useLiveQuery } from "dexie-react-hooks";
import { Camera, ChevronLeft, ChevronRight, X } from "lucide-react";
import { db } from "@/database/db";
import type { Photo, TreatmentVisit } from "@/types/schema";
import { useToday } from "@/hooks/data";
import { BlobImg, Btn, Card, CardHead, Confirm, Field, NumInput } from "@/components/ui";
import { shrink } from "@/services/ai/client";
import { fromDay } from "@/utils/dates";
import { cx, plural, uid } from "@/utils/misc";
import { toast } from "@/store/ui";

export const visitPhoto = (v: TreatmentVisit, blob: Blob, n = 0): Photo => ({ id: uid(), kind: "visit", visitId: v.id, date: v.date, blob, createdAt: Date.now() + n });
const fullDate = (d: string) => fromDay(d).toLocaleDateString(undefined, { month: "long", day: "numeric", year: "numeric" });

export function AddPhotos({ onAdd }: { onAdd: (blobs: Blob[]) => void }) {
  const input = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const load = async (files: File[]) => {
    setBusy(true);
    const done = await Promise.allSettled(files.map((f) => shrink(f, 1800)));
    const good = done.flatMap((d) => (d.status === "fulfilled" ? [d.value] : []));
    if (good.length < files.length) toast(good.length ? "Some photos could not be opened" : "That photo could not be opened");
    if (good.length) onAdd(good);
    setBusy(false);
  };
  return (
    <>
      <Btn look="soft" className="w-full" disabled={busy} onClick={() => input.current?.click()}><Camera size={18} /> {busy ? "Adding..." : "Add photos"}</Btn>
      <input ref={input} type="file" accept="image/*" multiple hidden aria-label="Choose appointment photos" onChange={(e) => { const f = [...(e.target.files ?? [])]; if (f.length) void load(f); e.target.value = ""; }} />
    </>
  );
}

type Look = { p: Photo; v: TreatmentVisit };
/** Every appointment photo, newest first, with a filter per treatment. */
export function Looks({ visits, photos }: { visits: TreatmentVisit[]; photos: Photo[] }) {
  const [only, setOnly] = useState<string | null>(null);
  const [at, setAt] = useState<number | null>(null);
  const byId = new Map(visits.map((v) => [v.id, v]));
  const all: Look[] = photos.flatMap((p) => { const v = byId.get(p.visitId ?? ""); return v ? [{ p, v }] : []; }).sort((a, b) => b.v.date.localeCompare(a.v.date) || a.p.createdAt - b.p.createdAt);
  if (!all.length) return null;
  const names = [...new Set(all.map((l) => l.v.name))], pick = only && names.includes(only) ? only : null;
  const list = pick ? all.filter((l) => l.v.name === pick) : all;
  return (
    <Card>
      <CardHead icon="heart" title="My looks" />
      <p className="mb-2 text-sm text-dim">Tap a photo to show it big.</p>
      {names.length > 1 && <div className="mb-3 flex flex-wrap gap-1.5" role="group" aria-label="Treatment">{[null, ...names].map((n) => <button key={n ?? "all"} type="button" aria-pressed={pick === n} onClick={() => setOnly(n)} className={cx("min-h-10 rounded-full border-2 px-3 text-sm font-bold", pick === n ? "border-main bg-main text-night" : "border-line text-dim")}>{n ?? "All"}</button>)}</div>}
      <div className="grid grid-cols-3 gap-2">{list.map((l, i) => <button key={l.p.id} type="button" className="min-w-0 text-left" onClick={() => setAt(i)}><BlobImg blob={l.p.blob} alt={`${l.v.name}, ${fullDate(l.v.date)}`} className="aspect-[3/4] w-full rounded-lg border-2 border-line object-cover" /><span className="block truncate text-xs font-bold">{l.v.name}</span><span className="block text-xs text-dim">{fromDay(l.v.date).toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" })}</span></button>)}</div>
      {at !== null && list[at] && <Viewer looks={list} at={at} onMove={setAt} onClose={() => setAt(null)} />}
    </Card>
  );
}

/** Fills the whole screen. Tap the photo to zoom in, then drag to look around. */
export function Viewer({ looks, at, onMove, onClose }: { looks: Look[]; at: number; onMove: (n: number) => void; onClose: () => void }) {
  const [zoom, setZoom] = useState(false);
  const close = useRef<HTMLButtonElement>(null);
  const { p, v } = looks[at];
  const go = (n: number) => { if (looks[n]) { setZoom(false); onMove(n); } };
  useEffect(() => {
    const before = document.activeElement as HTMLElement | null;
    close.current?.focus();
    return () => before?.focus?.();
  }, []);
  useEffect(() => {
    // Listens first and stops the key there, so Escape closes the photo and not the sheet under it.
    const key = (e: KeyboardEvent) => { if (["Escape", "ArrowLeft", "ArrowRight"].includes(e.key)) { e.stopPropagation(); if (e.key === "Escape") onClose(); else go(at + (e.key === "ArrowLeft" ? -1 : 1)); } };
    document.addEventListener("keydown", key, true);
    return () => document.removeEventListener("keydown", key, true);
  });
  const round = "flex size-12 flex-none items-center justify-center rounded-full bg-raised text-ink disabled:opacity-30";
  return createPortal(
    <div role="dialog" aria-modal="true" aria-label={`${v.name}, ${fullDate(v.date)}`} className="fixed inset-0 z-[100] flex flex-col bg-black" style={{ paddingTop: "env(safe-area-inset-top)", paddingBottom: "env(safe-area-inset-bottom)" }}>
      <div className="flex items-center justify-between gap-3 p-3"><div className="min-w-0"><p className="truncate font-pixel text-xl">{v.name}</p><p className="text-sm text-dim">{fullDate(v.date)}</p></div><button ref={close} type="button" aria-label="Close photo" className={round} onClick={onClose}><X /></button></div>
      <div className={cx("min-h-0 flex-1", zoom ? "overflow-auto" : "overflow-hidden")}><button type="button" aria-label={zoom ? "Zoom out" : "Zoom in"} className={cx("block", zoom ? "w-[230%]" : "h-full w-full")} onClick={() => setZoom(!zoom)}><BlobImg blob={p.blob} alt={`${v.name}, ${fullDate(v.date)}`} className={zoom ? "w-full" : "h-full w-full object-contain"} /></button></div>
      <div className="flex items-center gap-3 p-3"><button type="button" aria-label="Newer photo" className={round} disabled={!at} onClick={() => go(at - 1)}><ChevronLeft /></button><p className="max-h-24 min-w-0 flex-1 overflow-y-auto text-center text-sm break-words">{v.notes || <span className="text-dim">{looks.length > 1 ? `${at + 1} of ${looks.length}` : "Tap the photo to zoom"}</span>}</p><button type="button" aria-label="Older photo" className={round} disabled={at === looks.length - 1} onClick={() => go(at + 1)}><ChevronRight /></button></div>
    </div>, document.body);
}

/** One past appointment: its photos, and fixing the date, cost or notes. */
export function PastVisit({ v: first, onClose }: { v: TreatmentVisit; onClose: () => void }) {
  const today = useToday();
  const [v, set] = useState(first);
  const [at, setAt] = useState<number | null>(null);
  const [gone, setGone] = useState(false);
  const photos = useLiveQuery(async () => (await db.photos.where("kind").equals("visit").toArray()).filter((p) => p.visitId === first.id).sort((a, b) => a.createdAt - b.createdAt), [first.id]);
  if (!photos) return null;
  const add = async (blobs: Blob[]) => { try { await db.photos.bulkAdd(blobs.map((b, i) => visitPhoto(v, b, i))); toast(blobs.length === 1 ? "Photo saved" : `${blobs.length} photos saved`); } catch { toast("There was not enough space to save this photo"); } };
  const save = async () => { await db.transaction("rw", db.treatmentVisits, db.photos, async () => { await db.treatmentVisits.put(v); for (const p of photos) await db.photos.update(p.id, { date: v.date }); }); onClose(); toast("Saved"); };
  const remove = async () => {
    await db.transaction("rw", db.treatmentVisits, db.photos, async () => { await db.treatmentVisits.delete(first.id); await db.photos.bulkDelete(photos.map((p) => p.id)); });
    onClose();
    toast("Visit deleted", () => void db.transaction("rw", db.treatmentVisits, db.photos, async () => { await db.treatmentVisits.put(first); await db.photos.bulkPut(photos); }));
  };
  return (
    <>
      {photos.length > 0 && <div className="grid grid-cols-2 gap-2">{photos.map((p, i) => <div key={p.id}><button type="button" className="block w-full" onClick={() => setAt(i)}><BlobImg blob={p.blob} alt={`${v.name} photo ${i + 1}`} className="aspect-[3/4] w-full rounded-xl border-2 border-line object-cover" /></button><Btn look="ghost" className="min-h-11 w-full text-sm" aria-label={`Delete photo ${i + 1}`} onClick={() => { void db.photos.delete(p.id); toast("Photo deleted", () => void db.photos.put(p)); }}>Delete</Btn></div>)}</div>}
      <AddPhotos onAdd={(b) => void add(b)} />
      <p className="text-xs text-dim">Photos stay on this phone and are part of your backup.</p>
      <Field label="Date"><input type="date" className="field" max={today} value={v.date} onChange={(e) => e.target.value && set({ ...v, date: e.target.value })} /></Field>
      <Field label="Cost (optional)"><NumInput value={v.cost ?? null} onChange={(c) => set({ ...v, cost: c ?? undefined })} /></Field>
      <Field label="Notes (optional)" hint="Shown under the photo when you open it big"><textarea className="field" rows={3} placeholder="Colour number, shape, length, who did it" value={v.notes ?? ""} onChange={(e) => set({ ...v, notes: e.target.value || undefined })} /></Field>
      <Btn className="w-full" onClick={() => void save()}>Save</Btn>
      <Btn look="danger" className="w-full" onClick={() => setGone(true)}>Delete this visit</Btn>
      <Confirm open={gone} title="Delete this visit?" text={photos.length ? `Its ${plural(photos.length, "photo")} will be deleted too.` : "It will be taken out of your history."} yes="Delete" danger onClose={() => setGone(false)} onYes={() => void remove()} />
      {at !== null && photos[at] && <Viewer looks={photos.map((p) => ({ p, v }))} at={at} onMove={setAt} onClose={() => setAt(null)} />}
    </>
  );
}
