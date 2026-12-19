# Changelog

## 1.0.0 - 2026-12-19

### Added
- Three.js 3D low-poly street renderer with textured buildings, awnings, balconies, trees, street lamps, distant skyline domes, sunset gradient sky, and directional shadows.
- Automatic optional `.glb` asset override loader (`public/models/*.glb`) with bounding-box normalization and graceful procedural fallbacks.
- 5 selectable Tier-2 articulated cyber runners (`VECTRA`, `SOLAR`, `KYRO`, `VOLT`, `NOVA`) with two-segment limbs, lean/bank, squash & stretch, slide pose, landing rings, and distinct accessories.
- Runnable train roofs, climbable stair ramps, and stacked double-decker trains with rooftop coins.
- Zombie chaser pursuit loop (10s opening chase, 10s return on stumble, capture-and-lift animation on Game Over).
- 5 powerups with flashing golden halos: `MAGNET`, `2X STAR`, `BOOTS`, `ROCKET` (high-altitude 3-lane coins + 3 distinct end powerups), and `JETPACK` (same sky altitude with continuous coin trails).
- Persistent `localStorage` coin bank (`totalCoins`), in-game Shop modal, and active consumable hotbar (`1/2/3/Q/E`).
- Top 8 local leaderboard with seeded AI rivals, editable callsign, and zero-dependency Web Audio API Synthwave BGM + SFX.
- Street-cyber chamfered HUD, keyboard (`WASD`/Arrows/`Space`/`Backspace`/`P`/`Esc`/`M`/`R`) + touch swipe controls, and Vitest unit test suite.
