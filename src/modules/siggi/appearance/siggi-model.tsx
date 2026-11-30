import { Canvas, useFrame, useThree } from '@react-three/fiber/native';
import { Asset } from 'expo-asset';
import { File } from 'expo-file-system';
import * as LegacyFileSystem from 'expo-file-system/legacy';
import {
  Component,
  useEffect,
  useImperativeHandle,
  useRef,
  useState,
  type ReactNode,
  type RefObject,
} from 'react';
import { Image, View, StyleSheet } from 'react-native';
import {
  Box3,
  LinearFilter,
  LinearMipmapLinearFilter,
  RepeatWrapping,
  Texture,
  Vector3,
  type Group,
  type Object3D,
} from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';

import { type Equipped } from '@/data/siggi-cosmetics';
import { applyEquipped, prepareInstance, shirtColor, type SiggiVariant } from './siggi-instance';
import { renderAndSnapshot, type SiggiSnapshotHandle } from './snapshot';
import { IDLE_POSE, walkPose } from './walk-cycle';

export type { SiggiSnapshotHandle } from './snapshot';

// GLTFLoader decodes textures with a DOM ImageLoader that RN lacks. The plugin
// below writes the embedded PNG to a cache file and builds an expo-gl texture
// instead (no downloadAsync, which hangs on file://). It always resolves within
// the timeout, null meaning untextured, so parse() can never hang.
const TEXTURE_TIMEOUT_MS = 8000;
const B64 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';

function base64FromBytes(bytes: Uint8Array): string {
  let out = '';
  for (let i = 0; i < bytes.length; i += 3) {
    const b0 = bytes[i];
    const b1 = i + 1 < bytes.length ? bytes[i + 1] : 0;
    const b2 = i + 2 < bytes.length ? bytes[i + 2] : 0;
    out += B64[b0 >> 2];
    out += B64[((b0 & 3) << 4) | (b1 >> 4)];
    out += i + 1 < bytes.length ? B64[((b1 & 15) << 2) | (b2 >> 6)] : '=';
    out += i + 2 < bytes.length ? B64[b2 & 63] : '=';
  }
  return out;
}

function getImageSize(uri: string): Promise<{ width: number; height: number }> {
  return new Promise((resolve, reject) =>
    Image.getSize(uri, (width, height) => resolve({ width, height }), reject)
  );
}

async function buildExpoTexture(localUri: string): Promise<Texture> {
  const { width, height } = await getImageSize(localUri);
  // expo-gl uploads natively from an Asset with localUri set directly.
  const asset = Asset.fromURI(localUri);
  asset.localUri = localUri;
  (asset as { width?: number }).width = width;
  (asset as { height?: number }).height = height;
  const texture = new Texture();
  texture.image = { data: asset, width, height };
  (texture as { isDataTexture?: boolean }).isDataTexture = true;
  texture.flipY = false; // glTF convention
  texture.wrapS = RepeatWrapping;
  texture.wrapT = RepeatWrapping;
  texture.minFilter = LinearMipmapLinearFilter;
  texture.magFilter = LinearFilter;
  texture.needsUpdate = true;
  return texture;
}

function withTimeout<T>(promise: Promise<T>, ms: number): Promise<T | null> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  return Promise.race([
    promise.catch(() => null),
    new Promise<null>((resolve) => {
      timer = setTimeout(() => resolve(null), ms);
    }),
  ]).finally(() => clearTimeout(timer));
}

type MinimalGltfParser = {
  json: {
    textures: { source: number }[];
    images: { uri?: string; bufferView?: number }[];
  };
  getDependency: (type: string, index: number) => Promise<ArrayBuffer>;
  associations: Map<object, unknown>;
};

function expoTexturePlugin(parser: MinimalGltfParser) {
  return {
    name: 'EXPO_embedded_texture',
    loadTexture(textureIndex: number): Promise<Texture | null> {
      return withTimeout(
        (async () => {
          const { json } = parser;
          const sourceDef = json.images[json.textures[textureIndex].source];
          let base64: string;
          if (typeof sourceDef.uri === 'string' && sourceDef.uri.startsWith('data:')) {
            base64 = sourceDef.uri.slice(sourceDef.uri.indexOf(',') + 1);
          } else if (sourceDef.bufferView !== undefined) {
            const bytes = new Uint8Array(await parser.getDependency('bufferView', sourceDef.bufferView));
            base64 = base64FromBytes(bytes);
          } else {
            return null;
          }
          const localUri = `${LegacyFileSystem.cacheDirectory}siggi-tex-${textureIndex}.png`;
          await LegacyFileSystem.writeAsStringAsync(localUri, base64, {
            encoding: LegacyFileSystem.EncodingType.Base64,
          });
          const texture = await buildExpoTexture(localUri);
          parser.associations.set(texture, { textures: textureIndex });
          return texture;
        })(),
        TEXTURE_TIMEOUT_MS
      );
    },
  };
}

// GLTFParser reads navigator.userAgent, which is undefined on Hermes and
// crashes the loader.
if (typeof navigator !== 'undefined' && (navigator as { userAgent?: string }).userAgent == null) {
  (navigator as { userAgent?: string }).userAgent = 'react-native';
}

// Lets callers fall back to a 2D avatar on devices without working GL.
class GlErrorBoundary extends Component<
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

// A caller-set yaw (wardrobe drag) wins over the idle spin. On
// frameloop='demand' a new yaw has to request its own frame.
function useYaw(group: React.RefObject<Group | null>, spin: boolean, yaw?: number) {
  const invalidate = useThree((state) => state.invalidate);
  useEffect(() => {
    invalidate();
  }, [yaw, invalidate]);
  useFrame((_, delta) => {
    if (!group.current) return;
    if (yaw !== undefined) group.current.rotation.y = yaw;
    else if (spin) group.current.rotation.y += delta * 0.6;
  });
}

// GLB limb groups have identity transforms (offsets live in the vertices), so
// their pivot is the model origin. We rotate about the top of each limb's
// bounding box instead: for rotation R about pivot p, position = p - R·p.
const LIMB_NAMES = ['legL', 'legR', 'armL', 'armR', 'tail'] as const;
const AXIS_X = new Vector3(1, 0, 0);
const AXIS_Y = new Vector3(0, 1, 0);
const pivotScratch = new Vector3();

type Joint = { node: Object3D; pivot: Vector3 };
type Joints = Partial<Record<(typeof LIMB_NAMES)[number], Joint>>;

function findJoint(scene: Group, name: string): Joint | undefined {
  const node = scene.getObjectByName(name);
  if (!node?.parent) return undefined;
  // Assumes the caller just ran scene.updateWorldMatrix(true, true).
  const box = new Box3().setFromObject(node);
  const center = box.getCenter(new Vector3());
  // node.position lives in parent space, so the pivot has to as well.
  const pivot = node.parent.worldToLocal(new Vector3(center.x, box.max.y, center.z));
  return { node, pivot };
}

function applyJoint({ node, pivot }: Joint, axis: Vector3, angle: number) {
  node.quaternion.setFromAxisAngle(axis, angle);
  node.position.copy(pivot).sub(pivotScratch.copy(pivot).applyQuaternion(node.quaternion));
}

function useWalkCycle(group: React.RefObject<Group | null>, scene: Group | null, walking: boolean) {
  const joints = useRef<Joints>({});
  const elapsed = useRef(0);
  const invalidate = useThree((state) => state.invalidate);

  // Stopping drops back to frameloop='demand'; without one more frame the
  // figure freezes mid-step.
  useEffect(() => {
    invalidate();
  }, [walking, invalidate]);

  useEffect(() => {
    if (!scene) {
      joints.current = {};
      return;
    }
    scene.updateWorldMatrix(true, true);
    const found: Joints = {};
    for (const name of LIMB_NAMES) {
      const joint = findJoint(scene, name);
      if (joint) found[name] = joint;
    }
    joints.current = found;
  }, [scene]);

  useFrame((_, delta) => {
    const { legL, legR, armL, armR, tail } = joints.current;
    if (!legL && !legR && !armL && !armR) return;
    if (walking) elapsed.current += delta;
    const pose = walking ? walkPose(elapsed.current) : IDLE_POSE;
    if (legL) applyJoint(legL, AXIS_X, pose.legL);
    if (legR) applyJoint(legR, AXIS_X, pose.legR);
    if (armL) applyJoint(armL, AXIS_X, pose.armL);
    if (armR) applyJoint(armR, AXIS_X, pose.armR);
    if (tail) applyJoint(tail, AXIS_Y, pose.tail);
    if (group.current) group.current.position.y = pose.bob;
  });
}

// Fallback if the GLB fails to load.
function SiggiPrimitive({ equipped, spin, yaw }: { equipped: Equipped; spin: boolean; yaw?: number }) {
  const color = shirtColor(equipped);
  const group = useRef<Group>(null);
  useYaw(group, spin, yaw);
  return (
    <group ref={group}>
      <mesh position={[0, 1.1, 0]}>
        <sphereGeometry args={[0.6, 24, 24]} />
        <meshStandardMaterial color="#ffe0b2" />
      </mesh>
      <mesh position={[0, 0, 0]}>
        <cylinderGeometry args={[0.55, 0.7, 1.2, 24]} />
        <meshStandardMaterial color={color} />
      </mesh>
      {equipped.hat && (
        <mesh position={[0, 1.7, 0]}>
          <coneGeometry args={[0.55, 0.5, 24]} />
          <meshStandardMaterial color="#8d6e63" />
        </mesh>
      )}
      {equipped.glasses && (
        <mesh position={[0, 1.15, 0.55]} rotation={[Math.PI / 2, 0, 0]}>
          <torusGeometry args={[0.25, 0.05, 12, 24]} />
          <meshStandardMaterial color="#212121" />
        </mesh>
      )}
    </group>
  );
}

// Parsed once per app; instances clone(true) it, which shares geometries,
// textures and materials by reference. prepareInstance clones the mutated
// shirt materials.
let siggiTemplatePromise: Promise<Group> | null = null;

export function loadSiggiTemplate(): Promise<Group> {
  if (!siggiTemplatePromise) {
    siggiTemplatePromise = (async () => {
      const asset = Asset.fromModule(require('@/assets/models/siggi.glb'));
      await asset.downloadAsync();
      const localUri = asset.localUri ?? asset.uri;
      const buffer = await new File(localUri).arrayBuffer();
      const loader = new GLTFLoader();
      loader.register(((parser: unknown) =>
        expoTexturePlugin(parser as MinimalGltfParser)) as Parameters<typeof loader.register>[0]);
      return new Promise<Group>((resolve, reject) => {
        loader.parse(buffer, '', (gltf) => resolve(gltf.scene), reject);
      });
    })().catch((err) => {
      // Reset so a later mount can retry.
      siggiTemplatePromise = null;
      throw err;
    });
  }
  return siggiTemplatePromise;
}

export async function createSiggiInstance(equipped: Equipped, variant?: SiggiVariant): Promise<Group> {
  const template = await loadSiggiTemplate();
  return prepareInstance(template.clone(true) as Group, equipped, variant);
}

function SiggiGlb({
  equipped,
  spin,
  yaw,
  walking,
}: {
  equipped: Equipped;
  spin: boolean;
  yaw?: number;
  walking: boolean;
}) {
  const [scene, setScene] = useState<Group | null>(null);
  const [failed, setFailed] = useState(false);
  const group = useRef<Group>(null);
  const equippedRef = useRef(equipped);
  equippedRef.current = equipped;

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const instance = await createSiggiInstance(equippedRef.current);
        if (cancelled) return;
        setScene(instance);
      } catch {
        if (!cancelled) setFailed(true);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const invalidate = useThree((state) => state.invalidate);
  useEffect(() => {
    if (!scene) return;
    applyEquipped(scene, equipped);
    invalidate(); // needed on frameloop='demand'
  }, [scene, equipped, invalidate]);

  useYaw(group, spin, yaw);
  useWalkCycle(group, scene, walking);

  if (failed) return <SiggiPrimitive equipped={equipped} spin={spin} yaw={yaw} />;
  if (!scene) return null;
  return (
    <group ref={group}>
      {/* dispose={null}: geometries/textures are shared with every other
          clone; R3F's default dispose would turn the others black. Accepted
          leak: each Canvas renderer's dispose listeners stay on them. */}
      <primitive object={scene} dispose={null} />
    </group>
  );
}

// Lives inside the Canvas to reach the r3f renderer/scene/camera.
function SnapshotBridge({ handleRef }: { handleRef: RefObject<SiggiSnapshotHandle | null> }) {
  const gl = useThree((state) => state.gl);
  const scene = useThree((state) => state.scene);
  const camera = useThree((state) => state.camera);
  useImperativeHandle(
    handleRef,
    () => ({ takeSnapshot: () => renderAndSnapshot(gl, scene, camera) }),
    [gl, scene, camera]
  );
  return null;
}

export function SiggiModel({
  equipped,
  interactive,
  onGlError,
  yaw,
  walking = false,
  cameraFov = 50,
  accessibilityLabel,
  snapshotRef,
}: {
  equipped: Equipped;
  interactive: boolean;
  onGlError?: () => void;
  /** Facing angle in radians; replaces the idle spin. */
  yaw?: number;
  /** Forces a live frameloop. */
  walking?: boolean;
  cameraFov?: number;
  /** Omitted = decorative; most hosts label their own touch target. */
  accessibilityLabel?: string;
  snapshotRef?: RefObject<SiggiSnapshotHandle | null>;
}) {
  return (
    // pointerEvents="none": r3f's own PanResponder would otherwise swallow
    // taps meant for an ancestor Pressable.
    <View
      style={StyleSheet.absoluteFill}
      pointerEvents="none"
      accessible={accessibilityLabel !== undefined}
      accessibilityRole={accessibilityLabel !== undefined ? 'image' : undefined}
      accessibilityLabel={accessibilityLabel}
      importantForAccessibility={accessibilityLabel !== undefined ? 'yes' : 'no-hide-descendants'}>
      <GlErrorBoundary onError={onGlError}>
        <Canvas
          camera={{ position: [0, 1, 4], fov: cameraFov }}
          // On-demand unless something moves, to spare the GPU.
          frameloop={interactive || walking ? 'always' : 'demand'}
          gl={{ powerPreference: 'low-power' }}
          // expo-gl returns undefined from get*InfoLog; three's shader check
          // calls .trim() on it and crashes release builds.
          onCreated={({ gl }) => {
            gl.debug.checkShaderErrors = false;
          }}>
          <ambientLight intensity={0.8} />
          <directionalLight position={[3, 5, 2]} intensity={0.6} />
          <SiggiGlb equipped={equipped} spin={interactive} yaw={yaw} walking={walking} />
          {snapshotRef && <SnapshotBridge handleRef={snapshotRef} />}
        </Canvas>
      </GlErrorBoundary>
    </View>
  );
}
