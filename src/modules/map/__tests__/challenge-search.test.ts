import type { Challenge } from '@/data/challenges';
import { filterChallenges } from '@/modules/map/challenge-search';

const challenge = (id: string, de: string, en: string, descEn = 'x'): Challenge =>
  ({
    id,
    type: 'find-place',
    poiId: 'p',
    title: { de, en },
    description: { de: 'y', en: descEn },
    points: 10,
  }) as Challenge;

const source: Challenge[] = [
  challenge('find-mensa', 'Mensa finden', 'Find the canteen'),
  challenge('find-library', 'Bibliothek finden', 'Find the library', 'Books live here'),
  challenge('find-service', 'Service finden', 'Find the service desk'),
];

it('is empty for a blank query — an idle search shows no results', () => {
  expect(filterChallenges(source, '', 'en')).toEqual([]);
  expect(filterChallenges(source, '   ', 'en')).toEqual([]);
});

it('matches the title case-insensitively in the active language', () => {
  expect(filterChallenges(source, 'canteen', 'en').map((c) => c.id)).toEqual(['find-mensa']);
  expect(filterChallenges(source, 'CANTEEN', 'en').map((c) => c.id)).toEqual(['find-mensa']);
});

it('matches the description too', () => {
  expect(filterChallenges(source, 'books', 'en').map((c) => c.id)).toEqual(['find-library']);
});

it('searches the active language, not the other one', () => {
  // "Bibliothek" only exists in the German title.
  expect(filterChallenges(source, 'Bibliothek', 'en')).toEqual([]);
  expect(filterChallenges(source, 'Bibliothek', 'de').map((c) => c.id)).toEqual(['find-library']);
});

it('caps the result count', () => {
  expect(filterChallenges(source, 'find', 'en', 2)).toHaveLength(2);
});
