import '@testing-library/jest-dom/vitest';
import { cleanup } from '@testing-library/react';
import { afterEach, beforeAll } from 'vitest';
import { useAnimationLabStore } from '@/state/useAnimationLabStore';
import { useAudioStore } from '@/state/useAudioStore';
import { useExperienceStore } from '@/state/useExperienceStore';

beforeAll(() => {
  if (typeof window !== 'undefined' && typeof window.matchMedia !== 'function') {
    Object.defineProperty(window, 'matchMedia', {
      writable: true,
      value: (query: string) => ({
        matches: false,
        media: query,
        onchange: null,
        addListener: () => {},
        removeListener: () => {},
        addEventListener: () => {},
        removeEventListener: () => {},
        dispatchEvent: () => false,
      }),
    });
  }
});

afterEach(() => {
  cleanup();
  useExperienceStore.setState({
    interactionState: 'CITY_IDLE',
    previousState: null,
    isTransitionLocked: false,
    lastRejectedReason: null,
    transitionHistory: [],
    reducedMotion: false,
    webglSupported: true,
  });
  useAnimationLabStore.getState().resetLab();
  useAudioStore.getState().disposeAudio();
});
