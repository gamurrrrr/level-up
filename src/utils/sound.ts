/** Little 8-bit sounds made on the spot, so there are no audio files. iPhone only allows sound after a tap. */
let ctx: AudioContext | null = null;
export function unlockSound(): void {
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
