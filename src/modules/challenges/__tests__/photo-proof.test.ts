import type { Challenge, PhotoChallenge } from '@/data/challenges';
import type { Poi } from '@/data/campus-pois';
import { photoCamera, photoChallengesProvedAt } from '@/modules/challenges/photo-proof';

const text = { de: 'x', en: 'x' };

const pois: Poi[] = [
  { id: 'poi-a', name: 'A', category: 'building', coordinate: [8.0221, 50.8742], description: text },
  { id: 'poi-b', name: 'B', category: 'building', coordinate: [8.0221, 50.8842], description: text },
];

const photo = (id: string, poiId: string): PhotoChallenge => ({
  id,
  type: 'photo',
  poiId,
  title: text,
  description: text,
  points: 10,
});

const atPoiA: [number, number] = [8.0221, 50.8742];
// ~0.0002° latitude is roughly 22m from poi-a, inside the 25m radius.
const nearPoiA: [number, number] = [8.0221, 50.8744];
// ~0.001° latitude is roughly 111m from poi-a, outside the radius.
const farFromPoiA: [number, number] = [8.0221, 50.8752];

const always = () => true;

describe('photoChallengesProvedAt', () => {
  it('returns an active photo challenge whose POI is within range', () => {
    const c = photo('p1', 'poi-a');
    expect(photoChallengesProvedAt(atPoiA, [c], pois, always)).toEqual([c]);
    expect(photoChallengesProvedAt(nearPoiA, [c], pois, always)).toEqual([c]);
  });

  it('skips a challenge that is not active', () => {
    const c = photo('p1', 'poi-a');
    expect(photoChallengesProvedAt(atPoiA, [c], pois, () => false)).toEqual([]);
  });

  it('skips a challenge whose POI is too far away', () => {
    const c = photo('p1', 'poi-a');
    expect(photoChallengesProvedAt(farFromPoiA, [c], pois, always)).toEqual([]);
  });

  it('ignores other challenge types at the same POI', () => {
    const findPlace: Challenge = {
      id: 'f1',
      type: 'find-place',
      poiId: 'poi-a',
      title: text,
      description: text,
      points: 10,
    };
    expect(photoChallengesProvedAt(atPoiA, [findPlace], pois, always)).toEqual([]);
  });

  it('returns nothing without a location', () => {
    const c = photo('p1', 'poi-a');
    expect(photoChallengesProvedAt(null, [c], pois, always)).toEqual([]);
  });

  it('skips a photo challenge whose POI is unknown', () => {
    const c = photo('p1', 'missing');
    expect(photoChallengesProvedAt(atPoiA, [c], pois, always)).toEqual([]);
  });

  it('returns two hits at the same place, only the active ones', () => {
    const one = photo('p1', 'poi-a');
    const two = photo('p2', 'poi-a');
    const elsewhere = photo('p3', 'poi-b');
    const inactive = photo('p4', 'poi-a');
    const result = photoChallengesProvedAt(
      atPoiA,
      [one, elsewhere, two, inactive],
      pois,
      (id) => id !== 'p4'
    );
    expect(result).toEqual([one, two]);
  });

  it('measures proof at the entrance, not at the building centre', () => {
    // centre ~50 m north of the entrance (0.00045° lat)
    const withEntrance: Poi[] = [
      { ...pois[0], coordinate: [8.0221, 50.87465], entrance: [8.0221, 50.8742] },
    ];
    const challenge = photo('e1', 'poi-a');
    expect(photoChallengesProvedAt(atPoiA, [challenge], withEntrance, always)).toEqual([challenge]);
    expect(photoChallengesProvedAt([8.0221, 50.87465], [challenge], withEntrance, always)).toEqual([]);
  });
});

test('photoCamera opens selfie by default and the back camera when asked', () => {
  expect(photoCamera(photo('selfie', 'poi-a'))).toBe('front');
  expect(photoCamera({ ...photo('roof', 'poi-a'), camera: 'back' as const })).toBe('back');
});
