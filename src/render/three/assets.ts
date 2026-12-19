import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import {
  createBuildingFacadeTexture,
  createHazardStripeTexture,
  createOverheadGateTexture,
  createTrainSideTexture,
} from './textures.ts';

export type ModelSlot =
  | 'building_a'
  | 'building_b'
  | 'building_c'
  | 'building_d'
  | 'tree'
  | 'lamp'
  | 'train'
  | 'ramp'
  | 'barrier'
  | 'gate'
  | 'coin'
  | 'magnet'
  | 'multiplier'
  | 'boots'
  | 'rocket'
  | 'jetpack';

interface TargetSize {
  width?: number;
  height?: number;
  depth?: number;
}

/**
 * Normalizes a loaded GLB scene so its bottom center sits at (0, 0, 0)
 * and it fits proportionally within the requested target dimensions.
 */
function normalizeModel(root: THREE.Object3D, target: TargetSize): THREE.Group {
  const wrapper = new THREE.Group();
  const box = new THREE.Box3().setFromObject(root);
  const size = new THREE.Vector3();
  const center = new THREE.Vector3();
  box.getSize(size);
  box.getCenter(center);

  const safeX = Math.max(0.001, size.x);
  const safeY = Math.max(0.001, size.y);
  const safeZ = Math.max(0.001, size.z);

  let scale = 1;
  if (target.height && !target.width && !target.depth) {
    scale = target.height / safeY;
  } else {
    const sx = target.width ? target.width / safeX : Infinity;
    const sy = target.height ? target.height / safeY : Infinity;
    const sz = target.depth ? target.depth / safeZ : Infinity;
    scale = Math.min(sx, sy, sz);
    if (!Number.isFinite(scale)) scale = 1;
  }

  root.scale.setScalar(scale);
  root.position.set(-center.x * scale, -box.min.y * scale, -center.z * scale);

  root.traverse((obj) => {
    if (obj instanceof THREE.Mesh) {
      obj.castShadow = true;
      obj.receiveShadow = true;
    }
  });

  wrapper.add(root);
  return wrapper;
}

/**
 * Holds either externally dropped-in `.glb` models from `/models/*.glb`
 * or high-craft stylized low-poly procedural fallbacks so the 3D scene
 * looks rich out-of-the-box before any external assets are added.
 */
export class ThreeAssetLibrary {
  private readonly loader = new GLTFLoader();
  private readonly prototypes = new Map<ModelSlot, THREE.Group>();
  private readonly listeners = new Set<(slot: ModelSlot) => void>();

  constructor() {
    this.buildFallbacks();
  }

  onAssetUpdated(cb: (slot: ModelSlot) => void): () => void {
    this.listeners.add(cb);
    return () => this.listeners.delete(cb);
  }

  clone(slot: ModelSlot): THREE.Group {
    const proto = this.prototypes.get(slot);
    if (!proto) return new THREE.Group();
    return proto.clone(true);
  }

  /**
   * Non-blocking probe for optional user-supplied `.glb` assets in `/models/`.
   * Missing files fail silently and keep the built-in stylized 3D fallback.
   */
  async loadOptionalGlbOverrides(): Promise<void> {
    const specs: Array<{ slot: ModelSlot; file: string; target: TargetSize }> = [
      { slot: 'building_a', file: 'models/building_a.glb', target: { width: 8.5, height: 12, depth: 10 } },
      { slot: 'building_b', file: 'models/building_b.glb', target: { width: 8.5, height: 14, depth: 10 } },
      { slot: 'building_c', file: 'models/building_c.glb', target: { width: 8.5, height: 10, depth: 10 } },
      { slot: 'building_d', file: 'models/building_d.glb', target: { width: 8.5, height: 13, depth: 10 } },
      { slot: 'tree', file: 'models/tree.glb', target: { height: 5.2 } },
      { slot: 'lamp', file: 'models/lamp.glb', target: { height: 5.6 } },
      { slot: 'train', file: 'models/train.glb', target: { width: 2.35, height: 3.1, depth: 13.5 } },
      { slot: 'ramp', file: 'models/ramp.glb', target: { width: 2.35, height: 3.0, depth: 7.5 } },
      { slot: 'barrier', file: 'models/barrier.glb', target: { width: 2.15, height: 1.05, depth: 0.9 } },
      { slot: 'gate', file: 'models/gate.glb', target: { width: 2.45, height: 2.95, depth: 1.0 } },
      { slot: 'coin', file: 'models/coin.glb', target: { height: 0.95 } },
      { slot: 'magnet', file: 'models/magnet.glb', target: { height: 1.25 } },
      { slot: 'multiplier', file: 'models/multiplier.glb', target: { height: 1.25 } },
      { slot: 'boots', file: 'models/boots.glb', target: { height: 1.2 } },
      { slot: 'rocket', file: 'models/rocket.glb', target: { height: 1.5 } },
      { slot: 'jetpack', file: 'models/jetpack.glb', target: { height: 1.35 } },
    ];

    await Promise.all(
      specs.map(async ({ slot, file, target }) => {
        try {
          const url = `${import.meta.env.BASE_URL}${file}`;
          const head = await fetch(url, { method: 'HEAD' });
          const contentType = head.headers.get('content-type') ?? '';
          if (!head.ok || contentType.includes('text/html')) return;
          const gltf = await this.loader.loadAsync(url);
          const normalized = normalizeModel(gltf.scene, target);
          this.prototypes.set(slot, normalized);
          for (const cb of this.listeners) cb(slot);
        } catch {
          // Optional override absent — keep procedural fallback.
        }
      })
    );
  }

  private buildFallbacks(): void {
    // 4 distinct Subway-Surfers-inspired Mediterranean/street buildings
    this.prototypes.set(
      'building_a',
      buildLowPolyBuilding({
        width: 7.4,
        height: 11.2,
        depth: 9.2,
        wall: '#e07a5f',
        trim: '#f4f1de',
        roof: '#b8463e',
        windowCol: '#295b7a',
        accent: '#e85d04',
        rows: 3,
        cols: 3,
        pitchedRoof: true,
        balcony: true,
      })
    );

    this.prototypes.set(
      'building_b',
      buildLowPolyBuilding({
        width: 7.8,
        height: 14.0,
        depth: 9.4,
        wall: '#f2cc8f',
        trim: '#fff8e8',
        roof: '#8f3d4f',
        windowCol: '#2d466b',
        accent: '#d62828',
        rows: 4,
        cols: 3,
        pitchedRoof: false,
        balcony: true,
      })
    );

    this.prototypes.set(
      'building_c',
      buildLowPolyBuilding({
        width: 7.0,
        height: 9.4,
        depth: 8.6,
        wall: '#52b788',
        trim: '#eef7f1',
        roof: '#2d6a4f',
        windowCol: '#1d3557',
        accent: '#ff9e2c',
        rows: 2,
        cols: 2,
        pitchedRoof: true,
        balcony: false,
      })
    );

    this.prototypes.set(
      'building_d',
      buildLowPolyBuilding({
        width: 7.6,
        height: 12.6,
        depth: 9.0,
        wall: '#9b72cf',
        trim: '#f5ebff',
        roof: '#53357a',
        windowCol: '#1d3557',
        accent: '#ff2d95',
        rows: 3,
        cols: 3,
        pitchedRoof: false,
        balcony: true,
      })
    );

    this.prototypes.set('tree', buildLowPolyTree());
    this.prototypes.set('lamp', buildStreetLamp());
    this.prototypes.set('train', buildSubwayTrain());
    this.prototypes.set('ramp', buildRampMesh());
    this.prototypes.set('barrier', buildLowBarrier());
    this.prototypes.set('gate', buildOverheadGate());
    this.prototypes.set('coin', buildCoinMesh());
    this.prototypes.set('magnet', buildMagnetMesh());
    this.prototypes.set('multiplier', buildStarMultiplierMesh());
    this.prototypes.set('boots', buildSuperBootsMesh());
    this.prototypes.set('rocket', buildRocketMesh());
    this.prototypes.set('jetpack', buildJetpackMesh());
  }
}

interface BuildingSpec {
  width: number;
  height: number;
  depth: number;
  wall: string;
  trim: string;
  roof: string;
  windowCol: string;
  accent: string;
  rows: number;
  cols: number;
  pitchedRoof: boolean;
  balcony: boolean;
}

function buildLowPolyBuilding(spec: BuildingSpec): THREE.Group {
  const group = new THREE.Group();
  const facadeTex = createBuildingFacadeTexture(
    spec.wall,
    spec.trim,
    spec.windowCol,
    spec.accent,
    spec.rows,
    spec.cols
  );

  const bodyMat = new THREE.MeshStandardMaterial({ map: facadeTex, roughness: 0.78, metalness: 0.04 });
  const sideMat = new THREE.MeshStandardMaterial({ color: spec.wall, roughness: 0.85, metalness: 0.02 });
  const trimMat = new THREE.MeshStandardMaterial({ color: spec.trim, roughness: 0.72 });
  const roofMat = new THREE.MeshStandardMaterial({ color: spec.roof, roughness: 0.68 });

  const body = new THREE.Mesh(new THREE.BoxGeometry(spec.width, spec.height, spec.depth), [
    bodyMat,
    bodyMat,
    sideMat,
    sideMat,
    bodyMat,
    bodyMat,
  ]);
  body.position.y = spec.height * 0.5;
  body.castShadow = true;
  body.receiveShadow = true;
  group.add(body);

  // Overhanging cornice molding
  const cornice = new THREE.Mesh(
    new THREE.BoxGeometry(spec.width + 0.65, 0.55, spec.depth + 0.65),
    trimMat
  );
  cornice.position.y = spec.height + 0.1;
  cornice.castShadow = true;
  group.add(cornice);

  // Roofline variation
  if (spec.pitchedRoof) {
    const roof = new THREE.Mesh(
      new THREE.ConeGeometry(Math.max(spec.width, spec.depth) * 0.74, 2.7, 4),
      roofMat
    );
    roof.rotation.y = Math.PI * 0.25;
    roof.position.y = spec.height + 1.65;
    roof.scale.set(spec.width / spec.depth, 1, 1);
    roof.castShadow = true;
    group.add(roof);
  } else {
    const parapet = new THREE.Mesh(
      new THREE.BoxGeometry(spec.width + 0.2, 0.9, spec.depth + 0.2),
      roofMat
    );
    parapet.position.y = spec.height + 0.75;
    parapet.castShadow = true;
    group.add(parapet);

    // Rooftop AC / water-tower silhouette for authentic street variety
    const unit = new THREE.Mesh(new THREE.BoxGeometry(2.1, 1.35, 2.2), trimMat);
    unit.position.set(1.2, spec.height + 1.6, -1.2);
    unit.castShadow = true;
    group.add(unit);
  }

  // Projecting balcony ledges facing the track
  if (spec.balcony) {
    for (let i = 0; i < 2; i++) {
      const ledge = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.3, spec.depth * 0.78), trimMat);
      ledge.position.set(spec.width * 0.5 + 0.38, spec.height * (0.44 + i * 0.32), 0);
      ledge.castShadow = true;
      group.add(ledge);

      const ledgeMir = ledge.clone();
      ledgeMir.position.x = -ledge.position.x;
      group.add(ledgeMir);
    }
  }

  return group;
}

function buildLowPolyTree(): THREE.Group {
  const group = new THREE.Group();
  const trunk = new THREE.Mesh(
    new THREE.CylinderGeometry(0.24, 0.38, 2.2, 6),
    new THREE.MeshStandardMaterial({ color: '#7a4b2a', roughness: 0.9 })
  );
  trunk.position.y = 1.1;
  trunk.castShadow = true;
  group.add(trunk);

  const leafMat1 = new THREE.MeshStandardMaterial({ color: '#2ea859', roughness: 0.78, flatShading: true });
  const leafMat2 = new THREE.MeshStandardMaterial({ color: '#52c46b', roughness: 0.75, flatShading: true });

  const crown1 = new THREE.Mesh(new THREE.DodecahedronGeometry(1.55, 0), leafMat1);
  crown1.position.set(0, 3.0, 0);
  crown1.castShadow = true;
  group.add(crown1);

  const crown2 = new THREE.Mesh(new THREE.DodecahedronGeometry(1.05, 0), leafMat2);
  crown2.position.set(0.65, 3.9, 0.35);
  crown2.castShadow = true;
  group.add(crown2);

  return group;
}

function buildStreetLamp(): THREE.Group {
  const group = new THREE.Group();
  const poleMat = new THREE.MeshStandardMaterial({ color: '#2a2444', roughness: 0.5, metalness: 0.6 });
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.14, 5.2, 8), poleMat);
  pole.position.y = 2.6;
  pole.castShadow = true;
  group.add(pole);

  const arm = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.12, 0.12), poleMat);
  arm.position.set(0.55, 5.15, 0);
  group.add(arm);

  const bulb = new THREE.Mesh(
    new THREE.SphereGeometry(0.24, 10, 10),
    new THREE.MeshStandardMaterial({
      color: '#ffe599',
      emissive: '#ffb347',
      emissiveIntensity: 1.8,
      roughness: 0.2,
    })
  );
  bulb.position.set(1.05, 4.98, 0);
  group.add(bulb);

  return group;
}

function buildSubwayTrain(): THREE.Group {
  const group = new THREE.Group();
  const w = 2.15;
  const h = 2.8;
  const len = 13.5;

  const sideTex = createTrainSideTexture('#137a63', '#ff7a18');
  const sideMat = new THREE.MeshStandardMaterial({ map: sideTex, roughness: 0.45, metalness: 0.2 });
  const frontMat = new THREE.MeshStandardMaterial({ color: '#0f6a56', roughness: 0.42, metalness: 0.22 });
  const creamMat = new THREE.MeshStandardMaterial({ color: '#f4efe6', roughness: 0.5 });
  const roofMat = new THREE.MeshStandardMaterial({ color: '#8d99ae', roughness: 0.6, metalness: 0.35 });
  const glassMat = new THREE.MeshStandardMaterial({
    color: '#2dd4bf',
    emissive: '#0891b2',
    emissiveIntensity: 0.35,
    roughness: 0.15,
    metalness: 0.6,
  });

  // Main body
  const body = new THREE.Mesh(new THREE.BoxGeometry(w, h, len), [
    sideMat,
    sideMat,
    roofMat,
    frontMat,
    frontMat,
    frontMat,
  ]);
  body.position.set(0, h * 0.5 + 0.18, len * 0.5);
  body.castShadow = true;
  body.receiveShadow = true;
  group.add(body);

  // Cream front skirt bumper
  const bumper = new THREE.Mesh(new THREE.BoxGeometry(w + 0.08, 0.72, 0.25), creamMat);
  bumper.position.set(0, 0.85, len + 0.04);
  group.add(bumper);

  // Front windshield facing player (+Z)
  const windshield = new THREE.Mesh(new THREE.BoxGeometry(w * 0.82, 0.92, 0.12), glassMat);
  windshield.position.set(0, 2.02, len + 0.04);
  group.add(windshield);

  // Roof bevel cap
  const roofCap = new THREE.Mesh(new THREE.BoxGeometry(w * 0.88, 0.34, len * 0.98), roofMat);
  roofCap.position.set(0, h + 0.32, len * 0.5);
  roofCap.castShadow = true;
  group.add(roofCap);

  // Warm tram headlight
  const lightMat = new THREE.MeshStandardMaterial({
    color: '#fff6cc',
    emissive: '#ffd166',
    emissiveIntensity: 2.0,
  });
  const headlight = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.18, 0.12, 12), lightMat);
  headlight.rotation.x = Math.PI * 0.5;
  headlight.position.set(0, 0.76, len + 0.18);
  group.add(headlight);

  // Subtle side neon/orange accent strip near base
  const stripe = new THREE.Mesh(
    new THREE.BoxGeometry(w + 0.06, 0.16, len),
    new THREE.MeshStandardMaterial({ color: '#ff7a18', roughness: 0.4 })
  );
  stripe.position.set(0, 0.48, len * 0.5);
  group.add(stripe);

  return group;
}

function buildLowBarrier(): THREE.Group {
  const group = new THREE.Group();
  const stripeTex = createHazardStripeTexture();
  const boardMat = new THREE.MeshStandardMaterial({ map: stripeTex, roughness: 0.55 });
  const legMat = new THREE.MeshStandardMaterial({ color: '#312e81', roughness: 0.65, metalness: 0.3 });

  const board = new THREE.Mesh(new THREE.BoxGeometry(2.15, 0.62, 0.24), boardMat);
  board.position.y = 0.68;
  board.castShadow = true;
  board.receiveShadow = true;
  group.add(board);

  for (const x of [-0.88, 0.88]) {
    const leg = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.98, 0.36), legMat);
    leg.position.set(x, 0.49, 0);
    leg.castShadow = true;
    group.add(leg);
  }
  return group;
}

function buildOverheadGate(): THREE.Group {
  const group = new THREE.Group();
  const signTex = createOverheadGateTexture();
  const signMat = new THREE.MeshStandardMaterial({
    map: signTex,
    roughness: 0.45,
    emissive: '#0891b2',
    emissiveIntensity: 0.2,
  });
  const pylonMat = new THREE.MeshStandardMaterial({ color: '#3730a3', roughness: 0.55, metalness: 0.4 });

  for (const x of [-1.05, 1.05]) {
    const pylon = new THREE.Mesh(new THREE.BoxGeometry(0.22, 2.85, 0.28), pylonMat);
    pylon.position.set(x, 1.425, 0);
    pylon.castShadow = true;
    group.add(pylon);
  }

  const panel = new THREE.Mesh(new THREE.BoxGeometry(2.38, 1.38, 0.34), signMat);
  panel.position.y = 2.02;
  panel.castShadow = true;
  group.add(panel);

  // Bright underside clearance bar
  const bar = new THREE.Mesh(
    new THREE.BoxGeometry(2.32, 0.14, 0.38),
    new THREE.MeshStandardMaterial({ color: '#ff2d95', emissive: '#ff2d95', emissiveIntensity: 0.7 })
  );
  bar.position.y = 1.28;
  group.add(bar);

  return group;
}

function buildCoinMesh(): THREE.Group {
  const group = new THREE.Group();
  const mat = new THREE.MeshStandardMaterial({
    color: '#ffd166',
    emissive: '#f59e0b',
    emissiveIntensity: 0.45,
    roughness: 0.22,
    metalness: 0.85,
  });
  const disc = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 0.14, 18), mat);
  disc.rotation.x = Math.PI * 0.5;
  disc.castShadow = true;
  group.add(disc);

  const inner = new THREE.Mesh(
    new THREE.OctahedronGeometry(0.22, 0),
    new THREE.MeshStandardMaterial({ color: '#fff8d6', emissive: '#ffd166', emissiveIntensity: 0.8 })
  );
  group.add(inner);
  return group;
}

function buildMagnetMesh(): THREE.Group {
  const group = new THREE.Group();
  const redMat = new THREE.MeshStandardMaterial({
    color: '#ff2d95',
    emissive: '#be185d',
    emissiveIntensity: 0.45,
    roughness: 0.3,
    metalness: 0.5,
  });
  const tipMat = new THREE.MeshStandardMaterial({
    color: '#00f0ff',
    emissive: '#00f0ff',
    emissiveIntensity: 0.85,
    roughness: 0.2,
    metalness: 0.8,
  });

  const arch = new THREE.Mesh(new THREE.TorusGeometry(0.44, 0.15, 10, 18, Math.PI), redMat);
  arch.rotation.z = Math.PI;
  arch.position.y = 0.08;
  arch.castShadow = true;
  group.add(arch);

  for (const x of [-0.44, 0.44]) {
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.15, 0.38, 10), redMat);
    leg.position.set(x, 0.26, 0);
    group.add(leg);
    const tip = new THREE.Mesh(new THREE.CylinderGeometry(0.155, 0.155, 0.22, 10), tipMat);
    tip.position.set(x, 0.52, 0);
    group.add(tip);
  }
  return group;
}

function buildStarMultiplierMesh(): THREE.Group {
  const group = new THREE.Group();
  const shape = new THREE.Shape();
  const spikes = 5;
  const outerR = 0.62;
  const innerR = 0.28;
  for (let i = 0; i < spikes * 2; i++) {
    const r = i % 2 === 0 ? outerR : innerR;
    const angle = (i * Math.PI) / spikes - Math.PI / 2;
    const x = Math.cos(angle) * r;
    const y = Math.sin(angle) * r;
    if (i === 0) shape.moveTo(x, y);
    else shape.lineTo(x, y);
  }
  shape.closePath();

  const geo = new THREE.ExtrudeGeometry(shape, { depth: 0.2, bevelEnabled: true, bevelThickness: 0.05, bevelSize: 0.04, bevelSegments: 2 });
  geo.center();
  const mat = new THREE.MeshStandardMaterial({
    color: '#ffd166',
    emissive: '#ff9e2c',
    emissiveIntensity: 0.72,
    roughness: 0.2,
    metalness: 0.85,
  });
  const star = new THREE.Mesh(geo, mat);
  star.castShadow = true;
  group.add(star);
  return group;
}

function buildSuperBootsMesh(): THREE.Group {
  const group = new THREE.Group();
  const bootMat = new THREE.MeshStandardMaterial({
    color: '#a6ff00',
    emissive: '#4d7c0f',
    emissiveIntensity: 0.45,
    roughness: 0.35,
  });
  const soleMat = new THREE.MeshStandardMaterial({
    color: '#00f0ff',
    emissive: '#00f0ff',
    emissiveIntensity: 0.85,
  });
  const darkMat = new THREE.MeshStandardMaterial({ color: '#1b1033', roughness: 0.5 });

  for (const offset of [-0.26, 0.26]) {
    const boot = new THREE.Group();
    const cuff = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.48, 0.3), bootMat);
    cuff.position.y = 0.2;
    cuff.castShadow = true;
    const foot = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.22, 0.52), bootMat);
    foot.position.set(0, -0.05, -0.1);
    const spring = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.1, 0.54), soleMat);
    spring.position.set(0, -0.2, -0.1);
    const trim = new THREE.Mesh(new THREE.BoxGeometry(0.31, 0.08, 0.32), darkMat);
    trim.position.set(0, 0.38, 0);
    boot.add(cuff, foot, spring, trim);
    boot.position.x = offset;
    boot.rotation.y = offset < 0 ? 0.18 : -0.18;
    group.add(boot);
  }
  return group;
}

function buildRocketMesh(): THREE.Group {
  const group = new THREE.Group();
  const bodyMat = new THREE.MeshStandardMaterial({ color: '#f8fafc', roughness: 0.32, metalness: 0.3 });
  const redMat = new THREE.MeshStandardMaterial({
    color: '#ff2d55',
    emissive: '#be123c',
    emissiveIntensity: 0.45,
    roughness: 0.35,
  });
  const flameMat = new THREE.MeshBasicMaterial({ color: '#ff9e2c' });

  const body = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.28, 0.85, 14), bodyMat);
  body.castShadow = true;
  const nose = new THREE.Mesh(new THREE.ConeGeometry(0.24, 0.45, 14), redMat);
  nose.position.y = 0.65;
  const flame = new THREE.Mesh(new THREE.ConeGeometry(0.18, 0.42, 10), flameMat);
  flame.rotation.x = Math.PI;
  flame.position.y = -0.6;

  for (let i = 0; i < 3; i++) {
    const fin = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.32, 0.26), redMat);
    const a = (i * Math.PI * 2) / 3;
    fin.position.set(Math.cos(a) * 0.28, -0.26, Math.sin(a) * 0.28);
    fin.rotation.y = -a;
    group.add(fin);
  }

  group.add(body, nose, flame);
  group.rotation.z = -0.3;
  return group;
}

function buildJetpackMesh(): THREE.Group {
  const group = new THREE.Group();
  const tankMat = new THREE.MeshStandardMaterial({
    color: '#94a3b8',
    roughness: 0.28,
    metalness: 0.72,
  });
  const accentMat = new THREE.MeshStandardMaterial({
    color: '#ff2d95',
    emissive: '#ff2d95',
    emissiveIntensity: 0.48,
  });
  const flameMat = new THREE.MeshBasicMaterial({ color: '#00f0ff' });

  for (const x of [-0.24, 0.24]) {
    const tank = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.18, 0.86, 12), tankMat);
    tank.castShadow = true;
    const cap = new THREE.Mesh(new THREE.SphereGeometry(0.18, 12, 10), accentMat);
    cap.position.y = 0.43;
    const nozzle = new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.34, 10), flameMat);
    nozzle.rotation.x = Math.PI;
    nozzle.position.y = -0.58;
    const unit = new THREE.Group();
    unit.position.x = x;
    unit.add(tank, cap, nozzle);
    group.add(unit);
  }

  const bridge = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.26, 0.22), accentMat);
  group.add(bridge);
  return group;
}

/**
 * Climbable stair-ramp connecting ground (y=0, z=0 facing player)
 * smoothly up to the subway train roof (y=2.95, z=-7.5).
 */
function buildRampMesh(): THREE.Group {
  const group = new THREE.Group();
  const width = 2.18;
  const totalLen = 7.5;
  const totalH = 2.95;
  const steps = 10;

  const sideMat = new THREE.MeshStandardMaterial({ color: '#1b264f', roughness: 0.55, metalness: 0.35 });
  const stepMat = new THREE.MeshStandardMaterial({ color: '#3b4a7a', roughness: 0.48, metalness: 0.25 });
  const trimMat = new THREE.MeshStandardMaterial({
    color: '#ffd166',
    emissive: '#ff9e2c',
    emissiveIntensity: 0.55,
  });

  // Individual stepped blocks rising into -Z
  const stepLen = totalLen / steps;
  for (let i = 0; i < steps; i++) {
    const h = ((i + 1) / steps) * totalH;
    const stepMesh = new THREE.Mesh(new THREE.BoxGeometry(width, h, stepLen + 0.04), stepMat);
    stepMesh.position.set(0, h * 0.5, -(i + 0.5) * stepLen);
    stepMesh.castShadow = true;
    stepMesh.receiveShadow = true;
    group.add(stepMesh);

    // Bright glowing front edge strip on every step for instant readability!
    const edge = new THREE.Mesh(new THREE.BoxGeometry(width + 0.02, 0.09, 0.08), trimMat);
    edge.position.set(0, h + 0.01, -i * stepLen);
    group.add(edge);
  }

  // Side guard rails rising along the slope
  const railLen = Math.hypot(totalLen, totalH);
  const railAngle = Math.atan2(totalH, totalLen);
  for (const side of [-1, 1]) {
    const rail = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.16, railLen), sideMat);
    rail.position.set(side * (width * 0.5 + 0.04), totalH * 0.5 + 0.45, -totalLen * 0.5);
    rail.rotation.x = railAngle;
    rail.castShadow = true;
    group.add(rail);
  }

  return group;
}
