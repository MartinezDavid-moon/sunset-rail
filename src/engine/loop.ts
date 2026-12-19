export const FIXED_DT = 1 / 60;
export const MAX_FRAME_DT = 0.05;

export interface FixedLoopCallbacks {
  step: (dt: number) => void;
  render: (alpha: number) => void;
}

/**
 * Deterministic fixed-timestep accumulator loop.
 * Clamps frame delta so background tab resumes never tunnel physics.
 */
export class FixedLoop {
  private rafId: number | null = null;
  private lastTimestamp = 0;
  private accumulator = 0;
  private running = false;
  private readonly callbacks: FixedLoopCallbacks;

  constructor(callbacks: FixedLoopCallbacks) {
    this.callbacks = callbacks;
  }

  start(): void {
    if (this.running) return;
    this.running = true;
    this.lastTimestamp = 0;
    this.accumulator = 0;
    this.rafId = requestAnimationFrame(this.tick);
  }

  stop(): void {
    this.running = false;
    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
  }

  resetClock(): void {
    this.lastTimestamp = 0;
    this.accumulator = 0;
  }

  private tick = (timestamp: number): void => {
    if (!this.running) return;

    if (this.lastTimestamp === 0) {
      this.lastTimestamp = timestamp;
    }

    const rawDt = Math.max(0, (timestamp - this.lastTimestamp) / 1000);
    this.lastTimestamp = timestamp;
    this.accumulator += Math.min(rawDt, MAX_FRAME_DT);

    while (this.accumulator >= FIXED_DT) {
      this.callbacks.step(FIXED_DT);
      this.accumulator -= FIXED_DT;
    }

    this.callbacks.render(this.accumulator / FIXED_DT);
    this.rafId = requestAnimationFrame(this.tick);
  };
}
