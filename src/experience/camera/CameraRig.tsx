import { useEffect, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import gsap from 'gsap';
import * as THREE from 'three';
import type { CameraPresetConfig } from '@/types/animation';

interface CameraRigProps {
  preset: CameraPresetConfig;
  reducedMotion?: boolean;
  scrollProgress?: number;
  scrollDriven?: boolean;
}

/**
 * GSAP-coordinated camera controller inside R3F.
 * Cleans up active tweens on every preset change and component unmount.
 */
export function CameraRig({
  preset,
  reducedMotion = false,
  scrollProgress = 0,
  scrollDriven = false,
}: CameraRigProps) {
  const { camera } = useThree();
  const targetVecRef = useRef(new THREE.Vector3(...preset.target));
  const fovProxyRef = useRef({ fov: preset.fov });

  useEffect(() => {
    const posTarget = new THREE.Vector3(...preset.position);
    const lookTarget = new THREE.Vector3(...preset.target);

    if (scrollDriven) {
      // Orbit smoothly around calibration subject from scroll progress (0..1)
      const angle = THREE.MathUtils.lerp(-0.45, 0.85, scrollProgress);
      const radius = THREE.MathUtils.lerp(4.6, 2.5, scrollProgress);
      const height = THREE.MathUtils.lerp(2.3, 1.25, scrollProgress);

      posTarget.set(Math.sin(angle) * radius, height, Math.cos(angle) * radius);
      lookTarget.set(0, THREE.MathUtils.lerp(0.85, 0.92, scrollProgress), 0);
    }

    const duration = reducedMotion || scrollDriven ? 0.15 : 0.95;
    const ease = scrollDriven ? 'power1.out' : 'power3.inOut';

    const positionTween = gsap.to(camera.position, {
      x: posTarget.x,
      y: posTarget.y,
      z: posTarget.z,
      duration,
      ease,
      overwrite: 'auto',
    });

    const targetTween = gsap.to(targetVecRef.current, {
      x: lookTarget.x,
      y: lookTarget.y,
      z: lookTarget.z,
      duration,
      ease,
      overwrite: 'auto',
    });

    let fovTween: gsap.core.Tween | null = null;
    if (camera instanceof THREE.PerspectiveCamera) {
      fovProxyRef.current.fov = camera.fov;
      fovTween = gsap.to(fovProxyRef.current, {
        fov: preset.fov,
        duration,
        ease,
        overwrite: 'auto',
        onUpdate: () => {
          camera.fov = fovProxyRef.current.fov;
          camera.updateProjectionMatrix();
        },
      });
    }

    return () => {
      positionTween.kill();
      targetTween.kill();
      fovTween?.kill();
    };
  }, [camera, preset, reducedMotion, scrollDriven, scrollProgress]);

  useFrame(() => {
    camera.lookAt(targetVecRef.current);
  });

  return null;
}
