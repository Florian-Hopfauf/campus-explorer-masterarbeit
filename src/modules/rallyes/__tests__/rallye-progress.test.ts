import type { Challenge, CollectFiguresChallenge } from '@/data/challenges';
import type { Rallye } from '@/data/rallyes';
import { siggiFigures } from '@/data/siggi-figures';
import {
  collectStepToCatchUp,
  currentRallyeStepId,
  isLockedByRallye,
  nextStationAfter,
  rallyeProgress,
} from '@/modules/rallyes/rallye-progress';

const rallye = {
  id: 'test-tour',
  title: { de: 'Test', en: 'Test' },
  description: { de: '', en: '' },
  challengeIds: ['a', 'b', 'c', 'd'],
  bonusPoints: 50,
} as unknown as Rallye;

test('counts completed stations against the total', () => {
  const done = new Set(['a', 'c']);
  expect(rallyeProgress(rallye, (id) => done.has(id))).toEqual({ completed: 2, total: 4 });
});

test('reports zero progress when nothing is completed', () => {
  expect(rallyeProgress(rallye, () => false)).toEqual({ completed: 0, total: 4 });
});

test('reports full progress when every station is completed', () => {
  expect(rallyeProgress(rallye, () => true)).toEqual({ completed: 4, total: 4 });
});

test('handles a rallye without stations without dividing by zero downstream', () => {
  const empty = { ...rallye, challengeIds: [] } as unknown as Rallye;
  expect(rallyeProgress(empty, () => true)).toEqual({ completed: 0, total: 0 });
});

describe('currentRallyeStepId', () => {
  test('is the first step that is not completed yet', () => {
    const done = new Set(['a']);
    expect(currentRallyeStepId(rallye, (id) => done.has(id))).toBe('b');
  });

  test('skips steps completed out of order before the rallye ran', () => {
    const done = new Set(['a', 'b', 'd']);
    expect(currentRallyeStepId(rallye, (id) => done.has(id))).toBe('c');
  });

  test('is undefined once every step is completed', () => {
    expect(currentRallyeStepId(rallye, () => true)).toBeUndefined();
  });
});

describe('isLockedByRallye', () => {
  const done = new Set(['a']);
  const isCompleted = (id: string) => done.has(id);

  test('locks the active rallye\'s steps after the current one', () => {
    expect(isLockedByRallye('c', rallye, isCompleted)).toBe(true);
    expect(isLockedByRallye('d', rallye, isCompleted)).toBe(true);
  });

  test('leaves the current step playable', () => {
    expect(isLockedByRallye('b', rallye, isCompleted)).toBe(false);
  });

  test('never locks a completed step', () => {
    expect(isLockedByRallye('a', rallye, isCompleted)).toBe(false);
  });

  test('leaves challenges outside the active rallye free', () => {
    expect(isLockedByRallye('free-quiz', rallye, isCompleted)).toBe(false);
  });

  test('locks nothing without an active rallye', () => {
    expect(isLockedByRallye('c', null, isCompleted)).toBe(false);
    expect(isLockedByRallye('c', undefined, isCompleted)).toBe(false);
  });
});

// Figures are always collectible, so collect steps are never locked and a
// target met early completes the step once the rallye reaches it.
describe('collect-figures steps', () => {
  const text = { de: 'x', en: 'x' };
  const collect: CollectFiguresChallenge = {
    id: 'c',
    type: 'collect-figures',
    title: text,
    description: text,
    points: 20,
    targetCount: 3,
    pointsPerFigure: 5,
  };
  const source: Challenge[] = [collect];

  test('are exempt from the rallye lock', () => {
    expect(isLockedByRallye('c', rallye, () => false, source)).toBe(false);
  });

  test('a met target completes the step once it is current', () => {
    const done = new Set(['a', 'b']);
    expect(collectStepToCatchUp(rallye, (id) => done.has(id), ['x', 'y', 'z'], source)).toBe(collect);
  });

  test('nothing to catch up below the target', () => {
    const done = new Set(['a', 'b']);
    expect(collectStepToCatchUp(rallye, (id) => done.has(id), ['x', 'y'], source)).toBeUndefined();
  });

  test('nothing to catch up while an earlier step is still open', () => {
    const done = new Set(['a']);
    expect(collectStepToCatchUp(rallye, (id) => done.has(id), ['x', 'y', 'z'], source)).toBeUndefined();
  });

  test('nothing to catch up without an active rallye', () => {
    expect(collectStepToCatchUp(null, () => false, ['x', 'y', 'z'], source)).toBeUndefined();
  });

  test('with figureIds only the listed figures count, not the seed', () => {
    const own: CollectFiguresChallenge = { ...collect, targetCount: 1, figureIds: ['mine'] };
    const done = new Set(['a', 'b']);
    const args = [rallye, (id: string) => done.has(id)] as const;
    expect(collectStepToCatchUp(...args, ['seed1', 'seed2'], [own])).toBeUndefined();
    expect(collectStepToCatchUp(...args, ['seed1', 'mine'], [own])).toBe(own);
  });
});

describe('nextStationAfter', () => {
  const text = { de: 'x', en: 'x' };
  const base = { title: text, description: text, points: 10 };
  const figureA = siggiFigures[0].id;
  const figureB = siggiFigures[1].id;
  const source = [
    { ...base, id: 'a', type: 'find-place', poiId: 'p1' },
    { ...base, id: 'b', type: 'knowledge', poiId: 'p1', question: text, answers: [], correctIndex: 0 },
    { ...base, id: 'c', type: 'find-place', poiId: 'p2' },
    { ...base, id: 'd', type: 'knowledge', question: text, answers: [], correctIndex: 0 },
  ] as unknown as Challenge[];
  const done = (...ids: string[]) => (id: string) => ids.includes(id);

  test('is the current step when it waits at another place', () => {
    expect(nextStationAfter(rallye, 'p1', done('a', 'b'), source)?.id).toBe('c');
  });

  test('is undefined while the current step is at this same place', () => {
    expect(nextStationAfter(rallye, 'p1', done('a'), source)).toBeUndefined();
  });

  test('is undefined when this place hosts no completed step', () => {
    expect(nextStationAfter(rallye, 'p2', done('a', 'b'), source)).toBeUndefined();
    expect(nextStationAfter(rallye, 'elsewhere', done('a', 'b'), source)).toBeUndefined();
  });

  test('returns a placeless current step too', () => {
    expect(nextStationAfter(rallye, 'p2', done('a', 'b', 'c'), source)?.id).toBe('d');
  });

  test('is undefined once the rallye is finished or without a rallye', () => {
    expect(nextStationAfter(rallye, 'p2', () => true, source)).toBeUndefined();
    expect(nextStationAfter(null, 'p1', done('a', 'b'), source)).toBeUndefined();
    expect(nextStationAfter(undefined, 'p1', done('a', 'b'), source)).toBeUndefined();
  });

  test('a figure zone hosts a completed collect step (any figure without figureIds)', () => {
    const collect = [
      { ...base, id: 'a', type: 'collect-figures', targetCount: 1, pointsPerFigure: 5 },
      ...source.slice(1),
    ] as unknown as Challenge[];
    expect(nextStationAfter(rallye, figureA, done('a'), collect)?.id).toBe('b');
  });

  test('with figureIds only the listed figures host the collect step', () => {
    const collect = [
      { ...base, id: 'a', type: 'collect-figures', targetCount: 1, pointsPerFigure: 5, figureIds: [figureA] },
      ...source.slice(1),
    ] as unknown as Challenge[];
    expect(nextStationAfter(rallye, figureA, done('a'), collect)?.id).toBe('b');
    expect(nextStationAfter(rallye, figureB, done('a'), collect)).toBeUndefined();
  });
});
