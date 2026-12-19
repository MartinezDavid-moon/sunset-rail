# Sunset Rail — 3D Street Cyber Subway Runner

A zero-backend, portfolio-ready **Three.js + TypeScript** endless subway runner featuring low-poly sunset streets, optional `.glb` asset overrides, 5 selectable articulated cyber runners, a zombie chaser, 5 powerups, persistent coin bank & shop, procedural Web Audio Synthwave BGM/SFX, and keyboard + touch controls.

## Features

- **Three.js 3D Street Scene + Optional `.glb` Drop-In**: Flanking low-poly buildings with textured facades, awnings, balconies, trees, street lamps, distant skyline domes, sunset gradient sky, and directional shadows. Drop `.glb` files into `public/models/` (see [public/models/README.md](public/models/README.md)) to override defaults automatically with no code changes.
- **5 Selectable Tier-2 Procedural Cyber Runners**: `VECTRA`, `SOLAR`, `KYRO`, `VOLT`, `NOVA` — distinct silhouettes, accessories, palettes, trails, two-segment elbow/knee animation, lean/bank, squash & stretch, slide sparks, and landing rings.
- **Runnable Train Roofs & Double-Decker Ramps**: Climb glowing stair ramps onto train roofs, and occasionally climb a second ramp onto stacked double-decker trains for bonus rooftop coins.
- **Zombie Chaser Loop**: Pursues for 10s at run start, drops back when outrun, returns for 10s if you stumble on a barrier, and rushes up to lift the runner on Game Over.
- **5 Powerups with Flashing Golden Halos**:
  - `MAGNET` (`1`) — 8s 3-lane coin magnet
  - `2X STAR` (`2`) — 10s double score multiplier
  - `BOOTS` (`3`) — 10s super jump over trains
  - `ROCKET` (`Q`) — high-altitude (`y = 13.0`) invincible flight with 3 coin rows and 3 distinct powerups at the end
  - `JETPACK` (`E`) — 8s high-altitude continuous sky flight with streaming coin trails
- **Persistent Economy & Local Leaderboard**: `localStorage` saves your banked coins (`totalCoins`), consumable inventory, Top 8 leaderboard (with seeded AI targets), character selection, and mute state.
- **Zero-Dependency Audio**: Procedural Synthwave BGM + reactive SFX via Web Audio API.

## Controls

| Action | Keyboard | Touch |
| --- | --- | --- |
| Switch lane | `A` / `D` or `←` / `→` | Swipe Left / Right |
| Jump | `W` / `↑` / `Space` | Swipe Up |
| Slide / Fast-fall | `S` / `↓` | Swipe Down |
| Pause / Resume | `Backspace` / `P` / `Esc` | Top-right Pause button |
| Mute audio | `M` | Top-right Audio button |
| Use owned item | `1` / `2` / `3` / `Q` / `E` | Bottom hotbar button |
| Quick restart | `R` / `Space` / `Enter` | `RUN AGAIN` button |

## Local Development

> Do **not** double-click `index.html` directly (`file://` blocks TypeScript and ES module imports). Always run via HTTP server:

```powershell
npm install
npm run dev      # http://localhost:5173/
npm test         # Vitest unit tests
npm run build    # Type-check + production bundle -> dist/
npm run preview  # Preview dist/ locally
```

## Static Deployment

Build output is pure static files in `dist/` (configured with `base: './'`).

- **Vercel / Netlify**: Connect repo, Build Command `npm run build`, Output Directory `dist`.
- **GitHub Pages**: Push repo and deploy `dist/` via GitHub Actions or `gh-pages`.
