import * as THREE from 'three';

const TEXTURE_KEYS = [
  'map',
  'normalMap',
  'roughnessMap',
  'metalnessMap',
  'aoMap',
  'emissiveMap',
  'alphaMap',
  'bumpMap',
  'displacementMap',
  'envMap',
  'lightMap',
] as const;

export interface DisposeOptions {
  disposeTextures?: boolean;
}

export function disposeMaterial(
  material: THREE.Material,
  options: DisposeOptions = { disposeTextures: true },
): void {
  if (options.disposeTextures) {
    const record = material as unknown as Record<string, unknown>;
    for (const key of TEXTURE_KEYS) {
      const candidate = record[key];
      if (candidate instanceof THREE.Texture) {
        candidate.dispose();
      }
    }
  }
  material.dispose();
}

export function disposeObject3D(
  root: THREE.Object3D | null | undefined,
  options: DisposeOptions = { disposeTextures: true },
): void {
  if (!root) {
    return;
  }

  root.traverse((child) => {
    if (child instanceof THREE.Mesh) {
      const mesh = child as THREE.Mesh<THREE.BufferGeometry, THREE.Material | THREE.Material[]>;
      mesh.geometry?.dispose();
      if (Array.isArray(mesh.material)) {
        for (const mat of mesh.material) {
          disposeMaterial(mat, options);
        }
      } else if (mesh.material) {
        disposeMaterial(mesh.material, options);
      }
    }
  });
}

export function disposeAnimationMixer(
  mixer: THREE.AnimationMixer | null | undefined,
  root?: THREE.Object3D | null,
): void {
  if (!mixer) {
    return;
  }
  mixer.stopAllAction();
  if (root) {
    mixer.uncacheRoot(root);
  }
}
