# AGENTS.md — Persistent Project Context & Engineering Constraints

## Repository Scope

- **Project**: Interactive 3D personal portfolio for **Durga Prasad — Software Developer**.
- **Repository Root**: `Animated-portfolio/` (work directly inside this existing repository; do not create nested sub-projects).
- **Philosophy**: Experience before information — without sacrificing accessibility, fast fallback routes, or clean separation of concerns.

## Architectural Rules

1. **Strict Separation of Layers**
   - `src/experience/`: Three.js / R3F scene modules (morning street environment, character rig/animation controller, smartphone prop & screen canvas renderer, GSAP camera rig, transition locks). Never embed portfolio copy or React Router logic inside 3D scene components.
   - `src/portfolio/`: Functional portfolio UI and fallback routes (`/portfolio`, `/about`, `/experience`, `/projects`, `/contact`). Must work independently of WebGL or the 3D opening sequence; primary identity (`Durga Prasad · Software Developer`) and navigation on `/` remain hidden during the opening walk and reveal only inside the smartphone (`PORTFOLIO_ACTIVE`).
   - `src/data/`: Canonical structured content configuration (`portfolio.ts`) decoupled from presentation components (`About` with résumé integration, `Experience` with `Ailenc`, `Projects` [`Software` & `Websites`], `Contact`). Keep explicit placeholder markers until final copy is authored.
   - `src/state/`: Pure finite state machine (`interactionMachine.ts`) and single-source-of-truth Zustand stores (`useExperienceStore` via `dispatchEvent`/`skipIntro`/`resetExperience`, `useAnimationLabStore`, `useAudioStore`).
   - `src/dev/`: Isolated development tools (`/dev/animation-lab`, `/dev/character-lab`, `/dev/environment-lab`, `/dev/scene-lab`), lazy-loaded, guarded via `isDevLabsEnabled()` (`devGuard.ts`) against public production exposure, and never linked from production portfolio navigation.

2. **Asset Separation**
   - Keep editable `.blend` source files and creative references in `artwork/`.
   - Keep only browser-ready optimized assets (`.glb`, `.wav`/`.mp3`, textures) in `public/`.
   - Keep headless Blender automation scripts in `scripts/blender/`.

3. **Dependency & Runtime Discipline**
   - Target **Node.js 24 LTS** and **npm**.
   - Never bypass peer dependency checks with `--force` or `--legacy-peer-deps`.
   - Maintain React 19 + React Three Fiber 9 + Three.js strict TypeScript compatibility (`strict: true`, `noUncheckedIndexedAccess: true`).
   - Do not introduce a backend, database, authentication system, or AI API unless explicitly requested in a future phase.

4. **Performance, Cleanup & Accessibility**
   - Dispose Three.js geometries, materials, textures, and `AnimationMixer` instances on unmount (`src/utils/threeCleanup.ts`).
   - Kill GSAP tweens and revert `gsap.context()` / `ScrollTrigger` instances on unmount.
   - Never auto-play audio prior to explicit user interaction; unload Howler instances cleanly.
   - Respect `prefers-reduced-motion`, provide keyboard navigation, provide a Skip Intro path, and maintain a functional WebGL fallback.

## Verification Standard

Before reporting work complete, run and confirm:

- `npm run typecheck`
- `npm run lint`
- `npm test`
- `npm run build`
- `npm run test:e2e`
