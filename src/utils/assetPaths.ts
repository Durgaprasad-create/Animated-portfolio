export const MODEL_ASSETS = {
  testAnimation: '/models/test-animation.glb',
  character: '/models/character/character.glb',
  morningStreet: '/models/environment/morning-street.glb',
} as const;

export const ENVIRONMENT_TEXTURES = {
  skyMorning: '/textures/environment/sky-painted-morning.webp',
  distantHorizon: '/textures/environment/painted-distant-horizon.webp',
} as const;

export const AUDIO_ASSETS = {
  morningAmbient: '/audio/morning-ambient.wav',
  notificationChime: '/audio/notification-chime.wav',
  uiConfirm: '/audio/ui-confirm.wav',
} as const;
