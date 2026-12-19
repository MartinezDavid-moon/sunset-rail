import { describe, expect, it } from 'vitest';
import { countPassableLanes, generateWave } from './spawner.ts';

function mulberry32(seed: number): () => number {
  let a = seed;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

describe('spawner fairness invariant', () => {
  it('always leaves at least 1 passable lane across 10,000 waves', () => {
    const rng = mulberry32(20261219);
    for (let i = 0; i < 10_000; i++) {
      const speed = 24 + (i % 30);
      const wave = generateWave(95, speed, i, rng);
      expect(countPassableLanes(wave.obstacles)).toBeGreaterThanOrEqual(1);
      expect(wave.spacing).toBeGreaterThanOrEqual(19);
      const maxEndZ = wave.obstacles.reduce((m, o) => Math.max(m, o.z + o.length), 95);
      expect(wave.spacing).toBeGreaterThanOrEqual(maxEndZ - 95 + 12);
    }
  });
});
