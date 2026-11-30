import { useCallback, useMemo, useState } from 'react';
import { Link } from 'react-router';
import { CharacterModelActor, type CharacterModelStats } from '@/dev/CharacterModelActor';
import { OrbitCameraRig } from '@/experience/camera/OrbitCameraRig';
import { ExperienceCanvas } from '@/experience/ExperienceCanvas';
import { CHARACTER_ANIMATION_CLIPS } from '@/experience/character/CharacterRigController';
import { EnvironmentPlaceholder } from '@/experience/environment/EnvironmentPlaceholder';
import { useKeyboardShortcuts } from '@/hooks/useKeyboardShortcuts';
import { useExperienceStore } from '@/state/useExperienceStore';
import type { AnimationClipInfo, AssetLoadStatus } from '@/types/animation';
import { MODEL_ASSETS } from '@/utils/assetPaths';

type CharacterCameraAngleId =
  'threeQuarter' | 'front' | 'face' | 'side' | 'back' | 'overShoulder' | 'sneakers';

interface CharacterCameraAngle {
  id: CharacterCameraAngleId;
  label: string;
  position: [number, number, number];
  target: [number, number, number];
}

const CAMERA_ANGLES: Record<CharacterCameraAngleId, CharacterCameraAngle> = {
  threeQuarter: {
    id: 'threeQuarter',
    label: 'Three-Quarter',
    position: [1.55, 1.24, 2.65],
    target: [0, 0.92, 0],
  },
  front: {
    id: 'front',
    label: 'Front Full',
    position: [0, 1.08, 2.85],
    target: [0, 0.9, 0],
  },
  face: {
    id: 'face',
    label: 'Face Closeup',
    position: [0.18, 1.56, 0.88],
    target: [0, 1.51, 0.04],
  },
  side: {
    id: 'side',
    label: 'Side Profile',
    position: [2.65, 1.12, 0.08],
    target: [0, 0.92, 0],
  },
  back: {
    id: 'back',
    label: 'Back & Backpack',
    position: [-0.95, 1.22, -2.45],
    target: [0, 0.95, -0.05],
  },
  overShoulder: {
    id: 'overShoulder',
    label: 'Over-Shoulder',
    position: [-0.52, 1.52, -0.95],
    target: [0.08, 1.28, 0.45],
  },
  sneakers: {
    id: 'sneakers',
    label: 'Sneakers & Hem',
    position: [0.48, 0.26, 0.72],
    target: [0, 0.09, 0.05],
  },
};

const ANGLE_ORDER: CharacterCameraAngleId[] = [
  'threeQuarter',
  'front',
  'face',
  'side',
  'back',
  'overShoulder',
  'sneakers',
];

const SPEED_OPTIONS = [0.5, 1, 1.5] as const;

export default function CharacterLabPage() {
  const [loadStatus, setLoadStatus] = useState<AssetLoadStatus>('loading');
  const [loadError, setLoadError] = useState<string | null>(null);
  const [clips, setClips] = useState<AnimationClipInfo[]>([]);
  const [activeClipName, setActiveClipName] = useState<string>(CHARACTER_ANIMATION_CLIPS.idle);
  const [isPlaying, setIsPlaying] = useState(true);
  const [playbackSpeed, setPlaybackSpeed] = useState(1);
  const [normalizedTime, setNormalizedTime] = useState(0);
  const [resetCounter, setResetCounter] = useState(0);
  const [cameraAngleId, setCameraAngleId] = useState<CharacterCameraAngleId>('threeQuarter');
  const [showSkeleton, setShowSkeleton] = useState(false);
  const [turntableEnabled, setTurntableEnabled] = useState(false);
  const [reloadToken, setReloadToken] = useState(0);
  const [stats, setStats] = useState<CharacterModelStats | null>(null);

  const reducedMotion = useExperienceStore((state) => state.reducedMotion);

  const handleStatusChange = useCallback((status: AssetLoadStatus, error: string | null = null) => {
    setLoadStatus(status);
    setLoadError(error);
  }, []);

  const handleClipsLoaded = useCallback((loadedClips: AnimationClipInfo[]) => {
    setClips(loadedClips);
    setActiveClipName((prev) =>
      loadedClips.some((clip) => clip.name === prev)
        ? prev
        : (loadedClips[0]?.name ?? CHARACTER_ANIMATION_CLIPS.idle),
    );
  }, []);

  const handleReset = useCallback(() => {
    setIsPlaying(false);
    setNormalizedTime(0);
    setResetCounter((c) => c + 1);
  }, []);

  const togglePlay = useCallback(() => {
    setIsPlaying((prev) => !prev);
  }, []);

  const selectIdle = useCallback(() => {
    setActiveClipName(CHARACTER_ANIMATION_CLIPS.idle);
    setIsPlaying(true);
  }, []);

  const selectWalk = useCallback(() => {
    setActiveClipName(CHARACTER_ANIMATION_CLIPS.walk);
    setIsPlaying(true);
  }, []);

  const shortcuts = useMemo(
    () => [
      { key: ' ', onTrigger: togglePlay },
      { key: 'r', onTrigger: handleReset },
      { key: '1', onTrigger: selectIdle },
      { key: '2', onTrigger: selectWalk },
    ],
    [handleReset, selectIdle, selectWalk, togglePlay],
  );
  useKeyboardShortcuts(shortcuts);

  const activeAngle = CAMERA_ANGLES[cameraAngleId];

  return (
    <div className="min-h-screen bg-[var(--color-bg-canvas)] text-[var(--color-text-primary)]">
      <header className="border-b border-[var(--color-border-subtle)] bg-[var(--color-bg-surface)]">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-4 sm:px-6">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-[var(--color-accent)]">
              Phase 2 · Character Preview Lab
            </p>
            <h1 className="text-lg font-bold tracking-tight sm:text-xl">
              Character Preview (<code className="font-mono text-sm">/dev/character-lab</code>)
            </h1>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => {
                setCameraAngleId('threeQuarter');
                setActiveClipName(CHARACTER_ANIMATION_CLIPS.idle);
                setPlaybackSpeed(1);
                setIsPlaying(true);
                setTurntableEnabled(false);
                setShowSkeleton(false);
                setReloadToken((n) => n + 1);
              }}
              className="rounded-md border border-[var(--color-border-subtle)] bg-[var(--color-bg-canvas)] px-3 py-1.5 text-xs font-medium hover:bg-[var(--color-bg-muted)]"
            >
              Reset View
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
        <div className="grid gap-6 lg:grid-cols-[1.6fr_1fr]">
          {/* Interactive 3D Viewport */}
          <section aria-label="Character 3D Viewport" className="space-y-3">
            <div className="relative h-[440px] w-full overflow-hidden rounded-xl border border-[var(--color-border-subtle)] bg-[var(--color-bg-surface)] sm:h-[560px]">
              <ExperienceCanvas
                cameraPosition={activeAngle.position}
                cameraFov={42}
                loadingLabel="Loading rigged anime character…"
                showPortfolioFallbackLink
              >
                <EnvironmentPlaceholder />
                {/* Morning sky fill + warm rim light so dark hoodie folds & backpack detail read clearly */}
                <hemisphereLight args={['#eef6ff', '#d6d2cc', 0.95]} />
                <directionalLight position={[-2.8, 2.8, 3.2]} intensity={1.15} color="#e8f2ff" />
                <directionalLight position={[0.0, 2.2, -3.5]} intensity={1.25} color="#fff2dc" />

                <OrbitCameraRig
                  position={activeAngle.position}
                  target={activeAngle.target}
                  reducedMotion={reducedMotion}
                  minDistance={0.55}
                  maxDistance={5.5}
                  tweenDurationSec={0.75}
                />

                <CharacterModelActor
                  key={`${MODEL_ASSETS.character}:${reloadToken}`}
                  activeClipName={activeClipName}
                  isPlaying={isPlaying}
                  playbackSpeed={playbackSpeed}
                  resetCounter={resetCounter}
                  showSkeleton={showSkeleton}
                  turntableEnabled={turntableEnabled}
                  onStatusChange={handleStatusChange}
                  onClipsLoaded={handleClipsLoaded}
                  onProgress={setNormalizedTime}
                  onStatsLoaded={setStats}
                />
              </ExperienceCanvas>

              {/* Viewport Telemetry Strip */}
              <div className="pointer-events-none absolute top-3 left-3 flex flex-wrap gap-2">
                <span
                  data-testid="character-load-status"
                  className="rounded-md border border-[var(--color-border-subtle)] bg-[var(--color-bg-surface)]/92 px-2.5 py-1 font-mono text-xs"
                >
                  Character: {loadStatus}
                </span>
                <span
                  data-testid="character-active-clip"
                  className="rounded-md border border-[var(--color-border-subtle)] bg-[var(--color-bg-surface)]/92 px-2.5 py-1 font-mono text-xs"
                >
                  Clip: {activeClipName} ({isPlaying ? 'PLAYING' : 'PAUSED'} ·{' '}
                  {Math.round(normalizedTime * 100)}%)
                </span>
                <span
                  data-testid="character-camera-label"
                  className="rounded-md border border-[var(--color-border-subtle)] bg-[var(--color-bg-surface)]/92 px-2.5 py-1 font-mono text-xs"
                >
                  Angle: {activeAngle.label}
                </span>
              </div>

              {loadStatus === 'loading' && (
                <div className="pointer-events-none absolute inset-x-0 bottom-4 flex justify-center">
                  <span className="rounded-md bg-[var(--color-bg-surface)]/95 px-3 py-1.5 text-xs font-medium shadow-xs">
                    Loading character.glb…
                  </span>
                </div>
              )}

              {loadStatus === 'error' && (
                <div
                  role="alert"
                  className="absolute inset-0 flex flex-col items-center justify-center bg-[var(--color-bg-surface)]/95 p-6 text-center"
                >
                  <p className="text-sm font-semibold text-[var(--color-status-error)]">
                    Character GLB Load Failed
                  </p>
                  <p className="mt-1 max-w-md text-xs text-[var(--color-text-secondary)]">
                    {loadError ?? 'Unable to load /models/character/character.glb.'}
                  </p>
                  <button
                    type="button"
                    onClick={() => setReloadToken((n) => n + 1)}
                    className="mt-4 rounded-md bg-[var(--color-accent)] px-3.5 py-1.5 text-xs font-medium text-[var(--color-accent-contrast)]"
                  >
                    Retry Load
                  </button>
                </div>
              )}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[var(--color-border-subtle)] bg-[var(--color-bg-surface)] px-4 py-2.5 text-xs text-[var(--color-text-secondary)]">
              <span>
                Drag to orbit · Scroll to zoom · Right-drag to pan · Asset:{' '}
                <code className="font-mono">{MODEL_ASSETS.character}</code>
              </span>
              <span>
                Shortcuts: <kbd className="rounded border px-1">1</kbd> Idle ·{' '}
                <kbd className="rounded border px-1">2</kbd> Walk ·{' '}
                <kbd className="rounded border px-1">Space</kbd> Play/Pause ·{' '}
                <kbd className="rounded border px-1">R</kbd> Reset
              </span>
            </div>
          </section>

          {/* Controls & Rig Inspector */}
          <aside className="space-y-4">
            {/* 1. Animation Switcher */}
            <section
              aria-labelledby="character-anim-heading"
              className="rounded-xl border border-[var(--color-border-subtle)] bg-[var(--color-bg-surface)] p-4"
            >
              <h2 id="character-anim-heading" className="text-sm font-semibold">
                1. Animation State Switcher
              </h2>
              <p className="mt-0.5 text-xs text-[var(--color-text-secondary)]">
                Switch smoothly between natural idle stance and walk cycle.
              </p>

              <div className="mt-3 grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={selectIdle}
                  aria-pressed={activeClipName === CHARACTER_ANIMATION_CLIPS.idle}
                  disabled={loadStatus !== 'ready'}
                  className={`rounded-md border px-3 py-2 text-xs font-semibold transition ${
                    activeClipName === CHARACTER_ANIMATION_CLIPS.idle
                      ? 'border-[var(--color-accent)] bg-[var(--color-accent)] text-[var(--color-accent-contrast)]'
                      : 'border-[var(--color-border-subtle)] hover:bg-[var(--color-bg-muted)]'
                  } disabled:opacity-45`}
                >
                  Idle
                </button>
                <button
                  type="button"
                  onClick={selectWalk}
                  aria-pressed={activeClipName === CHARACTER_ANIMATION_CLIPS.walk}
                  disabled={loadStatus !== 'ready'}
                  className={`rounded-md border px-3 py-2 text-xs font-semibold transition ${
                    activeClipName === CHARACTER_ANIMATION_CLIPS.walk
                      ? 'border-[var(--color-accent)] bg-[var(--color-accent)] text-[var(--color-accent-contrast)]'
                      : 'border-[var(--color-border-subtle)] hover:bg-[var(--color-bg-muted)]'
                  } disabled:opacity-45`}
                >
                  Walk
                </button>
              </div>

              <div className="mt-3 flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => setIsPlaying(true)}
                  disabled={isPlaying || loadStatus !== 'ready'}
                  className="rounded-md border border-[var(--color-border-subtle)] px-3 py-1.5 text-xs font-medium hover:bg-[var(--color-bg-muted)] disabled:opacity-45"
                >
                  Play
                </button>
                <button
                  type="button"
                  onClick={() => setIsPlaying(false)}
                  disabled={!isPlaying || loadStatus !== 'ready'}
                  className="rounded-md border border-[var(--color-border-subtle)] px-3 py-1.5 text-xs font-medium hover:bg-[var(--color-bg-muted)] disabled:opacity-45"
                >
                  Pause
                </button>
                <button
                  type="button"
                  onClick={handleReset}
                  disabled={loadStatus !== 'ready'}
                  className="rounded-md border border-[var(--color-border-subtle)] px-3 py-1.5 text-xs font-medium hover:bg-[var(--color-bg-muted)] disabled:opacity-45"
                >
                  Reset
                </button>
              </div>

              <div className="mt-3 flex items-center justify-between gap-2">
                <span className="text-xs text-[var(--color-text-secondary)]">
                  Speed ({playbackSpeed}x)
                </span>
                <div className="flex gap-1.5">
                  {SPEED_OPTIONS.map((speed) => (
                    <button
                      key={speed}
                      type="button"
                      onClick={() => setPlaybackSpeed(speed)}
                      className={`rounded border px-2 py-1 text-xs font-medium ${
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

              {clips.length > 0 && (
                <p className="mt-2 font-mono text-[11px] text-[var(--color-text-secondary)]">
                  Clips in GLB:{' '}
                  {clips.map((c) => `${c.name} (${c.duration.toFixed(2)}s)`).join(' · ')}
                </p>
              )}
            </section>

            {/* 2. Camera Inspection Angles */}
            <section
              aria-labelledby="character-angles-heading"
              className="rounded-xl border border-[var(--color-border-subtle)] bg-[var(--color-bg-surface)] p-4"
            >
              <h2 id="character-angles-heading" className="text-sm font-semibold">
                2. Camera Inspection Angles
              </h2>
              <div className="mt-3 grid grid-cols-2 gap-2">
                {ANGLE_ORDER.map((id) => {
                  const angle = CAMERA_ANGLES[id];
                  const active = cameraAngleId === id;
                  return (
                    <button
                      key={id}
                      type="button"
                      onClick={() => setCameraAngleId(id)}
                      className={`rounded-md border px-2.5 py-1.5 text-left text-xs transition ${
                        active
                          ? 'border-[var(--color-accent)] bg-[var(--color-accent)] text-[var(--color-accent-contrast)]'
                          : 'border-[var(--color-border-subtle)] hover:bg-[var(--color-bg-muted)]'
                      }`}
                    >
                      {angle.label}
                    </button>
                  );
                })}
              </div>

              <div className="mt-3 flex flex-wrap gap-2">
                <button
                  type="button"
                  aria-pressed={showSkeleton}
                  onClick={() => setShowSkeleton((prev) => !prev)}
                  disabled={loadStatus !== 'ready'}
                  className="rounded border border-[var(--color-border-subtle)] px-2.5 py-1.5 text-xs font-medium hover:bg-[var(--color-bg-muted)] disabled:opacity-45"
                >
                  {showSkeleton ? 'Hide Rig Bones' : 'Show Rig Bones'}
                </button>
                <button
                  type="button"
                  aria-pressed={turntableEnabled}
                  onClick={() => setTurntableEnabled((prev) => !prev)}
                  disabled={loadStatus !== 'ready'}
                  className="rounded border border-[var(--color-border-subtle)] px-2.5 py-1.5 text-xs font-medium hover:bg-[var(--color-bg-muted)] disabled:opacity-45"
                >
                  {turntableEnabled ? 'Stop Turntable' : 'Turntable Spin'}
                </button>
              </div>
            </section>

            {/* 3. Rig & Asset Licence Details */}
            <section
              aria-labelledby="character-meta-heading"
              className="rounded-xl border border-[var(--color-border-subtle)] bg-[var(--color-bg-surface)] p-4"
            >
              <h2 id="character-meta-heading" className="text-sm font-semibold">
                3. Rig &amp; Asset Provenance
              </h2>
              <dl className="mt-2 space-y-1.5 text-xs">
                <div className="flex justify-between gap-2">
                  <dt className="text-[var(--color-text-secondary)]">Base Source</dt>
                  <dd className="text-right font-medium">HairSample_Male (pixiv VRoid)</dd>
                </div>
                <div className="flex justify-between gap-2">
                  <dt className="text-[var(--color-text-secondary)]">Licence</dt>
                  <dd className="font-mono font-medium">CC0 1.0 Universal</dd>
                </div>
                {stats && (
                  <>
                    <div className="flex justify-between gap-2">
                      <dt className="text-[var(--color-text-secondary)]">Meshes / Triangles</dt>
                      <dd className="font-mono">
                        {stats.meshCount} / {stats.triangleCount.toLocaleString()}
                      </dd>
                    </div>
                    <div className="flex justify-between gap-2">
                      <dt className="text-[var(--color-text-secondary)]">Armature Bones</dt>
                      <dd data-testid="character-bone-count" className="font-mono">
                        {stats.boneCount}
                      </dd>
                    </div>
                  </>
                )}
              </dl>

              {stats && (
                <div className="mt-3 rounded-lg bg-[var(--color-bg-muted)] p-2.5 text-[11px] text-[var(--color-text-secondary)]">
                  <p className="font-semibold text-[var(--color-text-primary)]">
                    Future Rig Readiness
                  </p>
                  <ul className="mt-1 space-y-0.5 font-mono">
                    <li>
                      Idle &amp; Spine: {stats.capabilities.idleAndCore ? 'READY' : 'MISSING'}
                    </li>
                    <li>Walking Gait: {stats.capabilities.locomotion ? 'READY' : 'MISSING'}</li>
                    <li>
                      Phone Retrieval/Hold:{' '}
                      {stats.capabilities.phoneRetrieval ? 'READY' : 'MISSING'}
                    </li>
                    <li>Thumb Tapping: {stats.capabilities.thumbTapping ? 'READY' : 'MISSING'}</li>
                  </ul>
                </div>
              )}
            </section>
          </aside>
        </div>
      </main>
    </div>
  );
}
