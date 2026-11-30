import { useNavigate } from 'react-router';
import { useExperienceStore } from '@/state/useExperienceStore';
import { cn } from '@/utils/cn';

interface SkipIntroButtonProps {
  targetPath?: string | null;
  label?: string;
  className?: string;
}

export function SkipIntroButton({
  targetPath = null,
  label = 'Skip Intro',
  className,
}: SkipIntroButtonProps) {
  const navigate = useNavigate();
  const interactionState = useExperienceStore((state) => state.interactionState);
  const skipIntro = useExperienceStore((state) => state.skipIntro);

  const handleSkip = () => {
    skipIntro();
    if (targetPath) {
      void navigate(targetPath);
    }
  };

  return (
    <button
      type="button"
      onClick={handleSkip}
      disabled={interactionState === 'PORTFOLIO_ACTIVE'}
      className={cn(
        'rounded-full border border-white/50 bg-white/45 px-3 py-1 text-[11px] font-medium text-slate-800/90 backdrop-blur-sm transition hover:bg-white/75 disabled:cursor-not-allowed disabled:opacity-50',
        className,
      )}
    >
      {label}
    </button>
  );
}
