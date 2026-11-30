import { useEffect, useState } from 'react';
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { useGLBAnimationController } from '@/experience/character/CharacterRigController';
import { useAnimationLabStore } from '@/state/useAnimationLabStore';
import { MODEL_ASSETS } from '@/utils/assetPaths';
import { disposeObject3D } from '@/utils/threeCleanup';

interface LabModelActorProps {
  assetUrl?: string;
}

interface LoadedModelState {
  scene: THREE.Group;
  animations: THREE.AnimationClip[];
}

export function LabModelActor({ assetUrl = MODEL_ASSETS.testAnimation }: LabModelActorProps) {
  const [loadedModel, setLoadedModel] = useState<LoadedModelState | null>(null);

  const activeClipName = useAnimationLabStore((state) => state.activeClipName);
  const isPlaying = useAnimationLabStore((state) => state.isPlaying);
  const playbackSpeed = useAnimationLabStore((state) => state.playbackSpeed);
  const resetCounter = useAnimationLabStore((state) => state.resetCounter);
  const setLoadStatus = useAnimationLabStore((state) => state.setLoadStatus);
  const setClips = useAnimationLabStore((state) => state.setClips);
  const setNormalizedTime = useAnimationLabStore((state) => state.setNormalizedTime);

  useEffect(() => {
    let cancelled = false;
    let activeScene: THREE.Group | null = null;
    const loader = new GLTFLoader();

    setLoadStatus('loading', null);

    loader.load(
      assetUrl,
      (gltf) => {
        if (cancelled) {
          disposeObject3D(gltf.scene);
          return;
        }

        gltf.scene.traverse((child) => {
          if (child instanceof THREE.Mesh) {
            child.castShadow = true;
            child.receiveShadow = true;
          }
        });

        activeScene = gltf.scene;
        setLoadedModel({
          scene: gltf.scene,
          animations: gltf.animations,
        });
        setLoadStatus('ready', null);
      },
      undefined,
      (error) => {
        if (cancelled) {
          return;
        }
        const message =
          error instanceof Error ? error.message : `Failed to load GLB asset at ${assetUrl}`;
        setLoadStatus('error', message);
      },
    );

    return () => {
      cancelled = true;
      if (activeScene) {
        disposeObject3D(activeScene);
        activeScene = null;
      }
    };
  }, [assetUrl, setLoadStatus]);

  useGLBAnimationController({
    root: loadedModel?.scene ?? null,
    animations: loadedModel?.animations ?? [],
    activeClipName,
    isPlaying,
    playbackSpeed,
    resetCounter,
    onClipsLoaded: setClips,
    onProgress: setNormalizedTime,
  });

  if (!loadedModel) {
    return null;
  }

  return <primitive object={loadedModel.scene} />;
}
