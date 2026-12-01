import { useEffect, useLayoutEffect, useMemo, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import { MathUtils, Vector3 } from 'three';
import data from './circulation.json';
import { measuredPath } from './measuredPath';

const path = measuredPath(data.walk.map(([x, y, z]) => new Vector3(x, y, z)));
export function SkywalkCamera({ step }: { step: number }) {
  const { gl, invalidate } = useThree();
  const distance = useRef(0),
    yaw = useRef(0),
    pitch = useRef(-0.08);
  const keys = useRef(new Set<string>()),
    stamp = useRef(0);
  const [ahead, behind] = useMemo(() => [new Vector3(), new Vector3()], []);
  useLayoutEffect(() => {
    invalidate();
  }, [invalidate, step]);
  useEffect(() => {
    const canvas = gl.domElement;
    const previous = canvas.style.touchAction;
    canvas.style.setProperty('touch-action', 'none');
    let pointer: number | null = null,
      x = 0,
      y = 0;
    const down = (e: PointerEvent) => {
      if (pointer !== null) return;
      pointer = e.pointerId;
      x = e.clientX;
      y = e.clientY;
      canvas.setPointerCapture(pointer);
    };
    const move = (e: PointerEvent) => {
      if (e.pointerId !== pointer) return;
      yaw.current -= (e.clientX - x) * 0.005;
      pitch.current = MathUtils.clamp(pitch.current - (e.clientY - y) * 0.004, -1.05, 1.05);
      x = e.clientX;
      y = e.clientY;
      invalidate();
    };
    const up = () => {
      pointer = null;
    };
    const key = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLElement && /INPUT|SELECT|TEXTAREA/.test(e.target.tagName)) return;
      const k = e.key.toLowerCase();
      if (!['w', 's', 'a', 'd', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright'].includes(k))
        return;
      e.preventDefault();
      keys.current.add(k);
      invalidate();
    };
    const release = (e: KeyboardEvent) => keys.current.delete(e.key.toLowerCase());
    const stop = () => {
      keys.current.clear();
    };
    canvas.addEventListener('pointerdown', down);
    canvas.addEventListener('pointermove', move);
    canvas.addEventListener('lostpointercapture', up);
    window.addEventListener('keydown', key);
    window.addEventListener('keyup', release);
    window.addEventListener('blur', stop);
    return () => {
      stop();
      canvas.style.setProperty('touch-action', previous);
      canvas.removeEventListener('pointerdown', down);
      canvas.removeEventListener('pointermove', move);
      canvas.removeEventListener('lostpointercapture', up);
      window.removeEventListener('keydown', key);
      window.removeEventListener('keyup', release);
      window.removeEventListener('blur', stop);
    };
  }, [gl, invalidate]);
  useFrame(({ camera }) => {
    const now = performance.now(),
      dt = Math.min(0.06, (now - stamp.current) / 1000);
    stamp.current = now;
    const k = keys.current;
    const movement =
      step + Number(k.has('w') || k.has('arrowup')) - Number(k.has('s') || k.has('arrowdown'));
    const turn =
      Number(k.has('a') || k.has('arrowleft')) - Number(k.has('d') || k.has('arrowright'));
    distance.current = MathUtils.clamp(distance.current + movement * 4.2 * dt, 0, path.length);
    yaw.current += turn * 1.35 * dt;
    path.at(distance.current, camera.position);
    path.at(distance.current + 1.6, ahead);
    path.at(distance.current - 1.6, behind);
    camera.rotation.set(
      pitch.current,
      Math.atan2(behind.x - ahead.x, behind.z - ahead.z) + yaw.current,
      0,
      'YXZ',
    );
    if (movement || turn) invalidate();
  });
  return null;
}
