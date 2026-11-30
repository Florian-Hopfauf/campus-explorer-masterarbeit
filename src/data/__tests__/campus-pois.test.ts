import { campusPois, poiEntrance, type Poi } from '@/data/campus-pois';
import { POI_CATEGORY_COLOR } from '@/modules/map/poi-presentation';
import en from '@/i18n/locales/en.json';
import de from '@/i18n/locales/de.json';

// Guards against content-editing mistakes.
describe('campus POI data', () => {
  it('has unique ids', () => {
    const ids = campusPois.map((p) => p.id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it('has coordinates in [lng, lat] range', () => {
    for (const poi of campusPois) {
      const [lng, lat] = poi.coordinate;
      expect(lng).toBeGreaterThanOrEqual(-180);
      expect(lng).toBeLessThanOrEqual(180);
      expect(lat).toBeGreaterThanOrEqual(-90);
      expect(lat).toBeLessThanOrEqual(90);
    }
  });

  it('has bilingual descriptions for every POI', () => {
    for (const poi of campusPois) {
      expect(poi.description.de.length).toBeGreaterThan(0);
      expect(poi.description.en.length).toBeGreaterThan(0);
    }
  });

  it('maps every used category to a color and a label in both locales', () => {
    for (const poi of campusPois) {
      expect(POI_CATEGORY_COLOR[poi.category]).toBeTruthy();
      expect((en.map.category as Record<string, string>)[poi.category]).toBeTruthy();
      expect((de.map.category as Record<string, string>)[poi.category]).toBeTruthy();
    }
  });

  it('has bilingual openingHours for every POI that defines them', () => {
    const poisWithHours = campusPois.filter((p) => p.openingHours);
    expect(poisWithHours.length).toBeGreaterThan(0); // at least one POI should have hours
    for (const poi of poisWithHours) {
      expect(poi.openingHours!.de.length).toBeGreaterThan(0);
      expect(poi.openingHours!.en.length).toBeGreaterThan(0);
    }
  });
});

describe('poiEntrance', () => {
  const base: Poi = {
    id: 'x',
    name: 'X',
    category: 'building',
    coordinate: [8.02, 50.87],
    description: { de: 'x', en: 'x' },
  };

  it('falls back to the marker coordinate without an entrance', () => {
    expect(poiEntrance(base)).toEqual([8.02, 50.87]);
  });

  it('returns the entrance when set', () => {
    expect(poiEntrance({ ...base, entrance: [8.03, 50.88] })).toEqual([8.03, 50.88]);
  });
});
