/** Barcode scanner. ZXing reads the camera picture on the phone itself, because Safari has no built-in barcode reader. */
import { useCallback, useEffect, useRef, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { BrowserMultiFormatReader, type IScannerControls } from "@zxing/browser";
import { BarcodeFormat, DecodeHintType } from "@zxing/library";
import { ImageUp } from "lucide-react";
import { db } from "@/database/db";
import type { Food } from "@/types/schema";
import { useSettings, useToday } from "@/hooks/data";
import { Btn, Card, Field, LinkBtn, Note, PageHead, Sheet } from "@/components/ui";
import { expandUpcE, normaliseBarcode } from "@/services/barcode/code";
import { lookupBarcode } from "@/services/nutrition/online";
import { PREVIEW } from "@/utils/preview";
import { asMeal, logItems, MEAL_LABEL, rememberFood } from "./actions";
import { FoodForm, newFood, Portion } from "./FoodForms";

const hints = new Map<DecodeHintType, unknown>([[DecodeHintType.POSSIBLE_FORMATS, [BarcodeFormat.EAN_13, BarcodeFormat.UPC_A, BarcodeFormat.EAN_8, BarcodeFormat.UPC_E]], [DecodeHintType.TRY_HARDER, true]]);
type Found = { code: string; food?: Food; form?: boolean; message?: string };

/** Your phone first (works offline), then Open Food Facts. */
async function findFood(code: string, online: boolean): Promise<Found> {
  const codes = [code, expandUpcE(code)].filter((c): c is string => !!c);
  for (const c of codes) { const f = await db.foods.where("barcode").equals(c).first(); if (f) return { code: c, food: f }; }
  if (!online) return { code, message: PREVIEW ? "Looking up products works in the real app, not in this preview." : "Online search is switched off in Settings." };
  try {
    for (const c of codes) { const f = await lookupBarcode(c); if (f) return { code: c, food: f }; }
    return { code, message: "This product is not in Open Food Facts yet." };
  } catch (e) { return { code, message: (e as Error).message }; }
}
export function ScanPage() {
  const [params] = useSearchParams();
  const nav = useNavigate();
  const today = useToday();
  const date = params.get("date") ?? today, meal = asMeal(params.get("meal"));
  const { onlineLookups } = useSettings();
  const video = useRef<HTMLVideoElement>(null), file = useRef<HTMLInputElement>(null);
  const [camera, setCamera] = useState<"starting" | "on" | string>("starting");
  const [typed, setTyped] = useState("");
  const [bad, setBad] = useState<string>();
  const [found, setFound] = useState<Found | null>(null);
  const [looking, setLooking] = useState<string | null>(null);
  const [round, setRound] = useState(0);
  const busy = useRef(false);

  const handle = useCallback(async (raw: string): Promise<boolean> => {
    const code = normaliseBarcode(raw);
    if (!code || busy.current) return false;
    busy.current = true;
    navigator.vibrate?.(60);
    setLooking(code);
    setFound(await findFood(code, onlineLookups && !PREVIEW));
    setLooking(null);
    return true;
  }, [onlineLookups]);
  const again = () => { busy.current = false; setFound(null); setRound((n) => n + 1); };

  useEffect(() => {
    if (found) return;
    let controls: IScannerControls | undefined, gone = false;
    if (PREVIEW) { setCamera("The camera only works in the real app, not in this preview."); return; }
    if (!navigator.mediaDevices?.getUserMedia) { setCamera("The camera is not available here."); return; }
    setCamera("starting");
    const reader = new BrowserMultiFormatReader(hints, { delayBetweenScanAttempts: 120 });
    // Two matching reads in a row, so one blurry frame cannot give a wrong product.
    let last = "";
    reader.decodeFromConstraints({ video: { facingMode: { ideal: "environment" }, width: { ideal: 1280 }, height: { ideal: 720 } }, audio: false }, video.current!, (result) => {
      const text = result?.getText();
      if (!text) return;
      if (text === last) void handle(text).then((ok) => ok && controls?.stop()); else last = text;
    }).then((c) => { controls = c; if (gone) c.stop(); else setCamera("on"); }, (e: Error) => { if (!gone) setCamera(e.name === "NotAllowedError" ? "The camera is blocked. You can allow it in your iPhone settings, or type the number below." : e.name === "NotFoundError" ? "No camera was found." : "The camera could not start. Close other apps that use it and try again."); });
    return () => { gone = true; controls?.stop(); };
  }, [round, !!found, handle]);

  const fromPhoto = async (f: File) => {
    setBad(undefined);
    const url = URL.createObjectURL(f);
    try { const r = await new BrowserMultiFormatReader(hints).decodeFromImageUrl(url); if (!(await handle(r.getText()))) setBad("That barcode could not be read."); } catch { setBad("No barcode found in that photo. Try a closer, sharper one."); }
    URL.revokeObjectURL(url);
  };
  const manual = async () => { setBad(undefined); if (!(await handle(typed))) setBad("That number does not look right. Check the digits under the barcode."); };
  const food = found?.food;
  return (
    <div className="space-y-4">
      <PageHead title="Scan barcode" back sub={`Adding to ${MEAL_LABEL[meal].toLowerCase()}`} />
      <div className="relative aspect-[4/3] overflow-hidden rounded-2xl border-2 border-line bg-black">
        <video ref={video} muted playsInline className="h-full w-full object-cover" />
        {camera === "on" ? <div aria-hidden className="absolute inset-x-8 top-1/2 h-28 -translate-y-1/2 rounded-lg border-4 border-main/80"><div className="absolute inset-x-2 top-1/2 h-0.5 bg-pop" /></div> : <p role="status" className="absolute inset-0 flex items-center justify-center p-6 text-center">{camera === "starting" ? "Starting camera..." : camera}</p>}
        {looking && <p role="status" className="absolute inset-x-0 bottom-0 bg-raised py-2 text-center font-bold">Found {looking}, looking it up...</p>}
      </div>
      <p className="text-center text-sm text-dim">Hold the barcode inside the box, about a hand's length away.</p>
      <Card>
        <Field label="Or type the number under the barcode"><div className="flex gap-2"><input className="field" inputMode="numeric" autoComplete="off" value={typed} onChange={(e) => setTyped(e.target.value)} onKeyDown={(e) => e.key === "Enter" && void manual()} /><Btn disabled={!typed.trim() || !!looking} onClick={() => void manual()}>Find</Btn></div></Field>
        {bad && <p role="alert" className="mt-2 text-sm text-peach">{bad}</p>}
        <div className="mt-3 grid grid-cols-2 gap-2"><Btn look="soft" className="text-sm" onClick={() => file.current?.click()}><ImageUp size={18} /> Use a photo</Btn><LinkBtn look="soft" className="text-sm" to={`/nutrition/add?date=${date}&meal=${meal}`}>Search by name</LinkBtn></div>
        <input ref={file} type="file" accept="image/*" hidden aria-label="Barcode photo" onChange={(e) => { const f = e.target.files?.[0]; if (f) void fromPhoto(f); e.target.value = ""; }} />
      </Card>
      <Sheet open={!!found} onClose={again} title={found?.form ? "Add this product" : food?.name ?? "Not found"}>{found && (found.form ? <FoodForm food={food ?? newFood({ barcode: found.code })} onSaved={(f) => setFound({ code: found.code, food: f })} />
        : food ? <Portion food={food} action={`Add to ${MEAL_LABEL[meal].toLowerCase()}`} onEdit={() => setFound({ ...found, form: true })} onAdd={async (d) => { await rememberFood(food); await logItems([d], date, meal); nav(`/nutrition${date === today ? "" : `?date=${date}`}`, { replace: true }); }} />
        : <><Note tone="warn">{found.message}</Note><p className="text-sm text-dim">Barcode {found.code}</p><Btn className="w-full" onClick={() => setFound({ ...found, form: true })}>Copy it from the label</Btn><LinkBtn look="soft" className="w-full" to={`/nutrition/add?date=${date}&meal=${meal}`}>Search by name</LinkBtn><Btn look="ghost" className="w-full" onClick={again}>Scan again</Btn></>)}</Sheet>
    </div>
  );
}
