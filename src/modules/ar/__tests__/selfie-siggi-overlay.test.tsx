import { render, screen } from '@testing-library/react-native';
import { createRef } from 'react';

import { dragTo, pinchTo, SelfieSiggiOverlay } from '@/modules/ar/selfie-siggi-overlay';
import type { SiggiSnapshotHandle } from '@/modules/siggi/appearance/siggi-model';

// jest-expo has no GL context.
jest.mock('@/modules/siggi/appearance/siggi-model', () => ({
  SiggiModel: () => {
    const { View } = require('react-native');
    return <View testID="mock-siggi-model" />;
  },
}));
jest.mock('@/modules/siggi/appearance/appearance-store', () => ({
  useAppearance: () => ({ equipped: {} }),
}));

const SCREEN = { width: 400, height: 800 };
const BOX = { width: 180, height: 234 };

function setup(overrides: Partial<Parameters<typeof SelfieSiggiOverlay>[0]> = {}) {
  const onMove = jest.fn();
  const props = {
    screen: SCREEN,
    box: BOX,
    position: { left: 100, top: 100 },
    onMove,
    scale: 1,
    onScale: jest.fn(),
    snapshotRef: createRef<SiggiSnapshotHandle | null>(),
    onGlError: jest.fn(),
    ...overrides,
  };
  return { props, onMove };
}

test('renders the 3D Siggi at the given position and size', async () => {
  const { props } = setup();
  await render(<SelfieSiggiOverlay {...props} />);
  const box = screen.getByTestId('ar-selfie-siggi');
  expect(box).toHaveStyle({ left: 100, top: 100, width: 180, height: 234 });
  expect(screen.getByTestId('mock-siggi-model')).toBeTruthy();
  expect(box.props.accessibilityLabel).toBe('Siggi in your photo, drag to move, pinch to resize');
});

test('dragTo offsets from the grant position and clamps to the screen', () => {
  expect(dragTo({ left: 100, top: 100 }, 30, -20, SCREEN, BOX)).toEqual({ left: 130, top: 80 });
  expect(dragTo({ left: 100, top: 100 }, -500, 2000, SCREEN, BOX)).toEqual({ left: 0, top: 566 });
});

test('pinchTo scales with the finger distance and stays in range', () => {
  expect(pinchTo(1.5, 100, 200)).toBe(3);
  expect(pinchTo(1, 100, 150)).toBe(1.5);
  expect(pinchTo(1.5, 100, 10)).toBe(0.75);
  expect(pinchTo(1, 100, 1000)).toBe(3);
  expect(pinchTo(1.2, 0, 50)).toBe(1.2);
});
