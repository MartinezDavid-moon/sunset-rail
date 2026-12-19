import { LANE_INDICES, Z_FAR, type LaneIndex } from './projection.ts';
import type { ObstacleKind, PowerupKind } from './physics.ts';

export interface SpawnedObstacleSpec {
  kind: ObstacleKind;
  lane: LaneIndex;
  baseY: number;
  z: number;
  length: number;
  width: number;
  height: number;
}

export interface SpawnedCoinSpec {
  laneX: number;
  y: number;
  z: number;
}

export interface SpawnedMagnetSpec {
  kind: PowerupKind;
  lane: LaneIndex;
  y: number;
  z: number;
}

export interface WavePlan {
  obstacles: SpawnedObstacleSpec[];
  coins: SpawnedCoinSpec[];
  magnet: SpawnedMagnetSpec | null;
  spacing: number;
}

export type RngFn = () => number;

function pickOne<T>(items: readonly T[], rng: RngFn): T {
  const idx = Math.floor(rng() * items.length) % items.length;
  return items[idx];
}

export function minWaveSpacing(speed: number): number {
  return Math.max(19, 15 + speed * 0.42);
}

/**
 * Generates a single obstacle/reward wave obeying the hard fairness invariant:
 * every wave guarantees at least 1 fully passable lane without impossible combos.
 */
export function generateWave(
  spawnZ: number,
  speed: number,
  waveIndex: number,
  rng: RngFn = Math.random
): WavePlan {
  const obstacles: SpawnedObstacleSpec[] = [];
  const coins: SpawnedCoinSpec[] = [];
  let magnet: SpawnedMagnetSpec | null = null;

  // Pick a guaranteed safe lane for this wave.
  const safeLane = pickOne(LANE_INDICES, rng);
  const otherLanes = LANE_INDICES.filter((l) => l !== safeLane);

  // Ramp difficulty softly during early waves.
  const difficulty = Math.min(1, waveIndex / 28);
  const patternRoll = rng();

  if (waveIndex < 2) {
    // Gentle onboarding waves: single low barrier or coin trail.
    const lane = otherLanes[Math.floor(rng() * otherLanes.length)];
    obstacles.push(makeObstacle('low_barrier', lane, spawnZ));
    addCoinLine(coins, safeLane, spawnZ - 4, 5, 2.2, 0.7);
  } else if (patternRoll < 0.24) {
    // Train corridor: 1 or 2 trains, occasionally with a climbable stair ramp leading onto the roof!
    const trainCount = rng() < 0.4 + difficulty * 0.35 ? 2 : 1;
    const chosen = trainCount === 2 ? otherLanes : [pickOne(otherLanes, rng)];
    let addedRamp = false;
    for (const lane of chosen) {
      obstacles.push(makeObstacle('train', lane, spawnZ));
      if (!addedRamp && rng() < 0.52) {
        addedRamp = true;
        // Ground stair ramp up to lower train roof (y = 0 -> 2.95)
        obstacles.push(makeObstacle('ramp', lane, spawnZ - 7.5, 0));
        addCoinLine(coins, lane, spawnZ + 1.5, 5, 2.3, 3.65);

        // Occasionally stack a SECOND train deck with an upper stair ramp (y = 2.95 -> 5.90)!
        if (rng() < 0.55) {
          const upperRampZ = spawnZ + 13.5;
          const upperTrainZ = upperRampZ + 7.5;
          // Support deck directly beneath upper ramp so stairs never float in mid-air.
          obstacles.push(makeObstacle('train', lane, upperRampZ, 0));
          obstacles.push(makeObstacle('train', lane, upperTrainZ, 0));
          obstacles.push(makeObstacle('train', lane, upperTrainZ, 2.95));
          obstacles.push(makeObstacle('ramp', lane, upperRampZ, 2.95));
          addCoinLine(coins, lane, upperTrainZ + 1.5, 5, 2.3, 6.6);
        }
      }
    }
    addCoinLine(coins, safeLane, spawnZ - 1, 6, 2.3, 0.7);
  } else if (patternRoll < 0.48) {
    // Mixed jump/slide gate across 2 lanes + open escape lane.
    const kindA: ObstacleKind = rng() < 0.5 ? 'low_barrier' : 'high_gate';
    const kindB: ObstacleKind = kindA === 'low_barrier' ? 'high_gate' : 'low_barrier';
    obstacles.push(makeObstacle(kindA, otherLanes[0], spawnZ));
    if (rng() < 0.55 + difficulty * 0.3) {
      obstacles.push(makeObstacle(kindB, otherLanes[1], spawnZ));
    }
    // Reward coin arc over the low barrier.
    if (kindA === 'low_barrier') {
      addCoinArc(coins, otherLanes[0], spawnZ, 5, 2.0);
    } else {
      addCoinArc(coins, otherLanes[1], spawnZ, 5, 2.0);
    }
    addCoinLine(coins, safeLane, spawnZ - 3, 4, 2.4, 0.7);
  } else if (patternRoll < 0.72) {
    // Full-track jumpable low barriers OR slideable high gates (still fair!).
    const fullKind: ObstacleKind = rng() < 0.55 ? 'low_barrier' : 'high_gate';
    for (const lane of LANE_INDICES) {
      if (lane !== safeLane || rng() < 0.55) {
        obstacles.push(makeObstacle(fullKind, lane, spawnZ));
      }
    }
    if (fullKind === 'low_barrier') {
      addCoinArc(coins, safeLane, spawnZ, 5, 2.1);
    } else {
      addCoinLine(coins, safeLane, spawnZ - 3, 5, 2.2, 0.48);
    }
  } else {
    // Staggered train + barrier combo (occasionally add ramp onto train roof!).
    const trainLane = otherLanes[0];
    const barrierLane = otherLanes[1];
    obstacles.push(makeObstacle('train', trainLane, spawnZ));
    if (rng() < 0.45) {
      obstacles.push(makeObstacle('ramp', trainLane, spawnZ - 7.5));
      addCoinLine(coins, trainLane, spawnZ + 1.5, 5, 2.3, 3.65);
    }
    obstacles.push(makeObstacle(rng() < 0.5 ? 'low_barrier' : 'high_gate', barrierLane, spawnZ + 2));
    addCoinLine(coins, safeLane, spawnZ - 2, 6, 2.3, 0.7);
  }

  // Spawn a rotating powerup frequently on the safe lane so players experience all 5.
  const powerupBag: readonly PowerupKind[] = ['magnet', 'multiplier', 'boots', 'rocket', 'jetpack'];
  if (waveIndex >= 2 && waveIndex % 5 === 0 && rng() < 0.9) {
    const kind = powerupBag[Math.floor(waveIndex / 5) % powerupBag.length];
    magnet = { kind, lane: safeLane, y: 0, z: Math.min(Z_FAR, spawnZ - 7) };
  }

  let maxEndZ = spawnZ;
  for (const o of obstacles) {
    if (o.z + o.length > maxEndZ) {
      maxEndZ = o.z + o.length;
    }
  }
  const waveSpan = Math.max(0, maxEndZ - spawnZ);

  return {
    obstacles,
    coins,
    magnet,
    spacing: Math.max(minWaveSpacing(speed) + rng() * 6, waveSpan + 12),
  };
}

function makeObstacle(
  kind: ObstacleKind,
  lane: LaneIndex,
  z: number,
  baseY = 0
): SpawnedObstacleSpec {
  if (kind === 'ramp') {
    return {
      kind,
      lane,
      baseY,
      z,
      length: 7.5,
      width: 0.96,
      height: 2.95,
    };
  }
  if (kind === 'train') {
    return {
      kind,
      lane,
      baseY,
      z,
      length: 13.5,
      width: 0.96,
      height: 2.95,
    };
  }
  if (kind === 'high_gate') {
    return {
      kind,
      lane,
      baseY,
      z,
      length: 1.0,
      width: 0.98,
      height: 2.7,
    };
  }
  return {
    kind,
    lane,
    baseY,
    z,
    length: 0.85,
    width: 0.92,
    height: 0.95,
  };
}

function addCoinLine(
  out: SpawnedCoinSpec[],
  lane: LaneIndex,
  startZ: number,
  count: number,
  stepZ: number,
  y: number
): void {
  for (let i = 0; i < count; i++) {
    out.push({ laneX: lane, y, z: startZ + i * stepZ });
  }
}

function addCoinArc(
  out: SpawnedCoinSpec[],
  lane: LaneIndex,
  centerZ: number,
  count: number,
  stepZ: number
): void {
  const half = (count - 1) / 2;
  for (let i = 0; i < count; i++) {
    const t = (i - half) / Math.max(1, half);
    const y = 0.75 + (1 - t * t) * 2.1;
    out.push({ laneX: lane, y, z: centerZ + (i - half) * stepZ });
  }
}

/**
 * Helper used by unit tests and debug checks to verify every wave has >= 1 passable lane.
 */
export function countPassableLanes(obstacles: readonly SpawnedObstacleSpec[]): number {
  let passable = 0;
  for (const lane of LANE_INDICES) {
    const laneObs = obstacles.filter((o) => o.lane === lane);
    const blockedByTrain =
      laneObs.some((o) => o.kind === 'train') && !laneObs.some((o) => o.kind === 'ramp');
    const hasLow = laneObs.some((o) => o.kind === 'low_barrier');
    const hasHigh = laneObs.some((o) => o.kind === 'high_gate');
    if (!blockedByTrain && !(hasLow && hasHigh)) {
      passable++;
    }
  }
  return passable;
}
