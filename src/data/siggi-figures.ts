import type { Equipped } from './siggi-cosmetics';
import type { LocalizedText } from './campus-pois';
import { buildFieldTestFigures, fieldTestStations } from './field-test-data';

// Coordinates are gameplay parameters, not campus facts. `zoneCenter` sits
// ~9 m off the figure so the zone does not reveal the spot; arrival (20 m)
// then stays within SIGGI_NEARBY_RANGE_M (30 m) of the figure.

export interface SiggiFigure {
  id: string;
  name: LocalizedText;
  /** [longitude, latitude] of the exact collect spot. */
  coordinate: [number, number];
  /** [longitude, latitude] of the fuzzy map zone (radius SIGGI_NEARBY_RANGE_M). */
  zoneCenter: [number, number];
  /** Fixed AR outfit, independent of the player's cosmetics. */
  equipped: Equipped;
}

// Demo seed, collected on a fresh install so the shelf shows both states.
// Excludes the figures near the emulator's default position so the AR catch
// stays testable. The collect-all challenge therefore starts at 3/6.
export const PRE_COLLECTED_FIGURE_IDS: readonly string[] = [
  'siggi-siegufer',
  'siggi-altstadt',
  'siggi-schlosspark',
];

export const siggiFigures: SiggiFigure[] = [
  {
    id: 'siggi-schlosshof',
    name: { de: 'Schlosshof-Siggi', en: 'Schlosshof-Siggi' },
    coordinate: [8.021496, 50.873679],
    zoneCenter: [8.021408, 50.87362],
    equipped: {
      hat: 'hat-top',
      glasses: null,
      horns: null,
      hair: 'hair-default',
      shoulders: null,
      shirt: 'shirt-uni',
    },
  },
  {
    id: 'siggi-siegufer',
    name: { de: 'Ufer-Siggi', en: 'Ufer-Siggi' },
    coordinate: [8.0205, 50.8747],
    zoneCenter: [8.020601, 50.87465],
    equipped: {
      hat: null,
      glasses: 'glasses-round',
      horns: null,
      hair: 'hair-default',
      shoulders: 'scarf-classic',
      shirt: 'shirt-plain',
    },
  },
  {
    id: 'siggi-altstadt',
    name: { de: 'Altstadt-Siggi', en: 'Altstadt-Siggi' },
    coordinate: [8.0252, 50.8744],
    zoneCenter: [8.025099, 50.87445],
    equipped: {
      hat: 'hat-cowboy',
      glasses: 'glasses-classic',
      horns: null,
      hair: 'hair-default',
      shoulders: null,
      shirt: 'shirt-siggi',
    },
  },
  {
    id: 'siggi-schlosspark',
    name: { de: 'Park-Siggi', en: 'Park-Siggi' },
    coordinate: [8.023, 50.8729],
    zoneCenter: [8.022912, 50.872959],
    equipped: {
      hat: null,
      glasses: null,
      horns: 'horns-antler',
      hair: 'hair-default',
      shoulders: 'cape-hero',
      shirt: 'shirt-plain',
    },
  },
  {
    id: 'siggi-campus-eck',
    name: { de: 'Campus-Siggi', en: 'Campus-Siggi' },
    coordinate: [8.0212, 50.8735],
    zoneCenter: [8.021301, 50.87355],
    equipped: {
      hat: null,
      glasses: null,
      horns: 'horns-ram',
      hair: 'hair-mohawk',
      shoulders: null,
      shirt: 'shirt-uni',
    },
  },
  {
    // Last station of the demo rallye.
    id: 'siggi-us-d',
    name: { de: 'US-D-Siggi', en: 'US-D-Siggi' },
    coordinate: [8.023304, 50.873351],
    zoneCenter: [8.023397, 50.873295],
    equipped: {
      hat: 'hat-cowboy',
      glasses: 'glasses-round',
      horns: null,
      hair: 'hair-default',
      shoulders: 'scarf-classic',
      shirt: 'shirt-uni',
    },
  },
];

// Rallye figures go first: the collect step navigates to the first
// uncollected entry of this array.
if (fieldTestStations) {
  const fieldFigures = buildFieldTestFigures(fieldTestStations);
  siggiFigures.unshift(...fieldFigures.rallye);
  siggiFigures.push(...fieldFigures.free);
}
