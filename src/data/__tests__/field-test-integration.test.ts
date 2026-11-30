// The env var is read at module load, hence jest.isolateModules per case.

type DataModules = {
  campusPois: typeof import('../campus-pois');
  siggiFigures: typeof import('../siggi-figures');
  challenges: typeof import('../challenges');
  rallyes: typeof import('../rallyes');
};

const ENV_KEY = 'EXPO_PUBLIC_FIELD_TEST_STATIONS';

function loadWith(value: string | undefined): DataModules {
  if (value === undefined) delete process.env[ENV_KEY];
  else process.env[ENV_KEY] = value;
  let modules!: DataModules;
  jest.isolateModules(() => {
    modules = {
      campusPois: require('../campus-pois'),
      siggiFigures: require('../siggi-figures'),
      challenges: require('../challenges'),
      rallyes: require('../rallyes'),
    };
  });
  return modules;
}

const fieldIds = (m: DataModules) => [
  ...m.campusPois.campusPois.map((p) => p.id),
  ...m.siggiFigures.siggiFigures.map((f) => f.id),
  ...m.challenges.challenges.map((c) => c.id),
  ...m.rallyes.rallyes.map((r) => r.id),
].filter((id) => id.startsWith('field-'));

afterEach(() => {
  delete process.env[ENV_KEY];
  jest.restoreAllMocks();
});

describe('field test scenario wiring', () => {
  const VALUE = 'RQ:50.0,8.0; RS:50.003,8.0; RS:50.0032,8.0; S:50.006,8.0; T:50.009,8.0; R:50.012,8.0';

  it('injects POIs, challenges, figures and the rallye when the variable is set', () => {
    const m = loadWith(VALUE);
    const poiIds = m.campusPois.campusPois.map((p) => p.id);
    expect(poiIds).toEqual(expect.arrayContaining(['field-poi-1', 'field-poi-5', 'field-poi-6']));
    expect(m.rallyes.rallyes.find((r) => r.id === 'field-rallye')?.challengeIds).toEqual([
      'field-find-1',
      'field-quiz-1',
      'field-collect',
      'field-find-6',
    ]);
    const collect = m.challenges.challenges.find((c) => c.id === 'field-collect');
    expect(collect).toMatchObject({
      targetCount: 2,
      figureIds: ['field-siggi-2', 'field-siggi-3'],
    });
  });

  it('puts rallye figures first (rallye path targets the first uncollected figure) and free ones last', () => {
    const { siggiFigures } = loadWith(VALUE).siggiFigures;
    expect(siggiFigures.slice(0, 2).map((f) => f.id)).toEqual(['field-siggi-2', 'field-siggi-3']);
    expect(siggiFigures[siggiFigures.length - 1].id).toBe('field-siggi-4');
  });

  it('passes the existing data validators', () => {
    const m = loadWith(VALUE);
    expect(() => m.challenges.validateChallenges(m.challenges.challenges)).not.toThrow();
    expect(() => m.rallyes.validateRallyes(m.rallyes.rallyes)).not.toThrow();
  });

  it('adds nothing without the variable', () => {
    expect(fieldIds(loadWith(undefined))).toEqual([]);
  });

  it('adds nothing and warns on an invalid variable', () => {
    const warn = jest.spyOn(console, 'warn').mockImplementation(() => {});
    expect(fieldIds(loadWith('R:50.0,8.0;X:1,2'))).toEqual([]);
    expect(warn).toHaveBeenCalledWith(expect.stringContaining('[field-test] scenario disabled'));
  });
});
