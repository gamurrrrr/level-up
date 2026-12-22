/** The coach's dialogue box. It only shows things; the thinking happens in rules.ts. */
import { useState, type ReactNode } from "react";
import { Link } from "react-router-dom";
import { useLiveQuery } from "dexie-react-hooks";
import { X } from "lucide-react";
import { db } from "@/database/db";
import type { Insight } from "@/types/schema";
import { CoachSprite, isMood } from "@/pixel/Px";
import type { Mood } from "@/pixel/sprites";
import { Btn, IconBtn } from "@/components/ui";
import { cx } from "@/utils/misc";
import { toast } from "@/store/ui";
import { answerInsight } from "./store";
import { useSettings } from "@/hooks/data";

export function CoachBox({ mood = "happy", tag, title, message, details, actions, onDismiss, size = 68 }: { mood?: Mood; tag?: string; title?: string; message: ReactNode; details?: ReactNode; actions?: ReactNode; onDismiss?: () => void; size?: number }) {
  return (
    <div className="flex items-end gap-1">
      <CoachSprite mood={mood} size={size} />
      <div className="pixel-box min-w-0 flex-1 bg-main p-[4px]">
        <div className="pixel-box bg-raised px-4 py-3">
          {(tag || onDismiss) && <div className="-mt-1 -mr-2 flex min-h-8 items-center justify-between">{tag ? <span className={cx("text-xs font-extrabold", tag === "Idea" ? "text-peach" : "text-mint")}>{tag}</span> : <span />}{onDismiss && <IconBtn label="Dismiss" className="-my-2" onClick={onDismiss}><X size={18} /></IconBtn>}</div>}
          {title && <h3 className="text-lg">{title}</h3>}
          <div className="mt-0.5 text-[15px]">{message}</div>
          {details}
          {actions && <div className="mt-3 flex flex-wrap gap-2">{actions}</div>}
        </div>
      </div>
    </div>
  );
}
export function InsightCard({ insight: i, showLink = true }: { insight: Insight; showLink?: boolean }) {
  const [open, setOpen] = useState(false);
  const idea = i.kind === "recommendation";
  const fresh = i.status === "new";
  return (
    <CoachBox mood={isMood(i.mood) ? i.mood : "happy"} tag={idea ? "Idea" : "Noticed"} title={i.title} message={i.message}
      {...(fresh ? { onDismiss: () => void answerInsight(i.id, "dismissed") } : {})}
      details={<>
        <button type="button" aria-expanded={open} className="mt-1 min-h-10 text-sm font-bold text-main underline underline-offset-4" onClick={() => setOpen(!open)}>{open ? "Hide the reason" : "Why am I seeing this?"}</button>
        {open && <div className="rise space-y-2 text-sm"><p className="text-dim">{i.why}</p><dl className="space-y-1.5 rounded-lg bg-card p-3">{i.evidence.map((e, n) => <div key={n}><dt className="text-xs text-dim">{e.label}</dt><dd className="font-bold break-words">{e.value}</dd></div>)}</dl><p className="text-xs text-dim">Based only on workouts you logged. Nothing in your plan changes by itself.</p></div>}
      </>}
      actions={<>
        {fresh && idea && i.acceptLabel && <Btn className="min-h-11 text-sm" onClick={() => { void answerInsight(i.id, "accepted"); toast("Noted! You can find it in Coach."); }}>{i.acceptLabel}</Btn>}
        {showLink && i.link && <Link to={i.link} className="btn btn-soft min-h-11 text-sm">{i.linkLabel}</Link>}
        {fresh && idea && <Btn look="ghost" className="text-sm" onClick={() => { void answerInsight(i.id, "later"); toast("OK, I'll bring it up again in a few days."); }}>Later</Btn>}
      </>} />
  );
}
/** Shows at most one tip, only if there is something useful. */
export function CoachSpot({ exerciseId, rules }: { exerciseId?: string; rules?: string[] }) {
  const { coach } = useSettings();
  const tip = useLiveQuery(async () => (await db.insights.where("status").equals("new").toArray()).filter((i) => (!exerciseId || i.exerciseId === exerciseId) && (!rules || rules.includes(i.rule))).sort((a, b) => b.priority - a.priority)[0] ?? null, [exerciseId, rules?.join()]);
  return tip && coach.enabled ? <InsightCard insight={tip} key={tip.id} showLink={!exerciseId} /> : null;
}
