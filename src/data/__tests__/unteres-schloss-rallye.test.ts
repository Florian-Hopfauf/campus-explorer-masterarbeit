import { campusPois, poiEntrance } from '@/data/campus-pois';
import { challenges } from '@/data/challenges';
import { rallyes } from '@/data/rallyes';
import { siggiFigures } from '@/data/siggi-figures';
import { distanceMeters } from '@/modules/challenges/proximity';
import { SIGGI_NEARBY_RANGE_M } from '@/modules/siggi/figures';
import { computeLevel } from '@/modules/profile/levels';

// Demo rallye "Campus Unteres Schloss".
const rallye = rallyes.find((r) => r.id === 'unteres-schloss-tour')!;
const steps = rallye.challengeIds.map((id) => challenges.find((c) => c.id === id)!);

describe('unteres-schloss-tour', () => {
  it('has its seven steps in order: check-in, check-in, quiz, photo, figure, check-in, photo', () => {
    expect(steps.map((c) => c.type)).toEqual([
      'find-place',
      'find-place',
      'knowledge',
      'photo',
      'collect-figures',
      'find-place',
      'photo',
    ]);
    expect(rallye.isGroupAllowed).toBe(true);
  });

  // The Dicker Turm closes the loop next to US-C on purpose: it is only
  // unlocked after every other step, so its radius may overlap US-C's.
  it('points to existing POIs, at least 60 m apart, measured at the entrances (25 m check-in radii must not overlap)', () => {
    const pois = steps.flatMap((c) => {
      const poi = 'poiId' in c && c.poiId ? campusPois.find((p) => p.id === c.poiId) : undefined;
      return poi ? [poi] : [];
    });
    expect(pois.map((p) => p.id)).toEqual([
      'us-b-library',
      'us-c',
      'us-c',
      'us-m-mensa',
      'us-dicker-turm',
      'us-dicker-turm',
    ]);
    const distinct = [...new Map(pois.map((p) => [p.id, p])).values()];
    const allowedOverlap = (a: string, b: string) =>
      [a, b].sort().join('|') === 'us-c|us-dicker-turm';
    for (const [i, a] of distinct.entries()) {
      for (const b of distinct.slice(i + 1)) {
        if (allowedOverlap(a.id, b.id)) continue;
        expect(distanceMeters(poiEntrance(a), poiEntrance(b))).toBeGreaterThanOrEqual(60);
      }
    }
  });

  it('keeps the US-D figure outside every check-in radius (25 m check-in + 30 m sighting range)', () => {
    const figure = siggiFigures.find((f) => f.id === 'siggi-us-d')!;
    for (const poi of campusPois.filter((p) => ['us-b-library', 'us-c', 'us-m-mensa', 'us-dicker-turm'].includes(p.id))) {
      expect(distanceMeters(poiEntrance(poi), figure.coordinate)).toBeGreaterThanOrEqual(25 + SIGGI_NEARBY_RANGE_M);
    }
  });

  it('reaches levels 2, 3 and finally 4 from 0 points (incl. rallye bonus after the last step)', () => {
    const levels: number[] = [];
    let total = 0;
    steps.forEach((c, i) => {
      total += c.points + (c.type === 'collect-figures' ? c.pointsPerFigure : 0);
      if (i === steps.length - 1) total += rallye.rewardPoints;
      levels.push(computeLevel(total).level);
    });
    // check-in 30 -> L2; +10 -> 40; +15 -> 55; +20 -> 75 (L3); +30 -> 105; +10 -> 115; +20 +50 -> 185 (L4)
    expect(levels).toEqual([2, 2, 2, 3, 3, 3, 4]);
    expect(total).toBe(185);
  });

  it('targets the US-D figure only, so the seed cannot complete the step', () => {
    const collect = steps[4];
    expect(collect.type === 'collect-figures' && collect.figureIds).toEqual(['siggi-us-d']);
  });

  it('ends with a back-camera photo at the Dicker Turm', () => {
    const photo = steps[6];
    expect(photo.type === 'photo' && photo.camera).toBe('back');
    expect(photo.type === 'photo' && photo.poiId).toBe('us-dicker-turm');
  });
});
