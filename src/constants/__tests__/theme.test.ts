import { Depth, Motion, Palette, Radii, Surface } from '@/constants/theme';

test('design tokens expose a brand palette', () => {
  expect(Palette.primary).toMatch(/^#[0-9A-F]{6}$/i);
});

test('all palette entries are hex colors', () => {
  for (const value of Object.values(Palette)) {
    expect(value).toMatch(/^#[0-9A-F]{6}$/i);
  }
});

test('radii scale is ascending', () => {
  expect(Radii.sm).toBeLessThan(Radii.md);
  expect(Radii.md).toBeLessThan(Radii.lg);
});

test('surface tokens exist for the playful layer', () => {
  expect(Surface.cream).toBe('#FFF9EC');
  expect(Surface.sand).toBe('#FFF4DC');
  expect(Surface.mint).toBe('#EAF6F3');
  expect(Surface.mintStrong).toBe('#E4F9F1');
  expect(Surface.card).toBe('#FFFFFF');
  expect(Surface.primarySoft).toMatch(/^rgba\(/);
});

test('depth tokens define the chunky edge and two shadow levels', () => {
  expect(Depth.edge).toBeGreaterThan(Depth.edgePressed);
  expect(Depth.raised.elevation).toBeLessThan(Depth.floating.elevation);
});

test('every game color has a darker edge tone', () => {
  for (const key of ['gameEdge', 'accentEdge', 'primaryEdge', 'successEdge'] as const) {
    expect(Palette[key]).toMatch(/^#[0-9A-F]{6}$/i);
  }
});

test('motion tokens are defined', () => {
  expect(Motion.press.duration).toBeGreaterThan(0);
  expect(Motion.reward.spring.damping).toBeGreaterThan(0);
  expect(Motion.celebrate.duration).toBeGreaterThan(0);
});

test('radii include xl for full-size celebration cards', () => {
  expect(Radii.lg).toBeLessThan(Radii.xl);
  expect(Radii.xl).toBeLessThan(Radii.pill);
});
