import { useEffect, useRef, useState, type ReactNode } from "react";
import { useLiveQuery } from "dexie-react-hooks";
import { Lock } from "lucide-react";
import { db, saveSettings, storageMode } from "@/database/db";
import { backupNow, checkBackup, eraseEverything, FRIENDLY, restoreBackup, type CheckedBackup } from "@/database/backup";
import { useGameData, useSettings } from "@/hooks/data";
import { needsInstall } from "@/hooks/install";
import { Btn, Card, CardHead, Confirm, Field, List, Note, NumInput, PageHead, Row, Segments, Sheet, Stepper, Toggle } from "@/components/ui";
import { Icon } from "@/pixel/Px";
import { GOAL_INFO } from "../goals/logic";
import { levelFor, THEMES, totalXp } from "../gamification/logic";
import { refreshInsights } from "../coach/store";
import { niceDay, toDay, midDay } from "@/utils/dates";
import { cx, plural } from "@/utils/misc";
import { toast } from "@/store/ui";
import { NUTRIENT_LABEL, NUTRIENTS } from "@/services/nutrition/logic";
import { PREVIEW } from "@/utils/preview";
import type { Settings } from "@/types/schema";

export function SettingsPage() {
  const s = useSettings();
  return (
    <div className="space-y-4">
      <PageHead title="Settings" back />
      {needsInstall() && <Note tone="warn">For the full app, open this page in Safari, tap Share, then "Add to Home Screen". Do this before you log things: the Home Screen app keeps its own separate data.</Note>}
      <Card>
        <CardHead icon="dumbbell" title="Training" />
        <p className="mb-1 text-sm font-bold text-dim">Weight unit</p>
        <Segments label="Weight unit" value={s.unit} onChange={(unit) => void saveSettings({ unit })} options={[{ id: "lb", name: "Pounds (lb)" }, { id: "kg", name: "Kilograms (kg)" }]} />
        <List>
          <Toggle label="Start rest timer automatically" on={s.rest.auto} onChange={(auto) => void saveSettings({ rest: { ...s.rest, auto } })} />
          <Toggle label="Timer sounds" hint="Plays over your music while the app is open, and stays quiet if your iPhone is on silent. iPhones do not let web apps ring in the background." on={s.rest.sound} onChange={(sound) => void saveSettings({ rest: { ...s.rest, sound } })} />
          <Toggle label="Keep screen on during workouts" on={s.keepAwake} onChange={(keepAwake) => void saveSettings({ keepAwake })} />
        </List>
      </Card>
      <Targets s={s} />
      <Card>
        <CardHead icon="star" title="Coach Pip" />
        <Toggle label="Show coach tips" on={s.coach.enabled} onChange={(enabled) => { void saveSettings({ coach: { ...s.coach, enabled } }).then(() => refreshInsights()); }} />
        {s.coach.enabled && <Field label="Weeks without progress before I mention it"><Stepper label="weeks" value={s.coach.stallWeeks} min={2} max={12} onChange={(stallWeeks) => { void saveSettings({ coach: { ...s.coach, stallWeeks } }).then(() => refreshInsights()); }} /></Field>}
      </Card>
      <Look s={s} />
      {!PREVIEW && <Online s={s} />}
      <Data s={s} />
      <About />
    </div>
  );
}
function Targets({ s }: { s: Settings }) {
  const set = (k: keyof Settings["targets"], v: number | null) => void saveSettings({ targets: { ...s.targets, [k]: v } });
  return (
    <Card>
      <Row className="mb-2 py-0" to="/goal" left={<Icon name="star" size={28} />} title={s.goal ? `My goal: ${GOAL_INFO[s.goal].name}` : "Pick a goal"} sub="Get suggestions that fit it" />
      <CardHead icon="apple" title="Daily targets" />
      <p className="mb-3 text-sm text-dim">All optional. Leave a box empty if you don't want a target. If you're unsure what suits you, a doctor or dietitian can help.</p>
      <div className="grid grid-cols-2 gap-3">
        {NUTRIENTS.map((k) => <Field key={k} label={`${NUTRIENT_LABEL[k]} (${k === "kcal" ? "kcal" : "g"})`}><NumInput whole value={s.targets[k]} onChange={(v) => set(k, v || null)} placeholder="No target" /></Field>)}
        <Field label="Water (ml)"><NumInput whole value={s.targets.waterMl} onChange={(v) => v && set("waterMl", v)} /></Field>
        <Field label="Steps"><NumInput whole value={s.targets.steps} onChange={(v) => v && set("steps", v)} /></Field>
      </div>
    </Card>
  );
}
function Look({ s }: { s: Settings }) {
  const d = useGameData();
  const level = d ? levelFor(totalXp(d)).level : 1;
  return (
    <Card>
      <CardHead icon="sparkle" title="Look and rewards" />
      <Toggle label="XP, badges and streaks" hint="Switch off to hide all game extras." on={s.gamification} onChange={(gamification) => void saveSettings({ gamification })} />
      <p className="mt-2 mb-2 text-sm font-bold text-dim">Colour theme</p>
      <div className="grid grid-cols-5 gap-2">{THEMES.map((t) => { const locked = s.gamification && level < t.level; return <button key={t.id} type="button" disabled={locked} aria-pressed={s.theme === t.id} aria-label={locked ? `${t.name}, unlocks at level ${t.level}` : t.name} onClick={() => void saveSettings({ theme: t.id })} className={cx("flex min-h-[76px] flex-col items-center justify-center gap-1 rounded-xl border-2 text-xs font-bold", s.theme === t.id ? "border-main" : "border-line")}><span className={cx("flex size-8 overflow-hidden rounded-md", locked && "opacity-35")}>{t.colours.map((c) => <span key={c} className="flex-1" style={{ background: c }} />)}</span>{locked ? <span className="flex items-center gap-0.5 text-dim"><Lock size={11} /> Lv {t.level}</span> : t.name}</button>; })}</div>
    </Card>
  );
}
function Online({ s }: { s: Settings }) {
  const [url, setUrl] = useState<string | null>(null);
  const bad = !!s.ai.url && !/^https:\/\//.test(s.ai.url);
  return (
    <Card>
      <CardHead icon="barcode" title="Online helpers" />
      <Toggle label="Online food search" hint="Sends only the barcode or words you search for to Open Food Facts and the USDA. Never your diary." on={s.onlineLookups} onChange={(onlineLookups) => void saveSettings({ onlineLookups })} />
      {s.onlineLookups && <Field label="USDA key (optional)" hint={<>The search works without one but only a few times an hour. A key is free at fdc.nal.usda.gov/api-key-signup. It stays on this phone and is left out of backups.</>}><input className="field" autoComplete="off" autoCapitalize="none" spellCheck={false} value={s.usdaKey} onChange={(e) => void saveSettings({ usdaKey: e.target.value.trim() })} placeholder="Not set" /></Field>}
      <div className="mt-3 border-t-2 border-line/60">
        <Toggle label="My AI server" hint="Optional and usually costs money. Lets you describe any meal, or read a receipt photo. The app is complete without it." on={s.ai.enabled} onChange={(enabled) => void saveSettings({ ai: { ...s.ai, enabled } })} />
        {s.ai.enabled && <div className="space-y-3">
          <Field label="Server address"><input className="field" inputMode="url" autoCapitalize="none" spellCheck={false} placeholder="https://..." value={url ?? s.ai.url} onChange={(e) => setUrl(e.target.value)} onBlur={() => { if (url !== null) void saveSettings({ ai: { ...s.ai, url: url.trim() } }); setUrl(null); }} /></Field>
          {bad && <Note tone="warn">The address must start with https://</Note>}
          <Field label="Passcode" hint="The passcode you chose for your own server. Do not paste an AI company's secret key here."><input className="field" type="password" autoComplete="off" value={s.ai.passcode} onChange={(e) => { const v = e.target.value; if (!v.startsWith("sk-")) void saveSettings({ ai: { ...s.ai, passcode: v } }); else toast("That looks like a secret key. It belongs on the server only."); }} /></Field>
        </div>}
      </div>
    </Card>
  );
}
function Data({ s }: { s: Settings }) {
  const file = useRef<HTMLInputElement>(null);
  const [found, setFound] = useState<CheckedBackup | null>(null);
  const [error, setError] = useState<string>();
  const [photos, setPhotos] = useState(true);
  const [erase, setErase] = useState(false);
  const [busy, setBusy] = useState(false);
  const [kept, setKept] = useState<boolean>();
  const counts = useLiveQuery(async () => ({ sessions: await db.sessions.count(), diary: await db.diary.count(), photos: await db.photos.count() }), []);
  useEffect(() => { void navigator.storage?.persisted?.().then(setKept, () => undefined); }, []);
  const read = async (f: File) => { setError(undefined); try { setFound(checkBackup(await f.text())); } catch (e) { setError((e as Error).message); } };
  const restore = async (mode: "replace" | "merge") => { try { await restoreBackup(found!, mode); await refreshInsights(); toast("Backup restored"); setFound(null); } catch (e) { setError(`Nothing was changed. ${(e as Error).message}`); setFound(null); } };
  return (
    <Card>
      <CardHead icon="lock" title="Your data" />
      <p className="text-sm text-dim">Everything is saved only on this {storageMode === "saved" ? "device" : "page, and this preview cannot keep it"}. {counts && `${plural(counts.sessions, "workout")}, ${plural(counts.diary, "food entry", "food entries")}, ${plural(counts.photos, "photo")}.`} Deleting the app deletes your data, so save a backup now and then.</p>
      {kept === false && storageMode === "saved" && <p className="mt-2 text-sm text-peach">Your browser may clear this data if it runs low on space. Adding the app to your Home Screen helps.</p>}
      <p className="mt-2 text-sm">{s.lastBackupAt ? `Last backup: ${midDay(toDay(s.lastBackupAt))}` : "No backup yet"}</p>
      <Toggle label="Include photos in backup" on={photos} onChange={setPhotos} />
      <div className="mt-2 grid gap-2">
        <Btn disabled={busy || PREVIEW} onClick={async () => { setBusy(true); try { if (await backupNow(photos)) toast("Backup made"); } catch { setError("The backup could not be made. Try again without photos."); } setBusy(false); }}>{PREVIEW ? "Backup works in the real app" : busy ? "Packing..." : "Save a backup file"}</Btn>
        <Btn look="soft" onClick={() => file.current?.click()}>Restore from a backup</Btn>
        <Btn look="danger" onClick={() => setErase(true)}>Erase everything</Btn>
      </div>
      <input ref={file} type="file" accept=".json,application/json" hidden aria-label="Backup file" onChange={(e) => { const f = e.target.files?.[0]; if (f) void read(f); e.target.value = ""; }} />
      {error && <p role="alert" className="mt-2 text-sm text-peach">{error}</p>}
      <Sheet open={!!found} onClose={() => setFound(null)} title="Restore backup">
        {found && <>
          <p className="text-dim">Made {niceDay(toDay(new Date(found.exportedAt)))}. It holds:</p>
          <List>{found.counts.filter((c) => c.good || c.bad).map((c) => <Row key={c.name} className="min-h-10 py-1" title={FRIENDLY[c.name]} right={<span className="text-dim">{c.good}{c.bad ? ` (${c.bad} unreadable)` : ""}</span>} />)}</List>
          {found.bad > 0 && <Note tone="warn">{plural(found.bad, "record")} could not be read and will be skipped.</Note>}
          <Btn className="w-full" onClick={() => void restore("merge")}>Add to what is here</Btn>
          <Btn look="danger" className="w-full" onClick={() => void restore("replace")}>Replace everything here</Btn>
        </>}
      </Sheet>
      <Confirm open={erase} danger title="Erase everything?" text="This deletes every workout, food entry, photo and setting on this device. It cannot be undone. Save a backup first if you might want it later." yes="Erase it all" onClose={() => setErase(false)} onYes={() => void eraseEverything().then(() => { localStorage.removeItem("level-up-rest"); toast("Everything was erased"); })} />
    </Card>
  );
}
const A = ({ href, children }: { href: string; children: ReactNode }) => <a className="text-main underline" href={href} target="_blank" rel="noreferrer">{children}</a>;
function About() {
  return (
    <Card>
      <CardHead icon="book" title="About" />
      <div className="space-y-2 text-sm text-dim">
        <p>Level Up is a personal tracker. It does not give medical advice.</p>
        <p>Food nutrition data from <A href="https://tempolife.app">TempoLife</A> (tempolife.app), <A href="https://creativecommons.org/licenses/by/4.0/">CC-BY-4.0</A>, based on <A href="https://fdc.nal.usda.gov">USDA FoodData Central</A>.</p>
        <p>Packaged food data from <A href="https://world.openfoodfacts.org">Open Food Facts</A>, under the <A href="https://opendatacommons.org/licenses/odbl/1-0/">Open Database License</A>. People add it by hand, so check it against the label.</p>
        <p>Pixel art and exercise animations were drawn for this app. Fonts: Pixelify Sans, Jersey 10 and Nunito (SIL Open Font License).</p>
      </div>
    </Card>
  );
}
