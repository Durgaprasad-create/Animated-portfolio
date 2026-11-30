# Main Anime Character Asset & Rig Documentation

## Visual Direction & Evaluation Summary

The character represents an original young male protagonist (~19–21 years old) styled after the calm, natural everyday aesthetic of _A Silent Voice_:

- **Face & Proportions**: Natural anime proportions, warm calm hazel-brown eyes, relaxed neutral mouth, soft matte skin shading (no plastic gloss or chibi/cartoon exaggeration).
- **Hair**: Slightly messy dark charcoal hair (`Hair001`) with natural bangs and layered silhouette.
- **Outfit**: Deep slate-navy casual hoodie with drawstring & pocket folds, relaxed matte charcoal-black trousers, minimalist charcoal-slate canvas sneakers with off-white cupsoles and flat laces, and a contoured minimal fabric backpack.

### Asset Sourcing Evaluation

1. **Pure Procedural Geometry in Blender Python**: Impractical for organic anime facial topology, clean eyelid/brow blendshapes, natural messy hair cards, and cloth fold weights—tends to look blocky or robotic.
2. **Realistic/Western Base Libraries (MakeHuman / Mixamo defaults)**: Fail the _A Silent Voice_ Japanese anime style direction.
3. **Selected Solution — Legally Permissive CC0 Anime Base + Blender Authoring**:
   - **Base Source**: `HairSample_Male.vrm` (VRoid Studio Beta Male Sample, pixiv Inc., mirrored in `madjin/vrm-samples`)
   - **Source URL**: `https://github.com/madjin/vrm-samples/raw/master/vroid/beta/HairSample_Male.vrm`
   - **SHA-256**: `7AECA142DABBC26BA0F5B9C998C8F3CB6DF341287D67788427AC837223785A3F`
   - **Licence**: **CC0 1.0 Universal (Public Domain Dedication)** — confirmed inside the embedded VRM metadata (`licenseName: "CC0"`, `allowedUserName: "Everyone"`, `commercialUssageName: "Allow"`, `violentUssageName: "Allow"`, `sexualUssageName: "Allow"`).

## Custom Blender Modifications (`scripts/blender/build_character_asset.py`)

Starting from the CC0 humanoid base inside Blender 5.3.0:

1. **Material & Shader Upgrade**: Converted VRM unlit (`KHR_materials_unlit` / Emission) shader graphs into calibrated PBR `Principled BSDF` materials so the character responds naturally to morning directional sunlight and soft shadows in Three.js. Cleaned white alpha fringes on eyebrows/eyelashes/eyeline textures (`BLEND` alpha) and tuned matte cloth/skin roughness.
2. **Texture Color Grading & Web Optimization**:
   - Hoodie (`M00_006_01_Tops_01`): Graded from white to deep slate-navy (`#252D3D` range) while preserving sculpted fabric folds and downscaled to `1024x1024`.
   - Trousers (`M00_001_01_Bottoms_01`): Graded to matte charcoal-black (`1024x1024`).
   - Hair (`F00_000_Hair_00`): Neutralized violet tint toward natural dark charcoal (`512x1024`).
   - Eyes (`M00_000_00_EyeIris_00`): Shifted vivid blue iris to warm calm hazel-umber (`512x256`).
   - All runtime textures packed as WebP (`quality=85`) inside `public/models/character/character.glb` (~2.4 MB total).
3. **Custom Minimalist Sneakers (`Sneakers`)**: Replaced the base brown penny loafers and hidden internal foot skin with sculpted low-top canvas sneakers featuring crisp off-white cupsoles, flat white laces, dark ankle socks tucked under the trouser cuffs, and smooth `Foot`/`ToeBase` skin weights.
4. **Custom Minimal Backpack (`Backpack`)**: Sculpted an ergonomically curved daypack with front zippered pocket, gunmetal hardware, top grab handle, and surface-raycast-fitted shoulder straps routed cleanly outside the hoodie collar, weighted across `J_Bip_C_Spine`, `J_Bip_C_Chest`, and `J_Bip_C_UpperChest`.
5. **Cleanup**: Removed unused VRoid placeholder `Icosphere`.

## Skeletal Rig & Animation Readiness

- **Armature**: Full `91`-bone humanoid skeleton (`J_Bip_*` standard hierarchy + secondary hood/string/hair joints) and facial shape keys (`target_0..target_38`, including eye blink `target_10`).
- **Ready for Future Animations**:
  - **Idle & Breathing**: `Root`, `J_Bip_C_Hips`, `Spine`, `Chest`, `UpperChest`, `Neck`, `Head`, `target_10` blink
  - **Walking**: `UpperLeg`, `LowerLeg`, `Foot`, `ToeBase` + opposing `Shoulder`, `UpperArm`, `LowerArm`, `Hand`
  - **Phone Retrieval & Holding**: `Shoulder`, `UpperArm`, `LowerArm`, `Hand` (left & right)
  - **Thumb Tapping**: Full 5-finger phalanges (`Thumb1..3`, `Index1..3`, `Middle1..3`, `Ring1..3`, `Little1..3`)
- **Implemented Phase 2 Clips**:
  - `Idle` (`4.00s`, 120 frames @ 30fps, looping) — relaxed natural arm posture, gentle breathing, subtle weight shift, calm head motion, and periodic eye blink.
  - `Walk` (`1.07s`, 32 frames @ 30fps, looping) — grounded stride cycle with pelvis bob/sway, torso counter-twist, knee flexion, heel-to-toe roll, opposing arm swing, and stabilized gaze.

## Asset Locations & Rebuild Commands

- **Editable Blender Source**: `artwork/blender/durga-character.blend`
- **Browser Runtime GLB**: `public/models/character/character.glb`
- **Full Rebuild from CC0 Source**: `npm run blender:character` (or `blender --background --factory-startup --python scripts/blender/build_character_asset.py`)
- **Re-export After Blender GUI Edits**: `blender --background artwork/blender/durga-character.blend --python scripts/blender/export_character_glb.py`
- **Isolated Browser Preview**: `/dev/character-lab`
