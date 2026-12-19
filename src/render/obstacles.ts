import type { CoinEntity, MagnetEntity, ObstacleEntity } from '../engine/physics.ts';
import { projectWorld, type ViewportMetrics } from '../engine/projection.ts';

export function drawObstacle(
  ctx: CanvasRenderingContext2D,
  metrics: ViewportMetrics,
  obs: ObstacleEntity,
  time: number
): void {
  if (!obs.active) return;

  if (obs.kind === 'low_barrier') {
    drawLowBarrier(ctx, metrics, obs);
  } else if (obs.kind === 'high_gate') {
    drawHighGate(ctx, metrics, obs, time);
  } else {
    drawTrain(ctx, metrics, obs, time);
  }
}

function drawLowBarrier(
  ctx: CanvasRenderingContext2D,
  metrics: ViewportMetrics,
  obs: ObstacleEntity
): void {
  const halfW = obs.width * 0.48;
  const bl = projectWorld(metrics, obs.lane - halfW, 0, obs.z);
  const br = projectWorld(metrics, obs.lane + halfW, 0, obs.z);
  const tl = projectWorld(metrics, obs.lane - halfW, obs.height, obs.z);
  const tr = projectWorld(metrics, obs.lane + halfW, obs.height, obs.z);
  if (!bl.visible) return;

  const w = br.x - bl.x;
  const h = bl.y - tl.y;

  // Ground shadow
  ctx.fillStyle = 'rgba(0, 0, 0, 0.45)';
  ctx.fillRect(bl.x - w * 0.05, bl.y - h * 0.08, w * 1.1, Math.max(4, h * 0.22));

  // Side support legs
  ctx.fillStyle = '#2b184a';
  const legW = Math.max(3, w * 0.12);
  ctx.fillRect(tl.x + w * 0.06, tl.y, legW, h);
  ctx.fillRect(tr.x - w * 0.06 - legW, tr.y, legW, h);

  // Main barrier board
  const boardTop = tl.y;
  const boardH = h * 0.62;
  ctx.save();
  ctx.fillStyle = '#1b0e2e';
  ctx.strokeStyle = '#ff2d95';
  ctx.shadowColor = '#ff2d95';
  ctx.shadowBlur = 10 * bl.scale;
  ctx.lineWidth = Math.max(1.5, 3 * bl.scale);
  ctx.fillRect(tl.x, boardTop, w, boardH);

  // Diagonal neon amber/magenta hazard stripes
  ctx.beginPath();
  ctx.rect(tl.x, boardTop, w, boardH);
  ctx.clip();
  ctx.fillStyle = '#ff9e2c';
  const stripeW = Math.max(4, w * 0.14);
  for (let x = tl.x - boardH; x < tr.x + boardH; x += stripeW * 2) {
    ctx.beginPath();
    ctx.moveTo(x, boardTop + boardH);
    ctx.lineTo(x + stripeW, boardTop + boardH);
    ctx.lineTo(x + stripeW + boardH * 0.5, boardTop);
    ctx.lineTo(x + boardH * 0.5, boardTop);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();

  // Crisp glowing top trim
  ctx.strokeStyle = '#ff2d95';
  ctx.lineWidth = Math.max(1.5, 3.2 * bl.scale);
  ctx.strokeRect(tl.x, boardTop, w, boardH);
}

function drawHighGate(
  ctx: CanvasRenderingContext2D,
  metrics: ViewportMetrics,
  obs: ObstacleEntity,
  time: number
): void {
  const halfW = obs.width * 0.5;
  const bl = projectWorld(metrics, obs.lane - halfW, 0, obs.z);
  const br = projectWorld(metrics, obs.lane + halfW, 0, obs.z);
  const gateBotL = projectWorld(metrics, obs.lane - halfW, 1.08, obs.z);
  const gateTopL = projectWorld(metrics, obs.lane - halfW, 2.7, obs.z);
  const gateTopR = projectWorld(metrics, obs.lane + halfW, 2.7, obs.z);
  if (!bl.visible) return;

  const w = br.x - bl.x;
  const postW = Math.max(3, w * 0.11);
  const panelH = gateBotL.y - gateTopL.y;

  // Vertical support pylons
  ctx.fillStyle = '#181035';
  ctx.strokeStyle = '#00f0ff';
  ctx.lineWidth = Math.max(1, 2 * bl.scale);
  ctx.fillRect(gateTopL.x, gateTopL.y, postW, bl.y - gateTopL.y);
  ctx.strokeRect(gateTopL.x, gateTopL.y, postW, bl.y - gateTopL.y);
  ctx.fillRect(gateTopR.x - postW, gateTopR.y, postW, br.y - gateTopR.y);
  ctx.strokeRect(gateTopR.x - postW, gateTopR.y, postW, br.y - gateTopR.y);

  // Overhead neon sign panel (duck under!)
  const pulse = 0.72 + 0.28 * Math.sin(time * 9 + obs.lane);
  ctx.save();
  ctx.fillStyle = '#160d31';
  ctx.strokeStyle = '#00f0ff';
  ctx.shadowColor = '#00f0ff';
  ctx.shadowBlur = 12 * bl.scale;
  ctx.lineWidth = Math.max(1.5, 3 * bl.scale);
  ctx.fillRect(gateTopL.x, gateTopL.y, w, panelH);
  ctx.strokeRect(gateTopL.x, gateTopL.y, w, panelH);

  // Downward chevron arrows signaling "SLIDE"
  ctx.strokeStyle = `rgba(255, 209, 102, ${pulse})`;
  ctx.lineWidth = Math.max(1.5, 3.2 * bl.scale);
  const cx = (gateTopL.x + gateTopR.x) * 0.5;
  const chevW = w * 0.22;
  const chevY = gateTopL.y + panelH * 0.52;
  ctx.beginPath();
  ctx.moveTo(cx - chevW, chevY - panelH * 0.2);
  ctx.lineTo(cx, chevY + panelH * 0.08);
  ctx.lineTo(cx + chevW, chevY - panelH * 0.2);
  ctx.moveTo(cx - chevW * 0.75, chevY + panelH * 0.06);
  ctx.lineTo(cx, chevY + panelH * 0.32);
  ctx.lineTo(cx + chevW * 0.75, chevY + panelH * 0.06);
  ctx.stroke();

  // Bottom warning laser strip
  ctx.strokeStyle = '#ff2d95';
  ctx.lineWidth = Math.max(2, 4 * bl.scale);
  ctx.beginPath();
  ctx.moveTo(gateTopL.x, gateBotL.y);
  ctx.lineTo(gateTopR.x, gateBotL.y);
  ctx.stroke();
  ctx.restore();
}

function drawTrain(
  ctx: CanvasRenderingContext2D,
  metrics: ViewportMetrics,
  obs: ObstacleEntity,
  time: number
): void {
  const halfW = obs.width * 0.49;
  const frontZ = Math.max(0.2, obs.z);
  const backZ = obs.z + obs.length;

  const fBL = projectWorld(metrics, obs.lane - halfW, 0, frontZ);
  const fBR = projectWorld(metrics, obs.lane + halfW, 0, frontZ);
  const fTL = projectWorld(metrics, obs.lane - halfW, obs.height, frontZ);
  const fTR = projectWorld(metrics, obs.lane + halfW, obs.height, frontZ);

  const bTL = projectWorld(metrics, obs.lane - halfW, obs.height, backZ);
  const bTR = projectWorld(metrics, obs.lane + halfW, obs.height, backZ);
  const bBL = projectWorld(metrics, obs.lane - halfW, 0, backZ);
  const bBR = projectWorld(metrics, obs.lane + halfW, 0, backZ);
  if (!fBL.visible) return;

  // Train roof (far → near)
  const roofGrad = ctx.createLinearGradient(0, bTL.y, 0, fTL.y);
  roofGrad.addColorStop(0, '#2a1857');
  roofGrad.addColorStop(1, '#4c2685');
  ctx.fillStyle = roofGrad;
  ctx.beginPath();
  ctx.moveTo(bTL.x, bTL.y);
  ctx.lineTo(bTR.x, bTR.y);
  ctx.lineTo(fTR.x, fTR.y);
  ctx.lineTo(fTL.x, fTL.y);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = 'rgba(0, 240, 255, 0.55)';
  ctx.lineWidth = Math.max(1, 1.8 * fBL.scale);
  ctx.stroke();

  // Visible side wall depending on lane relative to center
  if (obs.lane <= 0) {
    // Draw right side face
    ctx.fillStyle = '#1b0f3b';
    ctx.beginPath();
    ctx.moveTo(fTR.x, fTR.y);
    ctx.lineTo(bTR.x, bTR.y);
    ctx.lineTo(bBR.x, bBR.y);
    ctx.lineTo(fBR.x, fBR.y);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = 'rgba(255, 45, 149, 0.45)';
    ctx.stroke();
  }
  if (obs.lane >= 0) {
    // Draw left side face
    ctx.fillStyle = '#1b0f3b';
    ctx.beginPath();
    ctx.moveTo(fTL.x, fTL.y);
    ctx.lineTo(bTL.x, bTL.y);
    ctx.lineTo(bBL.x, bBL.y);
    ctx.lineTo(fBL.x, fBL.y);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = 'rgba(255, 45, 149, 0.45)';
    ctx.stroke();
  }

  // Front train face
  const w = fBR.x - fBL.x;
  const h = fBL.y - fTL.y;
  const bodyGrad = ctx.createLinearGradient(0, fTL.y, 0, fBL.y);
  bodyGrad.addColorStop(0, '#3a1d70');
  bodyGrad.addColorStop(0.55, '#1f1042');
  bodyGrad.addColorStop(1, '#120a2b');
  ctx.fillStyle = bodyGrad;
  ctx.fillRect(fTL.x, fTL.y, w, h);

  ctx.strokeStyle = '#ff2d95';
  ctx.lineWidth = Math.max(1.5, 3 * fBL.scale);
  ctx.strokeRect(fTL.x, fTL.y, w, h);

  // Windshield visor
  ctx.fillStyle = '#071429';
  ctx.fillRect(fTL.x + w * 0.12, fTL.y + h * 0.16, w * 0.76, h * 0.28);
  ctx.strokeStyle = '#00f0ff';
  ctx.lineWidth = Math.max(1, 2 * fBL.scale);
  ctx.strokeRect(fTL.x + w * 0.12, fTL.y + h * 0.16, w * 0.76, h * 0.28);

  // Neon racing stripe
  ctx.fillStyle = '#ff2d95';
  ctx.fillRect(fTL.x + w * 0.04, fTL.y + h * 0.56, w * 0.92, Math.max(2, h * 0.065));

  // Headlights with bloom
  const blink = 0.85 + 0.15 * Math.sin(time * 12);
  ctx.save();
  ctx.fillStyle = `rgba(255, 224, 130, ${blink})`;
  ctx.shadowColor = '#ffd166';
  ctx.shadowBlur = 14 * fBL.scale;
  const lightR = Math.max(2.5, w * 0.11);
  const ly = fTL.y + h * 0.76;
  ctx.beginPath();
  ctx.arc(fTL.x + w * 0.24, ly, lightR, 0, Math.PI * 2);
  ctx.arc(fTL.x + w * 0.76, ly, lightR, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

export function drawCoin(
  ctx: CanvasRenderingContext2D,
  metrics: ViewportMetrics,
  coin: CoinEntity
): void {
  if (!coin.active) return;
  const bobY = coin.y + Math.sin(coin.phase) * 0.12;
  const p = projectWorld(metrics, coin.laneX, bobY, coin.z);
  const g = projectWorld(metrics, coin.laneX, 0, coin.z);
  if (!p.visible) return;

  const radius = Math.max(3, 28 * p.scale);
  const spinX = Math.max(0.28, Math.abs(Math.cos(coin.phase * 0.9)));

  // Soft ground reflection
  ctx.fillStyle = 'rgba(255, 209, 102, 0.28)';
  ctx.beginPath();
  ctx.ellipse(g.x, g.y, radius * 0.85, radius * 0.26, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.save();
  ctx.translate(p.x, p.y);
  ctx.scale(spinX, 1);
  ctx.shadowColor = '#ffd166';
  ctx.shadowBlur = coin.pulled ? 16 * p.scale : 9 * p.scale;

  ctx.fillStyle = '#ffd166';
  ctx.strokeStyle = '#ff9e2c';
  ctx.lineWidth = Math.max(1.5, 3 * p.scale);
  ctx.beginPath();
  ctx.arc(0, 0, radius, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Inner diamond glint
  ctx.fillStyle = '#fff8d6';
  ctx.beginPath();
  ctx.moveTo(0, -radius * 0.52);
  ctx.lineTo(radius * 0.36, 0);
  ctx.lineTo(0, radius * 0.52);
  ctx.lineTo(-radius * 0.36, 0);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

export function drawMagnet(
  ctx: CanvasRenderingContext2D,
  metrics: ViewportMetrics,
  mag: MagnetEntity
): void {
  if (!mag.active) return;
  const bobY = 1.05 + Math.sin(mag.phase) * 0.2;
  const p = projectWorld(metrics, mag.lane, bobY, mag.z);
  const g = projectWorld(metrics, mag.lane, 0, mag.z);
  if (!p.visible) return;

  const r = Math.max(6, 44 * p.scale);

  // Pulsing cyan ground ring
  ctx.strokeStyle = 'rgba(0, 240, 255, 0.65)';
  ctx.lineWidth = Math.max(1.5, 3 * p.scale);
  ctx.beginPath();
  ctx.ellipse(g.x, g.y, r * (1.0 + 0.15 * Math.sin(mag.phase * 2)), r * 0.32, 0, 0, Math.PI * 2);
  ctx.stroke();

  ctx.save();
  ctx.translate(p.x, p.y);
  ctx.rotate(Math.sin(mag.phase * 0.8) * 0.25);
  ctx.shadowColor = '#00f0ff';
  ctx.shadowBlur = 16 * p.scale;

  // U-shaped cyber magnet
  ctx.lineCap = 'butt';
  ctx.strokeStyle = '#ff2d95';
  ctx.lineWidth = Math.max(4, r * 0.38);
  ctx.beginPath();
  ctx.arc(0, r * 0.08, r * 0.58, Math.PI, 0, true);
  ctx.moveTo(-r * 0.58, r * 0.08);
  ctx.lineTo(-r * 0.58, -r * 0.45);
  ctx.moveTo(r * 0.58, r * 0.08);
  ctx.lineTo(r * 0.58, -r * 0.45);
  ctx.stroke();

  // Metallic cyan poles
  ctx.fillStyle = '#00f0ff';
  ctx.fillRect(-r * 0.77, -r * 0.56, r * 0.38, r * 0.28);
  ctx.fillRect(r * 0.39, -r * 0.56, r * 0.38, r * 0.28);
  ctx.restore();
}
