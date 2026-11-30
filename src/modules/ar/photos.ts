import { campusPois, poiEntrance, type Poi } from '@/data/campus-pois';
import { distanceMeters } from '@/modules/challenges/proximity';

export interface CampusPhoto {
  /** String(takenAt). */
  id: string;
  fileName: string;
  /** Epoch ms. */
  takenAt: number;
  /** Resolved at render so the caption follows the language. */
  placePoiId?: string;
}

export const NEAREST_POI_MAX_M = 150;

export function photoFileName(takenAt: number): string {
  return `campus-${takenAt}.jpg`;
}

export function buildPhoto(input: { takenAt: number; placePoiId?: string }): CampusPhoto {
  return {
    id: String(input.takenAt),
    fileName: photoFileName(input.takenAt),
    takenAt: input.takenAt,
    ...(input.placePoiId ? { placePoiId: input.placePoiId } : {}),
  };
}

export function sortPhotos(photos: CampusPhoto[]): CampusPhoto[] {
  return [...photos].sort((a, b) => b.takenAt - a.takenAt);
}

const PHOTO_FILE_PATTERN = /^campus-(\d+)\.jpg$/;

/** Drops entries whose file is gone and rebuilds entries (without caption) for unindexed files. */
export function reconcile(index: CampusPhoto[], existingFileNames: string[]): CampusPhoto[] {
  const present = new Set(existingFileNames);
  const kept = index.filter((photo) => present.has(photo.fileName));
  const indexed = new Set(kept.map((photo) => photo.fileName));
  const rebuilt: CampusPhoto[] = [];
  for (const name of existingFileNames) {
    if (indexed.has(name)) continue;
    const match = PHOTO_FILE_PATTERN.exec(name);
    if (match) rebuilt.push(buildPhoto({ takenAt: Number(match[1]) }));
  }
  return [...kept, ...rebuilt];
}

/** Non-photo files in the photo directory, safe to delete. */
export function unrecognizedFiles(existingFileNames: string[]): string[] {
  return existingFileNames.filter((name) => !PHOTO_FILE_PATTERN.test(name));
}

/** Union by id, newest first; `primary` wins on a clash. */
export function mergePhotos(primary: CampusPhoto[], secondary: CampusPhoto[]): CampusPhoto[] {
  const seen = new Set(primary.map((photo) => photo.id));
  return sortPhotos([...primary, ...secondary.filter((photo) => !seen.has(photo.id))]);
}

export function nearestPoiId(
  userLocation: [number, number] | null,
  pois: Poi[] = campusPois
): string | undefined {
  if (userLocation === null) return undefined;
  let best: { id: string; distanceM: number } | null = null;
  for (const poi of pois) {
    const distanceM = distanceMeters(userLocation, poiEntrance(poi));
    if (best === null || distanceM < best.distanceM) {
      best = { id: poi.id, distanceM };
    }
  }
  return best !== null && best.distanceM <= NEAREST_POI_MAX_M ? best.id : undefined;
}
