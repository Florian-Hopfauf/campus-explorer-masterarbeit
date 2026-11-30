import type { LocalizedText, Poi } from './campus-pois';
import type { Challenge, KnowledgeChallenge } from './challenges';
import type { Rallye } from './rallyes';
import type { Equipped } from './siggi-cosmetics';
import type { SiggiFigure } from './siggi-figures';

// Field test scenario for a walk away from campus. Coordinates come only from
// EXPO_PUBLIC_FIELD_TEST_STATIONS in the gitignored .env (private locations,
// never commit them). Format: `ROLE:lat,lng;…` in walking order, lat,lng as
// copied from Google Maps.
// Type imports only: the data modules import this file (cycle), and
// tools/field-test-check.mjs loads it via Node type stripping.

export type FieldTestRole = 'R' | 'RQ' | 'RP' | 'RB' | 'RS' | 'F' | 'FQ' | 'S' | 'T';

export interface FieldTestStation {
  /** 1-based position in the variable. */
  number: number;
  role: FieldTestRole;
  /** [longitude, latitude], swapped from the env's lat,lng. */
  coordinate: [number, number];
}

export const FIELD_TEST_ROLE_LABEL: Record<FieldTestRole, string> = {
  R: 'Rallye: Check-in',
  RQ: 'Rallye: Check-in + Quiz',
  RP: 'Rallye: Check-in + Foto',
  RB: 'Rallye: Rückkamera-Foto',
  RS: 'Rallye: Siggi-Figur',
  F: 'Frei: Check-in',
  FQ: 'Frei: Check-in + Quiz',
  S: 'Frei: Siggi-Figur',
  T: 'Frei: Timer-Check-in',
};

const ROLES = new Set<string>(Object.keys(FIELD_TEST_ROLE_LABEL));
const ENTRY = /^([A-Za-z]+)\s*:\s*(-?\d+(?:\.\d+)?)\s*,\s*(-?\d+(?:\.\d+)?)$/;

/** Parses the env value; [] when unset/blank, throws on any invalid entry. */
export function parseFieldTestStations(raw: string | undefined): FieldTestStation[] {
  if (!raw || !raw.trim()) {
    return [];
  }
  return raw
    .split(';')
    .map((entry) => entry.trim())
    .filter((entry) => entry.length > 0)
    .map((entry, i) => {
      const match = ENTRY.exec(entry);
      if (!match) {
        throw new Error(`entry ${i + 1} "${entry}" is not ROLE:lat,lng`);
      }
      const role = match[1].toUpperCase();
      if (!ROLES.has(role)) {
        throw new Error(`entry ${i + 1} has unknown role "${match[1]}"`);
      }
      const lat = Number(match[2]);
      const lng = Number(match[3]);
      if (Math.abs(lat) > 90 || Math.abs(lng) > 180) {
        throw new Error(`entry ${i + 1} coordinate ${lat},${lng} is out of range`);
      }
      return { number: i + 1, role: role as FieldTestRole, coordinate: [lng, lat] };
    });
}

const hasPoi = (s: FieldTestStation) => ['R', 'RQ', 'RP', 'RB', 'F', 'FQ', 'T'].includes(s.role);
const isRallyeStation = (s: FieldTestStation) =>
  s.role === 'R' || s.role === 'RQ' || s.role === 'RP' || s.role === 'RB';
const poiPrefix = (s: FieldTestStation) => (isRallyeStation(s) ? 'Feldtest-Rallye' : 'Feldtest frei');
const titlePrefix = (s: FieldTestStation): LocalizedText =>
  isRallyeStation(s)
    ? { de: 'Feldtest-Rallye', en: 'Field test rallye' }
    : { de: 'Feldtest frei', en: 'Field test (free)' };
const hasQuiz = (s: FieldTestStation) => s.role === 'RQ' || s.role === 'FQ';
const poiId = (s: FieldTestStation) => `field-poi-${s.number}`;
const findId = (s: FieldTestStation) => `field-find-${s.number}`;
const quizId = (s: FieldTestStation) => `field-quiz-${s.number}`;
const photoId = (s: FieldTestStation) => `field-photo-${s.number}`;
const COLLECT_ID = 'field-collect';

export function buildFieldTestPois(stations: FieldTestStation[]): Poi[] {
  return stations.filter(hasPoi).map((s) => ({
    id: poiId(s),
    name: `${poiPrefix(s)}: Station ${s.number}`,
    category: 'landmark',
    coordinate: s.coordinate,
    description: {
      de: 'Feldtest-Ort für den Test-Durchlauf (kein realer Campus-Ort).',
      en: 'Field test location for the test walkthrough (not a real campus place).',
    },
  }));
}

// Cycled so neighbouring figures look different in the AR view.
const OUTFITS: { name: SiggiFigure['name']; equipped: Equipped }[] = [
  { name: { de: 'Zylinder-Siggi', en: 'Top Hat Siggi' }, equipped: { hat: 'hat-top', glasses: null, horns: null, hair: 'hair-default', shoulders: null, shirt: 'shirt-uni' } },
  { name: { de: 'Schal-Siggi', en: 'Scarf Siggi' }, equipped: { hat: null, glasses: 'glasses-round', horns: null, hair: 'hair-default', shoulders: 'scarf-classic', shirt: 'shirt-plain' } },
  { name: { de: 'Cowboy-Siggi', en: 'Cowboy Siggi' }, equipped: { hat: 'hat-cowboy', glasses: 'glasses-classic', horns: null, hair: 'hair-default', shoulders: null, shirt: 'shirt-siggi' } },
  { name: { de: 'Helden-Siggi', en: 'Hero Siggi' }, equipped: { hat: null, glasses: null, horns: 'horns-antler', hair: 'hair-default', shoulders: 'cape-hero', shirt: 'shirt-plain' } },
  { name: { de: 'Irokesen-Siggi', en: 'Mohawk Siggi' }, equipped: { hat: null, glasses: null, horns: 'horns-ram', hair: 'hair-mohawk', shoulders: null, shirt: 'shirt-uni' } },
];

const ZONE_OFFSET_M = 12;
const METERS_PER_DEG_LAT = 111_320;

/** Zone center ZONE_OFFSET_M away, rotating N/E/S/W so it never reveals the spot. */
function zoneCenterFor([lng, lat]: [number, number], index: number): [number, number] {
  const dLat = ZONE_OFFSET_M / METERS_PER_DEG_LAT;
  const dLng = ZONE_OFFSET_M / (METERS_PER_DEG_LAT * Math.cos((lat * Math.PI) / 180));
  const offsets: [number, number][] = [[0, dLat], [dLng, 0], [0, -dLat], [-dLng, 0]];
  const [oLng, oLat] = offsets[index % offsets.length];
  return [lng + oLng, lat + oLat];
}

export function buildFieldTestFigures(stations: FieldTestStation[]): {
  rallye: SiggiFigure[];
  free: SiggiFigure[];
} {
  const figures = stations
    .filter((s) => s.role === 'RS' || s.role === 'S')
    .map((s, i) => ({
      role: s.role,
      figure: {
        id: `field-siggi-${s.number}`,
        name: OUTFITS[i % OUTFITS.length].name,
        coordinate: s.coordinate,
        zoneCenter: zoneCenterFor(s.coordinate, i),
        equipped: OUTFITS[i % OUTFITS.length].equipped,
      } satisfies SiggiFigure,
    }));
  return {
    rallye: figures.filter((f) => f.role === 'RS').map((f) => f.figure),
    free: figures.filter((f) => f.role === 'S').map((f) => f.figure),
  };
}

// Neutral questions; answer positions vary so a wrong answer is easy to test.
type QuizContent = Pick<KnowledgeChallenge, 'question' | 'options' | 'correctOptionIndex'>;
const q = (de: string, en: string): LocalizedText => ({ de, en });
const PLACE_QUIZZES: QuizContent[] = [
  { question: q('Wie viele Tage hat eine Woche?', 'How many days are in a week?'), options: [q('5', '5'), q('7', '7'), q('10', '10')], correctOptionIndex: 1 },
  { question: q('Welche Farbe entsteht aus Blau und Gelb?', 'Which colour do blue and yellow make?'), options: [q('Grün', 'Green'), q('Lila', 'Purple'), q('Orange', 'Orange')], correctOptionIndex: 0 },
  { question: q('Wie viele Beine hat eine Spinne?', 'How many legs does a spider have?'), options: [q('6', '6'), q('10', '10'), q('8', '8')], correctOptionIndex: 2 },
  { question: q('Wie viele Minuten hat eine Stunde?', 'How many minutes are in an hour?'), options: [q('30', '30'), q('60', '60'), q('100', '100')], correctOptionIndex: 1 },
  { question: q('Was ist 3 × 4?', 'What is 3 × 4?'), options: [q('12', '12'), q('7', '7'), q('14', '14')], correctOptionIndex: 0 },
];
export function buildFieldTestChallenges(stations: FieldTestStation[]): Challenge[] {
  const result: Challenge[] = [];
  let quizIndex = 0;
  for (const s of stations.filter(hasPoi)) {
    const timed = s.role === 'T';
    const pre = titlePrefix(s);
    if (s.role === 'RB') {
      // The photo alone is the step, no check-in before it.
      result.push({
        id: photoId(s),
        type: 'photo',
        poiId: poiId(s),
        camera: 'back',
        title: q(`${pre.de}: Rückkamera-Foto an Station ${s.number}`, `${pre.en}: back camera photo at station ${s.number}`),
        description: q(
          'Mach ein Foto mit der Rückkamera, auf dem Siggi auf einem Dach oder Gebäude hier sitzt: Kamera öffnen, auf die Rückkamera wechseln, Siggi hinziehen und speichern.',
          'Take a photo with the back camera that shows Siggi sitting on a roof or building here: open the camera, switch to the back camera, drag Siggi there and save.'
        ),
        points: 20,
      });
      continue;
    }
    result.push({
      id: findId(s),
      type: 'find-place',
      poiId: poiId(s),
      title: timed
        ? q(`${pre.de}: Timer-Station ${s.number}`, `${pre.en}: timer station ${s.number}`)
        : q(`${pre.de}: Station ${s.number} finden`, `${pre.en}: find station ${s.number}`),
      description: timed
        ? q(
            `Nimm die Challenge mit Timer an und checke rechtzeitig an Station ${s.number} ein.`,
            `Accept with the timer and check in at station ${s.number} in time.`
          )
        : q(`Checke an Station ${s.number} ein.`, `Check in at station ${s.number}.`),
      points: 10,
      ...(timed ? { timerSeconds: 360, timerBonusPoints: 5 } : {}),
    });
    if (s.role === 'RP') {
      result.push({
        id: photoId(s),
        type: 'photo',
        poiId: poiId(s),
        title: q(`${pre.de}: Foto an Station ${s.number}`, `${pre.en}: photo at station ${s.number}`),
        description: q(
          'Öffne die Kamera und speichere hier ein Foto mit Siggi, am besten ein Selfie.',
          'Open the camera and save a photo with Siggi here, ideally a selfie.'
        ),
        points: 15,
      });
    }
    if (hasQuiz(s)) {
      result.push({
        id: quizId(s),
        type: 'knowledge',
        poiId: poiId(s),
        title: q(`${pre.de}: Quiz an Station ${s.number}`, `${pre.en}: quiz at station ${s.number}`),
        description: q('Feldtest-Quizfrage (Allgemeinwissen).', 'Field test quiz question (general knowledge).'),
        points: 15,
        ...PLACE_QUIZZES[quizIndex++ % PLACE_QUIZZES.length],
      });
    }
  }
  const rallyeFigureIds = stations.filter((s) => s.role === 'RS').map((s) => `field-siggi-${s.number}`);
  if (rallyeFigureIds.length > 0) {
    // Only these figures count, so pre-collected or free ones can't finish it.
    result.push({
      id: COLLECT_ID,
      type: 'collect-figures',
      title: q('Feldtest-Rallye: Siggi-Figuren sammeln', 'Field test rallye: collect Siggi figures'),
      description: q(
        `Fange die ${rallyeFigureIds.length} Feldtest-Siggis in der Spielansicht.`,
        `Catch the ${rallyeFigureIds.length} field-test Siggis in the game view.`
      ),
      points: 20,
      targetCount: rallyeFigureIds.length,
      pointsPerFigure: 5,
      figureIds: rallyeFigureIds,
    });
  }
  return result;
}

export function buildFieldTestRallye(stations: FieldTestStation[]): Rallye | null {
  const challengeIds: string[] = [];
  for (const s of stations) {
    if (s.role === 'R' || s.role === 'RQ' || s.role === 'RP') {
      challengeIds.push(findId(s));
      if (s.role === 'RQ') challengeIds.push(quizId(s));
      if (s.role === 'RP') challengeIds.push(photoId(s));
    } else if (s.role === 'RB') {
      challengeIds.push(photoId(s));
    } else if (s.role === 'RS' && !challengeIds.includes(COLLECT_ID)) {
      challengeIds.push(COLLECT_ID);
    }
  }
  if (challengeIds.length === 0) {
    return null;
  }
  return {
    id: 'field-rallye',
    title: q('Feldtest-Rallye', 'Field Test Rallye'),
    description: q(
      'Test-Durchlauf am eigenen Ort: Check-ins, Quiz, Fotos, Siggi-Figuren und Abschluss.',
      'Test walkthrough at your own location: check-ins, quiz, photos, Siggi figures and completion.'
    ),
    challengeIds,
    rewardPoints: 100,
    isGroupAllowed: true,
  };
}

function loadStations(): FieldTestStation[] | null {
  // Expo only inlines EXPO_PUBLIC_* written as literal dot access.
  const raw = process.env.EXPO_PUBLIC_FIELD_TEST_STATIONS;
  try {
    const stations = parseFieldTestStations(raw);
    return stations.length > 0 ? stations : null;
  } catch (error) {
    console.warn(`[field-test] scenario disabled: ${(error as Error).message}`);
    return null;
  }
}

/** Parsed stations, or null when the scenario is off (unset or invalid). */
export const fieldTestStations: FieldTestStation[] | null = loadStations();
export const FIELD_TEST_ACTIVE = fieldTestStations !== null;
