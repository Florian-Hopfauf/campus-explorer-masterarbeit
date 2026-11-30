import { useRef, useState, type RefObject } from 'react';
import { useTranslation } from 'react-i18next';
import { PanResponder, StyleSheet, View, type GestureResponderEvent } from 'react-native';

import { useAppearance } from '@/modules/siggi/appearance/appearance-store';
import { SiggiModel, type SiggiSnapshotHandle } from '@/modules/siggi/appearance/siggi-model';

import {
  clampSelfieScale,
  SELFIE_CAMERA_FOV,
  clampSelfieSiggiPosition,
  resizeAroundCenter,
  selfieSiggiSize,
  type BoxPosition,
  type BoxSize,
} from './selfie-siggi';

// Drag and pinch use a plain PanResponder: the app has no GestureHandlerRootView.

export function dragTo(
  start: BoxPosition,
  dx: number,
  dy: number,
  screen: BoxSize,
  box: BoxSize
): BoxPosition {
  return clampSelfieSiggiPosition({ left: start.left + dx, top: start.top + dy }, screen, box);
}

export function pinchTo(startScale: number, startDistance: number, distance: number): number {
  if (startDistance <= 0) return startScale;
  return clampSelfieScale(startScale * (distance / startDistance));
}

function touchDistance(e: GestureResponderEvent): number | null {
  const [a, b] = e.nativeEvent.touches;
  if (!a || !b) return null;
  return Math.hypot(a.pageX - b.pageX, a.pageY - b.pageY);
}

export function SelfieSiggiOverlay({
  screen,
  box,
  position,
  onMove,
  scale,
  onScale,
  snapshotRef,
  onGlError,
}: {
  screen: BoxSize;
  box: BoxSize;
  position: BoxPosition;
  onMove: (p: BoxPosition) => void;
  /** Relative to the base selfie box. */
  scale: number;
  onScale: (scale: number) => void;
  snapshotRef: RefObject<SiggiSnapshotHandle | null>;
  onGlError: () => void;
}) {
  const { t } = useTranslation();
  const { equipped } = useAppearance();
  // The gesture callbacks are created once, so they read the latest values here.
  const live = useRef({ position, screen, box, onMove, scale, onScale });
  live.current = { position, screen, box, onMove, scale, onScale };
  // Re-taken after a pinch so the box does not jump.
  const dragStart = useRef({ position, dx: 0, dy: 0 });
  // Pinch baseline, null while dragging with one finger.
  const pinchStart = useRef<{ distance: number; scale: number } | null>(null);
  // eslint-disable-next-line react-hooks/refs
  const [pan] = useState(() =>
    PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onMoveShouldSetPanResponder: () => true,
      onPanResponderGrant: () => {
        dragStart.current = { position: live.current.position, dx: 0, dy: 0 };
        pinchStart.current = null;
      },
      onPanResponderMove: (e, g) => {
        const cur = live.current;
        const distance = touchDistance(e);
        if (distance !== null) {
          if (pinchStart.current === null) {
            pinchStart.current = { distance, scale: cur.scale };
            return;
          }
          const next = pinchTo(pinchStart.current.scale, pinchStart.current.distance, distance);
          const nextBox = selfieSiggiSize(cur.screen, next);
          cur.onScale(next);
          cur.onMove(
            clampSelfieSiggiPosition(
              resizeAroundCenter(cur.position, cur.box, nextBox),
              cur.screen,
              nextBox
            )
          );
          return;
        }
        if (pinchStart.current !== null) {
          pinchStart.current = null;
          dragStart.current = { position: cur.position, dx: g.dx, dy: g.dy };
          return;
        }
        const start = dragStart.current;
        cur.onMove(
          dragTo(start.position, g.dx - start.dx, g.dy - start.dy, cur.screen, cur.box)
        );
      },
    })
  );

  return (
    <View
      testID="ar-selfie-siggi"
      accessible
      accessibilityRole="image"
      accessibilityLabel={t('ar.selfieSiggi')}
      style={[styles.box, { left: position.left, top: position.top, width: box.width, height: box.height }]}
      {...pan.panHandlers}>
      <SiggiModel
        equipped={equipped}
        interactive={false}
        cameraFov={SELFIE_CAMERA_FOV}
        snapshotRef={snapshotRef}
        onGlError={onGlError}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  box: { position: 'absolute' },
});
