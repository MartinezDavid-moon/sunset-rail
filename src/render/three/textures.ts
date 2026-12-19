import * as THREE from 'three';

function createCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;
  return [canvas, ctx];
}

/**
 * Generates a stylized low-poly building facade texture with windows, shutters,
 * trim cornices, and subtle plaster color variation (Subway Surfers street feel).
 */
export function createBuildingFacadeTexture(
  wallColor: string,
  trimColor: string,
  windowColor: string,
  accentColor: string,
  rows: number,
  cols: number
): THREE.CanvasTexture {
  const [canvas, ctx] = createCanvas(256, 512);

  // Base plaster wall
  ctx.fillStyle = wallColor;
  ctx.fillRect(0, 0, 256, 512);

  // Subtle vertical sunlight shading
  const grad = ctx.createLinearGradient(0, 0, 0, 512);
  grad.addColorStop(0, 'rgba(255, 245, 220, 0.14)');
  grad.addColorStop(0.75, 'rgba(0, 0, 0, 0)');
  grad.addColorStop(1, 'rgba(20, 12, 36, 0.28)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 512);

  // Horizontal decorative bands
  ctx.fillStyle = trimColor;
  ctx.fillRect(0, 0, 256, 18);
  ctx.fillRect(0, 386, 256, 12);

  // Ground-floor storefront / arch band
  ctx.fillStyle = 'rgba(22, 16, 40, 0.22)';
  ctx.fillRect(0, 398, 256, 114);

  // Windows grid
  const padX = 22;
  const usableW = 256 - padX * 2;
  const cellW = usableW / cols;
  const cellH = 340 / rows;

  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const wx = padX + c * cellW + cellW * 0.16;
      const wy = 34 + r * cellH + cellH * 0.18;
      const ww = cellW * 0.68;
      const wh = cellH * 0.64;

      // Window frame
      ctx.fillStyle = trimColor;
      ctx.fillRect(wx - 4, wy - 4, ww + 8, wh + 8);

      // Glass pane (occasional warm lit window)
      const isLit = (r * 7 + c * 13) % 5 === 0;
      ctx.fillStyle = isLit ? '#ffd87a' : windowColor;
      ctx.fillRect(wx, wy, ww, wh);

      // Diagonal glass specular sheen
      ctx.fillStyle = 'rgba(255, 255, 255, 0.22)';
      ctx.beginPath();
      ctx.moveTo(wx, wy + wh * 0.65);
      ctx.lineTo(wx + ww * 0.72, wy);
      ctx.lineTo(wx + ww, wy);
      ctx.lineTo(wx, wy + wh);
      ctx.closePath();
      ctx.fill();

      // Window sill
      ctx.fillStyle = accentColor;
      ctx.fillRect(wx - 6, wy + wh + 2, ww + 12, 6);
    }
  }

  // Ground storefront awning + doorway
  const doorW = 68;
  ctx.fillStyle = '#201a35';
  ctx.fillRect(36, 424, doorW, 88);
  ctx.fillStyle = '#38c7d8';
  ctx.fillRect(42, 430, doorW - 12, 44);

  // Shop window on right
  ctx.fillStyle = '#241b3d';
  ctx.fillRect(132, 428, 92, 54);
  ctx.fillStyle = '#ffd166';
  ctx.globalAlpha = 0.7;
  ctx.fillRect(138, 434, 80, 42);
  ctx.globalAlpha = 1;

  // Striped awning
  const stripeW = 24;
  for (let x = 20; x < 236; x += stripeW) {
    ctx.fillStyle = Math.floor(x / stripeW) % 2 === 0 ? accentColor : '#fff4e0';
    ctx.fillRect(x, 398, stripeW, 24);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

/**
 * Generates repeating subway gravel ballast + wooden/concrete sleepers + subtle sheen.
 */
export function createTrackBedTexture(): THREE.CanvasTexture {
  const [canvas, ctx] = createCanvas(512, 512);

  // Warm slate gravel base
  ctx.fillStyle = '#4e4866';
  ctx.fillRect(0, 0, 512, 512);

  // Gravel speckles
  for (let i = 0; i < 1800; i++) {
    const gx = (i * 97.1) % 512;
    const gy = (i * 193.7) % 512;
    ctx.fillStyle = i % 3 === 0 ? 'rgba(255,255,255,0.08)' : 'rgba(20,14,36,0.18)';
    ctx.fillRect(gx, gy, 3, 3);
  }

  // Three lanes of sleepers (ties)
  const laneCenters = [96, 256, 416];
  for (let y = 0; y < 512; y += 64) {
    for (const cx of laneCenters) {
      // Tie shadow
      ctx.fillStyle = 'rgba(15, 10, 28, 0.45)';
      ctx.fillRect(cx - 58, y + 18, 116, 18);
      // Timber sleeper
      ctx.fillStyle = '#6b4c3b';
      ctx.fillRect(cx - 56, y + 12, 112, 16);
      // Highlight bevel
      ctx.fillStyle = 'rgba(255, 224, 190, 0.14)';
      ctx.fillRect(cx - 56, y + 12, 112, 4);
    }
  }

  // Subtle metallic steel rails per lane
  for (const cx of laneCenters) {
    for (const off of [-34, 34]) {
      ctx.fillStyle = '#2d2942';
      ctx.fillRect(cx + off - 5, 0, 10, 512);
      ctx.fillStyle = '#9aa8c7';
      ctx.fillRect(cx + off - 3, 0, 6, 512);
      ctx.fillStyle = '#e6eefc';
      ctx.fillRect(cx + off - 1, 0, 2, 512);
    }
  }

  // Curb lane divider stripes
  ctx.fillStyle = 'rgba(255, 209, 102, 0.28)';
  ctx.fillRect(174, 0, 4, 512);
  ctx.fillRect(334, 0, 4, 512);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.ClampToEdgeWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(1, 16);
  tex.anisotropy = 8;
  return tex;
}

/**
 * Generates hazard chevron stripe texture for low jumpable barriers.
 */
export function createHazardStripeTexture(): THREE.CanvasTexture {
  const [canvas, ctx] = createCanvas(256, 96);
  ctx.fillStyle = '#ff2d55';
  ctx.fillRect(0, 0, 256, 96);
  ctx.fillStyle = '#fff5e4';
  const step = 36;
  for (let x = -96; x < 352; x += step * 2) {
    ctx.beginPath();
    ctx.moveTo(x, 96);
    ctx.lineTo(x + step, 96);
    ctx.lineTo(x + step + 48, 0);
    ctx.lineTo(x + 48, 0);
    ctx.closePath();
    ctx.fill();
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Generates a vibrant street-runner overhead sign texture with downward chevrons.
 */
export function createOverheadGateTexture(): THREE.CanvasTexture {
  const [canvas, ctx] = createCanvas(256, 128);
  ctx.fillStyle = '#1b264f';
  ctx.fillRect(0, 0, 256, 128);

  // Outer yellow/cyan border
  ctx.strokeStyle = '#ffd166';
  ctx.lineWidth = 10;
  ctx.strokeRect(5, 5, 246, 118);

  // Bold downward chevron arrows
  ctx.strokeStyle = '#00f0ff';
  ctx.lineWidth = 14;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  for (const cx of [76, 128, 180]) {
    ctx.beginPath();
    ctx.moveTo(cx - 20, 34);
    ctx.lineTo(cx, 62);
    ctx.lineTo(cx + 20, 34);
    ctx.moveTo(cx - 20, 68);
    ctx.lineTo(cx, 96);
    ctx.lineTo(cx + 20, 68);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Generates a stylized street-graffiti / tram side texture with windows & stripe.
 */
export function createTrainSideTexture(primary: string, stripe: string): THREE.CanvasTexture {
  const [canvas, ctx] = createCanvas(512, 160);
  ctx.fillStyle = primary;
  ctx.fillRect(0, 0, 512, 160);

  // Cream lower band
  ctx.fillStyle = '#f4efe6';
  ctx.fillRect(0, 92, 512, 46);

  // Accent racing stripe
  ctx.fillStyle = stripe;
  ctx.fillRect(0, 124, 512, 18);

  // Passenger windows
  for (let x = 26; x < 480; x += 78) {
    ctx.fillStyle = '#182436';
    ctx.fillRect(x, 22, 60, 56);
    ctx.fillStyle = '#38d3e8';
    ctx.fillRect(x + 4, 26, 52, 48);
    ctx.fillStyle = 'rgba(255,255,255,0.28)';
    ctx.beginPath();
    ctx.moveTo(x + 4, 54);
    ctx.lineTo(x + 34, 26);
    ctx.lineTo(x + 46, 26);
    ctx.lineTo(x + 12, 74);
    ctx.closePath();
    ctx.fill();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}
