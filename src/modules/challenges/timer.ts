import type { FindPlaceChallenge } from '@/data/challenges';

// `now` is always injected (never Date.now()) to keep this testable.

export function remainingSeconds(startedAt: number, timerSeconds: number, now: number): number {
  const elapsedSeconds = Math.floor((now - startedAt) / 1000);
  return Math.max(0, timerSeconds - elapsedSeconds);
}

export function isWithinTimeLimit(startedAt: number, timerSeconds: number, now: number): boolean {
  return now - startedAt <= timerSeconds * 1000;
}

// Bonus only if accepted timed and checked in within the limit; expiry never
// costs the base points.
export function pointsWithTimerBonus(
  challenge: FindPlaceChallenge,
  startedAt: number | undefined,
  now: number
): number {
  if (
    challenge.timerSeconds === undefined ||
    challenge.timerBonusPoints === undefined ||
    startedAt === undefined
  ) {
    return challenge.points;
  }
  return isWithinTimeLimit(startedAt, challenge.timerSeconds, now)
    ? challenge.points + challenge.timerBonusPoints
    : challenge.points;
}
