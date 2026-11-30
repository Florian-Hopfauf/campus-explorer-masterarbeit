import { poiEntrance, type Poi } from '@/data/campus-pois';
import type { Challenge, PhotoChallenge } from '@/data/challenges';
import type { LngLat } from '@/modules/map/directions';
import { isWithinCheckInRange } from './proximity';

// Proved when a photo is saved within check-in range of the POI (no image analysis).
export function photoChallengesProvedAt(
  location: LngLat | null,
  challenges: Challenge[],
  pois: Poi[],
  isActive: (id: string) => boolean
): PhotoChallenge[] {
  if (!location) return [];
  return challenges.filter((c): c is PhotoChallenge => {
    if (c.type !== 'photo' || !isActive(c.id)) return false;
    const poi = pois.find((p) => p.id === c.poiId);
    return poi !== undefined && isWithinCheckInRange(location, poiEntrance(poi));
  });
}

// Camera the AR view opens with for a photo challenge: selfie unless the
// challenge asks for the back camera.
export function photoCamera(c: Challenge): 'front' | 'back' {
  return c.type === 'photo' && c.camera === 'back' ? 'back' : 'front';
}
