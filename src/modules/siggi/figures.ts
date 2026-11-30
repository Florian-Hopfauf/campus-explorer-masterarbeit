import type { CollectFiguresChallenge } from '@/data/challenges';
import { siggiFigures, type SiggiFigure } from '@/data/siggi-figures';
import { distanceMeters } from '@/modules/challenges/proximity';
import type { LngLat } from '@/modules/map/directions';

// Shared by the map pulse and AR visibility. 30 m stays above campus GPS noise
// (~10-20 m); zoneCenters in siggi-figures.ts are placed to match.
export const SIGGI_NEARBY_RANGE_M = 30;

/** Uncollected figures within sighting range; [] without a position. */
export function nearbyFigures(
  userLocation: LngLat | null,
  collectedIds: readonly string[]
): SiggiFigure[] {
  if (!userLocation) {
    return [];
  }
  return siggiFigures.filter(
    (figure) =>
      !collectedIds.includes(figure.id) &&
      distanceMeters(userLocation, figure.coordinate) <= SIGGI_NEARBY_RANGE_M
  );
}

/** Only the challenge's own `figureIds` count, if set (so the seed can't complete it). */
export function collectedForChallenge(
  challenge: CollectFiguresChallenge,
  collectedIds: readonly string[]
): number {
  return challenge.figureIds
    ? challenge.figureIds.filter((id) => collectedIds.includes(id)).length
    : collectedIds.length;
}

export function collectTargetFigure(
  challenge: CollectFiguresChallenge,
  collectedIds: readonly string[]
): SiggiFigure | undefined {
  return siggiFigures.find(
    (f) =>
      !collectedIds.includes(f.id) && (!challenge.figureIds || challenge.figureIds.includes(f.id))
  );
}

export function collectChallengeProgress(
  collectedCount: number,
  challenge: CollectFiguresChallenge
): { done: number; total: number; isComplete: boolean } {
  const done = Math.min(collectedCount, challenge.targetCount);
  return { done, total: challenge.targetCount, isComplete: done >= challenge.targetCount };
}

/**
 * Only `primary` pays pointsPerFigure; every candidate whose target is now met
 * completes with its bonus, so a rallye catch can also finish the free challenge.
 */
export function figureCatchAward(
  primary: CollectFiguresChallenge,
  candidates: CollectFiguresChallenge[],
  collectedAfter: readonly string[],
  isCompleted: (challengeId: string) => boolean
): { points: number; completes: CollectFiguresChallenge[] } {
  const completes = [primary, ...candidates.filter((c) => c.id !== primary.id)].filter(
    (c) =>
      !isCompleted(c.id) && collectedForChallenge(c, collectedAfter) >= c.targetCount
  );
  return {
    points: primary.pointsPerFigure + completes.reduce((sum, c) => sum + c.points, 0),
    completes,
  };
}
