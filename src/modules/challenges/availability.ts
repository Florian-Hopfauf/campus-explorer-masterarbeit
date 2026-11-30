import type { Challenge } from '@/data/challenges';
import { rallyes as allRallyes, type Rallye } from '@/data/rallyes';
import type { ChallengeStatus } from './challenge-store';
import { distanceMeters } from './proximity';

// `isLocked` is the rallye store's isChallengeLocked: a later step of the
// running rallye counts as neither open nor pending.
export type ChallengeGate = {
  statusFor: (challengeId: string) => ChallengeStatus;
  isLocked: (challengeId: string) => boolean;
};

const isPlaceChallenge = (c: Challenge) =>
  c.type === 'find-place' || c.type === 'knowledge' || c.type === 'photo';

// Only free challenges count: rallye steps never highlight, otherwise every
// station of a rallye area would light up at once.
export function poiHasOpenChallenge(
  poiId: string,
  source: Challenge[],
  gate: ChallengeGate,
  rallyeSource: Rallye[] = allRallyes
): boolean {
  return source.some((c) => {
    if (!isPlaceChallenge(c) || c.poiId !== poiId || gate.isLocked(c.id)) return false;
    if (rallyeSource.some((r) => r.challengeIds.includes(c.id))) return false;
    const status = gate.statusFor(c.id);
    return status === 'active' || status === 'available';
  });
}

// Places where an active, unlocked check-in or photo proof needs the position.
export function pendingPlaceProofPoiIds(source: Challenge[], gate: ChallengeGate): string[] {
  return source
    .filter(
      (c) =>
        (c.type === 'find-place' || c.type === 'photo') &&
        gate.statusFor(c.id) === 'active' &&
        !gate.isLocked(c.id)
    )
    .map((c) => c.poiId as string);
}

// The 25 m check-in radius needs a precise fix (balanced can be ~100 m off).
// The on/off gap keeps jitter from flapping the watch (each switch re-subscribes).
export const PRECISE_ON_METERS = 300;
export const PRECISE_OFF_METERS = 400;

export function shouldUsePreciseLocation(
  user: [number, number] | null,
  targets: [number, number][],
  wasPrecise: boolean
): boolean {
  if (!user || targets.length === 0) return false;
  const nearest = Math.min(...targets.map((t) => distanceMeters(user, t)));
  return nearest <= (wasPrecise ? PRECISE_OFF_METERS : PRECISE_ON_METERS);
}
