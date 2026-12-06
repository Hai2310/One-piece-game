import * as THREE from 'three';
import {
  attachMToonOutline,
  createAnimeMToonMaterial,
  subdivideBlenderSmooth,
} from './AnimeCharacterEngine';
import type { FighterRig } from './CharacterRigBuilder';

const TUBE_RINGS = 20;
const TUBE_RADIAL = 10;

const GATLING_FIST_POOL = 24;
const GATLING_TRAIL_LAYERS = 3;
const GATLING_TRAIL_POOL = GATLING_FIST_POOL * GATLING_TRAIL_LAYERS; // 72
const GATLING_SPEEDLINE_POOL = 32;

const _pt = new THREE.Vector3();
const _tan = new THREE.Vector3();
const _upRef = new THREE.Vector3();
const _norm = new THREE.Vector3();
const _binorm = new THREE.Vector3();
const _dummy = new THREE.Object3D();
const _color = new THREE.Color();
const _zeroMatrix = new THREE.Matrix4().makeScale(0, 0, 0);

let sharedClenchedFistGeo: THREE.BufferGeometry | null = null;
let sharedSandaledFootGeo: THREE.BufferGeometry | null = null;
let sharedSpeedLineGeo: THREE.BufferGeometry | null = null;
let sharedAfterimageArmGeo: THREE.BufferGeometry | null = null;

/**
 * Builds a Loop-Subdivided Sculpted 3D Anime Clenched Fist
 * (rounded metacarpal palm + 4 prominent knuckle ridges + tucked thumb).
 * Forward punch direction is +Z; wrist attachment sits near Z = -0.14.
 */
function getClenchedFistGeometry(): THREE.BufferGeometry {
  if (sharedClenchedFistGeo) return sharedClenchedFistGeo;
  sharedClenchedFistGeo = subdivideBlenderSmooth(
    'elastic_clenched_anime_fist',
    () => {
      const sph = new THREE.SphereGeometry(0.165, 16, 12);
      const pos = sph.attributes.position;
      for (let i = 0; i < pos.count; i++) {
        let x = pos.getX(i);
        let y = pos.getY(i);
        let z = pos.getZ(i);

        // Slightly wider across knuckles, slightly flatter top-to-bottom
        x *= 1.16;
        y *= 0.94;
        z *= 1.18;

        // 4 sculpted knuckle bumps along the front punching face (+Z)
        if (z > 0.04) {
          const knuckleWave = Math.cos((x / 0.19) * Math.PI * 3.8) * 0.02;
          z += Math.max(0, knuckleWave) + 0.018;
          y *= 0.94;
        }

        // Tucked thumb bulge on inner lower side
        if (x < -0.05 && y < 0.04 && z > -0.06 && z < 0.11) {
          x -= 0.03;
          y -= 0.018;
        }

        // Slight wrist taper at -Z
        if (z < -0.08) {
          const w = 0.78;
          x *= w;
          y *= w;
        }

        pos.setXYZ(i, x, y, z);
      }
      sph.computeVertexNormals();
      return sph;
    },
    1
  );
  return sharedClenchedFistGeo;
}

/**
 * Builds a Sculpted 3D Anime Foot / Sandal Sole for Stamp, Whip, Gigant Axe & Gigant Stomp!
 * Forward kick/sole impact direction is +Z; ankle sits near Z = -0.14.
 */
function getSandaledFootGeometry(): THREE.BufferGeometry {
  if (sharedSandaledFootGeo) return sharedSandaledFootGeo;
  sharedSandaledFootGeo = subdivideBlenderSmooth(
    'elastic_sandaled_anime_foot',
    () => {
      const box = new THREE.BoxGeometry(0.19, 0.34, 0.16, 4, 6, 4);
      const pos = box.attributes.position;
      for (let i = 0; i < pos.count; i++) {
        let x = pos.getX(i);
        let y = pos.getY(i);
        let z = pos.getZ(i);

        // Round toes at top (+Y) and heel at bottom (-Y), sole faces +Z
        const arch = 1.0 - Math.abs(y) * 0.65;
        x *= 0.92 + (y > 0 ? 0.18 : -0.06);
        z *= 0.85 + arch * 0.22;
        if (z > 0.03) {
          // Flat striking sandal sole
          z = 0.075 + Math.cos(y * 9.0) * 0.005;
        }
        pos.setXYZ(i, x, y, z);
      }
      box.computeVertexNormals();
      return box;
    },
    1
  );
  return sharedSandaledFootGeo;
}

function getSpeedLineGeometry(): THREE.BufferGeometry {
  if (sharedSpeedLineGeo) return sharedSpeedLineGeo;
  const g = new THREE.ConeGeometry(0.032, 2.4, 6, 1, true);
  g.rotateX(Math.PI / 2); // Tip points +Z
  sharedSpeedLineGeo = g;
  return sharedSpeedLineGeo;
}

function getAfterimageArmGeometry(): THREE.BufferGeometry {
  if (sharedAfterimageArmGeo) return sharedAfterimageArmGeo;
  const g = new THREE.CapsuleGeometry(0.115, 0.9, 4, 8);
  g.rotateX(Math.PI / 2); // Stretches along Z
  sharedAfterimageArmGeo = g;
  return sharedAfterimageArmGeo;
}

/**
 * Zero-GC Dynamic Curved Elastic Tube (`THREE.CatmullRomCurve3` + pre-allocated `BufferGeometry`).
 * Supports authentic Gear 3 Bone-Balloon (`Hone Fusen`) bulbous forearm inflation & sculpted foot/fist!
 */
class DynamicElasticTube {
  public readonly group = new THREE.Group();
  public readonly tubeMesh: THREE.Mesh;
  public readonly fistGroup = new THREE.Group();
  public readonly fistMesh: THREE.Mesh;
  public readonly footMesh: THREE.Mesh;
  public readonly flameAuraRing: THREE.Mesh;
  public readonly hakiSpiralRing: THREE.Mesh;

  private readonly geo: THREE.BufferGeometry;
  private readonly posAttr: THREE.BufferAttribute;
  private readonly normAttr: THREE.BufferAttribute;
  private readonly curve: THREE.CatmullRomCurve3;
  private readonly c0 = new THREE.Vector3();
  private readonly c1 = new THREE.Vector3();
  private readonly c2 = new THREE.Vector3();
  private readonly c3 = new THREE.Vector3();

  constructor(skinMat: THREE.Material) {
    const vertCount = (TUBE_RINGS + 1) * (TUBE_RADIAL + 1);
    const positions = new Float32Array(vertCount * 3);
    const normals = new Float32Array(vertCount * 3);
    const uvs = new Float32Array(vertCount * 2);
    const indices: number[] = [];

    for (let i = 0; i <= TUBE_RINGS; i++) {
      const u = i / TUBE_RINGS;
      for (let j = 0; j <= TUBE_RADIAL; j++) {
        const idx2 = (i * (TUBE_RADIAL + 1) + j) * 2;
        uvs[idx2] = u;
        uvs[idx2 + 1] = j / TUBE_RADIAL;
      }
    }

    for (let i = 1; i <= TUBE_RINGS; i++) {
      for (let j = 1; j <= TUBE_RADIAL; j++) {
        const a = (TUBE_RADIAL + 1) * (i - 1) + (j - 1);
        const b = (TUBE_RADIAL + 1) * i + (j - 1);
        const c = (TUBE_RADIAL + 1) * i + j;
        const d = (TUBE_RADIAL + 1) * (i - 1) + j;
        indices.push(a, b, d);
        indices.push(b, c, d);
      }
    }

    this.geo = new THREE.BufferGeometry();
    this.posAttr = new THREE.BufferAttribute(positions, 3);
    this.posAttr.setUsage(THREE.DynamicDrawUsage);
    this.normAttr = new THREE.BufferAttribute(normals, 3);
    this.normAttr.setUsage(THREE.DynamicDrawUsage);

    this.geo.setIndex(indices);
    this.geo.setAttribute('position', this.posAttr);
    this.geo.setAttribute('normal', this.normAttr);
    this.geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));

    this.tubeMesh = new THREE.Mesh(this.geo, skinMat);
    this.tubeMesh.frustumCulled = false;
    this.tubeMesh.castShadow = true;
    this.group.add(this.tubeMesh);

    this.fistMesh = new THREE.Mesh(getClenchedFistGeometry(), skinMat);
    this.fistMesh.castShadow = true;
    attachMToonOutline(this.fistMesh, 0.009, 0x1c100c);
    this.fistGroup.add(this.fistMesh);

    this.footMesh = new THREE.Mesh(getSandaledFootGeometry(), skinMat);
    this.footMesh.castShadow = true;
    this.footMesh.visible = false;
    attachMToonOutline(this.footMesh, 0.009, 0x1c100c);
    this.fistGroup.add(this.footMesh);

    this.flameAuraRing = new THREE.Mesh(
      new THREE.TorusGeometry(0.24, 0.055, 8, 18),
      new THREE.MeshBasicMaterial({
        color: 0xf97316,
        transparent: true,
        opacity: 0.82,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    this.flameAuraRing.visible = false;
    this.fistGroup.add(this.flameAuraRing);

    this.hakiSpiralRing = new THREE.Mesh(
      new THREE.TorusGeometry(0.21, 0.028, 6, 18),
      new THREE.MeshBasicMaterial({
        color: 0xf43f5e,
        transparent: true,
        opacity: 0.85,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    this.hakiSpiralRing.rotation.x = Math.PI * 0.32;
    this.hakiSpiralRing.visible = false;
    this.fistGroup.add(this.hakiSpiralRing);

    this.group.add(this.fistGroup);
    this.group.visible = false;

    this.curve = new THREE.CatmullRomCurve3([this.c0, this.c1, this.c2, this.c3]);
  }

  public configureLimbVisual(
    tubeMat: THREE.Material,
    tipMat: THREE.Material,
    isFoot: boolean
  ): void {
    this.tubeMesh.material = tubeMat;
    this.fistMesh.material = tipMat;
    this.footMesh.material = tipMat;
    this.fistMesh.visible = !isFoot;
    this.footMesh.visible = isFoot;
  }

  /**
   * Deforms the curved limb from `p0` (socket) through `p1`, `p2` to `p3` (wrist/ankle)
   * with authentic rubber mid-stretch thinning AND Gear 3 Bone-Balloon forearm bulb inflation!
   */
  public updateCurve(
    p0: THREE.Vector3,
    p1: THREE.Vector3,
    p2: THREE.Vector3,
    p3: THREE.Vector3,
    baseRadius: number,
    stretchDist: number,
    fistScaleX: number,
    fistScaleY: number,
    fistScaleZ: number,
    flaming: boolean,
    flameHex: number,
    hakiGiant: boolean,
    elapsed: number
  ): void {
    this.c0.copy(p0);
    this.c1.copy(p1);
    this.c2.copy(p2);
    this.c3.copy(p3);

    const stretchRatio = THREE.MathUtils.clamp((stretchDist - 1.1) / 7.5, 0, 1);
    const isBoneBalloon = fistScaleX >= 2.8;
    const posArr = this.posAttr.array as Float32Array;
    const normArr = this.normAttr.array as Float32Array;

    for (let i = 0; i <= TUBE_RINGS; i++) {
      const u = i / TUBE_RINGS;
      this.curve.getPoint(u, _pt);
      this.curve.getTangent(u, _tan);

      if (Math.abs(_tan.y) > 0.92) {
        _upRef.set(1, 0, 0);
      } else {
        _upRef.set(0, 1, 0);
      }
      _norm.crossVectors(_upRef, _tan).normalize();
      _binorm.crossVectors(_tan, _norm).normalize();

      // Authentic One Piece Gear 3 Bone-Balloon profile:
      // Thin rubber upper arm (u = 0..0.48) -> massive inflated Bone-Balloon forearm bulb (u = 0.48..1.0)!
      const socketBell = u < 0.16 ? 1.18 - (u / 0.16) * 0.18 : 1.0;
      const midThin = isBoneBalloon
        ? u < 0.5
          ? 1.0 - 0.36 * stretchRatio * Math.sin((u / 0.5) * Math.PI)
          : 1.0
        : 1.0 - 0.42 * stretchRatio * Math.sin(u * Math.PI);

      let balloonForearm = 1.0;
      if (isBoneBalloon && u > 0.48) {
        const bu = (u - 0.48) / 0.52;
        const smoothBulb = Math.sin(bu * Math.PI * 0.82);
        balloonForearm = 1.0 + smoothBulb * Math.min(4.8, (fistScaleX - 1.0) * 0.72);
      } else if (u > 0.84 && fistScaleX > 1.5) {
        balloonForearm =
          1.0 + ((u - 0.84) / 0.16) * Math.min(2.0, (fistScaleX - 1.0) * 0.48);
      }

      const r = Math.max(0.034, baseRadius * socketBell * midThin * balloonForearm);

      for (let j = 0; j <= TUBE_RADIAL; j++) {
        const angle = (j / TUBE_RADIAL) * Math.PI * 2;
        const cos = Math.cos(angle);
        const sin = Math.sin(angle);

        const nx = cos * _norm.x + sin * _binorm.x;
        const ny = cos * _norm.y + sin * _binorm.y;
        const nz = cos * _norm.z + sin * _binorm.z;

        const vIdx = (i * (TUBE_RADIAL + 1) + j) * 3;
        posArr[vIdx] = _pt.x + r * nx;
        posArr[vIdx + 1] = _pt.y + r * ny;
        posArr[vIdx + 2] = _pt.z + r * nz;

        normArr[vIdx] = nx;
        normArr[vIdx + 1] = ny;
        normArr[vIdx + 2] = nz;
      }
    }

    this.posAttr.needsUpdate = true;
    this.normAttr.needsUpdate = true;

    // Orient & scale the sculpted 3D fist/foot at the tip of the curve
    this.curve.getTangent(1.0, _tan);
    this.fistGroup.position.copy(p3);
    _pt.copy(p3).add(_tan);
    this.fistGroup.lookAt(this.group.localToWorld(_pt.clone()));
    this.fistGroup.scale.set(fistScaleX, fistScaleY, fistScaleZ);

    this.flameAuraRing.visible = flaming || isBoneBalloon;
    if (this.flameAuraRing.visible) {
      const ringHex = flaming ? flameHex : 0xe11d48;
      (this.flameAuraRing.material as THREE.MeshBasicMaterial).color.setHex(ringHex);
      this.flameAuraRing.rotation.z = elapsed * 20;
      const s = 1 + Math.sin(elapsed * 28) * 0.16;
      this.flameAuraRing.scale.set(s, s, 1);
    }

    this.hakiSpiralRing.visible = hakiGiant || isBoneBalloon;
    if (this.hakiSpiralRing.visible) {
      this.hakiSpiralRing.rotation.y = elapsed * 24;
      this.hakiSpiralRing.rotation.z = -elapsed * 16;
    }
  }
}

export type ElasticLimbKind = 'rightArm' | 'leftArm' | 'bothArms' | 'rightLeg' | 'leftLeg';

export interface ElasticStretchOptions {
  limb: ElasticLimbKind;
  reach: number;
  startupSec: number;
  activeSec: number;
  recoverySec: number;
  giantScale?: number;
  hakiCoated?: boolean;
  flaming?: boolean;
  flameHex?: number;
  spin360?: boolean;
  corkscrew?: boolean;
  overheadSlam?: boolean;
  /** Gear 3 Hone Fusen: bites thumb at mouth and visibly blows air to balloon limb huge! */
  thumbBlowInflate?: boolean;
  /** Gigant Axe / Gigant Stomp: raises colossal foot sky-high then cleaves straight down! */
  verticalAxeSlam?: boolean;
  /** Bazooka / Grizzly Magnum / Leo Bazooka: pulls both arms 4.8m BEHIND back before snapping forward! */
  rearPullBazooka?: boolean;
  /** Rocket: shoots twin arms forward first, then slingshots body! */
  rocketSlingshot?: boolean;
}

interface GatlingFistSlot {
  active: boolean;
  age: number;
  life: number;
  originX: number;
  originY: number;
  originZ: number;
  dirX: number;
  dirY: number;
  dirZ: number;
  reach: number;
  scale: number;
  colorHex: number;
  midX?: number;
  midY?: number;
  midZ?: number;
  endX?: number;
  endY?: number;
  endZ?: number;
  bent?: boolean;
}

interface GatlingTrailSlot {
  active: boolean;
  age: number;
  life: number;
  x: number;
  y: number;
  z: number;
  dirX: number;
  dirY: number;
  dirZ: number;
  len: number;
  scale: number;
  colorHex: number;
}

/**
 * High-Performance `THREE.InstancedMesh` Pool for Luffy's 40-Hit Gatling Storm EX (`[U]`)!
 * Supports Gear 3 `Elephant Gatling` (`fistScaleMultiplier = 3.2`) giant Bone-Balloon boulder fists!
 */
export class GatlingStormPool {
  public readonly group = new THREE.Group();
  private readonly fistMesh: THREE.InstancedMesh;
  private readonly armSegMesh: THREE.InstancedMesh;
  private readonly trailMesh: THREE.InstancedMesh;
  private readonly speedLineMesh: THREE.InstancedMesh;

  private readonly fists: GatlingFistSlot[] = [];
  private readonly trails: GatlingTrailSlot[] = [];

  private stormActive = false;
  private stormTimer = 0;
  private stormDuration = 0;
  private spawnAccumulator = 0;
  private spawnCursor = 0;
  private trailCursor = 0;
  private stormReach = 7.4;
  private stormScaleMult = 1.0;
  private stormColorHex = 0xeeb890;
  private stormTrailHex = 0xfef08a;
  private stormFlaming = false;
  private stormPattern: 'forward' | 'sky_rain' | 'mamba_zigzag' = 'forward';
  private stormTargetDist = 7.5;

  constructor() {
    const fistMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 0.22,
      metalness: 0.45,
      envMapIntensity: 1.4,
    });

    this.fistMesh = new THREE.InstancedMesh(
      getClenchedFistGeometry(),
      fistMat,
      GATLING_FIST_POOL
    );
    this.fistMesh.frustumCulled = false;
    this.fistMesh.instanceColor = new THREE.InstancedBufferAttribute(
      new Float32Array(GATLING_FIST_POOL * 3),
      3
    );

    const armSegGeo = new THREE.CylinderGeometry(0.11, 0.13, 1.0, 8);
    armSegGeo.rotateX(Math.PI / 2);
    const armSegMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 0.25,
      metalness: 0.35,
      emissive: 0x3b0712,
      emissiveIntensity: 0.45,
    });
    this.armSegMesh = new THREE.InstancedMesh(armSegGeo, armSegMat, GATLING_FIST_POOL * 2);
    this.armSegMesh.frustumCulled = false;
    this.armSegMesh.instanceColor = new THREE.InstancedBufferAttribute(
      new Float32Array(GATLING_FIST_POOL * 2 * 3),
      3
    );
    for (let i = 0; i < GATLING_FIST_POOL * 2; i++) {
      this.armSegMesh.setMatrixAt(i, _zeroMatrix);
      this.armSegMesh.setColorAt(i, _color.setHex(0x1a0508));
    }

    const trailMat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.42,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    this.trailMesh = new THREE.InstancedMesh(
      getAfterimageArmGeometry(),
      trailMat,
      GATLING_TRAIL_POOL
    );
    this.trailMesh.frustumCulled = false;
    this.trailMesh.instanceColor = new THREE.InstancedBufferAttribute(
      new Float32Array(GATLING_TRAIL_POOL * 3),
      3
    );

    const speedLineMat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.65,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    this.speedLineMesh = new THREE.InstancedMesh(
      getSpeedLineGeometry(),
      speedLineMat,
      GATLING_SPEEDLINE_POOL
    );
    this.speedLineMesh.frustumCulled = false;
    this.speedLineMesh.instanceColor = new THREE.InstancedBufferAttribute(
      new Float32Array(GATLING_SPEEDLINE_POOL * 3),
      3
    );

    for (let i = 0; i < GATLING_FIST_POOL; i++) {
      this.fistMesh.setMatrixAt(i, _zeroMatrix);
      this.fistMesh.setColorAt(i, _color.setHex(0xffffff));
      this.fists.push({
        active: false,
        age: 0,
        life: 0.14,
        originX: 0,
        originY: 2.1,
        originZ: 0.2,
        dirX: 0,
        dirY: 0,
        dirZ: 1,
        reach: 7,
        scale: 1,
        colorHex: 0xeeb890,
      });
    }

    for (let i = 0; i < GATLING_TRAIL_POOL; i++) {
      this.trailMesh.setMatrixAt(i, _zeroMatrix);
      this.trailMesh.setColorAt(i, _color.setHex(0xffffff));
      this.trails.push({
        active: false,
        age: 0,
        life: 0.1,
        x: 0,
        y: 2.1,
        z: 1,
        dirX: 0,
        dirY: 0,
        dirZ: 1,
        len: 2.2,
        scale: 1,
        colorHex: 0xfef08a,
      });
    }

    for (let i = 0; i < GATLING_SPEEDLINE_POOL; i++) {
      this.speedLineMesh.setMatrixAt(i, _zeroMatrix);
      this.speedLineMesh.setColorAt(i, _color.setHex(0xffffff));
    }

    this.fistMesh.instanceMatrix.needsUpdate = true;
    this.armSegMesh.instanceMatrix.needsUpdate = true;
    this.trailMesh.instanceMatrix.needsUpdate = true;
    this.speedLineMesh.instanceMatrix.needsUpdate = true;

    this.group.add(this.trailMesh, this.armSegMesh, this.speedLineMesh, this.fistMesh);
    this.group.visible = false;
  }

  public get isActive(): boolean {
    return this.stormActive;
  }

  public startStorm(opts: {
    durationSec: number;
    reach: number;
    formTier: number;
    isAwakened: boolean;
    fistScaleMultiplier?: number;
    pattern?: 'forward' | 'sky_rain' | 'mamba_zigzag';
    targetDistance?: number;
  }): void {
    this.stormActive = true;
    this.stormTimer = 0;
    this.stormDuration = opts.durationSec;
    this.spawnAccumulator = 0.06;
    this.stormReach = opts.reach;
    this.stormPattern = opts.pattern ?? 'forward';
    this.stormTargetDist = opts.targetDistance ?? 7.5;
    this.stormScaleMult =
      opts.fistScaleMultiplier ??
      (opts.formTier === 2 ? 3.2 : opts.formTier === 3 ? 1.7 : opts.formTier === 4 ? 1.55 : 1.0);
    this.stormFlaming = opts.isAwakened || opts.formTier === 1 || opts.formTier === 4;

    if (this.stormPattern === 'sky_rain' || this.stormPattern === 'mamba_zigzag') {
      // Snakeman Black Mamba: black-crimson Busoshoku Haki fists with sharp zigzag arcs!
      this.stormColorHex = 0x1a0508;
      this.stormTrailHex = 0xf43f5e;
    } else if (opts.formTier === 4) {
      this.stormColorHex = 0xfef9c3;
      this.stormTrailHex = 0xfbbf24;
    } else if (opts.formTier === 2) {
      // Gear 3 Elephant Gatling: Glossy dark-crimson Busoshoku Haki giant boulder fists!
      this.stormColorHex = 0x3b0819;
      this.stormTrailHex = 0xe11d48;
    } else if (opts.formTier >= 3) {
      this.stormColorHex = 0xbe123c;
      this.stormTrailHex = opts.isAwakened ? 0xf97316 : 0xf43f5e;
    } else if (opts.formTier === 1 || opts.isAwakened) {
      this.stormColorHex = opts.isAwakened ? 0xfb923c : 0xff8fa3;
      this.stormTrailHex = opts.isAwakened ? 0xfef08a : 0xffccd5;
    } else {
      this.stormColorHex = 0xeeb890;
      this.stormTrailHex = 0xe0f2fe;
    }

    this.group.visible = true;
  }

  /** Spawns the colossal Final Finisher Fist at the end of the Gatling Storm! */
  public triggerFinisherPunch(reach: number, scaleOverride?: number): void {
    const finScale = scaleOverride ?? Math.max(2.6, this.stormScaleMult * 1.65);
    if (this.stormPattern === 'mamba_zigzag') {
      this.spawnBentFist(
        0.35,
        2.2,
        0.35,
        0,
        8.4,
        this.stormTargetDist * 0.48,
        0,
        0.45,
        this.stormTargetDist,
        finScale * 1.2,
        0xe11d48,
        0.34
      );
      return;
    }
    if (this.stormPattern === 'sky_rain') {
      const oy = 9.0;
      const dist = Math.abs(0.2 - oy);
      this.spawnSingleFist(0, oy, this.stormTargetDist, 0, -1, 0, dist, finScale, 0xe11d48, 0.28);
      return;
    }
    this.spawnSingleFist(0, 2.25, 0.35, 0, 0.02, 1, reach * 1.14, finScale, 0xe11d48, 0.26);
  }

  public clearAll(): void {
    this.stormActive = false;
    for (let i = 0; i < GATLING_FIST_POOL; i++) {
      this.fists[i].active = false;
      this.fists[i].bent = false;
      this.fistMesh.setMatrixAt(i, _zeroMatrix);
    }
    for (let i = 0; i < GATLING_FIST_POOL * 2; i++) {
      this.armSegMesh.setMatrixAt(i, _zeroMatrix);
    }
    for (let i = 0; i < GATLING_TRAIL_POOL; i++) {
      this.trails[i].active = false;
      this.trailMesh.setMatrixAt(i, _zeroMatrix);
    }
    for (let i = 0; i < GATLING_SPEEDLINE_POOL; i++) {
      this.speedLineMesh.setMatrixAt(i, _zeroMatrix);
    }
    this.fistMesh.instanceMatrix.needsUpdate = true;
    this.armSegMesh.instanceMatrix.needsUpdate = true;
    this.trailMesh.instanceMatrix.needsUpdate = true;
    this.speedLineMesh.instanceMatrix.needsUpdate = true;
    this.group.visible = false;
  }

  private spawnBentFist(
    ox: number,
    oy: number,
    oz: number,
    mx: number,
    my: number,
    mz: number,
    ex: number,
    ey: number,
    ez: number,
    scale: number,
    colorHex: number,
    life = 0.25
  ): void {
    const idx = this.spawnCursor % GATLING_FIST_POOL;
    this.spawnCursor++;
    const slot = this.fists[idx];
    slot.active = true;
    slot.age = 0;
    slot.life = life;
    slot.originX = ox;
    slot.originY = oy;
    slot.originZ = oz;
    slot.midX = mx;
    slot.midY = my;
    slot.midZ = mz;
    slot.endX = ex;
    slot.endY = ey;
    slot.endZ = ez;
    slot.bent = true;
    slot.dirX = 0;
    slot.dirY = 0;
    slot.dirZ = 1;
    slot.reach = Math.hypot(ex - mx, ey - my, ez - mz);
    slot.scale = scale;
    slot.colorHex = colorHex;

    // Trail burst on apex -> target leg
    const dx = ex - mx;
    const dy = ey - my;
    const dz = ez - mz;
    const dLen = Math.max(0.5, Math.hypot(dx, dy, dz));
    const nx = dx / dLen;
    const ny = dy / dLen;
    const nz = dz / dLen;
    for (let layer = 0; layer < 2; layer++) {
      const tIdx = this.trailCursor % GATLING_TRAIL_POOL;
      this.trailCursor++;
      const tr = this.trails[tIdx];
      const frac = 0.35 + layer * 0.35;
      tr.active = true;
      tr.age = layer * 0.02;
      tr.life = 0.14;
      tr.x = mx + nx * dLen * frac;
      tr.y = my + ny * dLen * frac;
      tr.z = mz + nz * dLen * frac;
      tr.dirX = nx;
      tr.dirY = ny;
      tr.dirZ = nz;
      tr.len = dLen * 0.55;
      tr.scale = Math.min(2.0, scale * 0.65);
      tr.colorHex = this.stormTrailHex;
    }
  }

  private spawnSingleFist(
    ox: number,
    oy: number,
    oz: number,
    dx: number,
    dy: number,
    dz: number,
    reach: number,
    scale: number,
    colorHex: number,
    life = 0.13
  ): void {
    const idx = this.spawnCursor % GATLING_FIST_POOL;
    this.spawnCursor++;
    const slot = this.fists[idx];
    slot.active = true;
    slot.bent = false;
    slot.age = 0;
    slot.life = life;
    slot.originX = ox;
    slot.originY = oy;
    slot.originZ = oz;
    slot.dirX = dx;
    slot.dirY = dy;
    slot.dirZ = dz;
    slot.reach = reach;
    slot.scale = scale;
    slot.colorHex = colorHex;

    for (let layer = 0; layer < GATLING_TRAIL_LAYERS; layer++) {
      const tIdx = this.trailCursor % GATLING_TRAIL_POOL;
      this.trailCursor++;
      const tr = this.trails[tIdx];
      const frac = 0.28 + layer * 0.25;
      tr.active = true;
      tr.age = layer * 0.014;
      tr.life = 0.1;
      tr.x = ox + dx * reach * frac;
      tr.y = oy + dy * reach * frac;
      tr.z = oz + dz * reach * frac;
      tr.dirX = dx;
      tr.dirY = dy;
      tr.dirZ = dz;
      tr.len = reach * 0.42;
      tr.scale = Math.min(2.1, scale * 0.72) * (0.95 - layer * 0.15);
      tr.colorHex = this.stormFlaming && layer === 0 ? 0xf97316 : this.stormTrailHex;
    }
  }

  public update(dt: number, elapsed: number): void {
    if (!this.group.visible) return;

    let anyAlive = false;

    if (this.stormActive) {
      this.stormTimer += dt;
      if (this.stormTimer >= this.stormDuration) {
        this.stormActive = false;
      } else {
        anyAlive = true;
        this.spawnAccumulator += dt;
        const interval =
          this.stormPattern === 'mamba_zigzag' ? 0.05 : this.stormScaleMult >= 2.5 ? 0.085 : 0.06;
        const perBurst =
          this.stormPattern === 'mamba_zigzag' ? 4 : this.stormScaleMult >= 2.5 ? 2 : 3;
        while (this.spawnAccumulator >= interval) {
          this.spawnAccumulator -= interval;
          if (this.stormPattern === 'mamba_zigzag') {
            for (let k = 0; k < perBurst; k++) {
              const side = (this.spawnCursor + k) % 2 === 0 ? 1 : -1;
              const isHighTriangle = (this.spawnCursor + k) % 3 !== 2;
              const ox = side * 0.42;
              const oy = 2.0 + (Math.random() - 0.5) * 0.22;
              const oz = 0.32;

              const midX = side * (1.6 + Math.random() * 1.45);
              const midY = isHighTriangle
                ? 3.3 + Math.random() * 1.9
                : 0.62 + Math.random() * 0.62;
              const midZ = this.stormTargetDist * (0.4 + Math.random() * 0.2);

              const endX = (Math.random() - 0.5) * 2.3;
              const endY = 0.55 + Math.random() * 1.65;
              const endZ = this.stormTargetDist + (Math.random() - 0.5) * 1.9;

              const scale = (1.05 + (k === 1 ? 0.22 : 0)) * this.stormScaleMult;
              const life = 0.24 + Math.random() * 0.04;

              this.spawnBentFist(
                ox,
                oy,
                oz,
                midX,
                midY,
                midZ,
                endX,
                endY,
                endZ,
                scale,
                this.stormColorHex,
                life
              );
            }
          } else if (this.stormPattern === 'sky_rain') {
            for (let k = 0; k < perBurst; k++) {
              const ox = (Math.random() - 0.5) * 5.2;
              const oy = 7.5 + Math.random() * 2.0;
              const oz = this.stormTargetDist + (Math.random() - 0.5) * 3.2;

              const targetX = ox * 0.35 + (Math.random() - 0.5) * 1.2;
              const targetY = 0.2;
              const targetZ = this.stormTargetDist + (Math.random() - 0.5) * 2.4;

              const vx = targetX - ox;
              const vy = targetY - oy;
              const vz = targetZ - oz;
              const dist = Math.max(0.5, Math.hypot(vx, vy, vz));
              const dx = vx / dist;
              const dy = vy / dist;
              const dz = vz / dist;

              const scale = (1.1 + (k === 1 ? 0.22 : 0)) * this.stormScaleMult;
              const life = 0.21 + Math.random() * 0.03;

              this.spawnSingleFist(
                ox,
                oy,
                oz,
                dx,
                dy,
                dz,
                dist,
                scale,
                this.stormColorHex,
                life
              );
            }
          } else {
            const coneRad = THREE.MathUtils.degToRad(this.stormScaleMult >= 2.5 ? 16 : 12.5);
            for (let k = 0; k < perBurst; k++) {
              const side = (this.spawnCursor + k) % 2 === 0 ? 1 : -1;
              const seed = this.spawnCursor * 1.73 + k * 2.41 + elapsed * 19;
              const yawSpread = Math.sin(seed) * coneRad;
              const pitchSpread = Math.cos(seed * 1.37) * coneRad * 0.68;

              const dx = Math.sin(yawSpread);
              const dy = Math.sin(pitchSpread);
              const dz = Math.cos(yawSpread) * Math.cos(pitchSpread);

              const ox = side * (0.38 + Math.abs(Math.cos(seed)) * 0.34);
              const oy = 1.98 + Math.sin(seed * 0.9) * 0.42;
              const oz = 0.25;
              const reach = this.stormReach * (0.86 + (k % 3) * 0.09);
              const scale = (1.12 + (k === 1 ? 0.22 : 0)) * this.stormScaleMult;

              this.spawnSingleFist(
                ox,
                oy,
                oz,
                dx,
                dy,
                dz,
                reach,
                scale,
                this.stormColorHex,
                this.stormScaleMult >= 2.5 ? 0.16 : 0.135
              );
            }
          }
        }
      }
    }

    let armSegIdx = 0;
    const pushArmSegment = (
      x0: number,
      y0: number,
      z0: number,
      x1: number,
      y1: number,
      z1: number,
      thickness: number,
      hex: number
    ) => {
      if (armSegIdx >= GATLING_FIST_POOL * 2) return;
      const segLen = Math.hypot(x1 - x0, y1 - y0, z1 - z0);
      if (segLen < 0.05) return;
      _dummy.position.set((x0 + x1) * 0.5, (y0 + y1) * 0.5, (z0 + z1) * 0.5);
      _pt.set(x1, y1, z1);
      _dummy.lookAt(_pt);
      _dummy.scale.set(thickness, thickness, segLen);
      _dummy.updateMatrix();
      this.armSegMesh.setMatrixAt(armSegIdx, _dummy.matrix);
      this.armSegMesh.setColorAt(armSegIdx, _color.setHex(hex));
      armSegIdx++;
    };

    for (let i = 0; i < GATLING_FIST_POOL; i++) {
      const f = this.fists[i];
      if (!f.active) {
        this.fistMesh.setMatrixAt(i, _zeroMatrix);
        continue;
      }
      f.age += dt;
      if (f.age >= f.life) {
        f.active = false;
        this.fistMesh.setMatrixAt(i, _zeroMatrix);
        continue;
      }
      anyAlive = true;
      const u = f.age / f.life;

      if (
        f.bent &&
        f.midX !== undefined &&
        f.midY !== undefined &&
        f.midZ !== undefined &&
        f.endX !== undefined &&
        f.endY !== undefined &&
        f.endZ !== undefined
      ) {
        const legSplit = 0.45;
        let px: number;
        let py: number;
        let pz: number;
        let nx: number;
        let ny: number;
        let nz: number;
        const armThick = Math.max(0.65, f.scale * 0.62);

        if (u <= legSplit) {
          const t = 1 - Math.pow(1 - u / legSplit, 2);
          px = THREE.MathUtils.lerp(f.originX, f.midX, t);
          py = THREE.MathUtils.lerp(f.originY, f.midY, t);
          pz = THREE.MathUtils.lerp(f.originZ, f.midZ, t);
          nx = f.midX - f.originX;
          ny = f.midY - f.originY;
          nz = f.midZ - f.originZ;
          pushArmSegment(f.originX, f.originY, f.originZ, px, py, pz, armThick, 0x1a0508);
        } else {
          const u2 = Math.min(1, (u - legSplit) / (1 - legSplit));
          const t = u2 < 0.72 ? 1 - Math.pow(1 - u2 / 0.72, 2.2) : 1 - (u2 - 0.72) * 0.18;
          px = THREE.MathUtils.lerp(f.midX, f.endX, t);
          py = THREE.MathUtils.lerp(f.midY, f.endY, t);
          pz = THREE.MathUtils.lerp(f.midZ, f.endZ, t);
          nx = f.endX - f.midX;
          ny = f.endY - f.midY;
          nz = f.endZ - f.midZ;
          pushArmSegment(f.originX, f.originY, f.originZ, f.midX, f.midY, f.midZ, armThick * 0.9, 0x2a0810);
          pushArmSegment(f.midX, f.midY, f.midZ, px, py, pz, armThick, f.colorHex);
        }

        _dummy.position.set(px, py, pz);
        _pt.set(px + nx, py + ny, pz + nz);
        _dummy.lookAt(_pt);
        const impactPeak = u > 0.72 && u < 0.92 ? 1.32 : 1.05;
        _dummy.scale.set(f.scale * impactPeak, f.scale * impactPeak, f.scale * 1.22);
        _dummy.updateMatrix();
        this.fistMesh.setMatrixAt(i, _dummy.matrix);
        this.fistMesh.setColorAt(i, _color.setHex(f.colorHex));
      } else {
        const ext =
          u < 0.55
            ? 1 - Math.pow(1 - u / 0.55, 3)
            : Math.max(0, 1 - (u - 0.55) / 0.45);
        const dist = f.reach * ext;

        _dummy.position.set(
          f.originX + f.dirX * dist,
          f.originY + f.dirY * dist,
          f.originZ + f.dirZ * dist
        );
        _pt.set(
          _dummy.position.x + f.dirX,
          _dummy.position.y + f.dirY,
          _dummy.position.z + f.dirZ
        );
        _dummy.lookAt(_pt);
        const impactPeak = u > 0.4 && u < 0.72 ? 1.28 : 1.0;
        _dummy.scale.set(
          f.scale * impactPeak,
          f.scale * impactPeak,
          f.scale * (1.15 + (1 - Math.abs(u - 0.45)) * 0.35)
        );
        _dummy.updateMatrix();
        this.fistMesh.setMatrixAt(i, _dummy.matrix);
        this.fistMesh.setColorAt(i, _color.setHex(f.colorHex));
      }
    }

    for (let sIdx = armSegIdx; sIdx < GATLING_FIST_POOL * 2; sIdx++) {
      this.armSegMesh.setMatrixAt(sIdx, _zeroMatrix);
    }

    for (let i = 0; i < GATLING_TRAIL_POOL; i++) {
      const tr = this.trails[i];
      if (!tr.active) {
        this.trailMesh.setMatrixAt(i, _zeroMatrix);
        continue;
      }
      tr.age += dt;
      if (tr.age >= tr.life) {
        tr.active = false;
        this.trailMesh.setMatrixAt(i, _zeroMatrix);
        continue;
      }
      anyAlive = true;
      const fade = Math.max(0.01, 1 - tr.age / tr.life);
      _dummy.position.set(tr.x, tr.y, tr.z);
      _pt.set(tr.x + tr.dirX, tr.y + tr.dirY, tr.z + tr.dirZ);
      _dummy.lookAt(_pt);
      _dummy.scale.set(tr.scale * fade * 0.85, tr.scale * fade * 0.85, tr.len * (0.7 + fade * 0.5));
      _dummy.updateMatrix();
      this.trailMesh.setMatrixAt(i, _dummy.matrix);
      this.trailMesh.setColorAt(i, _color.setHex(tr.colorHex).multiplyScalar(fade));
    }

    for (let i = 0; i < GATLING_SPEEDLINE_POOL; i++) {
      if (!this.stormActive) {
        this.speedLineMesh.setMatrixAt(i, _zeroMatrix);
        continue;
      }
      const phase = (elapsed * 16 + i * 0.37) % 1;
      if (this.stormPattern === 'sky_rain' || this.stormPattern === 'mamba_zigzag') {
        const ang = (i / GATLING_SPEEDLINE_POOL) * Math.PI * 2 + elapsed * 3;
        const rSpread = 0.6 + (i % 5) * 0.45;
        const x = Math.cos(ang) * rSpread;
        const z = this.stormTargetDist + Math.sin(ang) * rSpread * 0.8;
        const y = this.stormPattern === 'mamba_zigzag' ? 5.2 - phase * 4.4 : 8.6 - phase * 8.2;
        _dummy.position.set(x, y, z);
        _pt.set(0, 1.4, this.stormTargetDist);
        _dummy.lookAt(_pt);
        const pulse = Math.sin(phase * Math.PI);
        _dummy.scale.set(0.9, 0.9, (0.85 + (i % 3) * 0.35) * pulse);
        _dummy.updateMatrix();
        this.speedLineMesh.setMatrixAt(i, _dummy.matrix);
        this.speedLineMesh.setColorAt(
          i,
          _color.setHex(i % 2 === 0 ? 0xf43f5e : 0xffffff)
        );
      } else {
        const ang = (i / GATLING_SPEEDLINE_POOL) * Math.PI * 2 + elapsed * 5;
        const rCone = 0.45 + (i % 4) * 0.32 + phase * 0.85;
        const z = 0.6 + phase * (this.stormReach * 0.92);
        _dummy.position.set(Math.cos(ang) * rCone, 2.05 + Math.sin(ang) * rCone * 0.72, z);
        _pt.set(_dummy.position.x * 1.12, _dummy.position.y, z + 2.0);
        _dummy.lookAt(_pt);
        const pulse = Math.sin(phase * Math.PI);
        _dummy.scale.set(0.85, 0.85, (0.7 + (i % 3) * 0.35) * pulse);
        _dummy.updateMatrix();
        this.speedLineMesh.setMatrixAt(i, _dummy.matrix);
        this.speedLineMesh.setColorAt(
          i,
          _color.setHex(this.stormFlaming && i % 3 === 0 ? 0xfde047 : 0xffffff)
        );
      }
    }

    this.fistMesh.instanceMatrix.needsUpdate = true;
    if (this.fistMesh.instanceColor) this.fistMesh.instanceColor.needsUpdate = true;
    this.armSegMesh.instanceMatrix.needsUpdate = true;
    if (this.armSegMesh.instanceColor) this.armSegMesh.instanceColor.needsUpdate = true;
    this.trailMesh.instanceMatrix.needsUpdate = true;
    if (this.trailMesh.instanceColor) this.trailMesh.instanceColor.needsUpdate = true;
    this.speedLineMesh.instanceMatrix.needsUpdate = true;
    if (this.speedLineMesh.instanceColor) this.speedLineMesh.instanceColor.needsUpdate = true;

    if (!anyAlive && !this.stormActive) {
      this.group.visible = false;
    }
  }
}

/**
 * Orchestrates Luffy's Curved `CatmullRomCurve3` Elastic Limbs, Gear 3 Bone-Balloon Inflation
 * (with visible mouth air-blow ring!), Giant Leg Axe, Rear-Pull Bazooka, and Gatling Pool!
 */
export class ElasticLimbController {
  public readonly group = new THREE.Group();
  public readonly gatlingPool = new GatlingStormPool();

  private readonly rig: FighterRig;
  private readonly primaryTube: DynamicElasticTube;
  private readonly secondaryTube: DynamicElasticTube;
  private readonly mouthBlowRing: THREE.Mesh;

  private readonly skinMat: THREE.Material;
  private readonly gear2Mat: THREE.Material;
  private readonly hakiObsidianMat: THREE.Material;
  private readonly nikaWhiteMat: THREE.Material;

  private activeOpts: ElasticStretchOptions | null = null;
  private timer = 0;

  private readonly p0 = new THREE.Vector3();
  private readonly p1 = new THREE.Vector3();
  private readonly p2 = new THREE.Vector3();
  private readonly p3 = new THREE.Vector3();

  private readonly q0 = new THREE.Vector3();
  private readonly q1 = new THREE.Vector3();
  private readonly q2 = new THREE.Vector3();
  private readonly q3 = new THREE.Vector3();

  constructor(rig: FighterRig) {
    this.rig = rig;

    this.skinMat = createAnimeMToonMaterial({
      color: 0xeeb890,
      shadeColor: 0xbf7654,
      rimColor: 0xffd8b0,
      surface: 'skin',
    });

    this.gear2Mat = createAnimeMToonMaterial({
      color: 0xff9aa2,
      shadeColor: 0xd65a6f,
      emissive: 0xff4d6d,
      emissiveIntensity: 0.35,
      rimColor: 0xffe4e6,
      surface: 'skin',
    });

    // Glossy Obsidian-Crimson Busoshoku Haki Armor for Gear 3 Bone-Balloon, Gear 4, & Bajrang Gun!
    this.hakiObsidianMat = new THREE.MeshStandardMaterial({
      color: 0x16051a,
      roughness: 0.14,
      metalness: 0.88,
      envMapIntensity: 1.65,
      emissive: new THREE.Color(0xbe123c),
      emissiveIntensity: 0.58,
    });

    this.nikaWhiteMat = createAnimeMToonMaterial({
      color: 0xf8fafc,
      shadeColor: 0xd8b4fe,
      emissive: 0xfef3c7,
      emissiveIntensity: 0.38,
      rimColor: 0xffffff,
      surface: 'skin',
    });

    this.primaryTube = new DynamicElasticTube(this.skinMat);
    this.secondaryTube = new DynamicElasticTube(this.skinMat);

    // Visible pressurized white air-puff ring when Luffy bites his thumb & blows Bone Balloon!
    this.mouthBlowRing = new THREE.Mesh(
      new THREE.TorusGeometry(0.16, 0.04, 8, 16),
      new THREE.MeshBasicMaterial({
        color: 0xf8fafc,
        transparent: true,
        opacity: 0.85,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    this.mouthBlowRing.visible = false;

    this.group.add(this.primaryTube.group);
    this.group.add(this.secondaryTube.group);
    this.group.add(this.mouthBlowRing);
    this.group.add(this.gatlingPool.group);
    // Attach onto rig.root so Luffy's rubber fists, Bone-Balloon & 24-fist Gatling stay visible over .vrm models!
    this.rig.root.add(this.group);
  }

  public get isStretching(): boolean {
    return this.activeOpts !== null;
  }

  public triggerStretch(opts: ElasticStretchOptions, formTier: number): void {
    this.restoreRigLimbs();
    this.activeOpts = opts;
    this.timer = 0;

    const isFoot = opts.limb === 'rightLeg' || opts.limb === 'leftLeg';
    const giant = opts.giantScale ?? 1;
    const baseTubeMat =
      formTier === 4
        ? this.nikaWhiteMat
        : formTier === 1
          ? this.gear2Mat
          : this.skinMat;
    const tipMat =
      formTier === 4 && !opts.hakiCoated
        ? this.nikaWhiteMat
        : opts.hakiCoated || giant >= 1.8 || formTier === 2 || formTier === 3
          ? this.hakiObsidianMat
          : baseTubeMat;
    const armTubeMat =
      formTier === 3 || (giant >= 3.2 && opts.hakiCoated && formTier !== 4)
        ? this.hakiObsidianMat
        : baseTubeMat;

    this.primaryTube.configureLimbVisual(armTubeMat, tipMat, isFoot);
    this.secondaryTube.configureLimbVisual(armTubeMat, tipMat, false);

    this.primaryTube.group.visible = true;
    this.secondaryTube.group.visible = opts.limb === 'bothArms';

    if (opts.limb === 'rightArm') {
      this.rig.rightShoulder.visible = false;
    } else if (opts.limb === 'leftArm') {
      this.rig.leftShoulder.visible = false;
    } else if (opts.limb === 'bothArms') {
      this.rig.rightShoulder.visible = false;
      this.rig.leftShoulder.visible = false;
    } else if (opts.limb === 'rightLeg') {
      this.rig.rightHip.visible = false;
    } else if (opts.limb === 'leftLeg') {
      this.rig.leftHip.visible = false;
    }
  }

  public cancelAll(): void {
    this.activeOpts = null;
    this.primaryTube.group.visible = false;
    this.secondaryTube.group.visible = false;
    this.mouthBlowRing.visible = false;
    this.gatlingPool.clearAll();
    this.restoreRigLimbs();
  }

  private restoreRigLimbs(): void {
    this.rig.rightShoulder.visible = true;
    this.rig.leftShoulder.visible = true;
    this.rig.rightHip.visible = true;
    this.rig.leftHip.visible = true;
  }

  public update(dt: number, elapsed: number): void {
    this.gatlingPool.update(dt, elapsed);

    const opts = this.activeOpts;
    if (!opts) {
      this.mouthBlowRing.visible = false;
      return;
    }

    this.timer += dt;
    const totalSec = opts.startupSec + opts.activeSec + opts.recoverySec;
    if (this.timer >= totalSec) {
      this.activeOpts = null;
      this.primaryTube.group.visible = false;
      this.secondaryTube.group.visible = false;
      this.mouthBlowRing.visible = false;
      this.restoreRigLimbs();
      return;
    }

    const giant = opts.giantScale ?? 1.0;
    const hakiGiant = Boolean(opts.hakiCoated) && giant >= 2.2;
    const flameHex = opts.flameHex ?? 0xf97316;
    const flaming = Boolean(opts.flaming);
    const isLeg = opts.limb === 'rightLeg' || opts.limb === 'leftLeg';
    const baseR = isLeg ? 0.12 : 0.098;
    const sideSign = opts.limb === 'leftArm' || opts.limb === 'leftLeg' ? -1 : 1;

    // -------------------------------------------------------------------------
    // SPECIAL TRAJECTORY 1: Gear 3 Hone Fusen (Thumb-Bite Air Inflation Phase!)
    // Luffy brings his thumb right up to his mouth, puffs air rings, and his
    // fist/foot visibly balloons up to colossal 5.5x-7.5x size before striking!
    // -------------------------------------------------------------------------
    const blowWindow = opts.startupSec * 0.78;
    if (
      (opts.thumbBlowInflate || giant >= 3.2) &&
      this.timer < blowWindow &&
      !opts.rearPullBazooka &&
      !opts.verticalAxeSlam
    ) {
      const blowU = THREE.MathUtils.clamp(this.timer / Math.max(0.05, blowWindow), 0, 1);
      // Smooth elastic ease-out balloon growth from 1.0x -> giantScale!
      const balloonScale = 1.0 + (giant - 1.0) * (1 - Math.pow(1 - blowU, 2.2));

      this.mouthBlowRing.visible = true;
      this.mouthBlowRing.position.set(0.06, 2.52, 0.36);
      const puffPulse = 0.65 + ((blowU * 3.0) % 1.0) * 2.1;
      this.mouthBlowRing.scale.setScalar(puffPulse);
      (this.mouthBlowRing.material as THREE.MeshBasicMaterial).opacity =
        0.85 * (1 - ((blowU * 3.0) % 1.0));

      this.p0.set(sideSign * 0.38, 2.28, 0.02);
      // Thumb starts at mouth (z=0.36), then drifts up & back behind shoulder as fist grows!
      const pullBackT = Math.max(0, (blowU - 0.42) / 0.58);
      this.p1.set(
        sideSign * (0.48 + pullBackT * 0.55),
        2.5 + pullBackT * 0.65,
        0.26 - pullBackT * 0.85
      );
      this.p2.set(
        sideSign * (0.28 + pullBackT * 0.72),
        2.56 + pullBackT * 0.95,
        0.42 - pullBackT * 1.45
      );
      this.p3.set(
        sideSign * (0.08 + pullBackT * 0.65),
        2.54 + pullBackT * 1.15,
        0.36 - pullBackT * 1.85
      );

      this.primaryTube.updateCurve(
        this.p0,
        this.p1,
        this.p2,
        this.p3,
        baseR,
        1.5 + pullBackT * 1.4,
        balloonScale,
        balloonScale,
        balloonScale,
        flaming,
        flameHex,
        hakiGiant,
        elapsed
      );
      return;
    }
    this.mouthBlowRing.visible = false;

    // -------------------------------------------------------------------------
    // SPECIAL TRAJECTORY 2: Vertical Sky-High Giant Leg Axe (Gigant Axe / Stomp)
    // Raises colossal 6.4x leg 10m into the sky, then cleaves straight down!
    // -------------------------------------------------------------------------
    if (opts.verticalAxeSlam) {
      this.p0.set(0.2, 1.24, 0.04);
      let footX = 0.16;
      let footY = 1.5;
      let footZ = 0.5;
      let grow = giant;

      if (this.timer < opts.startupSec) {
        const u = THREE.MathUtils.clamp(this.timer / Math.max(0.05, opts.startupSec), 0, 1);
        grow = 1.2 + (giant - 1.2) * Math.min(1, u * 1.35);
        footY = THREE.MathUtils.lerp(1.8, 9.8, 1 - Math.pow(1 - u, 2));
        footZ = THREE.MathUtils.lerp(0.2, -0.6, u);
      } else if (this.timer < opts.startupSec + opts.activeSec) {
        const u = THREE.MathUtils.clamp(
          (this.timer - opts.startupSec) / Math.max(0.05, opts.activeSec),
          0,
          1
        );
        const slamProgress = Math.min(1, u * 2.1);
        const angle = slamProgress * (Math.PI * 0.48);
        footY = Math.max(0.55, Math.cos(angle) * 9.6 + 0.55);
        footZ = Math.sin(angle) * Math.min(8.2, opts.reach * 0.85);
      } else {
        const r = THREE.MathUtils.clamp(
          (this.timer - opts.startupSec - opts.activeSec) / Math.max(0.06, opts.recoverySec),
          0,
          1
        );
        footY = THREE.MathUtils.lerp(0.6, 1.25, r);
        footZ = THREE.MathUtils.lerp(opts.reach * 0.8, 0.3, r);
        grow = THREE.MathUtils.lerp(giant, 1.0, r);
      }

      this.p1.set(0.24, THREE.MathUtils.lerp(1.24, footY, 0.36) + 0.8, footZ * 0.25);
      this.p2.set(0.2, THREE.MathUtils.lerp(1.24, footY, 0.72) + 0.6, footZ * 0.65);
      this.p3.set(footX, footY, footZ);

      const dist = Math.hypot(footY - 1.24, footZ);
      this.primaryTube.updateCurve(
        this.p0,
        this.p1,
        this.p2,
        this.p3,
        baseR,
        dist,
        grow,
        grow * 1.12,
        grow * 1.15,
        flaming,
        flameHex,
        hakiGiant,
        elapsed
      );
      return;
    }

    // -------------------------------------------------------------------------
    // Compute 4-Phase Elastic Kinematics for Punches, Twin Bazooka & Rocket
    // -------------------------------------------------------------------------
    let ext = 0;
    let impactSquash = 1.0;
    let arcBow = 0;
    const pullDepth = opts.rearPullBazooka ? -0.68 : -0.34;

    if (opts.rocketSlingshot) {
      // Rocket: Arms shoot FORWARD (+1.0) during startup, then pull body to arms!
      if (this.timer < opts.startupSec) {
        const u = this.timer / Math.max(0.04, opts.startupSec);
        ext = 1 - Math.pow(1 - u, 3);
      } else {
        const u =
          (this.timer - opts.startupSec) /
          Math.max(0.08, opts.activeSec + opts.recoverySec);
        ext = Math.max(0, 1 - u * 1.35);
      }
    } else if (this.timer < opts.startupSec) {
      const u = THREE.MathUtils.clamp(this.timer / Math.max(0.04, opts.startupSec), 0, 1);
      ext = pullDepth * Math.sin(u * Math.PI * 0.5);
      arcBow = 0.45 * u;
    } else if (this.timer < opts.startupSec + opts.activeSec) {
      const actT = this.timer - opts.startupSec;
      const snapDur = Math.min(0.09, opts.activeSec * 0.48);
      if (actT < snapDur) {
        const u = actT / snapDur;
        const easeOut = 1 - Math.pow(1 - u, 4);
        ext = THREE.MathUtils.lerp(pullDepth, 1.0, easeOut);
        arcBow = (1 - easeOut) * 0.55 + 0.18;
      } else {
        ext = 1.0;
        const holdU = (actT - snapDur) / Math.max(0.03, opts.activeSec - snapDur);
        impactSquash = 1.0 + 0.34 * Math.sin(holdU * Math.PI);
        arcBow = Math.sin(holdU * Math.PI * 2) * 0.16;
      }
    } else {
      const recT = this.timer - (opts.startupSec + opts.activeSec);
      const r = THREE.MathUtils.clamp(recT / Math.max(0.06, opts.recoverySec), 0, 1);
      const spring = Math.exp(-5.4 * r) * Math.cos(r * Math.PI * 5.0);
      ext = spring * 0.68;
      arcBow = Math.exp(-4.0 * r) * Math.sin(r * Math.PI * 5.0) * 0.36;
    }

    const activeGrow =
      this.timer < opts.startupSec
        ? 1.0 + (giant - 1.0) * (this.timer / Math.max(0.04, opts.startupSec))
        : this.timer > opts.startupSec + opts.activeSec
          ? THREE.MathUtils.lerp(
              giant,
              1.1,
              (this.timer - opts.startupSec - opts.activeSec) /
                Math.max(0.06, opts.recoverySec)
            )
          : giant;

    const fistScaleBase = (isLeg ? 1.18 : 1.08) * activeGrow;
    const fScaleX = fistScaleBase * impactSquash;
    const fScaleY = fistScaleBase * impactSquash;
    const fScaleZ = fistScaleBase * (impactSquash > 1.05 ? 0.88 : 1.08);

    if (isLeg) {
      this.p0.set(sideSign * 0.18, 1.22, 0.02);
    } else {
      this.p0.set(sideSign * 0.38, 2.28, 0.02);
    }

    if (opts.spin360) {
      const spinProgress = THREE.MathUtils.clamp(
        (this.timer - opts.startupSec * 0.5) /
          Math.max(0.15, opts.activeSec + opts.recoverySec * 0.5),
        0,
        1
      );
      const sweepAngle = -Math.PI * 0.85 + spinProgress * Math.PI * 2.15;
      const rad = Math.max(0.9, opts.reach * Math.max(0.2, Math.abs(ext)));
      const yH = isLeg ? 1.05 : 2.05;

      this.p1.set(
        Math.sin(sweepAngle - 0.55) * (rad * 0.36),
        yH + 0.22,
        Math.cos(sweepAngle - 0.55) * (rad * 0.36)
      );
      this.p2.set(
        Math.sin(sweepAngle - 0.25) * (rad * 0.72),
        yH + 0.08,
        Math.cos(sweepAngle - 0.25) * (rad * 0.72)
      );
      this.p3.set(Math.sin(sweepAngle) * rad, yH, Math.cos(sweepAngle) * rad);

      this.primaryTube.updateCurve(
        this.p0,
        this.p1,
        this.p2,
        this.p3,
        baseR,
        rad,
        fScaleX,
        fScaleY,
        fScaleZ,
        flaming,
        flameHex,
        hakiGiant,
        elapsed
      );
      return;
    }

    if (opts.limb === 'bothArms') {
      const dist = opts.reach * ext;
      const absDist = Math.abs(dist);
      const twistTurns = opts.corkscrew ? Math.PI * 3.4 : 0;

      this.p0.set(0.38, 2.28, 0.02);
      this.q0.set(-0.38, 2.28, 0.02);

      const wideSpread = giant >= 3.0 ? 0.95 : opts.rearPullBazooka && ext < 0 ? 0.65 : 0.32;
      const rHelix = opts.corkscrew ? 0.36 : wideSpread + arcBow * 0.35;
      const a1 = 0.35 * twistTurns + elapsed * (opts.corkscrew ? 16 : 0);
      const a2 = 0.72 * twistTurns + elapsed * (opts.corkscrew ? 16 : 0);

      const minZ = opts.rearPullBazooka ? -5.2 : -1.8;
      this.p1.set(Math.cos(a1) * rHelix, 2.22 + Math.sin(a1) * rHelix * 0.6, dist * 0.34);
      this.p2.set(Math.cos(a2) * rHelix * 0.9, 2.14 + Math.sin(a2) * rHelix * 0.6, dist * 0.7);
      this.p3.set(wideSpread * 0.85, 2.04, Math.max(minZ, dist));

      this.q1.set(-Math.cos(a1) * rHelix, 2.22 - Math.sin(a1) * rHelix * 0.6, dist * 0.34);
      this.q2.set(-Math.cos(a2) * rHelix * 0.9, 2.14 - Math.sin(a2) * rHelix * 0.6, dist * 0.7);
      this.q3.set(-wideSpread * 0.85, 2.04, Math.max(minZ, dist));

      this.primaryTube.updateCurve(
        this.p0,
        this.p1,
        this.p2,
        this.p3,
        baseR,
        absDist,
        fScaleX,
        fScaleY,
        fScaleZ,
        flaming,
        flameHex,
        hakiGiant,
        elapsed
      );
      this.secondaryTube.updateCurve(
        this.q0,
        this.q1,
        this.q2,
        this.q3,
        baseR,
        absDist,
        fScaleX,
        fScaleY,
        fScaleZ,
        flaming,
        flameHex,
        hakiGiant,
        elapsed + 0.4
      );
      return;
    }

    // Single Curved Elastic Arm or Leg (with overhead Giant Fist arc for Gear 3 / Thor / Bajrang!)
    const dist = opts.reach * ext;
    const absDist = Math.abs(dist);
    const overheadLift = opts.overheadSlam
      ? ext < 0
        ? 3.8 * Math.abs(ext) * 2.2
        : Math.sin((1 - Math.min(1, Math.max(0, ext))) * Math.PI * 0.5) * 4.2
      : 0;

    const corkAngle = opts.corkscrew ? elapsed * 24 : 0;
    const corkRadius = opts.corkscrew ? 0.32 * (1 - Math.max(0, ext) * 0.5) : 0;
    const latCurve =
      sideSign * (0.34 + arcBow * 0.85) + Math.cos(corkAngle) * corkRadius;
    const tipY = isLeg
      ? 1.58
      : opts.overheadSlam
        ? 1.85 + overheadLift * 0.45
        : 2.08 + (giant >= 3.2 ? 0.35 : 0);

    this.p1.set(
      this.p0.x + latCurve * 0.65,
      this.p0.y + 0.28 + overheadLift * 0.95 + Math.sin(corkAngle) * corkRadius,
      dist * 0.32 - (ext < 0 ? 0.45 : 0)
    );
    this.p2.set(
      this.p0.x + latCurve * 0.35,
      THREE.MathUtils.lerp(this.p0.y, tipY, 0.68) + arcBow * 0.35 + overheadLift * 0.6,
      dist * 0.68
    );
    this.p3.set(sideSign * 0.08, tipY, dist);

    this.primaryTube.updateCurve(
      this.p0,
      this.p1,
      this.p2,
      this.p3,
      baseR,
      absDist,
      fScaleX,
      fScaleY,
      fScaleZ,
      flaming,
      flameHex,
      hakiGiant,
      elapsed
    );
  }
}
