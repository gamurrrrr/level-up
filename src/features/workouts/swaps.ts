/** Suggests stand-ins for an exercise. Plain rules: same main muscle first, then the most similar movement. */
import type { Exercise } from "@/types/schema";

// Movements that train you in a similar way. The names are the animation names in the library.
const FAMILIES: Record<string, string> = {
  squat: "squat goblet legpress", lunge: "splitsquat lunge stepup", hinge: "hinge deadlift", thrust: "hipthrust bridge", sideHip: "kickback abduction",
  row: "row cablerow invrow", pull: "pulldown pullup bandpullup negative tophold scappull", bench: "bench incline pushup inclinepush kneepush wallpush", fly: "fly",
  overhead: "press barpress pikepush", rear: "facepull reversefly", hold: "plank sideplank hollow taps", curlUp: "crunch hangraise deadbug",
};
const familyOf = new Map(Object.entries(FAMILIES).flatMap(([f, demos]) => demos.split(" ").map((d) => [d, f] as const)));
const family = (e: Exercise) => (e.demo ? familyOf.get(e.demo) ?? e.demo : "");

export function swapIdeas(ex: Exercise, all: Exercise[], taken: Set<string>, max = 5): Exercise[] {
  const score = (o: Exercise) => (o.primary === ex.primary ? 10 : 0) + (family(o) && family(o) === family(ex) ? 6 : 0) + (o.tracking === ex.tracking ? 2 : 0) + o.secondary.filter((m) => ex.secondary.includes(m)).length;
  return all.filter((o) => o.category === ex.category && o.id !== ex.id && !taken.has(o.id) && (o.primary === ex.primary || (!!family(ex) && family(o) === family(ex))))
    .map((o) => ({ o, n: score(o) })).sort((a, b) => b.n - a.n || a.o.name.localeCompare(b.o.name)).slice(0, max).map((x) => x.o);
}
