import { useEffect } from "react";
/** Stops the screen from going dark during a workout, on phones that allow it. */
export function useKeepAwake(on: boolean): void {
  useEffect(() => {
    if (!on || !("wakeLock" in navigator)) return;
    let lock: WakeLockSentinel | null = null, gone = false;
    const get = async () => { if (document.visibilityState !== "visible") return; try { const l = await navigator.wakeLock.request("screen"); if (gone) void l.release(); else lock = l; } catch { /* low battery mode can refuse; nothing breaks */ } };
    void get();
    document.addEventListener("visibilitychange", get);
    return () => { gone = true; document.removeEventListener("visibilitychange", get); void lock?.release(); };
  }, [on]);
}
