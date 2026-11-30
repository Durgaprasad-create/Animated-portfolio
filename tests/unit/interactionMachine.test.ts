import { describe, expect, it } from 'vitest';
import {
  canTransition,
  dispatchInteractionEvent,
  transitionState,
} from '@/state/interactionMachine';
import { useExperienceStore } from '@/state/useExperienceStore';
import { INTERACTION_STATES } from '@/types/interaction';

describe('interactionMachine', () => {
  it('defines all nine required interaction states', () => {
    expect(INTERACTION_STATES).toEqual([
      'CITY_IDLE',
      'CHARACTER_WALKING',
      'NOTIFICATION_RECEIVED',
      'PHONE_RETRIEVAL',
      'PHONE_VISIBLE',
      'NOTIFICATION_OPENED',
      'CAMERA_TRANSITION',
      'PORTFOLIO_ACTIVE',
      'RETURN_TO_WORLD',
    ]);
  });

  it('supports the full end-to-end storytelling transition sequence', () => {
    let state = useExperienceStore.getState().interactionState;
    expect(state).toBe('CITY_IDLE');

    const sequence = [
      ['START_WALK', 'CHARACTER_WALKING'],
      ['RECEIVE_NOTIFICATION', 'NOTIFICATION_RECEIVED'],
      ['RETRIEVE_PHONE', 'PHONE_RETRIEVAL'],
      ['SHOW_PHONE', 'PHONE_VISIBLE'],
      ['OPEN_NOTIFICATION', 'NOTIFICATION_OPENED'],
      ['START_CAMERA_TRANSITION', 'CAMERA_TRANSITION'],
      ['ENTER_PORTFOLIO', 'PORTFOLIO_ACTIVE'],
      ['REQUEST_RETURN_TO_WORLD', 'RETURN_TO_WORLD'],
      ['COMPLETE_RETURN_TO_WORLD', 'CITY_IDLE'],
    ] as const;

    for (const [event, expectedState] of sequence) {
      const result = dispatchInteractionEvent(state, event);
      expect(result.ok).toBe(true);
      expect(result.nextState).toBe(expectedState);
      state = result.nextState;
    }
  });

  it('prevents repeated triggers and self-transitions', () => {
    expect(canTransition('CITY_IDLE', 'CITY_IDLE')).toBe(false);

    const selfResult = transitionState('PORTFOLIO_ACTIVE', 'PORTFOLIO_ACTIVE');
    expect(selfResult.ok).toBe(false);
    expect(selfResult.reason).toContain('Repeated trigger ignored');

    const duplicateSkip = dispatchInteractionEvent('PORTFOLIO_ACTIVE', 'SKIP_INTRO');
    expect(duplicateSkip.ok).toBe(false);
    expect(duplicateSkip.nextState).toBe('PORTFOLIO_ACTIVE');
  });

  it('blocks conflicting transitions while transition lock is active', () => {
    const blocked = dispatchInteractionEvent('PHONE_RETRIEVAL', 'SHOW_PHONE', {
      isTransitionLocked: true,
    });
    expect(blocked.ok).toBe(false);
    expect(blocked.nextState).toBe('PHONE_RETRIEVAL');
    expect(blocked.reason).toContain('locked');
  });

  it('rejects invalid out-of-order jumps', () => {
    const invalid = dispatchInteractionEvent('CITY_IDLE', 'OPEN_NOTIFICATION');
    expect(invalid.ok).toBe(false);
    expect(invalid.nextState).toBe('CITY_IDLE');
    expect(invalid.reason).toContain('not valid');
  });

  it('allows skipIntro from pre-portfolio state and records history in store', () => {
    const store = useExperienceStore.getState();
    const walk = store.dispatchEvent('START_WALK');
    expect(walk.ok).toBe(true);

    store.setTransitionLocked(true);
    const skip = store.skipIntro();
    expect(skip.ok).toBe(true);
    expect(useExperienceStore.getState().interactionState).toBe('PORTFOLIO_ACTIVE');
    expect(useExperienceStore.getState().isTransitionLocked).toBe(false);
    expect(useExperienceStore.getState().transitionHistory).toHaveLength(2);
  });
});
