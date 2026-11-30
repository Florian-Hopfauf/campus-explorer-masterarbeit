import { siggiFigures } from '@/data/siggi-figures';
import { COSMETIC_SLOTS, cosmeticItems } from '@/data/siggi-cosmetics';
import { distanceMeters } from '@/modules/challenges/proximity';
import { ARRIVAL_RADIUS_METERS } from '@/modules/map/navigation/route-steps';
import { SIGGI_NEARBY_RANGE_M } from '@/modules/siggi/figures';

describe('siggiFigures', () => {
  it('has unique ids', () => {
    const ids = siggiFigures.map((f) => f.id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it('has 6 figures (5 campus figures + the Mensa demo rallye figure)', () => {
    expect(siggiFigures).toHaveLength(6);
  });

  it('keeps every figure inside its fuzzy zone, but off-center', () => {
    for (const figure of siggiFigures) {
      const offset = distanceMeters(figure.coordinate, figure.zoneCenter);
      // Arriving at the zoneCenter (navigation target) happens within
      // ARRIVAL_RADIUS_METERS of it and must still be inside sighting range…
      expect(offset).toBeLessThanOrEqual(SIGGI_NEARBY_RANGE_M - ARRIVAL_RADIUS_METERS);
      // …but not at its center, or the zone midpoint gives the spot away.
      expect(offset).toBeGreaterThanOrEqual(5);
    }
  });

  it('has bilingual names', () => {
    for (const figure of siggiFigures) {
      expect(figure.name.de.length).toBeGreaterThan(0);
      expect(figure.name.en.length).toBeGreaterThan(0);
    }
  });

  it('gives every figure a distinct, valid outfit (AR sighting look)', () => {
    const outfits = new Set<string>();
    for (const figure of siggiFigures) {
      for (const slot of COSMETIC_SLOTS) {
        const itemId = figure.equipped[slot];
        expect(figure.equipped).toHaveProperty(slot);
        if (itemId !== null) {
          const item = cosmeticItems.find((i) => i.id === itemId);
          expect(item).toBeDefined();
          expect(item?.slot).toBe(slot);
        }
      }
      outfits.add(JSON.stringify(figure.equipped));
    }
    expect(outfits.size).toBe(siggiFigures.length);
  });
});
