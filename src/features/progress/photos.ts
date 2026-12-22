import { ANGLES, type Angle, type Photo } from "@/types/schema";

/** The oldest and newest photo from the same angle, so a front photo is never compared with a back one. Expects oldest first. */
export function firstAndLast(photos: Photo[]): [Photo, Photo] | null {
  for (const last of [...photos].reverse()) {
    const first = photos.find((p) => p.angle === last.angle);
    if (first && first.id !== last.id && first.date !== last.date) return [first, last];
  }
  return null;
}
/** Guesses the angle of a new photo: the first one you haven't taken today. */
export function nextAngle(photos: Photo[], today: string): Angle {
  const done = new Set(photos.filter((p) => p.date === today).map((p) => p.angle));
  return ANGLES.find((a) => !done.has(a)) ?? "front";
}
