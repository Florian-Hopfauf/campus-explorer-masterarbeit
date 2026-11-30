import { challenges, type Challenge, type KnowledgeChallenge } from '@/data/challenges';

// The unanswered knowledge challenge at a place, shown on the arrival card.
export function openKnowledgeChallengeForPoi(
  poiId: string,
  isCompleted: (challengeId: string) => boolean,
  source: Challenge[] = challenges
): KnowledgeChallenge | undefined {
  return source.find(
    (c): c is KnowledgeChallenge =>
      c.type === 'knowledge' &&
      // Guard the field itself: without it, calling with an undefined poiId
      // would match every placeless question.
      c.poiId !== undefined &&
      c.poiId === poiId &&
      !isCompleted(c.id)
  );
}
