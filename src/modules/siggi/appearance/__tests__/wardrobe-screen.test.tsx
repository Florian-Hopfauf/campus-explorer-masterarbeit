import { render } from '@testing-library/react-native';

import { WardrobeScreen } from '../wardrobe-screen';

// Capture what the wardrobe hands the 3D preview.
const mockAvatarProps: Record<string, unknown>[] = [];
jest.mock('../siggi-avatar', () => ({
  SiggiAvatar: (props: Record<string, unknown>) => {
    mockAvatarProps.push(props);
    return null;
  },
}));

jest.mock('../appearance-store', () => ({
  useAppearance: () => ({
    equippedId: () => null,
    equip: jest.fn(),
    progress: { points: 0, level: 1, figuresCollected: 0, completedRallyeIds: [] },
  }),
}));

beforeEach(() => {
  mockAvatarProps.length = 0;
});

test('the preview auto-spins until the first drag', async () => {
  await render(<WardrobeScreen />);
  const props = mockAvatarProps[mockAvatarProps.length - 1];
  // yaw undefined = auto-spin; the live frameloop is only requested for that.
  expect(props.yaw).toBeUndefined();
  expect(props.interactive).toBe(true);
  expect(props.accessibilityLabel).toBe('Customize Siggi');
});
