import { Environment, Sky } from '@react-three/drei';
import { useThree } from '@react-three/fiber';
import { Suspense, useEffect, useRef, useState } from 'react';
import { Mesh, MeshStandardMaterial, type DirectionalLight, type Group } from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import { disposeObject3D } from '@/utils/threeCleanup';

const CITY_ASSETS = '/models/mindspace';
const SUN_POSITION = [-410, 285, -245] as const;
export type MindspaceLoadStatus = 'loading' | 'ready' | 'error';

interface MindspaceWorldProps {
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

export function MindspaceWorld({ onStatus }: MindspaceWorldProps) {
  const [city, setCity] = useState<Group | null>(null);
  const sun = useRef<DirectionalLight>(null);
  const invalidate = useThree((state) => state.invalidate);

  useEffect(() => {
    let cancelled = false;
    let owned: Group | null = null;
    const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);

    loader.load(
      `${CITY_ASSETS}/mindspace.glb`,
      ({ scene }) => {
        if (cancelled) {
          disposeObject3D(scene);
          return;
        }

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
        owned = scene;
        setCity(scene);
      },
      undefined,
      () => {
        if (!cancelled) onStatus('error');
      },
    );

    return () => {
      cancelled = true;
      disposeObject3D(owned);
    };
  }, [onStatus]);

  useEffect(() => {
    if (!city) return;
    if (sun.current) {
      sun.current.shadow.autoUpdate = false;
      sun.current.shadow.needsUpdate = true;
    }
    invalidate();
    onStatus('ready');
  }, [city, invalidate, onStatus]);

  return (
    <>
      <color attach="background" args={['#b5ccd6']} />
      <fog attach="fog" args={['#becfd3', 430, 2850]} />
      <Sky distance={3100} sunPosition={SUN_POSITION} turbidity={4.2} rayleigh={2.2} />
      <hemisphereLight args={['#d2e8f9', '#a29575', 1.4]} />
      <ambientLight intensity={0.24} color="#eee5d3" />
      <directionalLight
        ref={sun}
        position={SUN_POSITION}
        intensity={2.6}
        color="#fff0d4"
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
          environmentIntensity={0.48}
        />
      </Suspense>
      {city && <primitive object={city} />}
    </>
  );
}
