import { useEffect, useLayoutEffect, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import { AdditiveBlending, Color, type InstancedMesh, Object3D, Vector3 } from 'three';
import data from './circulation.json';

import { measuredPath } from './measuredPath';
const road = measuredPath(data.traffic.map(([x, z]) => new Vector3(x, 0.09, z)));
const count = 13;
const paint = ['#ddd8c8', '#7e919e', '#b5afa5', '#935949', '#e6e2d7', '#637678'];
function uploadMatrices(mesh: InstancedMesh) {
  mesh.instanceMatrix.needsUpdate = true;
}
export function Traffic({ moving, light }: { moving: boolean; light: number }) {
  const parts = useRef<(InstancedMesh | null)[]>([]);
  const elapsed = useRef(0);
  const invalidate = useThree((s) => s.invalidate);
  const scratch = useRef({
    car: new Object3D(),
    part: new Object3D(),
    here: new Vector3(),
    ahead: new Vector3(),
  });
  useLayoutEffect(() => {
    for (let i = 0; i < count; i++)
      parts.current[0]?.setColorAt(i, new Color(paint[i % paint.length]));
  }, []);
  useEffect(() => {
    if (!moving) return;
    let last = performance.now();
    const id = window.setInterval(() => {
      const now = performance.now();
      if (!document.hidden) {
        elapsed.current += Math.min(0.12, (now - last) / 1000);
        invalidate();
      }
      last = now;
    }, 1000 / 24);
    return () => window.clearInterval(id);
  }, [moving, invalidate]);
  useFrame(() => {
    const { car, part, here, ahead } = scratch.current;
    for (let i = 0; i < count; i++) {
      const distance =
        (elapsed.current * 6.4 + ((i + 0.18 * Math.sin(i)) * road.length) / count) % road.length;
      road.at(distance, here);
      road.at((distance + 1) % road.length, ahead);
      car.position.copy(here);
      car.rotation.set(0, Math.atan2(ahead.x - here.x, ahead.z - here.z), 0);
      car.updateMatrix();
      const van = i % 5 === 0;
      const shapes = [
        [0, 0.55, 0, 1.73, 0.68, van ? 4.6 : 3.9],
        [0, van ? 1.13 : 1.03, -0.14, 1.48, van ? 0.75 : 0.54, van ? 3.15 : 2.03],
        [-0.61, 0.59, van ? 2.32 : 1.97, 0.39, 0.15, 0.07],
        [0.61, 0.59, van ? 2.32 : 1.97, 0.39, 0.15, 0.07],
        [-0.61, 0.61, van ? -2.32 : -1.97, 0.31, 0.13, 0.07],
        [0.61, 0.61, van ? -2.32 : -1.97, 0.31, 0.13, 0.07],
        [0, 0.25, -1.16, 1.8, 0.42, 0.52],
        [0, 0.25, 1.16, 1.8, 0.42, 0.52],
      ];
      shapes.forEach(([x, y, z, w, h, l], j) => {
        part.position.set(x!, y!, z);
        part.scale.set(w!, h!, l);
        part.updateMatrix();
        part.matrix.premultiply(car.matrix);
        parts.current[j]?.setMatrixAt(i, part.matrix);
      });
    }
    for (const mesh of parts.current) if (mesh) uploadMatrices(mesh);
  });
  return (
    <>
      {['white', '#394e59', '#fff3bd', '#fff3bd', '#cf3b30', '#cf3b30', '#21242a', '#21242a'].map(
        (color, i) => (
          <instancedMesh
            key={i}
            ref={(m) => {
              parts.current[i] = m;
            }}
            args={[undefined, undefined, count]}
            frustumCulled={false}
          >
            <boxGeometry />
            <meshStandardMaterial
              color={color}
              roughness={0.42}
              emissive={i >= 2 && i <= 5 ? color : 'black'}
              emissiveIntensity={light * 2.2}
            />
          </instancedMesh>
        ),
      )}
    </>
  );
}

export function PavementLights({ light }: { light: number }) {
  const mesh = useRef<InstancedMesh>(null);
  useLayoutEffect(() => {
    const obj = new Object3D();
    obj.rotation.x = -Math.PI / 2;
    data.lamps.forEach(([x, z], i) => {
      obj.position.set(x!, 0.21, z);
      obj.updateMatrix();
      mesh.current?.setMatrixAt(i, obj.matrix);
    });
    if (mesh.current) {
      mesh.current.instanceMatrix.needsUpdate = true;
      mesh.current.computeBoundingSphere();
    }
  }, []);
  return (
    <instancedMesh
      ref={mesh}
      args={[undefined, undefined, data.lamps.length]}
      visible={light > 0.01}
    >
      <planeGeometry args={[13, 13]} />
      <shaderMaterial
        transparent
        depthWrite={false}
        blending={AdditiveBlending}
        uniforms={{ strength: { value: light } }}
        vertexShader={`#include <common>
#include <logdepthbuf_pars_vertex>
varying vec2 vUv;
void main(){
  vUv=uv;
  gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.);
  #include <logdepthbuf_vertex>
}`}
        fragmentShader={
          '#include <logdepthbuf_pars_fragment>\nvarying vec2 vUv;uniform float strength;void main(){\n#include <logdepthbuf_fragment>\nfloat v=max(0.,1.-length(vUv-.5)*2.);gl_FragColor=vec4(1.,.67,.28,v*v*strength*.38);}'
        }
      />
    </instancedMesh>
  );
}

// Small optical halos centred on the actual lamp heads and rotary uplights.
// Depth testing lets a passing car, a tree or the bridge hide each source.
const sources = new Float32Array([
  ...data.lamps.flatMap(([x, z]) => [x!, 6.51, z!]),
  ...Array.from({ length: 7 }, (_, i) => {
    const angle = (i * Math.PI * 2) / 7 + 0.22;
    return [0.8 + 3.5 * Math.cos(angle), 0.85, 0.4 - 3.5 * Math.sin(angle)];
  }).flat(),
]);
export function LampHalos({ light }: { light: number }) {
  return (
    <points visible={light > 0.1} renderOrder={2}>
      <bufferGeometry>
        <bufferAttribute attach="attributes-position" args={[sources, 3]} />
      </bufferGeometry>
      <shaderMaterial
        transparent
        depthWrite={false}
        blending={AdditiveBlending}
        uniforms={{ level: { value: light } }}
        vertexShader={`#include <common>
#include <logdepthbuf_pars_vertex>
void main(){
  vec4 eye=modelViewMatrix*vec4(position,1.);
  gl_Position=projectionMatrix*eye;
  gl_PointSize=clamp(1100./max(1.,-eye.z),3.,70.);
  #include <logdepthbuf_vertex>
}`}
        fragmentShader={`#include <logdepthbuf_pars_fragment>
uniform float level;
void main(){
  #include <logdepthbuf_fragment>
  float r=length(gl_PointCoord-.5)*2.;
  float halo=exp(-5.*r)*(1.-smoothstep(.02,1.,r));
  gl_FragColor=vec4(1.,.66,.29,level*(.58*halo+.58*exp(-36.*r)));
}`}
      />
    </points>
  );
}
