import { create } from 'zustand';
import { audioManager } from '@/audio/audioManager';
import type { AudioCueId, AudioStateSnapshot } from '@/types/audio';

interface AudioStoreState extends AudioStateSnapshot {
  unlockAudio: (playAmbientCue?: boolean) => Promise<void>;
  playCue: (cue: AudioCueId) => Promise<void>;
  toggleAmbient: () => Promise<void>;
  toggleMute: () => void;
  setMuted: (muted: boolean) => void;
  setVolume: (volume: number) => void;
  disposeAudio: () => void;
}

export const useAudioStore = create<AudioStoreState>((set, get) => ({
  unlocked: false,
  muted: false,
  volume: 0.5,
  ambientPlaying: false,
  lastCuePlayed: null,
  audioError: null,

  unlockAudio: async (playAmbientCue = false) => {
    try {
      const canPlay = await audioManager.unlock();
      if (!canPlay) {
        return;
      }
      audioManager.setVolume(get().volume);
      audioManager.setMuted(get().muted);
      set({ unlocked: true, audioError: null });

      if (playAmbientCue) {
        audioManager.playAmbient();
        set({ ambientPlaying: true, lastCuePlayed: 'ambient' });
      }
    } catch (error) {
      const message =
        error instanceof Error ? error.message : 'Audio playback could not be initialized.';
      set({ audioError: message });
    }
  },

  playCue: async (cue) => {
    try {
      if (!get().unlocked) {
        const canPlay = await audioManager.unlock();
        if (!canPlay) {
          return;
        }
        set({ unlocked: true });
      }

      if (cue === 'ambient') {
        audioManager.playAmbient();
        set({ ambientPlaying: true, lastCuePlayed: 'ambient', audioError: null });
        return;
      }

      audioManager.playCue(cue);
      set({ lastCuePlayed: cue, audioError: null });
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Unable to trigger audio cue.';
      set({ audioError: message });
    }
  },

  toggleAmbient: async () => {
    const { ambientPlaying, unlocked } = get();
    if (!unlocked) {
      await get().unlockAudio(true);
      return;
    }

    if (ambientPlaying) {
      audioManager.stopAmbient();
      set({ ambientPlaying: false });
    } else {
      audioManager.playAmbient();
      set({ ambientPlaying: true, lastCuePlayed: 'ambient' });
    }
  },

  toggleMute: () => {
    const nextMuted = !get().muted;
    audioManager.setMuted(nextMuted);
    set({ muted: nextMuted });
  },

  setMuted: (muted) => {
    audioManager.setMuted(muted);
    set({ muted });
  },

  setVolume: (volume) => {
    const clamped = Math.min(1, Math.max(0, volume));
    audioManager.setVolume(clamped);
    set({ volume: clamped });
  },

  disposeAudio: () => {
    audioManager.disposeAll();
    set({ ambientPlaying: false, unlocked: false, lastCuePlayed: null });
  },
}));
