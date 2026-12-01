# Durga Prasad — Interactive Portfolio

Explore Mindspace in Madhapur, Hyderabad, from the campus roundabout to the surrounding district. The homepage opens the city directly. Drag to orbit, right-drag to pan, and scroll to zoom. On touchscreens, drag with one finger or pan and pinch with two. Keys 1–5 select the orbit presets. Choose **Walk the skywalk** to move at eye level with W/S or the touch controls. **Time of day** changes the sun, sky and campus lighting.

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
- Guarded Development Labs (disabled on public production hosts unless `VITE_ENABLE_DEV_LABS=true`): `/dev/animation-lab`, `/dev/character-lab`, `/dev/mindspace`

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

The city rebuilds with `npm run blender:mindspace`. See [Mindspace geography, sources and build instructions](docs/MINDSPACE_CITY_LAB.md). The earlier Japanese neighborhood and integrated story can be recovered from the local Git tag `archive/pre-mindspace-home`.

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
