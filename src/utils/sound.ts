/** Little 8-bit sounds made on the spot, so there are no audio files. iPhone only allows sound after a tap. */
let ctx: AudioContext | null = null;
/**
 * Tells the iPhone our beeps are only background sound, so they play on top of your music instead of stopping it.
 * The side effect is that the silent switch also silences them. Older iPhones and other browsers don't have this setting.
 */
function mixWithMusic(): void {
  const session = (navigator as Navigator & { audioSession?: { type: string } }).audioSession;
  try { if (session) session.type = "ambient"; } catch { /* the beeps still work without it */ }
}
/** Gets sound ready after a tap. With timer sounds off it does nothing, so the app never touches the phone's audio. */
export function unlockSound(on: boolean): void {
  if (!on) return;
  mixWithMusic();
  try { ctx ??= new AudioContext(); if (ctx.state !== "running") void ctx.resume(); } catch { ctx = null; }
}
export function playTune(kind: "rest" | "win" | "tick"): void {
  if (!ctx || ctx.state !== "running") return;
  const notes = kind === "rest" ? [660, 880, 660, 880] : kind === "win" ? [523, 659, 784, 1047] : [880];
  notes.forEach((f, i) => {
    const o = ctx!.createOscillator(), g = ctx!.createGain(), t = ctx!.currentTime + i * 0.13;
    o.type = "square"; o.frequency.value = f;
    g.gain.setValueAtTime(0.06, t); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.12);
    o.connect(g).connect(ctx!.destination); o.start(t); o.stop(t + 0.13);
  });
}
