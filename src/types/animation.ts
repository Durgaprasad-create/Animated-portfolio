export type AssetLoadStatus = 'idle' | 'loading' | 'ready' | 'error';

export interface AnimationClipInfo {
  name: string;
  duration: number;
}

export type CameraPresetId = 'overview' | 'overShoulder' | 'closeInspect' | 'phoneFocus';

export interface CameraPresetConfig {
  id: CameraPresetId;
  label: string;
  description: string;
  position: [number, number, number];
  target: [number, number, number];
  fov: number;
}
