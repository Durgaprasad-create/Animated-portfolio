import { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal, useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { deriveSmartphoneSurfaceState } from '@/experience/smartphone/SmartphoneController';
import { createSmartphoneScreenRenderer } from '@/experience/smartphone/SmartphoneScreenTexture';
import type { InteractionState } from '@/types/interaction';

interface SmartphonePropProps {
  handBone: THREE.Bone | null;
  interactionState: InteractionState;
  retrievalProgressRef: React.MutableRefObject<number>;
  onOpenNotification?: () => void;
  onPhoneWorldPosition?: (worldPos: THREE.Vector3, worldNormal: THREE.Vector3) => void;
}

/**
 * Local bone-space orientation aligning phone `+Y` (top) along `+X_bone` (toward fingers)
 * and phone `+Z` (screen normal) along `-Y_bone` (out from palm).
 */
const HAND_TO_PHONE_QUAT = new THREE.Quaternion().setFromRotationMatrix(
  new THREE.Matrix4().makeBasis(
    new THREE.Vector3(0, 0, -1),
    new THREE.Vector3(1, 0, 0),
    new THREE.Vector3(0, -1, 0),
  ),
);

const PHONE_LOCAL_OFFSET = new THREE.Vector3(0.072, -0.025, 0.002);

export function SmartphoneProp({
  handBone,
  interactionState,
  retrievalProgressRef,
  onOpenNotification,
  onPhoneWorldPosition,
}: SmartphonePropProps) {
  const phoneGroupRef = useRef<THREE.Group | null>(null);
  const screenMeshRef = useRef<THREE.Mesh | null>(null);
  const [hovered, setHovered] = useState(false);

  const screenRenderer = useMemo(() => createSmartphoneScreenRenderer(), []);
  const tmpPos = useMemo(() => new THREE.Vector3(), []);
  const tmpQuat = useMemo(() => new THREE.Quaternion(), []);
  const tmpNormal = useMemo(() => new THREE.Vector3(), []);
  const pulseRef = useRef(0);
  const lastDrawKeyRef = useRef('');

  const surfaceState = useMemo(
    () => deriveSmartphoneSurfaceState(interactionState),
    [interactionState],
  );

  useEffect(() => {
    return () => {
      screenRenderer.dispose();
    };
  }, [screenRenderer]);

  useEffect(() => {
    if (typeof document === 'undefined') {
      return;
    }
    if (hovered && interactionState === 'PHONE_VISIBLE') {
      document.body.style.cursor = 'pointer';
    } else {
      document.body.style.cursor = 'auto';
    }
    return () => {
      document.body.style.cursor = 'auto';
    };
  }, [hovered, interactionState]);

  useFrame((_, rawDelta) => {
    const dt = Math.min(rawDelta, 0.05);
    const group = phoneGroupRef.current;

    const targetPulse =
      interactionState === 'NOTIFICATION_OPENED'
        ? 0.42
        : interactionState === 'CAMERA_TRANSITION'
          ? 0.92
          : 0;
    pulseRef.current = THREE.MathUtils.damp(pulseRef.current, targetPulse, 7.5, dt);

    const drawKey = `${interactionState}-${hovered ? '1' : '0'}-${pulseRef.current.toFixed(2)}`;
    if (drawKey !== lastDrawKeyRef.current) {
      lastDrawKeyRef.current = drawKey;
      screenRenderer.redraw(surfaceState, hovered, pulseRef.current);
    }

    if (group) {
      const retrieval = retrievalProgressRef.current;
      const scaleAlpha = surfaceState.visible
        ? THREE.MathUtils.clamp((retrieval - 0.16) / 0.28, 0.001, 1)
        : 0.001;
      group.visible = surfaceState.visible && retrieval > 0.14;
      group.scale.setScalar(scaleAlpha);
    }

    if (screenMeshRef.current && onPhoneWorldPosition) {
      screenMeshRef.current.getWorldPosition(tmpPos);
      screenMeshRef.current.getWorldQuaternion(tmpQuat);
      tmpNormal.set(0, 0, 1).applyQuaternion(tmpQuat).normalize();
      onPhoneWorldPosition(tmpPos, tmpNormal);
    }
  });

  if (!handBone) {
    return null;
  }

  const canClickPhone = interactionState === 'PHONE_VISIBLE';

  const phoneElement = (
    <group
      ref={phoneGroupRef}
      position={PHONE_LOCAL_OFFSET}
      quaternion={HAND_TO_PHONE_QUAT}
      visible={false}
    >
      {/* Sleek chamfered slate-titanium smartphone chassis (7.4cm x 15.2cm x 0.8cm) */}
      <mesh
        castShadow
        receiveShadow
        onPointerOver={(event) => {
          if (!canClickPhone) return;
          event.stopPropagation();
          setHovered(true);
        }}
        onPointerOut={() => {
          setHovered(false);
        }}
        onClick={(event) => {
          if (!canClickPhone) return;
          event.stopPropagation();
          onOpenNotification?.();
        }}
      >
        <boxGeometry args={[0.074, 0.152, 0.008]} />
        <meshStandardMaterial color="#1F242D" roughness={0.34} metalness={0.62} />
      </mesh>

      {/* Subtle rear dual-lens glass camera module facing outward */}
      <mesh position={[-0.017, 0.052, -0.0046]}>
        <boxGeometry args={[0.024, 0.026, 0.002]} />
        <meshStandardMaterial color="#14181F" roughness={0.22} metalness={0.75} />
      </mesh>

      {/* Interactive glowing OLED display glass facing user & over-shoulder camera */}
      <mesh
        ref={screenMeshRef}
        position={[0, 0, 0.0044]}
        onPointerOver={(event) => {
          if (!canClickPhone) return;
          event.stopPropagation();
          setHovered(true);
        }}
        onPointerOut={() => {
          setHovered(false);
        }}
        onClick={(event) => {
          if (!canClickPhone) return;
          event.stopPropagation();
          onOpenNotification?.();
        }}
      >
        <planeGeometry args={[0.068, 0.142]} />
        <meshStandardMaterial
          map={screenRenderer.texture}
          emissive="#FFFFFF"
          emissiveMap={screenRenderer.texture}
          emissiveIntensity={hovered && canClickPhone ? 1.08 : 0.92}
          roughness={0.14}
          metalness={0.05}
        />
      </mesh>
    </group>
  );

  return createPortal(phoneElement, handBone);
}
