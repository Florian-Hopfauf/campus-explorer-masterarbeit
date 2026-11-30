import * as Location from 'expo-location';
import { useEffect, useRef, useState } from 'react';

import { headingErrorToGrade, startFusedHeading } from './fused-heading';
import { smoothHeading } from './projection';

// Smaller changes are smoothed but not published: each publish re-renders the AR view.
const MIN_HEADING_CHANGE_DEG = 1;

// One ref-counted native watch shared by all hooks: expo-location keeps a single
// heading watch on Android, so a second one would mute the first and stopping
// either would stop both.
export type CompassSource = 'fused' | 'location';
type RawSample = { heading: number; accuracy: number; source: CompassSource };
type Handle = { remove(): void } | null;

const listeners = new Set<(s: RawSample) => void>();
let startPromise: Promise<Handle> | null = null;
let lastSample: RawSample | null = null;
// Bumped on teardown so callbacks and pending starts of an older watch drop out.
let generation = 0;
// A new watch waits for the previous one to be fully removed (never two at once).
let stopping: Promise<unknown> = Promise.resolve();

function emit(sample: RawSample) {
  lastSample = sample;
  listeners.forEach((l) => l(sample));
}

function startWatch() {
  const gen = generation;
  const previousStop = stopping;
  startPromise = (async (): Promise<Handle> => {
    await previousStop;
    if (gen !== generation) return null;
    const fused = await startFusedHeading((s) => {
      if (gen === generation) {
        emit({ heading: s.heading, accuracy: headingErrorToGrade(s.errorDeg), source: 'fused' });
      }
    });
    if (fused || gen !== generation) return fused;
    try {
      return await Location.watchHeadingAsync((sample) => {
        if (gen !== generation) return;
        // trueHeading is -1 where declination is unknown.
        const raw = sample.trueHeading >= 0 ? sample.trueHeading : sample.magHeading;
        emit({ heading: raw, accuracy: sample.accuracy, source: 'location' });
      });
    } catch {
      // No compass (emulator): heading stays null.
      return null;
    }
  })();
}

function stopWatch() {
  generation += 1;
  const pending = startPromise;
  startPromise = null;
  lastSample = null;
  // The start may still be in flight: remove whatever it resolves to.
  if (pending) {
    stopping = pending.then((h) => h?.remove(), () => undefined);
  }
}

function subscribe(listener: (s: RawSample) => void): () => void {
  listeners.add(listener);
  if (listeners.size === 1) {
    startWatch();
  } else if (lastSample) {
    // Standing still yields no new samples; hand the latest to the newcomer.
    listener(lastSample);
  }
  return () => {
    listeners.delete(listener);
    if (listeners.size === 0) stopWatch();
  };
}

function angularDelta(a: number, b: number): number {
  const d = Math.abs(a - b) % 360;
  return d > 180 ? 360 - d : d;
}

export function useCompassHeading({
  enabled,
  minChangeDeg = MIN_HEADING_CHANGE_DEG,
}: {
  enabled: boolean;
  minChangeDeg?: number;
}): { heading: number | null; accuracy: number | null; source: CompassSource | null } {
  const [heading, setHeading] = useState<number | null>(null);
  const [accuracy, setAccuracy] = useState<number | null>(null);
  const [source, setSource] = useState<CompassSource | null>(null);
  const headingRef = useRef<number | null>(null);
  const publishedRef = useRef<number | null>(null);
  const accuracyRef = useRef<number | null>(null);
  const sourceRef = useRef<CompassSource | null>(null);
  const minChangeRef = useRef(minChangeDeg);
  minChangeRef.current = minChangeDeg;

  useEffect(() => {
    if (!enabled) {
      return;
    }
    const unsubscribe = subscribe((sample) => {
      const smoothed = smoothHeading(headingRef.current, sample.heading);
      headingRef.current = smoothed;
      if (
        publishedRef.current === null ||
        angularDelta(publishedRef.current, smoothed) >= minChangeRef.current
      ) {
        publishedRef.current = smoothed;
        setHeading(smoothed);
      }
      // An identical setState can still cost one render.
      if (accuracyRef.current !== sample.accuracy) {
        accuracyRef.current = sample.accuracy;
        setAccuracy(sample.accuracy);
      }
      if (sourceRef.current !== sample.source) {
        sourceRef.current = sample.source;
        setSource(sample.source);
      }
    });
    return () => {
      unsubscribe();
      headingRef.current = null;
      publishedRef.current = null;
      accuracyRef.current = null;
      sourceRef.current = null;
      setHeading(null);
      setAccuracy(null);
      setSource(null);
    };
  }, [enabled]);

  if (!enabled) {
    return { heading: null, accuracy: null, source: null };
  }
  return { heading, accuracy, source };
}
