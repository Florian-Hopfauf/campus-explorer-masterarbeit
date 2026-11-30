import type { Challenge } from '@/data/challenges';

const MAX_CHALLENGE_RESULTS = 4;

// Case-insensitive substring match on localized title and description, like filterPois.
export function filterChallenges(
  challenges: Challenge[],
  query: string,
  lang: 'de' | 'en',
  limit: number = MAX_CHALLENGE_RESULTS
): Challenge[] {
  const q = query.trim().toLowerCase();
  if (q.length === 0) {
    return [];
  }
  return challenges
    .filter(
      (challenge) =>
        challenge.title[lang].toLowerCase().includes(q) ||
        challenge.description[lang].toLowerCase().includes(q)
    )
    .slice(0, limit);
}
