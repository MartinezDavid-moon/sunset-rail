# Engineering Plan Review: Sunset Rail (MVP)

Target: [synthwave-subway-run-mvp.md](file:///d:/Antigravity/subway-run/docs/designs/synthwave-subway-run-mvp.md) (Status: `APPROVED`)
Date: 2026-12-19
Status: LOCKED

## Scope Challenge

- Proposed structure: ~14 small, focused TypeScript modules inside `src/` (`engine/`, `render/`, `audio/`, `data/`, `ui/`), zero UI framework, zero backend.
- Complexity verdict: **scope accepted as-is**. Every module owns one single concept (no shallow pass-through layers, no premature ECS framework).
- External dependencies (runtime): **0** (only browser APIs: Canvas 2D, Web Audio API, `localStorage`).
- Dev dependencies: `vite`, `typescript`, `vitest` (for core simulation unit tests).

---

## 1. Architecture Decisions

### A. Rendering Engine: Canvas 2D Pseudo-3D (vs Three.js 3D)

- **Decision**: **Canvas 2D Pseudo-3D** with a single vanishing-point perspective projection.
- **Why NOT Three.js**:
  - Three.js adds ~150KB+ gzipped bundle overhead, WebGL context-loss handling, and material/lighting setup that slows iteration without helping a flat neon/scanline aesthetic.
  - Canvas 2D delivers instant load, zero GPU shader stutter, crisp vector glow lines, and predictable 60fps on desktop and mobile.
- **Projection Contract (`src/engine/projection.ts`)** — single source of truth:
  - World coords: `laneX ∈ [-1, +1]` (lane centers `-1, 0, +1`), `z ∈ [0, Z_FAR]` (`Z_FAR = 110`), `y >= 0`.
  - `scale(z) = FOV / (FOV + z)` (`FOV = 14`).
  - `screenX = centerX + laneX * halfTrackWidth * scale`.
  - `screenY = horizonY + (groundY - horizonY) * scale - y * heightUnit * scale`.
  - Depth sorting: painter's algorithm strictly sorted descending by `z` (far → near), player rendered at `PLAYER_Z = 4.0`.
  - DPR cap: `dpr = Math.min(window.devicePixelRatio || 1, 2)` to avoid 3× fill-rate cost on mobile screens.

```text
  input (kbd/touch) ──► InputBuffer
                             │
                             ▼
  rAF ──► FixedTimestep (1/60s, clamp 0.05s) ──► Game.step(dt)
                                                    ├── Physics (lanes/jump/slide)
                                                    ├── Spawner (fairness waves)
                                                    ├── ObjectPools (zero-GC hot path)
                                                    ├── Collision (logical world AABB + swept Z)
                                                    └── AudioSynth (SFX triggers)
                                                    │
                                                    ▼
                                          Renderer.draw(alpha)
                                            ├── Scene (sun, mountains, grid, arches)
                                            ├── Pooled Entities (z-sorted far→near)
                                            ├── Tier-2 Runner Rig + Afterimages
                                            └── FX (magnet arcs, speed lines, shake)
                                                    │
                                                    ▼
                                          DOM Overlay HUD (throttled state sync)
```

### B. Fixed Timestep Loop (`src/engine/loop.ts`)

- Constants:
  - `FIXED_DT = 1 / 60` (16.667ms simulation tick)
  - `MAX_FRAME_DT = 0.05` (50ms clamp so switching browser tabs never explodes `z` or teleports through obstacles)
- Loop mechanics:
  ```ts
  accumulator += Math.min(rawDt, MAX_FRAME_DT);
  while (accumulator >= FIXED_DT) {
    if (hitstopTimer > 0) {
      hitstopTimer = Math.max(0, hitstopTimer - FIXED_DT);
    } else {
      step(FIXED_DT);
    }
    accumulator -= FIXED_DT;
  }
  render(accumulator / FIXED_DT); // interpolation alpha for 120Hz/144Hz monitors
  ```
- Pause/visibility safety: auto-pause on `document.visibilitychange` (`hidden`) and reset `lastTime` on resume.

### C. Object Pooling (`src/engine/pool.ts`)

Pre-allocated fixed-capacity pools eliminate per-frame heap allocations and GC micro-stutters:

| Pool | Capacity | Stored Data |
| --- | --- | --- |
| `ObstaclePool` | `32` | `active, kind, lane, z, prevZ, length, width, height, hit` |
| `CoinPool` | `96` | `active, laneX, y, z, prevZ, magnetPull, phase` |
| `MagnetPool` | `4` | `active, lane, z, prevZ, bobPhase` |
| `ParticlePool` | `240` | `active, x, y, z, vx, vy, vz, life, maxLife, size, color, shape` |
| `AfterimagePool` | `16` | `active, laneX, y, tilt, squashX, squashY, isSliding, alpha, color` |
| `FloatingTextPool` | `12` | `active, text, x, y, vy, life, maxLife, color` |

- Acquire/release uses an `active` flag + free-index stack (`O(1)`), with zero `.filter()` / `.splice()` / object spread in `step()` or `render()`.
- Full pool policy: silently drop newest cosmetic particle (never crash or allocate past cap); log warning in dev for obstacle/coin exhaustion.

### D. Collision Detection (`src/engine/physics.ts` + `collision.ts`)

- **World-space logical AABB** (never screen-pixel hit testing — identical fairness at 375px phone or 4K desktop).
- **Forgiving hitboxes**:
  - Obstacles collide at ~78% visual width to prevent unfair edge grazing.
  - Coins & Magnet collect at ~135% pickup radius for juicy feel.
- **Swept Z check**: checks overlap against `[Math.min(prevZ, z), Math.max(prevZ, z)]` vs player depth band so high-speed frames never tunnel through thin `low_barrier` or `high_gate` planes.
- **Vertical clearance rules**:
  - `low_barrier` (`y ∈ [0, 0.95]`): safe if `player.y >= 0.85`.
  - `high_gate` (`y ∈ [1.10, 2.70]`): safe if `player.isSliding` (standing height `1.85`, slide height `0.85`).
  - `train` (`y ∈ [0, 3.0]`, length `14`): full lane block; must switch lane (`|player.laneX - obs.lane| > 0.56`).
- **Magnet pull**: when `magnetTimer > 0`, any coin with `z ∈ [PLAYER_Z - 1, PLAYER_Z + 22]` smoothly accelerates toward `(player.laneX, player.y + 0.9, PLAYER_Z)` and emits cyan arc lightning points in `fx.ts`.

### E. Fairness Spawner (`src/engine/spawner.ts`)

- Every generated wave spans 1–3 lanes at a depth `z`.
- **Hard invariant**: `passableLanes(wave) >= 1` always (where `low_barrier` = jumpable, `high_gate` = slideable, `train` = blocked unless escaping laterally).
- **Combo safety**: never spawn a `low_barrier` immediately followed by a `high_gate` within `< minTransitionDist(speed)`.
- Speed ramp: `baseSpeed = 24`, smooth asymptotic ramp up to `maxSpeed = 54` units/s.

---

## 2. Review Findings & Calibrated Risks

- `[CRITICAL] (confidence: 9/10) src/engine/physics.ts` — Thin barriers could tunnel at max speed (`54 u/s × 1/60s = 0.9 u/tick`). **Mitigation**: swept Z interval overlap (`[prevZ, z]`).
- `[CRITICAL] (confidence: 9/10) src/audio/synth.ts` — Browser autoplay policies reject `AudioContext.resume()` outside user gestures. **Mitigation**: lazy-create on first click/key/touchstart and swallow rejected promises cleanly.
- `[INFORMATIONAL] (confidence: 8/10) src/render/renderer.ts` — Uncapped `devicePixelRatio` (3× on modern phones) wastes fill rate. **Mitigation**: cap at `2`.
- `[INFORMATIONAL] (confidence: 8/10) src/ui/overlay.ts` — Updating DOM text every `requestAnimationFrame` causes unnecessary reflows. **Mitigation**: dirty-check HUD snapshot values and update DOM only when integer score/coins/state/magnet-bar changes (~10–20Hz max).
- `[INFORMATIONAL] (confidence: 7/10) src/data/storage.ts` — Corrupted `localStorage` JSON should never crash startup. **Mitigation**: `try/catch` + schema validation falling back to default AI rival board.
- `[INFORMATIONAL] (confidence: 7/10) design-system/sunset-rail/tokens.css` — External Google Fonts may be slow/offline in restricted networks. **Mitigation**: crisp `system-ui` / `ui-monospace` fallbacks + `display=swap`.

Dispositions: All 6 findings **accepted** and baked into the implementation contract above.

---

## 3. Verification & Test Plan

- **Unit Tests (`vitest`)**:
  1. `pool.test.ts`: acquire/release recycling, zero overflow crash when full, `reset()` clears all active slots.
  2. `collision.test.ts`: low barrier cleared on jump, hit on ground; high gate cleared on slide, hit standing; train blocks lane; swept Z detects tunneling at max speed; generous coin pickup radius.
  3. `spawner.test.ts`: 10,000 generated waves always maintain `>= 1` reachable lane and never violate transition spacing.
  4. `storage.test.ts`: leaderboard sorting, Top-8 cap, corrupt JSON fallback, AI rival seeding, selected character & mute persistence.
- **Manual / Browser Verification**:
  - `npm run build` succeeds cleanly with zero TypeScript errors.
  - Desktop keyboard play + touch/mobile viewport check (`375px` width, no horizontal overflow or scroll bounce).
  - Verify all 5 cyber runners visibly distinct with Tier-2 animation details.
