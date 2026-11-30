import {
  collectChallengeProgress,
  collectedForChallenge,
  collectTargetFigure,
  figureCatchAward,
  nearbyFigures,
  SIGGI_NEARBY_RANGE_M,
} from '@/modules/siggi/figures';
import { siggiFigures } from '@/data/siggi-figures';
import type { CollectFiguresChallenge } from '@/data/challenges';

const collectChallenge: CollectFiguresChallenge = {
  id: 'collect-test',
  type: 'collect-figures',
  title: { de: 'x', en: 'x' },
  description: { de: 'x', en: 'x' },
  points: 25,
  targetCount: 5,
  pointsPerFigure: 5,
};

describe('nearbyFigures', () => {
  // siggi-schlosshof sits at [8.021496, 50.873679].
  const atSchlosshof: [number, number] = [8.021496, 50.873679];

  it('returns figures within range', () => {
    const result = nearbyFigures(atSchlosshof, []);
    expect(result.map((f) => f.id)).toContain('siggi-schlosshof');
  });

  it('excludes collected figures', () => {
    const result = nearbyFigures(atSchlosshof, ['siggi-schlosshof']);
    expect(result.map((f) => f.id)).not.toContain('siggi-schlosshof');
  });

  it('excludes figures beyond the range', () => {
    // siggi-altstadt is ~220 m east of the Schlosshof spot.
    const result = nearbyFigures(atSchlosshof, []);
    expect(result.map((f) => f.id)).not.toContain('siggi-altstadt');
  });

  it('returns [] without a location', () => {
    expect(nearbyFigures(null, [])).toEqual([]);
  });
});

describe('collectChallengeProgress', () => {
  it('reports progress below the target', () => {
    expect(collectChallengeProgress(2, collectChallenge)).toEqual({
      done: 2,
      total: 5,
      isComplete: false,
    });
  });

  it('completes at the target and clamps beyond it', () => {
    expect(collectChallengeProgress(5, collectChallenge).isComplete).toBe(true);
    expect(collectChallengeProgress(7, collectChallenge).done).toBe(5);
  });
});

describe('figureIds targeting', () => {
  const own: CollectFiguresChallenge = { ...collectChallenge, targetCount: 1, figureIds: ['siggi-us-d'] };

  it('counts only the listed figures, not the demo seed', () => {
    expect(collectedForChallenge(own, ['siggi-altstadt', 'siggi-schlosspark'])).toBe(0);
    expect(collectedForChallenge(own, ['siggi-altstadt', 'siggi-us-d'])).toBe(1);
  });

  it('counts every collected figure without figureIds', () => {
    expect(collectedForChallenge(collectChallenge, ['a', 'b', 'c'])).toBe(3);
  });

  it('targets the listed figure, not the first uncollected one', () => {
    expect(collectTargetFigure(collectChallenge, [])?.id).toBe(siggiFigures[0].id);
    expect(collectTargetFigure(own, [])?.id).toBe('siggi-us-d');
    expect(collectTargetFigure(own, ['siggi-us-d'])).toBeUndefined();
  });
});

describe('figureCatchAward', () => {
  const free: CollectFiguresChallenge = { ...collectChallenge, id: 'free', targetCount: 6 };
  const own: CollectFiguresChallenge = {
    ...collectChallenge,
    id: 'own',
    points: 20,
    targetCount: 1,
    pointsPerFigure: 10,
    figureIds: ['siggi-us-d'],
  };
  const six = ['a', 'b', 'c', 'd', 'e', 'siggi-us-d'];

  it('also completes the free collection when the rallye step consumes the last catch', () => {
    const r = figureCatchAward(own, [free], six, () => false);
    expect(r.completes.map((c) => c.id)).toEqual(['own', 'free']);
    // pointsPerFigure paid once (10) + both bonuses (20 + 25)
    expect(r.points).toBe(55);
  });

  it('does not complete the free collection below its target', () => {
    const r = figureCatchAward(own, [free], ['a', 'b', 'siggi-us-d'], () => false);
    expect(r.completes.map((c) => c.id)).toEqual(['own']);
    expect(r.points).toBe(30);
  });

  it('skips already completed challenges', () => {
    const r = figureCatchAward(own, [free], six, (id) => id === 'free');
    expect(r.points).toBe(30);
  });
});
