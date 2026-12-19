# Design System: Sunset Rail (MASTER)

Generated using `ui-ux-pro-max` (`cyberpunk-ui` + `retro-futurism` + `Orbitron / JetBrains Mono` pairing).

## 1. Visual Direction

- **Theme**: Sunset Synthwave / Street Cyber Arcade (街头落日赛博跑酷)
- **Surfaces**: Dark translucent obsidian panels with **chamfered corners** (`clip-path: polygon(...)`), razor-thin neon cyan/magenta borders, and subtle CRT scanline texture (`opacity: 0.07`).
- **Anti-Patterns (DO NOT)**:
  - No plain white/gray browser-default buttons or modals.
  - No emoji icons — use crisp inline geometric SVG icons (coin, magnet, pause, sound, trophy, runner, restart).
  - No heavy `backdrop-filter: blur(20px)` on per-frame moving HUD badges (keep Canvas 60fps silky).
  - Never rely on neon glow alone without high-contrast text backing (`>= 4.5:1`).

## 2. Color Tokens

| Token | Hex / Value | Usage |
| --- | --- | --- |
| `--bg-void` | `#0F0F23` | Canvas zenith sky, outer backdrop |
| `--bg-surface` | `rgba(18, 16, 40, 0.86)` | HUD pills, pause/game-over chamfered cards |
| `--bg-surface-strong` | `#161432` | Solid modal fallback, character cards |
| `--neon-magenta` | `#FF2D95` | Primary CTA (`PLAY`), active danger, horizon band |
| `--neon-cyan` | `#00F0FF` | Secondary accent, borders, magnet aura, grid |
| `--sunset-gold` | `#FFD166` | Coins, high-score trophy, rank #1 |
| `--sunset-amber` | `#FF9E2C` | Sunset disk, combo flame |
| `--signal-green` | `#A6FF00` | New Best / Ready / Active badge |
| `--danger-rose` | `#F43F5E` | Crash flash, barrier stripe, destructive reset |
| `--text-primary` | `#F8FAFC` | Primary scores & headings |
| `--text-muted` | `#94A3B8` | Labels, secondary stats, keycap hints |
| `--border-neon` | `rgba(0, 240, 255, 0.35)` | Default chamfer border |
| `--border-magenta` | `rgba(255, 45, 149, 0.55)` | Active/hover/CTA border |

## 3. Typography

- **Display / Score / Headings**: `'Orbitron', system-ui, 'PingFang SC', 'Microsoft YaHei', sans-serif` (weights 700, 900; uppercase; `letter-spacing: 0.08em`; `font-variant-numeric: tabular-nums` on live counters so digits never jitter!).
- **Data / Labels / Keycaps / Leaderboard**: `'JetBrains Mono', ui-monospace, 'PingFang SC', 'Microsoft YaHei', monospace` (weights 400, 500, 700).
- **Scale**:
  - Title Logo: `clamp(2.4rem, 7vw, 4.75rem)` / weight 900 / dual-tone cyan-magenta text glow.
  - HUD Live Score: `clamp(1.6rem, 3.5vw, 2.4rem)` / weight 900 / `tabular-nums`.
  - Modal Heading (`PAUSED`, `RUN OVER`): `clamp(1.5rem, 4vw, 2.2rem)` / weight 900.
  - HUD Label: `0.68rem` uppercase / `letter-spacing: 0.14em` / `--text-muted`.
  - Minimum readable body text: `0.875rem` (14px).

## 4. HUD & Modal Layout Blueprint

- **Active Gameplay HUD** (strictly edge-pinned, >= 80% unobstructed track center):
  - **Top-Left**: Chamfered `SCORE` block (live digits + subtle `BEST` delta + `×SPEED` multiplier chip) and `COINS` pill with spinning SVG coin icon.
  - **Top-Right**: Two crisp `44×44px` icon buttons (`MUTE` / `PAUSE`) with visible focus rings and keyboard shortcut tooltips (`M` / `P`).
  - **Bottom-Center (contextual)**: Slim glowing `MAGNET` progress bar ONLY while active (remaining seconds draining right-to-left in cyan).
  - **Speed / Combo Toast**: Subtle floating skew badge (`×2`, `NEAR MISS!`, `NEW BEST!`) that fades quickly without blocking obstacles.
- **Title Overlay (over live scrolling track)**:
  - Floating **SUNSET RAIL** dual-chrome title + tagline.
  - Horizontal **5-Character Selector Strip** (chamfered mini-cards showing live neon accent swatch, miniature helmet silhouette SVG, name, and active glow ring).
  - Big angled primary CTA: **`PLAY`** (`clip-path` chamfer, magenta→amber gradient, keyboard hint `SPACE / SWIPE`).
  - Compact top-right trigger to peek at `RANK` leaderboard without leaving the live canvas.
- **Pause Modal**:
  - Semi-transparent dark scrim (`rgba(10, 8, 26, 0.72)`) + centered chamfered card (`PAUSED`).
  - Compact run stats (`SCORE / COINS / DIST`), action stack (`RESUME`, `RESTART`, `AUDIO ON/OFF`, `QUIT`), keycap cheat-sheet strip (`A/D · ←/→`, `W/↑/SPACE`, `S/↓`).
- **Game Over / Settlement Modal**:
  - Dramatic skewed header (`CRASHED` / `NEW RECORD!` in gold).
  - Hero metric row: big `SCORE`, `COINS`, `DIST (m)`, `BEST`.
  - Inline **Arcade Callsign Input** (max 8 chars, default `RUNNER`) shown immediately when score enters Top 8.
  - Compact **Top 8 Local Leaderboard** (highlighting the just-finished run + themed cyber AI rival badges `AI`).
  - Instant **`RUN AGAIN`** primary CTA (`R / SPACE`, `< 0.5s` reset) + quick character swap pill row.

## 5. Accessibility & Motion

- All buttons meet `>= 44×44px` tap targets on touch devices.
- All interactive elements show crisp `:focus-visible` cyan outlines.
- `prefers-reduced-motion: reduce`: disables screen shake, glitch skew, and scanline flicker while keeping gameplay and HUD legible.
- Mobile safe areas respected via `env(safe-area-inset-*)`.
