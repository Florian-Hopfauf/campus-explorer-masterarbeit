import type { Challenge } from '@/data/challenges';
import type { Rallye } from '@/data/rallyes';
import type { ChallengeStatus } from '@/modules/challenges/challenge-store';
import {
  pendingPlaceProofPoiIds,
  poiHasOpenChallenge,
  shouldUsePreciseLocation,
} from '@/modules/challenges/availability';

const text = { de: 'x', en: 'x' };

const source: Challenge[] = [
  { id: 'find-1', type: 'find-place', poiId: 'poi-1', title: text, description: text, points: 10 },
  {
    id: 'quiz-1',
    type: 'knowledge',
    poiId: 'poi-1',
    title: text,
    description: text,
    points: 15,
    question: text,
    options: [text, text],
    correctOptionIndex: 0,
  },
  { id: 'find-3', type: 'find-place', poiId: 'poi-3', title: text, description: text, points: 10 },
  { id: 'photo-3', type: 'photo', poiId: 'poi-3', title: text, description: text, points: 15 },
];

function gate(statuses: Record<string, ChallengeStatus>, locked: string[] = []) {
  return {
    statusFor: (id: string) => statuses[id] ?? 'available',
    isLocked: (id: string) => locked.includes(id),
  };
}

// Which POI markers get the open-challenge ring.
describe('poiHasOpenChallenge', () => {
  test('highlights a place with an active or available challenge', () => {
    expect(poiHasOpenChallenge('poi-1', source, gate({ 'find-1': 'active' }))).toBe(true);
    expect(poiHasOpenChallenge('poi-3', source, gate({}))).toBe(true);
  });

  test('drops the highlight once every challenge at the place is completed', () => {
    const done = gate({ 'find-1': 'completed', 'quiz-1': 'completed' });
    expect(poiHasOpenChallenge('poi-1', source, done)).toBe(false);
  });

  test('keeps it while the place still has an open step', () => {
    expect(poiHasOpenChallenge('poi-1', source, gate({ 'find-1': 'completed' }))).toBe(true);
  });

  test('does not highlight a later rallye station that is still locked', () => {
    const lockedStation = gate({}, ['find-3', 'photo-3']);
    expect(poiHasOpenChallenge('poi-3', source, lockedStation)).toBe(false);
  });

  test('ignores declined challenges and places without challenges', () => {
    const declined = gate({ 'find-3': 'declined', 'photo-3': 'declined' });
    expect(poiHasOpenChallenge('poi-3', source, declined)).toBe(false);
    expect(poiHasOpenChallenge('poi-none', source, gate({}))).toBe(false);
  });

  test('never highlights a rallye step, only free challenges', () => {
    const rallye = { challengeIds: ['find-3', 'photo-3'] } as Rallye;
    expect(poiHasOpenChallenge('poi-3', source, gate({}), [rallye])).toBe(false);
    expect(poiHasOpenChallenge('poi-1', source, gate({}), [rallye])).toBe(true);
  });
});

// Where a check-in or photo proof is waiting on the position.
describe('pendingPlaceProofPoiIds', () => {
  test('lists the places of active, unlocked check-in or photo steps', () => {
    expect(pendingPlaceProofPoiIds(source, gate({ 'find-1': 'active' }))).toEqual(['poi-1']);
    expect(pendingPlaceProofPoiIds(source, gate({ 'photo-3': 'active' }))).toEqual(['poi-3']);
  });

  test('is empty when nothing is active', () => {
    expect(pendingPlaceProofPoiIds(source, gate({}))).toEqual([]);
  });

  test('ignores an active quiz, which needs no position', () => {
    expect(pendingPlaceProofPoiIds(source, gate({ 'quiz-1': 'active' }))).toEqual([]);
  });

  test('ignores an active step the rallye still holds back', () => {
    expect(pendingPlaceProofPoiIds(source, gate({ 'find-3': 'active' }, ['find-3']))).toEqual([]);
  });
});

// High accuracy only near a pending place, with hysteresis.
describe('shouldUsePreciseLocation', () => {
  const target: [number, number] = [8.0, 50.0];
  // 1° latitude is ~111.2 km, so 0.001° is ~111 m.
  const north = (meters: number): [number, number] => [8.0, 50.0 + meters / 111_195];

  test('switches on within 300 m, not beyond', () => {
    expect(shouldUsePreciseLocation(north(250), [target], false)).toBe(true);
    expect(shouldUsePreciseLocation(north(350), [target], false)).toBe(false);
  });

  test('stays on until beyond 400 m (no flapping around one threshold)', () => {
    expect(shouldUsePreciseLocation(north(350), [target], true)).toBe(true);
    expect(shouldUsePreciseLocation(north(450), [target], true)).toBe(false);
  });

  test('uses the nearest pending place', () => {
    expect(shouldUsePreciseLocation(north(250), [north(5000), target], false)).toBe(true);
  });

  test('is off without a position or without a pending place', () => {
    expect(shouldUsePreciseLocation(null, [target], true)).toBe(false);
    expect(shouldUsePreciseLocation(north(10), [], true)).toBe(false);
  });
});
