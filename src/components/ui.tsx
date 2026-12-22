/** The shared building blocks: buttons, cards, pop-up sheets, number boxes and progress bars. */
import { useEffect, useId, useRef, useState, type ButtonHTMLAttributes, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { Link, useNavigate } from "react-router-dom";
import { ChevronLeft, ChevronRight, Minus, Plus, X } from "lucide-react";
import { Icon } from "@/pixel/Px";
import type { IconName } from "@/pixel/sprites";
import { cx, parseNum } from "@/utils/misc";

type BtnProps = ButtonHTMLAttributes<HTMLButtonElement> & { look?: "main" | "soft" | "ghost" | "danger" };
export const Btn = ({ look = "main", className, ...p }: BtnProps) => <button type="button" className={cx("btn", `btn-${look}`, className)} {...p} />;
export const LinkBtn = ({ to, look = "main", className, children }: { to: string; look?: BtnProps["look"]; className?: string; children: ReactNode }) => <Link to={to} className={cx("btn", `btn-${look}`, className)}>{children}</Link>;
/** Always 44px or bigger, so it is easy to hit with a thumb. The label is read by VoiceOver. */
export const IconBtn = ({ label, className, ...p }: ButtonHTMLAttributes<HTMLButtonElement> & { label: string }) => <button type="button" aria-label={label} className={cx("inline-flex size-11 flex-none items-center justify-center rounded-xl text-dim active:bg-raised disabled:opacity-30", className)} {...p} />;

export const Card = ({ children, className }: { children: ReactNode; className?: string }) => <section className={cx("card p-4", className)}>{children}</section>;
export function CardHead({ icon, title, right }: { icon?: IconName; title: ReactNode; right?: ReactNode }) {
  return <div className="mb-3 flex items-center gap-2.5">{icon && <Icon name={icon} size={24} />}<h2 className="min-w-0 flex-1 text-[19px]">{title}</h2>{right}</div>;
}
export function PageHead({ title, sub, back, right }: { title: ReactNode; sub?: ReactNode; back?: string | true; right?: ReactNode }) {
  const nav = useNavigate();
  return (
    <header className="mb-4 flex min-h-12 items-center gap-1">
      {back && <IconBtn label="Back" className="-ml-2.5" onClick={() => (back === true ? nav(-1) : nav(back))}><ChevronLeft /></IconBtn>}
      <div className="min-w-0 flex-1"><h1 className="text-[28px] break-words">{title}</h1>{sub && <p className="text-sm text-dim">{sub}</p>}</div>
      {right}
    </header>
  );
}
export const Empty = ({ icon, title, children, action }: { icon: IconName; title: string; children?: ReactNode; action?: ReactNode }) => (
  <div className="flex flex-col items-center gap-2 px-4 py-6 text-center"><Icon name={icon} size={48} className="opacity-80" /><p className="font-pixel text-lg">{title}</p>{children && <p className="max-w-72 text-sm text-dim">{children}</p>}{action && <div className="mt-2">{action}</div>}</div>
);
export const Note = ({ children, tone = "info" }: { children: ReactNode; tone?: "info" | "warn" }) => <p className={cx("rounded-xl border-2 px-3 py-2 text-sm", tone === "warn" ? "border-[#7a5a35] bg-[#33261a] text-peach" : "border-line bg-raised text-dim")}>{children}</p>;

/** Row that opens another screen or does something. */
export function Row({ title, sub, left, right, to, onClick, className }: { title: ReactNode; sub?: ReactNode; left?: ReactNode; right?: ReactNode; to?: string; onClick?: () => void; className?: string }) {
  const inside = <>{left}<span className="min-w-0 flex-1"><span className="block font-bold break-words">{title}</span>{sub && <span className="block text-sm text-dim">{sub}</span>}</span>{right ?? ((to || onClick) && <ChevronRight size={20} className="flex-none text-dim" />)}</>;
  const c = cx("flex min-h-14 w-full items-center gap-3 py-2 text-left", className);
  return to ? <Link to={to} className={c}>{inside}</Link> : onClick ? <button type="button" className={c} onClick={onClick}>{inside}</button> : <div className={c}>{inside}</div>;
}
export const List = ({ children }: { children: ReactNode }) => <div className="divide-y-2 divide-line/60">{children}</div>;

/** Retro progress bar made of little blocks. */
export function Bar({ value, max, color = "var(--main)", blocks = 14, label }: { value: number; max: number; color?: string; blocks?: number; label: string }) {
  const ratio = max > 0 ? Math.min(1, value / max) : 0;
  const lit = value > 0 && ratio > 0 ? Math.max(1, Math.floor(ratio * blocks + 0.001)) : 0;
  return <div role="progressbar" aria-label={label} aria-valuenow={Math.round(ratio * 100)} aria-valuemin={0} aria-valuemax={100} className="flex h-3.5 gap-[3px] rounded-md border-2 border-line bg-[#171120] p-[2px]">{Array.from({ length: blocks }, (_, i) => <span key={i} className="flex-1 rounded-[1px] transition-colors duration-300" style={{ background: i < lit ? color : "transparent" }} />)}</div>;
}
export function Segments<T extends string>({ options, value, onChange, label }: { options: { id: T; name: string }[]; value: T; onChange: (v: T) => void; label: string }) {
  return <div role="group" aria-label={label} className="scroll-x flex gap-1 rounded-2xl border-2 border-line bg-card p-1">{options.map((o) => <button key={o.id} type="button" aria-pressed={o.id === value} onClick={() => onChange(o.id)} className={cx("min-h-10 flex-1 rounded-xl px-2 text-sm font-extrabold whitespace-nowrap", o.id === value ? "bg-main text-night" : "text-dim")}>{o.name}</button>)}</div>;
}
export function Field({ label, hint, children }: { label: string; hint?: ReactNode; children: ReactNode }) {
  return <label className="block"><span className="mb-1 block text-sm font-bold text-dim">{label}</span>{children}{hint && <span className="mt-1 block text-xs text-dim">{hint}</span>}</label>;
}
export function Toggle({ label, hint, on, onChange }: { label: string; hint?: ReactNode; on: boolean; onChange: (v: boolean) => void }) {
  return (
    <button type="button" role="switch" aria-checked={on} onClick={() => onChange(!on)} className="flex min-h-14 w-full items-center gap-3 py-2 text-left">
      <span className="flex-1"><span className="block font-bold">{label}</span>{hint && <span className="block text-sm text-dim">{hint}</span>}</span>
      <span className={cx("flex h-8 w-14 flex-none items-center rounded-lg border-2 p-1 transition-colors", on ? "border-main bg-main/30" : "border-line bg-[#171120]")}><span className={cx("size-5 rounded transition-transform", on ? "translate-x-[22px] bg-main" : "bg-dim")} /></span>
    </button>
  );
}
/** Number box that lets you type freely ("7." or empty) and only passes on real numbers. */
export function NumInput({ value, onChange, className, whole, ...p }: { value: number | null; onChange: (v: number | null) => void; whole?: boolean; className?: string; placeholder?: string; "aria-label"?: string; id?: string }) {
  const [text, setText] = useState<string | null>(null);
  return (
    <input {...p} className={cx("field", className)} type="text" inputMode={whole ? "numeric" : "decimal"} autoComplete="off" enterKeyHint="done"
      value={text ?? (value === null ? "" : String(value))}
      onFocus={(e) => { setText(value === null ? "" : String(value)); const t = e.target; requestAnimationFrame(() => t.select()); }}
      onChange={(e) => { const s = e.target.value.replace(whole ? /[^\d]/g : /[^\d.,]/g, ""); setText(s); const n = parseNum(s); if (n !== null || !s.trim()) onChange(n); }}
      onBlur={() => setText(null)} onKeyDown={(e) => { if (e.key === "Enter") e.currentTarget.blur(); }} />
  );
}
export function Stepper({ value, onChange, min = 0, max = 9999, step = 1, label, show }: { value: number; onChange: (v: number) => void; min?: number; max?: number; step?: number; label: string; show?: (v: number) => string }) {
  const set = (v: number) => onChange(Math.min(max, Math.max(min, Math.round(v * 100) / 100)));
  return <div role="group" aria-label={label} className="flex items-center rounded-xl border-2 border-line bg-[#171120]"><IconBtn label={`Less ${label}`} disabled={value <= min} onClick={() => set(value - step)}><Minus size={18} /></IconBtn><span className="min-w-10 flex-1 text-center font-bold tabular-nums" aria-live="polite">{show ? show(value) : value}</span><IconBtn label={`More ${label}`} disabled={value >= max} onClick={() => set(value + step)}><Plus size={18} /></IconBtn></div>;
}
export function DayPicker({ value, onChange }: { value: number[]; onChange: (v: number[]) => void }) {
  return <div className="grid grid-cols-7 gap-1" role="group" aria-label="Days">{["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].map((d, i) => { const on = value.includes(i); return <button key={d} type="button" aria-pressed={on} aria-label={d} onClick={() => onChange(on ? value.filter((x) => x !== i) : [...value, i].sort())} className={cx("min-h-11 rounded-lg border-2 text-xs font-extrabold", on ? "border-main bg-main text-night" : "border-line text-dim")}>{d.slice(0, 2)}</button>; })}</div>;
}

/** Pop-up panel that slides up from the bottom. */
export function Sheet({ open, onClose, title, children, foot }: { open: boolean; onClose: () => void; title: string; children: ReactNode; foot?: ReactNode }) {
  const id = useId();
  const box = useRef<HTMLDivElement>(null);
  const close = useRef(onClose);
  close.current = onClose;
  useEffect(() => {
    if (!open) return;
    const before = document.activeElement as HTMLElement | null;
    box.current?.focus();
    const key = (e: KeyboardEvent) => {
      if (![...document.querySelectorAll("[data-sheet]")].at(-1)?.contains(box.current)) return; // only the top one reacts
      if (e.key === "Escape") close.current();
      if (e.key === "Tab" && box.current) {
        const f = [...box.current.querySelectorAll<HTMLElement>("button:not(:disabled),a[href],input,select,textarea")];
        const first = f[0], last = f.at(-1);
        if (e.shiftKey && (document.activeElement === first || document.activeElement === box.current)) { e.preventDefault(); last?.focus(); }
        else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first?.focus(); }
      }
    };
    document.addEventListener("keydown", key);
    const old = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => { document.removeEventListener("keydown", key); document.body.style.overflow = old; before?.focus?.({ preventScroll: true }); };
  }, [open]);
  if (!open) return null;
  return createPortal(
    <div data-sheet className="fixed inset-0 z-50 flex items-end justify-center bg-black/65" onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div ref={box} role="dialog" aria-modal="true" aria-labelledby={id} tabIndex={-1} className="sheet flex max-h-[calc(100dvh-env(safe-area-inset-top)-24px)] w-full max-w-lg flex-col rounded-t-3xl border-2 border-b-0 border-line bg-card outline-none">
        <div className="flex items-center gap-2 border-b-2 border-line py-2 pr-2 pl-5"><h2 id={id} className="flex-1 text-xl">{title}</h2><IconBtn label="Close" onClick={onClose}><X /></IconBtn></div>
        <div className={cx("min-h-0 flex-1 space-y-4 overflow-y-auto overscroll-contain p-5", !foot && "pb-[calc(env(safe-area-inset-bottom)+24px)]")}>{children}</div>
        {foot && <div className="flex gap-2 border-t-2 border-line px-5 pt-3 pb-[calc(env(safe-area-inset-bottom)+16px)] [&>*]:flex-1">{foot}</div>}
      </div>
    </div>, document.body);
}
export function Confirm({ open, title, text, yes, danger, onYes, onClose }: { open: boolean; title: string; text: ReactNode; yes: string; danger?: boolean; onYes: () => void; onClose: () => void }) {
  return <Sheet open={open} title={title} onClose={onClose} foot={<><Btn look="soft" onClick={onClose}>Cancel</Btn><Btn look={danger ? "danger" : "main"} onClick={() => { onYes(); onClose(); }}>{yes}</Btn></>}><p>{text}</p></Sheet>;
}
export const Big = ({ n, unit, label }: { n: ReactNode; unit?: string; label: string }) => <div className="min-w-0"><div className="font-pixel text-2xl leading-none tabular-nums">{n}{unit && <span className="ml-1 text-sm text-dim">{unit}</span>}</div><div className="mt-1 text-xs text-dim">{label}</div></div>;
/** A photo saved on this phone. */
export function BlobImg({ blob, alt, className }: { blob: Blob; alt: string; className?: string }) {
  const [url, setUrl] = useState<string>();
  useEffect(() => { const u = URL.createObjectURL(blob); setUrl(u); return () => URL.revokeObjectURL(u); }, [blob]);
  return url ? <img src={url} alt={alt} className={className} /> : null;
}
