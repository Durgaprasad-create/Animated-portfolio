import { useCallback, useMemo, useState } from 'react';
import { MODES, type Atmosphere } from '@/experience/mindspace/atmosphere';
import { SkywalkCamera } from '@/experience/mindspace/SkywalkCamera';
import outerSourceUrl from '../../artwork/geodata/mindspace-outer.json.gz?url';
import sourceArchiveUrl from '../../artwork/geodata/mindspace-osm.json.gz?url';
import { OrbitCameraRig } from '@/experience/camera/OrbitCameraRig';
import { ExperienceCanvas } from '@/experience/ExperienceCanvas';
import { MindspaceWorld, type MindspaceLoadStatus } from '@/experience/mindspace/MindspaceWorld';
import { useKeyboardShortcuts } from '@/hooks/useKeyboardShortcuts';
import { useExperienceStore } from '@/state/useExperienceStore';

type Position = readonly [number, number, number];

const VIEWS = [
  { label: 'Aerial', position: [88, 102, -84], target: [-41, 5, 46] },
  { label: 'Street level', position: [-25, 2.1, 35], target: [3, 6.1, -3] },
  { label: 'Opening camera', position: [31.4, 1.68, 13.2], target: [-3.5, 5.15, -1.4] },
  { label: 'District', position: [590, 1190, 495], target: [-46, 3, 64] },
  { label: 'Campus approach', position: [-14, 9.7, 49], target: [1, 6, 0] },
] satisfies { label: string; position: Position; target: Position }[];

export default function MindspaceExplorer() {
  const [mode, setMode] = useState<Atmosphere>('Golden hour');
  const [walking, setWalking] = useState(false);
  const [step, setStep] = useState(0);
  const [traffic, setTraffic] = useState(true);
  const [view, setView] = useState(4);
  const [viewRevision, setViewRevision] = useState(0);
  const [status, setStatus] = useState<MindspaceLoadStatus>('loading');
  const reducedMotion = useExperienceStore((state) => state.reducedMotion);
  const selected = VIEWS[view] ?? VIEWS[0]!;

  const selectView = useCallback((index: number) => {
    setWalking(false);
    setStep(0);
    setView(index);
    setViewRevision((revision) => revision + 1);
  }, []);

  useKeyboardShortcuts(
    useMemo(
      () => [
        ...VIEWS.map((_, index) => ({
          key: String(index + 1),
          onTrigger: () => selectView(index),
        })),
        {
          key: 'Escape',
          onTrigger: () => {
            setWalking(false);
            setStep(0);
          },
        },
      ],
      [selectView],
    ),
  );

  return (
    <main className="relative h-dvh min-h-72 overflow-hidden bg-[#b5ccd6] text-white">
      <ExperienceCanvas
        cameraPosition={[...VIEWS[4]!.position]}
        cameraFov={53}
        cameraNear={0.2}
        cameraFar={6500}
        logarithmicDepthBuffer
        frameloop="demand"
        loadingLabel="Loading Mindspace…"
      >
        <MindspaceWorld onStatus={setStatus} mode={mode} moving={traffic && !reducedMotion} />
        {walking ? (
          <SkywalkCamera step={step} />
        ) : (
          <OrbitCameraRig
            revision={viewRevision}
            position={selected.position}
            target={selected.target}
            reducedMotion={reducedMotion}
            minDistance={1.5}
            maxDistance={1800}
            maxPolarAngle={Math.PI * 0.57}
          />
        )}
      </ExperienceCanvas>

      <header className="pointer-events-none absolute inset-x-0 top-0 flex items-start justify-between gap-3 p-4 sm:p-6">
        <div className="max-w-64 rounded-xl bg-[#172423]/90 px-4 py-3 shadow-md">
          <p className="text-xs text-[#c4d1cb]">Hyderabad, Telangana</p>
          <h1 className="mt-0.5 text-lg font-semibold tracking-tight sm:text-2xl">
            Mindspace, Madhapur
          </h1>
          <p
            aria-live="polite"
            data-testid="mindspace-status"
            className="mt-1 text-xs text-[#d2dfd6]"
          >
            {status === 'ready'
              ? 'City ready'
              : status === 'error'
                ? 'City asset failed to load'
                : 'Loading city'}
          </p>
        </div>
        <div className="pointer-events-auto flex flex-col gap-2 rounded-xl bg-[#172423]/95 p-3 text-xs shadow-md">
          <label className="text-[#c4d1cb]" htmlFor="city-atmosphere">
            Time of day
          </label>
          <select
            id="city-atmosphere"
            className="rounded bg-[#263c35] px-2 py-1.5 font-medium text-white"
            value={mode}
            onChange={(e) => setMode(e.target.value as Atmosphere)}
          >
            {MODES.map((m) => (
              <option key={m}>{m}</option>
            ))}
          </select>
          {!reducedMotion && (
            <label className="flex items-center gap-2">
              <input
                type="checkbox"
                checked={traffic}
                onChange={(e) => setTraffic(e.target.checked)}
              />
              Moving traffic
            </label>
          )}
        </div>
      </header>

      <div className="pointer-events-none absolute inset-x-0 bottom-0 space-y-2 p-4 sm:p-6">
        <nav
          aria-label="Camera presets"
          className="pointer-events-auto inline-flex max-w-full flex-wrap gap-1 rounded-xl bg-[#172423]/95 p-1.5 shadow-md"
        >
          {VIEWS.map((camera, index) => (
            <button
              key={camera.label}
              type="button"
              aria-pressed={!walking && view === index}
              onClick={() => selectView(index)}
              className="rounded-lg px-2.5 py-2 text-xs font-medium text-[#e8efe9] hover:bg-white/15 aria-pressed:bg-[#dce7d0] aria-pressed:text-[#1b2a21] sm:px-3"
            >
              {camera.label}
            </button>
          ))}
          <button
            type="button"
            aria-pressed={walking}
            onClick={() => {
              setWalking((w) => !w);
              setStep(0);
            }}
            className="rounded-lg border border-white/30 px-3 py-2 text-xs font-medium aria-pressed:bg-[#dce7d0] aria-pressed:text-[#1b2a21]"
          >
            Walk the skywalk
          </button>
        </nav>
        {walking && (
          <div className="flex gap-2">
            {[
              [-1, 'Back'],
              [1, 'Forward'],
            ].map(([n, label]) => (
              <button
                type="button"
                key={label}
                className="pointer-events-auto touch-none select-none rounded-lg bg-[#172423]/95 px-4 py-2 text-xs"
                onPointerDown={(e) => {
                  e.currentTarget.setPointerCapture(e.pointerId);
                  setStep(Number(n));
                }}
                onLostPointerCapture={() => setStep(0)}
                onKeyDown={(e) => {
                  if (e.key === ' ' || e.key === 'Enter') {
                    e.preventDefault();
                    setStep(Number(n));
                  }
                }}
                onKeyUp={() => setStep(0)}
                onBlur={() => setStep(0)}
              >
                {label}
              </button>
            ))}
          </div>
        )}
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
          <p className="rounded-md bg-[#172423]/90 px-2.5 py-1.5">
            <span className="hidden sm:inline">
              {walking
                ? 'W/S to walk · A/D or drag to look · Esc to leave'
                : 'Drag to orbit · Right-drag to pan · Scroll to zoom · 1–5 for views'}
            </span>
            <span className="sm:hidden">
              {walking
                ? 'Hold Forward or Back · Drag to look'
                : 'Drag to orbit · Two fingers to pan or pinch'}
            </span>
          </p>
          <p className="pointer-events-auto rounded-md bg-[#172423]/90 px-2.5 py-1.5">
            <a href="https://www.openstreetmap.org/copyright" className="underline">
              © OpenStreetMap contributors
            </a>
            <span aria-hidden="true"> · </span>
            <a href={sourceArchiveUrl} download className="underline">
              ODbL data
            </a>{' '}
            ·{' '}
            <a href={outerSourceUrl} download className="underline">
              Outer district
            </a>
          </p>
        </div>
      </div>
    </main>
  );
}
