import { GLView, type ExpoWebGLRenderingContext } from 'expo-gl';
import type { Camera, Object3D, WebGLRenderer } from 'three';

// view-shot can't read GL surfaces reliably on Android, so snapshot GL directly.
// On frameloop='demand' the buffer may be cleared: render first, same tick.

export type SiggiSnapshotHandle = { takeSnapshot: () => Promise<string | null> };

type Snap = typeof GLView.takeSnapshotAsync;

export async function renderAndSnapshot(
  renderer: Pick<WebGLRenderer, 'render' | 'getContext'>,
  scene: Object3D,
  camera: Camera,
  snap: Snap = GLView.takeSnapshotAsync
): Promise<string | null> {
  try {
    renderer.render(scene, camera);
    const result = await snap(renderer.getContext() as unknown as ExpoWebGLRenderingContext, {
      format: 'png',
    });
    return typeof result.uri === 'string' ? result.uri : null;
  } catch {
    return null;
  }
}
