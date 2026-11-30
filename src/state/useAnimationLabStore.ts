import { create } from 'zustand';
import type {
  AnimationClipInfo,
  AssetLoadStatus,
  CameraPresetConfig,
  CameraPresetId,
} from '@/types/animation';

export const LAB_CAMERA_PRESETS: Record<CameraPresetId, CameraPresetConfig> = {
  overview: {
    id: 'overview',
    label: 'Morning Wide',
    description: 'Default three-quarter calibration framing',
    position: [3.2, 2.2, 4.4],
    target: [0, 0.85, 0],
    fov: 42,
  },
  overShoulder: {
    id: 'overShoulder',
    label: 'Over-Shoulder',
    description: 'Simulates camera follow distance prior to phone reveal',
    position: [-1.8, 1.85, 2.7],
    target: [0.15, 0.95, 0],
    fov: 38,
  },
  closeInspect: {
    id: 'closeInspect',
    label: 'Close Detail',
    description: 'Tight geometry and material roughness check',
    position: [1.35, 1.25, 2.1],
    target: [0, 0.9, 0],
    fov: 34,
  },
  phoneFocus: {
    id: 'phoneFocus',
    label: 'Screen Portal',
    description: 'Front-aligned transition target framing',
    position: [0, 1.0, 2.35],
    target: [0, 0.9, 0],
    fov: 32,
  },
};

interface AnimationLabStoreState {
  loadStatus: AssetLoadStatus;
  loadError: string | null;
  clips: AnimationClipInfo[];
  activeClipName: string | null;
  isPlaying: boolean;
  playbackSpeed: number;
  normalizedTime: number;
  resetCounter: number;
  cameraPreset: CameraPresetId;
  scrollProgress: number;
  scrollSyncEnabled: boolean;

  setLoadStatus: (status: AssetLoadStatus, error?: string | null) => void;
  setClips: (clips: AnimationClipInfo[]) => void;
  setActiveClipName: (clipName: string | null) => void;
  play: () => void;
  pause: () => void;
  togglePlay: () => void;
  resetPlayback: () => void;
  setPlaybackSpeed: (speed: number) => void;
  setNormalizedTime: (time: number) => void;
  setCameraPreset: (preset: CameraPresetId) => void;
  setScrollProgress: (progress: number) => void;
  setScrollSyncEnabled: (enabled: boolean) => void;
  resetLab: () => void;
}

const clamp01 = (value: number): number => Math.min(1, Math.max(0, value));

export const useAnimationLabStore = create<AnimationLabStoreState>((set) => ({
  loadStatus: 'idle',
  loadError: null,
  clips: [],
  activeClipName: null,
  isPlaying: true,
  playbackSpeed: 1,
  normalizedTime: 0,
  resetCounter: 0,
  cameraPreset: 'overview',
  scrollProgress: 0,
  scrollSyncEnabled: true,

  setLoadStatus: (loadStatus, loadError = null) => set({ loadStatus, loadError }),

  setClips: (clips) =>
    set((state) => ({
      clips,
      activeClipName:
        state.activeClipName && clips.some((clip) => clip.name === state.activeClipName)
          ? state.activeClipName
          : (clips[0]?.name ?? null),
    })),

  setActiveClipName: (activeClipName) => set({ activeClipName, normalizedTime: 0 }),
  play: () => set({ isPlaying: true }),
  pause: () => set({ isPlaying: false }),
  togglePlay: () => set((state) => ({ isPlaying: !state.isPlaying })),
  resetPlayback: () =>
    set((state) => ({
      isPlaying: false,
      normalizedTime: 0,
      resetCounter: state.resetCounter + 1,
    })),
  setPlaybackSpeed: (speed) => set({ playbackSpeed: Math.min(2, Math.max(0.25, speed)) }),
  setNormalizedTime: (time) => set({ normalizedTime: clamp01(time) }),
  setCameraPreset: (cameraPreset) => set({ cameraPreset, scrollSyncEnabled: false }),
  setScrollProgress: (progress) => set({ scrollProgress: clamp01(progress) }),
  setScrollSyncEnabled: (scrollSyncEnabled) => set({ scrollSyncEnabled }),
  resetLab: () =>
    set((state) => ({
      isPlaying: true,
      playbackSpeed: 1,
      normalizedTime: 0,
      resetCounter: state.resetCounter + 1,
      cameraPreset: 'overview',
      scrollProgress: 0,
      scrollSyncEnabled: true,
    })),
}));
