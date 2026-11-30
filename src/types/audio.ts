export type AudioCueId = 'ambient' | 'notification' | 'uiConfirm';

export interface AudioStateSnapshot {
  unlocked: boolean;
  muted: boolean;
  volume: number;
  ambientPlaying: boolean;
  lastCuePlayed: AudioCueId | null;
  audioError: string | null;
}
