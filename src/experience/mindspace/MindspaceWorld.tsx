import { Environment, Sky } from '@react-three/drei';
import { useThree } from '@react-three/fiber';
import { Suspense, useEffect, useRef, useState } from 'react';
import { BackSide, Color, Group, Mesh, MeshStandardMaterial, type DirectionalLight } from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import { disposeObject3D } from '@/utils/threeCleanup';

import { LIGHT, officeGlazing, type Atmosphere } from './atmosphere';
import { Wayfinding } from './Wayfinding';
import { Traffic, PavementLights, LampHalos } from './CityLife';

const CITY_ASSETS = '/models/mindspace';

export type MindspaceLoadStatus = 'loading' | 'ready' | 'error';

interface MindspaceWorldProps {
  mode: Atmosphere;
  moving: boolean;
  onStatus: (status: MindspaceLoadStatus) => void;
}

function addSurfaceGrain(material: MeshStandardMaterial, strength: number): void {
  material.customProgramCacheKey = () => `mindspace-paving-${strength}`;
  material.onBeforeCompile = (shader) => {
    shader.vertexShader = 'varying vec2 cityGroundPosition;\n' + shader.vertexShader;
    shader.vertexShader = shader.vertexShader.replace(
      '#include <begin_vertex>',
      '#include <begin_vertex>\ncityGroundPosition = (modelMatrix * vec4(position, 1.0)).xz;',
    );
    shader.fragmentShader = 'varying vec2 cityGroundPosition;\n' + shader.fragmentShader;
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <color_fragment>',
      `#include <color_fragment>
      float grain = fract(sin(dot(floor(cityGroundPosition * 90.0), vec2(12.9898, 78.233))) * 43758.5453);
      float pavingDrift = sin(cityGroundPosition.x * 0.117 + sin(cityGroundPosition.y * 0.084));
      float distanceFade = 1.0 - smoothstep(0.07, 0.22, length(fwidth(cityGroundPosition)));
      diffuseColor.rgb *= 1.0 + (grain - 0.5) * ${strength} * distanceFade + 0.027 * pavingDrift;`,
    );
  };
}

export function MindspaceWorld({ onStatus, mode, moving }: MindspaceWorldProps) {
  const [city, setCity] = useState<Group | null>(null);
  const lighting = LIGHT[mode];
  const emission = useRef({ value: 0 });
  const sun = useRef<DirectionalLight>(null);
  const invalidate = useThree((state) => state.invalidate);

  useEffect(() => {
    let cancelled = false;

    const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);

    const group = new Group();

    const load = async (file: string) => {
      const { scene } = await loader.loadAsync(`${CITY_ASSETS}/${file}`);
      if (cancelled) {
        disposeObject3D(scene);
        return;
      }
      group.add(scene);

      const configured = new Set<string>();
      scene.traverse((item) => {
        if (!(item instanceof Mesh)) return;
        item.receiveShadow = true;
        item.castShadow = /^(Skywalk|Rotary_Sculpture|LandmarkFacade|CampusTrees|Metro)/.test(
          item.name,
        );

        const materials = Array.isArray(item.material) ? item.material : [item.material];
        for (const material of materials) {
          if (!(material instanceof MeshStandardMaterial) || configured.has(material.uuid))
            continue;
          configured.add(material.uuid);
          if (material.name.startsWith('Glass')) officeGlazing(material, emission.current);
          if (material.name === 'Asphalt') addSurfaceGrain(material, 0.12);
          if (material.name === 'Pavers') addSurfaceGrain(material, 0.065);
          if (material.name === 'Foliage' && material.map) {
            material.alphaTest = 0.41;
            material.emissive.set('#bfd0a6');
            material.emissiveMap = material.map;
            material.emissiveIntensity = 0.17;
          }
        }
      });
    };
    Promise.all([load('mindspace.glb'), load('streetscape.glb')])
      .then(() => {
        if (!cancelled) setCity(group);
      })
      .catch(() => {
        if (!cancelled) onStatus('error');
      });

    return () => {
      cancelled = true;
      disposeObject3D(group);
    };
  }, [onStatus]);

  useEffect(() => {
    if (!city) return;
    emission.current.value = lighting.lamps;
    city.traverse((item) => {
      if (!(item instanceof Mesh)) return;
      const material: unknown = item.material;
      if (!(material instanceof MeshStandardMaterial)) return;
      if (material.name === 'AmberLED' || material.name.startsWith('Sculpture')) {
        material.emissive.set('#ffdfa0');
        material.emissiveIntensity = lighting.lamps * (material.name === 'AmberLED' ? 2.6 : 0.68);
      }
      if (material.name === 'Foliage')
        material.emissiveIntensity = 0.17 * (1 - lighting.lamps * 0.94);
    });
    if (sun.current) {
      sun.current.shadow.autoUpdate = false;
      sun.current.shadow.needsUpdate = true;
    }
    invalidate();
    onStatus('ready');
  }, [city, invalidate, onStatus, lighting]);

  return (
    <>
      <color attach="background" args={['#b5ccd6']} />
      <fog attach="fog" args={[lighting.fog, 430, lighting.far]} />
      {mode === 'Dusk' || mode === 'Night' ? (
        <mesh scale={5200} renderOrder={-10}>
          <sphereGeometry args={[1, 48, 20]} />
          <shaderMaterial
            side={BackSide}
            depthWrite={false}
            uniforms={{
              horizon: { value: new Color(lighting.fog) },
              zenith: { value: new Color(mode === 'Night' ? '#091329' : '#494c7d') },
              west: { value: new Color(mode === 'Night' ? '#534252' : '#e8a484') },
            }}
            vertexShader="varying vec3 dir;void main(){dir=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);gl_Position.z=gl_Position.w;}"
            fragmentShader={
              'varying vec3 dir;uniform vec3 horizon,zenith,west;void main(){vec3 d=normalize(dir);vec3 h=mix(horizon,west,pow(max(0.,-d.x),2.));gl_FragColor=vec4(mix(h,zenith,smoothstep(-.02,.63,d.y)),1.);\n#include <colorspace_fragment>\n}'
            }
          />
        </mesh>
      ) : (
        <Sky distance={3100} sunPosition={lighting.sun} turbidity={4.2} rayleigh={2.2} />
      )}
      <pointLight
        position={[0.8, 2.2, 0.4]}
        color="#ffd38a"
        intensity={lighting.lamps * 260}
        distance={35}
        decay={1.75}
      />
      <pointLight
        position={[32, 3, -13]}
        color="#ffc695"
        intensity={lighting.lamps * 90}
        distance={22}
        decay={1.75}
      />
      <hemisphereLight args={[lighting.sky, lighting.ground, lighting.fill]} />
      <ambientLight intensity={lighting.ambient} color="#eee5d3" />
      <directionalLight
        ref={sun}
        position={lighting.sun}
        intensity={lighting.direct}
        color={lighting.sunlight}
        castShadow
        shadow-mapSize={[2048, 2048]}
        shadow-camera-left={-228}
        shadow-camera-right={228}
        shadow-camera-top={228}
        shadow-camera-bottom={-228}
        shadow-camera-near={100}
        shadow-camera-far={1000}
        shadow-normalBias={0.16}
        shadow-bias={-0.00022}
      />
      <Suspense fallback={null}>
        <Environment
          files={`${CITY_ASSETS}/kloofendal-pure-sky-1k.hdr`}
          environmentIntensity={lighting.reflection}
        />
      </Suspense>
      {city && (
        <>
          <primitive object={city} />
          <Wayfinding />
          <LampHalos light={lighting.lamps} />
          <PavementLights light={lighting.lamps} />
          <Traffic moving={moving} light={lighting.lamps} />
        </>
      )}
    </>
  );
}
