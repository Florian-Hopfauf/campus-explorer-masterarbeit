import {
  isWithinTimeLimit,
  pointsWithTimerBonus,
  remainingSeconds,
} from '@/modules/challenges/timer';
import type { FindPlaceChallenge } from '@/data/challenges';

describe('remainingSeconds', () => {
  it('counts down from the full duration at the start', () => {
    expect(remainingSeconds(1000, 900, 1000)).toBe(900);
  });

  it('subtracts elapsed whole seconds', () => {
    expect(remainingSeconds(0, 900, 30_000)).toBe(870);
  });

  it('clamps at zero, never goes negative', () => {
    expect(remainingSeconds(0, 900, 999_999)).toBe(0);
  });
});

describe('isWithinTimeLimit', () => {
  it('is true right at the start', () => {
    expect(isWithinTimeLimit(1000, 900, 1000)).toBe(true);
  });

  it('is true at exactly the deadline (boundary belongs to the user)', () => {
    expect(isWithinTimeLimit(0, 900, 900_000)).toBe(true);
  });

  it('is false one second past the deadline', () => {
    expect(isWithinTimeLimit(0, 900, 901_000)).toBe(false);
  });
});

describe('pointsWithTimerBonus', () => {
  const timedChallenge: FindPlaceChallenge = {
    id: 'find-test',
    type: 'find-place',
    poiId: 'us-test',
    title: { de: 'x', en: 'x' },
    description: { de: 'x', en: 'x' },
    points: 10,
    timerSeconds: 900,
    timerBonusPoints: 5,
  };

  const untimedChallenge: FindPlaceChallenge = {
    id: 'find-plain',
    type: 'find-place',
    poiId: 'us-test',
    title: { de: 'x', en: 'x' },
    description: { de: 'x', en: 'x' },
    points: 10,
  };

  it('adds the bonus when checked in within the limit', () => {
    expect(pointsWithTimerBonus(timedChallenge, 0, 800_000)).toBe(15);
  });

  it('withholds the bonus once the limit has passed', () => {
    expect(pointsWithTimerBonus(timedChallenge, 0, 901_000)).toBe(10);
  });

  it('returns base points when no timer was started (accepted normally)', () => {
    expect(pointsWithTimerBonus(timedChallenge, undefined, 800_000)).toBe(10);
  });

  it('returns base points for a challenge without a timer variant at all', () => {
    expect(pointsWithTimerBonus(untimedChallenge, 0, 800_000)).toBe(10);
  });
});
