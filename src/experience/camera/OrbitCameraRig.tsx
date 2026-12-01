import { useCallback, useEffect, useRef } from 'react';
import { OrbitControls } from '@react-three/drei';
import { useThree } from '@react-three/fiber';
import gsap from 'gsap';
import type { OrbitControls as OrbitControlsImpl } from 'three-stdlib';

interface OrbitCameraRigProps {
  position: readonly [number, number, number];
  target: readonly [number, number, number];
  reducedMotion: boolean;
  minDistance: number;
  maxDistance: number;
  maxPolarAngle?: number;
  tweenDurationSec?: number;
  revision?: number;
}

/**
 * Shared GSAP + OrbitControls camera helper for world and asset inspection.
 */
export function OrbitCameraRig({
  position,
  target,
  reducedMotion,
  minDistance,
  maxDistance,
  maxPolarAngle = Math.PI * 0.495,
  revision = 0,
  tweenDurationSec = 0.72,
}: OrbitCameraRigProps) {
  const { camera } = useThree();
  const controlsRef = useRef<OrbitControlsImpl | null>(null);
  const tweensRef = useRef<gsap.core.Tween[]>([]);
  const initializedRef = useRef(false);
  const [px, py, pz] = position;
  const [tx, ty, tz] = target;

  const killActiveTweens = useCallback(() => {
    for (const tween of tweensRef.current) {
      tween.kill();
    }
    tweensRef.current = [];
  }, []);

  useEffect(() => {
    const controls = controlsRef.current;
    if (!controls) {
      return;
    }

    killActiveTweens();

    if (!initializedRef.current || reducedMotion) {
      initializedRef.current = true;
      camera.position.set(px, py, pz);
      controls.target.set(tx, ty, tz);
      controls.update();
      return;
    }

    gsap.ticker.lagSmoothing(0);
    const duration = tweenDurationSec;

    const posTween = gsap.to(camera.position, {
      x: px,
      y: py,
      z: pz,
      duration,
      ease: 'power3.inOut',
      onUpdate: () => {
        controls.update();
      },
    });

    const targetTween = gsap.to(controls.target, {
      x: tx,
      y: ty,
      z: tz,
      duration,
      ease: 'power3.inOut',
      onUpdate: () => {
        controls.update();
      },
    });

    tweensRef.current = [posTween, targetTween];

    return () => {
      killActiveTweens();
    };
  }, [camera, killActiveTweens, px, py, pz, reducedMotion, revision, tweenDurationSec, tx, ty, tz]);

  return (
    <OrbitControls
      ref={controlsRef}
      makeDefault
      enableDamping
      dampingFactor={0.08}
      minDistance={minDistance}
      maxDistance={maxDistance}
      maxPolarAngle={maxPolarAngle}
      onStart={killActiveTweens}
    />
  );
}
