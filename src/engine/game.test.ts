import { describe, expect, it } from 'vitest';
import { GameSimulation } from './game.ts';
import { FIXED_DT } from './loop.ts';
import { PLAYER_Z } from './projection.ts';

describe('GameSimulation state machine', () => {
  it('transitions title -> playing -> paused -> playing -> crash -> gameover -> restart cleanly', () => {
    const modes: string[] = [];
    const sim = new GameSimulation('vectra', 100, {
      onModeChange: (m) => modes.push(m),
    });

    expect(sim.mode).toBe('title');
    sim.startRun();
    expect(sim.mode).toBe('playing');
    expect(sim.score).toBe(0);

    // Pause & resume.
    sim.togglePause();
    expect(sim.mode).toBe('paused');
    const scoreWhilePaused = sim.score;
    sim.step(FIXED_DT);
    expect(sim.score).toBe(scoreWhilePaused);

    sim.togglePause();
    expect(sim.mode).toBe('playing');

    // Switch lane left & jump.
    sim.handleAction('left');
    sim.handleAction('jump');
    for (let i = 0; i < 6; i++) sim.step(FIXED_DT);
    expect(sim.player.targetLane).toBe(-1);
    expect(sim.player.laneX).toBeLessThan(-0.3);
    expect(sim.player.y).toBeGreaterThan(0);

    // Force an unavoidable train right on top of the player.
    sim.obstacles.resetAll();
    const obs = sim.obstacles.acquire()!;
    obs.kind = 'train';
    obs.lane = -1;
    obs.z = PLAYER_Z;
    obs.prevZ = PLAYER_Z + 1;
    obs.length = 13.5;
    obs.width = 0.96;
    obs.height = 2.95;

    sim.step(FIXED_DT);
    expect(sim.player.crashed).toBe(true);

    // Pause must be blocked during crash delay.
    sim.togglePause();
    expect(sim.mode).toBe('playing');

    // Advance past hitstop (0.085s) + crashDelay (0.62s).
    for (let i = 0; i < 60; i++) sim.step(FIXED_DT);
    expect(sim.mode).toBe('gameover');
    expect(sim.chaserGrabbing).toBe(true);
    expect(sim.capturedLift).toBeGreaterThan(0.2);

    // Restart must reset every counter & entity cleanly.
    sim.startRun();
    expect(sim.mode).toBe('playing');
    expect(sim.player.crashed).toBe(false);
    expect(sim.chaserGrabbing).toBe(false);
    expect(sim.capturedLift).toBe(0);
    expect(sim.chaserTimer).toBeCloseTo(10, 1);
    expect(sim.player.targetLane).toBe(0);
    expect(sim.coins).toBe(0);
    expect(sim.score).toBe(0);
    expect(sim.player.magnetTimer).toBe(0);
    expect(modes).toEqual(['playing', 'paused', 'playing', 'gameover', 'playing']);
  });

  it('opening chase lasts 10s, disappears, and returns for 10s on stumble', () => {
    const sim = new GameSimulation('vectra', 0);
    sim.startRun();
    expect(sim.chaserTimer).toBeCloseTo(10, 1);

    // Clear obstacles so we can safely test pure 10s chase timer decay.
    sim.obstacles.resetAll();
    for (let i = 0; i < 630; i++) {
      sim.nextWaveDist = 999;
      sim.step(FIXED_DT);
    }
    expect(sim.chaserTimer).toBe(0);
    expect(sim.chaserDistance).toBeGreaterThan(5);

    // Stumble on a low barrier while chaser is away -> summons chaser for 10s!
    const barrier = sim.obstacles.acquire()!;
    barrier.kind = 'low_barrier';
    barrier.lane = sim.player.targetLane;
    barrier.z = PLAYER_Z;
    barrier.prevZ = PLAYER_Z + 1;
    barrier.length = 0.85;
    barrier.width = 0.92;
    barrier.height = 0.95;

    sim.step(FIXED_DT);
    expect(sim.player.crashed).toBe(false);
    expect(sim.mode).toBe('playing');
    expect(sim.chaserTimer).toBeCloseTo(10, 0);
  });

  it('activates 2x star, super boots, rocket sky rows + 3 distinct end powerups, and jetpack', () => {
    const sim = new GameSimulation('vectra', 0);
    sim.startRun();
    sim.obstacles.resetAll();
    sim.coinsPool.resetAll();
    sim.magnets.resetAll();

    // 1. 2x score multiplier star doubles speedMultiplier
    const baseMult = sim.speedMultiplier;
    const star = sim.magnets.acquire()!;
    star.kind = 'multiplier';
    star.lane = 0;
    star.y = 0;
    star.z = PLAYER_Z;
    star.prevZ = PLAYER_Z + 1;
    sim.step(FIXED_DT);
    expect(sim.player.multiplierTimer).toBeGreaterThan(9);
    expect(sim.speedMultiplier).toBeCloseTo(baseMult * 2, 1);

    // 2. Super boots boost jump height clearly above train height (2.95)
    const boots = sim.magnets.acquire()!;
    boots.kind = 'boots';
    boots.lane = 0;
    boots.y = 0;
    boots.z = PLAYER_Z;
    boots.prevZ = PLAYER_Z + 1;
    sim.step(FIXED_DT);
    expect(sim.player.bootsTimer).toBeGreaterThan(9);
    sim.handleAction('jump');
    let maxY = 0;
    for (let i = 0; i < 45; i++) {
      sim.nextWaveDist = 999;
      sim.step(FIXED_DT);
      maxY = Math.max(maxY, sim.player.y);
    }
    expect(maxY).toBeGreaterThan(3.5);

    // 3. Rocket launches into sky, spawns 3 coin rows + 3 distinct end powerups
    sim.coinsPool.resetAll();
    sim.magnets.resetAll();
    const rocket = sim.magnets.acquire()!;
    rocket.kind = 'rocket';
    rocket.lane = sim.player.targetLane;
    rocket.y = sim.player.y;
    rocket.z = PLAYER_Z;
    rocket.prevZ = PLAYER_Z + 1;
    sim.step(FIXED_DT);
    expect(sim.player.rocketTimer).toBeGreaterThan(3.5);

    // Verify 3 sky coin lanes & 3 distinct powerups at the end
    const coinLanes = new Set<number>();
    sim.coinsPool.forEachActive((c) => {
      if (c.y > 4.5) coinLanes.add(Math.round(c.laneX));
    });
    expect(coinLanes.size).toBe(3);

    const endKinds = new Set<string>();
    sim.magnets.forEachActive((m) => {
      if (m.y > 4.5) endKinds.add(m.kind);
    });
    expect(endKinds.size).toBe(3);

    // 4. Rocket flies 2.5x higher (~13.0) with coins at y >= 13
    for (let i = 0; i < 45; i++) {
      sim.nextWaveDist = 999;
      sim.step(FIXED_DT);
    }
    expect(sim.player.y).toBeGreaterThan(12.0);

    // 5. Jetpack sustains flight at the SAME height as Rocket (~13.0) and streams sky coins
    sim.coinsPool.resetAll();
    const jet = sim.magnets.acquire()!;
    jet.kind = 'jetpack';
    jet.lane = sim.player.targetLane;
    jet.y = sim.player.y;
    jet.z = PLAYER_Z;
    jet.prevZ = PLAYER_Z + 1;
    sim.step(FIXED_DT);
    expect(sim.player.jetpackTimer).toBeGreaterThan(7);
    for (let i = 0; i < 45; i++) {
      sim.nextWaveDist = 999;
      sim.step(FIXED_DT);
    }
    expect(sim.player.y).toBeGreaterThan(12.0);
    expect(sim.coinsPool.activeCount).toBeGreaterThan(0);
  });

  it('allows running on train roofs and climbing ramps without crashing', () => {
    const sim = new GameSimulation('vectra', 0);
    sim.startRun();
    sim.obstacles.resetAll();
    sim.nextWaveDist = 999;

    // Place a train right under the player and put player descending onto its roof.
    const train = sim.obstacles.acquire()!;
    train.kind = 'train';
    train.lane = 0;
    train.z = PLAYER_Z - 2;
    train.prevZ = PLAYER_Z - 1;
    train.length = 13.5;
    train.width = 0.96;
    train.height = 2.95;

    sim.player.y = 3.2;
    sim.player.prevY = 3.4;
    sim.player.isJumping = true;
    sim.player.vy = -5;

    for (let i = 0; i < 12; i++) {
      sim.step(FIXED_DT);
    }
    expect(sim.player.crashed).toBe(false);
    expect(sim.mode).toBe('playing');
    expect(sim.player.y).toBeCloseTo(2.95, 1);

    // Place a climbable ramp directly under player at mid-slope (t = 0.5 -> y = 1.475).
    sim.obstacles.resetAll();
    sim.player.y = 0;
    sim.player.prevY = 0;
    sim.player.isJumping = false;
    sim.player.vy = 0;
    const ramp = sim.obstacles.acquire()!;
    ramp.kind = 'ramp';
    ramp.lane = 0;
    ramp.length = 7.5;
    ramp.width = 0.96;
    ramp.height = 2.95;
    ramp.z = PLAYER_Z - 3.75;
    ramp.prevZ = PLAYER_Z - 3.4;

    sim.step(FIXED_DT);
    expect(sim.player.crashed).toBe(false);
    expect(sim.player.y).toBeGreaterThan(1.2);

    // Double-decker: upper ramp (baseY = 2.95) lifts runner from lower roof to upper roof (~5.9).
    sim.obstacles.resetAll();
    sim.player.y = 2.95;
    sim.player.prevY = 2.95;
    const upperRamp = sim.obstacles.acquire()!;
    upperRamp.kind = 'ramp';
    upperRamp.lane = 0;
    upperRamp.baseY = 2.95;
    upperRamp.length = 7.5;
    upperRamp.width = 0.96;
    upperRamp.height = 2.95;
    upperRamp.z = PLAYER_Z - 7.5;
    upperRamp.prevZ = PLAYER_Z - 7.1;

    sim.step(FIXED_DT);
    expect(sim.player.crashed).toBe(false);
    expect(sim.player.y).toBeGreaterThan(5.4);
  });
});
