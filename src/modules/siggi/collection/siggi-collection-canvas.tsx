import { Canvas, useThree } from '@react-three/fiber/native';
import { Component, useEffect, useState, type ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import type { Group, OrthographicCamera } from 'three';

import type { SiggiFigure } from '@/data/siggi-figures';

import { createSiggiInstance } from '../appearance/siggi-model';
import { CELL_HEIGHT_WORLD, cellWorldPosition, orthoFrustum } from './collection-layout';

// One Canvas for all figures, since a Canvas per tile means a GL context each.

/** World units; below centre so the figure stands on its name label. */
const FIGURE_Y_OFFSET = CELL_HEIGHT_WORLD * -0.25;

// r3f types `manual` on its own Camera union, not on three's classes.
type ManualOrthographicCamera = OrthographicCamera & { manual?: boolean };

class CollectionGlErrorBoundary extends Component<
  { onError?: () => void; children: ReactNode },
  { failed: boolean }
> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  componentDidCatch() {
    this.props.onError?.();
  }
  render() {
    return this.state.failed ? null : this.props.children;
  }
}

// Don't pass `manual: true` in the Canvas camera prop: fiber then skips the
// initial updateProjectionMatrix and nothing renders. Setting it here keeps
// fiber's resize handling from overwriting the frustum.
function CameraFrustum({ count, columns }: { count: number; columns?: number }) {
  const camera = useThree((state) => state.camera) as unknown as ManualOrthographicCamera;
  const invalidate = useThree((state) => state.invalidate);
  useEffect(() => {
    Object.assign(camera, orthoFrustum(count, columns));
    camera.manual = true;
    camera.updateProjectionMatrix();
    invalidate();
  }, [camera, count, columns, invalidate]);
  return null;
}

// Loads per figure so one failed load never blocks the rest.
function CollectionFigure({
  figure,
  index,
  count,
  columns,
  collected,
}: {
  figure: SiggiFigure;
  index: number;
  count: number;
  columns?: number;
  collected: boolean;
}) {
  const [instance, setInstance] = useState<Group | null>(null);
  const invalidate = useThree((state) => state.invalidate);

  useEffect(() => {
    let cancelled = false;
    setInstance(null);
    (async () => {
      try {
        const built = await createSiggiInstance(figure.equipped, collected ? 'normal' : 'silhouette');
        if (cancelled) return;
        setInstance(built);
        invalidate();
      } catch {
        // Leave this one tile empty.
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [figure, collected, invalidate]);

  if (!instance) return null;
  const [x, y] = cellWorldPosition(index, count, columns);
  return (
    // dispose={null}: resources are shared with every other Siggi clone.
    <primitive object={instance} position={[x, y + FIGURE_Y_OFFSET, 0]} dispose={null} />
  );
}

export function SiggiCollectionCanvas({
  figures,
  collectedIds,
  columns,
  onGlError,
}: {
  figures: readonly SiggiFigure[];
  collectedIds: readonly string[];
  /** Omitted: the modal's default grid. `figures.length`: a single row. */
  columns?: number;
  onGlError?: () => void;
}) {
  const count = figures.length;
  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="none">
      <CollectionGlErrorBoundary onError={onGlError}>
        <Canvas
          orthographic
          camera={{ position: [0, 0, 10], near: 0.1, far: 100, ...orthoFrustum(count, columns) }}
          frameloop="demand"
          gl={{ powerPreference: 'low-power' }}
          // expo-gl info-log crash guard, see siggi-model.tsx.
          onCreated={({ gl }) => {
            gl.debug.checkShaderErrors = false;
          }}>
          <ambientLight intensity={0.8} />
          <directionalLight position={[3, 5, 2]} intensity={0.6} />
          <CameraFrustum count={count} columns={columns} />
          {figures.map((figure, index) => (
            <CollectionFigure
              key={figure.id}
              figure={figure}
              index={index}
              count={count}
              columns={columns}
              collected={collectedIds.includes(figure.id)}
            />
          ))}
        </Canvas>
      </CollectionGlErrorBoundary>
    </View>
  );
}
