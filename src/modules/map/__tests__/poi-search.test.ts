import type { Poi, PoiCategory } from '@/data/campus-pois';
import { filterPois, pickFavoritePois } from '@/modules/map/poi-search';

const CATEGORY_LABELS: Record<PoiCategory, string> = {
  building: 'Building',
  library: 'Library',
  dining: 'Dining',
  service: 'Service',
  landmark: 'Landmark',
  shopping: 'Shopping',
  culture: 'Culture',
  nature: 'Nature',
};

const DE_LABELS: Record<PoiCategory, string> = {
  building: 'Gebäude',
  library: 'Bibliothek',
  dining: 'Verpflegung',
  service: 'Service',
  landmark: 'Sehenswürdigkeit',
  shopping: 'Einkaufen',
  culture: 'Kultur',
  nature: 'Natur',
};

function poi(id: string, name: string, category: PoiCategory): Poi {
  return {
    id,
    name,
    category,
    coordinate: [8.0221, 50.8742],
    description: { de: 'x', en: 'x' },
  };
}

const pois: Poi[] = [
  poi('lib', 'Bibliothek', 'library'),
  poi('mensa', 'Mensa', 'dining'),
  poi('service', 'Studierendenservice', 'service'),
  poi('code', 'AR-B-2202', 'building'),
];

describe('filterPois', () => {
  it('returns nothing for an empty or whitespace query', () => {
    expect(filterPois(pois, '', CATEGORY_LABELS)).toEqual([]);
    expect(filterPois(pois, '   ', CATEGORY_LABELS)).toEqual([]);
  });

  it('matches a name substring case-insensitively', () => {
    expect(filterPois(pois, 'bib', CATEGORY_LABELS).map((p) => p.id)).toEqual(['lib']);
    expect(filterPois(pois, 'MENSA', CATEGORY_LABELS).map((p) => p.id)).toEqual(['mensa']);
  });

  it('matches campus room/building notation via the name', () => {
    expect(filterPois(pois, 'ar-b', CATEGORY_LABELS).map((p) => p.id)).toEqual(['code']);
  });

  it('matches the localized category label in both languages', () => {
    // "library" is the EN category label of the Bibliothek POI (name has no "library").
    expect(filterPois(pois, 'library', CATEGORY_LABELS).map((p) => p.id)).toEqual(['lib']);
    // "Verpflegung" is the DE category label of the Mensa POI.
    expect(filterPois(pois, 'verpflegung', DE_LABELS).map((p) => p.id)).toEqual(['mensa']);
  });

  it('returns nothing when neither name nor category matches', () => {
    expect(filterPois(pois, 'zzz', CATEGORY_LABELS)).toEqual([]);
  });

  it('caps the number of results', () => {
    const many = Array.from({ length: 10 }, (_, i) => poi(`b${i}`, `Building ${i}`, 'building'));
    expect(filterPois(many, 'building', CATEGORY_LABELS, 6)).toHaveLength(6);
  });
});

describe('pickFavoritePois', () => {
  it('returns the POIs matching the given ids, in id order', () => {
    expect(pickFavoritePois(pois, ['mensa', 'lib']).map((p) => p.id)).toEqual([
      'mensa',
      'lib',
    ]);
  });

  it('skips ids that are not in the data', () => {
    expect(pickFavoritePois(pois, ['unknown', 'mensa']).map((p) => p.id)).toEqual([
      'mensa',
    ]);
  });
});
