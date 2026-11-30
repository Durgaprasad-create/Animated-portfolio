import { useAudioStore } from '@/state/useAudioStore';
import { cn } from '@/utils/cn';

interface AudioToggleProps {
  className?: string;
  buttonClassName?: string;
}

export function AudioToggle({ className, buttonClassName }: AudioToggleProps) {
  const unlocked = useAudioStore((state) => state.unlocked);
  const muted = useAudioStore((state) => state.muted);
  const ambientPlaying = useAudioStore((state) => state.ambientPlaying);
  const toggleAmbient = useAudioStore((state) => state.toggleAmbient);
  const toggleMute = useAudioStore((state) => state.toggleMute);

  const baseButtonClass =
    'rounded-md border border-[var(--color-border-subtle)] bg-[var(--color-bg-surface)] px-3 py-1.5 text-xs font-medium text-[var(--color-text-primary)] transition hover:bg-[var(--color-bg-muted)]';

  return (
    <div className={cn('inline-flex items-center gap-1.5', className)}>
      <button
        type="button"
        onClick={() => void toggleAmbient()}
        aria-pressed={ambientPlaying}
        className={cn(baseButtonClass, buttonClassName)}
      >
        {!unlocked ? 'Sound' : ambientPlaying ? 'Pause Sound' : 'Play Sound'}
      </button>
      {unlocked && (
        <button
          type="button"
          onClick={toggleMute}
          aria-pressed={muted}
          aria-label={muted ? 'Unmute audio' : 'Mute audio'}
          className={cn(baseButtonClass, 'text-[var(--color-text-secondary)]', buttonClassName)}
        >
          {muted ? 'Muted' : 'Audio On'}
        </button>
      )}
    </div>
  );
}
