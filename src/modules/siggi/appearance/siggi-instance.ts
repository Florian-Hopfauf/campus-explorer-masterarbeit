import {
  Box3,
  MeshBasicMaterial,
  Vector3,
  type Group,
  type Mesh,
  type MeshStandardMaterial,
  type Object3D,
} from 'three';

import { cosmeticItems, type Equipped } from '@/data/siggi-cosmetics';
import { TOGGLEABLE_NODE_NAMES, visibleNodeNames } from './cosmetics';

// Pure three.js, no React/expo imports, so it is testable without GL.

export const DEFAULT_SHIRT_COLOR = '#cfd8dc';

export function shirtColor(equipped: Equipped): string {
  const item = cosmeticItems.find((i) => i.id === equipped.shirt);
  return item?.color ?? DEFAULT_SHIRT_COLOR;
}

/** Centers the model at the origin, scaled to 2.2 units. */
export function fitToView(scene: Group) {
  scene.updateWorldMatrix(true, true);
  // Box3 skips invisible objects; measure with all shown so a tall hat fits too.
  const hidden: Object3D[] = [];
  scene.traverse((obj) => {
    if (!obj.visible) {
      hidden.push(obj);
      obj.visible = true;
    }
  });
  const box = new Box3().setFromObject(scene);
  for (const obj of hidden) obj.visible = false;
  const size = box.getSize(new Vector3());
  const center = box.getCenter(new Vector3());
  const maxDim = Math.max(size.x, size.y, size.z) || 1;
  const scale = 2.2 / maxDim;
  scene.scale.setScalar(scale);
  scene.position.set(-center.x * scale, -center.y * scale, -center.z * scale);
  // The model faces +Z (the camera) at 0.
  scene.rotation.y = 0;
}

export function applyEquipped(scene: Group, equipped: Equipped) {
  const color = shirtColor(equipped);
  const visible = visibleNodeNames(equipped);
  scene.traverse((obj) => {
    if (obj.name.startsWith('acc_') || TOGGLEABLE_NODE_NAMES.has(obj.name)) {
      obj.visible = visible.has(obj.name);
    }
    const mesh = obj as Mesh;
    if (mesh.isMesh && mesh.material) {
      const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
      for (const mat of mats) {
        if (mat.name === 'shirt' || mat.name === 'torso_shirt') {
          (mat as MeshStandardMaterial).color?.set(color);
        }
      }
    }
  });
}

// clone(true) shares materials; the shirt one is recoloured in place, so each
// instance needs its own or one Siggi repaints all others.
function isolateMutatedMaterials(scene: Group) {
  scene.traverse((obj) => {
    const mesh = obj as Mesh;
    if (!mesh.isMesh || !mesh.material) return;
    if (Array.isArray(mesh.material)) {
      mesh.material = mesh.material.map((mat) =>
        mat.name === 'shirt' || mat.name === 'torso_shirt' ? mat.clone() : mat
      );
    } else if (mesh.material.name === 'shirt' || mesh.material.name === 'torso_shirt') {
      mesh.material = mesh.material.clone();
    }
  });
}

export type SiggiVariant = 'normal' | 'silhouette';

// Unlit and shared by every silhouette.
const SILHOUETTE_MATERIAL = new MeshBasicMaterial({ color: '#1a1a1a' });

function applySilhouette(scene: Group) {
  scene.traverse((obj) => {
    const mesh = obj as Mesh;
    if (!mesh.isMesh || !mesh.material) return;
    mesh.material = Array.isArray(mesh.material)
      ? mesh.material.map(() => SILHOUETTE_MATERIAL)
      : SILHOUETTE_MATERIAL;
  });
}

/** Mutates and returns a freshly cloned template. */
export function prepareInstance(scene: Group, equipped: Equipped, variant?: SiggiVariant): Group {
  if (variant === 'silhouette') {
    // Silhouette before applyEquipped: the shirt material is still the shared
    // template one here, and recolouring it would repaint every Siggi.
    fitToView(scene);
    applySilhouette(scene);
    applyEquipped(scene, equipped);
    return scene;
  }
  isolateMutatedMaterials(scene);
  fitToView(scene);
  applyEquipped(scene, equipped);
  return scene;
}
