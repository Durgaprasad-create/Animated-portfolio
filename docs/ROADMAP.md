# Phased Development Roadmap

## Phase 1 — Engineering Foundation (Current)

- Verified local toolchain (Node 24 LTS, npm, Git, Blender 5.3.0, Chromium/Playwright).
- Configured React 19, strict TypeScript, Vite, Three.js, React Three Fiber 9, Drei, GSAP + ScrollTrigger, Zustand, Tailwind CSS, Howler.js, React Router, ESLint, Prettier, Vitest, and Playwright.
- Established modular folder boundaries separating 3D experience, portfolio UI, data config, state machine, audio, dev tooling, artwork, and scripts.
- Built and executed background Blender export pipeline (`scripts/blender/generate_test_asset.py` -> `artwork/blender/test-animation.blend` + `public/models/test-animation.glb`).
- Built isolated `/dev/animation-lab` validating GLB loading, animation controls, GSAP camera presets, ScrollTrigger scrub, user-triggered Howler audio, and state machine guards.
- Built minimal independent placeholder portfolio routes (`Home`, `About`, `Experience`, `Projects [Software & Websites]`, `Contact`).

## Phase 2 — 3D World, Lighting & Character Animation

- Author the sunlit modern street environment in Blender inspired by _A Silent Voice_ (neighborhood houses, utility poles, trees, dappled morning shadows, subtle sky dome, baked lightmaps/AO, Draco + KTX2 compression).
- Model, rig, and animate the young anime character with clean Blender NLA actions: `WalkCycle`, `IdleLook`, `PhoneRetrieve`, `PhoneHoldIdle`, `PhoneLower`.
- Build custom cel/toon-influenced PBR or stylized shader passes tuned for natural morning light rather than harsh plastic shading.
- Implement asset preloading progress and GPU performance tier scaling (`PerformanceMonitor` / adaptive DPR).

## Phase 3 — Smartphone Interaction, Camera Transition & Portfolio UI

- Build the 3D smartphone prop attached cleanly to the character's hand bone, displaying the `09:24` lock screen and `"Durga: Hi"` notification.
- Implement the GSAP cinematic over-the-shoulder camera glide and seamless transition from the phone screen into the live interactive portfolio UI.
- Finalize the portfolio design system, typography, bespoke surface styling, real project case studies (`Software` and `Websites`), experience history, resume modal, and contact interactions.
- Wire `RETURN_TO_WORLD` reverse camera pullback seamlessly.

## Phase 4 — Audio Scoring, Polish & Production Hardening

- Replace placeholder WAV cues with cohesive morning ambient street audio (gentle piano, distant birdsong), crisp notification chime, and tactile UI audio feedback.
- Conduct cross-device mobile touch, keyboard accessibility, reduced-motion, and Lighthouse/WebGL frame-time optimization audits.
- Add automated visual regression checks and deploy production build.
