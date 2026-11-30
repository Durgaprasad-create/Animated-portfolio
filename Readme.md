# Durga Prasad — Interactive Portfolio

> Clean Technical & Interactive Baseline

An interactive 3D storytelling personal portfolio for **Durga Prasad (Software Developer)** inspired by the world-first storytelling of Henry Heffernan, the animation craftsmanship of Igloo Inc, and the natural morning light and warmth of _A Silent Voice_.

The root route `/` opens directly into the sunlit anime morning walk scene with only unobtrusive sound and skip-intro controls, reveals the smartphone `"Durga: Hi"` notification on click, tap, or intentional scroll, and transitions into the portfolio application (`Durga Prasad · Software Developer` — `About | Experience | Projects [Software & Websites] | Contact | Return to World`).

## Prerequisites

- **Node.js**: 24 LTS (`v24.18.0` verified)
- **npm**: 11+ (`11.16.0` verified)
- **Git**: 2.50+
- **Blender** (for 3D asset authoring/export): 5.3.0 verified (`C:\Program Files\Blender Foundation\Blender 5.3\blender.exe`)

## Getting Started

```bash
npm install
npm run dev
```

Routes in local development:

- Interactive Experience: `http://localhost:5173/`
- Accessible Fallback Routes: `http://localhost:5173/portfolio`, `/about`, `/experience`, `/projects`, `/contact`
- Guarded Development Labs (disabled on public production hosts unless `VITE_ENABLE_DEV_LABS=true`): `/dev/animation-lab`, `/dev/character-lab`, `/dev/environment-lab`, `/dev/scene-lab`

## Available Scripts

| Command                                   | Purpose                                                            |
| ----------------------------------------- | ------------------------------------------------------------------ |
| `npm run dev`                             | Start Vite development server                                      |
| `npm run build`                           | Run TypeScript project build (`tsc -b`) and Vite production bundle |
| `npm run preview`                         | Serve production `dist/` bundle locally on port `4173`             |
| `npm run typecheck`                       | Strict TypeScript check (`tsc -b --noEmit`)                        |
| `npm run lint`                            | Run ESLint across TypeScript/React source files                    |
| `npm run format` / `npm run format:check` | Format or verify Prettier formatting                               |
| `npm test`                                | Run Vitest unit & component tests                                  |
| `npm run test:e2e`                        | Run Playwright smoke tests against production preview server       |
| `npm run blender:export`                  | Execute Blender background export for the Phase 1 test asset       |

## Direct Blender Export Command

```bash
blender --background --factory-startup --python scripts/blender/generate_test_asset.py
```

On Windows without Blender on `PATH`:

```powershell
& "C:\Program Files\Blender Foundation\Blender 5.3\blender.exe" --background --factory-startup --python scripts/blender/generate_test_asset.py
```

Outputs:

- Editable Blender source: `artwork/blender/test-animation.blend`
- Browser-ready GLB asset: `public/models/test-animation.glb`

## Documentation Index

- [AGENTS.md](AGENTS.md) — persistent architecture rules and development constraints
- [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) — module boundaries and system design
- [docs/CREATIVE_VISION.md](docs/CREATIVE_VISION.md) — concept, aesthetic direction, and narrative flow
- [docs/ASSET_PIPELINE.md](docs/ASSET_PIPELINE.md) — Blender-to-GLB-to-Three.js workflow
- [docs/INTERACTION_FLOW.md](docs/INTERACTION_FLOW.md) — typed interaction state machine and transition guards
- [docs/ROADMAP.md](docs/ROADMAP.md) — phased execution roadmap
