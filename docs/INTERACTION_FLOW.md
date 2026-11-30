# Interaction Flow & State Machine

The walking and smartphone sequence is retained for future integration. City exploration runs independently of its state machine.

## Separation of Concerns

The portfolio separates three distinct state domains:

1. **Interaction State Machine (`src/state/interactionMachine.ts`, `useExperienceStore`)**: Single canonical transition authority (`dispatchEvent`, `skipIntro`, `resetExperience`) tracking the storytelling lifecycle from street walk to smartphone reveal to portfolio screen and back.
2. **Animation Playback State (`useAnimationLabStore` / `CharacterRigController`)**: Isolated playback controls for GLB calibration in `/dev/*` labs.
3. **Portfolio Navigation (`react-router`)**: Manages standalone fallback routes (`/portfolio`, `/about`, `/experience`, `/projects`, `/contact`) alongside the smartphone workspace tabs inside `PortfolioOverlayApp`.

## States

| State                   | Responsibility                                                                                                                    |
| ----------------------- | --------------------------------------------------------------------------------------------------------------------------------- |
| `CITY_IDLE`             | Initial resting state in the sunlit street before walking begins or after returning from the portfolio.                           |
| `CHARACTER_WALKING`     | Character walks gently along the sunlit avenue; discreet `Click or scroll` cue awaits click, tap, intentional scroll, or `Enter`. |
| `NOTIFICATION_RECEIVED` | Visitor trigger received; notification chime sounds (when audio is unlocked/enabled) and character pauses walk to notice alert.   |
| `PHONE_RETRIEVAL`       | Locked atomic transition while character retrieves smartphone and camera shifts over shoulder.                                    |
| `PHONE_VISIBLE`         | Over-the-shoulder view showing the smartphone lock screen with `"Durga: Hi"` notification ready to open.                          |
| `NOTIFICATION_OPENED`   | Visitor opens the notification; screen highlights before camera entry.                                                            |
| `CAMERA_TRANSITION`     | Locked atomic GSAP camera push smoothly entering the smartphone display.                                                          |
| `PORTFOLIO_ACTIVE`      | Interactive portfolio view (`Home`, `About`, `Experience`, `Projects`, `Contact`) active and navigable.                           |
| `RETURN_TO_WORLD`       | Locked atomic transition pulling the camera back out of the smartphone to the street scene.                                       |

## State Transition Diagram

```mermaid
stateDiagram-v2
    [*] --> CITY_IDLE
    CITY_IDLE --> CHARACTER_WALKING: START_WALK
    CITY_IDLE --> NOTIFICATION_RECEIVED: RECEIVE_NOTIFICATION
    CHARACTER_WALKING --> NOTIFICATION_RECEIVED: RECEIVE_NOTIFICATION
    CHARACTER_WALKING --> CITY_IDLE: Pause / Reset
    NOTIFICATION_RECEIVED --> PHONE_RETRIEVAL: RETRIEVE_PHONE
    PHONE_RETRIEVAL --> PHONE_VISIBLE: SHOW_PHONE
    PHONE_VISIBLE --> NOTIFICATION_OPENED: OPEN_NOTIFICATION
    PHONE_VISIBLE --> RETURN_TO_WORLD: REQUEST_RETURN_TO_WORLD
    NOTIFICATION_OPENED --> CAMERA_TRANSITION: START_CAMERA_TRANSITION
    CAMERA_TRANSITION --> PORTFOLIO_ACTIVE: ENTER_PORTFOLIO
    PORTFOLIO_ACTIVE --> RETURN_TO_WORLD: REQUEST_RETURN_TO_WORLD
    RETURN_TO_WORLD --> CITY_IDLE: COMPLETE_RETURN_TO_WORLD
    RETURN_TO_WORLD --> CHARACTER_WALKING: START_WALK
```

_Skip Intro Shortcut_: From any pre-portfolio state in the story viewport (`CITY_IDLE` through `NOTIFICATION_OPENED`, or forced during locked playback), `SKIP_INTRO` transitions directly to `PORTFOLIO_ACTIVE` in-place in the story viewport (opening the interactive smartphone portfolio application immediately without requiring the cinematic sequence), while preserving `Return to World` back to street walk.

## Guard Guarantees

- **Repeated Trigger Prevention**: Transitioning to the current state or repeating an already-resolved event (such as `SKIP_INTRO` while already `PORTFOLIO_ACTIVE`) returns `{ ok: false }` with an explanatory reason and leaves state untouched.
- **Conflicting Transition Blocking**: When `isTransitionLocked` is `true` (during atomic animations such as `PHONE_RETRIEVAL`, `CAMERA_TRANSITION`, or `RETURN_TO_WORLD`), competing events are blocked cleanly unless explicitly forced (`Skip Intro` or hard reset).
- **Invalid Jump Rejection**: Out-of-order events (e.g., `OPEN_NOTIFICATION` from `CITY_IDLE`) are rejected deterministically without corrupting history.
- **Accessibility & Fallback**: When WebGL is unavailable or `prefers-reduced-motion` is enabled, visitors can enter `PORTFOLIO_ACTIVE` immediately without cinematic delays.
