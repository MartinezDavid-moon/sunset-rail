import { PLAYER_Z, type LaneIndex } from './projection.ts';

export type ObstacleKind = 'low_barrier' | 'high_gate' | 'train' | 'ramp';
export type PowerupKind = 'magnet' | 'multiplier' | 'boots' | 'rocket' | 'jetpack';
export type BufferedAction = 'left' | 'right' | 'jump' | 'slide' | null;

export interface ObstacleEntity {
  active: boolean;
  kind: ObstacleKind;
  lane: LaneIndex;
  baseY: number;
  z: number;
  prevZ: number;
  length: number;
  width: number;
  height: number;
  nearMissed: boolean;
}

export interface CoinEntity {
  active: boolean;
  laneX: number;
  y: number;
  z: number;
  prevZ: number;
  phase: number;
  pulled: boolean;
}

export interface MagnetEntity {
  active: boolean;
  kind: PowerupKind;
  lane: LaneIndex;
  y: number;
  z: number;
  prevZ: number;
  phase: number;
}

export interface PlayerState {
  targetLane: LaneIndex;
  laneX: number;
  prevLaneX: number;
  y: number;
  prevY: number;
  vy: number;
  isJumping: boolean;
  slideTimer: number;
  tilt: number;
  squashX: number;
  squashY: number;
  runPhase: number;
  bufferedAction: BufferedAction;
  bufferTimer: number;
  crashed: boolean;
  crashVx: number;
  crashVy: number;
  landingRingTimer: number;
  magnetTimer: number;
  multiplierTimer: number;
  bootsTimer: number;
  rocketTimer: number;
  jetpackTimer: number;
  airGraceTimer: number;
}

export const GRAVITY = 46;
export const JUMP_VELOCITY = 17.5;
export const SUPER_JUMP_VELOCITY = 24.8;
export const FAST_FALL_VELOCITY = -24;
export const SLIDE_DURATION = 0.62;
export const LANE_SWITCH_SPEED = 14.5;
export const INPUT_BUFFER_WINDOW = 0.14;
export const MAGNET_DURATION = 8.0;
export const MULTIPLIER_DURATION = 10.0;
export const BOOTS_DURATION = 10.0;
export const ROCKET_DURATION = 4.2;
export const JETPACK_DURATION = 8.0;
export const SKY_ALTITUDE = 13.0;
export const ROCKET_ALTITUDE = 13.0; // 2.5x original sky altitude (5.2 * 2.5)
export const JETPACK_ALTITUDE = ROCKET_ALTITUDE; // Same sky altitude as Rocket!
export const TRAIN_ROOF_HEIGHT = 2.95;
export const MAGNET_RANGE = 24;

export const PLAYER_STAND_HEIGHT = 1.85;
export const PLAYER_SLIDE_HEIGHT = 0.85;
export const PLAYER_HALF_DEPTH = 0.42;

export function createPlayerState(): PlayerState {
  return {
    targetLane: 0,
    laneX: 0,
    prevLaneX: 0,
    y: 0,
    prevY: 0,
    vy: 0,
    isJumping: false,
    slideTimer: 0,
    tilt: 0,
    squashX: 1,
    squashY: 1,
    runPhase: 0,
    bufferedAction: null,
    bufferTimer: 0,
    crashed: false,
    crashVx: 0,
    crashVy: 0,
    landingRingTimer: 0,
    magnetTimer: 0,
    multiplierTimer: 0,
    bootsTimer: 0,
    rocketTimer: 0,
    jetpackTimer: 0,
    airGraceTimer: 0,
  };
}

export function resetPlayerState(p: PlayerState): void {
  p.targetLane = 0;
  p.laneX = 0;
  p.prevLaneX = 0;
  p.y = 0;
  p.prevY = 0;
  p.vy = 0;
  p.isJumping = false;
  p.slideTimer = 0;
  p.tilt = 0;
  p.squashX = 1;
  p.squashY = 1;
  p.runPhase = 0;
  p.bufferedAction = null;
  p.bufferTimer = 0;
  p.crashed = false;
  p.crashVx = 0;
  p.crashVy = 0;
  p.landingRingTimer = 0;
  p.magnetTimer = 0;
  p.multiplierTimer = 0;
  p.bootsTimer = 0;
  p.rocketTimer = 0;
  p.jetpackTimer = 0;
  p.airGraceTimer = 0;
}

export interface ActionFeedback {
  jumped?: boolean;
  slid?: boolean;
  switched?: boolean;
  landed?: boolean;
}

export function queuePlayerAction(p: PlayerState, action: Exclude<BufferedAction, null>): ActionFeedback {
  p.bufferedAction = action;
  p.bufferTimer = INPUT_BUFFER_WINDOW;
  return consumeBufferedAction(p);
}

export function consumeBufferedAction(p: PlayerState): ActionFeedback {
  const fb: ActionFeedback = {};
  if (!p.bufferedAction || p.crashed) return fb;

  const action = p.bufferedAction;

  if (action === 'left') {
    if (p.targetLane > -1) {
      p.targetLane = (p.targetLane - 1) as LaneIndex;
      p.tilt = Math.max(-1, p.tilt - 0.85);
      fb.switched = true;
    }
    p.bufferedAction = null;
    p.bufferTimer = 0;
    return fb;
  }

  if (action === 'right') {
    if (p.targetLane < 1) {
      p.targetLane = (p.targetLane + 1) as LaneIndex;
      p.tilt = Math.min(1, p.tilt + 0.85);
      fb.switched = true;
    }
    p.bufferedAction = null;
    p.bufferTimer = 0;
    return fb;
  }

  if (action === 'jump') {
    if (p.rocketTimer > 0 || p.jetpackTimer > 0) {
      p.bufferedAction = null;
      p.bufferTimer = 0;
      return fb;
    }
    if (!p.isJumping) {
      p.isJumping = true;
      p.vy = p.bootsTimer > 0 ? SUPER_JUMP_VELOCITY : JUMP_VELOCITY;
      p.slideTimer = 0;
      p.squashX = 0.78;
      p.squashY = 1.28;
      p.bufferedAction = null;
      p.bufferTimer = 0;
      fb.jumped = true;
    }
    return fb;
  }

  if (action === 'slide') {
    if (p.rocketTimer > 0 || p.jetpackTimer > 0) {
      p.bufferedAction = null;
      p.bufferTimer = 0;
      return fb;
    }
    if (p.isJumping) {
      // Fast-fall slam straight into a slide.
      p.vy = Math.min(p.vy, FAST_FALL_VELOCITY);
      p.slideTimer = SLIDE_DURATION;
      p.squashX = 1.18;
      p.squashY = 0.76;
      p.bufferedAction = null;
      p.bufferTimer = 0;
      fb.slid = true;
    } else {
      p.slideTimer = SLIDE_DURATION;
      p.squashX = 1.24;
      p.squashY = 0.72;
      p.bufferedAction = null;
      p.bufferTimer = 0;
      fb.slid = true;
    }
  }

  return fb;
}

export function stepPlayerPhysics(
  p: PlayerState,
  dt: number,
  speed: number,
  supportHeight = 0
): ActionFeedback {
  const fb: ActionFeedback = {};

  p.prevLaneX = p.laneX;
  p.prevY = p.y;

  if (p.crashed) {
    p.laneX += p.crashVx * dt;
    p.y = Math.max(0, p.y + p.crashVy * dt);
    p.crashVy -= GRAVITY * 0.7 * dt;
    return fb;
  }

  // Smooth damped lane interpolation.
  const dx = p.targetLane - p.laneX;
  const maxStep = 1 - Math.exp(-LANE_SWITCH_SPEED * dt);
  p.laneX += dx * maxStep;
  if (Math.abs(p.targetLane - p.laneX) < 0.004) {
    p.laneX = p.targetLane;
  }

  // Dynamic bank tilt proportional to lateral velocity.
  const targetTilt = Math.max(-1, Math.min(1, dx * 1.45));
  p.tilt += (targetTilt - p.tilt) * (1 - Math.exp(-16 * dt));

  // Sky flight (Rocket / Jetpack) vs normal gravity jump physics.
  const wasSky = p.rocketTimer > 0 || p.jetpackTimer > 0;
  if (p.rocketTimer > 0) p.rocketTimer = Math.max(0, p.rocketTimer - dt);
  if (p.jetpackTimer > 0) p.jetpackTimer = Math.max(0, p.jetpackTimer - dt);
  const inSky = p.rocketTimer > 0 || p.jetpackTimer > 0;

  if (wasSky && !inSky) {
    // Brief obstacle-safe grace window while descending back to ground.
    p.airGraceTimer = 1.15;
    p.isJumping = true;
    p.vy = -2;
  }

  if (inSky) {
    const targetSkyY = p.rocketTimer > 0 ? ROCKET_ALTITUDE : JETPACK_ALTITUDE;
    p.isJumping = false;
    p.slideTimer = 0;
    p.vy = 0;
    p.y += (targetSkyY - p.y) * (1 - Math.exp(-9 * dt));
  } else if (p.isJumping || p.y > supportHeight) {
    p.vy -= GRAVITY * dt;
    p.y += p.vy * dt;
    if (p.y <= supportHeight) {
      p.y = supportHeight;
      p.vy = 0;
      p.isJumping = false;
      p.squashX = 1.24;
      p.squashY = 0.78;
      p.landingRingTimer = 0.28;
      fb.landed = true;
    }
  } else if (p.y < supportHeight) {
    // Walking smoothly up a ramp / onto a train roof.
    p.y = supportHeight;
    p.vy = 0;
    p.isJumping = false;
  }

  if (p.slideTimer > 0) {
    p.slideTimer = Math.max(0, p.slideTimer - dt);
  }

  if (p.landingRingTimer > 0) {
    p.landingRingTimer = Math.max(0, p.landingRingTimer - dt);
  }

  if (p.magnetTimer > 0) {
    p.magnetTimer = Math.max(0, p.magnetTimer - dt);
  }
  if (p.multiplierTimer > 0) {
    p.multiplierTimer = Math.max(0, p.multiplierTimer - dt);
  }
  if (p.bootsTimer > 0) {
    p.bootsTimer = Math.max(0, p.bootsTimer - dt);
  }
  if (p.airGraceTimer > 0) {
    p.airGraceTimer = Math.max(0, p.airGraceTimer - dt);
  }

  // Buffer expiration & retry.
  if (p.bufferTimer > 0) {
    p.bufferTimer = Math.max(0, p.bufferTimer - dt);
    if (p.bufferTimer === 0) {
      p.bufferedAction = null;
    } else {
      const retry = consumeBufferedAction(p);
      if (retry.jumped) fb.jumped = true;
      if (retry.slid) fb.slid = true;
      if (retry.switched) fb.switched = true;
    }
  }

  // Squash & stretch recovery toward (1, 1).
  const recover = 1 - Math.exp(-14 * dt);
  p.squashX += (1 - p.squashX) * recover;
  p.squashY += (1 - p.squashY) * recover;

  // Run cycle speeds up with track velocity.
  p.runPhase += dt * (8.5 + speed * 0.16);

  return fb;
}

export function getPlayerColliderTop(p: PlayerState): number {
  const h = p.slideTimer > 0 && p.y <= 0.12 ? PLAYER_SLIDE_HEIGHT : PLAYER_STAND_HEIGHT;
  return p.y + h;
}

export function getSupportHeight(p: PlayerState, obstacles: readonly ObstacleEntity[]): number {
  let maxSupport = 0;
  for (let i = 0; i < obstacles.length; i++) {
    const obs = obstacles[i];
    if (!obs.active) continue;
    if (obs.kind !== 'train' && obs.kind !== 'ramp') continue;

    // Lateral overlap check
    if (Math.abs(p.laneX - obs.lane) > obs.width * 0.52 + 0.14) continue;

    const obsMinZ = obs.z;
    const obsMaxZ = obs.z + obs.length;
    if (PLAYER_Z < obsMinZ - 0.35 || PLAYER_Z > obsMaxZ + 0.35) continue;

    if (obs.kind === 'ramp') {
      // Ramp rises smoothly from obs.baseY at obs.z (entry facing player) to obs.baseY + obs.height at obs.z + obs.length.
      const t = Math.max(0, Math.min(1, (PLAYER_Z - obsMinZ) / Math.max(0.01, obs.length)));
      const rampY = obs.baseY + t * obs.height;
      // Only elevate player onto an upper ramp when they are already near or above its base level.
      if (obs.baseY === 0 || p.y >= obs.baseY - 0.85 || p.prevY >= obs.baseY - 0.85) {
        maxSupport = Math.max(maxSupport, rampY);
      }
    } else if (obs.kind === 'train') {
      const topY = obs.baseY + obs.height;
      // Only treat the train roof as support when arriving from above / already on top (or walking off a ramp).
      if (p.prevY >= topY - 0.65 || p.y >= topY - 0.65) {
        maxSupport = Math.max(maxSupport, topY);
      }
    }
  }
  return maxSupport;
}

/**
 * Logical world-space AABB collision check with swept Z interval overlap
 * to guarantee thin barriers never tunnel at maximum speed.
 */
export function checkObstacleCollision(p: PlayerState, obs: ObstacleEntity): boolean {
  if (!obs.active) return false;
  // Ramps are climbable stairs — never lethal.
  if (obs.kind === 'ramp') return false;
  // Invincible while flying via rocket/jetpack or during landing grace.
  if (p.rocketTimer > 0 || p.jetpackTimer > 0 || p.airGraceTimer > 0) return false;

  const pMinZ = PLAYER_Z - PLAYER_HALF_DEPTH;
  const pMaxZ = PLAYER_Z + PLAYER_HALF_DEPTH;

  const obsMinZ = Math.min(obs.prevZ, obs.z);
  const obsMaxZ = Math.max(obs.prevZ, obs.z) + obs.length;

  // Swept Z overlap.
  if (obsMaxZ < pMinZ || obsMinZ > pMaxZ) return false;

  // Forgiving lateral width (~78% of visual lane width).
  const hitHalfWidth = obs.width * 0.39;
  const lateralOverlap = Math.abs(p.laneX - obs.lane) < hitHalfWidth + 0.16;
  if (!lateralOverlap) return false;

  const pBottom = p.y;
  const pTop = getPlayerColliderTop(p);

  if (obs.kind === 'low_barrier') {
    // Low barrier clears cleanly when player jumps above 0.85.
    return pBottom < obs.height - 0.1;
  }

  if (obs.kind === 'high_gate') {
    // High overhead beam spans [1.10, 2.70]; sliding ducks under it safely.
    const gateBottom = 1.08;
    const gateTop = 2.75;
    return pTop > gateBottom && pBottom < gateTop;
  }

  // Train roof is runnable when landing on or running above its roof level!
  const trainTop = obs.baseY + obs.height;
  if (p.prevY >= trainTop - 0.65 || p.y >= trainTop - 0.65) {
    return false;
  }
  // Safe when running beneath a floating upper-deck train.
  if (pTop <= obs.baseY + 0.15) {
    return false;
  }

  return pBottom < trainTop - 0.1;
}

export function checkCoinPickup(p: PlayerState, coin: CoinEntity): boolean {
  if (!coin.active) return false;
  const minZ = Math.min(coin.prevZ, coin.z);
  const maxZ = Math.max(coin.prevZ, coin.z);
  const zHit = maxZ >= PLAYER_Z - 1.1 && minZ <= PLAYER_Z + 1.2;
  if (!zHit) return false;

  const dx = Math.abs(p.laneX - coin.laneX);
  const playerMidY = p.y + (p.slideTimer > 0 ? 0.5 : 0.95);
  const dy = Math.abs(playerMidY - coin.y);
  // Generous 135% pickup envelope.
  return dx < 0.72 && dy < 1.35;
}

export function checkMagnetPickup(p: PlayerState, magnet: MagnetEntity): boolean {
  if (!magnet.active) return false;
  const minZ = Math.min(magnet.prevZ, magnet.z);
  const maxZ = Math.max(magnet.prevZ, magnet.z);
  const zHit = maxZ >= PLAYER_Z - 1.1 && minZ <= PLAYER_Z + 1.2;
  if (!zHit) return false;

  const dy = Math.abs(p.y + 0.9 - (magnet.y + 0.9));
  return Math.abs(p.laneX - magnet.lane) < 0.78 && dy < 1.9;
}
