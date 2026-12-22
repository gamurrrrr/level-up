import { useEffect, useRef, useState } from "react";
import { registerSW } from "virtual:pwa-register";
import { Btn } from "@/components/ui";

/** Tells you a new version is ready. It never reloads by itself, so a workout is never interrupted. */
export function UpdateBanner() {
  const [ready, setReady] = useState(false);
  const update = useRef<(reload?: boolean) => Promise<void>>(undefined);
  useEffect(() => {
    let reg: ServiceWorkerRegistration | undefined;
    if ("serviceWorker" in navigator) update.current = registerSW({ onNeedRefresh: () => setReady(true), onRegisteredSW: (_url, r) => { reg = r; } });
    const check = () => { if (!document.hidden) void reg?.update().catch(() => undefined); };
    document.addEventListener("visibilitychange", check);
    return () => document.removeEventListener("visibilitychange", check);
  }, []);
  if (!ready) return null;
  return <div role="status" className="mx-3 mb-2 flex items-center gap-2 rounded-xl border-2 border-mint bg-raised py-1 pr-1 pl-3"><span className="flex-1 text-sm font-bold">A new version is ready</span><Btn look="ghost" className="text-sm" onClick={() => setReady(false)}>Later</Btn><Btn className="min-h-11 text-sm" onClick={() => void update.current?.(true)}>Update</Btn></div>;
}
