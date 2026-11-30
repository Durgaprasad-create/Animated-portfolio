# Morning City Environment Pipeline & Hybrid 2.5D Evaluation

[Opening scene milestone](OPENING_SCENE_MILESTONE.md) records the baseline audit, current art direction, and source artwork prompts.

## Architectural & Artistic Choice: Hybrid 2.5D + Selective 3D

To achieve an animated-film atmosphere inspired by _A Silent Voice_ (natural pastel colors, dappled morning light, soft blue sky clouds, and peaceful neighborhood warmth) without compromising Phase 3's interactive over-the-shoulder smartphone camera orbit:

1. **Pure 2D Parallax Matte (Rejected)**:
   - Delivers painterly brushwork in static frames, but perspective warps or breaks immediately when the camera translates down the street and swings around the character's shoulder into the phone screen.
2. **Pure Procedural Primitive 3D (Rejected)**:
   - Handles free camera transitions, but exposed primitive boxes and leaf spheres produce an artificial video-game aesthetic.
3. **Hybrid 2.5D + Selective 3D Architecture (Chosen)**:
   - **Layer 1 — 2.5D Painted Sky Dome (`public/textures/environment/sky-painted-morning.webp`)**: Soft blue-gray and ivory sky with thin, painted morning clouds rendered on an inward-facing sky sphere excluded from atmospheric distance fog.
   - **Layer 2 — 2.5D Layered Horizon Silhouettes (`public/textures/environment/painted-distant-horizon.webp`)**: Dual parallax horizon matte cards placed past the far street end (`z = -97 m` and `-126 m`) so distant neighborhood rooftops and hazy coastal hills shift subtly during camera pans without heavy mesh polycount.
   - **Layer 3 — Selective 3D Street & Architecture (`public/models/environment/morning-street.glb`)**: 96 m contemporary Japanese suburban corridor (`z = +18 m .. -78 m`) crafted in Blender with crowned asphalt, concrete sidewalks, yellow tactile paving strips, crosswalk markings, brick & wrought-iron garden fences, overhanging kawara tiled roofs, recessed curtain windows, _日々のパン_ bakery and _ひだまりカフェ_ shopfronts with warm interior backing planes, commuter bicycles, pastel beverage vending machines, utility poles with overhead catenary cables, and organic tree trunks crowned by intersecting `AnimeFoliage` painted leaf-cluster cards (`alphaTest = 0.44`).
   - **Layer 4 — Stylized Lighting & Breeze Shader (`src/experience/environment/MorningStreetScene.tsx`)**: Low-angle warm morning directional sunlight casting 1024px dappled leaf shadows, cool sky/warm earth hemisphere fill, mild aerial distance fog, subtle floating sunlit air motes, and an `onBeforeCompile` vertex wind sway shader (disabled automatically under `prefers-reduced-motion`).

---

## Asset Separation & File Layout

The opening look uses the source maps in `artwork/textures/environment/painted/`. The procedural raw textures remain available for the auxiliary materials and earlier studies.

Original authoring sources stay completely isolated from browser-ready runtime assets:

- **Editable Texture Sources**: `artwork/textures/environment/raw/*.png` (`sky-morning.png`, `distant-horizon.png`, `foliage-cluster.png`, `gouache-road.png`, `gouache-sidewalk.png`, `gouache-brick.png`, `gouache-stucco.png`, `gouache-roof.png`, `storefront-signs.png`, `storefront-interior.png`, `vending-machine.png`).
- **Editable 3D Scene**: `artwork/blender/morning-street.blend` (all PBR materials and packed source textures preserved for iterative editing).
- **Authoring Scripts**:
  - `scripts/assets/paint-anime-environment-textures.mjs` — Paints the raw 2D anime gouache textures and optimizes sky/horizon assets into WebP.
  - `scripts/blender/build_environment_asset.py` — Builds the architectural corridor, UVs, signage, props, and tree leaf cards in Blender 5.3+ and exports WebP-compressed `.glb`.
  - `scripts/assets/run-environment-build.mjs` — Node wrapper invoked by `npm run blender:environment`.
- **Browser Runtime Assets**:
  - `public/models/environment/morning-street.glb`
  - `public/textures/environment/sky-painted-morning.webp`
  - `public/textures/environment/painted-distant-horizon.webp`

---

## Reproducing the Build

Repaint the original procedural textures and baseline sky and horizon. The current painted panoramas are regenerated from their separate source PNGs as described in the milestone notes.

```bash
node scripts/assets/paint-anime-environment-textures.mjs
```

Rebuild `morning-street.blend` and export the browser-ready WebP `.glb`:

```bash
npm run blender:environment
```

---

## Future Phase Readiness Contracts

Defined in [src/experience/environment/environmentConfig.ts](../src/experience/environment/environmentConfig.ts):

- **`STREET_CLEAR_CORRIDOR`**: Keeps a clear `2.4 m`-wide walking lane along `x = 0` (`z = +2.2 m .. -16.0 m`, `cameraClearCeilingY = 3.2 m`) free of tree trunks and street furniture so the character walk cycle and over-the-shoulder camera transition operate without obstruction.
- **`DISTANT_PEDESTRIAN_ANCHORS`**: Typed sidewalk and crosswalk waiting anchors prepared for subtle background activity in later phases (`sidewalk-left-far`, `sidewalk-right-mid`, `crosswalk-wait-right`), kept unoccupied during environment validation.
- **Preview Route**: `/dev/environment-lab` ([src/dev/EnvironmentLabPage.tsx](../src/dev/EnvironmentLabPage.tsx)) exposes camera presets (`1–6`), orbit inspection, wind toggle (`W`), haze toggle (`F`), sun mood toggle, and walk-corridor guide toggle (`L`).
