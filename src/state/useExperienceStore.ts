import { create } from 'zustand';
import { dispatchInteractionEvent } from '@/state/interactionMachine';
import type {
  InteractionEvent,
  InteractionState,
  TransitionLogEntry,
  TransitionResult,
} from '@/types/interaction';

interface ExperienceStoreState {
  interactionState: InteractionState;
  previousState: InteractionState | null;
  isTransitionLocked: boolean;
  lastRejectedReason: string | null;
  transitionHistory: TransitionLogEntry[];
  reducedMotion: boolean;
  webglSupported: boolean;

  dispatchEvent: (event: InteractionEvent, options?: { force?: boolean }) => TransitionResult;
  setTransitionLocked: (locked: boolean) => void;
  setReducedMotion: (reduced: boolean) => void;
  setWebglSupported: (supported: boolean) => void;
  skipIntro: () => TransitionResult;
  resetExperience: (force?: boolean) => TransitionResult;
}

const MAX_HISTORY_ENTRIES = 25;

export const useExperienceStore = create<ExperienceStoreState>((set, get) => ({
  interactionState: 'CITY_IDLE',
  previousState: null,
  isTransitionLocked: false,
  lastRejectedReason: null,
  transitionHistory: [],
  reducedMotion: false,
  webglSupported: true,

  dispatchEvent: (event, options) => {
    const { interactionState, isTransitionLocked, transitionHistory } = get();
    const result = dispatchInteractionEvent(interactionState, event, {
      isTransitionLocked,
      force: options?.force,
    });

    if (!result.ok) {
      set({ lastRejectedReason: result.reason ?? 'Transition rejected.' });
      return result;
    }

    const entry: TransitionLogEntry = {
      from: result.previousState,
      to: result.nextState,
      event,
      timestamp: Date.now(),
    };

    set({
      interactionState: result.nextState,
      previousState: result.previousState,
      lastRejectedReason: null,
      transitionHistory: [...transitionHistory.slice(-(MAX_HISTORY_ENTRIES - 1)), entry],
    });

    return result;
  },

  setTransitionLocked: (locked) => set({ isTransitionLocked: locked }),
  setReducedMotion: (reducedMotion) => set({ reducedMotion }),
  setWebglSupported: (webglSupported) => set({ webglSupported }),

  skipIntro: () => {
    const result = get().dispatchEvent('SKIP_INTRO', { force: true });
    if (result.ok) {
      set({ isTransitionLocked: false });
    }
    return result;
  },

  resetExperience: (force = false) => {
    const result = get().dispatchEvent('RESET_EXPERIENCE', { force });
    if (result.ok && force) {
      set({ isTransitionLocked: false });
    }
    return result;
  },
}));
