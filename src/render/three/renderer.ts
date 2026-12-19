import * as THREE from 'three';
import type { GameSimulation } from '../../engine/game.ts';
import { PLAYER_Z } from '../../engine/projection.ts';
import { ThreeAssetLibrary, type ModelSlot } from './assets.ts';
import { Chaser3D } from './chaser3d.ts';
import { Runner3D } from './runner3d.ts';
import { createTrackBedTexture } from './textures.ts';

const LANE_SPACING = 2.55;
const WORLD_Z_OFFSET = -2.2;
const STREET_SEGMENT_LENGTH = 12;
const STREET_SEGMENT_COUNT = 13;

interface StreetPropRow {
  group: THREE.Group;
  z: number;
  leftSlot: ModelSlot;
  rightSlot: ModelSlot;
  leftMesh: THREE.Group;
  rightMesh: THREE.Group;
  leftTree: THREE.Group;
  rightLamp: THREE.Group;
}

/**
 * Full Three.js 3D renderer with automatic `.glb` asset overrides from `/models/`.
 * Falls back gracefully to crafted stylized low-poly buildings, trains, trees, and lamps.
 */
export class ThreeGameRenderer {
  private readonly renderer: THREE.WebGLRenderer;
  private readonly scene = new THREE.Scene();
  private readonly camera: THREE.PerspectiveCamera;
  private readonly assets = new ThreeAssetLibrary();
  private readonly runner: Runner3D;
  private readonly chaser: Chaser3D;
  private readonly trackTex: THREE.CanvasTexture;

  private readonly streetRows: StreetPropRow[] = [];
  private readonly obstacleMeshes = new Map<number, { kind: string; obj: THREE.Group }>();
  private readonly coinMeshes = new Map<number, THREE.Group>();
  private readonly magnetMeshes = new Map<
    number,
    { kind: ModelSlot; obj: THREE.Group; ringOuter: THREE.Mesh; ringGround: THREE.Mesh; inner: THREE.Group }
  >();
  private readonly particleMeshes: THREE.Mesh[] = [];
  private readonly particleGeo = new THREE.OctahedronGeometry(0.16, 0);
  private readonly magnetArcLine: THREE.Line;
  private readonly magnetArcPositions: Float32Array;

  private lastScroll = 0;
  private reducedMotion = false;

  constructor(canvas: HTMLCanvasElement, initialCharacterId: string, getInitialChar: (id: string) => import('../../data/characters.ts').CharacterDef) {
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.08;

    if (typeof window !== 'undefined' && window.matchMedia) {
      const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
      this.reducedMotion = mq.matches;
      mq.addEventListener?.('change', (ev) => {
        this.reducedMotion = ev.matches;
      });
    }

    // Vibrant Subway-Surfers-inspired sunset-teal atmospheric sky & fog
    this.scene.background = createSkyGradientTexture();
    this.scene.fog = new THREE.Fog('#e6879c', 42, 138);

    this.camera = new THREE.PerspectiveCamera(58, 16 / 9, 0.2, 220);
    this.camera.position.set(0, 6.4, 9.2);
    this.camera.lookAt(0, 2.1, -18);

    // Three-point stylized daylight/sunset lighting
    const hemi = new THREE.HemisphereLight('#a8f0ff', '#ff9e7d', 1.15);
    this.scene.add(hemi);

    const sun = new THREE.DirectionalLight('#fff0cc', 1.9);
    sun.position.set(22, 34, 24);
    sun.castShadow = true;
    sun.shadow.mapSize.set(1024, 1024);
    sun.shadow.camera.near = 2;
    sun.shadow.camera.far = 110;
    const d = 24;
    sun.shadow.camera.left = -d;
    sun.shadow.camera.right = d;
    sun.shadow.camera.top = d;
    sun.shadow.camera.bottom = -d;
    sun.shadow.bias = -0.0005;
    this.scene.add(sun);

    const rim = new THREE.DirectionalLight('#00f0ff', 0.55);
    rim.position.set(-18, 14, -30);
    this.scene.add(rim);

    // Track bed + raised sidewalks
    this.trackTex = createTrackBedTexture();
    const trackMat = new THREE.MeshStandardMaterial({
      map: this.trackTex,
      roughness: 0.85,
      metalness: 0.08,
    });
    const trackWidth = LANE_SPACING * 3 + 0.8;
    const trackLength = 190;
    const trackMesh = new THREE.Mesh(new THREE.PlaneGeometry(trackWidth, trackLength), trackMat);
    trackMesh.rotation.x = -Math.PI * 0.5;
    trackMesh.position.set(0, 0, -68);
    trackMesh.receiveShadow = true;
    this.scene.add(trackMesh);

    const sidewalkMat = new THREE.MeshStandardMaterial({ color: '#c4b8c9', roughness: 0.88 });
    const curbMat = new THREE.MeshStandardMaterial({ color: '#ff9e2c', roughness: 0.65 });
    for (const side of [-1, 1]) {
      const walk = new THREE.Mesh(new THREE.BoxGeometry(22, 0.55, trackLength), sidewalkMat);
      walk.position.set(side * (trackWidth * 0.5 + 11), 0.25, -68);
      walk.receiveShadow = true;
      this.scene.add(walk);

      const curb = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.62, trackLength), curbMat);
      curb.position.set(side * (trackWidth * 0.5 + 0.16), 0.29, -68);
      curb.receiveShadow = true;
      this.scene.add(curb);
    }

    // Distant stylized skyline silhouettes (domes & towers for horizon richness)
    this.buildSkylineBackdrop();

    // Glowing sunset disk on the horizon
    const sunDisk = new THREE.Mesh(
      new THREE.CircleGeometry(18, 36),
      new THREE.MeshBasicMaterial({ color: '#ffd166', fog: false })
    );
    sunDisk.position.set(0, 14, -148);
    this.scene.add(sunDisk);

    // Populate flanked street buildings, trees & street lamps
    this.buildStreetRows();

    // 3D Articulated Cyber Runner + Inspector Chaser
    this.runner = new Runner3D(getInitialChar(initialCharacterId));
    this.scene.add(this.runner.root);

    this.chaser = new Chaser3D();
    this.scene.add(this.chaser.root);

    // Pre-allocate small particle mesh pool (mirrors active GameSimulation particles)
    for (let i = 0; i < 64; i++) {
      const m = new THREE.Mesh(
        this.particleGeo,
        new THREE.MeshBasicMaterial({ color: '#00f0ff', transparent: true, opacity: 1 })
      );
      m.visible = false;
      this.scene.add(m);
      this.particleMeshes.push(m);
    }

    // Magnet pull arc line buffer
    this.magnetArcPositions = new Float32Array(24 * 6 * 3);
    const arcGeo = new THREE.BufferGeometry();
    arcGeo.setAttribute('position', new THREE.BufferAttribute(this.magnetArcPositions, 3));
    arcGeo.setDrawRange(0, 0);
    this.magnetArcLine = new THREE.LineSegments(
      arcGeo,
      new THREE.LineBasicMaterial({ color: '#00f0ff', transparent: true, opacity: 0.9 })
    );
    this.scene.add(this.magnetArcLine);

    // Hot-swap prototypes whenever optional `.glb` overrides finish loading!
    this.assets.onAssetUpdated((slot) => this.handleAssetOverride(slot));
    void this.assets.loadOptionalGlbOverrides();

    this.resize();
  }

  resize(): void {
    const width = Math.max(320, window.innerWidth);
    const height = Math.max(400, window.innerHeight);
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.renderer.setPixelRatio(dpr);
    this.renderer.setSize(width, height, false);
    this.camera.aspect = width / height;
    this.camera.fov = height > width * 1.05 ? 66 : 56;
    this.camera.updateProjectionMatrix();
  }

  render(sim: GameSimulation, _beatPulse: number): void {
    const deltaScroll = Math.max(0, sim.worldScroll - this.lastScroll);
    this.lastScroll = sim.worldScroll;

    // Scroll track texture cleanly
    this.trackTex.offset.y += deltaScroll * 0.082;

    // Scroll & recycle flanked street buildings, trees & lamps
    for (const row of this.streetRows) {
      row.z += deltaScroll;
      if (row.z > 20) {
        row.z -= STREET_SEGMENT_COUNT * STREET_SEGMENT_LENGTH;
      }
      row.group.position.z = row.z;
    }

    // Update 3D runner
    this.runner.applyCharacter(sim.character);
    const playerWorldX = sim.player.laneX * LANE_SPACING;
    const playerWorldZ = WORLD_Z_OFFSET;
    this.runner.update(sim.player, playerWorldX, playerWorldZ, sim.elapsedTime, sim.capturedLift);

    // Update 3D chaser behind the runner (offset slightly to keep runner fully visible!)
    const chaserVisible = sim.mode !== 'title' && sim.chaserDistance < 6.8;
    const chaserSideOffset = sim.chaserGrabbing ? 0.0 : 0.72;
    const chaserWorldX = sim.chaserLaneX * LANE_SPACING + chaserSideOffset;
    const chaserWorldY = sim.chaserGrabbing || sim.player.y <= 6.2 ? sim.player.y : 0;
    const chaserWorldZ = playerWorldZ + sim.chaserDistance;
    this.chaser.root.position.y += (chaserWorldY - this.chaser.root.position.y) * 0.16;
    this.chaser.update(
      chaserVisible,
      chaserWorldX,
      chaserWorldZ,
      sim.chaserPhase,
      sim.elapsedTime,
      sim.chaserGrabbing,
      this.chaser.root.position.y
    );

    // Smooth chase camera (elevated slightly so both runner and chaser read clearly;
    // frames capture/lift on the left side during Game Over so the right-side modal never hides it!)
    const isCaptureView = sim.chaserGrabbing || (sim.mode === 'gameover' && sim.player.crashed);
    const camTargetX =
      sim.mode === 'title'
        ? 0.65 * Math.sin(sim.elapsedTime * 0.45)
        : isCaptureView
          ? playerWorldX + 2.8
          : playerWorldX * 0.42;
    const isSkyFlight = sim.player.rocketTimer > 0 || sim.player.jetpackTimer > 0;
    const camTargetY =
      sim.mode === 'title'
        ? 5.6
        : isCaptureView
          ? 3.5
          : isSkyFlight
            ? Math.max(6.7, sim.player.y + 4.4)
            : 6.7 + sim.player.y * 0.55;
    const camTargetZ =
      sim.mode === 'title'
        ? 7.6
        : isCaptureView
          ? 7.2
          : isSkyFlight
            ? 12.2
            : 10.1;
    this.camera.position.x += (camTargetX - this.camera.position.x) * 0.12;
    this.camera.position.y += (camTargetY - this.camera.position.y) * 0.12;
    this.camera.position.z += (camTargetZ - this.camera.position.z) * 0.12;

    let shakeX = 0;
    let shakeY = 0;
    if (!this.reducedMotion && sim.shakeTimer > 0) {
      const decay = sim.shakeTimer / 0.42;
      shakeX = (Math.random() - 0.5) * 0.7 * decay;
      shakeY = (Math.random() - 0.5) * 0.5 * decay;
    }
    this.camera.position.x += shakeX;
    this.camera.position.y += shakeY;
    if (isCaptureView) {
      // Shift lookAt target right so the captured runner + chaser sit in the unobstructed left half.
      this.camera.lookAt(playerWorldX + 1.8, 1.85, playerWorldZ + 0.35);
    } else {
      const lookY = isSkyFlight ? sim.player.y - 0.6 : 1.8 + sim.player.y * 0.45;
      this.camera.lookAt(playerWorldX * 0.25, lookY, -20);
    }

    // Sync obstacles
    for (let i = 0; i < sim.obstacles.items.length; i++) {
      const obs = sim.obstacles.items[i];
      const existing = this.obstacleMeshes.get(i);
      if (!obs.active) {
        if (existing) existing.obj.visible = false;
        continue;
      }

      const slot: ModelSlot =
        obs.kind === 'train'
          ? 'train'
          : obs.kind === 'ramp'
            ? 'ramp'
            : obs.kind === 'high_gate'
              ? 'gate'
              : 'barrier';
      let entry = existing;
      if (!entry || entry.kind !== slot) {
        if (entry) this.scene.remove(entry.obj);
        const obj = this.assets.clone(slot);
        this.scene.add(obj);
        entry = { kind: slot, obj };
        this.obstacleMeshes.set(i, entry);
      }

      entry.obj.visible = true;
      const worldZ = playerWorldZ - (obs.z - PLAYER_Z);
      entry.obj.position.set(obs.lane * LANE_SPACING, obs.baseY, obs.kind === 'train' ? worldZ - obs.length : worldZ);
    }

    // Sync coins
    for (let i = 0; i < sim.coinsPool.items.length; i++) {
      const coin = sim.coinsPool.items[i];
      let mesh = this.coinMeshes.get(i);
      if (!coin.active) {
        if (mesh) mesh.visible = false;
        continue;
      }
      if (!mesh) {
        mesh = this.assets.clone('coin');
        this.scene.add(mesh);
        this.coinMeshes.set(i, mesh);
      }
      mesh.visible = true;
      const worldZ = playerWorldZ - (coin.z - PLAYER_Z);
      mesh.position.set(coin.laneX * LANE_SPACING, coin.y + Math.sin(coin.phase) * 0.14, worldZ);
      mesh.rotation.y = coin.phase * 1.1;
    }

    // Sync powerups (magnet, 2x star, super boots, rocket, jetpack) with FLASHING GOLDEN HALO RINGS!
    for (let i = 0; i < sim.magnets.items.length; i++) {
      const mag = sim.magnets.items[i];
      const existing = this.magnetMeshes.get(i);
      if (!mag.active) {
        if (existing) existing.obj.visible = false;
        continue;
      }
      const slot: ModelSlot = mag.kind;
      let entry = existing;
      if (!entry || entry.kind !== slot) {
        if (entry) this.scene.remove(entry.obj);
        const wrapper = new THREE.Group();
        const inner = this.assets.clone(slot);
        wrapper.add(inner);

        // Flashing vertical golden halo ring around every powerup
        const ringOuter = new THREE.Mesh(
          new THREE.TorusGeometry(1.05, 0.085, 10, 28),
          new THREE.MeshBasicMaterial({
            color: '#ffd166',
            transparent: true,
            opacity: 0.92,
          })
        );
        wrapper.add(ringOuter);

        // Flashing horizontal beacon ring underneath
        const ringGround = new THREE.Mesh(
          new THREE.TorusGeometry(0.95, 0.06, 8, 24),
          new THREE.MeshBasicMaterial({
            color: '#ffe57f',
            transparent: true,
            opacity: 0.78,
          })
        );
        ringGround.rotation.x = Math.PI * 0.5;
        ringGround.position.y = -0.65;
        wrapper.add(ringGround);

        this.scene.add(wrapper);
        entry = { kind: slot, obj: wrapper, ringOuter, ringGround, inner };
        this.magnetMeshes.set(i, entry);
      }

      entry.obj.visible = true;
      const worldZ = playerWorldZ - (mag.z - PLAYER_Z);
      entry.obj.position.set(mag.lane * LANE_SPACING, mag.y + 1.05 + Math.sin(mag.phase) * 0.2, worldZ);
      entry.inner.rotation.y = mag.phase * 1.15;

      // High-visibility flashing gold pulse!
      const flash = Math.sin(sim.elapsedTime * 11 + i) > 0;
      const pulseScale = 0.96 + 0.22 * Math.abs(Math.sin(sim.elapsedTime * 6 + i));
      entry.ringOuter.scale.setScalar(pulseScale);
      entry.ringOuter.rotation.y = -sim.elapsedTime * 2.2;
      const matOuter = entry.ringOuter.material as THREE.MeshBasicMaterial;
      matOuter.color.set(flash ? '#fff59d' : '#ffae00');
      matOuter.opacity = flash ? 0.98 : 0.45;

      entry.ringGround.scale.setScalar(0.85 + 0.35 * ((sim.elapsedTime * 1.8 + i * 0.3) % 1));
      const matGround = entry.ringGround.material as THREE.MeshBasicMaterial;
      matGround.opacity = 1 - ((sim.elapsedTime * 1.8 + i * 0.3) % 1);
    }

    // Sync cosmetic particles (capped at 64 visible 3D shards)
    let pOut = 0;
    for (let i = 0; i < sim.particles.items.length && pOut < this.particleMeshes.length; i++) {
      const pt = sim.particles.items[i];
      if (!pt.active) continue;
      const mesh = this.particleMeshes[pOut++];
      mesh.visible = true;
      const worldZ = playerWorldZ - (pt.z - PLAYER_Z);
      mesh.position.set(pt.laneX * LANE_SPACING, pt.y, worldZ);
      const alpha = Math.max(0.05, pt.life / pt.maxLife);
      mesh.scale.setScalar((pt.size / 4) * alpha + 0.25);
      const mat = mesh.material as THREE.MeshBasicMaterial;
      mat.color.set(pt.color);
      mat.opacity = alpha;
    }
    for (; pOut < this.particleMeshes.length; pOut++) {
      this.particleMeshes[pOut].visible = false;
    }

    // Magnet pull beams
    let vCount = 0;
    if (sim.player.magnetTimer > 0) {
      const pX = playerWorldX;
      const pY = sim.player.y + 1.05;
      const pZ = playerWorldZ;
      for (let i = 0; i < sim.coinsPool.items.length && vCount + 2 < 24 * 6; i++) {
        const coin = sim.coinsPool.items[i];
        if (!coin.active || !coin.pulled) continue;
        const base = vCount * 3;
        this.magnetArcPositions[base] = pX;
        this.magnetArcPositions[base + 1] = pY;
        this.magnetArcPositions[base + 2] = pZ;
        this.magnetArcPositions[base + 3] = coin.laneX * LANE_SPACING;
        this.magnetArcPositions[base + 4] = coin.y;
        this.magnetArcPositions[base + 5] = playerWorldZ - (coin.z - PLAYER_Z);
        vCount += 2;
      }
      this.magnetArcLine.geometry.attributes.position.needsUpdate = true;
    }
    this.magnetArcLine.geometry.setDrawRange(0, vCount);

    this.renderer.render(this.scene, this.camera);
  }

  private buildStreetRows(): void {
    const bSlots: ModelSlot[] = ['building_a', 'building_b', 'building_c', 'building_d'];
    const trackEdge = LANE_SPACING * 1.5 + 0.6;

    for (let i = 0; i < STREET_SEGMENT_COUNT; i++) {
      const group = new THREE.Group();
      const z = 14 - i * STREET_SEGMENT_LENGTH;
      group.position.z = z;

      const leftSlot = bSlots[i % bSlots.length];
      const rightSlot = bSlots[(i + 2) % bSlots.length];

      const leftMesh = this.assets.clone(leftSlot);
      leftMesh.position.set(-(trackEdge + 5.9), 0.52, 0);
      group.add(leftMesh);

      const rightMesh = this.assets.clone(rightSlot);
      rightMesh.position.set(trackEdge + 5.9, 0.52, 0);
      rightMesh.rotation.y = Math.PI;
      group.add(rightMesh);

      const leftTree = this.assets.clone('tree');
      leftTree.position.set(-(trackEdge + 1.55), 0.52, i % 2 === 0 ? -4.2 : 4.2);
      group.add(leftTree);

      const rightLamp = this.assets.clone('lamp');
      rightLamp.position.set(trackEdge + 1.25, 0.52, 0);
      rightLamp.rotation.y = Math.PI;
      group.add(rightLamp);

      this.scene.add(group);
      this.streetRows.push({
        group,
        z,
        leftSlot,
        rightSlot,
        leftMesh,
        rightMesh,
        leftTree,
        rightLamp,
      });
    }
  }

  private buildSkylineBackdrop(): void {
    const mat = new THREE.MeshBasicMaterial({ color: '#4c3e75', fog: true });
    const skyline = new THREE.Group();
    const shapes: Array<[number, number, number, boolean]> = [
      [-48, 22, 14, false],
      [-32, 30, 12, true],
      [-18, 19, 11, false],
      [16, 26, 12, true],
      [34, 34, 14, false],
      [52, 20, 16, false],
    ];
    for (const [x, h, w, domed] of shapes) {
      const tower = new THREE.Mesh(new THREE.BoxGeometry(w, h, 8), mat);
      tower.position.set(x, h * 0.5, -128);
      skyline.add(tower);
      if (domed) {
        const dome = new THREE.Mesh(
          new THREE.SphereGeometry(w * 0.42, 12, 10, 0, Math.PI * 2, 0, Math.PI * 0.5),
          mat
        );
        dome.position.set(x, h, -128);
        skyline.add(dome);
      }
    }
    this.scene.add(skyline);
  }

  private handleAssetOverride(slot: ModelSlot): void {
    if (slot.startsWith('building_')) {
      for (const row of this.streetRows) {
        if (row.leftSlot === slot) {
          const pos = row.leftMesh.position.clone();
          row.group.remove(row.leftMesh);
          row.leftMesh = this.assets.clone(slot);
          row.leftMesh.position.copy(pos);
          row.group.add(row.leftMesh);
        }
        if (row.rightSlot === slot) {
          const pos = row.rightMesh.position.clone();
          const rot = row.rightMesh.rotation.clone();
          row.group.remove(row.rightMesh);
          row.rightMesh = this.assets.clone(slot);
          row.rightMesh.position.copy(pos);
          row.rightMesh.rotation.copy(rot);
          row.group.add(row.rightMesh);
        }
      }
      return;
    }

    if (slot === 'tree') {
      for (const row of this.streetRows) {
        const pos = row.leftTree.position.clone();
        row.group.remove(row.leftTree);
        row.leftTree = this.assets.clone('tree');
        row.leftTree.position.copy(pos);
        row.group.add(row.leftTree);
      }
      return;
    }

    if (slot === 'lamp') {
      for (const row of this.streetRows) {
        const pos = row.rightLamp.position.clone();
        const rot = row.rightLamp.rotation.clone();
        row.group.remove(row.rightLamp);
        row.rightLamp = this.assets.clone('lamp');
        row.rightLamp.position.copy(pos);
        row.rightLamp.rotation.copy(rot);
        row.group.add(row.rightLamp);
      }
      return;
    }

    if (slot === 'train' || slot === 'ramp' || slot === 'barrier' || slot === 'gate') {
      for (const [idx, entry] of this.obstacleMeshes.entries()) {
        if (entry.kind === slot) {
          this.scene.remove(entry.obj);
          this.obstacleMeshes.delete(idx);
        }
      }
      return;
    }

    if (slot === 'coin') {
      for (const obj of this.coinMeshes.values()) this.scene.remove(obj);
      this.coinMeshes.clear();
    } else if (
      slot === 'magnet' ||
      slot === 'multiplier' ||
      slot === 'boots' ||
      slot === 'rocket' ||
      slot === 'jetpack'
    ) {
      for (const [idx, entry] of this.magnetMeshes.entries()) {
        if (entry.kind === slot) {
          this.scene.remove(entry.obj);
          this.magnetMeshes.delete(idx);
        }
      }
    }
  }
}

function createSkyGradientTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 4;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createLinearGradient(0, 0, 0, 512);
  grad.addColorStop(0, '#0ea5e9');
  grad.addColorStop(0.32, '#5c6bc0');
  grad.addColorStop(0.62, '#c86fa0');
  grad.addColorStop(0.84, '#ff9e7d');
  grad.addColorStop(1, '#ffd166');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 4, 512);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}
