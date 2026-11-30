import { Suspense, lazy } from 'react';
import { AudioToggle } from '@/components/AudioToggle';
import { SkipIntroButton } from '@/components/SkipIntroButton';
import { useExperienceStore } from '@/state/useExperienceStore';

const LazyMorningWalkViewport = lazy(() =>
  import('@/experience/MorningWalkViewport').then((mod) => ({
    default: mod.MorningWalkViewport,
  })),
);

/**
 * Root `/` cinema opening experience.
 * Preserves full-screen morning walk immersion without upfront identity cards or nav bars;
 * portfolio identity and sections reveal naturally inside the smartphone experience.
 */
export function InteractiveHomePage() {
  const interactionState = useExperienceStore((state) => state.interactionState);
  const hideCornerControls =
    interactionState === 'NOTIFICATION_RECEIVED' ||
    interactionState === 'PHONE_RETRIEVAL' ||
    interactionState === 'PHONE_VISIBLE' ||
    interactionState === 'NOTIFICATION_OPENED' ||
    interactionState === 'CAMERA_TRANSITION' ||
    interactionState === 'PORTFOLIO_ACTIVE';

  return (
    <div className="relative h-screen w-screen overflow-hidden bg-[#DCE8F4]">
      <Suspense fallback={<div className="h-full w-full bg-[#DCE8F4]" />}>
        <LazyMorningWalkViewport interactiveStory showPortfolioFallbackLink />
      </Suspense>

      <div
        aria-label="Scene utility controls"
        className={`pointer-events-none absolute top-4 right-4 z-20 flex items-center gap-2 transition-opacity duration-400 ${
          hideCornerControls ? 'opacity-0' : 'opacity-100'
        }`}
      >
        <AudioToggle
          className={hideCornerControls ? 'pointer-events-none' : 'pointer-events-auto'}
          buttonClassName="rounded-full border-white/45 bg-white/40 px-3 py-1 text-[11px] font-medium text-slate-800/85 backdrop-blur-sm hover:bg-white/75"
        />
        <SkipIntroButton
          className={hideCornerControls ? 'pointer-events-none' : 'pointer-events-auto'}
        />
      </div>
    </div>
  );
}
