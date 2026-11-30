import type { LocalizedText } from '@/data/campus-pois';
import { challenges } from '@/data/challenges';
import { siggiFigures } from '@/data/siggi-figures';

export interface Badge {
  id: string;
  icon: string;
  title: LocalizedText;
  description: LocalizedText;
  earned: boolean;
}

export type BadgeState = {
  completedChallengeIds: string[];
  completedRallyes: string[];
  /** Subset of completedRallyes. */
  completedGroupRallyes: string[];
  points: number;
  collectedFigureIds: string[];
};

interface BadgeDef {
  id: string;
  icon: string;
  title: LocalizedText;
  description: LocalizedText;
  check: (state: BadgeState) => boolean;
}

const ONBOARDING_RALLYE_ID = 'onboarding-tour';
const CITY_RALLYE_ID = 'siegen-city-culture';
const POINT_COLLECTOR_TARGET = 500;

const findPlaceIds = challenges
  .filter((c) => c.type === 'find-place')
  .map((c) => c.id);

const knowledgeIds = challenges
  .filter((c) => c.type === 'knowledge')
  .map((c) => c.id);

const allChallengeIds = challenges.map((c) => c.id);

const figureIds = siggiFigures.map((f) => f.id);

const BADGE_DEFS: BadgeDef[] = [
  {
    id: 'first-challenge',
    icon: '🏅',
    title: { de: 'Erste Challenge', en: 'First Challenge' },
    description: {
      de: 'Schließe deine erste Challenge ab.',
      en: 'Complete your first challenge.',
    },
    check: (s) => s.completedChallengeIds.length >= 1,
  },
  {
    id: 'explorer',
    icon: '🗺️',
    title: { de: 'Entdecker', en: 'Explorer' },
    description: {
      de: 'Finde alle Orte auf dem Campus.',
      en: 'Find all places on campus.',
    },
    check: (s) => findPlaceIds.every((fp) => s.completedChallengeIds.includes(fp)),
  },
  {
    id: 'quiz-master',
    icon: '📚',
    title: { de: 'Quiz-Meister', en: 'Quiz Master' },
    description: {
      de: 'Beantworte mindestens 2 Wissens-Challenges richtig.',
      en: 'Answer at least 2 knowledge challenges correctly.',
    },
    check: (s) => knowledgeIds.filter((k) => s.completedChallengeIds.includes(k)).length >= 2,
  },
  {
    id: 'scholar',
    icon: '🧠',
    title: { de: 'Gelehrter', en: 'Scholar' },
    description: {
      de: 'Beantworte alle Wissens-Challenges richtig.',
      en: 'Answer all knowledge challenges correctly.',
    },
    check: (s) => knowledgeIds.every((k) => s.completedChallengeIds.includes(k)),
  },
  {
    id: 'completionist',
    icon: '⭐',
    title: { de: 'Perfektionist', en: 'Completionist' },
    description: {
      de: 'Schließe alle Challenges ab.',
      en: 'Complete all challenges.',
    },
    check: (s) => allChallengeIds.every((a) => s.completedChallengeIds.includes(a)),
  },
  {
    id: 'first-rallye',
    icon: '🧭',
    title: { de: 'Erste Tour', en: 'First Tour' },
    description: {
      de: 'Schließe deine erste Rallye ab.',
      en: 'Complete your first rallye.',
    },
    check: (s) => s.completedRallyes.length >= 1,
  },
  {
    id: 'onboarding-done',
    icon: '🎓',
    title: { de: 'Angekommen', en: 'Settled In' },
    description: {
      de: 'Schließe die Onboarding-Tour ab.',
      en: 'Complete the onboarding tour.',
    },
    check: (s) => s.completedRallyes.includes(ONBOARDING_RALLYE_ID),
  },
  {
    id: 'teamplayer',
    icon: '🤝',
    title: { de: 'Teamplayer', en: 'Team Player' },
    description: {
      de: 'Schließe eine Rallye im Gruppenmodus ab.',
      en: 'Complete a rallye in group mode.',
    },
    check: (s) => s.completedGroupRallyes.length >= 1,
  },
  {
    id: 'city-explorer',
    icon: '🏰',
    title: { de: 'Stadtentdecker', en: 'City Explorer' },
    description: {
      de: 'Schließe die Tour durch Siegens Stadt und Kultur ab.',
      en: "Complete the tour through Siegen's city and culture.",
    },
    check: (s) => s.completedRallyes.includes(CITY_RALLYE_ID),
  },
  {
    id: 'point-collector',
    icon: '⚡',
    title: { de: 'Punktesammler', en: 'Point Collector' },
    description: {
      de: `Sammle ${POINT_COLLECTOR_TARGET} Punkte.`,
      en: `Collect ${POINT_COLLECTOR_TARGET} points.`,
    },
    check: (s) => s.points >= POINT_COLLECTOR_TARGET,
  },
  {
    id: 'siggi-collector',
    icon: '🧩',
    title: { de: 'Siggi-Sammler', en: 'Siggi Collector' },
    description: {
      de: 'Sammle alle Siggi-Figuren auf dem Campus.',
      en: 'Collect all Siggi figures on campus.',
    },
    check: (s) => figureIds.every((id) => s.collectedFigureIds.includes(id)),
  },
];

export function computeBadges(state: BadgeState): Badge[] {
  return BADGE_DEFS.map((def) => ({
    id: def.id,
    icon: def.icon,
    title: def.title,
    description: def.description,
    earned: def.check(state),
  }));
}

export interface BadgeProgress {
  done: number;
  total: number;
  requirementText: LocalizedText;
}

/** Must mirror each BADGE_DEFS entry's `check`. */
export function badgeProgress(badgeId: string, state: BadgeState): BadgeProgress {
  const done = (ids: string[]) =>
    ids.filter((id) => state.completedChallengeIds.includes(id)).length;

  switch (badgeId) {
    case 'first-challenge':
      return {
        done: Math.min(state.completedChallengeIds.length, 1),
        total: 1,
        requirementText: {
          de: 'Schließe eine beliebige Challenge ab.',
          en: 'Complete any one challenge.',
        },
      };
    case 'explorer':
      return {
        done: done(findPlaceIds),
        total: findPlaceIds.length,
        requirementText: {
          de: 'Finde alle ortsbasierten Challenges.',
          en: 'Find all place-based challenges.',
        },
      };
    case 'quiz-master':
      return {
        done: Math.min(done(knowledgeIds), 2),
        total: 2,
        requirementText: {
          de: 'Beantworte mindestens 2 Wissens-Challenges richtig.',
          en: 'Answer at least 2 knowledge challenges correctly.',
        },
      };
    case 'scholar':
      return {
        done: done(knowledgeIds),
        total: knowledgeIds.length,
        requirementText: {
          de: 'Beantworte alle Wissens-Challenges richtig.',
          en: 'Answer all knowledge challenges correctly.',
        },
      };
    case 'completionist':
      return {
        done: done(allChallengeIds),
        total: allChallengeIds.length,
        requirementText: {
          de: 'Schließe alle Challenges ab.',
          en: 'Complete all challenges.',
        },
      };
    case 'first-rallye':
      return {
        done: Math.min(state.completedRallyes.length, 1),
        total: 1,
        requirementText: {
          de: 'Schließe eine beliebige Rallye ab.',
          en: 'Complete any one rallye.',
        },
      };
    case 'onboarding-done':
      return {
        done: state.completedRallyes.includes(ONBOARDING_RALLYE_ID) ? 1 : 0,
        total: 1,
        requirementText: {
          de: 'Schließe die Onboarding-Tour ab.',
          en: 'Complete the onboarding tour.',
        },
      };
    case 'teamplayer':
      return {
        done: Math.min(state.completedGroupRallyes.length, 1),
        total: 1,
        requirementText: {
          de: 'Schließe eine Rallye im Gruppenmodus ab.',
          en: 'Complete a rallye in group mode.',
        },
      };
    case 'city-explorer':
      return {
        done: state.completedRallyes.includes(CITY_RALLYE_ID) ? 1 : 0,
        total: 1,
        requirementText: {
          de: 'Schließe die Tour durch Siegens Stadt und Kultur ab.',
          en: "Complete the tour through Siegen's city and culture.",
        },
      };
    case 'point-collector':
      return {
        done: Math.min(state.points, POINT_COLLECTOR_TARGET),
        total: POINT_COLLECTOR_TARGET,
        requirementText: {
          de: `Sammle ${POINT_COLLECTOR_TARGET} Punkte.`,
          en: `Collect ${POINT_COLLECTOR_TARGET} points.`,
        },
      };
    case 'siggi-collector':
      return {
        done: figureIds.filter((id) => state.collectedFigureIds.includes(id)).length,
        total: figureIds.length,
        requirementText: {
          de: 'Sammle alle Siggi-Figuren.',
          en: 'Collect all Siggi figures.',
        },
      };
    default:
      return { done: 0, total: 0, requirementText: { de: '', en: '' } };
  }
}
