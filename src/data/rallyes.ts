import type { LocalizedText } from './campus-pois';
import { challenges } from './challenges';
import { buildFieldTestRallye, fieldTestStations } from './field-test-data';

export interface Rallye {
  id: string;
  title: LocalizedText;
  description: LocalizedText;
  /** In play order. */
  challengeIds: string[];
  /** Bonus on completing the whole rallye. */
  rewardPoints: number;
  isGroupAllowed?: boolean;
}

export const rallyes: Rallye[] = [
  {
    id: 'unteres-schloss-tour', // demo rallye with real stations, listed first
    title: {
      de: 'Campus Unteres Schloss',
      en: 'Unteres Schloss Campus',
    },
    description: {
      de: 'Einmal rund ums Untere Schloss: Bibliothek, Hörsaalzentrum, Mensa, US-D und zum Abschluss der Dicke Turm.',
      en: 'A loop around the Unteres Schloss: library, Lecture Hall Center, canteen, US-D and finally the Dicker Turm.',
    },
    challengeIds: [
      'us-find-library',
      'us-find-hoersaal',
      'us-quiz-hoersaal',
      'us-photo-mensa',
      'us-collect-us-d',
      'us-find-dicker-turm',
      'us-photo-dicker-turm',
    ],
    rewardPoints: 50,
    isGroupAllowed: true,
  },
  {
    id: 'onboarding-tour', // keep id/title stable, profile-screen.test.tsx asserts them
    title: {
      de: 'Onboarding-Tour',
      en: 'Onboarding Tour',
    },
    description: {
      de: 'Deine erste Woche an der Uni: vom Campus AR über die Mensa bis zur Bibliothek.',
      en: 'Your first week at university: from Campus AR to the Mensa and the library.',
    },
    challengeIds: [
      'find-campus-ar',
      'find-mensa',
      'find-library',
      'knowledge-library-floors',
    ],
    rewardPoints: 100,
    isGroupAllowed: true,
  },
  {
    id: 'campus-tour',
    title: {
      de: 'Campus-Tour',
      en: 'Campus Tour',
    },
    description: {
      de: 'Die Universität Siegen verteilt sich auf mehrere Standorte — entdecke sie alle, vom Haardter Berg bis zum Unteren Schloss.',
      en: "The University of Siegen spans several campuses — discover them all, from the Haardter Berg to the Unteres Schloss.",
    },
    challengeIds: [
      'find-campus-ar',
      'find-unteres-schloss',
      'find-service',
      'find-campus-pb',
      'find-artur-woll-haus',
      'find-emmy-noether',
      'knowledge-pb-faculty',
    ],
    rewardPoints: 110,
    isGroupAllowed: true,
  },
  {
    id: 'siegen-city-culture',
    title: {
      de: 'Siegen: Stadt & Kultur',
      en: 'Siegen City & Culture',
    },
    description: {
      de: 'Siegen ist mehr als der Campus: Wahrzeichen, Kultur und Erholung mitten in der Stadt.',
      en: 'Siegen is more than campus: landmarks, culture and recreation right in the city.',
    },
    challengeIds: [
      'find-nikolaikirche',
      'find-oberes-schloss',
      'find-city-galerie',
      'find-kulturhaus-lyz',
      'find-im-tiergarten',
      'find-fab-lab',
      'knowledge-kroenchen',
    ],
    rewardPoints: 130,
  },
  {
    id: 'cafeteria-crawl',
    title: {
      de: 'Cafeteria-Crawl',
      en: 'Cafeteria Crawl',
    },
    description: {
      de: 'Ein kulinarischer Rundgang über den Campus – finde alle Essensangebote.',
      en: 'A culinary tour across the campus – find all the food options.',
    },
    challengeIds: [
      'find-mensa',
    ],
    rewardPoints: 50,
  },
  {
    id: 'library-explorer',
    title: {
      de: 'Bib-Entdecker',
      en: 'Library Explorer',
    },
    description: {
      de: 'Finde alle Lernorte und Bibliothekszweigstellen auf dem Campus.',
      en: 'Find all study areas and library branches on campus.',
    },
    challengeIds: [
      'find-library',
      'knowledge-library-floors',
    ],
    rewardPoints: 60,
  },
];

/** Throws if a rallye references an unknown challenge id. */
export function validateRallyes(r: Rallye[]) {
  const allChallengeIds = new Set(challenges.map((c) => c.id));
  for (const rallye of r) {
    for (const cid of rallye.challengeIds) {
      if (!allChallengeIds.has(cid)) {
        throw new Error(`Rallye '${rallye.id}' references unknown challenge '${cid}'`);
      }
    }
  }
}

const fieldTestRallye = fieldTestStations ? buildFieldTestRallye(fieldTestStations) : null;
if (fieldTestRallye) {
  rallyes.push(fieldTestRallye);
}
