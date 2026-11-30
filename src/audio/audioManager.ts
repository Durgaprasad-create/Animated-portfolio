import { Howl, Howler } from 'howler';
import type { AudioCueId } from '@/types/audio';
import { AUDIO_ASSETS } from '@/utils/assetPaths';

class PortfolioAudioManager {
  private cues = new Map<AudioCueId, Howl>();
  private ambientInstanceId: number | null = null;
  private isDisposed = false;

  private ensureCue(id: AudioCueId): Howl {
    const existing = this.cues.get(id);
    if (existing) {
      return existing;
    }

    const isAmbient = id === 'ambient';
    const src =
      id === 'ambient'
        ? AUDIO_ASSETS.morningAmbient
        : id === 'notification'
          ? AUDIO_ASSETS.notificationChime
          : AUDIO_ASSETS.uiConfirm;

    const howl = new Howl({
      src: [src],
      loop: isAmbient,
      volume: isAmbient ? 0.35 : 0.6,
      preload: false,
      onloaderror: (_soundId, err) => {
        if (import.meta.env.DEV) {
          console.warn(`[AudioManager] Load warning for "${id}":`, err);
        }
      },
    });

    this.cues.set(id, howl);
    this.isDisposed = false;
    return howl;
  }

  public async unlock(): Promise<boolean> {
    if (typeof window === 'undefined') {
      return false;
    }

    const ctx = Howler.ctx as AudioContext | null | undefined;
    if (!ctx) {
      return true;
    }
    if (ctx.state === 'suspended') {
      await ctx.resume();
    }
    return (Howler.ctx as AudioContext | null | undefined)?.state === 'running';
  }

  public playAmbient(): void {
    const ambient = this.ensureCue('ambient');
    if (ambient.state() === 'unloaded') {
      ambient.load();
    }
    if (this.ambientInstanceId !== null && ambient.playing(this.ambientInstanceId)) {
      return;
    }
    this.ambientInstanceId = ambient.play();
  }

  public stopAmbient(): void {
    const ambient = this.cues.get('ambient');
    if (!ambient) {
      return;
    }
    ambient.stop();
    this.ambientInstanceId = null;
  }

  public playCue(id: Exclude<AudioCueId, 'ambient'>): void {
    const cue = this.ensureCue(id);
    if (cue.state() === 'unloaded') {
      cue.load();
    }
    cue.play();
  }

  public setMuted(muted: boolean): void {
    Howler.mute(muted);
  }

  public setVolume(volume: number): void {
    const clamped = Math.min(1, Math.max(0, volume));
    Howler.volume(clamped);
  }

  public disposeAll(): void {
    if (this.isDisposed && this.cues.size === 0) {
      return;
    }

    for (const howl of this.cues.values()) {
      howl.stop();
      howl.unload();
    }
    this.cues.clear();
    this.ambientInstanceId = null;
    this.isDisposed = true;
  }
}

export const audioManager = new PortfolioAudioManager();
