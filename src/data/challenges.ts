import { campusPois, type LocalizedText } from './campus-pois';
import { siggiFigures } from './siggi-figures';
import { buildFieldTestChallenges, fieldTestStations } from './field-test-data';

export type ChallengeType = 'find-place' | 'knowledge' | 'collect-figures' | 'photo';

interface ChallengeBase {
  id: string;
  title: LocalizedText;
  description: LocalizedText;
  points: number;
}

export interface FindPlaceChallenge extends ChallengeBase {
  type: 'find-place';
  poiId: string;
  /** Opt-in timed variant; set both or neither. Expiry forfeits only the bonus. */
  timerSeconds?: number;
  timerBonusPoints?: number;
}

export interface KnowledgeChallenge extends ChallengeBase {
  type: 'knowledge';
  /** If set, the question also appears in the arrival card at that POI. */
  poiId?: string;
  question: LocalizedText;
  /** At least two. */
  options: LocalizedText[];
  correctOptionIndex: number;
}

export interface CollectFiguresChallenge extends ChallengeBase {
  type: 'collect-figures';
  /** Never set; declared so `challenge.poiId` compiles on the union. */
  poiId?: undefined;
  targetCount: number;
  /** `points` is the completion bonus on top. */
  pointsPerFigure: number;
  /** Only these figures count; absent means any figure counts. */
  figureIds?: string[];
}

export interface PhotoChallenge extends ChallengeBase {
  type: 'photo';
  /** The photo must be saved within CHECK_IN_RADIUS_METERS of it. */
  poiId: string;
  /** Defaults to 'front' (selfie). */
  camera?: 'front' | 'back';
}

export type Challenge =
  | FindPlaceChallenge
  | KnowledgeChallenge
  | CollectFiguresChallenge
  | PhotoChallenge;

export const challenges: Challenge[] = [
  // ── find-place challenges ─────────────────────────────────────────
  {
    id: 'find-library',
    type: 'find-place',
    poiId: 'us-library',
    title: { de: 'Bibliothek finden', en: 'Find the library' },
    description: {
      de: 'Geh zur Bibliothek und checke dort ein, um die Challenge abzuschließen.',
      en: 'Head to the library and check in there to complete the challenge.',
    },
    points: 10,
    timerSeconds: 900,
    timerBonusPoints: 5,
  },
  {
    id: 'find-mensa',
    type: 'find-place',
    poiId: 'us-mensa',
    title: { de: 'Mensa finden', en: 'Find the canteen' },
    description: {
      de: 'Geh zur Mensa und checke dort ein, um die Challenge abzuschließen.',
      en: 'Head to the canteen and check in there to complete the challenge.',
    },
    points: 10,
    timerSeconds: 900,
    timerBonusPoints: 5,
  },
  {
    id: 'find-service',
    type: 'find-place',
    poiId: 'us-service',
    title: { de: 'Studierendenservice finden', en: 'Find the student service point' },
    description: {
      de: 'Geh zum Studierendenservice und checke dort ein, um die Challenge abzuschließen.',
      en: 'Head to the student service point and check in there to complete the challenge.',
    },
    points: 10,
    timerSeconds: 900,
    timerBonusPoints: 5,
  },
  // ── knowledge challenges ─────────────────────────────────────────
  {
    id: 'knowledge-library-floors',
    type: 'knowledge',
    poiId: 'us-library',
    title: { de: 'Bibliothekswissen', en: 'Library knowledge' },
    description: {
      de: 'Beantworte eine Frage über die Universitätsbibliothek.',
      en: 'Answer a question about the university library.',
    },
    // 'us-library' is the AR library, so the question names that campus. No
    // source publishes the floor count.
    question: {
      de: 'Wie viele Stockwerke hat die Bibliothek am Campus Adolf-Reichwein-Straße?',
      en: 'How many floors does the library at Campus Adolf-Reichwein-Straße have?',
    },
    options: [
      { de: '2', en: '2' },
      { de: '3', en: '3' },
      { de: '4', en: '4' },
    ],
    correctOptionIndex: 1,
    points: 15,
  },
  {
    id: 'knowledge-uni-founding',
    type: 'knowledge',
    // No poiId: no single location owns the founding year.
    title: { de: 'Gründungsjahr', en: 'Founding year' },
    description: {
      de: 'Weißt du, wann die Universität Siegen gegründet wurde?',
      en: 'Do you know when the University of Siegen was founded?',
    },
    // Founded 1 August 1972 as Gesamthochschule Siegen (de.wikipedia.org/wiki/Universität_Siegen).
    question: {
      de: 'In welchem Jahr wurde die Universität Siegen gegründet?',
      en: 'In which year was the University of Siegen founded?',
    },
    options: [
      { de: '1966', en: '1966' },
      { de: '1972', en: '1972' },
      { de: '1980', en: '1980' },
      { de: '1990', en: '1990' },
    ],
    correctOptionIndex: 1,
    points: 15,
  },
  {
    id: 'knowledge-mensa-operator',
    type: 'knowledge',
    poiId: 'us-mensa',
    title: { de: 'Mensa-Betreiber', en: 'Canteen operator' },
    description: {
      de: 'Wer betreibt die Mensa an der Universität Siegen?',
      en: 'Who operates the canteen at the University of Siegen?',
    },
    // Source: studierendenwerk-siegen.de/gastronomie
    question: {
      de: 'Welche Organisation betreibt die Mensa?',
      en: 'Which organisation operates the canteen?',
    },
    options: [
      { de: 'Universität Siegen', en: 'University of Siegen' },
      { de: 'Studierendenwerk Siegen', en: 'Studierendenwerk Siegen' },
      { de: 'Ein privater Caterer', en: 'A private caterer' },
    ],
    correctOptionIndex: 1,
    points: 15,
  },

  // ── Campus Tour find-place challenges ─────────────────────────────
  {
    id: 'find-campus-ar',
    type: 'find-place',
    poiId: 'campus-ar',
    title: { de: 'Campus AR finden', en: 'Find Campus AR' },
    description: {
      de: 'Geh zum Campus Adolf-Reichwein-Straße und checke dort ein, um die Challenge abzuschließen.',
      en: 'Head to Campus Adolf-Reichwein-Straße and check in there to complete the challenge.',
    },
    points: 10,
  },
  {
    id: 'find-unteres-schloss',
    type: 'find-place',
    poiId: 'us-main',
    title: { de: 'Campus Unteres Schloss finden', en: 'Find Campus Unteres Schloss' },
    description: {
      de: 'Geh zum Campus Unteres Schloss und checke dort ein, um die Challenge abzuschließen.',
      en: 'Head to Campus Unteres Schloss and check in there to complete the challenge.',
    },
    points: 10,
  },
  {
    id: 'find-campus-pb',
    type: 'find-place',
    poiId: 'campus-pb',
    title: { de: 'Campus PB finden', en: 'Find Campus PB' },
    description: {
      de: 'Geh zum Campus Paul-Bonatz-Straße und checke dort ein, um die Challenge abzuschließen.',
      en: 'Head to Campus Paul-Bonatz-Straße and check in there to complete the challenge.',
    },
    points: 10,
  },
  {
    id: 'find-artur-woll-haus',
    type: 'find-place',
    poiId: 'artur-woll-haus',
    title: { de: 'Artur-Woll-Haus finden', en: 'Find the Artur-Woll-Haus' },
    description: {
      de: 'Geh zum Artur-Woll-Haus und checke dort ein, um die Challenge abzuschließen.',
      en: 'Head to the Artur-Woll-Haus and check in there to complete the challenge.',
    },
    points: 10,
  },
  {
    id: 'find-emmy-noether',
    type: 'find-place',
    poiId: 'campus-emmy-noether',
    title: { de: 'Emmy-Noether-Campus finden', en: 'Find the Emmy Noether Campus' },
    description: {
      de: 'Geh zum Emmy-Noether-Campus und checke dort ein, um die Challenge abzuschließen.',
      en: 'Head to the Emmy Noether Campus and check in there to complete the challenge.',
    },
    points: 10,
  },
  {
    id: 'knowledge-pb-faculty',
    type: 'knowledge',
    title: { de: 'Fakultät am Campus PB', en: 'Faculty at Campus PB' },
    description: {
      de: 'Weißt du, welche Fakultät am Campus Paul-Bonatz-Straße beheimatet ist?',
      en: 'Do you know which faculty is based at Campus Paul-Bonatz-Straße?',
    },
    // Campus PB hosts parts of Faculties II and IV, so this asks for subjects.
    question: {
      de: 'Welche Fachbereiche sind am Campus PB beheimatet?',
      en: 'Which subject areas are based at Campus PB?',
    },
    options: [
      {
        de: 'Architektur, Bauingenieurwesen und Maschinenbau',
        en: 'Architecture, Civil Engineering and Mechanical Engineering',
      },
      { de: 'Wirtschaftswissenschaften', en: 'Economic Disciplines' },
      { de: 'Physik und Mathematik', en: 'Physics and Mathematics' },
    ],
    correctOptionIndex: 0,
    points: 15,
  },

  // West of the demo rallye stations, so it is the only free goal there.
  {
    id: 'find-martinikirche',
    type: 'find-place',
    poiId: 'martinikirche',
    title: { de: 'Martinikirche finden', en: 'Find the Martinikirche' },
    description: {
      de: 'Geh zur Martinikirche und checke dort ein, um die Challenge abzuschließen.',
      en: 'Head to the Martinikirche and check in there to complete the challenge.',
    },
    points: 10,
  },
  // ── Siegen City & Culture find-place challenges ───────────────────
  {
    id: 'find-nikolaikirche',
    type: 'find-place',
    poiId: 'nikolaikirche',
    title: { de: 'Nikolaikirche finden', en: 'Find the Nikolaikirche' },
    description: {
      de: 'Geh zur Nikolaikirche und checke dort ein, um die Challenge abzuschließen.',
      en: 'Head to the Nikolaikirche and check in there to complete the challenge.',
    },
    points: 10,
  },
  {
    id: 'find-oberes-schloss',
    type: 'find-place',
    poiId: 'oberes-schloss',
    title: { de: 'Oberes Schloss finden', en: 'Find the Oberes Schloss' },
    description: {
      de: 'Geh zum Oberen Schloss und checke dort ein, um die Challenge abzuschließen.',
      en: 'Head to the Oberes Schloss and check in there to complete the challenge.',
    },
    points: 10,
  },
  {
    id: 'find-city-galerie',
    type: 'find-place',
    poiId: 'city-galerie',
    title: { de: 'City-Galerie finden', en: 'Find the City-Galerie' },
    description: {
      de: 'Geh zur City-Galerie und checke dort ein, um die Challenge abzuschließen.',
      en: 'Head to the City-Galerie and check in there to complete the challenge.',
    },
    points: 10,
  },
  {
    id: 'find-kulturhaus-lyz',
    type: 'find-place',
    poiId: 'kulturhaus-lyz',
    title: { de: 'Kulturhaus Lÿz finden', en: 'Find the Kulturhaus Lÿz' },
    description: {
      de: 'Geh zum Kulturhaus Lÿz und checke dort ein, um die Challenge abzuschließen.',
      en: 'Head to the Kulturhaus Lÿz and check in there to complete the challenge.',
    },
    points: 10,
  },
  {
    id: 'find-im-tiergarten',
    type: 'find-place',
    poiId: 'im-tiergarten',
    title: { de: '"Im Tiergarten" finden', en: 'Find "Im Tiergarten"' },
    description: {
      de: 'Geh zum Naherholungsgebiet Im Tiergarten und checke dort ein, um die Challenge abzuschließen.',
      en: 'Head to the "Im Tiergarten" recreational area and check in there to complete the challenge.',
    },
    points: 10,
  },
  {
    id: 'find-fab-lab',
    type: 'find-place',
    poiId: 'fab-lab',
    title: { de: 'Fab Lab Siegen finden', en: 'Find Fab Lab Siegen' },
    description: {
      de: 'Geh zum Fab Lab Siegen und checke dort ein, um die Challenge abzuschließen.',
      en: 'Head to Fab Lab Siegen and check in there to complete the challenge.',
    },
    points: 10,
  },
  {
    id: 'knowledge-kroenchen',
    type: 'knowledge',
    title: { de: 'Krönchenstadt', en: "'Krönchenstadt'" },
    description: {
      de: "Weißt du, woher Siegens Beiname 'Krönchenstadt' kommt?",
      en: "Do you know where Siegen's nickname 'Krönchenstadt' comes from?",
    },
    // Source: de.wikipedia.org/wiki/Krönchen
    question: {
      de: "Was ist das 'Krönchen', das Siegen den Beinamen 'Krönchenstadt' gibt?",
      en: "What is the 'Krönchen' that gives Siegen its nickname 'Krönchenstadt'?",
    },
    options: [
      { de: 'Die goldene Turmspitze der Nikolaikirche', en: "The Nikolaikirche's golden steeple crown" },
      { de: 'Eine Krone im Stadtwappen', en: "A crown on the city's coat of arms" },
      { de: 'Der Turm des Oberen Schlosses', en: 'The tower of the Oberes Schloss' },
    ],
    correctOptionIndex: 0,
    points: 15,
  },

  // ── collect-figures challenge ─────────────────────────────────────
  {
    id: 'collect-siggis',
    type: 'collect-figures',
    title: { de: 'Siggi-Figuren sammeln', en: 'Collect Siggi figures' },
    description: {
      de: 'Auf dem Campus verstecken sich Siggi-Figuren. Öffne die Spielansicht, wenn Siggi in der Nähe ist, und sammle alle ein.',
      en: 'Siggi figures are hiding around campus. Open the game view when Siggi is nearby and collect them all.',
    },
    points: 25,
    targetCount: 6,
    pointsPerFigure: 5,
  },

  // ── Demo rallye "Campus Unteres Schloss" ──────────────────────────
  // Points are tuned so a new player reaches levels 2, 2, 3, 4 per station.
  {
    id: 'us-find-library',
    type: 'find-place',
    poiId: 'us-b-library',
    title: { de: 'Teilbibliothek finden', en: 'Find the branch library' },
    description: {
      de: 'Geh zum Eingang der Teilbibliothek Unteres Schloss und checke dort ein.',
      en: 'Head to the entrance of the Unteres Schloss branch library and check in there.',
    },
    points: 30,
  },
  {
    id: 'us-find-hoersaal',
    type: 'find-place',
    poiId: 'us-c',
    title: { de: 'Hörsaalzentrum finden', en: 'Find the Lecture Hall Center' },
    description: {
      de: 'Geh zum Eingang des Hörsaalzentrums (US-C) und checke dort ein.',
      en: 'Head to the entrance of the Lecture Hall Center (US-C) and check in there.',
    },
    points: 10,
  },
  {
    id: 'us-quiz-hoersaal',
    type: 'knowledge',
    poiId: 'us-c',
    title: { de: 'Hörsaalwissen', en: 'Lecture hall knowledge' },
    description: {
      de: 'Beantworte eine Frage zum Hörsaalzentrum.',
      en: 'Answer a question about the Lecture Hall Center.',
    },
    // Source: https://www.uni-siegen.de/en/location/unteres-schloss-campus-us
    question: {
      de: 'Wie viele Plätze hat der größte Hörsaal im Hörsaalzentrum (US-C 116)?',
      en: 'How many seats does the largest hall in the Lecture Hall Center (US-C 116) have?',
    },
    options: [
      { de: '199', en: '199' },
      { de: '350', en: '350' },
      { de: '599', en: '599' },
      { de: '900', en: '900' },
    ],
    correctOptionIndex: 2,
    points: 15,
  },
  {
    id: 'us-photo-mensa',
    type: 'photo',
    poiId: 'us-m-mensa',
    title: { de: 'Selfie mit Siggi', en: 'Selfie with Siggi' },
    description: {
      de: 'Mach ein Selfie mit Siggi vor der Mensa: Kamera öffnen, auf die Frontkamera wechseln und speichern.',
      en: 'Take a selfie with Siggi in front of the canteen: open the camera, switch to the front camera and save.',
    },
    points: 20,
  },
  {
    id: 'us-collect-us-d',
    type: 'collect-figures',
    title: { de: 'Siggi am US-D', en: 'Siggi at US-D' },
    description: {
      de: 'Ein Siggi versteckt sich am Gebäude US-D. Öffne die Spielansicht, wenn du dort bist, und fang ihn.',
      en: 'A Siggi is hiding at building US-D. Open the game view when you get there and catch him.',
    },
    points: 20,
    targetCount: 1,
    pointsPerFigure: 10,
    figureIds: ['siggi-us-d'],
  },
  {
    id: 'us-find-dicker-turm',
    type: 'find-place',
    poiId: 'us-dicker-turm',
    title: { de: 'Dicken Turm finden', en: 'Find the Dicker Turm' },
    description: {
      de: 'Geh zum Dicken Turm am Unteren Schloss und checke dort ein.',
      en: 'Head to the Dicker Turm at the Unteres Schloss and check in there.',
    },
    points: 10,
  },
  {
    id: 'us-photo-dicker-turm',
    type: 'photo',
    poiId: 'us-dicker-turm',
    camera: 'back',
    title: { de: 'Siggi auf dem Dicken Turm', en: 'Siggi on the Dicker Turm' },
    description: {
      de: 'Mach ein Foto mit der Rückkamera, auf dem Siggi auf dem Dicken Turm sitzt: Kamera öffnen, auf die Rückkamera wechseln, Siggi hinziehen und speichern.',
      en: 'Take a photo with the back camera that shows Siggi sitting on the Dicker Turm: open the camera, switch to the back camera, drag Siggi there and save.',
    },
    points: 20,
  },
];

/** Throws on unknown POI ids or an impossible figure target; typos fail silently otherwise. */
export function validateChallenges(c: Challenge[]) {
  const allPoiIds = new Set(campusPois.map((poi) => poi.id));
  for (const challenge of c) {
    if (challenge.type === 'collect-figures') {
      if (
        challenge.targetCount < 1 ||
        challenge.targetCount > (challenge.figureIds?.length ?? siggiFigures.length)
      ) {
        throw new Error(
          `Challenge '${challenge.id}' targetCount ${challenge.targetCount} ` +
            `is out of range for ${siggiFigures.length} figures`
        );
      }
      continue;
    }
    const { poiId } = challenge;
    if (poiId !== undefined && !allPoiIds.has(poiId)) {
      throw new Error(`Challenge '${challenge.id}' references unknown POI '${poiId}'`);
    }
  }
}

if (fieldTestStations) {
  challenges.push(...buildFieldTestChallenges(fieldTestStations));
}
