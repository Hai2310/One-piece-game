import * as THREE from 'three';
import { createAnimeMToonMaterial, mergeStaticGeometries } from './AnimeCharacterEngine';
import { createFlowingMagmaShellMaterial } from './shaders/RubberWorldShader';

const DRAGON_SEGMENTS = 32;
const CONTROL_POINT_COUNT = 9;

// Module-scope reusable math temporaries (zero per-frame GC allocations!)
const _pt = new THREE.Vector3();
const _tan = new THREE.Vector3();
const _up = new THREE.Vector3(0, 1, 0);
const _lookTarget = new THREE.Vector3();

/**
 * Full 3D Serpentine Eastern Dragon Rig (`Uo Uo no Mi, Model: Seiryu` & `Kaen Daiko` Flame Dragon Torch) for Kaido!
 * - ~26-unit undulating 32-segment dragon body gliding along a dynamic 3D `CatmullRomCurve3` spline.
 * - Sapphire-Turquoise metallic cel-shaded scales (`#0284C7` / `#38BDF8`), segmented golden belly plates,
 *   fiery crimson-orange dorsal mane, 4 clawed dragon limbs, twin Oni horns + stag antlers, flowing whiskers,
 *   articulated roaring lower jaw with incandescent Bolo Breath core, floating red-orange Homuragumo clouds,
 *   and a toggleable Flowing Volcanic Magma Shell Shader (`kaido_flamedragon`)!
 */
export class KaidoDragonRig {
  public readonly root = new THREE.Group();
  public readonly headGroup = new THREE.Group();
  public readonly lowerJawGroup = new THREE.Group();
  public readonly mouthCoreMesh: THREE.Mesh;

  private readonly segments: THREE.Group[] = [];
  private readonly magmaSegments: THREE.Mesh[] = [];
  private readonly flameCloudClusters: THREE.Group[] = [];
  private readonly magmaMat: THREE.ShaderMaterial;
  private readonly scaleMat: THREE.Material;
  private readonly bellyMat: THREE.Material;
  private readonly maneMat: THREE.Material;
  private readonly cloudMat: THREE.MeshStandardMaterial;

  private readonly controlPoints: THREE.Vector3[] = [];
  private readonly curve: THREE.CatmullRomCurve3;
  private isMagmaMode = false;
  private jawOpenRatio = 0;

  constructor() {
    for (let i = 0; i < CONTROL_POINT_COUNT; i++) {
      this.controlPoints.push(new THREE.Vector3(0, 3.2, -i * 2.2));
    }
    this.curve = new THREE.CatmullRomCurve3(this.controlPoints);

    // Rich Sapphire-Azure Dragon Scales (NEVER white!)
    this.scaleMat = createAnimeMToonMaterial({
      color: 0x0284c7,
      shadeColor: 0x075985,
      rimColor: 0x38bdf8,
      roughness: 0.28,
      metalness: 0.34,
      surface: 'leather',
    });

    // Pale-Gold Segmented Ventral Belly Plates
    this.bellyMat = createAnimeMToonMaterial({
      color: 0xfacc15,
      shadeColor: 0xb45309,
      rimColor: 0xfde047,
      roughness: 0.36,
      metalness: 0.25,
      surface: 'horn',
    });

    // Fiery Crimson-Violet Dorsal Mane
    this.maneMat = createAnimeMToonMaterial({
      color: 0xdc2626,
      shadeColor: 0x7f1d1d,
      emissive: 0x991b1b,
      emissiveIntensity: 0.38,
      rimColor: 0xf97316,
      surface: 'hair',
    });

    // Homuragumo Floating Flame Clouds (Red-Orange with Gold Rim)
    this.cloudMat = new THREE.MeshStandardMaterial({
      color: 0xea580c,
      emissive: new THREE.Color(0x9a3412),
      emissiveIntensity: 0.55,
      roughness: 0.42,
      metalness: 0.05,
    });

    this.magmaMat = createFlowingMagmaShellMaterial();

    // Build Sculpted Eastern Dragon Head
    this.mouthCoreMesh = this.buildDragonHead();
    this.root.add(this.headGroup);

    // Build 32 Articulated Serpentine Spine Segments + 4 Clawed Dragon Legs + Tail Tuft
    this.buildSerpentineBody();
    this.buildHomuragumoClouds();

    this.root.visible = false;
  }

  private buildDragonHead(): THREE.Mesh {
    const hornMat = createAnimeMToonMaterial({
      color: 0x1e1b4b,
      shadeColor: 0x090418,
      rimColor: 0xc084fc,
      surface: 'horn',
    });
    const antlerMat = createAnimeMToonMaterial({
      color: 0xd97706,
      shadeColor: 0x78350f,
      rimColor: 0xfbbf24,
      surface: 'horn',
    });
    const fangMat = new THREE.MeshStandardMaterial({
      color: 0xfef3c7,
      roughness: 0.22,
      metalness: 0.1,
    });

    // Upper Cranium & Fierce Snout Bridge
    const upperSkullParts: THREE.BufferGeometry[] = [];
    const cranium = new THREE.BoxGeometry(1.18, 0.86, 1.35);
    cranium.translate(0, 0.22, -0.15);
    upperSkullParts.push(cranium);

    const snout = new THREE.BoxGeometry(0.88, 0.54, 1.55);
    snout.translate(0, 0.12, 1.05);
    upperSkullParts.push(snout);

    for (const side of [-1, 1]) {
      const brow = new THREE.BoxGeometry(0.32, 0.24, 0.82);
      brow.rotateZ(side * -0.28);
      brow.translate(side * 0.48, 0.52, 0.28);
      upperSkullParts.push(brow);
    }

    const skullMesh = new THREE.Mesh(
      mergeStaticGeometries(upperSkullParts),
      this.scaleMat
    );
    upperSkullParts.forEach((g) => g.dispose());
    skullMesh.castShadow = true;
    this.headGroup.add(skullMesh);

    // Upper Fangs
    const fangParts: THREE.BufferGeometry[] = [];
    for (let i = 0; i < 5; i++) {
      for (const side of [-1, 1]) {
        const z = 0.45 + i * 0.28;
        const len = i === 4 ? 0.36 : 0.2;
        const fg = new THREE.ConeGeometry(0.055, len, 6);
        fg.rotateX(Math.PI);
        fg.translate(side * 0.36, -0.14 - len * 0.35, z);
        fangParts.push(fg);
      }
    }
    this.headGroup.add(new THREE.Mesh(mergeStaticGeometries(fangParts), fangMat));
    fangParts.forEach((g) => g.dispose());

    // Glowing Crimson-Gold Dragon Eyes
    const eyeMat = new THREE.MeshBasicMaterial({ color: 0xfbbf24 });
    for (const side of [-1, 1]) {
      const eye = new THREE.Mesh(new THREE.SphereGeometry(0.13, 10, 8), eyeMat);
      eye.scale.set(0.7, 0.85, 1.35);
      eye.position.set(side * 0.54, 0.34, 0.32);
      this.headGroup.add(eye);
    }

    // Sweeping Curved Oni Horns + Branching Stag Antlers
    for (const side of [-1, 1]) {
      const oniCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(side * 0.42, 0.52, -0.15),
        new THREE.Vector3(side * 0.98, 1.05, -0.55),
        new THREE.Vector3(side * 1.28, 1.72, -0.95),
      ]);
      const oniHorn = new THREE.Mesh(
        new THREE.TubeGeometry(oniCurve, 10, 0.14, 7, false),
        hornMat
      );
      this.headGroup.add(oniHorn);

      const antlerCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(side * 0.26, 0.6, -0.32),
        new THREE.Vector3(side * 0.52, 1.25, -0.88),
        new THREE.Vector3(side * 0.68, 1.85, -1.48),
      ]);
      const antler = new THREE.Mesh(
        new THREE.TubeGeometry(antlerCurve, 9, 0.075, 6, false),
        antlerMat
      );
      this.headGroup.add(antler);

      // Long Flowing Dragon Whiskers from Snout
      const whiskerCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(side * 0.42, 0.08, 1.55),
        new THREE.Vector3(side * 0.95, -0.15, 1.15),
        new THREE.Vector3(side * 1.45, -0.55, 0.35),
        new THREE.Vector3(side * 1.65, -0.85, -0.65),
      ]);
      const whisker = new THREE.Mesh(
        new THREE.TubeGeometry(whiskerCurve, 12, 0.045, 6, false),
        this.bellyMat
      );
      this.headGroup.add(whisker);
    }

    // Fiery Head Mane Crown
    const crownMane = new THREE.Mesh(
      new THREE.ConeGeometry(0.68, 1.35, 9),
      this.maneMat
    );
    crownMane.rotation.x = -Math.PI * 0.42;
    crownMane.position.set(0, 0.58, -0.82);
    this.headGroup.add(crownMane);

    // Articulated Lower Jaw + Glowing Bolo Breath Throat Core
    this.lowerJawGroup.position.set(0, -0.12, 0.1);
    const jawSlab = new THREE.Mesh(
      new THREE.BoxGeometry(0.76, 0.28, 1.48),
      this.bellyMat
    );
    jawSlab.position.set(0, -0.12, 0.72);
    this.lowerJawGroup.add(jawSlab);
    this.headGroup.add(this.lowerJawGroup);

    const mouthCore = new THREE.Mesh(
      new THREE.SphereGeometry(0.34, 12, 10),
      new THREE.MeshBasicMaterial({
        color: 0xffedd5,
      })
    );
    mouthCore.position.set(0, 0.02, 0.85);
    mouthCore.visible = false;
    this.headGroup.add(mouthCore);

    // Head Magma Envelope
    const headMagma = new THREE.Mesh(
      new THREE.SphereGeometry(1.18, 14, 12),
      this.magmaMat
    );
    headMagma.scale.set(0.95, 0.85, 1.55);
    headMagma.position.set(0, 0.18, 0.48);
    headMagma.visible = false;
    this.headGroup.add(headMagma);
    this.magmaSegments.push(headMagma);

    return mouthCore;
  }

  private buildSerpentineBody(): void {
    const sharedSegGeo = new THREE.CylinderGeometry(0.62, 0.66, 1.05, 12, 1, false);
    sharedSegGeo.rotateX(Math.PI / 2);

    const sharedBellyGeo = new THREE.BoxGeometry(0.76, 0.24, 0.98);
    const sharedManeSpikeGeo = new THREE.ConeGeometry(0.24, 0.78, 6);
    sharedManeSpikeGeo.rotateX(-0.48);

    const sharedMagmaSegGeo = new THREE.SphereGeometry(0.88, 10, 8);
    sharedMagmaSegGeo.scale(1.05, 1.05, 1.35);

    for (let i = 0; i < DRAGON_SEGMENTS; i++) {
      const u = i / (DRAGON_SEGMENTS - 1);
      // Taper gracefully from muscular neck/chest down to whip-like dragon tail
      const radiusScale =
        u < 0.18
          ? THREE.MathUtils.lerp(0.92, 1.18, u / 0.18)
          : THREE.MathUtils.lerp(1.18, 0.24, Math.pow((u - 0.18) / 0.82, 1.15));

      const segGroup = new THREE.Group();

      const scaleCyl = new THREE.Mesh(sharedSegGeo, this.scaleMat);
      scaleCyl.scale.set(radiusScale, radiusScale, 1.08);
      scaleCyl.castShadow = i % 2 === 0;
      segGroup.add(scaleCyl);

      const bellyPlate = new THREE.Mesh(sharedBellyGeo, this.bellyMat);
      bellyPlate.scale.set(radiusScale * 0.92, radiusScale * 0.75, 1.0);
      bellyPlate.position.y = -0.46 * radiusScale;
      segGroup.add(bellyPlate);

      if (i % 2 === 0) {
        const spike = new THREE.Mesh(sharedManeSpikeGeo, this.maneMat);
        spike.scale.setScalar(radiusScale * 0.95);
        spike.position.y = 0.65 * radiusScale;
        segGroup.add(spike);
      }

      // Attach 4 muscular 4-clawed Dragon Limbs at front shoulders (i === 5) and hind hips (i === 18)
      if (i === 5 || i === 18) {
        for (const side of [-1, 1] as const) {
          segGroup.add(this.buildClawedLimb(side, radiusScale));
        }
      }

      // Blazing Flame Tail Tuft on final segment
      if (i === DRAGON_SEGMENTS - 1) {
        const tailTuft = new THREE.Mesh(
          new THREE.ConeGeometry(0.48, 1.65, 8),
          this.maneMat
        );
        tailTuft.rotation.x = -Math.PI / 2;
        tailTuft.position.z = -0.85;
        segGroup.add(tailTuft);
      }

      // Flowing Magma Shell Overlay (`kaido_flamedragon`)
      const magmaOverlay = new THREE.Mesh(sharedMagmaSegGeo, this.magmaMat);
      magmaOverlay.scale.setScalar(radiusScale * 1.32);
      magmaOverlay.visible = false;
      segGroup.add(magmaOverlay);
      this.magmaSegments.push(magmaOverlay);

      this.segments.push(segGroup);
      this.root.add(segGroup);
    }
  }

  private buildClawedLimb(side: -1 | 1, scale: number): THREE.Group {
    const limb = new THREE.Group();
    const parts: THREE.BufferGeometry[] = [];

    const thigh = new THREE.CylinderGeometry(0.28, 0.22, 0.95, 8);
    thigh.rotateZ(side * 0.55);
    thigh.translate(side * 0.72, -0.35, 0);
    parts.push(thigh);

    const forearm = new THREE.CylinderGeometry(0.21, 0.16, 0.85, 8);
    forearm.rotateX(0.35);
    forearm.translate(side * 0.98, -0.95, 0.22);
    parts.push(forearm);

    const limbMesh = new THREE.Mesh(mergeStaticGeometries(parts), this.scaleMat);
    parts.forEach((g) => g.dispose());
    limb.add(limbMesh);

    const clawParts: THREE.BufferGeometry[] = [];
    for (let c = -1; c <= 1; c++) {
      const claw = new THREE.ConeGeometry(0.065, 0.34, 5);
      claw.rotateX(Math.PI * 0.42);
      claw.translate(side * (0.98 + c * 0.11), -1.32, 0.52);
      clawParts.push(claw);
    }
    limb.add(new THREE.Mesh(mergeStaticGeometries(clawParts), this.bellyMat));
    clawParts.forEach((g) => g.dispose());

    limb.scale.setScalar(scale);
    return limb;
  }

  private buildHomuragumoClouds(): void {
    const puffGeo = new THREE.SphereGeometry(0.42, 10, 8);
    for (let c = 0; c < 6; c++) {
      const cluster = new THREE.Group();
      for (let p = 0; p < 4; p++) {
        const puff = new THREE.Mesh(puffGeo, this.cloudMat);
        const s = 0.85 + (p % 2) * 0.45;
        puff.scale.set(s * 1.4, s * 0.72, s);
        puff.position.set((p - 1.5) * 0.42, (p % 2) * 0.14, 0);
        cluster.add(puff);
      }
      this.flameCloudClusters.push(cluster);
      this.root.add(cluster);
    }
  }

  public setMagmaMode(enabled: boolean): void {
    if (this.isMagmaMode === enabled) return;
    this.isMagmaMode = enabled;
    for (let i = 0; i < this.magmaSegments.length; i++) {
      this.magmaSegments[i].visible = enabled;
    }
    this.cloudMat.color.setHex(enabled ? 0xf97316 : 0xea580c);
    this.cloudMat.emissive.setHex(enabled ? 0xdc2626 : 0x9a3412);
    this.cloudMat.emissiveIntensity = enabled ? 0.95 : 0.55;
  }

  public setJawRoar(openAmount: number, glowingCore = false): void {
    this.jawOpenRatio = THREE.MathUtils.clamp(openAmount, 0, 1);
    this.lowerJawGroup.rotation.x = this.jawOpenRatio * 0.62;
    this.mouthCoreMesh.visible = glowingCore || this.jawOpenRatio > 0.35;
    if (this.mouthCoreMesh.visible) {
      this.mouthCoreMesh.scale.setScalar(0.85 + this.jawOpenRatio * 0.55);
    }
  }

  /**
   * Animates the 32-segment Serpentine 3D Dragon in local fighter space (+Z forward, Y up).
   * Coils majestically in mid-air during idle/move and lunges forward during attacks/Bolo Breath!
   */
  public update(
    dt: number,
    elapsed: number,
    speedNorm: number,
    attackLunge: number,
    isUltimate: boolean
  ): void {
    if (!this.root.visible) return;

    if (this.isMagmaMode) {
      this.magmaMat.uniforms.uTime.value = elapsed;
    }

    const waveFreq = isUltimate ? 7.5 : 4.2 + speedNorm * 2.5;
    const headHoverY =
      (isUltimate ? 4.8 : 3.05) + Math.sin(elapsed * 3.1) * 0.28;
    const headForwardZ = 1.45 + attackLunge * 2.8;

    // Update 9 3D spline control points from head (index 0) back through coiling sky loops to tail (index 8)
    this.controlPoints[0].set(
      Math.sin(elapsed * 2.4) * 0.32,
      headHoverY,
      headForwardZ
    );

    for (let k = 1; k < CONTROL_POINT_COUNT; k++) {
      const t = k / (CONTROL_POINT_COUNT - 1);
      const phase = elapsed * waveFreq - k * 0.92;
      const coilRadius = (1.35 + t * 2.45) * (1 - attackLunge * 0.35);
      const x = Math.sin(phase) * coilRadius;
      const y =
        headHoverY +
        0.55 +
        Math.cos(phase * 0.85 + k * 0.5) * (0.85 + t * 0.65) -
        t * 0.45;
      const z = headForwardZ - k * (2.05 + attackLunge * 0.35) + Math.cos(phase) * 0.65;
      this.controlPoints[k].set(x, Math.max(0.65, y), z);
    }

    // Orient Head at u = 0 facing forward (+Z / tangent)
    this.curve.getPointAt(0, _pt);
    this.curve.getTangentAt(0.02, _tan);
    this.headGroup.position.copy(_pt);
    // Tangent runs from head -> tail (-Z), so negate tangent to face forward!
    _lookTarget.copy(_pt).sub(_tan);
    this.headGroup.lookAt(_lookTarget);

    // Decay jaw roar smoothly when not actively driven
    if (this.jawOpenRatio > 0.01 && attackLunge <= 0.05) {
      this.setJawRoar(THREE.MathUtils.damp(this.jawOpenRatio, 0.08, 6, dt), false);
    }

    // Place all 32 articulated dragon segments along the live 3D Catmull-Rom curve
    for (let i = 0; i < DRAGON_SEGMENTS; i++) {
      const u = (i + 0.6) / (DRAGON_SEGMENTS + 0.6);
      this.curve.getPointAt(u, _pt);
      this.curve.getTangentAt(u, _tan);

      const seg = this.segments[i];
      seg.position.copy(_pt);
      _lookTarget.copy(_pt).sub(_tan);
      seg.up.copy(_up);
      seg.lookAt(_lookTarget);
    }

    // Float Homuragumo Flame Clouds beneath body coils
    for (let c = 0; c < this.flameCloudClusters.length; c++) {
      const u = 0.12 + (c / this.flameCloudClusters.length) * 0.72;
      this.curve.getPointAt(u, _pt);
      const cl = this.flameCloudClusters[c];
      cl.position.set(
        _pt.x + Math.sin(elapsed * 3 + c) * 0.45,
        Math.max(0.35, _pt.y - 1.05),
        _pt.z
      );
      cl.rotation.y = elapsed * 0.8 + c;
    }
  }
}
