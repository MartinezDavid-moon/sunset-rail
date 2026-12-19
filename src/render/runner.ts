import type { CharacterDef } from '../data/characters.ts';
import type { AfterimageEntity } from '../engine/game.ts';
import type { PlayerState } from '../engine/physics.ts';
import { PLAYER_Z, projectWorld, type ViewportMetrics } from '../engine/projection.ts';

/**
 * Draws a Tier-2 procedural articulated cyber runner with distinct silhouette,
 * helmet/visor style, lean/bank tilt, squash & stretch, slide pose, and magnet aura.
 */
export function drawRunnerAfterimage(
  ctx: CanvasRenderingContext2D,
  metrics: ViewportMetrics,
  after: AfterimageEntity,
  char: CharacterDef
): void {
  if (!after.active) return;
  const alpha = (after.life / after.maxLife) * 0.38;
  ctx.save();
  ctx.globalAlpha = alpha;
  drawRunnerBody(
    ctx,
    metrics,
    after.laneX,
    after.y,
    after.tilt,
    after.squashX,
    after.squashY,
    after.isSliding,
    0,
    char,
    true
  );
  ctx.restore();
}

export function drawRunner(
  ctx: CanvasRenderingContext2D,
  metrics: ViewportMetrics,
  player: PlayerState,
  char: CharacterDef,
  time: number
): void {
  const groundP = projectWorld(metrics, player.laneX, 0, PLAYER_Z);
  if (!groundP.visible) return;

  // Dynamic ground contact shadow (shrinks as runner jumps higher)
  const heightFactor = Math.max(0.32, 1 - player.y * 0.22);
  ctx.fillStyle = 'rgba(0, 0, 0, 0.52)';
  ctx.beginPath();
  ctx.ellipse(
    groundP.x,
    groundP.y + 4,
    34 * groundP.scale * heightFactor,
    10 * groundP.scale * heightFactor,
    0,
    0,
    Math.PI * 2
  );
  ctx.fill();

  // Landing shockwave ring
  if (player.landingRingTimer > 0) {
    const t = 1 - player.landingRingTimer / 0.28;
    ctx.save();
    ctx.strokeStyle = char.secondary;
    ctx.globalAlpha = (1 - t) * 0.85;
    ctx.lineWidth = 3 * groundP.scale;
    ctx.beginPath();
    ctx.ellipse(
      groundP.x,
      groundP.y + 2,
      (28 + t * 72) * groundP.scale,
      (9 + t * 22) * groundP.scale,
      0,
      0,
      Math.PI * 2
    );
    ctx.stroke();
    ctx.restore();
  }

  // Magnet pulsing aura around player
  if (player.magnetTimer > 0) {
    const bodyP = projectWorld(metrics, player.laneX, player.y + 0.95, PLAYER_Z);
    const pulse = 1 + 0.14 * Math.sin(time * 12);
    ctx.save();
    ctx.strokeStyle = '#00f0ff';
    ctx.shadowColor = '#00f0ff';
    ctx.shadowBlur = 14;
    ctx.globalAlpha = 0.65;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(bodyP.x, bodyP.y, 58 * bodyP.scale * pulse, 0, Math.PI * 2);
    ctx.stroke();
    ctx.globalAlpha = 0.22;
    ctx.beginPath();
    ctx.arc(bodyP.x, bodyP.y, 82 * bodyP.scale * (2 - pulse), 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  const isSliding = player.slideTimer > 0 && player.y <= 0.12;
  drawRunnerBody(
    ctx,
    metrics,
    player.laneX,
    player.y,
    player.tilt,
    player.squashX,
    player.squashY,
    isSliding,
    player.runPhase,
    char,
    false
  );
}

function drawRunnerBody(
  ctx: CanvasRenderingContext2D,
  metrics: ViewportMetrics,
  laneX: number,
  y: number,
  tilt: number,
  squashX: number,
  squashY: number,
  isSliding: boolean,
  runPhase: number,
  char: CharacterDef,
  silhouetteOnly: boolean
): void {
  const foot = projectWorld(metrics, laneX, y, PLAYER_Z);
  if (!foot.visible) return;

  const s = foot.scale * 1.15;
  const stride = Math.sin(runPhase);
  const strideOpp = Math.sin(runPhase + Math.PI);
  const bob = isSliding ? 0 : Math.abs(Math.cos(runPhase)) * 5 * s;

  ctx.save();
  ctx.translate(foot.x, foot.y - bob);
  ctx.rotate(tilt * 0.26);
  ctx.scale(squashX, squashY);

  if (silhouetteOnly) {
    ctx.fillStyle = char.secondary;
    ctx.beginPath();
    if (isSliding) {
      ctx.ellipse(0, -18 * s, 32 * s, 18 * s, 0, 0, Math.PI * 2);
    } else {
      ctx.roundRect(-18 * s, -96 * s, 36 * s, 82 * s, 14 * s);
    }
    ctx.fill();
    ctx.restore();
    return;
  }

  // Slight forward dynamic glow
  ctx.shadowColor = char.glow;
  ctx.shadowBlur = 12 * s;

  if (isSliding) {
    // Low cyber slide pose
    ctx.save();
    ctx.rotate(-0.12);
    // Trailing leg
    drawLimb(ctx, -22 * s, -10 * s, 26 * s, -6 * s, 11 * s, char.suitDark, char.secondary);
    // Torso tucked low
    ctx.fillStyle = char.suitDark;
    ctx.strokeStyle = char.primary;
    ctx.lineWidth = 2.6 * s;
    ctx.beginPath();
    ctx.roundRect(-24 * s, -36 * s, 48 * s, 28 * s, 10 * s);
    ctx.fill();
    ctx.stroke();
    // Accent spine stripe
    ctx.fillStyle = char.secondary;
    ctx.fillRect(-5 * s, -34 * s, 10 * s, 20 * s);
    // Head tucked forward
    drawHelmet(ctx, 0, -48 * s, 16 * s, char);
    ctx.restore();
    ctx.restore();
    return;
  }

  // Standing / Jumping articulated rig
  const hipY = -36 * s;
  const shoulderY = -74 * s;
  const headY = -95 * s;

  // Back/left leg & right leg alternating stride
  const legLiftA = Math.max(0, stride) * 14 * s;
  const legLiftB = Math.max(0, strideOpp) * 14 * s;
  drawLimb(ctx, -10 * s, hipY, -13 * s + stride * 4 * s, -4 * s - legLiftA, 10.5 * s, char.suitDark, char.secondary);
  drawLimb(ctx, 10 * s, hipY, 13 * s + strideOpp * 4 * s, -4 * s - legLiftB, 10.5 * s, char.suitDark, char.primary);

  // Arms pumping
  const armSwingA = strideOpp * 10 * s;
  const armSwingB = stride * 10 * s;
  drawLimb(ctx, -20 * s, shoulderY + 4 * s, -27 * s, hipY + 4 * s + armSwingA, 8 * s, char.suitDark, char.primary);
  drawLimb(ctx, 20 * s, shoulderY + 4 * s, 27 * s, hipY + 4 * s + armSwingB, 8 * s, char.suitDark, char.secondary);

  // Distinct character back accessories
  if (char.helmet === 'mecha') {
    // Broad shoulder thrusters & floating halo
    ctx.fillStyle = char.primary;
    ctx.fillRect(-29 * s, shoulderY - 6 * s, 12 * s, 24 * s);
    ctx.fillRect(17 * s, shoulderY - 6 * s, 12 * s, 24 * s);
    ctx.strokeStyle = char.secondary;
    ctx.lineWidth = 2.5 * s;
    ctx.beginPath();
    ctx.ellipse(0, headY - 14 * s, 24 * s, 5.5 * s, 0, 0, Math.PI * 2);
    ctx.stroke();
  } else if (char.helmet === 'blade') {
    // Sharp shoulder neon fins
    ctx.fillStyle = char.primary;
    ctx.beginPath();
    ctx.moveTo(-16 * s, shoulderY);
    ctx.lineTo(-34 * s, shoulderY - 18 * s);
    ctx.lineTo(-22 * s, shoulderY + 12 * s);
    ctx.closePath();
    ctx.moveTo(16 * s, shoulderY);
    ctx.lineTo(34 * s, shoulderY - 18 * s);
    ctx.lineTo(22 * s, shoulderY + 12 * s);
    ctx.closePath();
    ctx.fill();
  } else if (char.helmet === 'goggles') {
    // Flowing sunset scarf ribbon
    ctx.fillStyle = char.secondary;
    const wave = Math.sin(runPhase * 1.3) * 8 * s;
    ctx.beginPath();
    ctx.moveTo(-6 * s, shoulderY + 2 * s);
    ctx.quadraticCurveTo(-18 * s + wave, shoulderY + 20 * s, -12 * s - wave, shoulderY + 44 * s);
    ctx.lineTo(-2 * s - wave, shoulderY + 42 * s);
    ctx.quadraticCurveTo(-6 * s + wave, shoulderY + 20 * s, 6 * s, shoulderY + 2 * s);
    ctx.closePath();
    ctx.fill();
  }

  // Torso jacket (back-facing hero silhouette)
  ctx.fillStyle = char.suitDark;
  ctx.strokeStyle = char.primary;
  ctx.lineWidth = 2.5 * s;
  ctx.beginPath();
  ctx.moveTo(-21 * s, shoulderY);
  ctx.lineTo(21 * s, shoulderY);
  ctx.lineTo(14 * s, hipY + 2 * s);
  ctx.lineTo(-14 * s, hipY + 2 * s);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Glowing cyber backpack / spine core
  ctx.fillStyle = char.secondary;
  ctx.beginPath();
  ctx.roundRect(-7 * s, shoulderY + 8 * s, 14 * s, 22 * s, 4 * s);
  ctx.fill();
  ctx.fillStyle = '#0f0f23';
  ctx.fillRect(-3 * s, shoulderY + 13 * s, 6 * s, 12 * s);

  // Helmet / Head
  drawHelmet(ctx, 0, headY, 17 * s, char);

  ctx.restore();
}

function drawLimb(
  ctx: CanvasRenderingContext2D,
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  width: number,
  fill: string,
  trim: string
): void {
  ctx.lineCap = 'round';
  ctx.strokeStyle = fill;
  ctx.lineWidth = width;
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2, y2);
  ctx.stroke();

  ctx.strokeStyle = trim;
  ctx.lineWidth = Math.max(1.8, width * 0.28);
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2, y2);
  ctx.stroke();
}

function drawHelmet(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  r: number,
  char: CharacterDef
): void {
  ctx.save();
  ctx.translate(x, y);

  ctx.fillStyle = char.suitDark;
  ctx.strokeStyle = char.primary;
  ctx.lineWidth = Math.max(1.6, r * 0.16);
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Helmet crown / accessory detail per character
  if (char.helmet === 'cat_antenna') {
    ctx.fillStyle = char.primary;
    ctx.beginPath();
    ctx.moveTo(-r * 0.72, -r * 0.5);
    ctx.lineTo(-r * 0.92, -r * 1.45);
    ctx.lineTo(-r * 0.18, -r * 0.92);
    ctx.closePath();
    ctx.moveTo(r * 0.72, -r * 0.5);
    ctx.lineTo(r * 0.92, -r * 1.45);
    ctx.lineTo(r * 0.18, -r * 0.92);
    ctx.closePath();
    ctx.fill();
  } else if (char.helmet === 'goggles') {
    ctx.fillStyle = char.visor;
    ctx.fillRect(-r * 0.92, -r * 0.25, r * 1.84, r * 0.36);
  } else if (char.helmet === 'blade') {
    ctx.fillStyle = char.secondary;
    ctx.beginPath();
    ctx.moveTo(0, -r * 1.38);
    ctx.lineTo(r * 0.34, -r * 0.55);
    ctx.lineTo(-r * 0.34, -r * 0.55);
    ctx.closePath();
    ctx.fill();
  } else if (char.helmet === 'mecha') {
    ctx.strokeStyle = char.secondary;
    ctx.lineWidth = Math.max(1.5, r * 0.18);
    ctx.beginPath();
    ctx.moveTo(-r * 0.85, -r * 0.3);
    ctx.lineTo(0, -r * 0.85);
    ctx.lineTo(r * 0.85, -r * 0.3);
    ctx.stroke();
  }

  // Glowing rear helmet chevron strip
  ctx.fillStyle = char.visor;
  ctx.beginPath();
  ctx.roundRect(-r * 0.55, -r * 0.12, r * 1.1, r * 0.26, r * 0.12);
  ctx.fill();

  ctx.restore();
}
