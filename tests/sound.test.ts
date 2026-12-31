import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

/** A pretend phone: it notes how the app asked to use the sound, and when. */
const made: string[] = [];
const session = { type: "auto" };
beforeEach(() => {
  vi.resetModules(); made.length = 0; session.type = "auto";
  vi.stubGlobal("navigator", { audioSession: session });
  vi.stubGlobal("AudioContext", class { state = "running"; constructor() { made.push(session.type); } });
});
afterEach(() => vi.unstubAllGlobals());

describe("sounds and your own music", () => {
  it("asks to mix with other apps before it opens any sound", async () => {
    const { unlockSound } = await import("@/utils/sound");
    unlockSound(true); unlockSound(true);
    expect(made).toEqual(["ambient"]);
  });
  it("never touches the phone's audio when timer sounds are off", async () => {
    const { unlockSound } = await import("@/utils/sound");
    unlockSound(false);
    expect(made).toEqual([]);
    expect(session.type).toBe("auto");
  });
  it("still works where the setting does not exist", async () => {
    vi.stubGlobal("navigator", {});
    const { unlockSound } = await import("@/utils/sound");
    expect(() => unlockSound(true)).not.toThrow();
    expect(made).toHaveLength(1);
  });
});
