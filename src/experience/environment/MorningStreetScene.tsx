import { useEffect, useMemo, useRef, useState, type MutableRefObject } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import {
  MORNING_SUN_OFFSET,
  STREET_CLEAR_CORRIDOR,
} from '@/experience/environment/environmentConfig';
import type { AssetLoadStatus } from '@/types/animation';
import { ENVIRONMENT_TEXTURES, MODEL_ASSETS } from '@/utils/assetPaths';
import { disposeObject3D } from '@/utils/threeCleanup';

export interface EnvironmentSceneStats {
  meshCount: number;
  materialCount: number;
  triangleCount: number;
  foliageMeshCount: number;
}

export type MorningSunMood = 'earlyMorning' | 'softGolden';

interface MorningStreetSceneProps {
  windEnabled?: boolean;
  fogEnabled?: boolean;
  sunMood?: MorningSunMood;
  showWalkLaneGuide?: boolean;
  reducedMotion?: boolean;
  reloadToken?: number;
  shadowFocusRef?: MutableRefObject<THREE.Vector3>;
  onStatusChange?: (status: AssetLoadStatus, error?: string | null) => void;
  onStatsLoaded?: (stats: EnvironmentSceneStats) => void;
}

interface WindUniforms {
  uTime: { value: number };
  uWindStrength: { value: number };
}

function createMotePositions(count: number): Float32Array {
  const positions = new Float32Array(count * 3);
  let seed = 48271;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };
  for (let i = 0; i < count; i += 1) {
    positions[i * 3] = (rand() - 0.5) * 9.5;
    positions[i * 3 + 1] = 0.7 + rand() * 4.4;
    positions[i * 3 + 2] = 6.0 - rand() * 38.0;
  }
  return positions;
}

export function MorningStreetScene({
  windEnabled = true,
  fogEnabled = true,
  sunMood = 'earlyMorning',
  showWalkLaneGuide = false,
  reducedMotion = false,
  reloadToken = 0,
  shadowFocusRef,
  onStatusChange,
  onStatsLoaded,
}: MorningStreetSceneProps) {
  const [streetRoot, setStreetRoot] = useState<THREE.Group | null>(null);
  const [skyTexture, setSkyTexture] = useState<THREE.Texture | null>(null);
  const [horizonTexture, setHorizonTexture] = useState<THREE.Texture | null>(null);

  const windUniformsRef = useRef<WindUniforms>({
    uTime: { value: 0 },
    uWindStrength: { value: windEnabled && !reducedMotion ? 0.048 : 0 },
  });
  const motesRef = useRef<THREE.Points | null>(null);
  const skyDomeRef = useRef<THREE.Mesh | null>(null);
  const sunLightRef = useRef<THREE.DirectionalLight | null>(null);
  const sunTargetRef = useRef<THREE.Object3D | null>(null);
  const sunOffset = sunMood === 'softGolden' ? ([-18, 18, -31] as const) : MORNING_SUN_OFFSET;
  const motePositions = useMemo(() => createMotePositions(64), []);

  useEffect(() => {
    windUniformsRef.current.uWindStrength.value = windEnabled && !reducedMotion ? 0.048 : 0;
  }, [windEnabled, reducedMotion]);

  useEffect(() => {
    if (sunLightRef.current && sunTargetRef.current) {
      sunLightRef.current.target = sunTargetRef.current;
      sunTargetRef.current.updateMatrixWorld();
    }
  }, []);

  // Load 2.5D backdrop textures cleanly with strict GPU disposal on unmount
  useEffect(() => {
    let cancelled = false;
    const loader = new THREE.TextureLoader();
    const ownedTextures: THREE.Texture[] = [];

    loader.load(ENVIRONMENT_TEXTURES.skyMorning, (tex) => {
      if (cancelled) {
        tex.dispose();
        return;
      }
      tex.colorSpace = THREE.SRGBColorSpace;
      tex.wrapS = THREE.RepeatWrapping;
      tex.wrapT = THREE.ClampToEdgeWrapping;
      tex.needsUpdate = true;
      ownedTextures.push(tex);
      setSkyTexture(tex);
    });

    loader.load(ENVIRONMENT_TEXTURES.distantHorizon, (tex) => {
      if (cancelled) {
        tex.dispose();
        return;
      }
      tex.colorSpace = THREE.SRGBColorSpace;
      tex.wrapS = THREE.ClampToEdgeWrapping;
      tex.wrapT = THREE.ClampToEdgeWrapping;
      tex.needsUpdate = true;
      ownedTextures.push(tex);
      setHorizonTexture(tex);
    });

    return () => {
      cancelled = true;
      for (const tex of ownedTextures) {
        tex.dispose();
      }
      setSkyTexture(null);
      setHorizonTexture(null);
    };
  }, [reloadToken]);

  // Load Blender morning street GLB, patch foliage wind shader, and clean up on unmount
  useEffect(() => {
    let cancelled = false;
    let activeGroup: THREE.Group | null = null;
    const loader = new GLTFLoader();

    onStatusChange?.('loading', null);

    loader.load(
      MODEL_ASSETS.morningStreet,
      (gltf) => {
        if (cancelled) {
          disposeObject3D(gltf.scene, { disposeTextures: true });
          return;
        }

        let meshCount = 0;
        let triangleCount = 0;
        let foliageMeshCount = 0;
        const materialSet = new Set<string>();

        gltf.scene.traverse((child) => {
          if (!(child instanceof THREE.Mesh)) {
            return;
          }

          meshCount += 1;
          const mesh = child as THREE.Mesh<THREE.BufferGeometry, THREE.Material | THREE.Material[]>;
          const isGroundPlane =
            mesh.name === 'CityRoadAsphalt' ||
            mesh.name === 'SidewalkPavers' ||
            mesh.name === 'SideAlleyGround' ||
            mesh.name === 'RoadMarkingsWhite' ||
            mesh.name === 'TactilePavingYellow' ||
            mesh.name === 'TreePitSoil';

          mesh.receiveShadow = true;
          mesh.castShadow = !isGroundPlane;

          const index = mesh.geometry.getIndex();
          const pos = mesh.geometry.getAttribute('position');
          if (index) {
            triangleCount += Math.round(index.count / 3);
          } else if (pos) {
            triangleCount += Math.round(pos.count / 3);
          }

          const materials = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
          for (const mat of materials) {
            if (!mat) {
              continue;
            }
            materialSet.add(mat.uuid);

            if (mat.name === 'AnimeFoliage' && mat instanceof THREE.MeshStandardMaterial) {
              foliageMeshCount += 1;
              mat.side = THREE.DoubleSide;
              mat.transparent = false;
              mat.alphaTest = 0.48;
              mat.depthWrite = true;
              mat.roughness = 0.96;
              mat.emissiveMap = mat.map;
              mat.emissive.set('#B8C69E');
              mat.emissiveIntensity = 0.16;
              mat.customProgramCacheKey = () => 'anime-foliage-breeze-v2';
              mat.onBeforeCompile = (shader) => {
                shader.uniforms.uTime = windUniformsRef.current.uTime;
                shader.uniforms.uWindStrength = windUniformsRef.current.uWindStrength;
                shader.vertexShader =
                  `uniform float uTime;\nuniform float uWindStrength;\n` + shader.vertexShader;
                shader.vertexShader = shader.vertexShader.replace(
                  '#include <begin_vertex>',
                  `#include <begin_vertex>
                  float canopyMask = smoothstep(2.1, 4.9, position.y);
                  float flutterPhase = position.x * 0.72 + position.z * 0.48 + uv.x * 1.9;
                  float gust = sin(uTime * 1.15 + flutterPhase);
                  float crossGust = cos(uTime * 0.85 + flutterPhase * 1.3);
                  transformed.x += gust * canopyMask * uWindStrength;
                  transformed.y += sin(uTime * 1.65 + flutterPhase) * canopyMask * (uWindStrength * 0.35);
                  transformed.z += crossGust * canopyMask * (uWindStrength * 0.75);`,
                );
              };
              mat.needsUpdate = true;
            } else if (mat.name === 'WindowGlassMat' && mat instanceof THREE.MeshStandardMaterial) {
              mat.transparent = true;
              mat.opacity = 0.2;
              mat.depthWrite = false;
            }
          }
        });

        activeGroup = gltf.scene;
        setStreetRoot(gltf.scene);
        onStatsLoaded?.({
          meshCount,
          materialCount: materialSet.size,
          triangleCount,
          foliageMeshCount,
        });
        onStatusChange?.('ready', null);
      },
      undefined,
      (error) => {
        if (cancelled) {
          return;
        }
        const message =
          error instanceof Error ? error.message : 'Unable to load morning-street.glb asset.';
        onStatusChange?.('error', message);
      },
    );

    return () => {
      cancelled = true;
      if (activeGroup) {
        disposeObject3D(activeGroup, { disposeTextures: true });
      }
      setStreetRoot(null);
    };
  }, [onStatsLoaded, onStatusChange, reloadToken]);

  useFrame((_, rawDelta) => {
    const delta = Math.min(rawDelta, 0.05);
    if (windEnabled && !reducedMotion) {
      windUniformsRef.current.uTime.value += delta;
      if (motesRef.current) {
        motesRef.current.position.y = Math.sin(windUniformsRef.current.uTime.value * 0.45) * 0.08;
        motesRef.current.position.x = Math.cos(windUniformsRef.current.uTime.value * 0.3) * 0.06;
      }
      if (skyDomeRef.current) {
        skyDomeRef.current.rotation.y += delta * 0.0032;
      }
    }

    if (shadowFocusRef && sunLightRef.current && sunTargetRef.current) {
      const snappedZ = Math.round((shadowFocusRef.current.z - 8) * 2) / 2;
      const lightZ = snappedZ + sunOffset[2];
      if (sunLightRef.current.position.z !== lightZ) {
        sunTargetRef.current.position.z = snappedZ;
        sunTargetRef.current.updateMatrixWorld();
        sunLightRef.current.position.z = lightZ;
        sunLightRef.current.updateMatrixWorld();
      }
    }
  });

  const sunColor = sunMood === 'softGolden' ? '#FFD3A0' : '#FFE3B5';
  const sunPosition: [number, number, number] = [sunOffset[0], sunOffset[1], sunOffset[2] - 18];
  const sunIntensity = sunMood === 'softGolden' ? 2.4 : 2.2;
  const shadowBoundsX = shadowFocusRef ? 16 : 28;
  const shadowBoundsZ = shadowFocusRef ? 20 : 34;

  return (
    <>
      <color attach="background" args={['#D6E6F4']} />
      {fogEnabled ? <fog attach="fog" args={['#D9E0DE', 27, 118]} /> : null}

      {/* Soft Morning Skylight + Warm Low-Angle Sunlight */}
      <ambientLight intensity={0.49} color="#E8ECF4" />
      <hemisphereLight args={['#C7DCFF', '#CCB498', 1.16]} />
      <directionalLight
        ref={sunLightRef}
        position={sunPosition}
        intensity={sunIntensity}
        color={sunColor}
        castShadow
        shadow-mapSize={[1024, 1024]}
        shadow-radius={2.4}
        shadow-camera-near={2}
        shadow-camera-far={125}
        shadow-camera-left={-shadowBoundsX}
        shadow-camera-right={shadowBoundsX}
        shadow-camera-top={shadowBoundsZ}
        shadow-camera-bottom={-shadowBoundsZ}
        shadow-bias={-0.0006}
        shadow-normalBias={0.024}
      />
      <directionalLight position={[14, 11, 19]} intensity={0.34} color="#D9E8F8" />
      <object3D ref={sunTargetRef} position={[0, 0, -18]} />

      {/* Layer 1: 2.5D Hand-Painted Anime Morning Sky Dome (BackSide renders sphere interior) */}
      {skyTexture ? (
        <mesh ref={skyDomeRef} rotation={[0, 0, 0]} renderOrder={-20}>
          <sphereGeometry args={[148, 48, 32]} />
          <meshBasicMaterial
            map={skyTexture}
            side={THREE.BackSide}
            depthWrite={false}
            toneMapped={false}
            fog={false}
          />
        </mesh>
      ) : null}

      {/* Layer 2: 2.5D Parallax Distant Japanese Rooftops & Misty Hills */}
      {horizonTexture ? (
        <group>
          <mesh position={[0, 7.2, -97]} renderOrder={-10}>
            <planeGeometry args={[99, 33]} />
            <meshBasicMaterial
              map={horizonTexture}
              transparent
              alphaTest={0.02}
              depthWrite={false}
              toneMapped={false}
              fog={false}
            />
          </mesh>
          <mesh position={[-15, 11.2, -126]} renderOrder={-12}>
            <planeGeometry args={[126, 42]} />
            <meshBasicMaterial
              map={horizonTexture}
              color="#DDE8F4"
              transparent
              opacity={0.32}
              alphaTest={0.02}
              depthWrite={false}
              toneMapped={false}
              fog={false}
            />
          </mesh>
        </group>
      ) : null}

      {/* Layer 3: Blender 3D Morning Street + Storefronts + Trees + Overhead Wires */}
      {streetRoot ? <primitive object={streetRoot} /> : null}

      {/* Subtle floating morning air motes (suppressed when paused or reduced motion) */}
      {windEnabled && !reducedMotion ? (
        <points ref={motesRef} raycast={() => null}>
          <bufferGeometry>
            <bufferAttribute attach="attributes-position" args={[motePositions, 3]} />
          </bufferGeometry>
          <pointsMaterial
            color="#FFF4DA"
            size={0.055}
            transparent
            opacity={0.55}
            depthWrite={false}
          />
        </points>
      ) : null}

      {/* Optional dev guide showing reserved Phase 3 central walking corridor */}
      {showWalkLaneGuide ? (
        <mesh
          position={[
            STREET_CLEAR_CORRIDOR.recommendedWalkCenterX,
            0.045,
            (STREET_CLEAR_CORRIDOR.characterStartZ + STREET_CLEAR_CORRIDOR.characterWalkEndZ) * 0.5,
          ]}
          rotation={[-Math.PI / 2, 0, 0]}
        >
          <planeGeometry
            args={[
              STREET_CLEAR_CORRIDOR.walkLaneWidth,
              Math.abs(
                STREET_CLEAR_CORRIDOR.characterStartZ - STREET_CLEAR_CORRIDOR.characterWalkEndZ,
              ),
            ]}
          />
          <meshBasicMaterial color="#7BC49A" transparent opacity={0.28} depthWrite={false} />
        </mesh>
      ) : null}
    </>
  );
}
