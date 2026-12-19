import { ObjectPool } from './pool.ts';
import {
  BOOTS_DURATION,
  checkCoinPickup,
  checkMagnetPickup,
  checkObstacleCollision,
  createPlayerState,
  getSupportHeight,
  JETPACK_ALTITUDE,
  JETPACK_DURATION,
  MAGNET_DURATION,
  MAGNET_RANGE,
  MULTIPLIER_DURATION,
  queuePlayerAction,
  resetPlayerState,
  ROCKET_ALTITUDE,
  ROCKET_DURATION,
  stepPlayerPhysics,
  type BufferedAction,
  type CoinEntity,
  type MagnetEntity,
  type ObstacleEntity,
  type PlayerState,
  type PowerupKind,
} from './physics.ts';
import { LANE_INDICES, PLAYER_Z, Z_FAR, type LaneIndex } from './projection.ts';
import { generateWave } from './spawner.ts';
import { getCharacterById, type CharacterDef } from '../data/characters.ts';

export type GameMode = 'title' | 'playing' | 'paused' | 'gameover';

export interface ParticleEntity {
  active: boolean;
  laneX: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  life: number;
  maxLife: number;
  size: number;
  color: string;
  shape: 'circle' | 'diamond' | 'spark';
}

export interface AfterimageEntity {
  active: boolean;
  laneX: number;
  y: number;
  tilt: number;
  squashX: number;
  squashY: number;
  isSliding: boolean;
  life: number;
  maxLife: number;
  color: string;
}

export interface FloatingTextEntity {
  active: boolean;
  text: string;
  laneX: number;
  y: number;
  z: number;
  vy: number;
  life: number;
  maxLife: number;
  color: string;
}

export interface GameEvents {
  onJump?: () => void;
  onSlide?: () => void;
  onLaneSwitch?: () => void;
  onLand?: () => void;
  onCoin?: (combo: number) => void;
  onMagnet?: () => void;
  onCrash?: () => void;
  onModeChange?: (mode: GameMode) => void;
}

export interface HudSnapshot {
  mode: GameMode;
  score: number;
  coins: number;
  distance: number;
  speedMultiplier: number;
  magnetRatio: number;
  multiplierRatio: number;
  bootsRatio: number;
  rocketRatio: number;
  jetpackRatio: number;
  bestScore: number;
  characterId: string;
}

export const BASE_SPEED = 24;
export const MAX_SPEED = 54;
export const CHASE_DURATION = 10.0;

export class GameSimulation {
  mode: GameMode = 'title';
  speed = BASE_SPEED;
  distance = 0;
  score = 0;
  coins = 0;
  coinCombo = 0;
  coinComboTimer = 0;
  worldScroll = 0;
  elapsedTime = 0;
  hitstopTimer = 0;
  shakeTimer = 0;
  shakeIntensity = 0;
  waveIndex = 0;
  nextWaveDist = 28;
  bestScore = 0;
  character: CharacterDef;

  // Chaser / Inspector pursuit state
  chaserTimer = 0;
  chaserDistance = 8; // world units behind player (1.8..2.6 visible pursuit, > 6 offscreen)
  chaserLaneX = 0;
  chaserPhase = 0;
  chaserGrabbing = false;
  capturedLift = 0;
  stumbleTimer = 0;

  readonly player: PlayerState = createPlayerState();
  readonly obstacles: ObjectPool<ObstacleEntity>;
  readonly coinsPool: ObjectPool<CoinEntity>;
  readonly magnets: ObjectPool<MagnetEntity>;
  readonly particles: ObjectPool<ParticleEntity>;
  readonly afterimages: ObjectPool<AfterimageEntity>;
  readonly floatingTexts: ObjectPool<FloatingTextEntity>;

  private afterimageSpawnTimer = 0;
  private footstepTimer = 0;
  private crashDelayTimer = 0;
  private skyCoinStreamTimer = 0;
  private skyCoinStreamLane: LaneIndex = 0;
  private skyCoinStreamCount = 0;
  private readonly events: GameEvents;

  constructor(initialCharacterId: string, bestScore: number, events: GameEvents = {}) {
    this.character = getCharacterById(initialCharacterId);
    this.bestScore = bestScore;
    this.events = events;

    this.obstacles = new ObjectPool<ObstacleEntity>(
      48,
      () => ({
        active: false,
        kind: 'low_barrier',
        lane: 0,
        baseY: 0,
        z: 0,
        prevZ: 0,
        length: 1,
        width: 0.9,
        height: 1,
        nearMissed: false,
      }),
      (o) => {
        o.kind = 'low_barrier';
        o.lane = 0;
        o.baseY = 0;
        o.z = 0;
        o.prevZ = 0;
        o.length = 1;
        o.width = 0.9;
        o.height = 1;
        o.nearMissed = false;
      }
    );

    this.coinsPool = new ObjectPool<CoinEntity>(
      180,
      () => ({
        active: false,
        laneX: 0,
        y: 0.7,
        z: 0,
        prevZ: 0,
        phase: 0,
        pulled: false,
      }),
      (c) => {
        c.laneX = 0;
        c.y = 0.7;
        c.z = 0;
        c.prevZ = 0;
        c.phase = 0;
        c.pulled = false;
      }
    );

    this.magnets = new ObjectPool<MagnetEntity>(
      16,
      () => ({
        active: false,
        kind: 'magnet',
        lane: 0,
        y: 0,
        z: 0,
        prevZ: 0,
        phase: 0,
      }),
      (m) => {
        m.kind = 'magnet';
        m.lane = 0;
        m.y = 0;
        m.z = 0;
        m.prevZ = 0;
        m.phase = 0;
      }
    );

    this.particles = new ObjectPool<ParticleEntity>(
      240,
      () => ({
        active: false,
        laneX: 0,
        y: 0,
        z: PLAYER_Z,
        vx: 0,
        vy: 0,
        vz: 0,
        life: 0,
        maxLife: 1,
        size: 3,
        color: '#00f0ff',
        shape: 'circle',
      }),
      (pt) => {
        pt.life = 0;
        pt.maxLife = 1;
        pt.vx = 0;
        pt.vy = 0;
        pt.vz = 0;
      }
    );

    this.afterimages = new ObjectPool<AfterimageEntity>(
      16,
      () => ({
        active: false,
        laneX: 0,
        y: 0,
        tilt: 0,
        squashX: 1,
        squashY: 1,
        isSliding: false,
        life: 0,
        maxLife: 0.25,
        color: '#00f0ff',
      }),
      (a) => {
        a.life = 0;
        a.maxLife = 0.25;
        a.isSliding = false;
      }
    );

    this.floatingTexts = new ObjectPool<FloatingTextEntity>(
      12,
      () => ({
        active: false,
        text: '',
        laneX: 0,
        y: 1.5,
        z: PLAYER_Z,
        vy: 1.5,
        life: 0,
        maxLife: 0.8,
        color: '#ffd166',
      }),
      (t) => {
        t.text = '';
        t.life = 0;
        t.maxLife = 0.8;
      }
    );
  }

  setCharacter(id: string): void {
    this.character = getCharacterById(id);
  }

  setBestScore(score: number): void {
    this.bestScore = Math.max(0, score);
  }

  get speedMultiplier(): number {
    const base = 1 + (this.speed - BASE_SPEED) / 22;
    return this.player.multiplierTimer > 0 ? base * 2 : base;
  }

  startRun(): void {
    this.obstacles.resetAll();
    this.coinsPool.resetAll();
    this.magnets.resetAll();
    this.particles.resetAll();
    this.afterimages.resetAll();
    this.floatingTexts.resetAll();
    resetPlayerState(this.player);

    this.speed = BASE_SPEED;
    this.distance = 0;
    this.score = 0;
    this.coins = 0;
    this.coinCombo = 0;
    this.coinComboTimer = 0;
    this.hitstopTimer = 0;
    this.shakeTimer = 0;
    this.shakeIntensity = 0;
    this.waveIndex = 0;
    this.nextWaveDist = 18;
    this.afterimageSpawnTimer = 0;
    this.footstepTimer = 0;
    this.crashDelayTimer = 0;
    this.skyCoinStreamTimer = 0;
    this.skyCoinStreamLane = 0;
    this.skyCoinStreamCount = 0;
    // Opening chase: chaser pursues behind the player for 10s, then falls back.
    this.chaserTimer = CHASE_DURATION;
    this.chaserDistance = 2.05;
    this.chaserLaneX = 0;
    this.chaserPhase = 0;
    this.chaserGrabbing = false;
    this.capturedLift = 0;
    this.stumbleTimer = 0;
    this.setMode('playing');

    // Pre-populate horizon so the opening frame immediately has exciting depth.
    this.spawnNextWave(58);
    this.spawnNextWave(86);
  }

  togglePause(): void {
    if (this.mode === 'playing') {
      if (this.player.crashed) return;
      this.setMode('paused');
    } else if (this.mode === 'paused') {
      this.setMode('playing');
    }
  }

  quitToTitle(): void {
    this.obstacles.resetAll();
    this.coinsPool.resetAll();
    this.magnets.resetAll();
    this.particles.resetAll();
    this.afterimages.resetAll();
    this.floatingTexts.resetAll();
    resetPlayerState(this.player);
    this.crashDelayTimer = 0;
    this.chaserTimer = 0;
    this.chaserDistance = 8;
    this.chaserGrabbing = false;
    this.capturedLift = 0;
    this.stumbleTimer = 0;
    this.speed = BASE_SPEED * 0.68;
    this.setMode('title');
  }

  handleAction(action: Exclude<BufferedAction, null>): void {
    if (this.mode !== 'playing') return;
    const fb = queuePlayerAction(this.player, action);
    if (fb.jumped) {
      this.spawnBurst(this.player.laneX, 0.1, PLAYER_Z, 8, this.character.secondary, 'circle', 3.8);
      this.events.onJump?.();
    }
    if (fb.slid) {
      this.spawnBurst(this.player.laneX, 0.12, PLAYER_Z, 8, this.character.primary, 'spark', 4.2);
      this.events.onSlide?.();
    }
    if (fb.switched) {
      this.spawnAfterimage();
      this.events.onLaneSwitch?.();
    }
  }

  step(dt: number): void {
    this.elapsedTime += dt;

    // Gentle live scrolling backdrop on title & gameover screens.
    if (this.mode === 'title') {
      this.worldScroll += BASE_SPEED * 0.65 * dt;
      this.player.runPhase += dt * 10.5;
      this.stepParticles(dt);
      return;
    }

    if (this.mode === 'paused') {
      return;
    }

    if (this.shakeTimer > 0) {
      this.shakeTimer = Math.max(0, this.shakeTimer - dt);
    }

    if (this.mode === 'gameover') {
      // Keep the chaser gripping & lifting the player visibly on Game Over!
      if (this.chaserGrabbing) {
        this.chaserDistance += (0.85 - this.chaserDistance) * Math.min(1, dt * 8);
        this.chaserLaneX += (this.player.laneX - this.chaserLaneX) * Math.min(1, dt * 10);
        this.capturedLift += (0.82 - this.capturedLift) * Math.min(1, dt * 7);
        this.player.y = 0;
      } else {
        stepPlayerPhysics(this.player, dt, 0);
      }
      this.stepParticles(dt);
      this.stepFloatingTexts(dt);
      this.stepAfterimages(dt);
      return;
    }

    // Playing state.
    if (this.hitstopTimer > 0) {
      this.hitstopTimer = Math.max(0, this.hitstopTimer - dt);
      this.stepParticles(dt);
      return;
    }

    if (this.crashDelayTimer > 0) {
      this.crashDelayTimer -= dt;
      // Chaser rushes straight up behind player and begins lifting them!
      this.chaserDistance += (0.85 - this.chaserDistance) * Math.min(1, dt * 12);
      this.chaserLaneX += (this.player.laneX - this.chaserLaneX) * Math.min(1, dt * 14);
      this.chaserPhase += dt * 16;
      if (this.chaserDistance < 1.35) {
        this.chaserGrabbing = true;
        this.capturedLift += (0.82 - this.capturedLift) * Math.min(1, dt * 8);
        this.player.y = 0;
      } else {
        stepPlayerPhysics(this.player, dt, 0);
      }
      this.stepParticles(dt);
      this.stepAfterimages(dt);
      this.stepFloatingTexts(dt);
      if (this.crashDelayTimer <= 0) {
        this.chaserGrabbing = true;
        this.setMode('gameover');
      }
      return;
    }

    // Asymptotic smooth speed ramp.
    const targetSpeed = BASE_SPEED + (MAX_SPEED - BASE_SPEED) * (1 - Math.exp(-this.distance / 1150));
    this.speed += (targetSpeed - this.speed) * Math.min(1, dt * 1.4);

    const dz = this.speed * dt;
    this.worldScroll += dz;
    this.distance += dz * 0.55;
    this.score += dz * 0.85 * this.speedMultiplier;

    if (this.coinComboTimer > 0) {
      this.coinComboTimer -= dt;
      if (this.coinComboTimer <= 0) {
        this.coinCombo = 0;
      }
    }

    // Update chaser pursuit timer & smooth distance follow.
    if (this.stumbleTimer > 0) {
      this.stumbleTimer = Math.max(0, this.stumbleTimer - dt);
    }
    if (this.chaserTimer > 0) {
      this.chaserTimer = Math.max(0, this.chaserTimer - dt);
      // Gradually slips slightly back over the 10s chase before disappearing.
      const progress = 1 - this.chaserTimer / CHASE_DURATION;
      const targetDist = 2.75 + progress * 1.4;
      this.chaserDistance += (targetDist - this.chaserDistance) * Math.min(1, dt * 5);
    } else {
      this.chaserDistance += (8.5 - this.chaserDistance) * Math.min(1, dt * 1.8);
    }
    this.chaserLaneX += (this.player.laneX - this.chaserLaneX) * Math.min(1, dt * 7.5);
    this.chaserPhase += dt * (9 + this.speed * 0.16);

    // Compute ground support height from train roofs & climbable ramps.
    const supportHeight = getSupportHeight(this.player, this.obstacles.items);

    // Player physics.
    const fb = stepPlayerPhysics(this.player, dt, this.speed, supportHeight);
    if (fb.jumped) this.events.onJump?.();
    if (fb.slid) this.events.onSlide?.();
    if (fb.switched) {
      this.spawnAfterimage();
      this.events.onLaneSwitch?.();
    }
    if (fb.landed) {
      this.spawnBurst(this.player.laneX, 0.08, PLAYER_Z, 10, this.character.secondary, 'circle', 3.4);
      this.events.onLand?.();
    }

    // Afterimages when switching lanes fast or sliding.
    this.afterimageSpawnTimer -= dt;
    if (
      this.afterimageSpawnTimer <= 0 &&
      (Math.abs(this.player.tilt) > 0.25 || this.player.slideTimer > 0 || this.speed > 40)
    ) {
      this.spawnAfterimage();
      this.afterimageSpawnTimer = 0.055;
    }

    // Runner trail & footstep sparks matching character trail style.
    this.footstepTimer -= dt;
    if (this.footstepTimer <= 0 && this.player.y <= 0.15) {
      const shape =
        this.character.trail === 'crystal'
          ? 'diamond'
          : this.character.trail === 'arc' || this.character.trail === 'spark'
            ? 'spark'
            : 'circle';
      this.spawnTrailParticle(
        this.player.laneX + (Math.random() - 0.5) * 0.22,
        this.player.slideTimer > 0 ? 0.08 : 0.14,
        PLAYER_Z + 0.1,
        shape
      );
      this.footstepTimer = this.player.slideTimer > 0 ? 0.022 : 0.048;
    }

    // Spawner (ground obstacles continue, plus continuous sky coins during Jetpack!)
    this.nextWaveDist -= dz;
    if (this.nextWaveDist <= 0) {
      const spacing = this.spawnNextWave(Z_FAR);
      this.nextWaveDist = spacing;
    }

    if (this.player.jetpackTimer > 0.65) {
      this.skyCoinStreamTimer -= dz;
      if (this.skyCoinStreamTimer <= 0) {
        this.skyCoinStreamTimer = 3.2;
        const c = this.coinsPool.acquire();
        if (c) {
          c.laneX = this.skyCoinStreamLane;
          c.y = JETPACK_ALTITUDE + 0.6;
          c.z = 56;
          c.prevZ = 56;
          c.phase = 0;
          c.pulled = false;
        }
        this.skyCoinStreamCount++;
        if (this.skyCoinStreamCount % 9 === 0) {
          const nextLane = LANE_INDICES[Math.floor(Math.random() * LANE_INDICES.length)];
          this.skyCoinStreamLane = nextLane;
        }
      }
    }

    // Move obstacles & check collisions.
    let crashedNow = false;
    this.obstacles.forEachActive((obs, idx) => {
      obs.prevZ = obs.z;
      obs.z -= dz;

      if (!crashedNow && checkObstacleCollision(this.player, obs)) {
        const canStumble = obs.kind !== 'train' && this.chaserTimer <= 0;
        if (canStumble) {
          // Stumble! Consume barrier and summon the chaser for 10s.
          this.triggerStumble(obs);
          this.obstacles.releaseAt(idx);
          return;
        }
        crashedNow = true;
        this.triggerCrash(obs);
        return;
      }

      // Near-miss bonus toast when passing closely beside/under/over an obstacle.
      if (
        !obs.nearMissed &&
        obs.z + obs.length < PLAYER_Z - 0.5 &&
        Math.abs(this.player.laneX - obs.lane) < 0.72
      ) {
        obs.nearMissed = true;
        if (obs.kind !== 'train') {
          this.score += 25;
          this.spawnText('+25', obs.lane, 2.2, PLAYER_Z + 1, '#00f0ff');
        }
      }

      if (obs.z + obs.length < -3) {
        this.obstacles.releaseAt(idx);
      }
    });

    if (crashedNow) return;

    // Move coins & magnet attraction.
    const magnetOn = this.player.magnetTimer > 0;
    this.coinsPool.forEachActive((coin, idx) => {
      coin.prevZ = coin.z;
      coin.z -= dz;
      coin.phase += dt * 5.2;

      if (magnetOn && coin.z > PLAYER_Z - 2 && coin.z < PLAYER_Z + MAGNET_RANGE) {
        coin.pulled = true;
        const pull = 1 - Math.exp(-15 * dt);
        coin.laneX += (this.player.laneX - coin.laneX) * pull;
        const targetY = this.player.y + (this.player.slideTimer > 0 ? 0.55 : 1.0);
        coin.y += (targetY - coin.y) * pull;
        coin.z += (PLAYER_Z - coin.z) * (1 - Math.exp(-7 * dt));
      } else {
        coin.pulled = false;
      }

      if (checkCoinPickup(this.player, coin)) {
        this.coins++;
        this.coinCombo = Math.min(16, this.coinCombo + 1);
        this.coinComboTimer = 1.6;
        const bonus = 10 + Math.min(15, this.coinCombo);
        this.score += bonus;
        this.spawnBurst(coin.laneX, coin.y, PLAYER_Z, 5, '#ffd166', 'diamond', 2.8);
        this.coinsPool.releaseAt(idx);
        this.events.onCoin?.(this.coinCombo);
        return;
      }

      if (coin.z < -2.5) {
        this.coinsPool.releaseAt(idx);
      }
    });

    // Move magnets.
    this.magnets.forEachActive((mag, idx) => {
      mag.prevZ = mag.z;
      mag.z -= dz;
      mag.phase += dt * 4.5;

      if (checkMagnetPickup(this.player, mag)) {
        this.activatePowerup(mag.kind, mag.lane, mag.y);
        this.magnets.releaseAt(idx);
        this.events.onMagnet?.();
        return;
      }

      if (mag.z < -2.5) {
        this.magnets.releaseAt(idx);
      }
    });

    this.stepParticles(dt);
    this.stepAfterimages(dt);
    this.stepFloatingTexts(dt);
  }

  getHudSnapshot(): HudSnapshot {
    return {
      mode: this.mode,
      score: Math.floor(this.score),
      coins: this.coins,
      distance: Math.floor(this.distance),
      speedMultiplier: Math.round(this.speedMultiplier * 10) / 10,
      magnetRatio: Math.max(0, Math.min(1, this.player.magnetTimer / MAGNET_DURATION)),
      multiplierRatio: Math.max(0, Math.min(1, this.player.multiplierTimer / MULTIPLIER_DURATION)),
      bootsRatio: Math.max(0, Math.min(1, this.player.bootsTimer / BOOTS_DURATION)),
      rocketRatio: Math.max(0, Math.min(1, this.player.rocketTimer / ROCKET_DURATION)),
      jetpackRatio: Math.max(0, Math.min(1, this.player.jetpackTimer / JETPACK_DURATION)),
      bestScore: Math.max(this.bestScore, Math.floor(this.score)),
      characterId: this.character.id,
    };
  }

  useItem(kind: PowerupKind): boolean {
    if (this.mode !== 'playing' || this.player.crashed) return false;
    this.activatePowerup(kind, this.player.targetLane, this.player.y);
    this.events.onMagnet?.();
    return true;
  }

  private activatePowerup(kind: PowerupKind, lane: LaneIndex, y: number): void {
    const labelY = Math.max(2.3, y + 1.8);
    if (kind === 'magnet') {
      this.player.magnetTimer = MAGNET_DURATION;
      this.spawnBurst(lane, y + 1.0, PLAYER_Z, 16, '#00f0ff', 'diamond', 4.6);
      this.spawnText('MAGNET!', lane, labelY, PLAYER_Z + 1, '#00f0ff');
    } else if (kind === 'multiplier') {
      this.player.multiplierTimer = MULTIPLIER_DURATION;
      this.spawnBurst(lane, y + 1.0, PLAYER_Z, 18, '#ffd166', 'diamond', 4.8);
      this.spawnText('2X SCORE!', lane, labelY, PLAYER_Z + 1, '#ffd166');
    } else if (kind === 'boots') {
      this.player.bootsTimer = BOOTS_DURATION;
      this.spawnBurst(lane, y + 1.0, PLAYER_Z, 16, '#a6ff00', 'spark', 4.8);
      this.spawnText('SUPER BOOTS!', lane, labelY, PLAYER_Z + 1, '#a6ff00');
    } else if (kind === 'rocket') {
      this.player.rocketTimer = ROCKET_DURATION;
      this.player.jetpackTimer = 0;
      this.spawnBurst(lane, y + 1.0, PLAYER_Z, 24, '#ff7a18', 'spark', 5.8);
      this.spawnText('ROCKET BOOST!', lane, labelY, PLAYER_Z + 1, '#ff7a18');
      this.spawnRocketSkyRewards();
    } else if (kind === 'jetpack') {
      this.player.jetpackTimer = JETPACK_DURATION;
      this.player.rocketTimer = 0;
      this.skyCoinStreamTimer = 0;
      this.skyCoinStreamLane = this.player.targetLane;
      this.skyCoinStreamCount = 0;
      this.spawnBurst(lane, y + 1.0, PLAYER_Z, 22, '#ff2d95', 'diamond', 5.5);
      this.spawnText('JETPACK!', lane, labelY, PLAYER_Z + 1, '#ff2d95');
    }
  }

  /**
   * Rocket sky event: 3 full parallel sky rows of coins across all 3 lanes,
   * ending with 3 DIFFERENT powerups (1 per lane) at the end of the run!
   */
  private spawnRocketSkyRewards(): void {
    const startZ = 20;
    const rows = 14;
    const stepZ = 4.6;
    const endZ = startZ + rows * stepZ;

    for (const lane of LANE_INDICES) {
      for (let i = 0; i < rows; i++) {
        const c = this.coinsPool.acquire();
        if (!c) break;
        c.laneX = lane;
        c.y = ROCKET_ALTITUDE + 0.55;
        c.z = startZ + i * stepZ;
        c.prevZ = c.z;
        c.phase = i * 0.35;
        c.pulled = false;
      }
    }

    const endTriplet: readonly PowerupKind[] = ['magnet', 'multiplier', 'boots'];
    for (let i = 0; i < LANE_INDICES.length; i++) {
      const m = this.magnets.acquire();
      if (!m) break;
      m.kind = endTriplet[i];
      m.lane = LANE_INDICES[i];
      m.y = ROCKET_ALTITUDE;
      m.z = endZ;
      m.prevZ = endZ;
      m.phase = i * 1.1;
    }
  }

  private setMode(mode: GameMode): void {
    this.mode = mode;
    this.events.onModeChange?.(mode);
  }

  private spawnNextWave(spawnZ: number): number {
    const plan = generateWave(spawnZ, this.speed, this.waveIndex++);
    for (const spec of plan.obstacles) {
      const obs = this.obstacles.acquire();
      if (!obs) break;
      obs.kind = spec.kind;
      obs.lane = spec.lane;
      obs.baseY = spec.baseY;
      obs.z = spec.z;
      obs.prevZ = spec.z;
      obs.length = spec.length;
      obs.width = spec.width;
      obs.height = spec.height;
      obs.nearMissed = false;
    }
    for (const spec of plan.coins) {
      const c = this.coinsPool.acquire();
      if (!c) break;
      c.laneX = spec.laneX;
      c.y = spec.y;
      c.z = spec.z;
      c.prevZ = spec.z;
      c.phase = spec.z * 0.2;
      c.pulled = false;
    }
    if (plan.magnet) {
      const m = this.magnets.acquire();
      if (m) {
        m.kind = plan.magnet.kind;
        m.lane = plan.magnet.lane;
        m.y = plan.magnet.y;
        m.z = plan.magnet.z;
        m.prevZ = plan.magnet.z;
        m.phase = 0;
      }
    }
    return plan.spacing;
  }

  private triggerStumble(obs: ObstacleEntity): void {
    this.stumbleTimer = 0.45;
    this.chaserTimer = CHASE_DURATION;
    this.chaserDistance = Math.min(this.chaserDistance, 3.6);
    this.speed = Math.max(BASE_SPEED * 0.86, this.speed - 4.5);
    this.shakeTimer = 0.24;
    this.shakeIntensity = 7;
    this.spawnBurst(obs.lane, 0.9, PLAYER_Z, 12, '#ff9e2c', 'spark', 4.5);
    this.spawnText('WATCH OUT!', this.player.laneX, 2.3, PLAYER_Z + 1, '#ff9e2c');
    this.events.onCrash?.();
  }

  private triggerCrash(obs: ObstacleEntity): void {
    this.player.crashed = true;
    const pushDir = this.player.laneX >= obs.lane ? 1 : -1;
    this.player.crashVx = pushDir * 1.4;
    this.player.crashVy = 4.5;
    this.chaserDistance = Math.min(this.chaserDistance, 3.2);
    this.hitstopTimer = 0.085;
    this.shakeTimer = 0.42;
    this.shakeIntensity = 12;
    this.crashDelayTimer = 0.85;
    this.spawnBurst(this.player.laneX, Math.max(0.8, this.player.y + 0.8), PLAYER_Z, 28, '#ff2d95', 'spark', 6.5);
    this.spawnBurst(this.player.laneX, Math.max(0.8, this.player.y + 0.8), PLAYER_Z, 18, '#00f0ff', 'diamond', 5.5);
    this.events.onCrash?.();
  }

  private spawnAfterimage(): void {
    const a = this.afterimages.acquire();
    if (!a) return;
    a.laneX = this.player.laneX;
    a.y = this.player.y;
    a.tilt = this.player.tilt;
    a.squashX = this.player.squashX;
    a.squashY = this.player.squashY;
    a.isSliding = this.player.slideTimer > 0 && this.player.y <= 0.12;
    a.life = 0.22;
    a.maxLife = 0.22;
    a.color = this.character.secondary;
  }

  private spawnTrailParticle(
    laneX: number,
    y: number,
    z: number,
    shape: ParticleEntity['shape']
  ): void {
    const pt = this.particles.acquire();
    if (!pt) return;
    pt.laneX = laneX;
    pt.y = y;
    pt.z = z;
    pt.vx = (Math.random() - 0.5) * 1.4;
    pt.vy = 0.8 + Math.random() * 1.8;
    pt.vz = -this.speed * 0.25;
    pt.life = 0.34 + Math.random() * 0.16;
    pt.maxLife = pt.life;
    pt.size = 3 + Math.random() * 3;
    pt.color = Math.random() < 0.5 ? this.character.primary : this.character.secondary;
    pt.shape = shape;
  }

  private spawnBurst(
    laneX: number,
    y: number,
    z: number,
    count: number,
    color: string,
    shape: ParticleEntity['shape'],
    spread: number
  ): void {
    for (let i = 0; i < count; i++) {
      const pt = this.particles.acquire();
      if (!pt) return;
      const angle = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.5;
      pt.laneX = laneX;
      pt.y = y;
      pt.z = z;
      pt.vx = Math.cos(angle) * spread * 0.55;
      pt.vy = Math.abs(Math.sin(angle)) * spread * 0.8 + 1.2;
      pt.vz = (Math.random() - 0.5) * 4;
      pt.life = 0.35 + Math.random() * 0.28;
      pt.maxLife = pt.life;
      pt.size = 3 + Math.random() * 4;
      pt.color = color;
      pt.shape = shape;
    }
  }

  private spawnText(text: string, laneX: number, y: number, z: number, color: string): void {
    const t = this.floatingTexts.acquire();
    if (!t) return;
    t.text = text;
    t.laneX = laneX;
    t.y = y;
    t.z = z;
    t.vy = 2.4;
    t.life = 0.65;
    t.maxLife = 0.65;
    t.color = color;
  }

  private stepParticles(dt: number): void {
    this.particles.forEachActive((pt, idx) => {
      pt.life -= dt;
      if (pt.life <= 0) {
        this.particles.releaseAt(idx);
        return;
      }
      pt.laneX += pt.vx * dt;
      pt.y = Math.max(0, pt.y + pt.vy * dt);
      pt.z += pt.vz * dt;
      pt.vy -= 12 * dt;
    });
  }

  private stepAfterimages(dt: number): void {
    this.afterimages.forEachActive((a, idx) => {
      a.life -= dt;
      if (a.life <= 0) {
        this.afterimages.releaseAt(idx);
      }
    });
  }

  private stepFloatingTexts(dt: number): void {
    this.floatingTexts.forEachActive((t, idx) => {
      t.life -= dt;
      if (t.life <= 0) {
        this.floatingTexts.releaseAt(idx);
        return;
      }
      t.y += t.vy * dt;
    });
  }
}
