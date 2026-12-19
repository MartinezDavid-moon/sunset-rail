import * as THREE from 'three';

/**
 * Stylized low-poly Zombie chaser that sprints hungrily behind the runner
 * at run start (10s), returns for 10s on obstacle stumble, and lunges up
 * to grab & hoist the runner off the ground on Game Over.
 */
export class Chaser3D {
  readonly root = new THREE.Group();
  private readonly body = new THREE.Group();
  private readonly headGroup = new THREE.Group();
  private readonly armL: THREE.Group;
  private readonly armR: THREE.Group;
  private readonly legL: THREE.Group;
  private readonly legR: THREE.Group;
  private readonly eyeL: THREE.Mesh;
  private readonly eyeR: THREE.Mesh;
  private readonly sporeL: THREE.Mesh;
  private readonly sporeR: THREE.Mesh;

  constructor() {
    const skinMat = new THREE.MeshStandardMaterial({ color: '#6fa843', roughness: 0.78 });
    const skinDarkMat = new THREE.MeshStandardMaterial({ color: '#4d7c2c', roughness: 0.85 });
    const shirtMat = new THREE.MeshStandardMaterial({ color: '#475569', roughness: 0.88 });
    const tearMat = new THREE.MeshStandardMaterial({ color: '#27303f', roughness: 0.92 });
    const pantsMat = new THREE.MeshStandardMaterial({ color: '#2c353d', roughness: 0.9 });
    const eyeMat = new THREE.MeshBasicMaterial({ color: '#eaff45' });
    const mouthMat = new THREE.MeshBasicMaterial({ color: '#1a0b12' });
    const sporeMat = new THREE.MeshBasicMaterial({ color: '#a6ff00', transparent: true, opacity: 0.78 });

    // Hunched torso with torn shirt hem
    const torso = new THREE.Mesh(new THREE.BoxGeometry(0.84, 0.88, 0.46), shirtMat);
    torso.position.y = 1.28;
    torso.castShadow = true;
    this.body.add(torso);

    // Torn dark fabric patches on the back/ribs
    const tear1 = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.24, 0.49), tearMat);
    tear1.position.set(-0.22, 1.02, 0.01);
    const tear2 = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.34, 0.49), skinDarkMat);
    tear2.position.set(0.24, 1.22, 0.02);
    this.body.add(tear1, tear2);

    // Exposed glowing green spine ridges / toxic spores on back
    this.sporeL = new THREE.Mesh(new THREE.DodecahedronGeometry(0.11, 0), sporeMat);
    this.sporeL.position.set(-0.22, 1.56, 0.26);
    this.sporeR = new THREE.Mesh(new THREE.DodecahedronGeometry(0.09, 0), sporeMat);
    this.sporeR.position.set(0.24, 1.44, 0.28);
    this.body.add(this.sporeL, this.sporeR);

    // Ripped shorts/pants pelvis
    const pelvis = new THREE.Mesh(new THREE.BoxGeometry(0.82, 0.24, 0.44), pantsMat);
    pelvis.position.y = 0.84;
    this.body.add(pelvis);

    // Head (slightly tilted zombie posture)
    this.headGroup.position.set(0, 1.98, -0.06);
    const skull = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.56, 0.54), skinMat);
    skull.castShadow = true;
    this.headGroup.add(skull);

    // Patchy dark hair clumps on top/back
    const hair = new THREE.Mesh(new THREE.BoxGeometry(0.58, 0.16, 0.56), tearMat);
    hair.position.set(0, 0.26, 0.02);
    this.headGroup.add(hair);

    // Glowing toxic yellow eyes (on both front & slight side glow so visible from chase cam)
    const eyeGeo = new THREE.BoxGeometry(0.14, 0.1, 0.08);
    this.eyeL = new THREE.Mesh(eyeGeo, eyeMat);
    this.eyeL.position.set(-0.14, 0.06, -0.26);
    this.eyeR = new THREE.Mesh(eyeGeo, eyeMat);
    this.eyeR.position.set(0.14, 0.06, -0.26);
    this.headGroup.add(this.eyeL, this.eyeR);

    // Open zombie jaw strip
    const jaw = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.1, 0.08), mouthMat);
    jaw.position.set(0, -0.14, -0.26);
    this.headGroup.add(jaw);

    this.body.add(this.headGroup);

    // Outstretched reaching zombie arms (left/right asymmetric!)
    this.armL = new THREE.Group();
    this.armL.position.set(-0.56, 1.56, 0);
    const armMeshL = new THREE.Mesh(new THREE.CapsuleGeometry(0.11, 0.46, 6, 8), skinMat);
    armMeshL.position.y = -0.3;
    armMeshL.castShadow = true;
    const handL = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.18, 0.22), skinDarkMat);
    handL.position.y = -0.62;
    this.armL.add(armMeshL, handL);
    this.body.add(this.armL);

    this.armR = new THREE.Group();
    this.armR.position.set(0.56, 1.56, 0);
    const armMeshR = new THREE.Mesh(new THREE.CapsuleGeometry(0.11, 0.46, 6, 8), skinMat);
    armMeshR.position.y = -0.3;
    armMeshR.castShadow = true;
    const sleeveR = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.14, 0.24, 8), shirtMat);
    sleeveR.position.y = -0.08;
    const handR = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.18, 0.22), skinDarkMat);
    handR.position.y = -0.62;
    this.armR.add(armMeshR, sleeveR, handR);
    this.body.add(this.armR);

    // Limping legs
    this.legL = new THREE.Group();
    this.legL.position.set(-0.22, 0.8, 0);
    const legMeshL = new THREE.Mesh(new THREE.CapsuleGeometry(0.13, 0.46, 6, 8), pantsMat);
    legMeshL.position.y = -0.32;
    legMeshL.castShadow = true;
    this.legL.add(legMeshL);
    this.body.add(this.legL);

    this.legR = new THREE.Group();
    this.legR.position.set(0.22, 0.8, 0);
    const legMeshR = new THREE.Mesh(new THREE.CapsuleGeometry(0.13, 0.46, 6, 8), skinDarkMat);
    legMeshR.position.y = -0.32;
    legMeshR.castShadow = true;
    this.legR.add(legMeshR);
    this.body.add(this.legR);

    this.root.add(this.body);
    this.root.scale.setScalar(1.12);
    this.root.visible = false;
  }

  update(
    visible: boolean,
    worldX: number,
    worldZ: number,
    phase: number,
    time: number,
    isGrabbing: boolean,
    worldY = 0
  ): void {
    this.root.visible = visible;
    if (!visible) return;

    this.root.position.set(worldX, worldY, worldZ);

    // Subtle pulsing toxic green spores
    const sporePulse = 0.85 + 0.35 * Math.sin(time * 9);
    this.sporeL.scale.setScalar(sporePulse);
    this.sporeR.scale.setScalar(1.7 - sporePulse * 0.7);

    // Eerie yellow eye flicker
    const flicker = Math.sin(time * 16) > -0.6;
    (this.eyeL.material as THREE.MeshBasicMaterial).color.set(flicker ? '#eaff45' : '#6fa843');
    (this.eyeR.material as THREE.MeshBasicMaterial).color.set(flicker ? '#eaff45' : '#6fa843');

    if (isGrabbing) {
      // Zombie hoists the runner straight up off the ground!
      this.body.position.y = 0;
      this.body.rotation.x = 0.06;
      this.headGroup.rotation.z = 0.14;
      this.legL.rotation.x = 0.12;
      this.legR.rotation.x = -0.14;
      this.armL.rotation.x = -2.35;
      this.armR.rotation.x = -2.25;
    } else {
      const stride = Math.sin(phase);
      this.body.position.y = Math.abs(Math.cos(phase)) * 0.1;
      // Hunched aggressive zombie lean + lopsided head tilt
      this.body.rotation.x = -0.32;
      this.headGroup.rotation.z = Math.sin(time * 5.2) * 0.18 + 0.14;
      this.legL.rotation.x = stride * 0.88;
      this.legR.rotation.x = -stride * 0.72;
      // Classic outstretched zombie grabbing arms!
      this.armL.rotation.x = -1.42 + Math.sin(phase * 0.9) * 0.18;
      this.armR.rotation.x = -1.32 - Math.sin(phase * 0.9) * 0.18;
    }
  }
}
