import { challenges, type Challenge } from '@/data/challenges';
import { siggiTask } from '@/modules/siggi/siggi-task';

function byId(id: string): Challenge {
  const c = challenges.find((x) => x.id === id);
  if (!c) throw new Error(id);
  return c;
}

test('find-place names only the place', () => {
  expect(siggiTask(byId('find-library'))).toEqual({
    key: 'home.siggiTask.findPlace',
    params: { place: 'Universitätsbibliothek' },
  });
});

test('a knowledge question tied to a place names that place', () => {
  expect(siggiTask(byId('knowledge-library-floors'))).toEqual({
    key: 'home.siggiTask.quiz',
    params: { place: 'Universitätsbibliothek' },
  });
});

test('collect-figures asks to catch a Siggi', () => {
  expect(siggiTask(byId('collect-siggis'))).toEqual({ key: 'home.siggiTask.catchSiggi' });
});

test('photo names the place; unknown places fall back to the generic wording', () => {
  const photo: Challenge = {
    id: 'p',
    type: 'photo',
    poiId: 'us-library',
    title: { de: '', en: '' },
    description: { de: '', en: '' },
    points: 0,
  };
  expect(siggiTask(photo)).toEqual({
    key: 'home.siggiTask.photo',
    params: { place: 'Universitätsbibliothek' },
  });
  expect(siggiTask({ ...photo, poiId: 'nope' })).toEqual({ key: 'home.siggiTask.photoGeneric' });
});
