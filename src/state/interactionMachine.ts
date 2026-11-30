import type { InteractionEvent, InteractionState, TransitionResult } from '@/types/interaction';

export const VALID_STATE_TRANSITIONS: Record<InteractionState, readonly InteractionState[]> = {
  CITY_IDLE: ['CHARACTER_WALKING', 'NOTIFICATION_RECEIVED', 'PORTFOLIO_ACTIVE'],
  CHARACTER_WALKING: ['NOTIFICATION_RECEIVED', 'CITY_IDLE', 'PORTFOLIO_ACTIVE'],
  NOTIFICATION_RECEIVED: ['PHONE_RETRIEVAL', 'PORTFOLIO_ACTIVE'],
  PHONE_RETRIEVAL: ['PHONE_VISIBLE', 'PORTFOLIO_ACTIVE'],
  PHONE_VISIBLE: ['NOTIFICATION_OPENED', 'RETURN_TO_WORLD', 'PORTFOLIO_ACTIVE'],
  NOTIFICATION_OPENED: ['CAMERA_TRANSITION', 'PORTFOLIO_ACTIVE'],
  CAMERA_TRANSITION: ['PORTFOLIO_ACTIVE'],
  PORTFOLIO_ACTIVE: ['RETURN_TO_WORLD'],
  RETURN_TO_WORLD: ['CITY_IDLE', 'CHARACTER_WALKING'],
};

interface EventRule {
  from: readonly InteractionState[];
  to: InteractionState;
}

export const EVENT_TRANSITION_RULES: Record<
  Exclude<InteractionEvent, 'SKIP_INTRO' | 'RESET_EXPERIENCE'>,
  EventRule
> = {
  START_WALK: {
    from: ['CITY_IDLE', 'RETURN_TO_WORLD'],
    to: 'CHARACTER_WALKING',
  },
  RECEIVE_NOTIFICATION: {
    from: ['CITY_IDLE', 'CHARACTER_WALKING'],
    to: 'NOTIFICATION_RECEIVED',
  },
  RETRIEVE_PHONE: {
    from: ['NOTIFICATION_RECEIVED'],
    to: 'PHONE_RETRIEVAL',
  },
  SHOW_PHONE: {
    from: ['PHONE_RETRIEVAL'],
    to: 'PHONE_VISIBLE',
  },
  OPEN_NOTIFICATION: {
    from: ['PHONE_VISIBLE'],
    to: 'NOTIFICATION_OPENED',
  },
  START_CAMERA_TRANSITION: {
    from: ['NOTIFICATION_OPENED'],
    to: 'CAMERA_TRANSITION',
  },
  ENTER_PORTFOLIO: {
    from: ['CAMERA_TRANSITION'],
    to: 'PORTFOLIO_ACTIVE',
  },
  REQUEST_RETURN_TO_WORLD: {
    from: ['PORTFOLIO_ACTIVE', 'PHONE_VISIBLE'],
    to: 'RETURN_TO_WORLD',
  },
  COMPLETE_RETURN_TO_WORLD: {
    from: ['RETURN_TO_WORLD'],
    to: 'CITY_IDLE',
  },
};

export interface TransitionGuardOptions {
  isTransitionLocked?: boolean;
  force?: boolean;
}

export function canTransition(from: InteractionState, to: InteractionState): boolean {
  if (from === to) {
    return false;
  }
  return VALID_STATE_TRANSITIONS[from].includes(to);
}

export function transitionState(
  current: InteractionState,
  target: InteractionState,
  options: TransitionGuardOptions = {},
): TransitionResult {
  const { isTransitionLocked = false, force = false } = options;

  if (current === target) {
    return {
      ok: false,
      previousState: current,
      nextState: current,
      reason: `Repeated trigger ignored: already in ${current}.`,
    };
  }

  if (isTransitionLocked && !force) {
    return {
      ok: false,
      previousState: current,
      nextState: current,
      reason: `Conflicting transition blocked while ${current} is locked.`,
    };
  }

  if (!canTransition(current, target) && !force) {
    return {
      ok: false,
      previousState: current,
      nextState: current,
      reason: `Invalid transition from ${current} to ${target}.`,
    };
  }

  return {
    ok: true,
    previousState: current,
    nextState: target,
  };
}

export function dispatchInteractionEvent(
  current: InteractionState,
  event: InteractionEvent,
  options: TransitionGuardOptions = {},
): TransitionResult {
  const { isTransitionLocked = false, force = false } = options;

  if (event === 'RESET_EXPERIENCE') {
    if (current === 'CITY_IDLE') {
      return {
        ok: false,
        previousState: current,
        nextState: current,
        reason: 'Repeated trigger ignored: already in CITY_IDLE.',
      };
    }

    if (isTransitionLocked && !force) {
      return {
        ok: false,
        previousState: current,
        nextState: current,
        reason: `Conflicting reset blocked while ${current} is locked.`,
      };
    }

    return {
      ok: true,
      previousState: current,
      nextState: 'CITY_IDLE',
    };
  }

  if (event === 'SKIP_INTRO') {
    return transitionState(current, 'PORTFOLIO_ACTIVE', options);
  }

  const rule = EVENT_TRANSITION_RULES[event];
  if (!rule.from.includes(current)) {
    const reason =
      current === rule.to
        ? `Repeated trigger ignored: event ${event} already resolved in ${current}.`
        : `Event ${event} is not valid while in ${current}.`;
    return {
      ok: false,
      previousState: current,
      nextState: current,
      reason,
    };
  }

  return transitionState(current, rule.to, options);
}
