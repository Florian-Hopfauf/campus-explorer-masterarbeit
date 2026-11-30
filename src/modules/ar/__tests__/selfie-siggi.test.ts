import {
  clampSelfieScale,
  clampSelfieSiggiPosition,
  resizeAroundCenter,
  initialSelfieSiggiPosition,
  selfieSiggiSize,
} from '@/modules/ar/selfie-siggi';

const SCREEN = { width: 400, height: 800 };

test('box is 45% of the screen width, capped at 220, with the 1.3 avatar aspect', () => {
  expect(selfieSiggiSize(SCREEN)).toEqual({ width: 180, height: 234 });
  expect(selfieSiggiSize({ width: 1000, height: 2000 })).toEqual({ width: 220, height: 286 });
});

test('starts right of center at shoulder height, fully on screen', () => {
  const box = selfieSiggiSize(SCREEN);
  expect(initialSelfieSiggiPosition(SCREEN, box)).toEqual({ left: 220, top: 160 });
});

test('start position is clamped on a narrow screen', () => {
  const screen = { width: 200, height: 400 };
  const box = selfieSiggiSize(screen); // 90 x 117
  const p = initialSelfieSiggiPosition(screen, box);
  expect(p.left + box.width).toBeLessThanOrEqual(screen.width);
  expect(p.top + box.height).toBeLessThanOrEqual(screen.height);
});

test('clamps to every edge', () => {
  const box = { width: 180, height: 234 };
  expect(clampSelfieSiggiPosition({ left: -50, top: -10 }, SCREEN, box)).toEqual({ left: 0, top: 0 });
  expect(clampSelfieSiggiPosition({ left: 999, top: 999 }, SCREEN, box)).toEqual({
    left: 220,
    top: 566,
  });
  expect(clampSelfieSiggiPosition({ left: 50, top: 60 }, SCREEN, box)).toEqual({ left: 50, top: 60 });
});

test('scale multiplies the base box, up to 3x', () => {
  expect(selfieSiggiSize(SCREEN, 1.5)).toEqual({ width: 270, height: 351 });
  expect(selfieSiggiSize(SCREEN, 3)).toEqual({ width: 540, height: 702 });
  expect(clampSelfieScale(5)).toBe(3);
  expect(clampSelfieScale(0.1)).toBe(0.75);
});

test('resizing keeps the box center in place', () => {
  expect(
    resizeAroundCenter({ left: 100, top: 100 }, { width: 180, height: 234 }, { width: 360, height: 468 })
  ).toEqual({ left: 10, top: -17 });
});

test('a box wider than the screen may slide until its edges meet the screen edges', () => {
  const box = { width: 540, height: 702 };
  expect(clampSelfieSiggiPosition({ left: 50, top: 0 }, SCREEN, box)).toEqual({ left: 0, top: 0 });
  expect(clampSelfieSiggiPosition({ left: -300, top: 0 }, SCREEN, box)).toEqual({ left: -140, top: 0 });
  expect(clampSelfieSiggiPosition({ left: -70, top: 50 }, SCREEN, box)).toEqual({ left: -70, top: 50 });
});
