import * as THREE from 'three';
import type { CharacterDef } from '../../data/characters.ts';
import type { PlayerState } from '../../engine/physics.ts';

interface LimbRig {
  hip: THREE.Group;
  lower: THREE.Group;
}

/**
 * Upgraded Tier-2 sculpted 3D cyber runner:
 * rounded chest armor, waist/pelvis, two-segment knees & elbows, chunky sneakers,
 * multi-piece helmet with curved visor, and distinct accessories for all 5 runners.
 */
export class Runner3D {
  readonly root = new THREE.Group();
  private readonly bodyPivot = new THREE.Group();
  private readonly torsoGroup = new THREE.Group();
  private readonly headGroup = new THREE.Group();
  private readonly accessoryGroup = new THREE.Group();
  private readonly scarfSegments: THREE.Mesh[] = [];

  private readonly legL: LimbRig;
  private readonly legR: LimbRig;
  private readonly armL: LimbRig;
  private readonly armR: LimbRig;

  private readonly magnetRing: THREE.Mesh;
  private readonly landingRing: THREE.Mesh;
  private readonly flightFlames: THREE.Group;
  private readonly bootsAura: THREE.Mesh;

  private readonly suitMat: THREE.MeshStandardMaterial;
  private readonly suitAccentMat: THREE.MeshStandardMaterial;
  private readonly primaryMat: THREE.MeshStandardMaterial;
  private readonly secondaryMat: THREE.MeshStandardMaterial;
  private readonly visorMat: THREE.MeshStandardMaterial;
  private readonly whiteMat = new THREE.MeshStandardMaterial({ color: '#eef4ff', roughness: 0.35, metalness: 0.15 });
  private readonly darkTrimMat = new THREE.MeshStandardMaterial({ color: '#141126', roughness: 0.55, metalness: 0.45 });

  private currentCharId = '';

  constructor(initialChar: CharacterDef) {
    this.suitMat = new THREE.MeshStandardMaterial({ roughness: 0.44, metalness: 0.22 });
    this.suitAccentMat = new THREE.MeshStandardMaterial({ roughness: 0.38, metalness: 0.35 });
    this.primaryMat = new THREE.MeshStandardMaterial({ roughness: 0.28, metalness: 0.38 });
    this.secondaryMat = new THREE.MeshStandardMaterial({ roughness: 0.26, metalness: 0.42 });
    this.visorMat = new THREE.MeshStandardMaterial({ roughness: 0.1, metalness: 0.85 });

    // --- Pelvis / Shorts ---
    const pelvis = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.27, 0.22, 12), this.darkTrimMat);
    pelvis.position.y = 0.82;
    pelvis.scale.set(1.18, 1, 0.85);
    pelvis.castShadow = true;
    this.torsoGroup.add(pelvis);

    // Belt with glowing buckle facing rear
    const belt = new THREE.Mesh(new THREE.CylinderGeometry(0.255, 0.255, 0.08, 12), this.primaryMat);
    belt.position.y = 0.91;
    belt.scale.set(1.2, 1, 0.88);
    this.torsoGroup.add(belt);

    // --- Tapered athletic torso / street jacket ---
    const abdomen = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.22, 0.3, 12), this.suitMat);
    abdomen.position.y = 1.06;
    abdomen.scale.set(1.14, 1, 0.82);
    abdomen.castShadow = true;
    this.torsoGroup.add(abdomen);

    const chest = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.42, 0.36), this.primaryMat);
    chest.position.y = 1.32;
    chest.castShadow = true;
    this.torsoGroup.add(chest);

    // Rounded shoulders
    const shoulderGeo = new THREE.SphereGeometry(0.16, 12, 10);
    const shL = new THREE.Mesh(shoulderGeo, this.primaryMat);
    shL.position.set(-0.34, 1.44, 0);
    const shR = new THREE.Mesh(shoulderGeo, this.secondaryMat);
    shR.position.set(0.34, 1.44, 0);
    this.torsoGroup.add(shL, shR);

    // Jacket collar
    const collar = new THREE.Mesh(new THREE.TorusGeometry(0.2, 0.055, 8, 16), this.secondaryMat);
    collar.rotation.x = Math.PI * 0.5;
    collar.position.set(0, 1.54, 0);
    this.torsoGroup.add(collar);

    // Sculpted backpack with twin glowing thruster vents
    const pack = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.42, 0.18), this.darkTrimMat);
    pack.position.set(0, 1.28, 0.24);
    pack.castShadow = true;
    this.torsoGroup.add(pack);

    const packCore = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.28, 0.06), this.visorMat);
    packCore.position.set(0, 1.29, 0.32);
    this.torsoGroup.add(packCore);

    const thrusterGeo = new THREE.CylinderGeometry(0.055, 0.075, 0.16, 10);
    for (const x of [-0.11, 0.11]) {
      const th = new THREE.Mesh(thrusterGeo, this.secondaryMat);
      th.position.set(x, 1.07, 0.24);
      th.rotation.x = 0.25;
      this.torsoGroup.add(th);
    }

    this.bodyPivot.add(this.torsoGroup);

    // --- Head / Sculpted Helmet ---
    this.headGroup.position.set(0, 1.79, 0);
    const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.11, 0.16, 10), this.suitMat);
    neck.position.y = -0.2;
    this.headGroup.add(neck);

    const skull = new THREE.Mesh(new THREE.SphereGeometry(0.27, 18, 16), this.suitAccentMat);
    skull.scale.set(1.0, 1.04, 1.08);
    skull.castShadow = true;
    this.headGroup.add(skull);

    // Helmet rim / shell cap
    const cap = new THREE.Mesh(
      new THREE.SphereGeometry(0.285, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.56),
      this.primaryMat
    );
    cap.position.y = 0.02;
    cap.castShadow = true;
    this.headGroup.add(cap);

    // Ear pods / cyber headphones
    const earGeo = new THREE.CylinderGeometry(0.1, 0.1, 0.07, 12);
    for (const side of [-1, 1]) {
      const pod = new THREE.Mesh(earGeo, this.secondaryMat);
      pod.rotation.z = Math.PI * 0.5;
      pod.position.set(side * 0.27, 0.0, 0.02);
      this.headGroup.add(pod);
    }

    // Glowing curved rear helmet visor bar
    const rearBand = new THREE.Mesh(
      new THREE.TorusGeometry(0.255, 0.038, 8, 16, Math.PI * 0.85),
      this.visorMat
    );
    rearBand.rotation.x = Math.PI * 0.5;
    rearBand.rotation.z = Math.PI * 0.075;
    rearBand.position.set(0, 0.02, 0.03);
    this.headGroup.add(rearBand);

    this.headGroup.add(this.accessoryGroup);
    this.bodyPivot.add(this.headGroup);

    // --- Two-segment Articulated Legs (thigh + knee + shin + cyber sneaker) ---
    this.legL = this.createLeg(-0.16, this.primaryMat);
    this.legR = this.createLeg(0.16, this.secondaryMat);
    this.bodyPivot.add(this.legL.hip, this.legR.hip);

    // --- Two-segment Articulated Arms (upper arm + elbow + forearm + glove) ---
    this.armL = this.createArm(-0.39, this.primaryMat);
    this.armR = this.createArm(0.39, this.secondaryMat);
    this.bodyPivot.add(this.armL.hip, this.armR.hip);

    this.root.add(this.bodyPivot);

    // Magnet aura ring
    this.magnetRing = new THREE.Mesh(
      new THREE.TorusGeometry(1.02, 0.05, 8, 28),
      new THREE.MeshBasicMaterial({ color: '#00f0ff', transparent: true, opacity: 0.78 })
    );
    this.magnetRing.position.y = 1.05;
    this.magnetRing.visible = false;
    this.root.add(this.magnetRing);

    // Landing shockwave ring
    this.landingRing = new THREE.Mesh(
      new THREE.RingGeometry(0.55, 0.86, 24),
      new THREE.MeshBasicMaterial({
        color: '#00f0ff',
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.7,
      })
    );
    this.landingRing.rotation.x = -Math.PI * 0.5;
    this.landingRing.position.y = 0.04;
    this.landingRing.visible = false;
    this.root.add(this.landingRing);

    // Thruster flames shown during Rocket / Jetpack sky flight
    this.flightFlames = new THREE.Group();
    const flameMatOuter = new THREE.MeshBasicMaterial({ color: '#ff7a18' });
    const flameMatInner = new THREE.MeshBasicMaterial({ color: '#00f0ff' });
    for (const x of [-0.15, 0.15]) {
      const outer = new THREE.Mesh(new THREE.ConeGeometry(0.13, 0.95, 10), flameMatOuter);
      outer.rotation.x = Math.PI;
      outer.position.set(x, 0.58, 0.28);
      const inner = new THREE.Mesh(new THREE.ConeGeometry(0.08, 0.65, 8), flameMatInner);
      inner.rotation.x = Math.PI;
      inner.position.set(x, 0.68, 0.28);
      this.flightFlames.add(outer, inner);
    }
    this.flightFlames.visible = false;
    this.bodyPivot.add(this.flightFlames);

    // Glowing ring around feet while Super Boots are active
    this.bootsAura = new THREE.Mesh(
      new THREE.TorusGeometry(0.45, 0.045, 8, 20),
      new THREE.MeshBasicMaterial({ color: '#a6ff00', transparent: true, opacity: 0.85 })
    );
    this.bootsAura.rotation.x = Math.PI * 0.5;
    this.bootsAura.position.y = 0.08;
    this.bootsAura.visible = false;
    this.root.add(this.bootsAura);

    this.applyCharacter(initialChar);
  }

  private createLeg(offsetX: number, accentMat: THREE.Material): LimbRig {
    const hip = new THREE.Group();
    hip.position.set(offsetX, 0.78, 0);

    const thigh = new THREE.Mesh(new THREE.CapsuleGeometry(0.1, 0.24, 6, 10), this.suitMat);
    thigh.position.y = -0.18;
    thigh.castShadow = true;
    hip.add(thigh);

    const lower = new THREE.Group();
    lower.position.set(0, -0.36, 0);

    const kneePad = new THREE.Mesh(new THREE.SphereGeometry(0.095, 10, 8), accentMat);
    kneePad.position.set(0, 0.0, -0.05);
    lower.add(kneePad);

    const shin = new THREE.Mesh(new THREE.CapsuleGeometry(0.085, 0.22, 6, 10), this.darkTrimMat);
    shin.position.y = -0.18;
    shin.castShadow = true;
    lower.add(shin);

    // Chunky stylized cyber sneaker
    const shoeBase = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.11, 0.34), this.whiteMat);
    shoeBase.position.set(0, -0.37, -0.06);
    shoeBase.castShadow = true;
    lower.add(shoeBase);

    const shoeUpper = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.1, 0.26), accentMat);
    shoeUpper.position.set(0, -0.3, -0.04);
    lower.add(shoeUpper);

    const soleGlow = new THREE.Mesh(new THREE.BoxGeometry(0.23, 0.035, 0.35), this.visorMat);
    soleGlow.position.set(0, -0.415, -0.06);
    lower.add(soleGlow);

    hip.add(lower);
    return { hip, lower };
  }

  private createArm(offsetX: number, cuffMat: THREE.Material): LimbRig {
    const hip = new THREE.Group();
    hip.position.set(offsetX, 1.42, 0);

    const upper = new THREE.Mesh(new THREE.CapsuleGeometry(0.075, 0.22, 6, 10), this.suitMat);
    upper.position.y = -0.16;
    upper.castShadow = true;
    hip.add(upper);

    const lower = new THREE.Group();
    lower.position.set(0, -0.32, 0);

    const fore = new THREE.Mesh(new THREE.CapsuleGeometry(0.065, 0.2, 6, 10), this.darkTrimMat);
    fore.position.y = -0.15;
    fore.castShadow = true;
    lower.add(fore);

    const cuff = new THREE.Mesh(new THREE.CylinderGeometry(0.078, 0.078, 0.08, 10), cuffMat);
    cuff.position.y = -0.24;
    lower.add(cuff);

    const glove = new THREE.Mesh(new THREE.SphereGeometry(0.08, 10, 8), this.whiteMat);
    glove.position.y = -0.31;
    lower.add(glove);

    hip.add(lower);
    return { hip, lower };
  }

  applyCharacter(char: CharacterDef): void {
    if (this.currentCharId === char.id) return;
    this.currentCharId = char.id;

    this.suitMat.color.set(char.suitDark);
    this.suitAccentMat.color.set(char.suitDark);
    this.primaryMat.color.set(char.primary);
    this.primaryMat.emissive.set(char.primary);
    this.primaryMat.emissiveIntensity = 0.22;

    this.secondaryMat.color.set(char.secondary);
    this.secondaryMat.emissive.set(char.secondary);
    this.secondaryMat.emissiveIntensity = 0.28;

    this.visorMat.color.set(char.visor);
    this.visorMat.emissive.set(char.visor);
    this.visorMat.emissiveIntensity = 1.15;

    (this.landingRing.material as THREE.MeshBasicMaterial).color.set(char.secondary);

    while (this.accessoryGroup.children.length > 0) {
      this.accessoryGroup.remove(this.accessoryGroup.children[0]);
    }
    this.scarfSegments.length = 0;

    if (char.helmet === 'cat_antenna') {
      const earGeo = new THREE.ConeGeometry(0.095, 0.28, 4);
      for (const side of [-1, 1]) {
        const ear = new THREE.Mesh(earGeo, this.primaryMat);
        ear.position.set(side * 0.17, 0.3, 0);
        ear.rotation.z = -side * 0.32;
        this.accessoryGroup.add(ear);
        const inner = new THREE.Mesh(new THREE.ConeGeometry(0.05, 0.16, 4), this.visorMat);
        inner.position.set(side * 0.17, 0.28, 0.03);
        inner.rotation.z = -side * 0.32;
        this.accessoryGroup.add(inner);
      }
    } else if (char.helmet === 'blade') {
      const crest = new THREE.Mesh(new THREE.ConeGeometry(0.08, 0.34, 4), this.visorMat);
      crest.position.set(0, 0.32, 0.04);
      crest.rotation.x = 0.35;
      this.accessoryGroup.add(crest);

      const wingGeo = new THREE.ConeGeometry(0.11, 0.52, 3);
      for (const side of [-1, 1]) {
        const fin = new THREE.Mesh(wingGeo, this.secondaryMat);
        fin.position.set(side * 0.36, -0.34, 0.24);
        fin.rotation.z = -side * 1.15;
        fin.rotation.x = 0.3;
        this.accessoryGroup.add(fin);
      }
    } else if (char.helmet === 'mecha') {
      const halo = new THREE.Mesh(new THREE.TorusGeometry(0.32, 0.038, 8, 24), this.visorMat);
      halo.rotation.x = Math.PI * 0.5;
      halo.position.set(0, 0.44, 0);
      this.accessoryGroup.add(halo);
      for (const side of [-1, 1]) {
        const horn = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.28, 0.16), this.secondaryMat);
        horn.position.set(side * 0.28, 0.22, -0.02);
        horn.rotation.z = -side * 0.4;
        this.accessoryGroup.add(horn);
      }
    } else if (char.helmet === 'goggles') {
      for (const side of [-1, 1]) {
        const lens = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 0.07, 14), this.visorMat);
        lens.rotation.x = Math.PI * 0.5;
        lens.position.set(side * 0.11, 0.21, -0.2);
        this.accessoryGroup.add(lens);
      }
      // Animated trailing scarf segments
      for (let i = 0; i < 3; i++) {
        const seg = new THREE.Mesh(
          new THREE.BoxGeometry(0.22 - i * 0.03, 0.07, 0.28),
          i % 2 === 0 ? this.secondaryMat : this.primaryMat
        );
        seg.position.set(0.06, -0.24 - i * 0.06, 0.28 + i * 0.22);
        this.accessoryGroup.add(seg);
        this.scarfSegments.push(seg);
      }
    } else {
      // VECTRA sleek dual micro-fins
      const finGeo = new THREE.BoxGeometry(0.05, 0.18, 0.36);
      for (const side of [-1, 1]) {
        const fin = new THREE.Mesh(finGeo, this.visorMat);
        fin.position.set(side * 0.24, 0.18, 0.12);
        fin.rotation.x = -0.25;
        this.accessoryGroup.add(fin);
      }
    }
  }

  update(
    player: PlayerState,
    worldX: number,
    worldZ: number,
    time: number,
    capturedLift = 0
  ): void {
    this.root.position.set(worldX, player.y + capturedLift, worldZ);

    const isSliding = player.slideTimer > 0 && player.y <= 0.12 && capturedLift <= 0;
    const stride = Math.sin(player.runPhase);
    const strideOpp = Math.sin(player.runPhase + Math.PI);
    const bob = isSliding || capturedLift > 0 ? 0 : Math.abs(Math.cos(player.runPhase)) * 0.085;

    this.bodyPivot.position.y = bob;
    this.bodyPivot.rotation.z = -player.tilt * 0.26;

    // Flowing scarf animation for SOLAR
    for (let i = 0; i < this.scarfSegments.length; i++) {
      const seg = this.scarfSegments[i];
      seg.rotation.y = Math.sin(time * 12 - i * 1.1) * 0.28;
      seg.position.y = -0.24 - i * 0.06 + Math.sin(time * 14 - i * 0.9) * 0.04;
    }

    if (capturedLift > 0.05) {
      // Lifted off the ground by the chaser — flailing arms & kicking legs!
      this.bodyPivot.rotation.x = 0.25;
      this.bodyPivot.rotation.z = Math.sin(time * 10) * 0.16;
      this.bodyPivot.scale.set(1, 1, 1);
      this.legL.hip.rotation.x = Math.sin(time * 18) * 0.6;
      this.legL.lower.rotation.x = 0.55;
      this.legR.hip.rotation.x = -Math.sin(time * 18) * 0.6;
      this.legR.lower.rotation.x = 0.65;
      this.armL.hip.rotation.x = -2.4 + Math.sin(time * 16) * 0.3;
      this.armL.lower.rotation.x = -0.5;
      this.armR.hip.rotation.x = -2.4 - Math.sin(time * 16) * 0.3;
      this.armR.lower.rotation.x = -0.5;
    } else if (isSliding) {
      this.bodyPivot.rotation.x = 0.95;
      this.bodyPivot.scale.set(1.12, 0.68, 1.04);
      this.legL.hip.rotation.x = -0.7;
      this.legL.lower.rotation.x = 0.25;
      this.legR.hip.rotation.x = 0.2;
      this.legR.lower.rotation.x = 0.85;
      this.armL.hip.rotation.x = -0.9;
      this.armL.lower.rotation.x = -0.4;
      this.armR.hip.rotation.x = -0.9;
      this.armR.lower.rotation.x = -0.4;
    } else if (player.crashed) {
      this.bodyPivot.rotation.x = -0.75;
      this.bodyPivot.scale.set(1, 1, 1);
    } else {
      this.bodyPivot.rotation.x = -0.14;
      this.bodyPivot.scale.set(player.squashX, player.squashY, player.squashX);

      if (player.isJumping) {
        this.legL.hip.rotation.x = 0.72;
        this.legL.lower.rotation.x = 0.68;
        this.legR.hip.rotation.x = -0.45;
        this.legR.lower.rotation.x = 0.85;
        this.armL.hip.rotation.x = -0.9;
        this.armL.lower.rotation.x = -0.55;
        this.armR.hip.rotation.x = -0.4;
        this.armR.lower.rotation.x = -0.45;
      } else {
        this.legL.hip.rotation.x = stride * 0.82;
        this.legL.lower.rotation.x = Math.max(0, -stride) * 0.92;
        this.legR.hip.rotation.x = strideOpp * 0.82;
        this.legR.lower.rotation.x = Math.max(0, -strideOpp) * 0.92;

        this.armL.hip.rotation.x = strideOpp * 0.72;
        this.armL.lower.rotation.x = -0.45 - Math.max(0, strideOpp) * 0.35;
        this.armR.hip.rotation.x = stride * 0.72;
        this.armR.lower.rotation.x = -0.45 - Math.max(0, stride) * 0.35;
      }
    }

    // Flight flames (Rocket / Jetpack) & Super Boots aura
    const isFlying = player.rocketTimer > 0 || player.jetpackTimer > 0;
    this.flightFlames.visible = isFlying && capturedLift <= 0;
    if (this.flightFlames.visible) {
      const flicker = 0.82 + 0.36 * Math.abs(Math.sin(time * 28));
      this.flightFlames.scale.set(1, flicker, 1);
      this.bodyPivot.rotation.x = -0.35;
    }

    this.bootsAura.visible = player.bootsTimer > 0 && !isFlying && capturedLift <= 0;
    if (this.bootsAura.visible) {
      this.bootsAura.rotation.z = time * 4;
      const bScale = 0.95 + 0.14 * Math.sin(time * 10);
      this.bootsAura.scale.setScalar(bScale);
    }

    // Magnet aura
    if (player.magnetTimer > 0 && capturedLift <= 0) {
      this.magnetRing.visible = true;
      const pulse = 1 + 0.14 * Math.sin(time * 12);
      this.magnetRing.scale.setScalar(pulse);
      this.magnetRing.rotation.y = time * 2.8;
      this.magnetRing.rotation.x = Math.sin(time * 3) * 0.4;
    } else {
      this.magnetRing.visible = false;
    }

    // Landing shockwave ring
    if (player.landingRingTimer > 0) {
      this.landingRing.visible = true;
      const t = 1 - player.landingRingTimer / 0.28;
      this.landingRing.scale.setScalar(0.8 + t * 2.1);
      (this.landingRing.material as THREE.MeshBasicMaterial).opacity = (1 - t) * 0.75;
    } else {
      this.landingRing.visible = false;
    }
  }
}
