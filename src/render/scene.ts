import { projectWorld, trackHalfWidthAtZ, Z_FAR, type ViewportMetrics } from '../engine/projection.ts';

export function drawSynthwaveScene(
  ctx: CanvasRenderingContext2D,
  metrics: ViewportMetrics,
  scroll: number,
  time: number,
  beatPulse: number,
  speedRatio: number
): void {
  const { width, height, centerX, horizonY } = metrics;

  // 1. Sunset Synthwave Sky Gradient
  const skyGrad = ctx.createLinearGradient(0, 0, 0, horizonY);
  skyGrad.addColorStop(0, '#09071a');
  skyGrad.addColorStop(0.45, '#1d1246');
  skyGrad.addColorStop(0.76, '#6d1f6a');
  skyGrad.addColorStop(0.94, '#ff2d95');
  skyGrad.addColorStop(1, '#ff9e2c');
  ctx.fillStyle = skyGrad;
  ctx.fillRect(0, 0, width, horizonY + 2);

  // Subtle starfield in upper zenith.
  ctx.fillStyle = 'rgba(255, 255, 255, 0.72)';
  for (let i = 0; i < 36; i++) {
    const sx = ((i * 197.3) % 1) * width;
    const sy = ((i * 83.7) % 1) * horizonY * 0.62;
    const twinkle = 0.35 + 0.65 * Math.abs(Math.sin(time * 1.6 + i * 2.1));
    ctx.globalAlpha = twinkle * 0.65;
    const size = i % 5 === 0 ? 2 : 1.2;
    ctx.fillRect(sx, sy, size, size);
  }
  ctx.globalAlpha = 1;

  // 2. Retro Scanline Cutout Sun
  const sunRadius = Math.min(width, height) * (0.165 + beatPulse * 0.012);
  const sunY = horizonY - sunRadius * 0.16;

  // Outer halo glow
  const halo = ctx.createRadialGradient(centerX, sunY, sunRadius * 0.5, centerX, sunY, sunRadius * 1.9);
  halo.addColorStop(0, 'rgba(255, 158, 44, 0.42)');
  halo.addColorStop(0.45, 'rgba(255, 45, 149, 0.22)');
  halo.addColorStop(1, 'rgba(255, 45, 149, 0)');
  ctx.fillStyle = halo;
  ctx.beginPath();
  ctx.arc(centerX, sunY, sunRadius * 1.9, 0, Math.PI * 2);
  ctx.fill();

  ctx.save();
  ctx.beginPath();
  ctx.arc(centerX, sunY, sunRadius, 0, Math.PI * 2);
  ctx.clip();

  const sunGrad = ctx.createLinearGradient(0, sunY - sunRadius, 0, sunY + sunRadius);
  sunGrad.addColorStop(0, '#fff5b8');
  sunGrad.addColorStop(0.38, '#ffb347');
  sunGrad.addColorStop(0.72, '#ff2d95');
  sunGrad.addColorStop(1, '#7c1fa2');
  ctx.fillStyle = sunGrad;
  ctx.fillRect(centerX - sunRadius, sunY - sunRadius, sunRadius * 2, sunRadius * 2);

  // Horizontal scanline cutouts across the lower half of the sun.
  const stripeOffset = (scroll * 0.08) % 1;
  ctx.fillStyle = '#3c1452';
  for (let i = 0; i < 8; i++) {
    const t = i / 8;
    const y = sunY + sunRadius * (0.08 + t * 0.92 + stripeOffset * 0.04);
    const barH = Math.max(1.5, sunRadius * (0.018 + t * 0.068));
    ctx.fillRect(centerX - sunRadius - 2, y, sunRadius * 2 + 4, barH);
  }
  ctx.restore();

  // 3. Distant Synthwave Mountain Silhouettes
  drawMountainRidge(ctx, width, horizonY, '#140c30', '#ff2d95', 0.42, 0.14);
  drawMountainRidge(ctx, width, horizonY, '#0d0924', '#00f0ff', 0.25, 0.08);

  // 4. Lower Void Ground Plane
  const groundGrad = ctx.createLinearGradient(0, horizonY, 0, height);
  groundGrad.addColorStop(0, '#1e0e3d');
  groundGrad.addColorStop(0.35, '#120c2c');
  groundGrad.addColorStop(1, '#09071a');
  ctx.fillStyle = groundGrad;
  ctx.fillRect(0, horizonY, width, height - horizonY);

  // Outer Perspective Grid Lines (flanking the track)
  ctx.strokeStyle = 'rgba(255, 45, 149, 0.28)';
  ctx.lineWidth = 1;
  const gridStepZ = 7.5;
  const zOffset = scroll % gridStepZ;
  ctx.beginPath();
  for (let z = gridStepZ - zOffset; z < Z_FAR; z += gridStepZ) {
    const p = projectWorld(metrics, 0, 0, z);
    if (!p.visible) continue;
    ctx.moveTo(0, p.y);
    ctx.lineTo(width, p.y);
  }
  ctx.stroke();

  // Radiating floor perspective lines outside track
  ctx.strokeStyle = 'rgba(255, 45, 149, 0.22)';
  ctx.beginPath();
  for (let i = -6; i <= 6; i++) {
    if (Math.abs(i) < 2) continue;
    const lane = i * 1.1;
    const farP = projectWorld(metrics, lane, 0, Z_FAR);
    const nearP = projectWorld(metrics, lane, 0, 0.2);
    ctx.moveTo(farP.x, farP.y);
    ctx.lineTo(nearP.x, nearP.y);
  }
  ctx.stroke();

  // 5. Three-Lane Elevated Subway Track Bed
  const farLeft = projectWorld(metrics, -1.55, 0, Z_FAR);
  const farRight = projectWorld(metrics, 1.55, 0, Z_FAR);
  const nearLeft = projectWorld(metrics, -1.55, 0, 0);
  const nearRight = projectWorld(metrics, 1.55, 0, 0);

  const trackGrad = ctx.createLinearGradient(0, horizonY, 0, height);
  trackGrad.addColorStop(0, '#190f35');
  trackGrad.addColorStop(0.5, '#120d2a');
  trackGrad.addColorStop(1, '#0b0a1f');
  ctx.fillStyle = trackGrad;
  ctx.beginPath();
  ctx.moveTo(farLeft.x, farLeft.y);
  ctx.lineTo(farRight.x, farRight.y);
  ctx.lineTo(nearRight.x, nearRight.y);
  ctx.lineTo(nearLeft.x, nearLeft.y);
  ctx.closePath();
  ctx.fill();

  // Cross-ties (railway sleepers) scrolling rapidly for velocity feel.
  const tieStep = 4.2;
  const tieOffset = scroll % tieStep;
  for (let z = tieStep - tieOffset; z < Z_FAR; z += tieStep) {
    const pL = projectWorld(metrics, -1.48, 0, z);
    const pR = projectWorld(metrics, 1.48, 0, z);
    if (!pL.visible) continue;
    const fade = Math.max(0.08, 1 - z / Z_FAR);
    ctx.strokeStyle = `rgba(0, 240, 255, ${0.14 * fade})`;
    ctx.lineWidth = Math.max(1, 3.5 * pL.scale);
    ctx.beginPath();
    ctx.moveTo(pL.x, pL.y);
    ctx.lineTo(pR.x, pR.y);
    ctx.stroke();
  }

  // Track rails (double rails per lane)
  ctx.strokeStyle = 'rgba(0, 240, 255, 0.34)';
  for (const lane of [-1, 0, 1]) {
    for (const railOffset of [-0.28, 0.28]) {
      const f = projectWorld(metrics, lane + railOffset, 0, Z_FAR);
      const n = projectWorld(metrics, lane + railOffset, 0, 0);
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(f.x, f.y);
      ctx.lineTo(n.x, n.y);
      ctx.stroke();
    }
  }

  // Lane Divider Stripes
  ctx.strokeStyle = 'rgba(255, 45, 149, 0.65)';
  ctx.lineWidth = 2;
  for (const divider of [-0.5, 0.5]) {
    const f = projectWorld(metrics, divider, 0, Z_FAR);
    const n = projectWorld(metrics, divider, 0, 0);
    ctx.beginPath();
    ctx.moveTo(f.x, f.y);
    ctx.lineTo(n.x, n.y);
    ctx.stroke();
  }

  // Outer Glowing Cyan Track Rails
  ctx.save();
  ctx.strokeStyle = '#00f0ff';
  ctx.shadowColor = '#00f0ff';
  ctx.shadowBlur = 10 + beatPulse * 6;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(farLeft.x, farLeft.y);
  ctx.lineTo(nearLeft.x, nearLeft.y);
  ctx.moveTo(farRight.x, farRight.y);
  ctx.lineTo(nearRight.x, nearRight.y);
  ctx.stroke();
  ctx.restore();

  // 6. Horizon Glow Seam
  const seam = ctx.createLinearGradient(0, horizonY - 12, 0, horizonY + 18);
  seam.addColorStop(0, 'rgba(255, 158, 44, 0)');
  seam.addColorStop(0.5, `rgba(255, 45, 149, ${0.55 + beatPulse * 0.25})`);
  seam.addColorStop(1, 'rgba(0, 240, 255, 0)');
  ctx.fillStyle = seam;
  ctx.fillRect(0, horizonY - 12, width, 30);

  // 7. Scrolling Neon Archway Frames along Track
  const archStep = 28;
  const archOffset = scroll % archStep;
  for (let z = archStep - archOffset; z < Z_FAR; z += archStep) {
    if (z < 2) continue;
    const baseL = projectWorld(metrics, -1.78, 0, z);
    const baseR = projectWorld(metrics, 1.78, 0, z);
    const topL = projectWorld(metrics, -1.78, 4.9, z);
    const topR = projectWorld(metrics, 1.78, 4.9, z);
    if (!baseL.visible) continue;

    const fade = Math.max(0.1, 1 - z / Z_FAR);
    const lw = Math.max(1.2, 5.5 * baseL.scale);
    const isAlt = Math.floor((scroll + z) / archStep) % 2 === 0;
    const col = isAlt ? '#00f0ff' : '#ff2d95';

    ctx.save();
    ctx.globalAlpha = fade * (0.52 + beatPulse * 0.25);
    ctx.strokeStyle = col;
    ctx.shadowColor = col;
    ctx.shadowBlur = 10 * baseL.scale;
    ctx.lineWidth = lw;
    ctx.beginPath();
    ctx.moveTo(baseL.x, baseL.y);
    ctx.lineTo(topL.x, topL.y);
    ctx.lineTo(topR.x, topR.y);
    ctx.lineTo(baseR.x, baseR.y);
    ctx.stroke();

    // Small diagonal corner struts
    const strutW = Math.min(18, trackHalfWidthAtZ(metrics, z) * 0.14);
    ctx.beginPath();
    ctx.moveTo(topL.x + strutW, topL.y);
    ctx.lineTo(topL.x, topL.y + strutW * 0.9);
    ctx.moveTo(topR.x - strutW, topR.y);
    ctx.lineTo(topR.x, topR.y + strutW * 0.9);
    ctx.stroke();
    ctx.restore();
  }

  // 8. High-Speed Edge Lines
  if (speedRatio > 0.2) {
    const alpha = Math.min(0.45, (speedRatio - 0.2) * 0.55);
    ctx.strokeStyle = `rgba(0, 240, 255, ${alpha})`;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    for (let i = 0; i < 12; i++) {
      const side = i % 2 === 0 ? -1 : 1;
      const frac = ((time * (2.6 + (i % 3) * 0.6) + i * 0.37) % 1);
      const y = horizonY + (height - horizonY) * frac;
      const xStart = centerX + side * (width * (0.28 + frac * 0.28));
      const len = (24 + frac * 70) * speedRatio;
      ctx.moveTo(xStart, y);
      ctx.lineTo(xStart + side * len * 0.35, y + len * 0.72);
    }
    ctx.stroke();
  }
}

function drawMountainRidge(
  ctx: CanvasRenderingContext2D,
  width: number,
  horizonY: number,
  fill: string,
  stroke: string,
  heightFactor: number,
  peakVariance: number
): void {
  ctx.beginPath();
  ctx.moveTo(0, horizonY);
  const segments = 18;
  for (let i = 0; i <= segments; i++) {
    const t = i / segments;
    const x = t * width;
    // Dip slightly in the center so the sun remains dramatic and unobstructed.
    const centerDip = Math.abs(t - 0.5) * 1.4;
    const ridge = Math.abs(Math.sin(i * 1.7 + heightFactor * 5)) * peakVariance + 0.03;
    const y = horizonY - ridge * horizonY * (0.35 + centerDip);
    ctx.lineTo(x, y);
  }
  ctx.lineTo(width, horizonY);
  ctx.closePath();
  ctx.fillStyle = fill;
  ctx.fill();
  ctx.strokeStyle = stroke;
  ctx.globalAlpha = 0.4;
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.globalAlpha = 1;
}
