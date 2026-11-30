import type { Challenge } from '@/data/challenges';
import { campusPois } from '@/data/campus-pois';

// During a rallye Siggi names only the task, so the bubble reads at a glance.

export type SiggiTask = {
  key: string;
  params?: Record<string, string | number>;
};

function placeName(poiId: string | undefined): string | undefined {
  return poiId ? campusPois.find((p) => p.id === poiId)?.name : undefined;
}

export function siggiTask(challenge: Challenge): SiggiTask {
  switch (challenge.type) {
    case 'find-place': {
      const place = placeName(challenge.poiId);
      return place
        ? { key: 'home.siggiTask.findPlace', params: { place } }
        : { key: 'home.siggiTask.findPlaceGeneric' };
    }
    case 'photo': {
      const place = placeName(challenge.poiId);
      return place
        ? { key: 'home.siggiTask.photo', params: { place } }
        : { key: 'home.siggiTask.photoGeneric' };
    }
    case 'knowledge': {
      const place = placeName(challenge.poiId);
      return place
        ? { key: 'home.siggiTask.quiz', params: { place } }
        : { key: 'home.siggiTask.quizGeneric' };
    }
    case 'collect-figures':
      return { key: 'home.siggiTask.catchSiggi' };
  }
}
