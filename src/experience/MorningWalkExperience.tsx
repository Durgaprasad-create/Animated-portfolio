import { useCallback, useRef, useState } from 'react';
import * as THREE from 'three';
import { OpeningWalkCameraRig } from '@/experience/camera/OpeningWalkCameraRig';
import { SceneWalkCharacter } from '@/experience/character/SceneWalkCharacter';
import { WALK_SCENE_BOUNDS, roadCrownY } from '@/experience/character/walkGrounding';
import { MorningStreetScene } from '@/experience/environment/MorningStreetScene';
import type { AssetLoadStatus } from '@/types/animation';
import type { InteractionState } from '@/types/interaction';

interface MorningWalkExperienceProps {
  interactionState?: InteractionState;
  reducedMotion?: boolean;
  onCharacterStatusChange?: (status: AssetLoadStatus, error?: string | null) => void;
  onEnvironmentStatusChange?: (status: AssetLoadStatus, error?: string | null) => void;
  onLoopWrap?: () => void;
  onOpenNotification?: () => void;
}

/**
 * Integrates the approved anime character, morning street environment, attached
 * smartphone prop, and GSAP over-the-shoulder/screen camera choreography.
 */
export function MorningWalkExperience({
  interactionState = 'CHARACTER_WALKING',
  reducedMotion = false,
  onCharacterStatusChange,
  onEnvironmentStatusChange,
  onLoopWrap,
  onOpenNotification,
}: MorningWalkExperienceProps) {
  const characterWorldPosRef = useRef(
    new THREE.Vector3(WALK_SCENE_BOUNDS.startX, roadCrownY(0), WALK_SCENE_BOUNDS.startZ),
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
      <MorningStreetScene
        windEnabled
        fogEnabled
        sunMood="earlyMorning"
        reducedMotion={reducedMotion}
        shadowFocusRef={characterWorldPosRef}
        onStatusChange={onEnvironmentStatusChange}
      />

      {/* Soft morning sky bounce light from behind camera so dark hoodie/hair retain pastel anime nuance */}
      <directionalLight position={[3, 3.5, 8]} intensity={0.36} color="#E2E9F5" />

      <SceneWalkCharacter
        worldPositionRef={characterWorldPosRef}
        interactionState={interactionState}
        reducedMotion={reducedMotion}
        onStatusChange={onCharacterStatusChange}
        onCycleWrap={handleCycleWrap}
        onOpenNotification={onOpenNotification}
        onPhoneTransformUpdate={handlePhoneTransformUpdate}
      />

      <OpeningWalkCameraRig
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
