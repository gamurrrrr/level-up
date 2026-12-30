/** Small bits of screen state. Your real records live in the database, not here. */
import { create } from "zustand";
import { persist } from "zustand/middleware";
import { uid } from "@/utils/misc";
import type { IconName, Mood } from "@/pixel/sprites";

export interface Rest { endsAt: number; total: number; label: string; /** milliseconds left, while the workout is paused */ held?: number }
export interface Party { id: string; title: string; text: string; icon?: IconName; mood?: Mood }
interface UiState {
  toasts: { id: string; text: string; undo?: () => void }[];
  toast: (text: string, undo?: () => void) => void;
  dropToast: (id: string) => void;
  party: Party[];
  celebrate: (p: Omit<Party, "id">) => void;
  nextParty: () => void;
}
export const useUi = create<UiState>((set) => ({
  toasts: [],
  toast: (text, undo) => {
    const id = uid();
    set(() => ({ toasts: [{ id, text, ...(undo ? { undo } : {}) }] }));
    setTimeout(() => set((s) => ({ toasts: s.toasts.filter((t) => t.id !== id) })), undo ? 6000 : 3200);
  },
  dropToast: (id) => set((s) => ({ toasts: s.toasts.filter((t) => t.id !== id) })),
  party: [],
  celebrate: (p) => set((s) => ({ party: [...s.party, { ...p, id: uid() }] })),
  nextParty: () => set((s) => ({ party: s.party.slice(1) })),
}));
export const toast = (text: string, undo?: () => void) => useUi.getState().toast(text, undo);

interface RestState { rest: Rest | null; start: (seconds: number, label: string) => void; add: (seconds: number) => void; stop: () => void; hold: () => void; release: () => void }
/** Stores when the rest ENDS, not a countdown, so it stays right if the phone sleeps or the app closes. */
export const useRest = create<RestState>()(persist((set) => ({
  rest: null,
  start: (seconds, label) => set({ rest: seconds > 0 ? { endsAt: Date.now() + seconds * 1000, total: seconds, label } : null }),
  add: (seconds) => set((s) => (s.rest ? { rest: { ...s.rest, endsAt: Math.max(Date.now(), s.rest.endsAt + seconds * 1000), total: Math.max(1, s.rest.total + seconds) } } : s)),
  stop: () => set({ rest: null }),
  hold: () => set((s) => { const left = s.rest ? s.rest.held ?? s.rest.endsAt - Date.now() : 0; return { rest: s.rest && left > 0 ? { ...s.rest, held: left } : null }; }),
  release: () => set((s) => { if (!s.rest?.held) return s; const { held, ...r } = s.rest; return { rest: { ...r, endsAt: Date.now() + held } }; }),
}), { name: "level-up-rest" }));
