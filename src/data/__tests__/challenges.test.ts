import { campusPois } from '../campus-pois';
import { challenges, validateChallenges, type FindPlaceChallenge } from '../challenges';
import { siggiFigures } from '@/data/siggi-figures';

const byId = (id: string) => challenges.find((c) => c.id === id);

const quizPoiOf = (id: string) => {
  const challenge = byId(id);
  return challenge && challenge.type === 'knowledge' ? challenge.poiId : undefined;
};

describe('Challenge Data', () => {
  it('references only POIs that exist', () => {
    expect(() => validateChallenges(challenges)).not.toThrow();
  });

  it('rejects an unknown POI reference', () => {
    // The validator has to actually fail, otherwise the test above proves nothing.
    expect(() =>
      validateChallenges([
        {
          id: 'broken',
          type: 'find-place',
          poiId: 'does-not-exist',
          title: { de: 'x', en: 'x' },
          description: { de: 'x', en: 'x' },
          points: 10,
        },
      ])
    ).toThrow(/does-not-exist/);
  });

  it('rejects a photo challenge on an unknown POI', () => {
    expect(() =>
      validateChallenges([
        {
          id: 'photo-broken',
          type: 'photo',
          poiId: 'does-not-exist',
          title: { de: 'x', en: 'x' },
          description: { de: 'x', en: 'x' },
          points: 10,
        },
      ])
    ).toThrow(/does-not-exist/);
  });

  // An unanswerable quiz or one without a real choice would be a dead end.
  it('gives every quiz at least two options and a valid correct index', () => {
    const quizzes = challenges.filter((c) => c.type === 'knowledge');
    expect(quizzes.length).toBeGreaterThan(0);
    for (const quiz of quizzes) {
      expect(quiz.options.length).toBeGreaterThanOrEqual(2);
      expect(Number.isInteger(quiz.correctOptionIndex)).toBe(true);
      expect(quiz.correctOptionIndex).toBeGreaterThanOrEqual(0);
      expect(quiz.correctOptionIndex).toBeLessThan(quiz.options.length);
    }
  });

  it('has unique IDs', () => {
    const ids = challenges.map((c) => c.id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it('has bilingual content', () => {
    for (const challenge of challenges) {
      expect(challenge.title.de).toBeTruthy();
      expect(challenge.title.en).toBeTruthy();
      expect(challenge.description.de).toBeTruthy();
      expect(challenge.description.en).toBeTruthy();
    }
  });

  it('links the library and mensa questions to their POIs', () => {
    expect(quizPoiOf('knowledge-library-floors')).toBe('us-library');
    expect(quizPoiOf('knowledge-mensa-operator')).toBe('us-mensa');
  });

  it('leaves the founding-year question placeless — no location owns it', () => {
    expect(quizPoiOf('knowledge-uni-founding')).toBeUndefined();
  });

  it('keeps every quiz POI link pointing at a real POI', () => {
    const poiIds = new Set(campusPois.map((p) => p.id));
    for (const challenge of challenges) {
      if (challenge.type === 'knowledge' && challenge.poiId) {
        expect(poiIds.has(challenge.poiId)).toBe(true);
      }
    }
  });

  it('gives every find-place challenge a consistent timer variant', () => {
    for (const challenge of challenges) {
      if (challenge.type !== 'find-place') continue;
      const hasSeconds = challenge.timerSeconds !== undefined;
      const hasBonus = challenge.timerBonusPoints !== undefined;
      expect(hasSeconds).toBe(hasBonus);
      if (hasSeconds) {
        expect(challenge.timerSeconds).toBeGreaterThan(0);
        expect(challenge.timerBonusPoints).toBeGreaterThan(0);
      }
    }
  });

  it('offers the timer variant on find-library, find-mensa, and find-service', () => {
    const byId = (id: string) => challenges.find((c) => c.id === id);
    for (const id of ['find-library', 'find-mensa', 'find-service']) {
      const challenge = byId(id) as FindPlaceChallenge;
      expect(challenge?.timerSeconds).toBe(900);
      expect(challenge?.timerBonusPoints).toBe(5);
    }
  });

  it('leaves other find-place challenges without a timer variant', () => {
    const byId = (id: string) => challenges.find((c) => c.id === id);
    expect((byId('find-campus-ar') as FindPlaceChallenge)?.timerSeconds).toBeUndefined();
  });

  it('contains the collect-siggis challenge matching the figure count', () => {
    const collect = challenges.find((c) => c.type === 'collect-figures');
    expect(collect).toBeDefined();
    expect(collect!.type === 'collect-figures' && collect!.targetCount).toBe(
      siggiFigures.length
    );
  });

  it('rejects a collect challenge whose targetCount exceeds the figure count', () => {
    expect(() =>
      validateChallenges([
        {
          id: 'collect-too-many',
          type: 'collect-figures',
          title: { de: 'x', en: 'x' },
          description: { de: 'x', en: 'x' },
          points: 1,
          targetCount: siggiFigures.length + 1,
          pointsPerFigure: 1,
        },
      ])
    ).toThrow(/targetCount/);
  });
});
