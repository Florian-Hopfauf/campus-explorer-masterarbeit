import { challenges } from '@/data/challenges';
import { siggiFigures } from '@/data/siggi-figures';
import { badgeProgress, computeBadges, type BadgeState } from '@/modules/profile/badges';

const EMPTY: BadgeState = {
  completedChallengeIds: [],
  completedRallyes: [],
  completedGroupRallyes: [],
  points: 0,
  collectedFigureIds: [],
};

const state = (overrides: Partial<BadgeState> = {}): BadgeState => ({ ...EMPTY, ...overrides });

const earnedIds = (s: BadgeState) =>
  computeBadges(s)
    .filter((b) => b.earned)
    .map((b) => b.id);

const knowledgeIds = challenges.filter((c) => c.type === 'knowledge').map((c) => c.id);
const findPlaceIds = challenges.filter((c) => c.type === 'find-place').map((c) => c.id);
const allIds = challenges.map((c) => c.id);

describe('computeBadges — nothing done yet', () => {
  it('returns every badge, none earned', () => {
    const badges = computeBadges(EMPTY);
    expect(badges).toHaveLength(11);
    expect(badges.every((b) => !b.earned)).toBe(true);
  });

  it('gives every badge a stable id, icon and both languages', () => {
    for (const badge of computeBadges(EMPTY)) {
      expect(badge.id).toBeTruthy();
      expect(badge.icon).toBeTruthy();
      expect(badge.title.de).toBeTruthy();
      expect(badge.title.en).toBeTruthy();
      expect(badge.description.de).toBeTruthy();
      expect(badge.description.en).toBeTruthy();
    }
  });
});

describe('computeBadges — challenge badges', () => {
  it('awards first-challenge for any single completion', () => {
    expect(earnedIds(state({ completedChallengeIds: [allIds[0]] }))).toContain('first-challenge');
  });

  it('awards explorer only once every find-place challenge is done', () => {
    expect(earnedIds(state({ completedChallengeIds: findPlaceIds.slice(0, -1) }))).not.toContain(
      'explorer'
    );
    expect(earnedIds(state({ completedChallengeIds: findPlaceIds }))).toContain('explorer');
  });

  it('awards quiz-master at two knowledge challenges, scholar at all of them', () => {
    const two = earnedIds(state({ completedChallengeIds: knowledgeIds.slice(0, 2) }));
    expect(two).toContain('quiz-master');
    expect(two).not.toContain('scholar');
    expect(earnedIds(state({ completedChallengeIds: knowledgeIds }))).toContain('scholar');
  });

  it('awards completionist only for every challenge', () => {
    expect(earnedIds(state({ completedChallengeIds: allIds }))).toContain('completionist');
  });
});

describe('computeBadges — rallye, group and point badges', () => {
  it('awards first-rallye for any completed rallye', () => {
    expect(earnedIds(state({ completedRallyes: ['cafeteria-crawl'] }))).toContain('first-rallye');
  });

  it('awards onboarding-done only for the onboarding tour', () => {
    expect(earnedIds(state({ completedRallyes: ['cafeteria-crawl'] }))).not.toContain(
      'onboarding-done'
    );
    expect(earnedIds(state({ completedRallyes: ['onboarding-tour'] }))).toContain(
      'onboarding-done'
    );
  });

  it('awards teamplayer only for a rallye finished in group mode', () => {
    // Same rallye, solo: no teamplayer.
    expect(earnedIds(state({ completedRallyes: ['onboarding-tour'] }))).not.toContain('teamplayer');
    expect(
      earnedIds(
        state({ completedRallyes: ['onboarding-tour'], completedGroupRallyes: ['onboarding-tour'] })
      )
    ).toContain('teamplayer');
  });

  it('awards city-explorer for the city tour', () => {
    expect(earnedIds(state({ completedRallyes: ['siegen-city-culture'] }))).toContain(
      'city-explorer'
    );
  });

  it('awards point-collector at 500 points, not at 499', () => {
    expect(earnedIds(state({ points: 499 }))).not.toContain('point-collector');
    expect(earnedIds(state({ points: 500 }))).toContain('point-collector');
  });
});

describe('badgeProgress', () => {
  it('mirrors each badge check with a done/total and a requirement in both languages', () => {
    // No silent default fallthrough.
    for (const badge of computeBadges(EMPTY)) {
      const progress = badgeProgress(badge.id, EMPTY);
      expect(progress.total).toBeGreaterThan(0);
      expect(progress.done).toBe(0);
      expect(progress.requirementText.de).toBeTruthy();
      expect(progress.requirementText.en).toBeTruthy();
    }
  });

  it('reports done === total exactly when the badge is earned', () => {
    const full: BadgeState = {
      completedChallengeIds: allIds,
      completedRallyes: ['onboarding-tour', 'siegen-city-culture'],
      completedGroupRallyes: ['onboarding-tour'],
      points: 500,
      collectedFigureIds: siggiFigures.map((f) => f.id),
    };
    for (const badge of computeBadges(full)) {
      expect(badge.earned).toBe(true);
      const progress = badgeProgress(badge.id, full);
      expect(progress.done).toBe(progress.total);
    }
  });

  it('caps point-collector progress at the target', () => {
    expect(badgeProgress('point-collector', state({ points: 900 }))).toMatchObject({
      done: 500,
      total: 500,
    });
  });

  it('returns an empty progress for an unknown badge id', () => {
    expect(badgeProgress('nope', EMPTY)).toEqual({
      done: 0,
      total: 0,
      requirementText: { de: '', en: '' },
    });
  });
});

describe('siggi-collector', () => {
  it('is not earned with a partial collection', () => {
    const badges = computeBadges({
      completedChallengeIds: [],
      completedRallyes: [],
      completedGroupRallyes: [],
      points: 0,
      collectedFigureIds: [siggiFigures[0].id],
    });
    expect(badges.find((b) => b.id === 'siggi-collector')?.earned).toBe(false);
  });

  it('is earned once every figure is collected', () => {
    const badges = computeBadges({
      completedChallengeIds: [],
      completedRallyes: [],
      completedGroupRallyes: [],
      points: 0,
      collectedFigureIds: siggiFigures.map((f) => f.id),
    });
    expect(badges.find((b) => b.id === 'siggi-collector')?.earned).toBe(true);
  });

  it('reports collection progress', () => {
    const progress = badgeProgress('siggi-collector', {
      completedChallengeIds: [],
      completedRallyes: [],
      completedGroupRallyes: [],
      points: 0,
      collectedFigureIds: [siggiFigures[0].id, siggiFigures[1].id],
    });
    expect(progress.done).toBe(2);
    expect(progress.total).toBe(siggiFigures.length);
  });
});
