export const INTERACTION_STATES = [
  'CITY_IDLE',
  'CHARACTER_WALKING',
  'NOTIFICATION_RECEIVED',
  'PHONE_RETRIEVAL',
  'PHONE_VISIBLE',
  'NOTIFICATION_OPENED',
  'CAMERA_TRANSITION',
  'PORTFOLIO_ACTIVE',
  'RETURN_TO_WORLD',
] as const;

export type InteractionState = (typeof INTERACTION_STATES)[number];

export type InteractionEvent =
  | 'START_WALK'
  | 'RECEIVE_NOTIFICATION'
  | 'RETRIEVE_PHONE'
  | 'SHOW_PHONE'
  | 'OPEN_NOTIFICATION'
  | 'START_CAMERA_TRANSITION'
  | 'ENTER_PORTFOLIO'
  | 'REQUEST_RETURN_TO_WORLD'
  | 'COMPLETE_RETURN_TO_WORLD'
  | 'SKIP_INTRO'
  | 'RESET_EXPERIENCE';

export interface TransitionResult {
  ok: boolean;
  previousState: InteractionState;
  nextState: InteractionState;
  reason?: string;
}

export interface TransitionLogEntry {
  from: InteractionState;
  to: InteractionState;
  event?: InteractionEvent;
  timestamp: number;
}
