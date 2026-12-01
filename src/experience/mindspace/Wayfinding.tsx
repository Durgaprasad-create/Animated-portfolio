import { useEffect, useMemo } from 'react';
import { CanvasTexture, SRGBColorSpace, Vector3 } from 'three';
import data from './circulation.json';
import { measuredPath } from './measuredPath';

const deck = measuredPath(data.walk.map(([x, y, z]) => new Vector3(x, y, z)));
const signs = [
  { distance: 11, title: 'Campus skywalk', subtitle: 'మైండ్‌స్పేస్  /  MADHAPUR' },
  { distance: 125, title: 'South rotary', subtitle: 'పాదచారుల మార్గం  /  PEDESTRIAN ROUTE' },
];

function DirectionBoard({ distance, title, subtitle }: (typeof signs)[number]) {
  const texture = useMemo(() => {
    const canvas = document.createElement('canvas');
    canvas.width = 768;
    canvas.height = 150;
    const c = canvas.getContext('2d');
    if (!c) return;
    c.fillStyle = '#153c42';
    c.fillRect(0, 0, 768, 150);
    c.fillStyle = '#deb577';
    c.fillRect(0, 0, 8, 150);
    c.fillStyle = '#fff3d8';
    c.font = '600 52px Segoe UI, sans-serif';
    c.fillText(title, 30, 65);
    c.fillStyle = '#c6ddda';
    c.font = '26px Nirmala UI, sans-serif';
    c.fillText(subtitle, 32, 119);
    c.strokeStyle = '#f4e8c9';
    c.lineWidth = 8;
    c.beginPath();
    c.moveTo(699, 105);
    c.lineTo(699, 46);
    c.lineTo(674, 70);
    c.moveTo(699, 46);
    c.lineTo(724, 70);
    c.stroke();
    const map = new CanvasTexture(canvas);
    map.colorSpace = SRGBColorSpace;
    return map;
  }, [subtitle, title]);
  useEffect(() => () => texture?.dispose(), [texture]);
  const p = deck.at(distance, new Vector3());
  const direction = deck.at(distance - 1, new Vector3()).sub(p);
  return (
    <group position={[p.x, p.y + 0.8, p.z]} rotation={[0, Math.atan2(direction.x, direction.z), 0]}>
      <mesh>
        <boxGeometry args={[2.35, 0.48, 0.085]} />
        <meshStandardMaterial color="#233b3e" />
      </mesh>
      {texture && (
        <mesh position-z={0.045}>
          <planeGeometry args={[2.29, 0.45]} />
          <meshBasicMaterial map={texture} toneMapped={false} />
        </mesh>
      )}
      {[-0.91, 0.91].map((x) => (
        <mesh key={x} position={[x, 0.32, 0]}>
          <boxGeometry args={[0.04, 0.21, 0.04]} />
          <meshStandardMaterial color="#545c5d" />
        </mesh>
      ))}
    </group>
  );
}
export function Wayfinding() {
  return (
    <>
      {signs.map((sign) => (
        <DirectionBoard key={sign.distance} {...sign} />
      ))}
    </>
  );
}
