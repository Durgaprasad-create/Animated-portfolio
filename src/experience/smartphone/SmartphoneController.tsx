import type { InteractionState } from '@/types/interaction';

export interface NotificationPayload {
  sender: string;
  message: string;
  displayTime: string;
}

export const DEFAULT_INTRO_NOTIFICATION: NotificationPayload = {
  sender: 'Durga',
  message: 'Hi',
  displayTime: '09:24',
};

export interface SmartphoneSurfaceState {
  visible: boolean;
  notificationExpanded: boolean;
  portalActive: boolean;
  payload: NotificationPayload;
}

export function deriveSmartphoneSurfaceState(
  interactionState: InteractionState,
  payload: NotificationPayload = DEFAULT_INTRO_NOTIFICATION,
): SmartphoneSurfaceState {
  return {
    visible:
      interactionState === 'PHONE_RETRIEVAL' ||
      interactionState === 'PHONE_VISIBLE' ||
      interactionState === 'NOTIFICATION_OPENED' ||
      interactionState === 'CAMERA_TRANSITION' ||
      interactionState === 'PORTFOLIO_ACTIVE',
    notificationExpanded:
      interactionState === 'NOTIFICATION_RECEIVED' ||
      interactionState === 'PHONE_VISIBLE' ||
      interactionState === 'NOTIFICATION_OPENED',
    portalActive: interactionState === 'PORTFOLIO_ACTIVE',
    payload,
  };
}
