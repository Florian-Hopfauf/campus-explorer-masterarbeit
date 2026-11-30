import type { Challenge } from '@/data/challenges';
import { siggiFigures } from '@/data/siggi-figures';
import { stationPoi, stationTarget } from '@/modules/rallyes/go-to-station';

const text = { de: 'x', en: 'x' };
const base = { title: text, description: text, points: 10 };
const t = ((key: string) => key) as never;

describe('stationTarget', () => {
  test('a station with a place leads to its POI', () => {
    const c = { ...base, id: 'a', type: 'find-place', poiId: 'us-mensa' } as Challenge;
    expect(stationTarget(c, [])).toEqual({ kind: 'poi', id: 'us-mensa' });
  });

  test('a collect step leads to the first figure not caught yet', () => {
    const c = {
      ...base,
      id: 'c',
      type: 'collect-figures',
      targetCount: 2,
      pointsPerFigure: 5,
    } as Challenge;
    expect(stationTarget(c, [siggiFigures[0].id])).toEqual({
      kind: 'figure',
      id: siggiFigures[1].id,
    });
  });

  test('a collect step with every figure caught leads nowhere', () => {
    const c = {
      ...base,
      id: 'c',
      type: 'collect-figures',
      targetCount: 1,
      pointsPerFigure: 5,
      figureIds: [siggiFigures[0].id],
    } as Challenge;
    expect(stationTarget(c, [siggiFigures[0].id])).toBeUndefined();
  });

  test('a knowledge question without a place is placeless', () => {
    const c = { ...base, id: 'q', type: 'knowledge' } as unknown as Challenge;
    expect(stationTarget(c, [])).toEqual({ kind: 'placeless' });
  });
});

describe('stationPoi', () => {
  test('a figure target becomes a synthetic POI at the zone center, not the figure', () => {
    const figure = siggiFigures[0];
    const poi = stationPoi({ kind: 'figure', id: figure.id }, 'en', t);
    expect(poi?.id).toBe(figure.id);
    expect(poi?.coordinate).toEqual(figure.zoneCenter);
  });

  test('a POI target resolves to the campus POI; placeless to nothing', () => {
    expect(stationPoi({ kind: 'poi', id: 'us-mensa' }, 'en', t)?.id).toBe('us-mensa');
    expect(stationPoi({ kind: 'placeless' }, 'en', t)).toBeUndefined();
  });
});
