import { checkAnswer, type QuizResult } from '@/modules/challenges/quiz-answer';
import type { KnowledgeChallenge } from '@/data/challenges';
import { challenges } from '@/data/challenges';

const knowledgeChallenges = challenges.filter(
  (c): c is KnowledgeChallenge => c.type === 'knowledge'
);

const sampleChallenge: KnowledgeChallenge = {
  id: 'test-quiz',
  type: 'knowledge',
  title: { de: 'Test', en: 'Test' },
  description: { de: 'Test', en: 'Test' },
  question: { de: 'Frage?', en: 'Question?' },
  options: [
    { de: 'A', en: 'A' },
    { de: 'B', en: 'B' },
    { de: 'C', en: 'C' },
  ],
  correctOptionIndex: 1,
  points: 10,
};

describe('knowledge challenge data integrity', () => {
  it('has at least one knowledge challenge', () => {
    expect(knowledgeChallenges.length).toBeGreaterThanOrEqual(1);
  });

  it('has unique ids that do not collide with find-place challenges', () => {
    const allIds = challenges.map((c) => c.id);
    expect(new Set(allIds).size).toBe(allIds.length);
  });

  it('has bilingual question and options for every knowledge challenge', () => {
    for (const c of knowledgeChallenges) {
      expect(c.question.de.length).toBeGreaterThan(0);
      expect(c.question.en.length).toBeGreaterThan(0);
      expect(c.options.length).toBeGreaterThanOrEqual(2);
      for (const opt of c.options) {
        expect(opt.de.length).toBeGreaterThan(0);
        expect(opt.en.length).toBeGreaterThan(0);
      }
    }
  });

  it('has a valid correctOptionIndex within the options range', () => {
    for (const c of knowledgeChallenges) {
      expect(c.correctOptionIndex).toBeGreaterThanOrEqual(0);
      expect(c.correctOptionIndex).toBeLessThan(c.options.length);
    }
  });

  it('awards more than 0 points', () => {
    for (const c of knowledgeChallenges) {
      expect(c.points).toBeGreaterThan(0);
    }
  });
});

describe('checkAnswer', () => {
  it('returns true for the correct option', () => {
    expect(checkAnswer(sampleChallenge, 1)).toBe(true);
  });

  it('returns false for a wrong option', () => {
    expect(checkAnswer(sampleChallenge, 0)).toBe(false);
    expect(checkAnswer(sampleChallenge, 2)).toBe(false);
  });
});
