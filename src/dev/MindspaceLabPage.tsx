import { useCallback, useMemo, useState } from 'react';
import { Link } from 'react-router';
import sourceArchiveUrl from '../../artwork/geodata/mindspace-osm.json.gz?url';
import { LabOrbitCameraRig } from '@/dev/LabOrbitCameraRig';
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
] satisfies { label: string; position: Position; target: Position }[];

export default function MindspaceLabPage() {
  const [view, setView] = useState(0);
  const [viewRevision, setViewRevision] = useState(0);
  const [status, setStatus] = useState<MindspaceLoadStatus>('loading');
  const reducedMotion = useExperienceStore((state) => state.reducedMotion);
  const selected = VIEWS[view] ?? VIEWS[0]!;

  const selectView = useCallback((index: number) => {
    setView(index);
    setViewRevision((revision) => revision + 1);
  }, []);

  useKeyboardShortcuts(
    useMemo(
      () =>
        VIEWS.map((_, index) => ({ key: String(index + 1), onTrigger: () => selectView(index) })),
      [selectView],
    ),
  );

  return (
    <main className="relative h-dvh min-h-72 overflow-hidden bg-[#b5ccd6] text-white">
      <ExperienceCanvas
        cameraPosition={[...selected.position]}
        cameraFov={53}
        cameraNear={0.2}
        cameraFar={6500}
        logarithmicDepthBuffer
        frameloop="demand"
        loadingLabel="Loading Mindspace…"
      >
        <MindspaceWorld onStatus={setStatus} />
        <LabOrbitCameraRig
          key={viewRevision}
          position={selected.position}
          target={selected.target}
          reducedMotion={reducedMotion}
          minDistance={1.5}
          maxDistance={1800}
          maxPolarAngle={Math.PI * 0.57}
        />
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
        <Link
          to="/"
          className="pointer-events-auto rounded-lg bg-[#172423]/90 px-3 py-2 text-xs font-medium hover:bg-[#273b35]"
        >
          Portfolio
        </Link>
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
              aria-pressed={view === index}
              onClick={() => selectView(index)}
              className="rounded-lg px-2.5 py-2 text-xs font-medium text-[#e8efe9] hover:bg-white/15 aria-pressed:bg-[#dce7d0] aria-pressed:text-[#1b2a21] sm:px-3"
            >
              {camera.label}
            </button>
          ))}
        </nav>
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
          <p className="rounded-md bg-[#172423]/90 px-2.5 py-1.5">
            <span className="hidden sm:inline">
              Drag to orbit · Right-drag to pan · Scroll to zoom · 1–4 for views
            </span>
            <span className="sm:hidden">Drag to orbit · Pinch to zoom</span>
          </p>
          <p className="pointer-events-auto rounded-md bg-[#172423]/90 px-2.5 py-1.5">
            <a href="https://www.openstreetmap.org/copyright" className="underline">
              © OpenStreetMap contributors
            </a>
            <span aria-hidden="true"> · </span>
            <a href={sourceArchiveUrl} download className="underline">
              ODbL data
            </a>
          </p>
        </div>
      </div>
    </main>
  );
}
