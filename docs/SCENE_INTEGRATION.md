# Integrated Opening Scene (`/dev/scene-lab`)

## Overview

`/dev/scene-lab` merges the rigged anime character (`public/models/character/character.glb`) and morning city environment (`public/models/environment/morning-street.glb` + 2.5D morning sky/horizon textures) into a full-viewport (`100vw × 100vh`) interactive opening shot without overlaying development controls or portfolio chrome.

## Architecture & Key Modules

- **Scene Entry**: [src/dev/SceneLabPage.tsx](../src/dev/SceneLabPage.tsx) — Full-bleed viewport container that dissolves from morning mist once both character and street GLBs report `ready`, unlocks gentle morning ambience (`public/audio/morning-ambient.wav`) on first visitor pointer/keyboard interaction (`M` toggles mute), and cleans up audio on unmount.
- **Composite Experience**: [src/experience/MorningWalkExperience.tsx](../src/experience/MorningWalkExperience.tsx) — Coordinates `MorningStreetScene`, `SceneWalkCharacter`, `OpeningWalkCameraRig`, quantized directional shadow tracking (`shadowFocusRef`), and soft rear skylight fill so dark hoodie/backpack fabrics retain pastel daytime contrast against sunlit foliage and buildings.
- **Grounded Walk Locomotion**: [src/experience/character/walkGrounding.ts](../src/experience/character/walkGrounding.ts) & [src/experience/character/SceneWalkCharacter.tsx](../src/experience/character/SceneWalkCharacter.tsx):
  - **Zero-Slide Stance Tracking**: Samples `J_Bip_L_Foot`/`ToeBase` and `J_Bip_R_Foot`/`ToeBase` contact height & horizontal sweep per frame (`computeZeroSlideStepAdvance`), advancing world `-Z` directly from the planted stance foot so soles lock onto asphalt road stripes.
  - **Exact Sole Ground Contact**: Combines `roadCrownY(x)` (`0.028 m` parabolic crown) with Blender-calibrated `sampleWalkMinSoleY(u)` and `applyWalkToePushOffRoll` (`+32°` trailing push-off dorsiflexion) to prevent sole sinking or hover.
  - **Secondary Hair, Hood & Backpack Follow-Through**: Layers non-accumulating `restEuler`-guarded stride bounce and breeze sway onto `HairJoint-*`, `J_Sec_C_Hood`, and `J_Sec_L/R_HoodString1/2`, while the fitted `Backpack` follows spine/chest counter-rotation.
  - **Morning Anime Material Harmony**: Injects subtle cool skylight shadow lift and warm sunlight grazing rim (`onBeforeCompile`) onto character clothing, hair, skin, and sneaker materials.
- **Rear-Facing Tracking & Parallax Camera**: [src/experience/camera/OpeningWalkCameraRig.tsx](../src/experience/camera/OpeningWalkCameraRig.tsx) — Elevated rear dolly (`fov = 47°`) trailing `5.65 m` behind the character at `y ≈ 2.42 m`. The desktop view is offset from the centerline. The lateral offset tapers in portrait, and reduced motion disables pointer parallax.

## Current Scope & Smartphone Interaction

- **Root Experience (`/`)**: [src/portfolio/pages/InteractiveHomePage.tsx](../src/portfolio/pages/InteractiveHomePage.tsx) & [src/experience/MorningWalkViewport.tsx](../src/experience/MorningWalkViewport.tsx) preserve an uncluttered cinema frame during opening walk (only corner secondary `Sound` / `Skip Intro` controls and a discreet `Click or scroll` cue; zero upfront identity/navigation chrome) and run the complete storytelling arc:
  1. `CHARACTER_WALKING` -> Click, tap, intentional scroll, or `Enter` dispatches `RECEIVE_NOTIFICATION`, plays `notification-chime.wav` when audio is enabled/unlocked, and sequences cleanly into `NOTIFICATION_RECEIVED` -> `PHONE_RETRIEVAL` -> `PHONE_VISIBLE`.
  2. `SmartphoneProp` ([src/experience/smartphone/SmartphoneProp.tsx](../src/experience/smartphone/SmartphoneProp.tsx)) mounts directly inside `J_Bip_R_Hand` with a `CanvasTexture` OLED lock screen (`09:24` clock and `"Durga: Hi"` card) while `OpeningWalkCameraRig` glides smoothly over the right shoulder (`PHONE_VISIBLE`).
  3. Clicking/selecting the 3D notification or pressing `Enter` plays `ui-confirm.wav` and `J_Bip_R_Thumb1/2/3` tap curling (`NOTIFICATION_OPENED`), pushes the camera cleanly into the luminous OLED screen (`CAMERA_TRANSITION`), and opens `PortfolioOverlayApp` (`PORTFOLIO_ACTIVE`) revealing **Durga Prasad · Software Developer**, `About` (with résumé hook), `Experience` (`Ailenc`), `Projects` (`Software` & `Websites`), `Contact`, and `Return to World` (`RETURN_TO_WORLD`).
  4. Clicking `Skip Intro` enters `PORTFOLIO_ACTIVE` immediately on `/`; clicking `Return to World` or pressing `Escape` transitions back cleanly to the sunlit morning walk (`CHARACTER_WALKING`).
- **`/dev/scene-lab`**: Remains a pure zero-overlay morning street walk inspection route.
- Long walks past `z = -46.5 m` (~`44 s`) dissolve briefly and wrap seamlessly back to `z = +4.8 m`.
- Audio cues and morning ambience loop cleanly from `public/audio/morning-ambient.wav`, `notification-chime.wav`, and `ui-confirm.wav`.
