import { useEffect, useMemo, useRef, useState } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import {
  CHARACTER_RIG_BONES,
  useGLBAnimationController,
} from '@/experience/character/CharacterRigController';
import type { AnimationClipInfo, AssetLoadStatus } from '@/types/animation';
import { MODEL_ASSETS } from '@/utils/assetPaths';
import { disposeObject3D } from '@/utils/threeCleanup';

export interface CharacterModelStats {
  meshCount: number;
  boneCount: number;
  triangleCount: number;
  capabilities: {
    idleAndCore: boolean;
    locomotion: boolean;
    phoneRetrieval: boolean;
    thumbTapping: boolean;
  };
}

interface CharacterModelActorProps {
  assetUrl?: string;
  activeClipName: string;
  isPlaying: boolean;
  playbackSpeed: number;
  resetCounter: number;
  showSkeleton: boolean;
  turntableEnabled: boolean;
  onStatusChange: (status: AssetLoadStatus, error?: string | null) => void;
  onClipsLoaded: (clips: AnimationClipInfo[]) => void;
  onProgress: (normalizedTime: number) => void;
  onStatsLoaded: (stats: CharacterModelStats) => void;
}

interface LoadedCharacterState {
  scene: THREE.Group;
  animations: THREE.AnimationClip[];
}

export function CharacterModelActor({
  assetUrl = MODEL_ASSETS.character,
  activeClipName,
  isPlaying,
  playbackSpeed,
  resetCounter,
  showSkeleton,
  turntableEnabled,
  onStatusChange,
  onClipsLoaded,
  onProgress,
  onStatsLoaded,
}: CharacterModelActorProps) {
  const [loaded, setLoaded] = useState<LoadedCharacterState | null>(null);
  const wrapperRef = useRef<THREE.Group | null>(null);

  useEffect(() => {
    let cancelled = false;
    let activeScene: THREE.Group | null = null;
    const loader = new GLTFLoader();

    onStatusChange('loading', null);

    loader.load(
      assetUrl,
      (gltf) => {
        if (cancelled) {
          disposeObject3D(gltf.scene);
          return;
        }

        const boneNames = new Set<string>();
        let meshCount = 0;
        let triangleCount = 0;

        // Align character forward direction to Three.js +Z (Blender +Y maps to -Z under glTF Y-up)
        gltf.scene.rotation.y = Math.PI;

        gltf.scene.traverse((child) => {
          if (child instanceof THREE.Bone) {
            boneNames.add(child.name);
          }
          if (child instanceof THREE.Mesh) {
            meshCount += 1;
            const mesh = child as THREE.Mesh<
              THREE.BufferGeometry,
              THREE.Material | THREE.Material[]
            >;
            mesh.castShadow = true;
            mesh.receiveShadow = true;
            mesh.frustumCulled = false;

            const indexAttr = mesh.geometry.getIndex();
            const posAttr = mesh.geometry.getAttribute('position');
            if (indexAttr) {
              triangleCount += Math.floor(indexAttr.count / 3);
            } else if (posAttr) {
              triangleCount += Math.floor(posAttr.count / 3);
            }
          }
        });

        const hasAll = (list: readonly string[]) => list.every((name) => boneNames.has(name));

        onStatsLoaded({
          meshCount,
          boneCount: boneNames.size,
          triangleCount,
          capabilities: {
            idleAndCore: hasAll(CHARACTER_RIG_BONES.core),
            locomotion: hasAll(CHARACTER_RIG_BONES.locomotion),
            phoneRetrieval: hasAll(CHARACTER_RIG_BONES.phoneRetrieval),
            thumbTapping: hasAll(CHARACTER_RIG_BONES.thumbTapping),
          },
        });

        activeScene = gltf.scene;
        setLoaded({
          scene: gltf.scene,
          animations: gltf.animations,
        });
        onStatusChange('ready', null);
      },
      undefined,
      (error) => {
        if (cancelled) {
          return;
        }
        const message =
          error instanceof Error ? error.message : `Failed to load character GLB at ${assetUrl}`;
        onStatusChange('error', message);
      },
    );

    return () => {
      cancelled = true;
      if (activeScene) {
        disposeObject3D(activeScene);
        activeScene = null;
      }
    };
  }, [assetUrl, onStatsLoaded, onStatusChange]);

  const skeletonHelper = useMemo(() => {
    if (!loaded || !showSkeleton) {
      return null;
    }

    const helper = new THREE.SkeletonHelper(loaded.scene);
    const mat = helper.material;
    if (mat instanceof THREE.LineBasicMaterial) {
      mat.depthTest = false;
      mat.transparent = true;
      mat.opacity = 0.85;
    }
    return helper;
  }, [loaded, showSkeleton]);

  useEffect(() => {
    if (!skeletonHelper) {
      return;
    }
    return () => {
      skeletonHelper.geometry.dispose();
      if (Array.isArray(skeletonHelper.material)) {
        for (const item of skeletonHelper.material) {
          item.dispose();
        }
      } else {
        skeletonHelper.material.dispose();
      }
    };
  }, [skeletonHelper]);

  useGLBAnimationController({
    root: loaded?.scene ?? null,
    animations: loaded?.animations ?? [],
    activeClipName,
    isPlaying,
    playbackSpeed,
    resetCounter,
    crossFadeDuration: 0.25,
    onClipsLoaded,
    onProgress,
  });

  useFrame((_, delta) => {
    const group = wrapperRef.current;
    if (!group) {
      return;
    }
    if (turntableEnabled) {
      group.rotation.y += Math.min(delta, 0.05) * 0.45;
    }
  });

  if (!loaded) {
    return null;
  }

  return (
    <group ref={wrapperRef}>
      <primitive object={loaded.scene} />
      {showSkeleton && skeletonHelper && <primitive object={skeletonHelper} />}
    </group>
  );
}
