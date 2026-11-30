import { useEffect, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import type { AnimationClipInfo } from '@/types/animation';
import type { InteractionState } from '@/types/interaction';
import { disposeAnimationMixer } from '@/utils/threeCleanup';

export type CharacterActionKey = 'idle' | 'walk' | 'checkNotification' | 'holdPhone';

export const CHARACTER_ACTION_BY_STATE: Record<InteractionState, CharacterActionKey> = {
  CITY_IDLE: 'idle',
  CHARACTER_WALKING: 'walk',
  NOTIFICATION_RECEIVED: 'checkNotification',
  PHONE_RETRIEVAL: 'holdPhone',
  PHONE_VISIBLE: 'holdPhone',
  NOTIFICATION_OPENED: 'holdPhone',
  CAMERA_TRANSITION: 'holdPhone',
  PORTFOLIO_ACTIVE: 'holdPhone',
  RETURN_TO_WORLD: 'idle',
};

export const CHARACTER_ANIMATION_CLIPS = {
  idle: 'Idle',
  walk: 'Walk',
} as const;

export const CHARACTER_RIG_BONES = {
  core: [
    'Root',
    'J_Bip_C_Hips',
    'J_Bip_C_Spine',
    'J_Bip_C_Chest',
    'J_Bip_C_UpperChest',
    'J_Bip_C_Neck',
    'J_Bip_C_Head',
  ],
  locomotion: [
    'J_Bip_L_UpperLeg',
    'J_Bip_L_LowerLeg',
    'J_Bip_L_Foot',
    'J_Bip_L_ToeBase',
    'J_Bip_R_UpperLeg',
    'J_Bip_R_LowerLeg',
    'J_Bip_R_Foot',
    'J_Bip_R_ToeBase',
  ],
  phoneRetrieval: [
    'J_Bip_R_Shoulder',
    'J_Bip_R_UpperArm',
    'J_Bip_R_LowerArm',
    'J_Bip_R_Hand',
    'J_Bip_L_Shoulder',
    'J_Bip_L_UpperArm',
    'J_Bip_L_LowerArm',
    'J_Bip_L_Hand',
  ],
  thumbTapping: [
    'J_Bip_R_Thumb1',
    'J_Bip_R_Thumb2',
    'J_Bip_R_Thumb3',
    'J_Bip_R_Index1',
    'J_Bip_R_Middle1',
    'J_Bip_R_Ring1',
    'J_Bip_R_Little1',
  ],
} as const;

export interface GLBAnimationControllerOptions {
  root: THREE.Object3D | null;
  animations: THREE.AnimationClip[];
  activeClipName: string | null;
  isPlaying: boolean;
  playbackSpeed: number;
  resetCounter: number;
  crossFadeDuration?: number;
  onClipsLoaded?: (clips: AnimationClipInfo[]) => void;
  onProgress?: (normalizedTime: number) => void;
}

/**
 * Shared Three.js AnimationMixer controller for Blender-exported GLB assets.
 * Handles clip discovery, smooth optional cross-fading, play/pause/reset,
 * playback speed, and strict disposal.
 */
export function useGLBAnimationController({
  root,
  animations,
  activeClipName,
  isPlaying,
  playbackSpeed,
  resetCounter,
  crossFadeDuration = 0,
  onClipsLoaded,
  onProgress,
}: GLBAnimationControllerOptions): void {
  const mixerRef = useRef<THREE.AnimationMixer | null>(null);
  const actionRef = useRef<THREE.AnimationAction | null>(null);
  const prevResetRef = useRef(resetCounter);
  const isPlayingRef = useRef(isPlaying);
  const lastReportedRef = useRef(-1);

  useEffect(() => {
    if (!root) {
      return;
    }

    const mixer = new THREE.AnimationMixer(root);
    mixerRef.current = mixer;

    onClipsLoaded?.(
      animations.map((clip) => ({
        name: clip.name,
        duration: clip.duration,
      })),
    );

    return () => {
      actionRef.current = null;
      disposeAnimationMixer(mixer, root);
      mixerRef.current = null;
    };
  }, [root, animations, onClipsLoaded]);

  useEffect(() => {
    const mixer = mixerRef.current;
    if (!mixer || animations.length === 0) {
      return;
    }

    const selectedClip =
      animations.find((clip) => clip.name === activeClipName) ?? animations[0] ?? null;

    const didReset = prevResetRef.current !== resetCounter;
    prevResetRef.current = resetCounter;

    if (!selectedClip) {
      mixer.stopAllAction();
      actionRef.current = null;
      return;
    }

    const previousAction = actionRef.current;
    const nextAction = mixer.clipAction(selectedClip);

    nextAction.reset();
    nextAction.setEffectiveTimeScale(1);
    nextAction.setEffectiveWeight(1);
    nextAction.setLoop(THREE.LoopRepeat, Infinity);
    nextAction.paused = !isPlayingRef.current;

    if (
      !didReset &&
      crossFadeDuration > 0 &&
      isPlayingRef.current &&
      previousAction &&
      previousAction !== nextAction
    ) {
      nextAction.play();
      previousAction.crossFadeTo(nextAction, crossFadeDuration, false);
    } else {
      mixer.stopAllAction();
      nextAction.play();
      mixer.update(0);
    }

    actionRef.current = nextAction;
  }, [root, animations, activeClipName, resetCounter, crossFadeDuration]);

  useEffect(() => {
    isPlayingRef.current = isPlaying;
    const action = actionRef.current;
    if (!action) {
      return;
    }
    action.paused = !isPlaying;
  }, [isPlaying]);

  useEffect(() => {
    const mixer = mixerRef.current;
    if (!mixer) {
      return;
    }
    mixer.timeScale = playbackSpeed;
  }, [playbackSpeed]);

  useFrame((_, delta) => {
    const mixer = mixerRef.current;
    const action = actionRef.current;
    if (!mixer || !action) {
      return;
    }

    const clampedDelta = Math.min(delta, 0.05);
    if (isPlaying) {
      mixer.update(clampedDelta);
    }

    const duration = action.getClip().duration;
    if (duration > 0 && onProgress) {
      const normalized = (action.time % duration) / duration;
      if (Math.abs(normalized - lastReportedRef.current) > 0.01) {
        lastReportedRef.current = normalized;
        onProgress(normalized);
      }
    }
  });
}
