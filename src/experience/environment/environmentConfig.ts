export const MORNING_SUN_OFFSET = [-14, 22, -31] as const;

export type EnvironmentCameraPresetId =
  | 'primaryVista'
  | 'bakeryCorner'
  | 'cafeSide'
  | 'canopyAndSky'
  | 'overShoulderRef'
  | 'aerialStreet';

export interface EnvironmentCameraPreset {
  id: EnvironmentCameraPresetId;
  label: string;
  description: string;
  position: [number, number, number];
  target: [number, number, number];
}

export const ENVIRONMENT_CAMERA_PRESETS: Record<
  EnvironmentCameraPresetId,
  EnvironmentCameraPreset
> = {
  primaryVista: {
    id: 'primaryVista',
    label: 'Primary Vista',
    description: 'Elevated street study with a near canopy and the distant junction in view.',
    position: [-1.34, 2.45, 10.45],
    target: [-0.78, 1.73, -6.7],
  },
  bakeryCorner: {
    id: 'bakeryCorner',
    label: 'Daily Bakery',
    description: 'Morning sunlight across the painted bakery sign, awning, and crosswalk.',
    position: [1.75, 2.05, -2.0],
    target: [-5.5, 2.05, -12.6],
  },
  cafeSide: {
    id: 'cafeSide',
    label: 'Hidamari Cafe',
    description: 'Soft pastel cafe terrace, commuter bikes, and garden wall depth.',
    position: [-1.55, 2.05, -5.2],
    target: [5.5, 2.05, -16.8],
  },
  canopyAndSky: {
    id: 'canopyAndSky',
    label: 'Canopy & Sky',
    description: 'Gentle leaf movement against catenary wires and painted morning clouds.',
    position: [0.25, 1.55, 2.6],
    target: [0.9, 5.2, -24.0],
  },
  overShoulderRef: {
    id: 'overShoulderRef',
    label: 'Eye-Level Ref',
    description: 'Future over-the-shoulder perspective continuity check without character yet.',
    position: [-0.42, 1.72, 4.35],
    target: [0.05, 1.38, -2.6],
  },
  aerialStreet: {
    id: 'aerialStreet',
    label: 'Aerial Corridor',
    description: 'Elevated architectural layout showing sunlit alleys and 2.5D horizon layering.',
    position: [-3.2, 8.8, 13.5],
    target: [0, 1.2, -24.0],
  },
};

export const ENVIRONMENT_CAMERA_ORDER: EnvironmentCameraPresetId[] = [
  'primaryVista',
  'bakeryCorner',
  'cafeSide',
  'canopyAndSky',
  'overShoulderRef',
  'aerialStreet',
];

/**
 * Spatial contract reserving clear central road space for future Phase 3 locomotion
 * and smooth over-the-shoulder camera orbit without foliage or curb occlusion.
 */
export const STREET_CLEAR_CORRIDOR = {
  roadHalfWidth: 3.35,
  sidewalkInnerX: 3.64,
  sidewalkOuterX: 6.28,
  recommendedWalkCenterX: 0,
  walkLaneWidth: 2.4,
  characterStartZ: 2.2,
  characterWalkEndZ: -16.0,
  cameraClearCeilingY: 3.2,
} as const;

/**
 * Typed anchor slots prepared for optional distant background pedestrians in later phases.
 * Kept idle in the environment-only preview stage per creative brief.
 */
export interface PedestrianAnchor {
  id: string;
  label: string;
  position: [number, number, number];
  headingYawRad: number;
}

export const DISTANT_PEDESTRIAN_ANCHORS: readonly PedestrianAnchor[] = [
  {
    id: 'sidewalk-left-far',
    label: 'Far Left Sidewalk Stroller',
    position: [-4.85, 0.16, -34.0],
    headingYawRad: Math.PI,
  },
  {
    id: 'sidewalk-right-mid',
    label: 'Right Sidewalk Morning Commuter',
    position: [4.9, 0.16, -42.5],
    headingYawRad: 0,
  },
  {
    id: 'crosswalk-wait-right',
    label: 'Crosswalk Wait Anchor',
    position: [4.1, 0.16, -26.5],
    headingYawRad: Math.PI * 0.5,
  },
] as const;

export const HYBRID_PIPELINE_EVALUATION = {
  chosenApproach: 'Hybrid 2.5D + Selective 3D Architecture',
  layers: [
    '2.5D Painted Sky Dome (sky-morning.webp)',
    '2.5D Layered Horizon Parallax Cards (distant-horizon.webp)',
    '3D Blender Architectural Corridor & Foliage GLB (morning-street.glb)',
    'Custom Three.js Vertex Wind Sway + Dappled Morning Shadows',
  ],
  rawAssetLocation: 'artwork/blender/morning-street.blend + artwork/textures/environment/raw/',
  runtimeAssetLocation:
    'public/models/environment/morning-street.glb + public/textures/environment/',
} as const;
