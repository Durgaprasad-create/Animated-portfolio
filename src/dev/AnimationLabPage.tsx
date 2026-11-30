import { useEffect, useMemo, useRef, useState } from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { Link } from 'react-router';
import { audioManager } from '@/audio/audioManager';
import { LabModelActor } from '@/dev/LabModelActor';
import { ExperienceCanvas } from '@/experience/ExperienceCanvas';
import { CameraRig } from '@/experience/camera/CameraRig';
import { EnvironmentPlaceholder } from '@/experience/environment/EnvironmentPlaceholder';
import { CinematicTransitionController } from '@/experience/transitions/CinematicTransitionController';
import { useKeyboardShortcuts } from '@/hooks/useKeyboardShortcuts';
import { LAB_CAMERA_PRESETS, useAnimationLabStore } from '@/state/useAnimationLabStore';
import { useAudioStore } from '@/state/useAudioStore';
import { useExperienceStore } from '@/state/useExperienceStore';
import type { CameraPresetId } from '@/types/animation';
import type { InteractionEvent } from '@/types/interaction';
import { MODEL_ASSETS } from '@/utils/assetPaths';

gsap.registerPlugin(ScrollTrigger);

const INTERACTION_EVENTS: InteractionEvent[] = [
  'START_WALK',
  'RECEIVE_NOTIFICATION',
  'RETRIEVE_PHONE',
  'SHOW_PHONE',
  'OPEN_NOTIFICATION',
  'START_CAMERA_TRANSITION',
  'ENTER_PORTFOLIO',
  'REQUEST_RETURN_TO_WORLD',
  'COMPLETE_RETURN_TO_WORLD',
  'SKIP_INTRO',
  'RESET_EXPERIENCE',
];

const CAMERA_PRESET_IDS: CameraPresetId[] = [
  'overview',
  'overShoulder',
  'closeInspect',
  'phoneFocus',
];

const SPEED_OPTIONS = [0.5, 1, 1.5, 2] as const;

export default function AnimationLabPage() {
  const [reloadToken, setReloadToken] = useState(0);
  const [simulateError, setSimulateError] = useState(false);

  const scrollSectionRef = useRef<HTMLDivElement | null>(null);

  const loadStatus = useAnimationLabStore((state) => state.loadStatus);
  const loadError = useAnimationLabStore((state) => state.loadError);
  const clips = useAnimationLabStore((state) => state.clips);
  const activeClipName = useAnimationLabStore((state) => state.activeClipName);
  const isPlaying = useAnimationLabStore((state) => state.isPlaying);
  const playbackSpeed = useAnimationLabStore((state) => state.playbackSpeed);
  const normalizedTime = useAnimationLabStore((state) => state.normalizedTime);
  const cameraPreset = useAnimationLabStore((state) => state.cameraPreset);
  const scrollProgress = useAnimationLabStore((state) => state.scrollProgress);
  const scrollSyncEnabled = useAnimationLabStore((state) => state.scrollSyncEnabled);

  const setActiveClipName = useAnimationLabStore((state) => state.setActiveClipName);
  const play = useAnimationLabStore((state) => state.play);
  const pause = useAnimationLabStore((state) => state.pause);
  const togglePlay = useAnimationLabStore((state) => state.togglePlay);
  const resetPlayback = useAnimationLabStore((state) => state.resetPlayback);
  const setPlaybackSpeed = useAnimationLabStore((state) => state.setPlaybackSpeed);
  const setCameraPreset = useAnimationLabStore((state) => state.setCameraPreset);
  const setScrollProgress = useAnimationLabStore((state) => state.setScrollProgress);
  const setScrollSyncEnabled = useAnimationLabStore((state) => state.setScrollSyncEnabled);
  const resetLab = useAnimationLabStore((state) => state.resetLab);

  const interactionState = useExperienceStore((state) => state.interactionState);
  const isTransitionLocked = useExperienceStore((state) => state.isTransitionLocked);
  const lastRejectedReason = useExperienceStore((state) => state.lastRejectedReason);
  const reducedMotion = useExperienceStore((state) => state.reducedMotion);
  const dispatchEvent = useExperienceStore((state) => state.dispatchEvent);
  const resetExperience = useExperienceStore((state) => state.resetExperience);

  const audioUnlocked = useAudioStore((state) => state.unlocked);
  const audioMuted = useAudioStore((state) => state.muted);
  const audioVolume = useAudioStore((state) => state.volume);
  const ambientPlaying = useAudioStore((state) => state.ambientPlaying);
  const lastCuePlayed = useAudioStore((state) => state.lastCuePlayed);
  const audioError = useAudioStore((state) => state.audioError);
  const toggleAmbient = useAudioStore((state) => state.toggleAmbient);
  const playCue = useAudioStore((state) => state.playCue);
  const toggleMute = useAudioStore((state) => state.toggleMute);
  const setVolume = useAudioStore((state) => state.setVolume);

  const shortcuts = useMemo(
    () => [
      { key: ' ', onTrigger: togglePlay },
      { key: 'r', onTrigger: resetPlayback },
    ],
    [togglePlay, resetPlayback],
  );
  useKeyboardShortcuts(shortcuts);

  useEffect(() => {
    const section = scrollSectionRef.current;
    if (!section) {
      return;
    }

    const ctx = gsap.context(() => {
      ScrollTrigger.create({
        trigger: section,
        start: 'top 85%',
        end: 'bottom 25%',
        scrub: true,
        onUpdate: (self) => {
          setScrollProgress(self.progress);
        },
      });
    }, scrollSectionRef);

    return () => {
      ctx.revert();
    };
  }, [setScrollProgress]);

  useEffect(() => {
    return () => {
      audioManager.stopAmbient();
      resetLab();
    };
  }, [resetLab]);

  const activePreset = LAB_CAMERA_PRESETS[cameraPreset];
  const assetUrl = simulateError ? '/models/missing-asset.glb' : MODEL_ASSETS.testAnimation;

  return (
    <div className="min-h-screen bg-[var(--color-bg-canvas)] text-[var(--color-text-primary)]">
      <header className="border-b border-[var(--color-border-subtle)] bg-[var(--color-bg-surface)]">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-4 sm:px-6">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-[var(--color-accent)]">
              Development Tooling · Isolated Route
            </p>
            <h1 className="text-lg font-bold tracking-tight sm:text-xl">
              Animation Lab (<code className="font-mono text-sm">/dev/animation-lab</code>)
            </h1>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => {
                setSimulateError(false);
                resetLab();
                resetExperience(true);
                setReloadToken((n) => n + 1);
              }}
              className="rounded-md border border-[var(--color-border-subtle)] bg-[var(--color-bg-canvas)] px-3 py-1.5 text-xs font-medium hover:bg-[var(--color-bg-muted)]"
            >
              Reset Lab
            </button>
            <Link
              to="/"
              className="rounded-md bg-[var(--color-accent)] px-3 py-1.5 text-xs font-medium text-[var(--color-accent-contrast)] hover:opacity-90"
            >
              Back to Portfolio
            </Link>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl space-y-6 px-4 py-6 sm:px-6">
        <div className="grid gap-6 lg:grid-cols-[1.55fr_1fr]">
          {/* 3D Canvas Stage */}
          <section aria-label="3D Animation Viewport" className="space-y-3">
            <div className="relative h-[360px] w-full overflow-hidden rounded-xl border border-[var(--color-border-subtle)] bg-[var(--color-bg-surface)] sm:h-[460px]">
              <ExperienceCanvas
                cameraPosition={activePreset.position}
                cameraFov={activePreset.fov}
                loadingLabel="Initializing R3F & Three.js stage…"
                showPortfolioFallbackLink
              >
                <EnvironmentPlaceholder />
                <CameraRig
                  preset={activePreset}
                  reducedMotion={reducedMotion}
                  scrollProgress={scrollProgress}
                  scrollDriven={scrollSyncEnabled}
                />
                <LabModelActor key={`${assetUrl}:${reloadToken}`} assetUrl={assetUrl} />
                <CinematicTransitionController />
              </ExperienceCanvas>

              {/* HUD status strip */}
              <div className="pointer-events-none absolute top-3 left-3 flex flex-wrap gap-2">
                <span
                  data-testid="glb-status"
                  className="rounded-md border border-[var(--color-border-subtle)] bg-[var(--color-bg-surface)]/90 px-2.5 py-1 font-mono text-xs"
                >
                  GLB: {loadStatus}
                </span>
                <span
                  data-testid="playback-status"
                  className="rounded-md border border-[var(--color-border-subtle)] bg-[var(--color-bg-surface)]/90 px-2.5 py-1 font-mono text-xs"
                >
                  {isPlaying ? 'PLAYING' : 'PAUSED'} · {Math.round(normalizedTime * 100)}%
                </span>
                <span className="rounded-md border border-[var(--color-border-subtle)] bg-[var(--color-bg-surface)]/90 px-2.5 py-1 font-mono text-xs">
                  Cam:{' '}
                  {scrollSyncEnabled
                    ? `Scroll (${Math.round(scrollProgress * 100)}%)`
                    : activePreset.label}
                </span>
              </div>

              {loadStatus === 'loading' && (
                <div className="pointer-events-none absolute inset-x-0 bottom-3 flex justify-center">
                  <span className="rounded-md bg-[var(--color-bg-surface)]/95 px-3 py-1.5 text-xs font-medium shadow-xs">
                    Loading Blender GLB asset…
                  </span>
                </div>
              )}

              {loadStatus === 'error' && (
                <div
                  role="alert"
                  className="absolute inset-0 flex flex-col items-center justify-center bg-[var(--color-bg-surface)]/95 p-6 text-center"
                >
                  <p className="text-sm font-semibold text-[var(--color-status-error)]">
                    GLB Asset Load Failed
                  </p>
                  <p className="mt-1 max-w-md text-xs text-[var(--color-text-secondary)]">
                    {loadError ?? 'Unable to load Blender-exported GLB.'}
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      setSimulateError(false);
                      setReloadToken((n) => n + 1);
                    }}
                    className="mt-4 rounded-md bg-[var(--color-accent)] px-3.5 py-1.5 text-xs font-medium text-[var(--color-accent-contrast)]"
                  >
                    Retry Valid GLB
                  </button>
                </div>
              )}
            </div>

            {/* Playback progress bar & quick error-state test */}
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-[var(--color-border-subtle)] bg-[var(--color-bg-surface)] px-4 py-2.5 text-xs">
              <div className="flex items-center gap-3">
                <span className="font-medium text-[var(--color-text-secondary)]">
                  Asset: <code className="font-mono">{assetUrl}</code>
                </span>
                <span className="text-[var(--color-text-secondary)]">
                  Shortcuts: <kbd className="rounded border px-1">Space</kbd> Play/Pause ·{' '}
                  <kbd className="rounded border px-1">R</kbd> Reset
                </span>
              </div>
              <button
                type="button"
                onClick={() => {
                  setSimulateError((prev) => !prev);
                  setReloadToken((n) => n + 1);
                }}
                className="rounded border border-[var(--color-border-subtle)] px-2.5 py-1 text-xs font-medium hover:bg-[var(--color-bg-muted)]"
              >
                {simulateError ? 'Restore Valid GLB' : 'Test Load Error State'}
              </button>
            </div>
          </section>

          {/* Controls Sidebar */}
          <aside className="space-y-4">
            {/* 1. GLB Animation Playback */}
            <section
              aria-labelledby="playback-controls-heading"
              className="rounded-xl border border-[var(--color-border-subtle)] bg-[var(--color-bg-surface)] p-4"
            >
              <h2 id="playback-controls-heading" className="text-sm font-semibold">
                1. GLB Animation Playback
              </h2>

              <div className="mt-3 flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={play}
                  disabled={isPlaying || loadStatus !== 'ready'}
                  className="rounded-md bg-[var(--color-accent)] px-3 py-1.5 text-xs font-medium text-[var(--color-accent-contrast)] disabled:opacity-45"
                >
                  Play
                </button>
                <button
                  type="button"
                  onClick={pause}
                  disabled={!isPlaying || loadStatus !== 'ready'}
                  className="rounded-md border border-[var(--color-border-subtle)] px-3 py-1.5 text-xs font-medium hover:bg-[var(--color-bg-muted)] disabled:opacity-45"
                >
                  Pause
                </button>
                <button
                  type="button"
                  onClick={resetPlayback}
                  disabled={loadStatus !== 'ready'}
                  className="rounded-md border border-[var(--color-border-subtle)] px-3 py-1.5 text-xs font-medium hover:bg-[var(--color-bg-muted)] disabled:opacity-45"
                >
                  Reset
                </button>
              </div>

              <div className="mt-3">
                <label
                  htmlFor="clip-select"
                  className="block text-xs font-medium text-[var(--color-text-secondary)]"
                >
                  Exported Animation Clip ({clips.length})
                </label>
                <select
                  id="clip-select"
                  value={activeClipName ?? ''}
                  onChange={(e) => setActiveClipName(e.target.value)}
                  disabled={clips.length === 0}
                  className="mt-1 w-full rounded-md border border-[var(--color-border-subtle)] bg-[var(--color-bg-canvas)] px-2.5 py-1.5 text-xs"
                >
                  {clips.length === 0 && <option value="">No clips loaded</option>}
                  {clips.map((clip) => (
                    <option key={clip.name} value={clip.name}>
                      {clip.name} ({clip.duration.toFixed(2)}s)
                    </option>
                  ))}
                </select>
              </div>

              <div className="mt-3">
                <span className="block text-xs font-medium text-[var(--color-text-secondary)]">
                  Playback Speed ({playbackSpeed}x)
                </span>
                <div className="mt-1.5 flex gap-1.5">
                  {SPEED_OPTIONS.map((speed) => (
                    <button
                      key={speed}
                      type="button"
                      onClick={() => setPlaybackSpeed(speed)}
                      className={`rounded border px-2.5 py-1 text-xs font-medium ${
                        playbackSpeed === speed
                          ? 'border-[var(--color-accent)] bg-[var(--color-accent)] text-[var(--color-accent-contrast)]'
                          : 'border-[var(--color-border-subtle)] hover:bg-[var(--color-bg-muted)]'
                      }`}
                    >
                      {speed}x
                    </button>
                  ))}
                </div>
              </div>
            </section>

            {/* 2. GSAP Camera & ScrollTrigger */}
            <section
              aria-labelledby="camera-controls-heading"
              className="rounded-xl border border-[var(--color-border-subtle)] bg-[var(--color-bg-surface)] p-4"
            >
              <h2 id="camera-controls-heading" className="text-sm font-semibold">
                2. GSAP Camera &amp; ScrollTrigger
              </h2>

              <div className="mt-3 grid grid-cols-2 gap-2">
                {CAMERA_PRESET_IDS.map((presetId) => {
                  const preset = LAB_CAMERA_PRESETS[presetId];
                  const active = !scrollSyncEnabled && cameraPreset === presetId;
                  return (
                    <button
                      key={presetId}
                      type="button"
                      onClick={() => setCameraPreset(presetId)}
                      className={`rounded-md border px-2.5 py-1.5 text-left text-xs transition ${
                        active
                          ? 'border-[var(--color-accent)] bg-[var(--color-accent)] text-[var(--color-accent-contrast)]'
                          : 'border-[var(--color-border-subtle)] hover:bg-[var(--color-bg-muted)]'
                      }`}
                    >
                      {preset.label}
                    </button>
                  );
                })}
              </div>

              <div className="mt-3 flex items-center justify-between gap-2">
                <span className="text-xs text-[var(--color-text-secondary)]">
                  ScrollTrigger Orbit Sync
                </span>
                <button
                  type="button"
                  aria-pressed={scrollSyncEnabled}
                  onClick={() => setScrollSyncEnabled(!scrollSyncEnabled)}
                  className="rounded border border-[var(--color-border-subtle)] px-2.5 py-1 text-xs font-medium hover:bg-[var(--color-bg-muted)]"
                >
                  {scrollSyncEnabled ? 'Enabled' : 'Disabled'}
                </button>
              </div>
            </section>

            {/* 3. Howler.js Audio */}
            <section
              aria-labelledby="audio-controls-heading"
              className="rounded-xl border border-[var(--color-border-subtle)] bg-[var(--color-bg-surface)] p-4"
            >
              <h2 id="audio-controls-heading" className="text-sm font-semibold">
                3. Howler.js Audio (User-Triggered)
              </h2>
              <p className="mt-1 text-xs text-[var(--color-text-secondary)]">
                Status:{' '}
                <strong data-testid="audio-unlock-status">
                  {audioUnlocked ? 'Unlocked' : 'Awaiting visitor click'}
                </strong>
                {lastCuePlayed ? ` · Last cue: ${lastCuePlayed}` : ''}
              </p>

              <div className="mt-3 flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => void toggleAmbient()}
                  className="rounded-md bg-[var(--color-accent)] px-3 py-1.5 text-xs font-medium text-[var(--color-accent-contrast)]"
                >
                  {ambientPlaying ? 'Pause Ambient Loop' : 'Play Ambient Loop'}
                </button>
                <button
                  type="button"
                  onClick={() => void playCue('notification')}
                  className="rounded-md border border-[var(--color-border-subtle)] px-3 py-1.5 text-xs font-medium hover:bg-[var(--color-bg-muted)]"
                >
                  Trigger Notification Chime
                </button>
                <button
                  type="button"
                  onClick={() => void playCue('uiConfirm')}
                  className="rounded-md border border-[var(--color-border-subtle)] px-3 py-1.5 text-xs font-medium hover:bg-[var(--color-bg-muted)]"
                >
                  UI Tap
                </button>
                <button
                  type="button"
                  onClick={toggleMute}
                  className="rounded-md border border-[var(--color-border-subtle)] px-3 py-1.5 text-xs font-medium hover:bg-[var(--color-bg-muted)]"
                >
                  {audioMuted ? 'Unmute' : 'Mute'}
                </button>
              </div>

              <div className="mt-3 flex items-center gap-3">
                <label htmlFor="lab-volume" className="text-xs text-[var(--color-text-secondary)]">
                  Volume ({Math.round(audioVolume * 100)}%)
                </label>
                <input
                  id="lab-volume"
                  type="range"
                  min={0}
                  max={1}
                  step={0.05}
                  value={audioVolume}
                  onChange={(e) => setVolume(Number(e.target.value))}
                  className="flex-1"
                />
              </div>

              {audioError && (
                <p className="mt-2 text-xs text-[var(--color-status-error)]">{audioError}</p>
              )}
            </section>
          </aside>
        </div>

        {/* Typed Interaction State Machine Stepper */}
        <section
          aria-labelledby="state-machine-heading"
          className="rounded-xl border border-[var(--color-border-subtle)] bg-[var(--color-bg-surface)] p-5"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 id="state-machine-heading" className="text-sm font-semibold">
                4. Interaction State Machine Guard Verification
              </h2>
              <p className="mt-0.5 text-xs text-[var(--color-text-secondary)]">
                Current state:{' '}
                <code data-testid="machine-state" className="font-mono font-semibold">
                  {interactionState}
                </code>{' '}
                · Transition lock: <code className="font-mono">{String(isTransitionLocked)}</code>
              </p>
            </div>
            {lastRejectedReason && (
              <span
                data-testid="machine-rejected"
                className="rounded bg-[var(--color-bg-muted)] px-2.5 py-1 text-xs text-[var(--color-status-warn)]"
              >
                Guarded: {lastRejectedReason}
              </span>
            )}
          </div>

          <div className="mt-3 flex flex-wrap gap-2">
            {INTERACTION_EVENTS.map((eventName) => (
              <button
                key={eventName}
                type="button"
                onClick={() =>
                  dispatchEvent(eventName, { force: eventName === 'RESET_EXPERIENCE' })
                }
                className="rounded border border-[var(--color-border-subtle)] bg-[var(--color-bg-canvas)] px-2.5 py-1 font-mono text-xs hover:bg-[var(--color-bg-muted)]"
              >
                {eventName}
              </button>
            ))}
          </div>
        </section>

        {/* ScrollTrigger Scrub Zone */}
        <section
          ref={scrollSectionRef}
          data-testid="scroll-trigger-section"
          aria-labelledby="scrolltrigger-heading"
          className="flex min-h-[420px] flex-col justify-between rounded-xl border border-[var(--color-border-subtle)] bg-[var(--color-bg-surface)] p-6"
        >
          <div>
            <h2 id="scrolltrigger-heading" className="text-sm font-semibold">
              5. GSAP ScrollTrigger Scrub Track
            </h2>
            <p className="mt-1 max-w-2xl text-xs text-[var(--color-text-secondary)]">
              Scroll past this section while ScrollTrigger Camera Sync is enabled to drive camera
              orbit progress cleanly via GSAP ScrollTrigger. Context cleanup automatically reverts
              ScrollTrigger listeners upon leaving the route.
            </p>
          </div>

          <div className="my-8 space-y-2">
            <div className="flex justify-between font-mono text-xs text-[var(--color-text-secondary)]">
              <span>ScrollTrigger Progress</span>
              <span data-testid="scroll-progress-value">{Math.round(scrollProgress * 100)}%</span>
            </div>
            <div className="h-2.5 w-full overflow-hidden rounded-full bg-[var(--color-bg-muted)]">
              <div
                className="h-full bg-[var(--color-accent)] transition-[width] duration-75"
                style={{ width: `${Math.round(scrollProgress * 100)}%` }}
              />
            </div>
          </div>

          <p className="text-xs text-[var(--color-text-secondary)]">
            End of ScrollTrigger calibration track.
          </p>
        </section>
      </main>
    </div>
  );
}
