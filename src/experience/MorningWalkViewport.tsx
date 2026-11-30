import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { audioManager } from '@/audio/audioManager';
import { ExperienceCanvas } from '@/experience/ExperienceCanvas';
import { MorningWalkExperience } from '@/experience/MorningWalkExperience';
import {
  WALK_SCENE_BOUNDS,
  flatGround,
  type GroundHeight,
} from '@/experience/character/walkGrounding';
import { CinematicTransitionController } from '@/experience/transitions/CinematicTransitionController';
import { useKeyboardShortcuts } from '@/hooks/useKeyboardShortcuts';
import { PortfolioOverlayApp } from '@/portfolio/components/PortfolioOverlayApp';
import { useAudioStore } from '@/state/useAudioStore';
import { useExperienceStore } from '@/state/useExperienceStore';
import type { AssetLoadStatus } from '@/types/animation';

interface MorningWalkViewportProps {
  groundHeight?: GroundHeight;
  renderWorld: (onStatus: (status: AssetLoadStatus, error?: string | null) => void) => ReactNode;
  children?: ReactNode;
  interactiveStory?: boolean;
  showPortfolioFallbackLink?: boolean;
  ariaLabel?: string;
}

/** The host provides the world for the walking and smartphone sequence. */
export function MorningWalkViewport({
  groundHeight = flatGround,
  renderWorld,
  children,
  interactiveStory = false,
  showPortfolioFallbackLink = false,
  ariaLabel = 'Walking story',
}: MorningWalkViewportProps) {
  const [characterStatus, setCharacterStatus] = useState<AssetLoadStatus>('loading');
  const [environmentStatus, setEnvironmentStatus] = useState<AssetLoadStatus>('loading');
  const [loadError, setLoadError] = useState<string | null>(null);
  const [loopCurtainVisible, setLoopCurtainVisible] = useState(false);

  const curtainTimerRef = useRef<number | null>(null);
  const wheelAccumRef = useRef(0);
  const wheelResetTimerRef = useRef<number | null>(null);
  const reducedMotion = useExperienceStore((state) => state.reducedMotion);
  const interactionState = useExperienceStore((state) => state.interactionState);
  const dispatchEvent = useExperienceStore((state) => state.dispatchEvent);
  const resetExperience = useExperienceStore((state) => state.resetExperience);

  const unlocked = useAudioStore((state) => state.unlocked);
  const muted = useAudioStore((state) => state.muted);
  const ambientPlaying = useAudioStore((state) => state.ambientPlaying);
  const unlockAudio = useAudioStore((state) => state.unlockAudio);
  const playCue = useAudioStore((state) => state.playCue);
  const setVolume = useAudioStore((state) => state.setVolume);
  const toggleMute = useAudioStore((state) => state.toggleMute);

  const sceneReady =
    characterStatus === 'ready' && environmentStatus === 'ready' && loadError === null;
  const sceneStatus: AssetLoadStatus = loadError ? 'error' : sceneReady ? 'ready' : 'loading';

  // Ensure the interactive story enters active street walking cleanly
  useEffect(() => {
    if (!interactiveStory) {
      return;
    }
    const current = useExperienceStore.getState().interactionState;
    if (current === 'CITY_IDLE') {
      dispatchEvent('START_WALK');
    }
  }, [dispatchEvent, interactiveStory]);

  // Orchestrate multi-step timed storytelling beats cleanly with timer cancellation
  useEffect(() => {
    if (!interactiveStory) {
      return;
    }

    let timerId: number | null = null;
    const ms = (normal: number, reduced: number) => (reducedMotion ? reduced : normal);

    if (interactionState === 'NOTIFICATION_RECEIVED') {
      timerId = window.setTimeout(
        () => {
          dispatchEvent('RETRIEVE_PHONE');
        },
        ms(480, 120),
      );
    } else if (interactionState === 'PHONE_RETRIEVAL') {
      timerId = window.setTimeout(
        () => {
          dispatchEvent('SHOW_PHONE', { force: true });
        },
        ms(1280, 160),
      );
    } else if (interactionState === 'NOTIFICATION_OPENED') {
      timerId = window.setTimeout(
        () => {
          dispatchEvent('START_CAMERA_TRANSITION');
        },
        ms(440, 100),
      );
    } else if (interactionState === 'CAMERA_TRANSITION') {
      timerId = window.setTimeout(
        () => {
          dispatchEvent('ENTER_PORTFOLIO', { force: true });
        },
        ms(920, 140),
      );
    } else if (interactionState === 'RETURN_TO_WORLD') {
      timerId = window.setTimeout(
        () => {
          const completed = dispatchEvent('COMPLETE_RETURN_TO_WORLD', { force: true });
          if (completed.ok) {
            dispatchEvent('START_WALK', { force: true });
          }
        },
        ms(1120, 160),
      );
    }

    return () => {
      if (timerId !== null) {
        window.clearTimeout(timerId);
      }
    };
  }, [dispatchEvent, interactionState, interactiveStory, reducedMotion]);

  const handleCharacterStatus = useCallback(
    (status: AssetLoadStatus, error: string | null = null) => {
      setCharacterStatus(status);
      if (error) {
        setLoadError(error);
      }
    },
    [],
  );

  const handleEnvironmentStatus = useCallback(
    (status: AssetLoadStatus, error: string | null = null) => {
      setEnvironmentStatus(status);
      if (error) {
        setLoadError(error);
      }
    },
    [],
  );

  const handleLoopWrap = useCallback(() => {
    setLoopCurtainVisible(true);
    if (curtainTimerRef.current !== null) {
      window.clearTimeout(curtainTimerRef.current);
    }
    curtainTimerRef.current = window.setTimeout(() => {
      setLoopCurtainVisible(false);
      curtainTimerRef.current = null;
    }, 650);
  }, []);

  const activateQuietAmbience = useCallback(() => {
    if (!unlocked) {
      setVolume(0.28);
      void unlockAudio(true);
    }
  }, [setVolume, unlockAudio, unlocked]);

  const triggerStoryNotification = useCallback(() => {
    activateQuietAmbience();
    if (!interactiveStory || !sceneReady) {
      return;
    }
    if (interactionState === 'CHARACTER_WALKING' || interactionState === 'CITY_IDLE') {
      const result = dispatchEvent('RECEIVE_NOTIFICATION');
      if (result.ok) {
        void playCue('notification');
      }
    }
  }, [
    activateQuietAmbience,
    dispatchEvent,
    interactionState,
    interactiveStory,
    playCue,
    sceneReady,
  ]);

  const handleViewportPointerDown = useCallback(
    (event: React.PointerEvent<HTMLElement>) => {
      if (event.pointerType === 'mouse' && event.button !== 0) {
        return;
      }
      triggerStoryNotification();
    },
    [triggerStoryNotification],
  );

  const handleViewportWheel = useCallback(
    (event: React.WheelEvent<HTMLElement>) => {
      if (
        !interactiveStory ||
        !sceneReady ||
        (interactionState !== 'CHARACTER_WALKING' && interactionState !== 'CITY_IDLE')
      ) {
        wheelAccumRef.current = 0;
        return;
      }

      wheelAccumRef.current += Math.abs(event.deltaY) + Math.abs(event.deltaX);
      if (wheelResetTimerRef.current !== null) {
        window.clearTimeout(wheelResetTimerRef.current);
      }

      if (wheelAccumRef.current >= 42) {
        wheelAccumRef.current = 0;
        wheelResetTimerRef.current = null;
        triggerStoryNotification();
        return;
      }

      wheelResetTimerRef.current = window.setTimeout(() => {
        wheelAccumRef.current = 0;
        wheelResetTimerRef.current = null;
      }, 450);
    },
    [interactionState, interactiveStory, sceneReady, triggerStoryNotification],
  );

  const handleOpenNotification = useCallback(() => {
    if (!interactiveStory) {
      return;
    }
    if (interactionState === 'PHONE_VISIBLE') {
      const result = dispatchEvent('OPEN_NOTIFICATION');
      if (result.ok) {
        void playCue('uiConfirm');
      }
    }
  }, [dispatchEvent, interactionState, interactiveStory, playCue]);

  const handleReturnToWorld = useCallback(() => {
    if (!interactiveStory) {
      return;
    }
    const result = dispatchEvent('REQUEST_RETURN_TO_WORLD');
    if (result.ok) {
      void playCue('uiConfirm');
    } else {
      resetExperience(true);
      dispatchEvent('START_WALK', { force: true });
    }
  }, [dispatchEvent, interactiveStory, playCue, resetExperience]);

  const shortcuts = useMemo(
    () => [
      {
        key: 'm',
        onTrigger: () => {
          if (!unlocked) {
            activateQuietAmbience();
          } else {
            toggleMute();
          }
        },
      },
      {
        key: 'Enter',
        enabled: interactiveStory,
        onTrigger: () => {
          if (interactionState === 'CHARACTER_WALKING' || interactionState === 'CITY_IDLE') {
            triggerStoryNotification();
          } else if (interactionState === 'PHONE_VISIBLE') {
            handleOpenNotification();
          }
        },
      },
      {
        key: 'Escape',
        enabled:
          interactiveStory &&
          (interactionState === 'PHONE_VISIBLE' || interactionState === 'PORTFOLIO_ACTIVE'),
        onTrigger: handleReturnToWorld,
      },
    ],
    [
      activateQuietAmbience,
      handleOpenNotification,
      handleReturnToWorld,
      interactionState,
      interactiveStory,
      toggleMute,
      triggerStoryNotification,
      unlocked,
    ],
  );
  useKeyboardShortcuts(shortcuts);

  useEffect(() => {
    return () => {
      if (curtainTimerRef.current !== null) {
        window.clearTimeout(curtainTimerRef.current);
      }
      if (wheelResetTimerRef.current !== null) {
        window.clearTimeout(wheelResetTimerRef.current);
      }
      audioManager.stopAmbient();
    };
  }, []);

  const effectiveSceneState = interactiveStory ? interactionState : 'CHARACTER_WALKING';
  const showScreenFlash = interactiveStory && interactionState === 'CAMERA_TRANSITION';
  const portfolioActive = interactiveStory && interactionState === 'PORTFOLIO_ACTIVE';

  return (
    <main
      className="relative h-screen w-screen overflow-hidden bg-[#D6E6F4]"
      onPointerDown={handleViewportPointerDown}
      onWheel={handleViewportWheel}
      onKeyDown={activateQuietAmbience}
      tabIndex={0}
      aria-label={ariaLabel}
    >
      {interactiveStory ? <CinematicTransitionController /> : null}

      <ExperienceCanvas
        cameraPosition={[
          0.24,
          groundHeight(WALK_SCENE_BOUNDS.startX, WALK_SCENE_BOUNDS.startZ) + 2.34,
          WALK_SCENE_BOUNDS.startZ + 5.75,
        ]}
        cameraFov={50}
        cameraNear={0.04}
        cameraFar={260}
        frameloop={portfolioActive ? 'never' : 'always'}
        loadingLabel="Loading story…"
        showPortfolioFallbackLink={showPortfolioFallbackLink}
      >
        {renderWorld(handleEnvironmentStatus)}
        <MorningWalkExperience
          groundHeight={groundHeight}
          interactionState={effectiveSceneState}
          reducedMotion={reducedMotion}
          onCharacterStatusChange={handleCharacterStatus}
          onLoopWrap={handleLoopWrap}
          onOpenNotification={handleOpenNotification}
        />
      </ExperienceCanvas>

      {/* Soft morning veil hiding initial GLB stream and seamless block wraps */}
      <div
        data-testid="scene-mist-veil"
        aria-hidden="true"
        className={`pointer-events-none absolute inset-0 z-[5] bg-[#DCE8F4] transition-opacity duration-500 ${
          sceneStatus === 'loading' || loopCurtainVisible ? 'opacity-95' : 'opacity-0'
        }`}
      />

      {/* Luminous screen entry dissolve during CAMERA_TRANSITION */}
      <div
        aria-hidden="true"
        className={`pointer-events-none absolute inset-0 z-20 bg-[#F6F9FC] transition-opacity duration-500 ${
          showScreenFlash ? 'opacity-90' : 'opacity-0'
        }`}
      />

      {/* Discreet minimal cue awaiting visitor click, tap, or intentional scroll */}
      {interactiveStory && sceneReady && interactionState === 'CHARACTER_WALKING' ? (
        <div className="pointer-events-none fixed inset-x-0 bottom-5 z-10 flex justify-center">
          <button
            type="button"
            onClick={(event) => {
              event.stopPropagation();
              triggerStoryNotification();
            }}
            aria-label="Click or scroll to begin story interaction"
            className="pointer-events-auto inline-flex items-center gap-2 bg-transparent px-3 py-1 text-[11px] font-medium tracking-[0.06em] text-white/80 [text-shadow:0_1px_6px_rgba(15,23,42,0.55)] transition-opacity hover:text-white"
          >
            <span
              aria-hidden="true"
              className="h-1.5 w-1.5 animate-pulse rounded-full bg-white/85"
            />
            <span>Click or scroll</span>
          </button>
        </div>
      ) : null}

      {interactiveStory && sceneReady && interactionState === 'PHONE_VISIBLE' ? (
        <div
          className="pointer-events-none fixed inset-x-0 bottom-5 z-20 flex items-center justify-center gap-5"
          onPointerDown={(event) => event.stopPropagation()}
        >
          <button
            type="button"
            onClick={(event) => {
              event.stopPropagation();
              handleOpenNotification();
            }}
            data-testid="open-notification-cta"
            className="pointer-events-auto inline-flex items-center gap-2 bg-transparent px-2 py-1 text-[11px] font-medium tracking-[0.05em] text-white/85 [text-shadow:0_1px_6px_rgba(15,23,42,0.6)] transition hover:text-white"
          >
            <span aria-hidden="true" className="h-1.5 w-1.5 rounded-full bg-white/90" />
            <span>Select notification</span>
          </button>
          <button
            type="button"
            onClick={(event) => {
              event.stopPropagation();
              handleReturnToWorld();
            }}
            className="pointer-events-auto bg-transparent px-2 py-1 text-[11px] font-medium text-white/70 [text-shadow:0_1px_6px_rgba(15,23,42,0.55)] transition hover:text-white"
          >
            Put away
          </button>
        </div>
      ) : null}

      {loadError ? (
        <div
          role="alert"
          className="absolute inset-0 z-40 flex items-center justify-center bg-[#DCE8F4] px-6 text-center text-sm text-slate-700"
        >
          <p>Unable to load opening scene assets: {loadError}</p>
        </div>
      ) : null}

      {children}

      {interactiveStory && portfolioActive ? (
        <div
          onPointerDown={(event) => event.stopPropagation()}
          onWheel={(event) => event.stopPropagation()}
        >
          <PortfolioOverlayApp onReturnToWorld={handleReturnToWorld} />
        </div>
      ) : null}

      {/* Screen-reader and E2E verification markers without rendering visual overlays */}
      <div className="sr-only" aria-live="polite">
        <span data-testid="scene-load-status">Scene: {sceneStatus}</span>
        <span data-testid="scene-character-status">Character: {characterStatus}</span>
        <span data-testid="scene-environment-status">Environment: {environmentStatus}</span>
        <span data-testid="scene-interaction-state">{interactionState}</span>
        <span data-testid="scene-audio-status">
          Ambience: {ambientPlaying && !muted ? 'PLAYING' : 'STANDBY'}
        </span>
      </div>
    </main>
  );
}
