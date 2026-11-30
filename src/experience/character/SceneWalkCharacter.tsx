import { useCallback, useEffect, useRef, useState, type MutableRefObject } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { CHARACTER_ANIMATION_CLIPS } from '@/experience/character/CharacterRigController';
import {
  WALK_SCENE_BOUNDS,
  applySecondaryWalkClothAndHairMotion,
  applySmartphoneHoldAndTapPose,
  applyWalkToePushOffRoll,
  computeZeroSlideStepAdvance,
  type GroundHeight,
  sampleWalkMinSoleY,
} from '@/experience/character/walkGrounding';
import { SmartphoneProp } from '@/experience/smartphone/SmartphoneProp';
import type { AssetLoadStatus } from '@/types/animation';
import type { InteractionState } from '@/types/interaction';
import { MODEL_ASSETS } from '@/utils/assetPaths';
import { disposeAnimationMixer, disposeObject3D } from '@/utils/threeCleanup';

interface SceneWalkCharacterProps {
  groundHeight: GroundHeight;
  worldPositionRef: MutableRefObject<THREE.Vector3>;
  interactionState?: InteractionState;
  reducedMotion?: boolean;
  onStatusChange?: (status: AssetLoadStatus, error?: string | null) => void;
  onCycleWrap?: () => void;
  onOpenNotification?: () => void;
  onPhoneTransformUpdate?: (worldPos: THREE.Vector3, worldNormal: THREE.Vector3) => void;
}

interface CharacterRuntimeState {
  scene: THREE.Group;
  mixer: THREE.AnimationMixer;
  walkAction: THREE.AnimationAction;
  idleAction: THREE.AnimationAction;
  bonesByName: Map<string, THREE.Bone>;
  restEulerByName: Map<string, THREE.Euler>;
  walkAnimatedBones: Set<string>;
  idleAnimatedBones: Set<string>;
  rightHandBone: THREE.Bone | null;
}

const WORLD_SUN_DIRECTION = new THREE.Vector3(-14, 22, -31).normalize();

const RIM_LIGHT_MATERIALS = new Set([
  'HAIR',
  'Tops',
  'Bottoms',
  'BackpackFabric',
  'BackpackPocket',
  'SneakerUpper',
  'SKIN',
  'AnkleSocks',
]);

function collectClipAnimatedBones(clip: THREE.AnimationClip): Set<string> {
  const names = new Set<string>();
  for (const track of clip.tracks) {
    const boneName = track.name.split('.')[0];
    if (boneName) {
      names.add(boneName);
    }
  }
  return names;
}

function applyAnimeMorningHarmonyShader(mat: THREE.Material, isDarkFabric: boolean): void {
  if (!(mat instanceof THREE.MeshStandardMaterial)) {
    return;
  }

  mat.roughness = Math.max(mat.roughness, 0.76);
  mat.envMapIntensity = 0.65;
  mat.customProgramCacheKey = () =>
    isDarkFabric ? 'anime-char-morning-dark-v3' : 'anime-char-morning-soft-v3';

  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uMorningSunDirection = { value: WORLD_SUN_DIRECTION };
    shader.fragmentShader = 'uniform vec3 uMorningSunDirection;\n' + shader.fragmentShader;
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <opaque_fragment>',
      `
      vec3 sunDir = mat3(viewMatrix) * uMorningSunDirection;
      vec3 skyDir = mat3(viewMatrix) * vec3(0.0, 1.0, 0.0);
      float edge = pow(1.0 - max(dot(normal, normalize(vViewPosition)), 0.0), 2.5);
      float sunFacing = smoothstep(-0.22, 0.78, dot(normal, sunDir));
      float skyFacing = 0.40 + 0.60 * max(dot(normal, skyDir), 0.0);
      outgoingLight += vec3(0.09, 0.12, 0.17) * skyFacing * ${isDarkFabric ? '0.20' : '0.10'};
      outgoingLight += vec3(1.0, 0.76, 0.49) * edge * sunFacing * ${isDarkFabric ? '0.085' : '0.045'};
      #include <opaque_fragment>`,
    );
  };
  mat.needsUpdate = true;
}

export function SceneWalkCharacter({
  groundHeight,
  worldPositionRef,
  interactionState = 'CHARACTER_WALKING',
  reducedMotion = false,
  onStatusChange,
  onCycleWrap,
  onOpenNotification,
  onPhoneTransformUpdate,
}: SceneWalkCharacterProps) {
  const [runtime, setRuntime] = useState<CharacterRuntimeState | null>(null);
  const groupRef = useRef<THREE.Group | null>(null);

  const prevFootZRef = useRef<{ left: number | null; right: number | null }>({
    left: null,
    right: null,
  });
  const walkBlendRef = useRef(interactionState === 'CHARACTER_WALKING' ? 1 : 0);
  const retrievalProgressRef = useRef(0);
  const noticeProgressRef = useRef(0);
  const tapProgressRef = useRef(0);

  const tmpLeftPosRef = useRef(new THREE.Vector3());
  const tmpRightPosRef = useRef(new THREE.Vector3());
  const tmpToePosRef = useRef(new THREE.Vector3());
  const elapsedRef = useRef(0);

  useEffect(() => {
    let cancelled = false;
    let activeRuntime: CharacterRuntimeState | null = null;
    const loader = new GLTFLoader();

    onStatusChange?.('loading', null);

    loader.load(
      MODEL_ASSETS.character,
      (gltf) => {
        if (cancelled) {
          disposeObject3D(gltf.scene, { disposeTextures: true });
          return;
        }

        gltf.scene.rotation.y = 0;

        const bonesByName = new Map<string, THREE.Bone>();
        const restEulerByName = new Map<string, THREE.Euler>();
        const patchedMats = new Set<string>();

        gltf.scene.traverse((child) => {
          if (child instanceof THREE.Bone) {
            const bone = child as THREE.Bone;
            bonesByName.set(bone.name, bone);
            restEulerByName.set(bone.name, bone.rotation.clone());
          }

          if (child instanceof THREE.Mesh) {
            const mesh = child as THREE.Mesh<
              THREE.BufferGeometry,
              THREE.Material | THREE.Material[]
            >;
            mesh.castShadow = true;
            mesh.receiveShadow = true;
            mesh.frustumCulled = false;

            const materials = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
            for (const mat of materials) {
              if (!mat || patchedMats.has(mat.uuid)) {
                continue;
              }
              patchedMats.add(mat.uuid);
              const matKey = mat.name;
              const matchesTarget = Array.from(RIM_LIGHT_MATERIALS).some((key) =>
                matKey.includes(key),
              );
              if (matchesTarget) {
                const isDark =
                  matKey.includes('HAIR') ||
                  matKey.includes('Tops') ||
                  matKey.includes('Bottoms') ||
                  matKey.includes('Backpack') ||
                  matKey.includes('SneakerUpper') ||
                  matKey.includes('AnkleSocks');
                applyAnimeMorningHarmonyShader(mat, isDark);
              }
            }
          }
        });

        const mixer = new THREE.AnimationMixer(gltf.scene);
        const walkClip =
          gltf.animations.find((clip) => clip.name === CHARACTER_ANIMATION_CLIPS.walk) ??
          gltf.animations[0];
        const idleClip =
          gltf.animations.find((clip) => clip.name === CHARACTER_ANIMATION_CLIPS.idle) ?? walkClip;

        if (!walkClip || !idleClip) {
          disposeAnimationMixer(mixer, gltf.scene);
          disposeObject3D(gltf.scene, { disposeTextures: true });
          onStatusChange?.('error', 'Walk or Idle animation clip missing in character GLB.');
          return;
        }

        const walkAction = mixer.clipAction(walkClip);
        const idleAction = mixer.clipAction(idleClip);

        walkAction.reset();
        walkAction.setLoop(THREE.LoopRepeat, Infinity);
        walkAction.setEffectiveWeight(1);
        walkAction.time = 0.08;
        walkAction.play();

        idleAction.reset();
        idleAction.setLoop(THREE.LoopRepeat, Infinity);
        idleAction.setEffectiveWeight(0);
        idleAction.play();

        mixer.update(0);

        applyWalkToePushOffRoll(bonesByName, walkAction.time / Math.max(walkClip.duration, 0.01));
        gltf.scene.updateMatrixWorld(true);

        const initialLift = -sampleWalkMinSoleY(
          walkAction.time / Math.max(walkClip.duration, 0.01),
        );
        worldPositionRef.current.set(
          WALK_SCENE_BOUNDS.startX,
          groundHeight(WALK_SCENE_BOUNDS.startX, WALK_SCENE_BOUNDS.startZ) + initialLift,
          WALK_SCENE_BOUNDS.startZ,
        );

        activeRuntime = {
          scene: gltf.scene,
          mixer,
          walkAction,
          idleAction,
          bonesByName,
          restEulerByName,
          walkAnimatedBones: collectClipAnimatedBones(walkClip),
          idleAnimatedBones: collectClipAnimatedBones(idleClip),
          rightHandBone: bonesByName.get('J_Bip_R_Hand') ?? null,
        };
        setRuntime(activeRuntime);
        onStatusChange?.('ready', null);
      },
      undefined,
      (error) => {
        if (cancelled) {
          return;
        }
        const message =
          error instanceof Error ? error.message : 'Unable to load character GLB asset.';
        onStatusChange?.('error', message);
      },
    );

    return () => {
      cancelled = true;
      prevFootZRef.current = { left: null, right: null };
      if (activeRuntime) {
        disposeAnimationMixer(activeRuntime.mixer, activeRuntime.scene);
        disposeObject3D(activeRuntime.scene, { disposeTextures: true });
        activeRuntime = null;
      }
      setRuntime(null);
    };
  }, [groundHeight, onStatusChange, worldPositionRef]);

  // Reset foot tracking cleanly when transitioning back to active walking
  useEffect(() => {
    if (interactionState === 'CHARACTER_WALKING') {
      prevFootZRef.current = { left: null, right: null };
    }
    if (interactionState !== 'NOTIFICATION_OPENED') {
      tapProgressRef.current = 0;
    }
  }, [interactionState]);

  const handlePhonePositionCallback = useCallback(
    (pos: THREE.Vector3, normal: THREE.Vector3) => {
      onPhoneTransformUpdate?.(pos, normal);
    },
    [onPhoneTransformUpdate],
  );

  useFrame((_, rawDelta) => {
    const group = groupRef.current;
    if (!runtime || !group) {
      return;
    }

    const delta = Math.min(rawDelta, 0.05);
    elapsedRef.current += delta;

    const isWalkingTarget = interactionState === 'CHARACTER_WALKING';
    const isPhoneHeld =
      interactionState === 'PHONE_RETRIEVAL' ||
      interactionState === 'PHONE_VISIBLE' ||
      interactionState === 'NOTIFICATION_OPENED' ||
      interactionState === 'CAMERA_TRANSITION' ||
      interactionState === 'PORTFOLIO_ACTIVE';
    const isNotified = interactionState === 'NOTIFICATION_RECEIVED';

    const blendSpeed = reducedMotion ? 16 : 6.2;
    walkBlendRef.current = THREE.MathUtils.damp(
      walkBlendRef.current,
      isWalkingTarget ? 1 : 0,
      blendSpeed,
      delta,
    );
    const walkWeight = walkBlendRef.current;

    const poseDelta = Math.min(rawDelta, 0.14);
    const retrievalRate =
      interactionState === 'PHONE_VISIBLE' ||
      interactionState === 'NOTIFICATION_OPENED' ||
      interactionState === 'CAMERA_TRANSITION' ||
      interactionState === 'PORTFOLIO_ACTIVE'
        ? 9.5
        : 5.8;

    retrievalProgressRef.current = THREE.MathUtils.damp(
      retrievalProgressRef.current,
      isPhoneHeld ? 1 : 0,
      reducedMotion ? 18 : retrievalRate,
      poseDelta,
    );
    noticeProgressRef.current = THREE.MathUtils.damp(
      noticeProgressRef.current,
      isNotified ? 1 : 0,
      8.0,
      poseDelta,
    );

    if (interactionState === 'NOTIFICATION_OPENED') {
      tapProgressRef.current = Math.min(1, tapProgressRef.current + delta / 0.36);
    }

    runtime.walkAction.setEffectiveWeight(walkWeight);
    runtime.idleAction.setEffectiveWeight(1 - walkWeight);
    runtime.mixer.update(delta);

    const clipDuration =
      runtime.walkAction.getClip().duration || WALK_SCENE_BOUNDS.defaultCycleDurationSec;
    const normalizedPhase =
      (((runtime.walkAction.time % clipDuration) + clipDuration) % clipDuration) / clipDuration;

    if (walkWeight > 0.02) {
      applyWalkToePushOffRoll(runtime.bonesByName, normalizedPhase);
    }

    // Secondary motion on hair locks, hood & drawstrings synced gently across Idle & Walk
    const activeAnimSet = walkWeight > 0.5 ? runtime.walkAnimatedBones : runtime.idleAnimatedBones;
    applySecondaryWalkClothAndHairMotion(
      runtime.bonesByName,
      runtime.restEulerByName,
      activeAnimSet,
      normalizedPhase,
      elapsedRef.current,
      reducedMotion ? 0.16 : isPhoneHeld ? 0.42 : 1,
    );

    // Layer procedural smartphone retrieval, holding & thumb-tap pose over upper body
    applySmartphoneHoldAndTapPose(
      runtime.bonesByName,
      retrievalProgressRef.current,
      tapProgressRef.current,
      noticeProgressRef.current,
    );

    group.updateMatrixWorld(true);

    // Zero-slide stance foot advancement weighted smoothly by active walk gate
    const lFoot = runtime.bonesByName.get('J_Bip_L_Foot');
    const lToe = runtime.bonesByName.get('J_Bip_L_ToeBase');
    const rFoot = runtime.bonesByName.get('J_Bip_R_Foot');
    const rToe = runtime.bonesByName.get('J_Bip_R_ToeBase');

    let leftHeight = 0;
    let rightHeight = 0;
    let leftDeltaZ = 0;
    let rightDeltaZ = 0;

    if (lFoot && lToe && rFoot && rToe) {
      lFoot.getWorldPosition(tmpLeftPosRef.current);
      lToe.getWorldPosition(tmpToePosRef.current);
      tmpLeftPosRef.current.lerp(tmpToePosRef.current, 0.45);
      group.worldToLocal(tmpLeftPosRef.current);
      leftHeight = tmpLeftPosRef.current.y;

      rFoot.getWorldPosition(tmpRightPosRef.current);
      rToe.getWorldPosition(tmpToePosRef.current);
      tmpRightPosRef.current.lerp(tmpToePosRef.current, 0.45);
      group.worldToLocal(tmpRightPosRef.current);
      rightHeight = tmpRightPosRef.current.y;

      if (prevFootZRef.current.left !== null && prevFootZRef.current.right !== null) {
        leftDeltaZ = tmpLeftPosRef.current.z - prevFootZRef.current.left;
        rightDeltaZ = tmpRightPosRef.current.z - prevFootZRef.current.right;
      }

      prevFootZRef.current.left = tmpLeftPosRef.current.z;
      prevFootZRef.current.right = tmpRightPosRef.current.z;
    }

    if (walkWeight > 0.04) {
      const advanceZ = computeZeroSlideStepAdvance({
        deltaSec: delta,
        cycleDurationSec: clipDuration,
        leftDeltaZ,
        rightDeltaZ,
        leftHeightY: leftHeight,
        rightHeightY: rightHeight,
      });

      worldPositionRef.current.z -= advanceZ * walkWeight;
      if (worldPositionRef.current.z <= WALK_SCENE_BOUNDS.loopResetZ) {
        worldPositionRef.current.z = WALK_SCENE_BOUNDS.startZ;
        prevFootZRef.current = { left: null, right: null };
        onCycleWrap?.();
      }
    }

    const walkLiftY = -sampleWalkMinSoleY(normalizedPhase);
    const blendedLiftY = walkLiftY * walkWeight;
    worldPositionRef.current.y =
      groundHeight(worldPositionRef.current.x, worldPositionRef.current.z) + blendedLiftY;

    group.position.copy(worldPositionRef.current);
  });

  if (!runtime) {
    return null;
  }

  return (
    <>
      <group
        ref={groupRef}
        position={[
          WALK_SCENE_BOUNDS.startX,
          groundHeight(WALK_SCENE_BOUNDS.startX, WALK_SCENE_BOUNDS.startZ),
          WALK_SCENE_BOUNDS.startZ,
        ]}
      >
        <primitive object={runtime.scene} />
      </group>
      <SmartphoneProp
        handBone={runtime.rightHandBone}
        interactionState={interactionState}
        retrievalProgressRef={retrievalProgressRef}
        onOpenNotification={onOpenNotification}
        onPhoneWorldPosition={handlePhonePositionCallback}
      />
    </>
  );
}
