import { requireOptionalNativeModule } from 'expo';

// Android Fused Orientation Provider (includes the gyroscope, unlike
// expo-location's heading). Returns null where the native module is missing,
// so callers fall back to expo-location.

export type FusedSample = { heading: number; errorDeg: number };

type FusedHeadingNative = {
  start(): Promise<boolean>;
  stop(): void;
  addListener(event: 'onHeading', listener: (s: FusedSample) => void): { remove(): void };
};

export async function startFusedHeading(
  onSample: (s: FusedSample) => void
): Promise<{ remove(): void } | null> {
  const native = requireOptionalNativeModule<FusedHeadingNative>('FusedHeading');
  if (!native) {
    return null;
  }
  // Listen before starting so the first sample is not lost.
  const sub = native.addListener('onHeading', onSample);
  let started = false;
  try {
    started = await native.start();
  } catch {
    started = false;
  }
  if (!started) {
    sub.remove();
    return null;
  }
  // Native side ref-counts starts: release exactly once.
  let removed = false;
  return {
    remove() {
      if (removed) return;
      removed = true;
      sub.remove();
      native.stop();
    },
  };
}

// Maps the error angle onto expo-location's 0–3 accuracy grade.
export function headingErrorToGrade(errorDeg: number): number {
  if (errorDeg <= 10) return 3;
  if (errorDeg <= 20) return 2;
  if (errorDeg <= 35) return 1;
  return 0;
}
