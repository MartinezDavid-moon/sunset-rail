import { BASE_SPEED, MAX_SPEED, type GameSimulation } from '../engine/game.ts';
import {
  computeViewportMetrics,
  PLAYER_Z,
  projectWorld,
  type ViewportMetrics,
} from '../engine/projection.ts';
import { drawCoin, drawMagnet, drawObstacle } from './obstacles.ts';
import { drawRunner, drawRunnerAfterimage } from './runner.ts';
import { drawSynthwaveScene } from './scene.ts';

interface RenderDrawable {
  z: number;
  kind: 'obstacle' | 'coin' | 'magnet' | 'player';
  index: number;
}

export class GameRenderer {
  private readonly canvas: HTMLCanvasElement;
  private readonly ctx: CanvasRenderingContext2D;
  private metrics: ViewportMetrics = computeViewportMetrics(800, 600);
  private readonly drawList: RenderDrawable[] = [];
  private reducedMotion = false;

  constructor(canvas: HTMLCanvasElement) {
    this.canvas = canvas;
    const context = canvas.getContext('2d', { alpha: false });
    if (!context) {
      throw new Error('2D canvas context unavailable');
    }
    this.ctx = context;

    if (typeof window !== 'undefined' && window.matchMedia) {
      const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
      this.reducedMotion = mq.matches;
      mq.addEventListener?.('change', (ev) => {
        this.reducedMotion = ev.matches;
      });
    }

    this.resize();
  }

  resize(): void {
    const width = Math.max(320, window.innerWidth);
    const height = Math.max(400, window.innerHeight);
    // Cap DPR at 2 to prevent 3x fill-rate pressure on mobile devices.
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.canvas.width = Math.floor(width * dpr);
    this.canvas.height = Math.floor(height * dpr);
    this.canvas.style.width = `${width}px`;
    this.canvas.style.height = `${height}px`;
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    this.metrics = computeViewportMetrics(width, height);
  }

  render(sim: GameSimulation, beatPulse: number): void {
    const ctx = this.ctx;
    const metrics = this.metrics;

    ctx.save();
    // Screen shake on crash (disabled under prefers-reduced-motion).
    if (!this.reducedMotion && sim.shakeTimer > 0) {
      const decay = sim.shakeTimer / 0.42;
      const sx = (Math.random() - 0.5) * sim.shakeIntensity * decay * 2;
      const sy = (Math.random() - 0.5) * sim.shakeIntensity * decay * 2;
      ctx.translate(sx, sy);
    }

    const speedRatio = Math.max(0, Math.min(1, (sim.speed - BASE_SPEED) / (MAX_SPEED - BASE_SPEED)));
    drawSynthwaveScene(
      ctx,
      metrics,
      sim.worldScroll,
      sim.elapsedTime,
      this.reducedMotion ? 0 : beatPulse,
      this.reducedMotion ? 0 : speedRatio
    );

    // Build z-sorted draw list (reuses single array, zero per-entity closure allocation).
    this.drawList.length = 0;

    sim.obstacles.forEachActive((obs, index) => {
      this.drawList.push({ z: obs.z, kind: 'obstacle', index });
    });
    sim.coinsPool.forEachActive((coin, index) => {
      this.drawList.push({ z: coin.z, kind: 'coin', index });
    });
    sim.magnets.forEachActive((mag, index) => {
      this.drawList.push({ z: mag.z, kind: 'magnet', index });
    });
    this.drawList.push({ z: PLAYER_Z, kind: 'player', index: 0 });

    // Painter's algorithm: far → near.
    this.drawList.sort((a, b) => b.z - a.z);

    // Draw magnet electric arcs behind pulled coins.
    if (sim.player.magnetTimer > 0) {
      const pPos = projectWorld(metrics, sim.player.laneX, sim.player.y + 0.95, PLAYER_Z);
      ctx.save();
      ctx.strokeStyle = 'rgba(0, 240, 255, 0.75)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      sim.coinsPool.forEachActive((coin) => {
        if (!coin.pulled) return;
        const cPos = projectWorld(metrics, coin.laneX, coin.y, coin.z);
        if (!cPos.visible) return;
        const midX = (pPos.x + cPos.x) * 0.5 + Math.sin(sim.elapsedTime * 35 + coin.z) * 14;
        const midY = (pPos.y + cPos.y) * 0.5 - 12;
        ctx.moveTo(pPos.x, pPos.y);
        ctx.quadraticCurveTo(midX, midY, cPos.x, cPos.y);
      });
      ctx.stroke();
      ctx.restore();
    }

    for (let i = 0; i < this.drawList.length; i++) {
      const entry = this.drawList[i];
      if (entry.kind === 'obstacle') {
        drawObstacle(ctx, metrics, sim.obstacles.items[entry.index], sim.elapsedTime);
      } else if (entry.kind === 'coin') {
        drawCoin(ctx, metrics, sim.coinsPool.items[entry.index]);
      } else if (entry.kind === 'magnet') {
        drawMagnet(ctx, metrics, sim.magnets.items[entry.index]);
      } else {
        sim.afterimages.forEachActive((after) => {
          drawRunnerAfterimage(ctx, metrics, after, sim.character);
        });
        drawRunner(ctx, metrics, sim.player, sim.character, sim.elapsedTime);
      }
    }

    // Particles
    sim.particles.forEachActive((pt) => {
      const p = projectWorld(metrics, pt.laneX, pt.y, pt.z);
      if (!p.visible) return;
      const alpha = Math.max(0, pt.life / pt.maxLife);
      const sz = Math.max(1.8, pt.size * p.scale * 1.45);
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.fillStyle = pt.color;
      if (pt.shape === 'diamond') {
        ctx.translate(p.x, p.y);
        ctx.rotate(Math.PI * 0.25);
        ctx.fillRect(-sz * 0.65, -sz * 0.65, sz * 1.3, sz * 1.3);
      } else if (pt.shape === 'spark') {
        ctx.fillRect(p.x - sz * 1.2, p.y - sz * 0.35, sz * 2.4, sz * 0.7);
      } else {
        ctx.beginPath();
        ctx.arc(p.x, p.y, sz * 0.7, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    });

    // Floating score/powerup texts
    sim.floatingTexts.forEachActive((t) => {
      const p = projectWorld(metrics, t.laneX, t.y, t.z);
      if (!p.visible) return;
      const alpha = Math.max(0, t.life / t.maxLife);
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.font = '900 18px Orbitron, system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillStyle = t.color;
      ctx.shadowColor = t.color;
      ctx.shadowBlur = 10;
      ctx.fillText(t.text, p.x, p.y);
      ctx.restore();
    });

    // Crash white-magenta flash
    if (sim.shakeTimer > 0.28) {
      const flash = (sim.shakeTimer - 0.28) / 0.14;
      ctx.fillStyle = `rgba(255, 45, 149, ${Math.min(0.42, flash * 0.42)})`;
      ctx.fillRect(0, 0, metrics.width, metrics.height);
    }

    ctx.restore();
  }
}
