import { challenges, type Challenge, type CollectFiguresChallenge } from '@/data/challenges';
import type { Rallye } from '@/data/rallyes';
import { siggiFigures } from '@/data/siggi-figures';
import { collectChallengeProgress, collectedForChallenge } from '@/modules/siggi/figures';

export type RallyeProgress = { completed: number; total: number };

export function rallyeProgress(
  rallye: Rallye,
  isCompleted: (challengeId: string) => boolean
): RallyeProgress {
  return {
    completed: rallye.challengeIds.filter((id) => isCompleted(id)).length,
    total: rallye.challengeIds.length,
  };
}

// The store auto-accepts this step; steps completed earlier are skipped.
export function currentRallyeStepId(
  rallye: Rallye,
  isCompleted: (challengeId: string) => boolean
): string | undefined {
  return rallye.challengeIds.find((id) => !isCompleted(id));
}

// Enforces the step order for every entry point in one place. Collect-figures
// steps are never locked (collectStepToCatchUp completes them later).
export function isLockedByRallye(
  challengeId: string,
  activeRallye: Rallye | null | undefined,
  isCompleted: (challengeId: string) => boolean,
  source: Challenge[] = challenges
): boolean {
  if (!activeRallye || !activeRallye.challengeIds.includes(challengeId)) return false;
  if (isCompleted(challengeId)) return false;
  if (source.find((c) => c.id === challengeId)?.type === 'collect-figures') return false;
  return currentRallyeStepId(activeRallye, isCompleted) !== challengeId;
}

// A current collect step whose target was met early. Completion normally fires
// only on a catch, so without this the rallye would stall.
export function collectStepToCatchUp(
  activeRallye: Rallye | null | undefined,
  isCompleted: (challengeId: string) => boolean,
  collectedIds: readonly string[],
  source: Challenge[] = challenges
): CollectFiguresChallenge | undefined {
  if (!activeRallye) return undefined;
  const stepId = currentRallyeStepId(activeRallye, isCompleted);
  const step = source.find((c) => c.id === stepId);
  if (step?.type !== 'collect-figures') return undefined;
  return collectChallengeProgress(collectedForChallenge(step, collectedIds), step).isComplete
    ? step
    : undefined;
}

// After finishing at a place: the current step, if it waits elsewhere.
// `placeId` is a POI id, or a figure id for a collect step's figure zone.
export function nextStationAfter(
  rallye: Rallye | null | undefined,
  placeId: string,
  isCompleted: (challengeId: string) => boolean,
  source: Challenge[] = challenges
): Challenge | undefined {
  if (!rallye) return undefined;
  const isFigure = siggiFigures.some((f) => f.id === placeId);
  const hostsDoneStep = rallye.challengeIds.some((id) => {
    const step = source.find((c) => c.id === id);
    if (!step || !isCompleted(id)) return false;
    if (step.type === 'collect-figures') {
      return isFigure && (!step.figureIds || step.figureIds.includes(placeId));
    }
    return step.poiId === placeId;
  });
  if (!hostsDoneStep) return undefined;
  const current = source.find((c) => c.id === currentRallyeStepId(rallye, isCompleted));
  return current && current.poiId !== placeId ? current : undefined;
}
