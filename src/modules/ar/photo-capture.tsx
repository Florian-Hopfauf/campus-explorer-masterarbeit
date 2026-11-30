import { Ionicons } from '@expo/vector-icons';
import { Image } from 'expo-image';
import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { captureRef } from 'react-native-view-shot';

import { ThemedText } from '@/components/themed-text';
import { Depth, Palette, Radii, Spacing } from '@/constants/theme';
import type { SiggiSnapshotHandle } from '@/modules/siggi/appearance/siggi-model';

import {
  initialSelfieSiggiPosition,
  SELFIE_SCALE_DEFAULT,
  selfieSiggiSize,
  type BoxPosition,
} from './selfie-siggi';
import { SelfieSiggiOverlay } from './selfie-siggi-overlay';

// Two-step composite: takePicture() → static compose view (photo + Siggi PNG
// snapshot) → captureRef flattens it. Compositing over a static image, not the
// live camera, is what works on Android; view-shot can't read GL surfaces, hence
// the snapshot. Siggi is never mirrored.

export type CameraFacing = 'back' | 'front';

type Phase = 'idle' | 'capturing' | 'composing' | 'review';

// In case the compose base never reports displayed (silent decode error).
const COMPOSE_TIMEOUT_MS = 5000;

// In case the GL snapshot never settles (lost context): compose without Siggi.
const SNAPSHOT_TIMEOUT_MS = 2000;

/** Never throws. Calls `run` synchronously so the snapshot starts before the overlay unmounts. */
async function settle(run: () => Promise<string | null> | undefined): Promise<string | null> {
  try {
    return (await run()) ?? null;
  } catch {
    return null;
  }
}

export function PhotoCaptureControls({
  takePicture,
  onSavePhoto,
  onCleanupTemp,
  facing,
  onToggleFacing,
}: {
  takePicture: () => Promise<string | null>;
  onSavePhoto: (composedUri: string) => Promise<unknown>;
  onCleanupTemp: (uri: string) => Promise<unknown>;
  facing: CameraFacing;
  onToggleFacing: () => void;
}) {
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();
  const windowSize = useWindowDimensions();
  const screenSize = { width: windowSize.width, height: windowSize.height };
  const [selfieScale, setSelfieScale] = useState(SELFIE_SCALE_DEFAULT);
  const selfieBox = selfieSiggiSize(screenSize, selfieScale);
  const [phase, setPhase] = useState<Phase>('idle');
  const [baseUri, setBaseUri] = useState<string | null>(null);
  const [siggiUri, setSiggiUri] = useState<string | null>(null);
  const [composedUri, setComposedUri] = useState<string | null>(null);
  const [error, setError] = useState(false);
  const [saved, setSaved] = useState(false);
  const [selfiePos, setSelfiePos] = useState<BoxPosition>(() =>
    initialSelfieSiggiPosition(screenSize, selfieBox)
  );
  const [glFailed, setGlFailed] = useState(false);
  const composeRef = useRef<View>(null);
  const snapshotRef = useRef<SiggiSnapshotHandle | null>(null);
  const composePos = useRef<BoxPosition>(selfiePos);
  const cleanupRef = useRef(onCleanupTemp);
  cleanupRef.current = onCleanupTemp;
  // Temp files owned here: deleted on failure and unmount.
  const baseRef = useRef<string | null>(null);
  const siggiRef = useRef<string | null>(null);
  const composedRef = useRef<string | null>(null);
  const composeStarted = useRef(false);
  const baseShown = useRef(false);
  const siggiShown = useRef(false);
  const saving = useRef(false);
  // Sync twin of phase !== 'idle': two taps in one frame both see stale state.
  const busy = useRef(false);
  const mounted = useRef(true);
  const savedTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  function releaseTemp(uri: string | null) {
    if (uri === null) return;
    Promise.resolve()
      .then(() => cleanupRef.current(uri))
      .catch(() => {
        // Best effort.
      });
  }

  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
      if (savedTimer.current) clearTimeout(savedTimer.current);
      releaseTemp(baseRef.current);
      releaseTemp(siggiRef.current);
      releaseTemp(composedRef.current);
      baseRef.current = null;
      siggiRef.current = null;
      composedRef.current = null;
    };
  }, []);

  useEffect(() => {
    setSelfieScale(SELFIE_SCALE_DEFAULT);
    setSelfiePos(
      initialSelfieSiggiPosition(screenSize, selfieSiggiSize(screenSize, SELFIE_SCALE_DEFAULT))
    );
    // Only a camera switch resets, not a screen size change.
  }, [facing]);

  function reset() {
    busy.current = false;
    composeStarted.current = false;
    setPhase('idle');
    setBaseUri(null);
    setSiggiUri(null);
    setComposedUri(null);
  }

  function failCompose() {
    releaseTemp(baseRef.current);
    releaseTemp(siggiRef.current);
    baseRef.current = null;
    siggiRef.current = null;
    setError(true);
    reset();
  }

  // A file arriving after the timeout is deleted right away.
  function snapshotWithTimeout(): Promise<string | null> {
    const snap = settle(() => snapshotRef.current?.takeSnapshot());
    return new Promise((resolve) => {
      let settled = false;
      const id = setTimeout(() => {
        settled = true;
        resolve(null);
      }, SNAPSHOT_TIMEOUT_MS);
      void snap.then((uri) => {
        if (settled) {
          releaseTemp(uri);
          return;
        }
        settled = true;
        clearTimeout(id);
        resolve(uri);
      });
    });
  }

  async function handleShutter() {
    if (busy.current) return;
    busy.current = true;
    setError(false);
    setPhase('capturing');
    composePos.current = selfiePos;
    const wantSnapshot = !glFailed;
    const [base, siggi] = await Promise.all([
      settle(takePicture),
      wantSnapshot ? snapshotWithTimeout() : Promise.resolve(null),
    ]);
    if (!mounted.current) {
      releaseTemp(base);
      releaseTemp(siggi);
      return;
    }
    if (!base) {
      releaseTemp(siggi);
      setError(true);
      reset();
      return;
    }
    baseRef.current = base;
    siggiRef.current = siggi;
    composeStarted.current = false;
    baseShown.current = false;
    siggiShown.current = false;
    setBaseUri(base);
    setSiggiUri(siggi);
    setPhase('composing');
  }

  // Flatten one frame after both images reported onDisplay: earlier, view-shot
  // can catch expo-image mid-decode and produce a black background.
  function maybeFlatten() {
    if (composeStarted.current || baseRef.current === null || !baseShown.current) return;
    const siggiInCompose = siggiUri !== null;
    if (siggiInCompose && !siggiShown.current) return;
    composeStarted.current = true;
    const base = baseRef.current;
    const siggi = siggiRef.current;
    requestAnimationFrame(async () => {
      if (!mounted.current) return;
      try {
        const composed = await captureRef(composeRef, { format: 'jpg', quality: 0.9 });
        if (!mounted.current) {
          releaseTemp(composed);
          return;
        }
        composedRef.current = composed;
        setComposedUri(composed);
        setPhase('review');
      } catch {
        if (mounted.current) {
          setError(true);
          reset();
        }
      } finally {
        if (baseRef.current === base) {
          baseRef.current = null;
          releaseTemp(base);
        }
        if (siggi !== null && siggiRef.current === siggi) {
          siggiRef.current = null;
          releaseTemp(siggi);
        }
      }
    });
  }

  function handleBaseDisplayed() {
    baseShown.current = true;
    maybeFlatten();
  }

  function handleSiggiDisplayed() {
    siggiShown.current = true;
    maybeFlatten();
  }

  // Snapshot PNG failed: compose without Siggi, no error.
  function handleSiggiError() {
    if (composeStarted.current) return;
    const uri = siggiRef.current;
    siggiRef.current = null;
    releaseTemp(uri);
    setSiggiUri(null);
  }

  // After the snapshot was dropped, the base alone may be ready.
  useEffect(() => {
    if (phase === 'composing') maybeFlatten();
    // maybeFlatten only reads refs and this render's state.
  }, [siggiUri]);

  useEffect(() => {
    if (phase !== 'composing') return;
    const id = setTimeout(() => {
      if (!composeStarted.current) failCompose();
    }, COMPOSE_TIMEOUT_MS);
    return () => clearTimeout(id);
    // failCompose only touches refs and state setters.
  }, [phase]);

  async function handleKeep() {
    if (composedUri === null || saving.current) return;
    saving.current = true;
    setError(false);
    try {
      await onSavePhoto(composedUri);
    } catch {
      if (mounted.current) setError(true);
      return;
    } finally {
      saving.current = false;
    }
    // The store moved the file.
    composedRef.current = null;
    if (!mounted.current) return;
    setSaved(true);
    if (savedTimer.current) clearTimeout(savedTimer.current);
    savedTimer.current = setTimeout(() => setSaved(false), 1500);
    reset();
  }

  async function handleDiscard() {
    const uri = composedRef.current;
    composedRef.current = null;
    if (uri !== null) {
      try {
        await onCleanupTemp(uri);
      } catch {
        // Best effort.
      }
    }
    setError(false);
    reset();
  }

  return (
    <>
      {/* Stays mounted while capturing: the snapshot still reads its GL context. */}
      {(phase === 'idle' || phase === 'capturing') && !glFailed && (
        <SelfieSiggiOverlay
          screen={screenSize}
          box={selfieBox}
          position={selfiePos}
          onMove={setSelfiePos}
          scale={selfieScale}
          onScale={setSelfieScale}
          snapshotRef={snapshotRef}
          onGlError={() => setGlFailed(true)}
        />
      )}

      {/* Off-camera compose target. */}
      {phase === 'composing' && baseUri !== null && (
        <View ref={composeRef} collapsable={false} style={styles.composeTarget}>
          <Image
            source={{ uri: baseUri }}
            style={StyleSheet.absoluteFill}
            contentFit="cover"
            onDisplay={handleBaseDisplayed}
            onError={failCompose}
            testID="ar-photo-compose-base"
          />
          {siggiUri !== null && (
            <Image
              source={{ uri: siggiUri }}
              style={[styles.composeSiggi, composePos.current, selfieBox]}
              contentFit="contain"
              onDisplay={handleSiggiDisplayed}
              onError={handleSiggiError}
              testID="ar-photo-compose-siggi"
            />
          )}
        </View>
      )}

      {phase === 'review' && composedUri !== null && (
        <View style={styles.reviewOverlay} testID="ar-photo-review">
          <Image source={{ uri: composedUri }} style={styles.reviewImage} contentFit="contain" />
          <View style={[styles.reviewActions, { bottom: insets.bottom + Spacing.six }]}>
            <Pressable
              onPress={handleDiscard}
              accessibilityRole="button"
              accessibilityLabel={t('ar.discardPhoto')}
              testID="ar-photo-discard"
              style={[styles.reviewButton, styles.discardButton]}>
              <Ionicons name="trash" size={20} color="#FFFFFF" />
              <ThemedText type="smallBold" style={styles.reviewButtonText}>
                {t('ar.discardPhoto')}
              </ThemedText>
            </Pressable>
            <Pressable
              onPress={handleKeep}
              accessibilityRole="button"
              accessibilityLabel={t('ar.keepPhoto')}
              testID="ar-photo-keep"
              style={[styles.reviewButton, styles.keepButton]}>
              <Ionicons name="checkmark" size={20} color="#FFFFFF" />
              <ThemedText type="smallBold" style={styles.reviewButtonText}>
                {t('ar.keepPhoto')}
              </ThemedText>
            </Pressable>
          </View>
        </View>
      )}

      {phase !== 'review' && (
        <View style={[styles.controlBar, { bottom: insets.bottom + Spacing.four + 64 }]}>
          <Pressable
            onPress={handleShutter}
            disabled={phase !== 'idle'}
            accessibilityState={{ disabled: phase !== 'idle', busy: phase !== 'idle' }}
            accessibilityRole="button"
            accessibilityLabel={t('ar.takePhoto')}
            testID="ar-shutter"
            style={styles.shutter}>
            <View style={styles.shutterInner} />
          </Pressable>
        </View>
      )}
      {phase !== 'review' && (
        <Pressable
          onPress={onToggleFacing}
          disabled={phase !== 'idle'}
          accessibilityRole="button"
          accessibilityLabel={t('ar.switchCamera')}
          testID="ar-switch-camera"
          style={[styles.switchButton, { bottom: insets.bottom + Spacing.four }]}>
          <Ionicons name="camera-reverse" size={22} color="#FFFFFF" />
        </Pressable>
      )}

      {error && (
        <View style={[styles.toast, { bottom: insets.bottom + Spacing.four + 64 + 80 }]}>
          <ThemedText type="small" style={styles.toastText}>
            {t('ar.photoError')}
          </ThemedText>
        </View>
      )}
      {saved && (
        <View style={[styles.toast, { bottom: insets.bottom + Spacing.four + 64 + 80 }]}>
          <ThemedText type="small" style={styles.toastText}>
            {t('ar.photoSaved')}
          </ThemedText>
        </View>
      )}
    </>
  );
}

const styles = StyleSheet.create({
  composeTarget: {
    ...StyleSheet.absoluteFill,
    backgroundColor: '#000000',
  },
  composeSiggi: { position: 'absolute' },
  reviewOverlay: {
    ...StyleSheet.absoluteFill,
    backgroundColor: 'rgba(0, 0, 0, 0.92)',
    zIndex: 30,
  },
  reviewImage: { ...StyleSheet.absoluteFill },
  reviewActions: {
    position: 'absolute',
    left: 0,
    right: 0,
    flexDirection: 'row',
    justifyContent: 'center',
    gap: Spacing.four,
  },
  reviewButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.one,
    paddingHorizontal: Spacing.four,
    paddingVertical: Spacing.two,
    borderRadius: Radii.pill,
    ...Depth.raised,
  },
  keepButton: { backgroundColor: Palette.success },
  discardButton: { backgroundColor: 'rgba(0, 0, 0, 0.55)' },
  reviewButtonText: { color: '#FFFFFF' },
  controlBar: {
    position: 'absolute',
    left: 0,
    right: 0,
    alignItems: 'center',
  },
  shutter: {
    width: 68,
    height: 68,
    borderRadius: Radii.pill,
    backgroundColor: 'rgba(255, 255, 255, 0.3)',
    borderWidth: 4,
    borderColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  shutterInner: {
    width: 52,
    height: 52,
    borderRadius: Radii.pill,
    backgroundColor: '#FFFFFF',
  },
  switchButton: {
    position: 'absolute',
    right: Spacing.four,
    width: 44,
    height: 44,
    borderRadius: Radii.pill,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(0, 0, 0, 0.55)',
  },
  toast: {
    position: 'absolute',
    alignSelf: 'center',
    paddingHorizontal: Spacing.three,
    paddingVertical: Spacing.one,
    borderRadius: Radii.md,
    backgroundColor: 'rgba(0, 0, 0, 0.75)',
  },
  toastText: { color: '#FFFFFF' },
});
