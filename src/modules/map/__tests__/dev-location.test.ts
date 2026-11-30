import { parseDevFixedLocation } from '@/modules/map/dev-location';

describe('parseDevFixedLocation', () => {
  beforeEach(() => {
    jest.spyOn(console, 'warn').mockImplementation(() => {});
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  test('parses "lng,lat" in dev builds', () => {
    expect(parseDevFixedLocation('8.021501, 50.874471', true)).toEqual([8.021501, 50.874471]);
  });

  test('is ignored outside dev builds', () => {
    expect(parseDevFixedLocation('8.021501,50.874471', false)).toBeNull();
  });

  test('unset stays unset without a warning', () => {
    expect(parseDevFixedLocation(undefined, true)).toBeNull();
    expect(parseDevFixedLocation('', true)).toBeNull();
    expect(console.warn).not.toHaveBeenCalled();
  });

  test.each(['8.02', '8.02,', ',50.87', 'abc,50.87', '8.02,50.87,3', '200,50.87', '8.02,95'])(
    'ignores invalid %p with a warning',
    (raw) => {
      expect(parseDevFixedLocation(raw, true)).toBeNull();
      expect(console.warn).toHaveBeenCalledTimes(1);
    }
  );
});
