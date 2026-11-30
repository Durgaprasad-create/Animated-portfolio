import { useCallback, useRef, useState } from 'react';
import * as THREE from 'three';
import { OpeningWalkCameraRig } from '@/experience/camera/OpeningWalkCameraRig';
import { SceneWalkCharacter } from '@/experience/character/SceneWalkCharacter';
import { WALK_SCENE_BOUNDS, type GroundHeight } from '@/experience/character/walkGrounding';
import type { AssetLoadStatus } from '@/types/animation';
import type { InteractionState } from '@/types/interaction';

interface MorningWalkExperienceProps {
  groundHeight: GroundHeight;
  interactionState?: InteractionState;
  reducedMotion?: boolean;
  onCharacterStatusChange?: (status: AssetLoadStatus, error?: string | null) => void;
  onLoopWrap?: () => void;
  onOpenNotification?: () => void;
}

/**
 * Integrates the character, attached
 * smartphone prop, and GSAP over-the-shoulder/screen camera choreography.
 */
export function MorningWalkExperience({
  groundHeight,
  interactionState = 'CHARACTER_WALKING',
  reducedMotion = false,
  onCharacterStatusChange,
  onLoopWrap,
  onOpenNotification,
}: MorningWalkExperienceProps) {
  const characterWorldPosRef = useRef(
    new THREE.Vector3(
      WALK_SCENE_BOUNDS.startX,
      groundHeight(WALK_SCENE_BOUNDS.startX, WALK_SCENE_BOUNDS.startZ),
      WALK_SCENE_BOUNDS.startZ,
    ),
  );
  const phoneWorldPosRef = useRef(new THREE.Vector3());
  const phoneWorldNormalRef = useRef(new THREE.Vector3(0.32, 0.25, 0.91));
  const [teleportToken, setTeleportToken] = useState(0);

  const handleCycleWrap = useCallback(() => {
    setTeleportToken((token) => token + 1);
    onLoopWrap?.();
  }, [onLoopWrap]);

  const handlePhoneTransformUpdate = useCallback((pos: THREE.Vector3, normal: THREE.Vector3) => {
    phoneWorldPosRef.current.copy(pos);
    phoneWorldNormalRef.current.copy(normal);
  }, []);

  return (
    <>
      <SceneWalkCharacter
        groundHeight={groundHeight}
        worldPositionRef={characterWorldPosRef}
        interactionState={interactionState}
        reducedMotion={reducedMotion}
        onStatusChange={onCharacterStatusChange}
        onCycleWrap={handleCycleWrap}
        onOpenNotification={onOpenNotification}
        onPhoneTransformUpdate={handlePhoneTransformUpdate}
      />

      <OpeningWalkCameraRig
        groundHeight={groundHeight}
        targetPositionRef={characterWorldPosRef}
        phoneWorldPosRef={phoneWorldPosRef}
        phoneWorldNormalRef={phoneWorldNormalRef}
        interactionState={interactionState}
        reducedMotion={reducedMotion}
        teleportToken={teleportToken}
      />
    </>
  );
}
