import type { Vector3 } from 'three';
// Sample the actual mapped one-way carriageways and both roundabout arcs by metres.
export function measuredPath(points: Vector3[]) {
  const stops = [0];
  for (let i = 1; i < points.length; i++)
    stops.push(stops[i - 1]! + points[i]!.distanceTo(points[i - 1]!));
  const length = stops[stops.length - 1]!;
  function at(distance: number, out: Vector3) {
    const d = Math.min(length, Math.max(0, distance));
    let i = 1;
    while (i < stops.length - 1 && stops[i]! < d) i++;
    return out.lerpVectors(
      points[i - 1]!,
      points[i]!,
      (d - stops[i - 1]!) / (stops[i]! - stops[i - 1]! || 1),
    );
  }
  return { length, at };
}
