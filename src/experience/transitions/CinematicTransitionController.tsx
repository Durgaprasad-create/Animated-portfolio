import { useEffect } from 'react';
import { useExperienceStore } from '@/state/useExperienceStore';
import type { InteractionState } from '@/types/interaction';

const LOCKED_TRANSITION_STATES: ReadonlySet<InteractionState> = new Set([
  'PHONE_RETRIEVAL',
  'CAMERA_TRANSITION',
  'RETURN_TO_WORLD',
]);

/**
 * Phase 1 transition coordination boundary.
 * Mirrors atomic transition states into store locks cleanly without authoring
 * the final Phase 2/3 cinematic sequences prematurely.
 */
export function CinematicTransitionController() {
  const interactionState = useExperienceStore((state) => state.interactionState);
  const setTransitionLocked = useExperienceStore((state) => state.setTransitionLocked);

  useEffect(() => {
    setTransitionLocked(LOCKED_TRANSITION_STATES.has(interactionState));
    return () => {
      setTransitionLocked(false);
    };
  }, [interactionState, setTransitionLocked]);

  return null;
}
