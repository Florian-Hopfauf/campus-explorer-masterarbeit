import type { Challenge } from '@/data/challenges';
import { openKnowledgeChallengeForPoi } from '@/modules/challenges/poi-quiz';

const quiz = (id: string, poiId?: string): Challenge =>
  ({
    id,
    type: 'knowledge',
    poiId,
    title: { de: '', en: '' },
    description: { de: '', en: '' },
    question: { de: '', en: '' },
    options: [{ de: 'a', en: 'a' }],
    correctOptionIndex: 0,
    points: 15,
  }) as Challenge;

const findPlace = (id: string, poiId: string): Challenge =>
  ({
    id,
    type: 'find-place',
    poiId,
    title: { de: '', en: '' },
    description: { de: '', en: '' },
    points: 10,
  }) as Challenge;

const source: Challenge[] = [
  findPlace('find-library', 'us-library'),
  quiz('knowledge-library', 'us-library'),
  quiz('knowledge-placeless'),
];

const none = () => false;

it('finds the open knowledge challenge linked to the poi', () => {
  expect(openKnowledgeChallengeForPoi('us-library', none, source)?.id).toBe('knowledge-library');
});

it('ignores a find-place challenge at the same poi', () => {
  // find-library also carries poiId 'us-library'; only the quiz may match.
  expect(openKnowledgeChallengeForPoi('us-library', none, source)?.type).toBe('knowledge');
});

it('returns nothing once the question is answered', () => {
  const answered = (id: string) => id === 'knowledge-library';
  expect(openKnowledgeChallengeForPoi('us-library', answered, source)).toBeUndefined();
});

it('returns nothing for a poi without a linked question', () => {
  expect(openKnowledgeChallengeForPoi('us-mensa', none, source)).toBeUndefined();
});

it('never matches a placeless knowledge challenge', () => {
  // knowledge-placeless has no poiId, so it stays on the challenge screen only.
  expect(openKnowledgeChallengeForPoi('', none, source)).toBeUndefined();
  expect(openKnowledgeChallengeForPoi(undefined as unknown as string, none, source)).toBeUndefined();
});
