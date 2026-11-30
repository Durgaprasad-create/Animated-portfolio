# Asset Pipeline — Blender to GLB to Three.js

## Overview

Editable 3D source files and runtime browser assets live in strictly separated directories:

- **Source Files (`artwork/blender/`)**: Editable `.blend` scenes, armature rigs, materials, and NLA/Action tracks. Never served directly to the browser.
- **Automation Scripts (`scripts/blender/`)**: Headless Python scripts executable in Blender background mode for reproducible exports.
- **Browser Runtime Assets (`public/models/`)**: Self-contained `.glb` (binary glTF 2.0) files loaded asynchronously by Three.js.

## Phase 1 Calibration Script

Script: `scripts/blender/generate_test_asset.py`

In background mode, the script:

1. Resets to a clean factory startup scene (`30 fps`, frames `1..120`).
2. Creates a parent pivot (`CalibrationPivot`) containing a smooth icosphere (`CalibrationCore`) and orbital torus (`CalibrationRing`).
3. Assigns `Principled BSDF` PBR materials (`LabMorningCeramic`, `LabWarmGold`).
4. Authors named animation actions (`LabBeaconCycle` and `LabRingOrbit`) using Y-up compatible transforms.
5. Saves the editable source file to `artwork/blender/test-animation.blend`.
6. Exports binary glTF 2.0 (`export_format='GLB'`, `export_yup=True`, `export_animations=True`, `export_animation_mode='ACTIONS'`) to `public/models/test-animation.glb`.

### Running the Export

Cross-platform npm helper:

```bash
npm run blender:export
```

Direct Blender background command:

```bash
blender --background --factory-startup --python scripts/blender/generate_test_asset.py
```

Windows explicit path example (Blender 5.3.0):

```powershell
& "C:\Program Files\Blender Foundation\Blender 5.3\blender.exe" --background --factory-startup --python scripts/blender/generate_test_asset.py
```

Custom path override via environment variable:

```powershell
$env:BLENDER_EXECUTABLE="C:\Path\To\blender.exe"
npm run blender:export
```

- **Direct Blender Re-export**: `blender --background artwork/blender/durga-character.blend --python scripts/blender/export_character_glb.py`

## Character Asset Pipeline

See [docs/CHARACTER_ASSET.md](CHARACTER_ASSET.md) for the main anime character sourcing (CC0 `HairSample_Male`), Blender customization (`scripts/blender/build_character_asset.py`), `artwork/blender/durga-character.blend`, `public/models/character/character.glb` WebP texture compression, and `/dev/character-lab` preview route.

## Environment Asset Pipeline

See [docs/ENVIRONMENT_PIPELINE.md](ENVIRONMENT_PIPELINE.md) for the hybrid 2.5D + selective 3D morning city approach (`scripts/assets/paint-anime-environment-textures.mjs` and `scripts/blender/build_environment_asset.py`), `artwork/blender/morning-street.blend`, `public/models/environment/morning-street.glb`, WebP sky/horizon backdrops, and `/dev/environment-lab` preview route.

## Browser Integration & Memory Management

1. **Loading**: `src/dev/LabModelActor.tsx` loads `/models/test-animation.glb` via `GLTFLoader` with explicit loading, ready, and error states plus cancellation guards against stale async completions.
2. **Animation Playback**: `src/experience/character/CharacterRigController.tsx` provides `useGLBAnimationController`, wrapping `THREE.AnimationMixer` to handle clip selection, play/pause without resetting frame progress, explicit reset (`t = 0`), playback speed (`timeScale`), and progress telemetry.
3. **Disposal**: On unmount or reload, `src/utils/threeCleanup.ts` calls `disposeAnimationMixer` (`stopAllAction` + `uncacheRoot`) and `disposeObject3D` (geometry, materials, and bound textures).

## Phase 2+ Optimization Standards

When character and environment assets expand beyond calibration geometry:

- Enable **Draco** mesh compression (`export_draco_mesh_compression_enable=True`) or **Meshopt** in `export_scene.gltf` and pair with Three.js `DRACOLoader` / `MeshoptDecoder`.
- Convert large diffuse/normal/roughness textures to **KTX2 / Basis Universal** (`EXT_texture_basisu`) and keep individual runtime textures `<= 2048px` (prefer `512px–1024px` for props).
- Consolidate materials and bake ambient occlusion / lightmaps for the sunlit neighborhood street to keep draw calls low on mobile GPUs.
- Lazy-load scene chunks with `React.lazy` and `<Suspense>` so portfolio fallback views remain lightweight.
