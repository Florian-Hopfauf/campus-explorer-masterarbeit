import {
  buildFieldTestChallenges,
  buildFieldTestFigures,
  buildFieldTestPois,
  buildFieldTestRallye,
  parseFieldTestStations,
  type FieldTestStation,
} from '../field-test-data';
import { distanceMeters } from '@/modules/challenges/proximity';

// Synthetic coordinates only: the real field test points live in the local
// .env and must never land in the repo.

describe('parseFieldTestStations', () => {
  it('parses ROLE:lat,lng entries into [lng, lat] stations numbered from 1', () => {
    expect(parseFieldTestStations('RQ:50.1,8.2;F:50.2,8.3')).toEqual([
      { number: 1, role: 'RQ', coordinate: [8.2, 50.1] },
      { number: 2, role: 'F', coordinate: [8.3, 50.2] },
    ]);
  });

  it('tolerates whitespace, line breaks, a trailing separator and lower-case roles', () => {
    expect(parseFieldTestStations(' rq : 50.1 , 8.2 ;\n s:50.2,8.3 ; ')).toEqual([
      { number: 1, role: 'RQ', coordinate: [8.2, 50.1] },
      { number: 2, role: 'S', coordinate: [8.3, 50.2] },
    ]);
  });

  it('accepts negative coordinates', () => {
    expect(parseFieldTestStations('R:-33.9,-70.6')[0].coordinate).toEqual([-70.6, -33.9]);
  });

  it('returns [] for an unset or blank value', () => {
    expect(parseFieldTestStations(undefined)).toEqual([]);
    expect(parseFieldTestStations('  ')).toEqual([]);
  });

  it('rejects an unknown role', () => {
    expect(() => parseFieldTestStations('R:50,8;X:50,8')).toThrow(/entry 2.*role/i);
  });

  it('rejects an entry that is not ROLE:lat,lng', () => {
    expect(() => parseFieldTestStations('R:50.1;8.2')).toThrow(/entry 1/);
    expect(() => parseFieldTestStations('R:50.1,abc')).toThrow(/entry 1/);
  });

  it('rejects out-of-range coordinates', () => {
    expect(() => parseFieldTestStations('R:95,8')).toThrow(/range/);
    expect(() => parseFieldTestStations('R:50,181')).toThrow(/range/);
  });
});

// Same role layout as the real field test walk, synthetic places.
const ROLES = ['RQ', 'F', 'R', 'RQ', 'RS', 'RS', 'RS', 'RS', 'FQ', 'R', 'S', 'T', 'R'] as const;
const stations: FieldTestStation[] = ROLES.map((role, i) => ({
  number: i + 1,
  role,
  coordinate: [8 + i * 0.002, 50 + i * 0.002],
}));

describe('buildFieldTestPois', () => {
  it('creates one landmark POI per check-in role, named by station number', () => {
    const pois = buildFieldTestPois(stations);
    expect(pois.map((p) => p.id)).toEqual([
      'field-poi-1', 'field-poi-2', 'field-poi-3', 'field-poi-4',
      'field-poi-9', 'field-poi-10', 'field-poi-12', 'field-poi-13',
    ]);
    expect(pois[0]).toMatchObject({
      name: 'Feldtest-Rallye: Station 1',
      category: 'landmark',
      coordinate: [8, 50],
    });
    // Station 2 is a free check-in (F), station 12 the timer (T).
    expect(pois[1].name).toBe('Feldtest frei: Station 2');
    expect(pois.find((p) => p.id === 'field-poi-12')?.name).toBe('Feldtest frei: Station 12');
  });
});

describe('buildFieldTestFigures', () => {
  it('splits RS (rallye) and S (free) figures', () => {
    const { rallye, free } = buildFieldTestFigures(stations);
    expect(rallye.map((f) => f.id)).toEqual([
      'field-siggi-5', 'field-siggi-6', 'field-siggi-7', 'field-siggi-8',
    ]);
    expect(free.map((f) => f.id)).toEqual(['field-siggi-11']);
  });

  it('puts the zone center ~12 m off the collect spot', () => {
    const { rallye, free } = buildFieldTestFigures(stations);
    for (const f of [...rallye, ...free]) {
      const d = distanceMeters(f.coordinate, f.zoneCenter);
      expect(d).toBeGreaterThan(11);
      expect(d).toBeLessThan(13);
    }
  });

  it('gives neighbouring figures different outfits', () => {
    const { rallye } = buildFieldTestFigures(stations);
    expect(rallye[0].equipped).not.toEqual(rallye[1].equipped);
  });
});

describe('buildFieldTestChallenges', () => {
  const challenges = buildFieldTestChallenges(stations);
  const byId = new Map(challenges.map((c) => [c.id, c]));

  it('creates a find-place challenge per POI and a place quiz for RQ/FQ', () => {
    expect(byId.get('field-find-1')).toMatchObject({ type: 'find-place', poiId: 'field-poi-1' });
    expect(byId.get('field-quiz-1')).toMatchObject({ type: 'knowledge', poiId: 'field-poi-1' });
    expect(byId.get('field-quiz-9')).toMatchObject({ type: 'knowledge', poiId: 'field-poi-9' });
    expect(byId.has('field-quiz-3')).toBe(false);
  });

  it('prefixes titles by rallye vs. free role', () => {
    expect(byId.get('field-find-1')?.title).toEqual({
      de: 'Feldtest-Rallye: Station 1 finden',
      en: 'Field test rallye: find station 1',
    });
    expect(byId.get('field-find-2')?.title).toEqual({
      de: 'Feldtest frei: Station 2 finden',
      en: 'Field test (free): find station 2',
    });
    expect(byId.get('field-find-12')?.title.de).toBe('Feldtest frei: Timer-Station 12');
    expect(byId.get('field-quiz-9')?.title.de).toBe('Feldtest frei: Quiz an Station 9');
    expect(byId.get('field-quiz-1')?.title.de).toBe('Feldtest-Rallye: Quiz an Station 1');
  });

  it('offers the timer only on the T station', () => {
    const timed = challenges.filter((c) => c.type === 'find-place' && c.timerSeconds !== undefined);
    expect(timed.map((c) => c.id)).toEqual(['field-find-12']);
    expect(timed[0]).toMatchObject({ timerSeconds: 360, timerBonusPoints: 5 });
  });

  it('counts only the RS figures toward the collect step, never the seed or free ones', () => {
    const rsIds = stations.filter((s) => s.role === 'RS').map((s) => `field-siggi-${s.number}`);
    expect(byId.get('field-collect')).toMatchObject({
      type: 'collect-figures',
      targetCount: rsIds.length,
      figureIds: rsIds,
    });
  });

  it('adds no placeless quiz', () => {
    expect(challenges.filter((c) => c.type === 'knowledge' && c.poiId === undefined)).toEqual([]);
  });

  it('uses valid answer indices and distinct questions', () => {
    const quizzes = challenges.filter((c) => c.type === 'knowledge');
    for (const q of quizzes) {
      if (q.type !== 'knowledge') continue;
      expect(q.correctOptionIndex).toBeLessThan(q.options.length);
    }
    expect(new Set(quizzes.map((q) => q.type === 'knowledge' && q.question.de)).size).toBe(
      quizzes.length
    );
  });

  it('skips the collect step without RS stations', () => {
    const ids = buildFieldTestChallenges(stations.filter((s) => s.role !== 'RS')).map((c) => c.id);
    expect(ids).not.toContain('field-collect');
  });
});

describe('RP role (photo step)', () => {
  const rp: FieldTestStation[] = [
    { number: 1, role: 'R', coordinate: [8, 50] },
    { number: 2, role: 'RP', coordinate: [8.003, 50.003] },
  ];

  it('creates a POI, a check-in and a photo challenge on the same POI', () => {
    expect(buildFieldTestPois(rp).map((p) => p.id)).toEqual(['field-poi-1', 'field-poi-2']);
    const photo = buildFieldTestChallenges(rp).find((c) => c.id === 'field-photo-2');
    expect(photo).toMatchObject({ type: 'photo', poiId: 'field-poi-2' });
    expect(buildFieldTestChallenges(rp).find((c) => c.id === 'field-find-2')).toMatchObject({
      type: 'find-place',
    });
  });

  it('puts the photo step right after the check-in in the rallye', () => {
    expect(buildFieldTestRallye(rp)?.challengeIds).toEqual([
      'field-find-1',
      'field-find-2',
      'field-photo-2',
    ]);
  });

  it('parses the role', () => {
    expect(parseFieldTestStations('rp:50,8')[0].role).toBe('RP');
  });
});

describe('RB role (back camera photo station)', () => {
  const rb: FieldTestStation[] = [
    { number: 1, role: 'R', coordinate: [8, 50] },
    { number: 2, role: 'RB', coordinate: [8.003, 50.003] },
  ];

  it('creates a POI and a photo challenge only, no check-in before it', () => {
    expect(buildFieldTestPois(rb).map((p) => p.id)).toEqual(['field-poi-1', 'field-poi-2']);
    const ids = buildFieldTestChallenges(rb).map((c) => c.id);
    expect(ids).toEqual(['field-find-1', 'field-photo-2']);
    expect(buildFieldTestChallenges(rb)[1]).toMatchObject({ type: 'photo', poiId: 'field-poi-2' });
  });

  it('asks for the back camera and is a rallye step', () => {
    const photo = buildFieldTestChallenges(rb)[1];
    expect(photo.description.de).toContain('Rückkamera');
    expect(photo.title.de).toBe('Feldtest-Rallye: Rückkamera-Foto an Station 2');
    expect(buildFieldTestRallye(rb)?.challengeIds).toEqual(['field-find-1', 'field-photo-2']);
  });

  it('parses the role', () => {
    expect(parseFieldTestStations('rb:50,8')[0].role).toBe('RB');
  });
});

describe('buildFieldTestRallye', () => {
  it('orders rallye steps by walk order and skips free roles', () => {
    expect(buildFieldTestRallye(stations)?.challengeIds).toEqual([
      'field-find-1',
      'field-quiz-1',
      'field-find-3',
      'field-find-4',
      'field-quiz-4',
      'field-collect',
      'field-find-10',
      'field-find-13',
    ]);
  });

  it('is a group-capable rallye with field- id', () => {
    expect(buildFieldTestRallye(stations)).toMatchObject({
      id: 'field-rallye',
      isGroupAllowed: true,
    });
  });

  it('returns null when only free roles are configured', () => {
    expect(buildFieldTestRallye(stations.filter((s) => ['F', 'FQ', 'S', 'T'].includes(s.role)))).toBeNull();
  });
});
