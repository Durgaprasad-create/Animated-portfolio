# Application Architecture

## Architectural Principles

1. **Decoupled Worlds**: The 3D storytelling layer (`src/experience`), the functional portfolio interface (`src/portfolio`), the state orchestration (`src/state`), and content data (`src/data`) communicate through explicit typed contracts rather than cross-importing internals.
2. **Progressive & Independent Portfolio Access**: `/` opens straight into the full-viewport 3D anime street walk with only unobtrusive corner sound/skip controls and a minimal bottom interaction cue; primary identity and navigation reveal inside the smartphone workspace (`PORTFOLIO_ACTIVE`), while `/portfolio`, `/about`, `/experience`, `/projects`, and `/contact` render independently without requiring WebGL.
3. **Production vs. Development Isolation**: `/dev/animation-lab`, `/dev/character-lab`, `/dev/environment-lab`, and `/dev/scene-lab` live under `src/dev/`, use `React.lazy`, and are gated behind `isDevLabsEnabled()` ([src/dev/devGuard.ts](../src/dev/devGuard.ts)) so public production deployments return `NotFound` for `/dev/*` while local development (`npm run dev`), `VITE_ENABLE_DEV_LABS=true`, and loopback preview tests keep full lab access. Set `VITE_DISABLE_DEV_LABS=true` to force-exclude dev routes everywhere.
4. **Deterministic Resource Lifecycle**: Three.js meshes/mixers/textures, smartphone canvas textures, GSAP timelines, ScrollTrigger listeners, wheel/keyboard listeners, and Howler instances have explicit cleanup paths.

## Directory Responsibilities

```text
Animated-portfolio/
├── artwork/
│   ├── blender/              # Editable .blend source files (never served directly)
│   └── references/           # Storyboards, palette references, creative notes
├── docs/                     # Architecture, vision, pipeline, state flow, roadmap
├── public/
│   ├── audio/                # Browser-ready audio cues (morning ambient, chime, tap)
│   ├── models/               # Exported runtime .glb models
│   └── textures/             # Runtime optimized textures (Phase 2+)
├── scripts/
│   ├── assets/               # Node helper scripts for asset generation & Blender export
│   └── blender/              # Background-mode Blender Python scripts
├── src/
│   ├── app/                  # App shell, router, providers, ErrorBoundary
│   ├── audio/                # Howler.js audio manager singleton & lifecycle control
│   ├── components/           # Shared UI primitives (AudioToggle, SkipIntroButton, Fallbacks)
│   ├── data/                 # Portfolio content configuration separated from UI
│   ├── dev/                  # Isolated /dev/animation-lab route and calibration actor
│   ├── experience/
│   │   ├── camera/           # GSAP camera rig & preset interpolation
│   │   ├── character/        # Character rig contracts & shared GLB AnimationMixer hook
│   │   ├── environment/      # Calibration lighting & future morning street environment
│   │   ├── smartphone/       # Notification payload & screen portal attachment state
│   │   ├── transitions/      # Atomic transition lock coordinator
│   │   └── ExperienceCanvas.tsx
│   ├── hooks/                # Reduced motion, WebGL capability, keyboard shortcuts
│   ├── portfolio/
│   │   ├── layout/           # Accessible portfolio header/nav/main/footer layout
│   │   └── pages/            # Home, About, Experience, Projects (Software & Websites), Contact
│   ├── state/
│   │   ├── interactionMachine.ts   # Pure finite state machine & guard rules
│   │   ├── useExperienceStore.ts   # Global experience state & transition history
│   │   ├── useAnimationLabStore.ts # Playback, clips, camera preset & scroll sync state
│   │   └── useAudioStore.ts        # User-unlocked audio state & volume/mute sync
│   ├── styles/               # Tailwind CSS v4 entry & CSS design token placeholders
│   ├── types/                # Strict TypeScript domain contracts
│   └── utils/                # Asset paths, Three.js disposal helpers, class helper
└── tests/
    ├── unit/                 # Vitest state machine, data, disposal & component specs
    └── e2e/                  # Playwright production preview & WebGL playground smoke tests
```

## Key Technical Contracts

- **Rendering Pipeline**: React 19 + React Three Fiber 9 (`<Canvas>`) using single-source store subscriptions (`reducedMotion`, `webglSupported`), adaptive DPR, `<Suspense>` loading, `ErrorBoundary`, and non-WebGL fallback routing to `/about`. Background scene rendering pauses cleanly (`frameloop="never"`) while the full-screen `PORTFOLIO_ACTIVE` workspace is open.
- **Animation Pipeline**: Blender-exported GLBs loaded via `GLTFLoader`, driven by `THREE.AnimationMixer` + procedural secondary cloth/hair & smartphone grip curves (`walkGrounding.ts`), with GSAP camera choreography (`OpeningWalkCameraRig.tsx`, shared dev `LabOrbitCameraRig.tsx`).
- **Routing & Navigation**: React Router `BrowserRouter` routes `/` to `InteractiveHomePage`, `/portfolio` + `/about`/`/experience`/`/projects`/`/contact` to `PortfolioLayout`, and guarded `/dev/*` labs to `src/dev/*`.
