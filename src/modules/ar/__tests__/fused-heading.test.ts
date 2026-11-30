import { headingErrorToGrade, startFusedHeading } from '@/modules/ar/fused-heading';

type Sample = { heading: number; errorDeg: number };

// jest.mock factories may only reference variables prefixed with "mock".
let mockNativeModule: unknown = null;
jest.mock('expo', () => ({
  requireOptionalNativeModule: () => mockNativeModule,
}));

function makeFake(start: () => Promise<boolean>) {
  const listeners = new Set<(s: Sample) => void>();
  const subRemove = jest.fn();
  return {
    listeners,
    subRemove,
    emit: (s: Sample) => listeners.forEach((cb) => cb(s)),
    start: jest.fn(start),
    stop: jest.fn(),
    addListener: jest.fn((event: string, cb: (s: Sample) => void) => {
      listeners.add(cb);
      return {
        remove: () => {
          subRemove();
          listeners.delete(cb);
        },
      };
    }),
  };
}

beforeEach(() => {
  mockNativeModule = null;
});

test.each([
  [0, 3],
  [10, 3],
  [10.1, 2],
  [20, 2],
  [35, 1],
  [35.1, 0],
  [180, 0],
])('headingErrorToGrade(%p) === %p', (err, grade) => {
  expect(headingErrorToGrade(err)).toBe(grade);
});

test('startFusedHeading returns null without the native module', async () => {
  expect(await startFusedHeading(jest.fn())).toBeNull();
});

test('startFusedHeading returns null when the provider is unavailable', async () => {
  const fake = makeFake(async () => false);
  mockNativeModule = fake;
  expect(await startFusedHeading(jest.fn())).toBeNull();
  // No listener may stay registered after a failed start.
  expect(fake.addListener.mock.calls.length).toBe(fake.subRemove.mock.calls.length);
});

test('startFusedHeading returns null when start throws', async () => {
  const fake = makeFake(async () => {
    throw new Error('boom');
  });
  mockNativeModule = fake;
  expect(await startFusedHeading(jest.fn())).toBeNull();
  expect(fake.addListener.mock.calls.length).toBe(fake.subRemove.mock.calls.length);
});

test('samples reach the callback and remove() stops the native watch', async () => {
  const fake = makeFake(async () => true);
  mockNativeModule = fake;
  const onSample = jest.fn();
  const sub = await startFusedHeading(onSample);
  expect(sub).not.toBeNull();
  expect(fake.addListener).toHaveBeenCalledWith('onHeading', expect.any(Function));

  fake.emit({ heading: 42, errorDeg: 8 });
  expect(onSample).toHaveBeenCalledWith({ heading: 42, errorDeg: 8 });

  sub!.remove();
  expect(fake.subRemove).toHaveBeenCalledTimes(1);
  expect(fake.stop).toHaveBeenCalledTimes(1);
});

test('remove() is idempotent and later events do not reach the callback', async () => {
  const fake = makeFake(async () => true);
  mockNativeModule = fake;
  const onSample = jest.fn();
  const sub = await startFusedHeading(onSample);

  sub!.remove();
  sub!.remove();
  // The native watch is reference-counted: one stop per handle.
  expect(fake.stop).toHaveBeenCalledTimes(1);

  fake.emit({ heading: 90, errorDeg: 5 });
  expect(onSample).not.toHaveBeenCalled();
});
