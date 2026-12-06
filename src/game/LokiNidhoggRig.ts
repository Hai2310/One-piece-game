import * as THREE from 'three';
import { createAnimeMToonMaterial } from './AnimeCharacterEngine';

/**
 * Full 3D Mythical Western Dragon Rig (`Ryu Ryu no Mi, Model: Nidhoggr`) for Loki (Tier 3 / Form 4).
 * Distinct Western dragon silhouette: heavy obsidian-violet armored torso, four clawed limbs,
 * sweeping swept-back horns, glowing golden dragon eyes, articulated roaring jaw, flapping bat-like
 * membrane wings, glowing purple Conqueror's lightning veins, and a spiked whip tail.
 */
export class LokiNidhoggRig {
  public readonly root = new THREE.Group();
  public readonly headGroup = new THREE.Group();
  public readonly lowerJaw = new THREE.Group();

  private readonly leftWing = new THREE.Group();
  private readonly rightWing = new THREE.Group();
  private readonly tailSegments: THREE.Group[] = [];
  private readonly neckGroup = new THREE.Group();
  private jawOpenRatio = 0;

  constructor() {
    const scaleMat = createAnimeMToonMaterial({
      color: 0x1e1035,
      shadeColor: 0x090212,
      rimColor: 0xa855f7,
      roughness: 0.3,
      metalness: 0.36,
      surface: 'leather',
    });

    const bellyMat = createAnimeMToonMaterial({
      color: 0x3b0764,
      shadeColor: 0x1e0535,
      rimColor: 0xc084fc,
      roughness: 0.4,
      metalness: 0.22,
    });

    const hornMat = createAnimeMToonMaterial({
      color: 0xe2e8f0,
      shadeColor: 0x64748b,
      rimColor: 0xfef08a,
      roughness: 0.25,
      metalness: 0.35,
      surface: 'horn',
    });

    const veinMat = createAnimeMToonMaterial({
      color: 0xc084fc,
      shadeColor: 0x7e22ce,
      emissive: 0xa855f7,
      emissiveIntensity: 0.85,
      rimColor: 0xfef08a,
    });

    const membraneMat = createAnimeMToonMaterial({
      color: 0x4c1d95,
      shadeColor: 0x1e1035,
      rimColor: 0xe879f9,
      emissive: 0x581c87,
      emissiveIntensity: 0.25,
    });
    membraneMat.side = THREE.DoubleSide;

    const goldEyeMat = new THREE.MeshBasicMaterial({ color: 0xfacc15 });

    // 1. Massive Armored Thorax & Abdomen (centered above ground)
    const bodyPivot = new THREE.Group();
    bodyPivot.position.set(0, 2.8, 0);
    this.root.add(bodyPivot);

    const chest = new THREE.Mesh(new THREE.SphereGeometry(1.15, 16, 12), scaleMat);
    chest.scale.set(1.05, 0.92, 1.45);
    chest.castShadow = true;
    bodyPivot.add(chest);

    const bellyPlate = new THREE.Mesh(new THREE.BoxGeometry(1.35, 0.55, 2.35), bellyMat);
    bellyPlate.position.set(0, -0.58, 0.1);
    bodyPivot.add(bellyPlate);

    // Glowing Haki lightning spine ridges
    for (let i = 0; i < 6; i++) {
      const spike = new THREE.Mesh(new THREE.ConeGeometry(0.18, 0.68 - i * 0.04, 6), veinMat);
      spike.position.set(0, 0.88 - i * 0.05, 1.05 - i * 0.45);
      spike.rotation.x = -0.35;
      bodyPivot.add(spike);
    }

    // 2. Long Serpentine Neck + Horned Nidhoggr Dragon Skull
    this.neckGroup.position.set(0, 0.45, 1.25);
    bodyPivot.add(this.neckGroup);

    const neckCurve1 = new THREE.Mesh(new THREE.CylinderGeometry(0.54, 0.72, 1.45, 12), scaleMat);
    neckCurve1.position.set(0, 0.65, 0.45);
    neckCurve1.rotation.x = 0.55;
    this.neckGroup.add(neckCurve1);

    const neckVein = new THREE.Mesh(new THREE.BoxGeometry(0.16, 1.25, 0.12), veinMat);
    neckVein.position.set(0, 0.68, 0.82);
    neckVein.rotation.x = 0.55;
    this.neckGroup.add(neckVein);

    this.headGroup.position.set(0, 1.35, 1.05);
    this.neckGroup.add(this.headGroup);

    const cranium = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.66, 1.25), scaleMat);
    cranium.position.set(0, 0.18, 0.2);
    this.headGroup.add(cranium);

    const snout = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.44, 1.05), scaleMat);
    snout.position.set(0, 0.12, 0.95);
    this.headGroup.add(snout);

    // Lower jaw + crackling purple Ragnarok core inside mouth
    this.lowerJaw.position.set(0, -0.14, 0.35);
    const jawMesh = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.24, 1.15), scaleMat);
    jawMesh.position.set(0, -0.05, 0.52);
    this.lowerJaw.add(jawMesh);
    this.headGroup.add(this.lowerJaw);

    const mouthGlow = new THREE.Mesh(new THREE.SphereGeometry(0.26, 10, 10), veinMat);
    mouthGlow.position.set(0, 0.0, 0.78);
    this.headGroup.add(mouthGlow);

    for (const side of [-1, 1]) {
      const eye = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.11, 0.24), goldEyeMat);
      eye.position.set(side * 0.46, 0.28, 0.55);
      eye.rotation.z = side * -0.18;
      this.headGroup.add(eye);

      // Primary Sweeping Nidhoggr Horns
      const mainHorn = new THREE.Mesh(new THREE.ConeGeometry(0.18, 1.65, 8), hornMat);
      mainHorn.position.set(side * 0.42, 0.78, -0.45);
      mainHorn.rotation.x = -0.92;
      mainHorn.rotation.z = side * -0.32;
      this.headGroup.add(mainHorn);

      // Secondary brow horns
      const sideHorn = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.95, 7), hornMat);
      sideHorn.position.set(side * 0.52, 0.42, -0.2);
      sideHorn.rotation.x = -0.78;
      sideHorn.rotation.z = side * -0.55;
      this.headGroup.add(sideHorn);
    }

    // 3. Giant Twin Flapping Membrane Wings
    for (const side of [-1, 1]) {
      const wingRoot = side === -1 ? this.leftWing : this.rightWing;
      wingRoot.position.set(side * 0.85, 0.55, 0.3);
      bodyPivot.add(wingRoot);

      const armSpar = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.16, 3.6, 8), scaleMat);
      armSpar.rotation.z = side * -Math.PI * 0.42;
      armSpar.position.set(side * 1.7, 0.95, -0.25);
      wingRoot.add(armSpar);

      // 3 finger struts + membrane triangles
      const wingGeo = new THREE.BufferGeometry();
      const verts = new Float32Array([
        0, 0, 0,
        side * 2.4, 1.65, -0.3,
        side * 3.9, 1.35, -0.9,

        0, 0, 0,
        side * 3.9, 1.35, -0.9,
        side * 3.1, -0.65, -1.35,

        0, 0, 0,
        side * 3.1, -0.65, -1.35,
        side * 1.4, -0.95, -1.45,
      ]);
      wingGeo.setAttribute('position', new THREE.BufferAttribute(verts, 3));
      wingGeo.computeVertexNormals();
      const membrane = new THREE.Mesh(wingGeo, membraneMat);
      wingRoot.add(membrane);

      const wingClaw = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.45, 6), hornMat);
      wingClaw.position.set(side * 2.25, 1.48, -0.15);
      wingClaw.rotation.z = side * -0.6;
      wingRoot.add(wingClaw);
    }

    // 4. Four Continuous Armored & Clawed Western Dragon Legs (zero seam between shin and claws)
    const legSpecs = [
      { x: -1.02, y: -0.52, z: 0.75 },
      { x: 1.02, y: -0.52, z: 0.75 },
      { x: -1.05, y: -0.56, z: -0.85 },
      { x: 1.05, y: -0.56, z: -0.85 },
    ];
    for (const lp of legSpecs) {
      const leg = new THREE.Group();
      leg.position.set(lp.x, lp.y, lp.z);
      const shoulder = new THREE.Mesh(new THREE.SphereGeometry(0.34, 10, 8), scaleMat);
      shoulder.position.set(0, 0.02, 0);
      const thigh = new THREE.Mesh(new THREE.CylinderGeometry(0.33, 0.25, 1.18, 10), scaleMat);
      thigh.position.set(0, -0.46, 0.04);
      thigh.rotation.x = 0.2;
      const knee = new THREE.Mesh(new THREE.SphereGeometry(0.26, 10, 8), scaleMat);
      knee.position.set(0, -0.98, 0.14);
      const shin = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.2, 1.08, 10), scaleMat);
      shin.position.set(0, -1.46, 0.22);
      shin.rotation.x = -0.18;
      const paw = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.24, 0.56), scaleMat);
      paw.position.set(0, -1.96, 0.34);
      leg.add(shoulder, thigh, knee, shin, paw);
      for (let c = -1; c <= 1; c++) {
        const claw = new THREE.Mesh(new THREE.ConeGeometry(0.08, 0.38, 6), hornMat);
        claw.position.set(c * 0.14, -1.98, 0.68);
        claw.rotation.x = Math.PI * 0.46;
        leg.add(claw);
      }
      bodyPivot.add(leg);
    }

    // 5. Segmented Whip Tail
    let parentObj: THREE.Object3D = bodyPivot;
    for (let t = 0; t < 7; t++) {
      const seg = new THREE.Group();
      seg.position.set(0, t === 0 ? -0.1 : 0.05, t === 0 ? -1.45 : -0.78);
      const radTop = Math.max(0.12, 0.56 - t * 0.068);
      const radBot = Math.max(0.08, radTop - 0.06);
      const tailMesh = new THREE.Mesh(new THREE.CylinderGeometry(radBot, radTop, 0.86, 8), scaleMat);
      tailMesh.rotation.x = Math.PI / 2;
      tailMesh.position.z = -0.38;
      seg.add(tailMesh);

      const spine = new THREE.Mesh(new THREE.ConeGeometry(0.09, 0.42 - t * 0.03, 5), veinMat);
      spine.position.set(0, radTop + 0.12, -0.38);
      spine.rotation.x = -0.45;
      seg.add(spine);

      if (t === 6) {
        const spade = new THREE.Mesh(new THREE.ConeGeometry(0.28, 0.72, 4), hornMat);
        spade.rotation.x = -Math.PI / 2;
        spade.position.z = -0.92;
        seg.add(spade);
      }
      parentObj.add(seg);
      this.tailSegments.push(seg);
      parentObj = seg;
    }

    this.root.visible = false;
  }

  public update(dt: number, elapsed: number, roaring = false): void {
    const flap = Math.sin(elapsed * 5.4) * 0.42;
    this.leftWing.rotation.z = flap;
    this.rightWing.rotation.z = -flap;

    this.neckGroup.rotation.x = Math.sin(elapsed * 2.6) * 0.08;
    this.headGroup.rotation.y = Math.sin(elapsed * 1.9) * 0.12;

    const targetJaw = roaring ? 0.52 : 0.08 + Math.max(0, Math.sin(elapsed * 3.1)) * 0.08;
    this.jawOpenRatio = THREE.MathUtils.damp(this.jawOpenRatio, targetJaw, 9, dt);
    this.lowerJaw.rotation.x = this.jawOpenRatio;

    for (let i = 0; i < this.tailSegments.length; i++) {
      const seg = this.tailSegments[i];
      seg.rotation.y = Math.sin(elapsed * 4.2 - i * 0.45) * 0.2;
      seg.rotation.x = Math.cos(elapsed * 3.1 - i * 0.4) * 0.08;
    }
  }
}
