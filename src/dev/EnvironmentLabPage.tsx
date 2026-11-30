import { useCallback, useMemo, useState } from 'react';
import { Link } from 'react-router';
import { LabOrbitCameraRig } from '@/dev/LabOrbitCameraRig';
import { ExperienceCanvas } from '@/experience/ExperienceCanvas';
import {
  MorningStreetScene,
  type EnvironmentSceneStats,
  type MorningSunMood,
} from '@/experience/environment/MorningStreetScene';
import {
  DISTANT_PEDESTRIAN_ANCHORS,
  ENVIRONMENT_CAMERA_ORDER,
  ENVIRONMENT_CAMERA_PRESETS,
  HYBRID_PIPELINE_EVALUATION,
  type EnvironmentCameraPresetId,
} from '@/experience/environment/environmentConfig';
import { useKeyboardShortcuts } from '@/hooks/useKeyboardShortcuts';
import { useExperienceStore } from '@/state/useExperienceStore';
import type { AssetLoadStatus } from '@/types/animation';

export default function EnvironmentLabPage() {
  const [loadStatus, setLoadStatus] = useState<AssetLoadStatus>('loading');
  const [loadError, setLoadError] = useState<string | null>(null);
  const [presetId, setPresetId] = useState<EnvironmentCameraPresetId>('primaryVista');
  const [windEnabled, setWindEnabled] = useState(true);
  const [fogEnabled, setFogEnabled] = useState(true);
  const [sunMood, setSunMood] = useState<MorningSunMood>('earlyMorning');
  const [showWalkLaneGuide, setShowWalkLaneGuide] = useState(false);
  const [reloadToken, setReloadToken] = useState(0);
  const [stats, setStats] = useState<EnvironmentSceneStats | null>(null);

  const reducedMotion = useExperienceStore((state) => state.reducedMotion);
  const activePreset = ENVIRONMENT_CAMERA_PRESETS[presetId];

  const handleStatusChange = useCallback((status: AssetLoadStatus, error: string | null = null) => {
    setLoadStatus(status);
    setLoadError(error);
  }, []);

  const cyclePreset = useCallback(() => {
    setPresetId((current) => {
      const idx = ENVIRONMENT_CAMERA_ORDER.indexOf(current);
      const next = ENVIRONMENT_CAMERA_ORDER[(idx + 1) % ENVIRONMENT_CAMERA_ORDER.length];
      return next ?? 'primaryVista';
    });
  }, []);

  const shortcutBindings = useMemo(
    () => [
      { key: '1', onTrigger: () => setPresetId('primaryVista') },
      { key: '2', onTrigger: () => setPresetId('bakeryCorner') },
      { key: '3', onTrigger: () => setPresetId('cafeSide') },
      { key: '4', onTrigger: () => setPresetId('canopyAndSky') },
      { key: '5', onTrigger: () => setPresetId('overShoulderRef') },
      { key: '6', onTrigger: () => setPresetId('aerialStreet') },
      { key: 'c', onTrigger: cyclePreset },
      { key: 'w', onTrigger: () => setWindEnabled((prev) => !prev) },
      { key: 'f', onTrigger: () => setFogEnabled((prev) => !prev) },
      { key: 'l', onTrigger: () => setShowWalkLaneGuide((prev) => !prev) },
    ],
    [cyclePreset],
  );

  useKeyboardShortcuts(shortcutBindings);

  return (
    <div className="relative h-screen w-screen overflow-hidden bg-[#D6E6F4] text-[#1D2530]">
      <ExperienceCanvas
        cameraPosition={ENVIRONMENT_CAMERA_PRESETS.primaryVista.position}
        cameraFov={44}
        cameraFar={260}
        loadingLabel="Loading morning anime street environment…"
      >
        <MorningStreetScene
          windEnabled={windEnabled}
          fogEnabled={fogEnabled}
          sunMood={sunMood}
          showWalkLaneGuide={showWalkLaneGuide}
          reducedMotion={reducedMotion}
          reloadToken={reloadToken}
          onStatusChange={handleStatusChange}
          onStatsLoaded={setStats}
        />
        <LabOrbitCameraRig
          position={activePreset.position}
          target={activePreset.target}
          reducedMotion={reducedMotion}
          minDistance={2.2}
          maxDistance={85}
          tweenDurationSec={0.7}
        />
      </ExperienceCanvas>

      {/* Top Status Header */}
      <header className="pointer-events-none absolute top-4 right-4 left-4 flex flex-wrap items-start justify-between gap-3">
        <div className="pointer-events-auto rounded-xl border border-white/60 bg-white/82 px-4 py-3 shadow-sm backdrop-blur-md">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex h-2 w-2 rounded-full bg-emerald-600" />
            <span className="text-xs font-semibold tracking-wider text-slate-700 uppercase">
              /dev/environment-lab · Morning Street Inspection
            </span>
          </div>
          <h1 className="mt-1 text-base font-semibold text-slate-900">
            Morning Street — Hybrid 2.5D Anime Environment
          </h1>
          <div className="mt-1 flex flex-wrap items-center gap-3 text-xs text-slate-600">
            <span data-testid="environment-load-status">Environment: {loadStatus}</span>
            <span>·</span>
            <span data-testid="environment-camera-label">View: {activePreset.label}</span>
            <span>·</span>
            <span data-testid="environment-breeze-status">
              Foliage Breeze: {windEnabled && !reducedMotion ? 'ACTIVE' : 'PAUSED'}
            </span>
          </div>
          {loadError ? (
            <div className="mt-2 rounded-md border border-rose-300 bg-rose-50 px-3 py-2 text-xs text-rose-800">
              <p>{loadError}</p>
              <button
                type="button"
                onClick={() => setReloadToken((token) => token + 1)}
                className="mt-1.5 rounded bg-rose-700 px-2.5 py-1 font-medium text-white hover:bg-rose-800"
              >
                Retry GLB Load
              </button>
            </div>
          ) : null}
        </div>

        <nav className="pointer-events-auto flex items-center gap-2 rounded-xl border border-white/60 bg-white/82 p-2 shadow-sm backdrop-blur-md">
          <Link
            to="/dev/character-lab"
            className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 transition hover:bg-slate-50"
          >
            Character Lab
          </Link>
          <Link
            to="/"
            className="rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-medium text-white transition hover:bg-slate-800"
          >
            Portfolio Home
          </Link>
        </nav>
      </header>

      {/* Bottom Compact Inspector Controls */}
      <aside className="pointer-events-none absolute right-4 bottom-4 left-4 flex flex-col gap-3 lg:flex-row lg:items-end lg:justify-between">
        <section className="pointer-events-auto max-w-2xl rounded-xl border border-white/60 bg-white/85 p-3.5 shadow-sm backdrop-blur-md">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <p className="text-xs font-semibold tracking-wider text-slate-500 uppercase">
                Camera Compositions (Keys 1–6)
              </p>
              <p className="text-[11px] text-slate-600">{activePreset.description}</p>
            </div>
            <div className="flex flex-wrap gap-1.5">
              <button
                type="button"
                onClick={() => setWindEnabled((prev) => !prev)}
                className="rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-xs font-medium text-slate-800 transition hover:bg-slate-50"
              >
                {windEnabled ? 'Pause Breeze' : 'Play Breeze'}
              </button>
              <button
                type="button"
                onClick={() => setFogEnabled((prev) => !prev)}
                className="rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-xs font-medium text-slate-800 transition hover:bg-slate-50"
              >
                {fogEnabled ? 'Haze: On' : 'Haze: Off'}
              </button>
              <button
                type="button"
                onClick={() =>
                  setSunMood((prev) => (prev === 'earlyMorning' ? 'softGolden' : 'earlyMorning'))
                }
                className="rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-xs font-medium text-slate-800 transition hover:bg-slate-50"
              >
                Sun: {sunMood === 'earlyMorning' ? 'Clear Morning' : 'Warm Golden'}
              </button>
              <button
                type="button"
                onClick={() => setShowWalkLaneGuide((prev) => !prev)}
                className={`rounded-lg border px-2.5 py-1 text-xs font-medium transition ${
                  showWalkLaneGuide
                    ? 'border-emerald-700 bg-emerald-700 text-white'
                    : 'border-slate-300 bg-white text-slate-800 hover:bg-slate-50'
                }`}
              >
                {showWalkLaneGuide ? 'Hide Walk Lane' : 'Show Walk Lane'}
              </button>
            </div>
          </div>

          <div className="mt-2.5 flex flex-wrap gap-1.5">
            {ENVIRONMENT_CAMERA_ORDER.map((id) => {
              const preset = ENVIRONMENT_CAMERA_PRESETS[id];
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => setPresetId(id)}
                  className={`rounded-lg px-2.5 py-1.5 text-xs font-medium transition ${
                    presetId === id
                      ? 'bg-slate-900 text-white'
                      : 'border border-slate-300 bg-white text-slate-800 hover:bg-slate-50'
                  }`}
                >
                  {preset.label}
                </button>
              );
            })}
          </div>
        </section>

        <section className="pointer-events-auto rounded-xl border border-white/60 bg-white/85 px-4 py-3 text-xs text-slate-700 shadow-sm backdrop-blur-md">
          <p className="font-semibold text-slate-900">
            {HYBRID_PIPELINE_EVALUATION.chosenApproach}
          </p>
          <div className="mt-1 grid grid-cols-2 gap-x-5 gap-y-1">
            <span>
              Meshes:{' '}
              <strong data-testid="environment-mesh-count">{stats?.meshCount ?? '—'}</strong>
            </span>
            <span>
              Materials: <strong>{stats?.materialCount ?? '—'}</strong>
            </span>
            <span>
              Triangles:{' '}
              <strong data-testid="environment-triangle-count">
                {stats?.triangleCount ?? '—'}
              </strong>
            </span>
            <span>
              Pedestrian Slots:{' '}
              <strong data-testid="environment-pedestrian-slots">
                {DISTANT_PEDESTRIAN_ANCHORS.length}
              </strong>
            </span>
          </div>
        </section>
      </aside>
    </div>
  );
}
