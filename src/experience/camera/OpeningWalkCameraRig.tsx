import { useEffect, useRef, type MutableRefObject } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import gsap from 'gsap';
import * as THREE from 'three';
import { type GroundHeight } from '@/experience/character/walkGrounding';
import type { InteractionState } from '@/types/interaction';

interface OpeningWalkCameraRigProps {
  groundHeight: GroundHeight;
  targetPositionRef: MutableRefObject<THREE.Vector3>;
  phoneWorldPosRef: MutableRefObject<THREE.Vector3>;
  phoneWorldNormalRef: MutableRefObject<THREE.Vector3>;
  interactionState?: InteractionState;
  reducedMotion?: boolean;
  teleportToken?: number;
}

const BASE_TRAIL_OFFSET = new THREE.Vector3(-1.34, 2.42, 5.65);
const BASE_LOOK_AHEAD = new THREE.Vector3(-0.78, 1.7, -11.5);
const OVER_SHOULDER_OFFSET = new THREE.Vector3(0.32, 1.54, 0.14);
const OVER_SHOULDER_FALLBACK_PHONE = new THREE.Vector3(0.16, 1.39, -0.3);

const BASE_FOV = 47;

/**
 * Orchestrates smooth rear-facing dolly tracking, visitor pointer parallax,
 * GSAP-eased over-the-shoulder phone framing, and camera push into the OLED screen.
 */
export function OpeningWalkCameraRig({
  groundHeight,
  targetPositionRef,
  phoneWorldPosRef,
  phoneWorldNormalRef,
  interactionState = 'CHARACTER_WALKING',
  reducedMotion = false,
  teleportToken = 0,
}: OpeningWalkCameraRigProps) {
  const camera = useThree((state) => state.camera);
  const cameraRef = useRef<THREE.Camera>(camera);
  const pointerTargetRef = useRef({ x: 0, y: 0 });
  const pointerDampedRef = useRef({ x: 0, y: 0 });

  const lookVecRef = useRef(new THREE.Vector3());
  const desiredPosRef = useRef(new THREE.Vector3());
  const blendedCamPosRef = useRef(new THREE.Vector3());
  const shoulderPosRef = useRef(new THREE.Vector3());
  const phoneLookRef = useRef(new THREE.Vector3());
  const screenEntryPosRef = useRef(new THREE.Vector3());

  const introProxyRef = useRef({ settleOffsetZ: 0.75, settleOffsetY: 0.22, fovBoost: 2.5 });
  const modeWeightsRef = useRef({ shoulder: 0, screenPush: 0 });
  const prevTeleportRef = useRef(teleportToken);

  useEffect(() => {
    cameraRef.current = camera;
  }, [camera]);

  // Subtle opening settle into walking tracking cadence
  useEffect(() => {
    const proxy = introProxyRef.current;
    const tween = gsap.to(proxy, {
      settleOffsetZ: 0,
      settleOffsetY: 0,
      fovBoost: 0,
      duration: reducedMotion ? 0.15 : 1.9,
      ease: 'power2.out',
    });

    return () => {
      tween.kill();
    };
  }, [reducedMotion]);

  const wantsShoulder =
    interactionState === 'PHONE_RETRIEVAL' ||
    interactionState === 'PHONE_VISIBLE' ||
    interactionState === 'NOTIFICATION_OPENED' ||
    interactionState === 'CAMERA_TRANSITION' ||
    interactionState === 'PORTFOLIO_ACTIVE';

  const wantsScreenPush =
    interactionState === 'CAMERA_TRANSITION' || interactionState === 'PORTFOLIO_ACTIVE';

  // Drive GSAP over-the-shoulder transition only when entering/leaving phone viewing posture
  useEffect(() => {
    gsap.ticker.lagSmoothing(0);
    const tween = gsap.to(modeWeightsRef.current, {
      shoulder: wantsShoulder ? 1 : 0,
      duration: reducedMotion ? 0.14 : wantsShoulder ? 1.15 : 1.05,
      ease: wantsShoulder ? 'power3.inOut' : 'power3.out',
    });

    return () => {
      tween.kill();
    };
  }, [wantsShoulder, reducedMotion]);

  // Drive GSAP camera dive into smartphone OLED screen cleanly without restarting shoulder glide
  useEffect(() => {
    gsap.ticker.lagSmoothing(0);
    const tween = gsap.to(modeWeightsRef.current, {
      screenPush: wantsScreenPush ? 1 : 0,
      duration: reducedMotion ? 0.12 : wantsScreenPush ? 0.9 : 0.6,
      ease: wantsScreenPush ? 'power3.in' : 'power2.out',
    });

    return () => {
      tween.kill();
    };
  }, [wantsScreenPush, reducedMotion]);

  // Snap camera immediately when character wraps back to block start behind crossfade veil
  useEffect(() => {
    if (prevTeleportRef.current === teleportToken) {
      return;
    }
    prevTeleportRef.current = teleportToken;
    const activeCam = cameraRef.current;
    const targetPos = targetPositionRef.current;
    const groundY = groundHeight(targetPos.x, targetPos.z);
    activeCam.position.set(
      targetPos.x + BASE_TRAIL_OFFSET.x,
      groundY + BASE_TRAIL_OFFSET.y,
      targetPos.z + BASE_TRAIL_OFFSET.z,
    );
    lookVecRef.current.set(
      targetPos.x + BASE_LOOK_AHEAD.x,
      groundY + BASE_LOOK_AHEAD.y,
      targetPos.z + BASE_LOOK_AHEAD.z,
    );
    activeCam.lookAt(lookVecRef.current);
  }, [groundHeight, targetPositionRef, teleportToken]);

  // Passive pointer parallax listener normalized across viewport
  useEffect(() => {
    if (typeof window === 'undefined') {
      return;
    }

    const onPointerMove = (event: PointerEvent) => {
      const vw = Math.max(window.innerWidth, 1);
      const vh = Math.max(window.innerHeight, 1);
      pointerTargetRef.current.x = THREE.MathUtils.clamp((event.clientX / vw) * 2 - 1, -1, 1);
      pointerTargetRef.current.y = THREE.MathUtils.clamp((event.clientY / vh) * 2 - 1, -1, 1);
    };

    const onPointerLeave = () => {
      pointerTargetRef.current.x = 0;
      pointerTargetRef.current.y = 0;
    };

    window.addEventListener('pointermove', onPointerMove, { passive: true });
    window.addEventListener('pointerleave', onPointerLeave, { passive: true });

    return () => {
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerleave', onPointerLeave);
    };
  }, []);

  useFrame((state, rawDelta) => {
    const activeCam = state.camera;
    const dt = Math.min(rawDelta, 0.05);
    const { shoulder, screenPush } = modeWeightsRef.current;
    const parallaxScale = reducedMotion ? 0 : Math.max(0.08, 1 - shoulder * 0.9);

    pointerDampedRef.current.x = THREE.MathUtils.damp(
      pointerDampedRef.current.x,
      pointerTargetRef.current.x * parallaxScale,
      3.0,
      dt,
    );
    pointerDampedRef.current.y = THREE.MathUtils.damp(
      pointerDampedRef.current.y,
      pointerTargetRef.current.y * parallaxScale,
      3.0,
      dt,
    );

    const aspect = state.size.width / Math.max(state.size.height, 1);
    // Taper the lateral staging in portrait so the character stays in the safe frame.
    const lateralFraming = THREE.MathUtils.smoothstep(aspect, 0.35, 1.25) * 0.65 + 0.35;
    const narrowDistanceBoost =
      aspect < 0.9 ? THREE.MathUtils.clamp((0.9 - aspect) * 2.4, 0, 1.35) : 0;
    const narrowFovBoost = aspect < 0.9 ? THREE.MathUtils.clamp((0.9 - aspect) * 10, 0, 6) : 0;

    const charPos = targetPositionRef.current;
    const groundY = groundHeight(charPos.x, charPos.z);
    const px = pointerDampedRef.current.x;
    const py = pointerDampedRef.current.y;

    const noticeLean = interactionState === 'NOTIFICATION_RECEIVED' ? -0.35 : 0;

    // 1. Rear-facing street tracking pose
    desiredPosRef.current.set(
      charPos.x + BASE_TRAIL_OFFSET.x * lateralFraming + px * 0.38,
      Math.max(
        1.9,
        groundY +
          BASE_TRAIL_OFFSET.y +
          introProxyRef.current.settleOffsetY -
          py * 0.18 +
          narrowDistanceBoost * 0.25,
      ),
      charPos.z +
        BASE_TRAIL_OFFSET.z +
        introProxyRef.current.settleOffsetZ +
        noticeLean +
        narrowDistanceBoost,
    );

    // 2. Over-the-shoulder phone reading pose aligned along the live OLED screen normal
    const phonePos = phoneWorldPosRef.current;
    const phoneNorm = phoneWorldNormalRef.current;
    const hasLivePhonePos = phonePos.lengthSq() > 0.001;
    if (hasLivePhonePos) {
      phoneLookRef.current.copy(phonePos);
    } else {
      phoneLookRef.current.set(
        charPos.x + OVER_SHOULDER_FALLBACK_PHONE.x,
        groundY + OVER_SHOULDER_FALLBACK_PHONE.y,
        charPos.z + OVER_SHOULDER_FALLBACK_PHONE.z,
      );
    }

    if (hasLivePhonePos) {
      shoulderPosRef.current
        .copy(phoneLookRef.current)
        .addScaledVector(phoneNorm, 0.4 + narrowDistanceBoost * 0.14);
      shoulderPosRef.current.x += 0.02 + px * 0.025;
      shoulderPosRef.current.y += 0.012 - py * 0.018;
      shoulderPosRef.current.z += 0.07;
    } else {
      shoulderPosRef.current.set(
        charPos.x + OVER_SHOULDER_OFFSET.x + px * 0.04,
        groundY + OVER_SHOULDER_OFFSET.y - py * 0.03,
        charPos.z + OVER_SHOULDER_OFFSET.z + narrowDistanceBoost * 0.18,
      );
    }

    // 3. Smartphone OLED push-in destination centered perpendicular to display surface
    screenEntryPosRef.current.copy(phoneLookRef.current).addScaledVector(phoneNorm, 0.082);

    // Blend smoothly without per-frame heap allocations: rear tracking -> over-shoulder -> screen push
    const targetCamPos = blendedCamPosRef.current
      .copy(desiredPosRef.current)
      .lerp(shoulderPosRef.current, shoulder)
      .lerp(screenEntryPosRef.current, screenPush);

    const lookStreetTargetX = charPos.x + BASE_LOOK_AHEAD.x * lateralFraming + px * 0.2;
    const lookStreetTargetY = groundY + BASE_LOOK_AHEAD.y - py * 0.12;
    const lookStreetTargetZ = charPos.z + BASE_LOOK_AHEAD.z;

    // Offset over-shoulder gaze slightly left so hair/collar silhouette frames cleanly beside phone, then center for push-in
    const shoulderLookOffsetX = -0.072 * (1 - screenPush);
    const shoulderLookOffsetY = -0.005 * (1 - screenPush);
    const blendedLookX = THREE.MathUtils.lerp(
      lookStreetTargetX,
      phoneLookRef.current.x + shoulderLookOffsetX,
      shoulder,
    );
    const blendedLookY = THREE.MathUtils.lerp(
      lookStreetTargetY,
      phoneLookRef.current.y + shoulderLookOffsetY,
      shoulder,
    );
    const blendedLookZ = THREE.MathUtils.lerp(lookStreetTargetZ, phoneLookRef.current.z, shoulder);

    const inPhoneSequence = shoulder > 0.05 || screenPush > 0.05;
    const dampDt = inPhoneSequence ? Math.min(rawDelta, 0.12) : dt;
    const dampRate = inPhoneSequence ? 13.5 : 5.5;
    activeCam.position.x = THREE.MathUtils.damp(
      activeCam.position.x,
      targetCamPos.x,
      dampRate,
      dampDt,
    );
    activeCam.position.y = THREE.MathUtils.damp(
      activeCam.position.y,
      targetCamPos.y,
      dampRate,
      dampDt,
    );
    activeCam.position.z = THREE.MathUtils.damp(
      activeCam.position.z,
      targetCamPos.z,
      dampRate,
      dampDt,
    );

    lookVecRef.current.x = THREE.MathUtils.damp(
      lookVecRef.current.x,
      blendedLookX,
      dampRate,
      dampDt,
    );
    lookVecRef.current.y = THREE.MathUtils.damp(
      lookVecRef.current.y,
      blendedLookY,
      dampRate,
      dampDt,
    );
    lookVecRef.current.z = THREE.MathUtils.damp(
      lookVecRef.current.z,
      blendedLookZ,
      dampRate,
      dampDt,
    );

    if (activeCam instanceof THREE.PerspectiveCamera) {
      const baseAndShoulderFov = THREE.MathUtils.lerp(
        BASE_FOV + introProxyRef.current.fovBoost + narrowFovBoost,
        42 + narrowFovBoost * 0.35,
        shoulder,
      );
      const targetFov = THREE.MathUtils.lerp(baseAndShoulderFov, 28, screenPush);
      if (Math.abs(activeCam.fov - targetFov) > 0.01) {
        activeCam.fov = targetFov;
        activeCam.updateProjectionMatrix();
      }
    }

    activeCam.lookAt(lookVecRef.current);
  });

  return null;
}
