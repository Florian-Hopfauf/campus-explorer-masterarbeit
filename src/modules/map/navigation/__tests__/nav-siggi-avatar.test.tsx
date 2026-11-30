import { act, render } from '@testing-library/react-native';

import { createMapBearingStore, NavSiggiAvatar } from '../nav-siggi-avatar';

const mockYaws: number[] = [];
jest.mock('@/modules/siggi/appearance/siggi-avatar', () => ({
  SiggiAvatar: ({ yaw }: { yaw: number }) => {
    mockYaws.push(yaw);
    return null;
  },
}));

const lastYawDeg = () => ((Math.PI - mockYaws[mockYaws.length - 1]) * 180) / Math.PI;

beforeEach(() => {
  mockYaws.length = 0;
});

test('faces straight ahead while the camera follows', async () => {
  const store = createMapBearingStore();
  await render(<NavSiggiAvatar size={100} heading={90} followUser mapBearing={store} walking />);
  await act(async () => store.set(30));
  expect(lastYawDeg()).toBeCloseTo(0);
});

test('stays anchored to the world while the map is rotated by hand', async () => {
  const store = createMapBearingStore();
  await render(
    <NavSiggiAvatar size={100} heading={90} followUser={false} mapBearing={store} walking />
  );
  // No parent re-render: the store alone must turn him against the map.
  await act(async () => store.set(90));
  expect(lastYawDeg()).toBeCloseTo(0);
  await act(async () => store.set(30));
  expect(lastYawDeg()).toBeCloseTo(60);
});
