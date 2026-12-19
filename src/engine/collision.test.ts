import { describe, expect, it } from 'vitest';
import {
  checkCoinPickup,
  checkObstacleCollision,
  createPlayerState,
  SLIDE_DURATION,
  type ObstacleEntity,
} from './physics.ts';
import { PLAYER_Z } from './projection.ts';

function makeObs(overrides: Partial<ObstacleEntity>): ObstacleEntity {
  return {
    active: true,
    kind: 'low_barrier',
    lane: 0,
    baseY: 0,
    z: PLAYER_Z,
    prevZ: PLAYER_Z + 1,
    length: 0.85,
    width: 0.92,
    height: 0.95,
    nearMissed: false,
    ...overrides,
  };
}

describe('collision detection', () => {
  it('hits low_barrier on ground and clears it when jumping', () => {
    const player = createPlayerState();
    const barrier = makeObs({ kind: 'low_barrier' });

    expect(checkObstacleCollision(player, barrier)).toBe(true);

    player.y = 1.1;
    expect(checkObstacleCollision(player, barrier)).toBe(false);
  });

  it('hits high_gate standing and clears it when sliding', () => {
    const player = createPlayerState();
    const gate = makeObs({ kind: 'high_gate', height: 2.7 });

    expect(checkObstacleCollision(player, gate)).toBe(true);

    player.slideTimer = SLIDE_DURATION;
    expect(checkObstacleCollision(player, gate)).toBe(false);
  });

  it('detects swept Z tunneling at high speed', () => {
    const player = createPlayerState();
    // Obstacle jumped completely past player between prevZ and z in a single tick.
    const fastBarrier = makeObs({
      kind: 'low_barrier',
      prevZ: PLAYER_Z + 2.5,
      z: PLAYER_Z - 2.0,
    });
    expect(checkObstacleCollision(player, fastBarrier)).toBe(true);
  });

  it('does not collide with train in adjacent lane', () => {
    const player = createPlayerState();
    player.laneX = 0;
    const train = makeObs({ kind: 'train', lane: 1, length: 13.5, height: 2.95 });
    expect(checkObstacleCollision(player, train)).toBe(false);
  });

  it('uses generous coin pickup radius', () => {
    const player = createPlayerState();
    const coin = {
      active: true,
      laneX: 0.55,
      y: 1.4,
      z: PLAYER_Z + 0.5,
      prevZ: PLAYER_Z + 1.2,
      phase: 0,
      pulled: false,
    };
    expect(checkCoinPickup(player, coin)).toBe(true);
  });
});
