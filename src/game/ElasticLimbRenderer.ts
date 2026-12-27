import { SKY_RAIN } from '../../shared/skyRain';
import * as THREE from 'three';
import {
  attachMToonOutline,
  subdivideBlenderSmooth,
} from './AnimeCharacterEngine';
import type { FighterRig } from './CharacterRigBuilder';
import { inked, inkTone } from './vfx/anime/flesh';
import type { RampName } from './vfx/anime/ramps';
import { royalArcs } from './vfx/anime/royalArcs';
import { hardFist } from './vfx/anime/hardFist';
import { BentLine, Serpents, squareWay } from './vfx/anime/serpent';
import { spiritBody } from './vfx/anime/spirits';

const TUBE_RINGS = 24;
const TUBE_RADIAL = 10;

const SNAKEMAN_MAX_BENDS = 5;

const GATLING_FIST_POOL = 24;
const GATLING_TRAIL_LAYERS = 3;
const GATLING_TRAIL_POOL = GATLING_FIST_POOL * GATLING_TRAIL_LAYERS; // 72
const GATLING_SPEEDLINE_POOL = 32;
const GATLING_AIRPOP_POOL = 48;

const G5_CONQ_BOLT_COUNT = 6;
const G5_CONQ_SEGS_PER_BOLT = 8;
const G5_CONQ_BRANCHES_PER_BOLT = 1;
const G5_CONQ_SEGS_PER_BRANCH = 4;
const G5_CONQ_MAX_INSTANCES =
  G5_CONQ_BOLT_COUNT *
  (G5_CONQ_SEGS_PER_BOLT + G5_CONQ_BRANCHES_PER_BOLT * G5_CONQ_SEGS_PER_BRANCH); // 72
const G5_RING_SPIKE_COUNT = 8;

const GATLING_G5_BOLT_COUNT = 10;
const GATLING_G5_SEGS_PER_BOLT = 6;
const GATLING_G5_MAX_INSTANCES = GATLING_G5_BOLT_COUNT * GATLING_G5_SEGS_PER_BOLT; // 60

const _pt = new THREE.Vector3();
const _tan = new THREE.Vector3();
const _upRef = new THREE.Vector3();
const _norm = new THREE.Vector3();
const _binorm = new THREE.Vector3();
const _segDir = new THREE.Vector3();
const _segMid = new THREE.Vector3();
const _tipPos = new THREE.Vector3();
const _bentWay = Array.from({ length: 7 }, () => new THREE.Vector3()), _from = new THREE.Vector3(), _to = new THREE.Vector3();
const _dummy = new THREE.Object3D();
const _orientDummy = new THREE.Object3D();
const _color = new THREE.Color();
const _zeroMatrix = new THREE.Matrix4().makeScale(0, 0, 0);

// Zero-GC scratch buffers for Gear 5 Conqueror's Haki 3D lightning bolts & Boundman live-bone anchoring
const _boltPts = new Float32Array((G5_CONQ_SEGS_PER_BOLT + 1) * 3);
const _branchPts = new Float32Array((G5_CONQ_SEGS_PER_BRANCH + 1) * 3);
const _boltStart = new THREE.Vector3();
const _boltEnd = new THREE.Vector3();
const _boltDir = new THREE.Vector3();
const _boltMid = new THREE.Vector3();
const _boltTanA = new THREE.Vector3();
const _boltTanB = new THREE.Vector3();
const _boltUpAxis = new THREE.Vector3(0, 1, 0);
const _boltXAxis = new THREE.Vector3(1, 0, 0);
const _boltQuat = new THREE.Quaternion();
const _boltScale = new THREE.Vector3();
const _boltMat4 = new THREE.Matrix4();
const _boltOuterColor = new THREE.Color();
const _boltCoreColor = new THREE.Color(0x070309);
const _liveUpperWorld = new THREE.Vector3();
const _liveForeWorld = new THREE.Vector3();
const _liveRightSocket = new THREE.Vector3();
const _liveLeftSocket = new THREE.Vector3();

let sharedClenchedFistGeo: THREE.BufferGeometry | null = null;
let sharedSandaledFootGeo: THREE.BufferGeometry | null = null;
let sharedSpeedLineGeo: THREE.BufferGeometry | null = null;
let sharedAfterimageArmGeo: THREE.BufferGeometry | null = null;
let sharedHaoshokuSegGeo: THREE.BufferGeometry | null = null;
let sharedConquerorSpikeGeo: THREE.BufferGeometry | null = null;

/**
 * Orients a local-space child Object3D so its +Z axis points along `dir` with zero allocations.
 */
function orientLocalAlongDir(obj: THREE.Object3D, dir: THREE.Vector3): void {
  const lenSq = dir.lengthSq();
  if (lenSq < 1e-8) return;
  _orientDummy.position.set(0, 0, 0);
  if (Math.abs(dir.y) > 0.96 * Math.sqrt(lenSq)) {
    _orientDummy.up.set(0, 0, 1);
  } else {
    _orientDummy.up.set(0, 1, 0);
  }
  _orientDummy.lookAt(dir);
  obj.quaternion.copy(_orientDummy.quaternion);
}

/**
 * The fist of every gear. Its model comes with those of the drawing kit; a rounded lump of the same size stands in until
 * then. Knuckles face +Z, the forearm of the model is drawn together into a short wrist that ends inside the arm.
 */
const FIST = 0.4;
function modelFist(into: THREE.BufferGeometry): void {
  if (typeof document === 'undefined') return;
  void spiritBody('fist').then((hand) => {
    if (!hand) return;
    const at = new Float32Array(hand.corners);
    for (let i = 0; i < at.length; i += 3) {
      const back = Math.max(0, (-0.4 - at[i + 2]) / 1.11), thin = FIST * (1 - 0.5 * back * back);
      at[i] *= thin;
      at[i + 1] *= thin;
      at[i + 2] = FIST * (back ? -0.4 - 0.34 * back : at[i + 2]);
    }
    into.setAttribute('position', new THREE.BufferAttribute(at, 3));
    into.setAttribute('normal', hand.extra!.facing);
    // For the pen lines between the fingers, see `inked`.
    const uv = new Float32Array((at.length / 3) * 2), piece = hand.extra!.piece;
    for (let i = 0; i < piece.count; i++) uv[i * 2] = -1 + 0.45 * Math.max(-1, Math.min(1, piece.getZ(i)));
    into.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    into.setIndex(new THREE.BufferAttribute(new Uint16Array(hand.index), 1));
    into.computeBoundingBox();
    into.computeBoundingSphere();
  }).catch(() => { /* the lump will do */ });
}

/** The lump: slightly wide, knuckles along the front, a thumb. */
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
  modelFist(sharedClenchedFistGeo);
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

function getHaoshokuSegGeometry(): THREE.BufferGeometry {
  if (sharedHaoshokuSegGeo) return sharedHaoshokuSegGeo;
  sharedHaoshokuSegGeo = new THREE.CylinderGeometry(0.72, 1.0, 1.0, 5, 1, true);
  return sharedHaoshokuSegGeo;
}

function getConquerorSpikeGeometry(): THREE.BufferGeometry {
  if (sharedConquerorSpikeGeo) return sharedConquerorSpikeGeo;
  const g = new THREE.ConeGeometry(0.032, 0.25, 4, 1, false);
  g.translate(0, 0.125, 0); // Base at origin, tip points +Y radially outward
  sharedConquerorSpikeGeo = g;
  return sharedConquerorSpikeGeo;
}

/** Fast deterministic anime stepped-cadence hash returning [-1, +1] with zero allocations. */
function haoshokuHash(seed: number): number {
  const s = Math.sin(seed * 127.1 + 311.7) * 43758.5453123;
  return (s - Math.floor(s)) * 2 - 1;
}

/**
 * Zero-GC helper that writes a jagged 3D Conqueror's Haki polyline (outer blazing crimson-red halo
 * `#ff1e3c` / `#ef4444` + pitch-black inner core `#070309`) directly into paired InstancedMeshes.
 */
function writeElasticHaoshokuPolyline(
  outerMesh: THREE.InstancedMesh,
  coreMesh: THREE.InstancedMesh,
  startIdx: number,
  maxInstances: number,
  pts: Float32Array,
  segCount: number,
  coreRadius: number,
  outerRadius: number,
  outerHex: number
): number {
  _boltOuterColor.setHex(outerHex);
  let idx = startIdx;
  for (let s = 0; s < segCount && idx < maxInstances; s++) {
    const o0 = s * 3;
    const o1 = (s + 1) * 3;
    const x0 = pts[o0];
    const y0 = pts[o0 + 1];
    const z0 = pts[o0 + 2];
    const x1 = pts[o1];
    const y1 = pts[o1 + 1];
    const z1 = pts[o1 + 2];

    _boltMid.set((x0 + x1) * 0.5, (y0 + y1) * 0.5, (z0 + z1) * 0.5);
    _boltDir.set(x1 - x0, y1 - y0, z1 - z0);
    const segLen = _boltDir.length();
    if (segLen < 0.004) {
      outerMesh.setMatrixAt(idx, _zeroMatrix);
      coreMesh.setMatrixAt(idx, _zeroMatrix);
      idx++;
      continue;
    }

    _boltDir.multiplyScalar(1 / segLen);
    if (_boltDir.y < -0.9995) {
      _boltQuat.setFromAxisAngle(_boltXAxis, Math.PI);
    } else {
      _boltQuat.setFromUnitVectors(_boltUpAxis, _boltDir);
    }

    const taper = 1.12 - (s / Math.max(1, segCount)) * 0.72;
    const oR = outerRadius * taper;
    const cR = coreRadius * taper;

    _boltScale.set(oR, segLen * 1.14, oR);
    _boltMat4.compose(_boltMid, _boltQuat, _boltScale);
    outerMesh.setMatrixAt(idx, _boltMat4);
    outerMesh.setColorAt(idx, _boltOuterColor);

    _boltScale.set(cR, segLen * 1.09, cR);
    _boltMat4.compose(_boltMid, _boltQuat, _boltScale);
    coreMesh.setMatrixAt(idx, _boltMat4);
    coreMesh.setColorAt(idx, _boltCoreColor);
    idx++;
  }
  return idx;
}

/** Fills `_boltPts` / `_branchPts` with a sharp anime zigzag polyline from `start` -> `end`. */
function fillJaggedHaoshokuLine(
  pts: Float32Array,
  segCount: number,
  start: THREE.Vector3,
  end: THREE.Vector3,
  jitterAmp: number,
  seed: number
): void {
  _boltDir.subVectors(end, start);
  const len = Math.max(0.05, _boltDir.length());
  _boltDir.multiplyScalar(1 / len);
  const ref = Math.abs(_boltDir.y) > 0.9 ? _boltXAxis : _boltUpAxis;
  _boltTanA.crossVectors(_boltDir, ref).normalize();
  _boltTanB.crossVectors(_boltDir, _boltTanA).normalize();

  let zigSign = haoshokuHash(seed * 1.17) >= 0 ? 1 : -1;
  for (let i = 0; i <= segCount; i++) {
    const t = i / segCount;
    const o = i * 3;
    const bx = start.x + (end.x - start.x) * t;
    const by = start.y + (end.y - start.y) * t;
    const bz = start.z + (end.z - start.z) * t;
    if (i === 0 || i === segCount) {
      pts[o] = bx;
      pts[o + 1] = by;
      pts[o + 2] = bz;
    } else {
      zigSign = -zigSign;
      const env = Math.sin(t * Math.PI);
      const hA = 0.55 + Math.abs(haoshokuHash(seed + i * 3.71)) * 0.72;
      const hB = haoshokuHash(seed * 1.37 + i * 5.19) * 0.95;
      const jA = zigSign * hA * jitterAmp * env;
      const jB = hB * jitterAmp * env;
      pts[o] = bx + _boltTanA.x * jA + _boltTanB.x * jB;
      pts[o + 1] = by + _boltTanA.y * jA + _boltTanB.y * jB;
      pts[o + 2] = bz + _boltTanA.z * jA + _boltTanB.z * jB;
    }
  }
}

export type ElasticAttackPhase = 'startup' | 'active' | 'impact' | 'recovery';

export type ElasticLimbKind =
  | 'rightArm'
  | 'leftArm'
  | 'bothArms'
  | 'rightLeg'
  | 'leftLeg'
  | 'bothLegs';

export type LuffyFormMode = 'base' | 'gear2' | 'gear3' | 'boundman' | 'snakeman' | 'gear5';

export interface ElasticStretchOptions {
  redRoc?: boolean;
  lockedPoint?: THREE.Vector3;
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
  grizzlyMagnum?: boolean;
  /** Rocket: shoots twin arms forward first, then slingshots body! */
  rocketSlingshot?: boolean;
  /** Explicit Luffy form mode for 100% distinct visual & kinematic profiles across all 6 forms. */
  formMode?: LuffyFormMode;
  /** Real world height of the current Luffy GLB (e.g. 3.28m G5, 3.55m Boundman, 3.30m Snakeman) so shoulders align! */
  renderedHeight?: number;
  /** True for Gear 4 Boundman: fist retracts DEEP inside forearm spring before exploding out! */
  boundmanCompress?: boolean;
  /** How many times the Snakeman's arm turns in the air, two to five. */
  snakemanBends?: number;
  /** True for Snakeman Ultimate King Cobra: spiraling coil around Luffy -> sharp bends -> colossal crimson-black serpent fist! */
  kingCobraCoil?: boolean;
  /** Called once at every bend, so that the air can crack there. */
  onAirPopBend?: (localPos: THREE.Vector3, dir: THREE.Vector3) => void;
  /** True for Episode 733 Gear 4 Boundman diagonal sky-dive King Kong Gun! */
  diagonalSkySlam?: boolean;
  /** Vertical downward drop distance (m) during diagonalSkySlam active plunge (default 10.5m). */
  diagonalDropY?: number;
  /** An ultimate that strikes several times: the fist swings up and comes down again at each of these beats. */
  beats?: { n: number; every: number };
}

/** A fist aimed at a place leaves this long before the blow lands, seconds. */
const GIANT_FLIGHT = 0.16;
/** Seconds an ordinary arm takes from the shoulder to the foe. */
const snapOf = (o: ElasticStretchOptions, mode: LuffyFormMode): number =>
  o.rocketSlingshot || o.kingCobraCoil || o.grizzlyMagnum || o.redRoc || mode === 'snakeman' || o.startupSec < 0.06 ? 0
    : Math.min(o.startupSec * 0.5, mode === 'gear2' ? 0.068 : mode === 'boundman' ? 0.064 : 0.09, o.activeSec * 0.34);
const flightOf = (o: ElasticStretchOptions): number =>
  o.lockedPoint && (o.giantScale ?? 1) >= 3.2 && !o.grizzlyMagnum && !o.redRoc && !o.kingCobraCoil ? Math.min(GIANT_FLIGHT, o.startupSec * 0.4) : 0;

/**
 * Zero-GC Dynamic Curved Elastic Tube (`THREE.CatmullRomCurve3` + pre-allocated `BufferGeometry`).
 * Supports:
 * - Authentic Gear 3 Bone-Balloon (`Hone Fusen`) bulbous forearm inflation
 * - Gear 4 Boundman flared muscular forearm spring-compression sleeve
 * - Gear 4 Snakeman King Cobra spiraling torso coil
 * - Gear 5 Conqueror Lightning Rings (`#ff002b` + `#050005` inner black ring)
 * - Sculpted 3D clenched fist & sandaled foot tips
 */
class DynamicElasticTube {
  public readonly group = new THREE.Group();
  public readonly tubeMesh: THREE.Mesh;
  public readonly fistGroup = new THREE.Group();
  private readonly arcs = royalArcs(1);
  public readonly fistMesh: THREE.Mesh;
  /** Half the width of the fist at size 1. */
  public get fistRadius(): number {
    const g = this.fistMesh.geometry;
    if (!g.boundingBox) g.computeBoundingBox();
    const { min, max } = g.boundingBox!;
    return Math.max(max.x, -min.x, max.y, -min.y, max.z);
  }
  public readonly footMesh: THREE.Mesh;
  public readonly flameAuraRing: THREE.Mesh;
  public readonly hakiSpiralRing: THREE.Mesh;
  /** Without rings and small lightning: the drawing of the move has its own. */
  public plain = false;
  public readonly conquerorOuterRing: THREE.Mesh;
  public readonly conquerorInnerBlackRing: THREE.Mesh;
  public readonly armConquerorGroup = new THREE.Group();
  public readonly armConquerorOuterRing: THREE.Mesh;
  public readonly armConquerorInnerRing: THREE.Mesh;
  private readonly conquerorSpikeGroup = new THREE.Group();
  private readonly conqSpikeOuterMeshes: THREE.Mesh[] = [];
  private readonly conqSpikeCoreMeshes: THREE.Mesh[] = [];
  private readonly conqSpikeOuterMat: THREE.MeshBasicMaterial;
  private readonly conqSpikeCoreMat: THREE.MeshBasicMaterial;
  private readonly conqBoltOuterMesh: THREE.InstancedMesh;
  private readonly conqBoltCoreMesh: THREE.InstancedMesh;
  private readonly conqBoltOuterMat: THREE.MeshBasicMaterial;
  private readonly conqBoltCoreMat: THREE.MeshBasicMaterial;

  private readonly geo: THREE.BufferGeometry;
  private readonly posAttr: THREE.BufferAttribute;
  private readonly normAttr: THREE.BufferAttribute;
  private readonly curve: THREE.CatmullRomCurve3;
  private readonly c0 = new THREE.Vector3();
  private readonly c1 = new THREE.Vector3();
  private readonly c2 = new THREE.Vector3();
  private readonly c3 = new THREE.Vector3();

  private readonly flameRingGeo: THREE.TorusGeometry;
  private readonly flameRingMat: THREE.MeshBasicMaterial;
  private readonly hakiRingGeo: THREE.TorusGeometry;
  private readonly hakiRingMat: THREE.MeshBasicMaterial;
  private readonly conqOuterGeo: THREE.TorusGeometry;
  private readonly conqOuterMat: THREE.MeshBasicMaterial;
  private readonly conqInnerGeo: THREE.TorusGeometry;
  private readonly conqInnerMat: THREE.MeshBasicMaterial;
  private readonly armConqOuterGeo: THREE.TorusGeometry;
  private readonly armConqOuterMat: THREE.MeshBasicMaterial;
  private readonly armConqInnerGeo: THREE.TorusGeometry;
  private readonly armConqInnerMat: THREE.MeshBasicMaterial;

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
        // Round the arm and along it, for the pen strokes of `inked`.
        uvs[idx2] = 2 + j / TUBE_RADIAL;
        uvs[idx2 + 1] = u * 3;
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
    this.fistGroup.add(this.fistMesh,this.arcs);
    this.arcs.count=1;

    this.footMesh = new THREE.Mesh(getSandaledFootGeometry(), skinMat);
    this.footMesh.castShadow = true;
    this.footMesh.visible = false;
    attachMToonOutline(this.footMesh, 0.009, 0x1c100c);
    this.fistGroup.add(this.footMesh);

    this.flameRingGeo = new THREE.TorusGeometry(0.24, 0.055, 8, 18);
    this.flameRingMat = new THREE.MeshBasicMaterial({
      color: 0xf97316,
      transparent: true,
      opacity: 0.82,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    this.flameAuraRing = new THREE.Mesh(this.flameRingGeo, this.flameRingMat);
    this.flameAuraRing.visible = false;
    this.fistGroup.add(this.flameAuraRing);

    this.hakiRingGeo = new THREE.TorusGeometry(0.21, 0.028, 6, 18);
    this.hakiRingMat = new THREE.MeshBasicMaterial({
      color: 0xf43f5e,
      transparent: true,
      opacity: 0.85,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    this.hakiSpiralRing = new THREE.Mesh(this.hakiRingGeo, this.hakiRingMat);
    this.hakiSpiralRing.rotation.x = Math.PI * 0.32;
    this.hakiSpiralRing.visible = false;
    this.fistGroup.add(this.hakiSpiralRing);

    // Gear 5 Conqueror Lightning Ring (#ff002b outer + #050005 inner black ring) on fist
    this.conqOuterGeo = new THREE.TorusGeometry(0.29, 0.04, 8, 22);
    this.conqOuterMat = new THREE.MeshBasicMaterial({
      color: 0xff002b,
      transparent: true,
      opacity: 0.94,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    this.conquerorOuterRing = new THREE.Mesh(this.conqOuterGeo, this.conqOuterMat);
    this.conquerorOuterRing.visible = false;
    this.fistGroup.add(this.conquerorOuterRing);

    this.conqInnerGeo = new THREE.TorusGeometry(0.24, 0.032, 8, 20);
    this.conqInnerMat = new THREE.MeshBasicMaterial({
      color: 0x050005,
      transparent: true,
      opacity: 0.96,
      depthWrite: false,
    });
    this.conquerorInnerBlackRing = new THREE.Mesh(this.conqInnerGeo, this.conqInnerMat);
    this.conquerorInnerBlackRing.visible = false;
    this.fistGroup.add(this.conquerorInnerBlackRing);

    // Gear 5 animated crimson-black crackle spikes around the fist Conqueror Haki ring (0 GC!)
    this.conqSpikeOuterMat = new THREE.MeshBasicMaterial({
      color: 0xff1e3c,
      transparent: true,
      opacity: 0.94,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    this.conqSpikeCoreMat = new THREE.MeshBasicMaterial({
      color: 0x050208,
      transparent: true,
      opacity: 0.98,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    const spikeGeo = getConquerorSpikeGeometry();
    for (let s = 0; s < G5_RING_SPIKE_COUNT; s++) {
      const ang = (s / G5_RING_SPIKE_COUNT) * Math.PI * 2;
      const outerSpike = new THREE.Mesh(spikeGeo, this.conqSpikeOuterMat);
      outerSpike.position.set(Math.cos(ang) * 0.23, Math.sin(ang) * 0.23, 0);
      outerSpike.rotation.z = ang - Math.PI * 0.5;
      outerSpike.renderOrder = 2;

      const coreSpike = new THREE.Mesh(spikeGeo, this.conqSpikeCoreMat);
      coreSpike.position.set(Math.cos(ang) * 0.22, Math.sin(ang) * 0.22, 0.004);
      coreSpike.rotation.z = ang - Math.PI * 0.5;
      coreSpike.renderOrder = 3;

      this.conqSpikeOuterMeshes.push(outerSpike);
      this.conqSpikeCoreMeshes.push(coreSpike);
      this.conquerorSpikeGroup.add(outerSpike, coreSpike);
    }
    this.conquerorSpikeGroup.visible = false;
    this.fistGroup.add(this.conquerorSpikeGroup);

    // Pooled 6 jagged 3D anime Gear 5 Conqueror's Haki (Haoshoku) lightning bolts + branching tendrils!
    // Paired bright crimson-red outer aura (#ff1e3c / #ef4444) + pitch-black inner core (#070309), 0 GC!
    this.conqBoltOuterMat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.95,
      blending: THREE.NormalBlending,
      toneMapped: false,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    this.conqBoltCoreMat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.98,
      blending: THREE.NormalBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    const haoshokuSegGeo = getHaoshokuSegGeometry();
    this.conqBoltOuterMesh = new THREE.InstancedMesh(
      haoshokuSegGeo,
      this.conqBoltOuterMat,
      G5_CONQ_MAX_INSTANCES
    );
    this.conqBoltCoreMesh = new THREE.InstancedMesh(
      haoshokuSegGeo,
      this.conqBoltCoreMat,
      G5_CONQ_MAX_INSTANCES
    );
    this.conqBoltOuterMesh.frustumCulled = false;
    this.conqBoltCoreMesh.frustumCulled = false;
    this.conqBoltOuterMesh.renderOrder = 2;
    this.conqBoltCoreMesh.renderOrder = 3;
    this.conqBoltOuterMesh.instanceColor = new THREE.InstancedBufferAttribute(
      new Float32Array(G5_CONQ_MAX_INSTANCES * 3),
      3
    );
    this.conqBoltCoreMesh.instanceColor = new THREE.InstancedBufferAttribute(
      new Float32Array(G5_CONQ_MAX_INSTANCES * 3),
      3
    );
    for (let k = 0; k < G5_CONQ_MAX_INSTANCES; k++) {
      this.conqBoltOuterMesh.setMatrixAt(k, _zeroMatrix);
      this.conqBoltCoreMesh.setMatrixAt(k, _zeroMatrix);
      this.conqBoltOuterMesh.setColorAt(k, _boltOuterColor.setHex(0xff1e3c));
      this.conqBoltCoreMesh.setColorAt(k, _boltCoreColor);
    }
    this.conqBoltOuterMesh.count = 0;
    this.conqBoltCoreMesh.count = 0;
    this.conqBoltOuterMesh.visible = false;
    this.conqBoltCoreMesh.visible = false;
    this.group.add(this.conqBoltOuterMesh, this.conqBoltCoreMesh);

    // Mid-arm Gear 5 Conqueror Lightning Ring pair crackling along the stretching white Nika arm
    this.armConqOuterGeo = new THREE.TorusGeometry(0.28, 0.036, 8, 20);
    this.armConqOuterMat = new THREE.MeshBasicMaterial({
      color: 0xff002b,
      transparent: true,
      opacity: 0.9,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    this.armConquerorOuterRing = new THREE.Mesh(this.armConqOuterGeo, this.armConqOuterMat);

    this.armConqInnerGeo = new THREE.TorusGeometry(0.22, 0.03, 8, 18);
    this.armConqInnerMat = new THREE.MeshBasicMaterial({
      color: 0x050005,
      transparent: true,
      opacity: 0.95,
      depthWrite: false,
    });
    this.armConquerorInnerRing = new THREE.Mesh(this.armConqInnerGeo, this.armConqInnerMat);

    this.armConquerorGroup.add(this.armConquerorOuterRing, this.armConquerorInnerRing);
    this.armConquerorGroup.visible = false;
    this.group.add(this.armConquerorGroup);

    this.group.add(this.fistGroup);
    this.group.visible = false;

    this.curve = new THREE.CatmullRomCurve3([this.c0, this.c1, this.c2, this.c3]);
  }

  private redRoc = false;
  public configureLimbVisual(
    tubeMat: THREE.Material,
    tipMat: THREE.Material,
    isFoot: boolean, redRoc = false
  ): void {
    this.redRoc = redRoc;
    this.tubeMesh.material = tubeMat;
    this.fistMesh.material = tipMat;
    this.footMesh.material = tipMat;
    this.fistMesh.visible = !isFoot;
    this.footMesh.visible = isFoot;
  }

  /**
   * Deforms the curved limb from `p0` (socket) through `p1`, `p2` to `p3` (wrist/ankle)
   * with authentic per-form silhouettes (Gear 3 Bone-Balloon, Boundman spring-sleeve, Gear 5 Haoshoku).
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
    elapsed: number,
    mode: LuffyFormMode = 'base',
    boundmanSleeveFlare = 0,
    attackPhase: ElasticAttackPhase = 'active',
    phaseIntensity = 1.0
  ): void {
    this.c0.copy(p0);
    this.c1.copy(p1);
    this.c2.copy(p2);
    this.c3.copy(p3);

    const stretchRatio = THREE.MathUtils.clamp((stretchDist - 1.1) / 7.5, 0, 1);
    const isBoneBalloon = mode === 'gear3' || (mode !== 'boundman' && fistScaleX >= 2.8);
    const isBoundman = mode === 'boundman';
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

      const bellPeak = isBoundman ? 1.38 : 1.18;
      const socketBell = u < 0.16 ? bellPeak - (u / 0.16) * (bellPeak - 1.0) : 1.0;
      const midThin = isBoneBalloon
        ? u < 0.42
          ? 1.0 - 0.36 * stretchRatio * Math.sin((u / 0.42) * Math.PI)
          : 1.0
        : isBoundman
          ? 1.0 - 0.08 * stretchRatio * Math.sin(u * Math.PI)
          : 1.0 - 0.42 * stretchRatio * Math.sin(u * Math.PI);

      let forearmProfile = 1.0;
      if (this.redRoc) {
        // Balloon up behind the wrist, then tighten under the curled fingers.
        const swell = THREE.MathUtils.smoothstep(u, .29, .68);
        const wrist = THREE.MathUtils.smoothstep(u, .72, .98);
        forearmProfile += Math.max(0, fistScaleX-1)*swell*(1.92-.98*wrist);
      } else if (isBoneBalloon && u > 0.42) {
        // Authentic One Piece Gear 3 Bone-Balloon: thin rubber upper arm -> huge inflated forearm bulb!
        const bu = (u - 0.42) / 0.58;
        const smoothBulb = Math.sin(bu * Math.PI * 0.86);
        const maxForearmBulb = mode === 'gear3' || mode === 'gear5' ? 12.5 : 6.4;
        forearmProfile = 1.0 + smoothBulb * Math.min(maxForearmBulb, (fistScaleX - 1.0) * 0.90);
      } else if (isBoundman && boundmanSleeveFlare > 0.01) {
        // Boundman spring compression: flared muscular forearm sleeve (1.55x+) swallowing the retracted fist!
        const sleeveCurve = u > 0.18 ? Math.sin(((u - 0.18) / 0.82) * Math.PI * 0.92) : 0;
        const cuffLip = u > 0.74 ? (u - 0.74) / 0.26 : 0;
        forearmProfile =
          1.0 +
          boundmanSleeveFlare * (sleeveCurve * 0.95 + cuffLip * 0.55) +
          (u > 0.58 ? ((u - 0.58) / 0.42) * 0.55 : 0);
      } else if (isBoundman && u > 0.45) {
        // Boundman thick muscular piston taper (1.75x) into colossal clenched Haki fist
        const bu = (u - 0.45) / 0.55;
        forearmProfile =
          1.0 +
          Math.sin(bu * Math.PI * 0.68) * 0.75 +
          bu * Math.min(1.05, Math.max(0.25, (fistScaleX - 1.0) * 0.24));
      } else if (u > 0.84 && fistScaleX > 1.5) {
        forearmProfile =
          1.0 + ((u - 0.84) / 0.16) * Math.min(2.0, (fistScaleX - 1.0) * 0.48);
      }

      const r = Math.max(0.034, baseRadius * socketBell * midThin * forearmProfile);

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

    // Orient & scale the sculpted 3D fist/foot at the tip of the curve (zero-GC local space)
    this.curve.getTangent(1.0, _tan);
    this.fistGroup.position.copy(p3);
    orientLocalAlongDir(this.fistGroup, _tan);
    const balloon = mode === 'gear3';
    this.fistMesh.geometry = getClenchedFistGeometry();
    const swell = balloon ? 1 + 0.34 * THREE.MathUtils.smoothstep(fistScaleX, 1, 6) : 1;
    this.fistGroup.scale.set(fistScaleX * swell, fistScaleY * swell, fistScaleZ);

    this.updateFormRings(
      mode,
      flaming,
      flameHex,
      hakiGiant,
      stretchDist,
      boundmanSleeveFlare,
      elapsed,
      baseRadius,
      fistScaleX,
      attackPhase,
      phaseIntensity
    );
  }

  private updateGear5HaoshokuBolts(
    attackPhase: ElasticAttackPhase,
    phaseIntensity: number,
    baseRadius: number,
    stretchDist: number,
    fistScale: number,
    elapsed: number
  ): void {
    const step = Math.floor(elapsed * 14);
    const inten = THREE.MathUtils.clamp(phaseIntensity, 0.12, 1.35);
    const scaleBoost = THREE.MathUtils.clamp(0.75 + fistScale * 0.28, 0.9, 2.4);
    const isImpact = attackPhase === 'impact';
    const isStartup = attackPhase === 'startup';
    const isRecovery = attackPhase === 'recovery';

    const baseCoreR =
      (isImpact ? 0.036 : isStartup ? 0.025 : isRecovery ? 0.021 : 0.029) *
      scaleBoost *
      Math.min(1.15, 0.68 + inten * 0.48);
    const baseOuterR = baseCoreR * (isImpact ? 3.15 : 2.75);

    this.conqBoltOuterMat.opacity = isRecovery ? 0.92 * inten : isImpact ? 0.98 : 0.94;
    this.conqBoltCoreMat.opacity = isRecovery ? 0.96 * inten : 0.99;

    let instIdx = 0;
    const fistR = THREE.MathUtils.clamp(.22 * fistScale, .24, 1.45);

    // Orient tangent frame at the fist tip (p3) once
    this.curve.getTangent(1.0, _tan);
    if (_tan.lengthSq() < 1e-6) _tan.set(0, 0, 1);
    else _tan.normalize();
    if (Math.abs(_tan.y) > 0.92) _upRef.set(1, 0, 0);
    else _upRef.set(0, 1, 0);
    _norm.crossVectors(_upRef, _tan).normalize();
    _binorm.crossVectors(_tan, _norm).normalize();

    for (let b = 0; b < G5_CONQ_BOLT_COUNT; b++) {
      const boltSeed = step * 17.31 + b * 31.73;
      const outerHex = (b + step) % 2 === 0 ? 0xff1e3c : 0xef4444;

      if (isStartup) {
        // PHASE 1 (Startup/Windup): All 6 bolts crackle wildly around the fist & wrist!
        const wristU = THREE.MathUtils.clamp(
          0.62 + Math.abs(haoshokuHash(boltSeed + 1.1)) * 0.34,
          0.55,
          0.98
        );
        this.curve.getPoint(wristU, _boltStart);
        const startAng = (b / G5_CONQ_BOLT_COUNT) * Math.PI * 2 + haoshokuHash(boltSeed + 2.3) * 1.4;
        const startRad = baseRadius * (1.2 + Math.abs(haoshokuHash(boltSeed + 3.7)) * 1.4);
        _boltStart.addScaledVector(_norm, Math.cos(startAng) * startRad);
        _boltStart.addScaledVector(_binorm, Math.sin(startAng) * startRad);

        const endAng = startAng + (1.1 + Math.abs(haoshokuHash(boltSeed + 4.9)) * 1.8) * (b % 2 === 0 ? 1 : -1);
        const endRad = fistR * (1.55 + Math.abs(haoshokuHash(boltSeed + 6.1)) * 1.65) * (0.75 + inten * 0.45);
        const fwdOff = (haoshokuHash(boltSeed + 7.3) * 0.65 + 0.2) * fistR * 1.6;
        _boltEnd
          .copy(this.c3)
          .addScaledVector(_norm, Math.cos(endAng) * endRad)
          .addScaledVector(_binorm, Math.sin(endAng) * endRad)
          .addScaledVector(_tan, fwdOff);

        fillJaggedHaoshokuLine(
          _boltPts,
          G5_CONQ_SEGS_PER_BOLT,
          _boltStart,
          _boltEnd,
          0.26 * scaleBoost,
          boltSeed
        );
        instIdx = writeElasticHaoshokuPolyline(
          this.conqBoltOuterMesh,
          this.conqBoltCoreMesh,
          instIdx,
          G5_CONQ_MAX_INSTANCES,
          _boltPts,
          G5_CONQ_SEGS_PER_BOLT,
          baseCoreR,
          baseOuterR,
          outerHex
        );

        // Short branching snap leaping off the knuckle crackle
        if (b % 2 === 0 || inten > 0.55) {
          const pivOff = 4 * 3;
          _boltStart.set(_boltPts[pivOff], _boltPts[pivOff + 1], _boltPts[pivOff + 2]);
          const bAng = endAng + haoshokuHash(boltSeed + 9.2) * 1.3;
          const bReach = fistR * (1.15 + Math.abs(haoshokuHash(boltSeed + 10.4)) * 1.0);
          _boltEnd
            .copy(_boltStart)
            .addScaledVector(_norm, Math.cos(bAng) * bReach)
            .addScaledVector(_binorm, Math.sin(bAng) * bReach)
            .addScaledVector(_tan, haoshokuHash(boltSeed + 11.7) * bReach * 0.5);
          fillJaggedHaoshokuLine(
            _branchPts,
            G5_CONQ_SEGS_PER_BRANCH,
            _boltStart,
            _boltEnd,
            0.16 * scaleBoost,
            boltSeed + 41.3
          );
          instIdx = writeElasticHaoshokuPolyline(
            this.conqBoltOuterMesh,
            this.conqBoltCoreMesh,
            instIdx,
            G5_CONQ_MAX_INSTANCES,
            _branchPts,
            G5_CONQ_SEGS_PER_BRANCH,
            baseCoreR * 0.64,
            baseOuterR * 0.68,
            0xff1e3c
          );
        }
      } else if (isImpact && b < 4) {
        // PHASE 3 (Peak Punch Impact): 4 dramatic branching red-black Haoshoku tendrils radiating from fist!
        const radialAng =
          (b / 4) * Math.PI * 2 +
          step * 0.72 +
          haoshokuHash(boltSeed + 1.9) * 0.45;
        const flareReach =
          (1.85 + Math.abs(haoshokuHash(boltSeed + 3.1)) * 1.45) *
          scaleBoost *
          (0.82 + inten * 0.42);
        const fwdBias = (0.32 + Math.abs(haoshokuHash(boltSeed + 4.3)) * 0.58) * flareReach;

        _boltStart
          .copy(this.c3)
          .addScaledVector(_norm, Math.cos(radialAng) * fistR * 0.55)
          .addScaledVector(_binorm, Math.sin(radialAng) * fistR * 0.55);
        _boltEnd
          .copy(this.c3)
          .addScaledVector(_norm, Math.cos(radialAng) * flareReach)
          .addScaledVector(_binorm, Math.sin(radialAng) * flareReach)
          .addScaledVector(_tan, fwdBias);

        fillJaggedHaoshokuLine(
          _boltPts,
          G5_CONQ_SEGS_PER_BOLT,
          _boltStart,
          _boltEnd,
          0.42 * scaleBoost,
          boltSeed
        );
        instIdx = writeElasticHaoshokuPolyline(
          this.conqBoltOuterMesh,
          this.conqBoltCoreMesh,
          instIdx,
          G5_CONQ_MAX_INSTANCES,
          _boltPts,
          G5_CONQ_SEGS_PER_BOLT,
          baseCoreR * 1.14,
          baseOuterR * 1.18,
          outerHex
        );

        // Dramatic forked Haoshoku tendril shooting off midpoint of each impact bolt!
        const pivIdx = 4;
        const pivOff = pivIdx * 3;
        _boltStart.set(_boltPts[pivOff], _boltPts[pivOff + 1], _boltPts[pivOff + 2]);
        const forkAng = radialAng + (b % 2 === 0 ? 1 : -1) * (0.65 + Math.abs(haoshokuHash(boltSeed + 8.7)) * 0.55);
        const forkLen = flareReach * (0.58 + Math.abs(haoshokuHash(boltSeed + 9.9)) * 0.25);
        _boltEnd
          .copy(_boltStart)
          .addScaledVector(_norm, Math.cos(forkAng) * forkLen)
          .addScaledVector(_binorm, Math.sin(forkAng) * forkLen)
          .addScaledVector(_tan, (0.25 + haoshokuHash(boltSeed + 12.1) * 0.45) * forkLen);
        fillJaggedHaoshokuLine(
          _branchPts,
          G5_CONQ_SEGS_PER_BRANCH,
          _boltStart,
          _boltEnd,
          0.26 * scaleBoost,
          boltSeed + 53.1
        );
        instIdx = writeElasticHaoshokuPolyline(
          this.conqBoltOuterMesh,
          this.conqBoltCoreMesh,
          instIdx,
          G5_CONQ_MAX_INSTANCES,
          _branchPts,
          G5_CONQ_SEGS_PER_BRANCH,
          baseCoreR * 0.72,
          baseOuterR * 0.76,
          0xff1e3c
        );
      } else if (!isImpact && b >= 4) {
        // Extension / Recovery fist-trailing slipstream bolts whipping off the flying knuckles!
        const ang =
          (b === 4 ? 0.55 : -2.45) +
          step * 1.15 +
          haoshokuHash(boltSeed + 2.1) * 0.75;
        const whipReach =
          (1.05 + Math.abs(haoshokuHash(boltSeed + 4.7)) * 0.95) *
          scaleBoost *
          (isRecovery ? inten : 1.0);
        _boltStart
          .copy(this.c3)
          .addScaledVector(_norm, Math.cos(ang) * fistR * 0.72)
          .addScaledVector(_binorm, Math.sin(ang) * fistR * 0.72);
        _boltEnd
          .copy(this.c3)
          .addScaledVector(_norm, Math.cos(ang + 0.45) * whipReach)
          .addScaledVector(_binorm, Math.sin(ang + 0.45) * whipReach)
          .addScaledVector(_tan, -whipReach * (0.45 + Math.abs(haoshokuHash(boltSeed + 5.8)) * 0.55));

        fillJaggedHaoshokuLine(
          _boltPts,
          G5_CONQ_SEGS_PER_BOLT,
          _boltStart,
          _boltEnd,
          0.32 * scaleBoost,
          boltSeed
        );
        instIdx = writeElasticHaoshokuPolyline(
          this.conqBoltOuterMesh,
          this.conqBoltCoreMesh,
          instIdx,
          G5_CONQ_MAX_INSTANCES,
          _boltPts,
          G5_CONQ_SEGS_PER_BOLT,
          baseCoreR * 0.92,
          baseOuterR * 0.95,
          outerHex
        );
      } else {
        // PHASE 2 (Extension/Hold) + Impact Arm Surge: Spiral & snap along the entire stretching Nika arm!
        const uStart = 0.04 + (b % 4) * 0.05;
        const uEnd = 0.96 + (b % 2) * 0.04;
        const spiralTurns = 1.85 + (b % 3) * 0.65;
        const spiralDir = b % 2 === 0 ? 1 : -1;
        const baseAngle = (b / 4) * Math.PI * 2 + step * 1.28;
        const orbitR =
          Math.max(baseRadius * 2.1, 0.24) *
          (1.1 + Math.min(0.65, stretchDist * 0.06)) *
          (isImpact ? 1.25 : 1.0);
        const kinkAmp = (0.18 + Math.min(0.28, stretchDist * 0.032)) * scaleBoost;
        let zig = haoshokuHash(boltSeed + 0.7) >= 0 ? 1 : -1;

        for (let i = 0; i <= G5_CONQ_SEGS_PER_BOLT; i++) {
          const frac = i / G5_CONQ_SEGS_PER_BOLT;
          const u = THREE.MathUtils.lerp(uStart, uEnd, frac);
          this.curve.getPoint(u, _pt);
          this.curve.getTangent(u, _tan);
          if (_tan.lengthSq() < 1e-6) _tan.set(0, 0, 1);
          else _tan.normalize();
          if (Math.abs(_tan.y) > 0.92) _upRef.set(1, 0, 0);
          else _upRef.set(0, 1, 0);
          _norm.crossVectors(_upRef, _tan).normalize();
          _binorm.crossVectors(_tan, _norm).normalize();

          const ang = baseAngle + spiralDir * frac * Math.PI * 2 * spiralTurns;
          const env = i === 0 || i === G5_CONQ_SEGS_PER_BOLT ? 0.42 : 0.78 + Math.sin(frac * Math.PI) * 0.55;
          zig = -zig;
          const rad = orbitR * env + (i === 0 || i === G5_CONQ_SEGS_PER_BOLT ? 0 : zig * kinkAmp * (0.45 + Math.abs(haoshokuHash(boltSeed + i * 4.3)) * 0.65));
          const latJitter = i === 0 || i === G5_CONQ_SEGS_PER_BOLT ? 0 : haoshokuHash(boltSeed + i * 6.7) * kinkAmp * 0.65;

          const o = i * 3;
          _boltPts[o] = _pt.x + (_norm.x * Math.cos(ang) + _binorm.x * Math.sin(ang)) * rad + _binorm.x * latJitter;
          _boltPts[o + 1] = _pt.y + (_norm.y * Math.cos(ang) + _binorm.y * Math.sin(ang)) * rad + _binorm.y * latJitter;
          _boltPts[o + 2] = _pt.z + (_norm.z * Math.cos(ang) + _binorm.z * Math.sin(ang)) * rad + _binorm.z * latJitter;
        }

        instIdx = writeElasticHaoshokuPolyline(
          this.conqBoltOuterMesh,
          this.conqBoltCoreMesh,
          instIdx,
          G5_CONQ_MAX_INSTANCES,
          _boltPts,
          G5_CONQ_SEGS_PER_BOLT,
          baseCoreR,
          baseOuterR,
          outerHex
        );

        // Crisp jagged side-fork snapping off the spiraling arm lightning!
        if (!isRecovery && stretchDist > 0.7) {
          const pivIdx = 4 + (b % 2);
          const pivOff = pivIdx * 3;
          _boltStart.set(_boltPts[pivOff], _boltPts[pivOff + 1], _boltPts[pivOff + 2]);
          const fAng = baseAngle + spiralDir * (pivIdx / G5_CONQ_SEGS_PER_BOLT) * Math.PI * 2 * spiralTurns;
          const fLen = (0.72 + Math.abs(haoshokuHash(boltSeed + 13.1)) * 0.78) * scaleBoost;
          _boltEnd
            .copy(_boltStart)
            .addScaledVector(_norm, Math.cos(fAng) * fLen)
            .addScaledVector(_binorm, Math.sin(fAng) * fLen)
            .addScaledVector(_tan, (0.35 + haoshokuHash(boltSeed + 14.9) * 0.35) * fLen);
          fillJaggedHaoshokuLine(
            _branchPts,
            G5_CONQ_SEGS_PER_BRANCH,
            _boltStart,
            _boltEnd,
            0.2 * scaleBoost,
            boltSeed + 71.9
          );
          instIdx = writeElasticHaoshokuPolyline(
            this.conqBoltOuterMesh,
            this.conqBoltCoreMesh,
            instIdx,
            G5_CONQ_MAX_INSTANCES,
            _branchPts,
            G5_CONQ_SEGS_PER_BRANCH,
            baseCoreR * 0.65,
            baseOuterR * 0.7,
            0xff1e3c
          );
        }
      }
    }

    this.conqBoltOuterMesh.count = instIdx;
    this.conqBoltCoreMesh.count = instIdx;
    this.conqBoltOuterMesh.visible = instIdx > 0;
    this.conqBoltCoreMesh.visible = instIdx > 0;
    this.conqBoltOuterMesh.instanceMatrix.needsUpdate = true;
    this.conqBoltCoreMesh.instanceMatrix.needsUpdate = true;
    if (this.conqBoltOuterMesh.instanceColor) this.conqBoltOuterMesh.instanceColor.needsUpdate = true;
    if (this.conqBoltCoreMesh.instanceColor) this.conqBoltCoreMesh.instanceColor.needsUpdate = true;
  }

  private updateFormRings(
    mode: LuffyFormMode,
    flaming: boolean,
    flameHex: number,
    hakiGiant: boolean,
    stretchDist: number,
    boundmanSleeveFlare: number,
    elapsed: number,
    baseRadius = 0.1,
    fistScale = 1.0,
    attackPhase: ElasticAttackPhase = 'active',
    phaseIntensity = 1.0
  ): void {
    // Reset all optional rings cleanly before configuring for the active form
    this.flameAuraRing.visible = false;
    this.hakiSpiralRing.visible = false;
    this.conquerorOuterRing.visible = false;
    this.conquerorInnerBlackRing.visible = false;
    this.armConquerorGroup.visible = false;
    this.conquerorSpikeGroup.visible = false;
    this.conqBoltOuterMesh.visible = false;
    this.conqBoltCoreMesh.visible = false;
    this.arcs.visible = mode==='gear5' && this.fistMesh.visible && attackPhase!=='recovery';
    if (this.arcs.visible) {
      this.arcs.rotation.z = Math.floor(elapsed*13)*.57;
      // A fully inflated ultimate fills most of the camera on its own.
      const {x,y,z}=this.fistGroup.scale;
      this.arcs.scale.setScalar(Math.min(attackPhase==='impact' ? 1.25 : .88, 3.2/Math.max(.1,x,y,z)));
    }
    if (this.plain) {
      // A drawn skill supplies its own impact. Keep electricity on the moving hand.
      if(this.arcs.visible)this.updateGear5HaoshokuBolts(attackPhase,phaseIntensity,baseRadius,stretchDist,fistScale,elapsed);
      return;
    }

    if (mode === 'gear5') {
      // Gear 5 Sun God Nika (Ep. 1071-1076): Electric Crimson-Red Outer Glow (#ff1e3c) +
      // Crisp Obsidian Black Inner Halo (#050208) + Animated Crackle Spikes + 6 Jagged Haoshoku Bolts!
      const isImpact = attackPhase === 'impact';
      const isRecovery = attackPhase === 'recovery';
      const fade = isRecovery ? THREE.MathUtils.clamp(phaseIntensity, 0.12, 1.0) : 1.0;
      const impactBoost = isImpact ? 1.24 + phaseIntensity * 0.22 : 1.0;

      this.conquerorOuterRing.visible = true;
      this.conquerorInnerBlackRing.visible = true;
      this.conqOuterMat.color.setHex(0xff1e3c);
      this.conqOuterMat.opacity = (isImpact ? 0.98 : 0.94) * fade;
      this.conqInnerMat.color.setHex(0x050208);
      this.conqInnerMat.opacity = 0.98 * fade;

      const crackle =
        (1.0 + Math.sin(elapsed * 48) * 0.17 + Math.cos(elapsed * 79) * 0.09) * impactBoost;
      this.conquerorOuterRing.rotation.z = elapsed * 30;
      this.conquerorOuterRing.rotation.x = Math.sin(elapsed * 33) * 0.42;
      this.conquerorOuterRing.scale.set(crackle * 1.16, crackle * 0.96, 1);

      this.conquerorInnerBlackRing.rotation.z = -elapsed * 26;
      this.conquerorInnerBlackRing.rotation.y = Math.cos(elapsed * 31) * 0.38;
      this.conquerorInnerBlackRing.scale.setScalar((0.98 + Math.sin(elapsed * 54) * 0.15) * impactBoost);

      // Animated radial electric crimson-black crackle spikes snapping around the fist halo!
      this.conquerorSpikeGroup.visible = true;
      this.conquerorSpikeGroup.rotation.z = -elapsed * 20;
      this.conquerorSpikeGroup.rotation.x = Math.sin(elapsed * 27) * 0.28;
      this.conqSpikeOuterMat.opacity = 0.95 * fade;
      this.conqSpikeCoreMat.opacity = 0.98 * fade;
      const spikeStep = Math.floor(elapsed * 26);
      for (let s = 0; s < G5_RING_SPIKE_COUNT; s++) {
        const h = Math.abs(haoshokuHash(spikeStep * 13.7 + s * 7.31));
        const lenScale = (0.72 + h * 1.15) * (isImpact ? 1.75 : 1.15) * fade;
        const wScale = (0.85 + h * 0.4) * (isImpact ? 1.25 : 1.0);
        const outerSp = this.conqSpikeOuterMeshes[s];
        const coreSp = this.conqSpikeCoreMeshes[s];
        outerSp.scale.set(wScale * 1.35, lenScale * 1.18, wScale * 1.35);
        coreSp.scale.set(wScale * 0.72, lenScale * 0.94, wScale * 0.72);
      }

      // Crackling mid-arm Conqueror Haki ring sliding along the white Nika arm!
      const slideU = 0.28 + ((elapsed * 3.8) % 0.6);
      this.curve.getPoint(slideU, _pt);
      this.curve.getTangent(slideU, _tan);
      this.armConquerorGroup.visible = stretchDist > 0.75;
      if (this.armConquerorGroup.visible) {
        this.armConqOuterMat.color.setHex(0xff1e3c);
        this.armConqOuterMat.opacity = 0.94 * fade;
        this.armConqInnerMat.color.setHex(0x050208);
        this.armConqInnerMat.opacity = 0.97 * fade;
        this.armConquerorInnerRing.visible = true;
        this.armConquerorGroup.scale.setScalar(isImpact ? 1.22 : 1.04);
        this.armConquerorGroup.position.copy(_pt);
        orientLocalAlongDir(this.armConquerorGroup, _tan);
        const armPulse = 0.96 + Math.sin(elapsed * 58) * 0.26;
        this.armConquerorOuterRing.rotation.z = elapsed * 36;
        this.armConquerorOuterRing.scale.set(armPulse * 1.18, armPulse * 0.94, 1);
        this.armConquerorInnerRing.rotation.z = -elapsed * 28;
        this.armConquerorInnerRing.scale.setScalar(armPulse * 0.96);
      }

      // Update all 6 pooled 3D jagged anime Conqueror's Haki lightning bolts + branching tendrils!
      this.updateGear5HaoshokuBolts(
        attackPhase,
        phaseIntensity,
        baseRadius,
        stretchDist,
        fistScale,
        elapsed
      );

      if (flaming) {
        // Golden-white Sun flare only if explicitly flaming — never pink!
        this.flameAuraRing.visible = true;
        this.flameRingMat.color.setHex(0xfef08a);
        this.flameRingMat.opacity = 0.72;
        this.flameAuraRing.rotation.z = elapsed * 22;
        const s = 1 + Math.sin(elapsed * 30) * 0.14;
        this.flameAuraRing.scale.set(s, s, 1);
      }
      return;
    }

    if (mode === 'boundman') {
      // Boundman: crisp crimson-black Haki shock rings & white compressed Mach air-rings (zero pink Gear 2 tint!)
      const pulsePhase = 0.5 + 0.5 * Math.sin(elapsed * 34);
      const isCompressing = boundmanSleeveFlare > 0.05;

      // White compressed Mach air-ring pulsing around the colossal Haki fist
      this.flameAuraRing.visible = true;
      this.flameRingMat.color.setHex(0xffffff);
      this.flameRingMat.opacity = isCompressing ? 0.92 : 0.88;
      this.flameAuraRing.rotation.z = elapsed * (isCompressing ? 32 : 24);
      const s = isCompressing
        ? 0.76 + (1 - pulsePhase) * 0.48
        : 1.06 + Math.sin(elapsed * 28) * 0.16;
      this.flameAuraRing.scale.set(s, s, 1);

      // Crimson-black Haki shock rings locking around the colossal fist
      this.conquerorOuterRing.visible = true;
      this.conqOuterMat.color.setHex(0xdc2626);
      this.conqOuterMat.opacity = 0.92;
      this.conquerorOuterRing.rotation.z = elapsed * 24;
      this.conquerorOuterRing.rotation.x = Math.sin(elapsed * 22) * 0.28;
      this.conquerorOuterRing.scale.setScalar(1.04 + Math.sin(elapsed * 36) * 0.12);

      this.conquerorInnerBlackRing.visible = true;
      this.conqInnerMat.color.setHex(0x050005);
      this.conqInnerMat.opacity = 0.96;
      this.conquerorInnerBlackRing.rotation.z = -elapsed * 20;
      this.conquerorInnerBlackRing.rotation.y = Math.cos(elapsed * 18) * 0.24;
      this.conquerorInnerBlackRing.scale.setScalar(0.96 + Math.cos(elapsed * 32) * 0.1);

      this.hakiSpiralRing.visible = true;
      this.hakiRingMat.color.setHex(0xb91c1c);
      this.hakiRingMat.opacity = 0.9;
      this.hakiSpiralRing.rotation.y = elapsed * (isCompressing ? 36 : 26);
      this.hakiSpiralRing.rotation.z = -elapsed * 18;

      // Sliding white Mach air-ring + crimson-black Haki shock ring along Boundman's thick forearm
      this.armConquerorGroup.visible = isCompressing || stretchDist > 0.25;
      if (this.armConquerorGroup.visible) {
        const slideU = isCompressing ? 0.68 : 0.42 + ((elapsed * 3.8) % 0.48);
        this.curve.getPoint(slideU, _pt);
        this.curve.getTangent(slideU, _tan);
        this.armConqOuterMat.color.setHex(0xffffff);
        this.armConqOuterMat.opacity = 0.92;
        this.armConqInnerMat.color.setHex(0xdc2626);
        this.armConqInnerMat.opacity = 0.9;
        this.armConquerorInnerRing.visible = true;
        const armRingScale = THREE.MathUtils.clamp(
          1.45 + (this.fistGroup.scale.x - 2.0) * 0.18,
          1.45,
          2.65
        );
        this.armConquerorGroup.scale.setScalar(armRingScale);
        this.armConquerorGroup.position.copy(_pt);
        orientLocalAlongDir(this.armConquerorGroup, _tan);
        const armPulse = 0.94 + Math.sin(elapsed * 40) * 0.14;
        this.armConquerorOuterRing.rotation.z = elapsed * 26;
        this.armConquerorOuterRing.scale.set(armPulse * 1.12, armPulse * 0.98, 1);
        this.armConquerorInnerRing.rotation.z = -elapsed * 22;
        this.armConquerorInnerRing.scale.setScalar(armPulse * 0.88);
      }
      return;
    }

    if (mode === 'snakeman') {
      // Snakeman King Cobra spiral coil rings (glossy crimson Haki)
      this.flameAuraRing.visible = true;
      this.flameRingMat.color.setHex(0xdc2626);
      this.flameRingMat.opacity = 0.88;
      this.flameAuraRing.rotation.z = elapsed * 28;
      const s = 1.0 + Math.sin(elapsed * 34) * 0.18;
      this.flameAuraRing.scale.set(s, s, 1);

      this.hakiSpiralRing.visible = true;
      this.hakiRingMat.color.setHex(0xf43f5e);
      this.hakiRingMat.opacity = 0.9;
      this.hakiSpiralRing.rotation.y = elapsed * 32;
      this.hakiSpiralRing.rotation.z = -elapsed * 20;
      return;
    }

    if (this.redRoc) return;
    if (mode === 'gear3') {
      this.flameAuraRing.visible = !(flaming && hakiGiant);
      const ringHex = flaming ? 0xf97316 : hakiGiant ? 0xdc2626 : 0xe0f2fe;
      this.flameRingMat.color.setHex(ringHex);
      this.flameRingMat.opacity = hakiGiant || flaming ? 0.88 : 0.72;
      this.flameAuraRing.rotation.z = elapsed * 18;
      const s = 1 + Math.sin(elapsed * 24) * 0.15;
      this.flameAuraRing.scale.set(s, s, 1);

      this.hakiSpiralRing.visible = hakiGiant;
      if (this.hakiSpiralRing.visible) {
        this.hakiRingMat.color.setHex(0xdc2626);
        this.hakiSpiralRing.rotation.y = elapsed * 24;
        this.hakiSpiralRing.rotation.z = -elapsed * 16;
      }

      // Sliding Mach pressure ring proportional to the colossal Bone-Balloon forearm!
      const slideU = 0.46 + ((elapsed * 2.8) % 0.44);
      this.curve.getPoint(slideU, _pt);
      this.curve.getTangent(slideU, _tan);
      this.armConquerorGroup.visible = stretchDist > 0.65;
      if (this.armConquerorGroup.visible) {
        const bu = (slideU - 0.42) / 0.58;
        const bulbFactor = Math.sin(bu * Math.PI * 0.86);
        const machScale = THREE.MathUtils.clamp(
          0.42 * this.fistGroup.scale.x * (0.55 + 0.45 * bulbFactor),
          1.15,
          4.8
        );
        this.armConquerorGroup.position.copy(_pt);
        orientLocalAlongDir(this.armConquerorGroup, _tan);
        this.armConquerorGroup.scale.setScalar(machScale);

        this.armConqOuterMat.color.setHex(ringHex);
        this.armConqOuterMat.opacity = hakiGiant || flaming ? 0.85 : 0.76;
        const pulse = 0.94 + Math.sin(elapsed * 32) * 0.14;
        this.armConquerorOuterRing.rotation.z = elapsed * 22;
        this.armConquerorOuterRing.scale.set(pulse * 1.12, pulse * 0.96, 1);

        this.armConquerorInnerRing.visible = hakiGiant;
        if (hakiGiant) {
          this.armConqInnerMat.color.setHex(0x160510);
          this.armConqInnerMat.opacity = 0.72;
          this.armConquerorInnerRing.rotation.z = -elapsed * 18;
          this.armConquerorInnerRing.scale.setScalar(pulse * 0.92);
        }
      }
      return;
    }

    if (mode === 'gear2') {
      // Gear 2: Bright pink-white Jet ring; fiery orange aura ONLY when flaming (Red Hawk)!
      this.flameAuraRing.visible = true;
      this.flameRingMat.color.setHex(flaming ? flameHex : 0xffd6e0);
      this.flameRingMat.opacity = flaming ? 0.9 : 0.78;
      this.flameAuraRing.rotation.z = elapsed * (flaming ? 26 : 22);
      const s = 1 + Math.sin(elapsed * 32) * 0.16;
      this.flameAuraRing.scale.set(s, s, 1);

      this.hakiSpiralRing.visible = hakiGiant;
      if (this.hakiSpiralRing.visible) {
        this.hakiRingMat.color.setHex(0xf43f5e);
        this.hakiSpiralRing.rotation.y = elapsed * 24;
        this.hakiSpiralRing.rotation.z = -elapsed * 16;
      }
      return;
    }

    // 'base': subtle wind ring on stretch (or flaming if explicitly requested)
    this.flameAuraRing.visible = flaming || stretchDist > 1.35;
    if (this.flameAuraRing.visible) {
      this.flameRingMat.color.setHex(flaming ? flameHex : 0xe0f2fe);
      this.flameRingMat.opacity = flaming ? 0.84 : 0.45;
      this.flameAuraRing.rotation.z = elapsed * 18;
      const s = 0.92 + Math.sin(elapsed * 26) * 0.12;
      this.flameAuraRing.scale.set(s, s, 1);
    }
    this.hakiSpiralRing.visible = hakiGiant;
    if (this.hakiSpiralRing.visible) {
      this.hakiRingMat.color.setHex(0xf43f5e);
      this.hakiSpiralRing.rotation.y = elapsed * 22;
      this.hakiSpiralRing.rotation.z = -elapsed * 14;
    }
  }

  public dispose(): void {
    this.arcs.dispose();
    this.arcs.material.dispose();
    this.geo.dispose();
    this.flameRingGeo.dispose();
    this.flameRingMat.dispose();
    this.hakiRingGeo.dispose();
    this.hakiRingMat.dispose();
    this.conqOuterGeo.dispose();
    this.conqOuterMat.dispose();
    this.conqInnerGeo.dispose();
    this.conqInnerMat.dispose();
    this.armConqOuterGeo.dispose();
    this.armConqOuterMat.dispose();
    this.armConqInnerGeo.dispose();
    this.armConqInnerMat.dispose();
    this.conqSpikeOuterMat.dispose();
    this.conqSpikeCoreMat.dispose();
    this.conqBoltOuterMat.dispose();
    this.conqBoltCoreMat.dispose();
  }
}

/** Corners of the way the arm takes once round the body before the King Cobra, in heights of the shoulder: to the side, up, ahead. */
const COIL = [[.34, 1.48, .72], [-.72, 1.3, .72], [-.72, 1.1, -.72], [.72, 1.3, -.72], [.72, 1.62, .1]] as const;
/** Where the fist waits for that blow: straight up from the shoulder and ahead over the head. */
const RAISED = 2.72, AHEAD = 0.95;

/**
 * The arm of the Snakeman, hardened: a square bar of black Haki that turns two to five corners at right angles, a quarter faster after
 * each of them, and strikes from where nobody looks. For the King Cobra it closes round the body first and lifts its fist over it.
 */
class SnakemanBendingArm {
  public readonly group = new THREE.Group();
  public readonly fistGroup = new THREE.Group();
  private readonly arm = new Serpents(1);
  /** The way of the blow, and that of the arm while it is drawn back. */
  private readonly line = new BentLine();
  private readonly drawn = new BentLine();
  private readonly shoulder = new THREE.Vector3();
  private readonly target = new THREE.Vector3();
  private readonly way = Array.from({ length: SNAKEMAN_MAX_BENDS + 4 }, () => new THREE.Vector3());
  /** Share of the flight at which each corner is reached. */
  private readonly reached = new Float32Array(SNAKEMAN_MAX_BENDS + 2);
  private bendCount = 2;
  private cobra = false;
  private out = 0;
  private rise = 0;
  private h = 1;
  private attackSeed = 0;
  private turned = 0;

  constructor(snakemanHakiMat: THREE.Material) {
    const fist = new THREE.Mesh(hardFist(), snakemanHakiMat);
    fist.castShadow = true;
    this.fistGroup.add(fist);
    this.fistGroup.visible = false;
    this.group.add(this.fistGroup, this.arm.mesh);
    this.group.visible = false;
  }

  public prepare(opts: ElasticStretchOptions, hScale: number, sideSign: number): void {
    this.attackSeed++;
    this.turned = 0;
    this.h = hScale;
    this.cobra = !!opts.kingCobraCoil;
    this.bendCount = THREE.MathUtils.clamp(Math.round(opts.snakemanBends ?? (this.cobra ? 3 : 2)), 2, SNAKEMAN_MAX_BENDS);
    const reach = Math.max(3.4, opts.reach);
    this.shoulder.set(sideSign * 0.34 * hScale, 1.48 * hScale, 0.04 * hScale);
    this.target.set(0, 1.42 * hScale, reach);
    // Now from this side, now from the other, now low, now from above; two arms always cross like mirror images.
    const flank = opts.limb === 'bothArms' || this.attackSeed % 2 === 0 ? sideSign : -sideSign, lean = [0.5, 0.95, 0.3][this.attackSeed % 3];
    const wide = THREE.MathUtils.clamp(reach * 0.25, 1.9, 4.6) * (this.cobra ? 1.15 : 1);
    this.out = flank * wide * Math.cos(lean);
    this.rise = wide * Math.sin(lean) * (this.cobra ? 0.35 : 1);
    this.plan();
    this.hideArm();
    this.group.visible = true;
  }

  /** Lays the way of the blow to where the target is now. */
  private plan(): void {
    const { way, line, shoulder, bendCount: n } = this;
    let m = 0;
    if (this.cobra) way[m++].copy(shoulder);
    m = squareWay(way, m, this.cobra ? _from.set(shoulder.x, RAISED * this.h, shoulder.z) : shoulder, this.target, n, this.out, this.rise);
    line.set(way, m, 0);
    let sum = 0;
    for (let k = 0; k <= n; k++) this.reached[k + 1] = sum += Math.max(0.25, this.metre(k + 1) - this.metre(k)) / Math.pow(1.25, k);
    for (let k = 1; k <= n; k++) this.reached[k] /= sum;
    this.reached[0] = 0;
    this.reached[n + 1] = 1;
  }

  /** Metres along the way at which corner `k` lies; 0 is where the blow sets out. */
  private metre(k: number): number {
    const { line, cobra } = this;
    if (k > this.bendCount) return line.length;
    if (k > 0) return line.bends[k - 1 + (cobra ? 1 : 0)];
    return cobra ? Math.min(line.bends[1], line.bends[0] + AHEAD * this.h) : 0;
  }

  public lockStrikePoint(local: THREE.Vector3): void {
    this.target.copy(local);
    this.plan();
  }

  public updateLiveReach(liveReach: number): void {
    if (!Number.isFinite(liveReach)) return;
    this.target.z = THREE.MathUtils.lerp(this.target.z, THREE.MathUtils.clamp(liveReach, 3.2, 30.0), 0.25);
    this.plan();
  }

  private hideArm(): void {
    this.arm.begin(0).end();
    this.fistGroup.visible = false;
  }

  public hideAll(): void {
    this.hideArm();
    this.group.visible = false;
  }

  public update(timer: number, elapsed: number, opts: ElasticStretchOptions, hScale: number, sideSign: number): void {
    const { shoulder: s, cobra, drawn } = this, giant = opts.giantScale ?? 1.0, n = this.bendCount;
    const full = cobra ? Math.max(2.6, giant) * 1.06 : Math.max(1.5, giant * 1.08);
    const launch = cobra && opts.lockedPoint ? opts.startupSec * .42 : opts.startupSec, blow = Math.max(launch, opts.startupSec), end = opts.startupSec + opts.activeSec;
    let line = this.line, head: number, size = full, swell = 1;

    if (timer < launch) {
      const u = THREE.MathUtils.clamp(timer / Math.max(0.04, launch), 0, 1);
      line = drawn;
      if (cobra) {
        // Once round the body, up and ahead: the fist is over the head a moment before it strikes.
        const way = this.way;
        way[0].copy(s);
        for (let j = 0; j < COIL.length; j++) way[j + 1].set(sideSign * COIL[j][0] * hScale, COIL[j][1] * hScale, COIL[j][2] * hScale);
        way[COIL.length + 1].set(s.x, RAISED * hScale, s.z);
        way[COIL.length + 2].set(s.x, RAISED * hScale, s.z + AHEAD * hScale);
        line.set(way, COIL.length + 3, 0);
        head = line.length * THREE.MathUtils.smootherstep(u, -0.12, 0.86);
        size = THREE.MathUtils.lerp(1.1, full * 0.62, u * u);
      } else {
        // Drawn back like a piston: behind the shoulder, out, and ahead again.
        const back = Math.sin(u * Math.PI * 0.5) * hScale, x = s.x + sideSign * 0.5 * back, z = s.z - 0.6 * back, way = this.way;
        way[0].copy(s);
        way[1].set(s.x, s.y, z);
        way[2].set(x, s.y, z);
        way[3].set(x, s.y, s.z + 0.2 * hScale);
        line.set(way, 4, 0);
        head = line.length;
        size = THREE.MathUtils.lerp(1.05, full * 0.85, u);
      }
    } else if (timer < end) {
      const time = timer - launch, flight = blow - launch || Math.min(opts.activeSec * 0.62, Math.max(0.1, 0.048 * (n + 1)));
      const go = Math.max(0.03, Math.min(1, time / Math.max(0.04, flight)));
      let leg = 0;
      while (leg < n && go > this.reached[leg + 1]) leg++;
      for (; this.turned < (go >= 0.995 ? n : leg); this.turned++) {
        const at = this.metre(this.turned + 1);
        // Told with the way it came from: that is where the air is kicked away.
        opts.onAirPopBend?.(line.at(at, _tipPos), line.along(at - 0.1, _segDir));
      }
      head = THREE.MathUtils.lerp(this.metre(leg), this.metre(leg + 1), (go - this.reached[leg]) / Math.max(1e-4, this.reached[leg + 1] - this.reached[leg]));
      if (go < 1) { if (cobra) size = full * THREE.MathUtils.lerp(0.62, 1, go); }
      else {
        const hit = Math.min(1, (time - flight) / Math.max(0.03, end - launch - flight));
        swell = 1 + (cobra ? 0.32 : 0.22) * Math.sin(Math.PI * Math.sqrt(hit));
      }
    } else {
      // Snaps back the way it came.
      const u = THREE.MathUtils.clamp((timer - end) / Math.max(0.05, opts.recoverySec), 0, 1);
      head = line.length * (1 - Math.pow(u, 1.55));
      size = THREE.MathUtils.lerp(full, 1.05, u);
    }
    if (head < 0.12) return this.hideArm();

    // Leave the knuckles visible even when a short King Cobra doubles back above the target.
    const girth = cobra ? Math.min(0.39, 0.112 * size) : 0.137 * size;
    this.arm.begin(elapsed).forge(line, 0, head, girth * Math.min(1.08, hScale));
    this.arm.end();
    this.fistGroup.position.copy(line.at(head, _tipPos));
    this.fistGroup.quaternion.copy(this.arm.fist);
    this.fistGroup.scale.setScalar(size * swell);
    this.fistGroup.visible = true;
  }

  public dispose(): void {
    this.arm.dispose();
  }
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
  /** The way of an arm that flies round corners. */
  line?: BentLine;
  bent?: boolean;
  /** Its blow has fallen. */
  landed?: boolean;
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

interface GatlingAirPopSlot {
  active: boolean;
  age: number;
  life: number;
  x: number;
  y: number;
  z: number;
  dirX: number;
  dirY: number;
  dirZ: number;
  maxScale: number;
}

// Two centre contacts in each group of eight. Mirror the remaining shots
// across the aim axis, interleaving the edge with the inner lanes.
const volleyLanes = [0,0,-.96,.96,-.34,.34,-.66,.66,0,0,-.5,.5,-.81,.81,-.18,.18];
function volleyLane(i:number){return volleyLanes[i%volleyLanes.length];}

/**
 * High-Performance `THREE.InstancedMesh` Pool for Luffy's 40-Hit Gatling Storm EX (`[U]`)!
 * Supports:
 * - Gear 3 `Elephant Gatling` giant Bone-Balloon boulder fists
 * - Gear 4 Snakeman `Black Mamba`: a few black arms at a time that wind through the air like snakes
 * - Gear 5 `Dawn Gatling` obsidian fists with scarlet arcs
 */
export class GatlingStormPool {
  public readonly group = new THREE.Group();
  private readonly fistMesh: THREE.InstancedMesh;
  private balloonSleeve?: THREE.LatheGeometry;
  private readonly armSegMesh: THREE.InstancedMesh;
  private readonly snakes = new Serpents(GATLING_FIST_POOL);
  private readonly arcs = royalArcs(5);
  private readonly trailMesh: THREE.InstancedMesh;
  private readonly speedLineMesh: THREE.InstancedMesh;
  private readonly airPopWhiteMesh: THREE.InstancedMesh;
  private readonly airPopCrimsonMesh: THREE.InstancedMesh;
  private readonly g5BoltOuterMesh: THREE.InstancedMesh;
  private readonly g5BoltCoreMesh: THREE.InstancedMesh;

  private readonly fistMat: THREE.MeshStandardMaterial;
  private readonly armSegMat: THREE.MeshStandardMaterial;
  private readonly boundmanHakiMat: THREE.MeshStandardMaterial;
  private readonly ownsBoundmanMat: boolean;
  private readonly trailMat: THREE.MeshBasicMaterial;
  private readonly speedLineMat: THREE.MeshBasicMaterial;
  private readonly airPopWhiteMat: THREE.MeshBasicMaterial;
  private readonly airPopCrimsonMat: THREE.MeshBasicMaterial;
  private readonly g5BoltOuterMat: THREE.MeshBasicMaterial;
  private readonly g5BoltCoreMat: THREE.MeshBasicMaterial;

  private readonly armSegGeo: THREE.CylinderGeometry;
  private readonly airPopWhiteGeo: THREE.TorusGeometry;
  private readonly airPopCrimsonGeo: THREE.TorusGeometry;

  private readonly fists: GatlingFistSlot[] = [];
  private readonly trails: GatlingTrailSlot[] = [];
  private readonly airPops: GatlingAirPopSlot[] = [];

  private stormActive = false;
  private stormTimer = 0;
  private rainWave = 0;
  private readonly rainCenter = new THREE.Vector3();
  private rainRadius = SKY_RAIN.radius as number;

  /** Keep the landing circle fixed in the arena, even as the animated rig turns or scales. */
  public aimRain(center: THREE.Vector3, radius: number): void {
    if (!this.stormActive || this.stormPattern !== 'sky_rain') return;
    this.group.worldToLocal(this.rainCenter.copy(center));
    this.rainRadius = radius / Math.max(.1, this.group.getWorldScale(_from).x);
  }
  private stormDuration = 0;
  private spawnAccumulator = 0;
  private spawnCursor = 0;
  private trailCursor = 0;
  private airPopCursor = 0;
  private aimedStorm=false;
  private stormReach = 7.4;
  private stormScaleMult = 1.0;
  private stormColorHex = 0xeeb890;
  private stormTrailHex = 0xfef08a;
  private stormFlaming = false;
  private stormHakiCoated = true;
  private stormHeads = 1;
  private stormFan = 0;
  private stormFar = 0;
  private onLand?: (at: THREE.Vector3, way: THREE.Vector3, size: number) => void;
  private stormPattern: 'forward' | 'sky_rain' | 'mamba_zigzag' | 'storm_spiral' = 'forward';
  private stormFormMode: LuffyFormMode = 'base';
  private stormTargetDist = 7.5;
  /** How far the foe stood when it was last known: the first fists already fly that far. */
  private lastNear = 7.5;
  private stormHScale = 1.04;
  private hasLiveBoundmanShoulders = false;
  private readonly liveRightShoulder = new THREE.Vector3();
  private readonly liveLeftShoulder = new THREE.Vector3();

  constructor(sharedBoundmanHakiMat?: THREE.MeshStandardMaterial) {
    this.ownsBoundmanMat = !sharedBoundmanHakiMat;
    this.boundmanHakiMat =
      sharedBoundmanHakiMat ?? inked(new THREE.MeshStandardMaterial({ color: 0x09040b }), 'armour', true);

    this.fistMat = inked(new THREE.MeshStandardMaterial({ color: 0xffffff }), 'skin');

    this.fistMesh = new THREE.InstancedMesh(
      getClenchedFistGeometry(),
      this.fistMat,
      GATLING_FIST_POOL
    );
    this.fistMesh.frustumCulled = false;
    this.fistMesh.instanceColor = new THREE.InstancedBufferAttribute(
      new Float32Array(GATLING_FIST_POOL * 3),
      3
    );

    this.armSegGeo = new THREE.CylinderGeometry(0.88, 1.05, 1.0, 14);
    this.armSegGeo.rotateX(Math.PI / 2);
    const round = this.armSegGeo.attributes.uv;
    for (let i = 0; i < round.count; i++) round.setX(i, round.getX(i) + 2);
    this.armSegMat = inked(new THREE.MeshStandardMaterial({ color: 0xffffff }), 'skin');
    this.armSegMesh = new THREE.InstancedMesh(
      this.armSegGeo,
      this.armSegMat,
      GATLING_FIST_POOL * 3
    );
    this.armSegMesh.frustumCulled = false;
    this.armSegMesh.instanceColor = new THREE.InstancedBufferAttribute(
      new Float32Array(GATLING_FIST_POOL * 3 * 3),
      3
    );
    for (let i = 0; i < GATLING_FIST_POOL * 3; i++) {
      this.armSegMesh.setMatrixAt(i, _zeroMatrix);
      this.armSegMesh.setColorAt(i, _color.setHex(0x180912));
    }

    // Afterimages are arms, not light: added up over pale ground they turned the whole barrage into a white ball.
    this.trailMat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.42,
      depthWrite: false,
    });
    this.trailMesh = new THREE.InstancedMesh(
      getAfterimageArmGeometry(),
      this.trailMat,
      GATLING_TRAIL_POOL
    );
    this.trailMesh.frustumCulled = false;
    this.trailMesh.instanceColor = new THREE.InstancedBufferAttribute(
      new Float32Array(GATLING_TRAIL_POOL * 3),
      3
    );

    this.speedLineMat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.4,
      depthWrite: false,
    });
    this.speedLineMesh = new THREE.InstancedMesh(
      getSpeedLineGeometry(),
      this.speedLineMat,
      GATLING_SPEEDLINE_POOL
    );
    this.speedLineMesh.frustumCulled = false;
    this.speedLineMesh.instanceColor = new THREE.InstancedBufferAttribute(
      new Float32Array(GATLING_SPEEDLINE_POOL * 3),
      3
    );

    this.airPopWhiteGeo = new THREE.TorusGeometry(0.28, 0.017, 6, 18);
    this.airPopWhiteMat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.94,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    this.airPopWhiteMesh = new THREE.InstancedMesh(
      this.airPopWhiteGeo,
      this.airPopWhiteMat,
      GATLING_AIRPOP_POOL
    );
    this.airPopWhiteMesh.frustumCulled = false;
    this.airPopWhiteMesh.instanceColor = new THREE.InstancedBufferAttribute(
      new Float32Array(GATLING_AIRPOP_POOL * 3),
      3
    );

    this.airPopCrimsonGeo = new THREE.TorusGeometry(0.35, 0.011, 6, 18);
    this.airPopCrimsonMat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.88,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    this.airPopCrimsonMesh = new THREE.InstancedMesh(
      this.airPopCrimsonGeo,
      this.airPopCrimsonMat,
      GATLING_AIRPOP_POOL
    );
    this.airPopCrimsonMesh.frustumCulled = false;
    this.airPopCrimsonMesh.instanceColor = new THREE.InstancedBufferAttribute(
      new Float32Array(GATLING_AIRPOP_POOL * 3),
      3
    );

    // Pooled Gear 5 Dawn Gatling Conqueror's Haki red-black 3D lightning bolts (0 GC!)
    this.g5BoltOuterMat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.94,
      blending: THREE.NormalBlending,
      toneMapped: false,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    this.g5BoltCoreMat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.98,
      blending: THREE.NormalBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    const haoshokuSegGeo = getHaoshokuSegGeometry();
    this.g5BoltOuterMesh = new THREE.InstancedMesh(
      haoshokuSegGeo,
      this.g5BoltOuterMat,
      GATLING_G5_MAX_INSTANCES
    );
    this.g5BoltCoreMesh = new THREE.InstancedMesh(
      haoshokuSegGeo,
      this.g5BoltCoreMat,
      GATLING_G5_MAX_INSTANCES
    );
    this.g5BoltOuterMesh.frustumCulled = false;
    this.g5BoltCoreMesh.frustumCulled = false;
    this.g5BoltOuterMesh.renderOrder = 2;
    this.g5BoltCoreMesh.renderOrder = 3;
    this.g5BoltOuterMesh.instanceColor = new THREE.InstancedBufferAttribute(
      new Float32Array(GATLING_G5_MAX_INSTANCES * 3),
      3
    );
    this.g5BoltCoreMesh.instanceColor = new THREE.InstancedBufferAttribute(
      new Float32Array(GATLING_G5_MAX_INSTANCES * 3),
      3
    );
    for (let i = 0; i < GATLING_G5_MAX_INSTANCES; i++) {
      this.g5BoltOuterMesh.setMatrixAt(i, _zeroMatrix);
      this.g5BoltCoreMesh.setMatrixAt(i, _zeroMatrix);
      this.g5BoltOuterMesh.setColorAt(i, _boltOuterColor.setHex(0xff1e3c));
      this.g5BoltCoreMesh.setColorAt(i, _boltCoreColor);
    }
    this.g5BoltOuterMesh.count = 0;
    this.g5BoltCoreMesh.count = 0;
    this.g5BoltOuterMesh.visible = false;
    this.g5BoltCoreMesh.visible = false;

    for (let i = 0; i < GATLING_FIST_POOL; i++) {
      this.fistMesh.setMatrixAt(i, _zeroMatrix);
      this.fistMesh.setColorAt(i, _color.setHex(0xffffff));
      this.fists.push({
        active: false,
        age: 0,
        life: 0.14,
        originX: 0,
        originY: 1.48,
        originZ: 0.24,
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
        y: 1.48,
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

    for (let i = 0; i < GATLING_AIRPOP_POOL; i++) {
      this.airPopWhiteMesh.setMatrixAt(i, _zeroMatrix);
      this.airPopWhiteMesh.setColorAt(i, _color.setHex(0xffffff));
      this.airPopCrimsonMesh.setMatrixAt(i, _zeroMatrix);
      this.airPopCrimsonMesh.setColorAt(i, _color.setHex(0xff1e42));
      this.airPops.push({
        active: false,
        age: 0,
        life: 0.13,
        x: 0,
        y: 1.5,
        z: 2,
        dirX: 0,
        dirY: 0,
        dirZ: 1,
        maxScale: 2.15,
      });
    }

    this.fistMesh.instanceMatrix.needsUpdate = true;
    this.armSegMesh.instanceMatrix.needsUpdate = true;
    this.trailMesh.instanceMatrix.needsUpdate = true;
    this.speedLineMesh.instanceMatrix.needsUpdate = true;
    this.airPopWhiteMesh.instanceMatrix.needsUpdate = true;
    this.airPopCrimsonMesh.instanceMatrix.needsUpdate = true;
    this.g5BoltOuterMesh.instanceMatrix.needsUpdate = true;
    this.g5BoltCoreMesh.instanceMatrix.needsUpdate = true;

    this.group.add(
      this.trailMesh,
      this.armSegMesh,
      this.speedLineMesh,
      this.airPopWhiteMesh,
      this.airPopCrimsonMesh,
      this.g5BoltOuterMesh,
      this.g5BoltCoreMesh,
      this.fistMesh,
      this.arcs,
      this.snakes.mesh
    );
    this.group.visible = false;
  }

  public get isActive(): boolean {
    return this.stormActive;
  }

  /** A plain barrage: arms that swing out and run into the foe. Gear 3's balloons and Alabasta's storm have ways of their own. */
  private get rubber(): boolean {
    return this.stormPattern === 'forward' && this.stormFormMode !== 'gear3' && this.stormFormMode !== 'snakeman';
  }
  private get rubberScale(): number {
    return this.stormFormMode === 'boundman' ? Math.min(3.1, 0.95 * this.stormScaleMult) : Math.min(2.4, Math.max(1.35, 1.25 * this.stormScaleMult));
  }

  /** The fists of an aimed barrage strike whoever they are meant for, however far that is by now. */
  public reachTo(distance: number): void {
    if (this.aimedStorm) this.stormReach = this.stormTargetDist = THREE.MathUtils.clamp(distance, 1.3, this.stormFar || 28);
  }

  public get isBoundmanStorm(): boolean {
    return this.stormFormMode === 'boundman' && this.group.visible;
  }

  /** Anchors Boundman's Kong Organ / Kong Gatling barrage to his real live animated shoulder sockets! */
  public setLiveBoundmanShoulders(
    rightShoulderLocal: THREE.Vector3 | null,
    leftShoulderLocal: THREE.Vector3 | null
  ): void {
    if (rightShoulderLocal && leftShoulderLocal) {
      this.hasLiveBoundmanShoulders = true;
      this.liveRightShoulder.copy(rightShoulderLocal);
      this.liveLeftShoulder.copy(leftShoulderLocal);
    } else {
      this.hasLiveBoundmanShoulders = false;
    }
  }

  public setLiveTargetDistance(dist: number): void {
    if (!Number.isFinite(dist)) return;
    const clamped = THREE.MathUtils.clamp(dist, 1.6, 28.0);
    this.lastNear = clamped;
    if (!this.stormActive || this.aimedStorm) return;
    this.stormTargetDist = THREE.MathUtils.lerp(this.stormTargetDist, clamped, 0.25);
    if (this.stormPattern === 'mamba_zigzag') {
      this.stormReach = Math.max(this.stormReach, this.stormTargetDist + 2.0);
    }
  }

  public startStorm(opts: {
    durationSec: number;
    reach: number;
    formTier: number;
    isAwakened: boolean;
    fistScaleMultiplier?: number;
    hakiCoated?: boolean;
    pattern?: 'forward' | 'sky_rain' | 'mamba_zigzag' | 'storm_spiral';
    targetDistance?: number;
    aimedStorm?: boolean;
    renderedHeight?: number;
    formMode?: LuffyFormMode;
    /** How many arms the Snakeman throws at a time. */
    heads?: number;
    /** Half the angle, and the length, of the ground before the hero that a barrage strikes all over; none: the foe alone. */
    fan?: number;
    far?: number;
    /** A blow of the Snakeman's barrage falls: where, along which way, how large the fist is. */
    onLand?: (at: THREE.Vector3, way: THREE.Vector3, size: number) => void;
  }): void {
    this.stormActive = true;
    this.stormTimer = 0;
    this.rainWave = 0;
    this.rainCenter.set(0, 0, opts.targetDistance ?? opts.reach);
    this.rainRadius = SKY_RAIN.radius;
    this.stormDuration = opts.durationSec;
    this.spawnAccumulator = 0.06;
    this.aimedStorm=!!opts.aimedStorm;
    this.stormHeads = opts.heads ?? 1;
    this.stormFan = opts.fan ?? 0;
    this.stormFar = opts.far ?? 0;
    this.onLand = opts.onLand;
    this.stormReach = opts.reach;
    this.stormPattern = opts.pattern ?? 'forward';
    this.stormFormMode =
      opts.formMode ??
      (this.stormPattern === 'mamba_zigzag'
        ? 'snakeman'
        : opts.formTier === 4
          ? 'gear5'
          : opts.formTier === 3
            ? 'boundman'
            : opts.formTier === 2
              ? 'gear3'
              : opts.formTier === 1
                ? 'gear2'
                : 'base');
    this.stormTargetDist = opts.targetDistance ?? this.lastNear;
    this.stormHakiCoated = this.stormFormMode === 'boundman' || opts.hakiCoated !== false;
    this.stormHScale = THREE.MathUtils.clamp((opts.renderedHeight ?? 2.35) / 2.25, 0.92, 1.78);

    const isBoundmanStorm = this.stormFormMode === 'boundman';
    const isGear3Storm = this.stormFormMode === 'gear3' || (!isBoundmanStorm && opts.formTier === 2);
    this.fistMesh.geometry = this.stormPattern === 'mamba_zigzag' || this.stormPattern === 'sky_rain' ? hardFist() : getClenchedFistGeometry();
    if (isGear3Storm && !this.balloonSleeve) {
      const radii = [1.06, .92, .8, .73, .68, .67, .72, .83, 1.08, 1.47, 1.78, 1.69, 1.52];
      this.balloonSleeve = new THREE.LatheGeometry(
        radii.map((r, i) => new THREE.Vector2(r, i / (radii.length - 1) - .5)), 12);
      this.balloonSleeve.rotateX(Math.PI / 2);
    }
    this.armSegMesh.geometry = isGear3Storm ? this.balloonSleeve! : this.armSegGeo;
    const tierScale =
      opts.formTier === 1
        ? 0.62
        : isGear3Storm
          ? 4.2
          : isBoundmanStorm
            ? 2.6
            : opts.formTier >= 3
              ? 0.92
              : 0.56;

    if (isBoundmanStorm) {
      // Boundman Kong Organ / Kong Gatling: colossal clenched Haki fists (>= 2.6x)
      this.stormScaleMult = THREE.MathUtils.clamp(
        Math.max(2.6, opts.fistScaleMultiplier ?? 2.6),
        2.6,
        4.2
      );
    } else if (isGear3Storm) {
      this.stormScaleMult =
        opts.fistScaleMultiplier !== undefined && opts.fistScaleMultiplier > 1.0
          ? THREE.MathUtils.clamp(opts.fistScaleMultiplier, 3.6, 6.8)
          : 4.2;
    } else if (this.aimedStorm) {
      this.stormScaleMult=this.stormFormMode==='gear2'?1.65:1.42;
    } else if (opts.fistScaleMultiplier === undefined || opts.fistScaleMultiplier === 1.0) {
      this.stormScaleMult = tierScale;
    } else if (opts.fistScaleMultiplier >= 2.8) {
      this.stormScaleMult = opts.fistScaleMultiplier >= 4.0 ? 1.48 : 1.32;
    } else if (opts.fistScaleMultiplier > 1.0) {
      this.stormScaleMult = opts.formTier >= 3 ? 0.92 : tierScale;
    } else {
      this.stormScaleMult = opts.fistScaleMultiplier;
    }

    this.stormFlaming =
      !isBoundmanStorm &&
      this.stormFormMode !== 'snakeman' &&
      this.stormHakiCoated &&
      (opts.isAwakened || opts.formTier === 1 || opts.formTier === 4);

    // Skin, flushed skin, black arms and the white of the sun god: each form has its own colours.
    const paint = (tone: RampName, shiny = false) => {
      inkTone(this.fistMat, tone, shiny);
      inkTone(this.armSegMat, tone, shiny);
      this.snakes.paint(tone, !shiny);
    };

    if (isBoundmanStorm) {
      // Boundman Kong Organ / Kong Gatling: dedicated pitch-black glossy Busoshoku Haki with subtle crimson sheen!
      this.fistMesh.material = this.boundmanHakiMat;
      this.armSegMesh.material = this.boundmanHakiMat;
      this.snakes.paint('armour', true);
      this.stormColorHex = 0xffffff;
      this.stormTrailHex = 0xdc2626;
    } else {
      this.fistMesh.material = this.fistMat;
      this.armSegMesh.material = this.armSegMat;
      if (opts.hakiCoated === false && this.stormFormMode !== 'gear5') {
        paint(opts.formTier === 1 || this.stormFormMode === 'gear2' ? 'flush' : 'skin');
        if (opts.formTier === 1 || this.stormFormMode === 'gear2') {
          // Pre-TS Gear 2 Jet Gatling: flushed crimson-pink rubber
          this.stormColorHex = 0xff6b7f;
          this.stormTrailHex = 0xffd6e0;
        } else {
          // Pre-TS Base & Gear 3 Gigant: warm natural Luffy skin — ZERO black Haki
          this.stormColorHex = 0xf2bf98;
          this.stormTrailHex = 0xe0f2fe;
        }
      } else if (
        this.stormPattern === 'sky_rain' ||
        this.stormPattern === 'mamba_zigzag' ||
        this.stormFormMode === 'snakeman'
      ) {
        // The Snakeman: black steel with a red light in it.
        paint('mamba', true);
        this.stormColorHex = 0x180912;
        this.stormTrailHex = 0xe11d48;
      } else if (opts.formTier === 4 || this.stormFormMode === 'gear5') {
        paint('royalArmour', true);
        this.stormColorHex = 0xffffff;
        this.stormTrailHex = 0xff1e3c;
      } else if (opts.formTier === 2 || this.stormFormMode === 'gear3') {
        // Gear 3 Elephant Gatling: Glossy dark-crimson Busoshoku Haki giant boulder fists!
        paint('armour', true);
        this.stormColorHex = 0x11050c;
        this.stormTrailHex = 0xe11d48;
      } else if (opts.formTier === 1 || this.stormFormMode === 'gear2' || opts.isAwakened) {
        paint('flush');
        this.stormColorHex = opts.isAwakened ? 0xff5566 : 0xff8fa3;
        this.stormTrailHex = opts.isAwakened ? 0xf97316 : 0xffccd5;
      } else {
        paint('skin');
        this.stormColorHex = 0xf2bf98;
        this.stormTrailHex = 0xe0f2fe;
      }
    }

    this.group.visible = true;
  }

  /** Spawns the colossal Final Finisher Fist at the end of the Gatling Storm! */
  public triggerFinisherPunch(reach: number, scaleOverride?: number): void {
    const isBoundmanStorm = this.stormFormMode === 'boundman';
    const shY = (isBoundmanStorm ? 1.56 : 1.48) * this.stormHScale;
    const finScale =
      scaleOverride !== undefined
        ? Math.min(13.5, scaleOverride)
        : isBoundmanStorm
          ? Math.max(4.4, this.stormScaleMult * 1.65)
          : Math.max(2.2, this.stormScaleMult * 1.95);
    const finColor =
      isBoundmanStorm
        ? 0xffffff
        : this.stormPattern === 'mamba_zigzag'
          ? this.stormColorHex
          : this.stormHakiCoated
            ? this.stormColorHex === 0xf8fafc
              ? 0xf8fafc
              : 0xe11d48
            : this.stormColorHex;

    if (isBoundmanStorm) {
      const fx = this.hasLiveBoundmanShoulders
        ? (this.liveRightShoulder.x + this.liveLeftShoulder.x) * 0.5
        : 0;
      const fy = this.hasLiveBoundmanShoulders
        ? (this.liveRightShoulder.y + this.liveLeftShoulder.y) * 0.5
        : shY;
      const fz = this.hasLiveBoundmanShoulders
        ? (this.liveRightShoulder.z + this.liveLeftShoulder.z) * 0.5
        : 0.28;
      this.spawnAirPop(fx, fy, fz + 1.1, 0, 0.02, 1, 3.4);
      if (this.rubber) this.spawnRubber(1, finScale, 0.36, 1);
      else this.spawnSingleFist(fx, fy, fz, 0, 0.02, 1, reach * 1.16, finScale, finColor, 0.26);
      return;
    }

    if (this.stormFormMode === 'gear5') {
      this.spawnAirPop(0, shY, 1.25, 0, 0.02, 1, 2.85);
    }

    if (this.stormPattern === 'mamba_zigzag') {
      this.spawnSquare(1, finScale * 1.5, 0.44, true);
      return;
    }
    if (this.stormPattern === 'sky_rain') return; // The last volley already has a heavy central fist.
    if (this.stormPattern === 'storm_spiral') {
      const elev = THREE.MathUtils.degToRad(54);
      this.spawnSingleFist(
        0,
        shY,
        0.24,
        0,
        Math.sin(elev),
        Math.cos(elev),
        reach * 1.12,
        finScale,
        finColor,
        0.26
      );
      return;
    }
    if (this.rubber) {
      this.spawnRubber(1, Math.max(2.6, this.rubberScale * 1.7), 0.34, 1);
      return;
    }
    if (this.stormFormMode === 'gear3') {
      this.group.visible = true;
      this.spawnSingleFist(0, shY, .24, 0, .02, 1,
        Math.min(this.stormReach, this.stormTargetDist + .35), Math.min(finScale, 9.6), finColor, .39);
      return;
    }
    this.spawnSingleFist(0, shY, 0.24, 0, 0.02, 1, reach * (this.aimedStorm ? 1 : 1.14), finScale, finColor, 0.26);
  }

  public clearAll(): void {
    this.stormActive = false;
    this.arcs.visible = false;
    this.arcs.count = 0;
    this.hasLiveBoundmanShoulders = false;
    for (let i = 0; i < GATLING_FIST_POOL; i++) {
      this.fists[i].active = false;
      this.fists[i].bent = false;
      this.fistMesh.setMatrixAt(i, _zeroMatrix);
    }
    for (let i = 0; i < GATLING_FIST_POOL * 3; i++) {
      this.armSegMesh.setMatrixAt(i, _zeroMatrix);
    }
    for (let i = 0; i < GATLING_TRAIL_POOL; i++) {
      this.trails[i].active = false;
      this.trailMesh.setMatrixAt(i, _zeroMatrix);
    }
    for (let i = 0; i < GATLING_SPEEDLINE_POOL; i++) {
      this.speedLineMesh.setMatrixAt(i, _zeroMatrix);
    }
    for (let i = 0; i < GATLING_AIRPOP_POOL; i++) {
      this.airPops[i].active = false;
      this.airPopWhiteMesh.setMatrixAt(i, _zeroMatrix);
      this.airPopCrimsonMesh.setMatrixAt(i, _zeroMatrix);
    }
    for (let i = 0; i < GATLING_G5_MAX_INSTANCES; i++) {
      this.g5BoltOuterMesh.setMatrixAt(i, _zeroMatrix);
      this.g5BoltCoreMesh.setMatrixAt(i, _zeroMatrix);
    }
    this.snakes.begin(0).end();
    this.g5BoltOuterMesh.count = 0;
    this.g5BoltCoreMesh.count = 0;
    this.g5BoltOuterMesh.visible = false;
    this.g5BoltCoreMesh.visible = false;
    this.fistMesh.instanceMatrix.needsUpdate = true;
    this.armSegMesh.instanceMatrix.needsUpdate = true;
    this.trailMesh.instanceMatrix.needsUpdate = true;
    this.speedLineMesh.instanceMatrix.needsUpdate = true;
    this.airPopWhiteMesh.instanceMatrix.needsUpdate = true;
    this.airPopCrimsonMesh.instanceMatrix.needsUpdate = true;
    this.g5BoltOuterMesh.instanceMatrix.needsUpdate = true;
    this.g5BoltCoreMesh.instanceMatrix.needsUpdate = true;
    this.group.visible = false;
  }

  private spawnAirPop(
    x: number,
    y: number,
    z: number,
    dirX: number,
    dirY: number,
    dirZ: number,
    maxScale = 2.15
  ): void {
    const idx = this.airPopCursor % GATLING_AIRPOP_POOL;
    this.airPopCursor++;
    const pop = this.airPops[idx];
    const len = Math.max(1e-4, Math.hypot(dirX, dirY, dirZ));
    pop.active = true;
    pop.age = 0;
    pop.life = 0.13;
    pop.x = x;
    pop.y = y;
    pop.z = z;
    pop.dirX = dirX / len;
    pop.dirY = dirY / len;
    pop.dirZ = dirZ / len;
    pop.maxScale = maxScale;
  }

  /**
   * One arm of hardened Haki, at right angles to its mark: every other one goes for the foe himself, the rest, in a wide barrage, for
   * anywhere on the ground it strikes. `end`: the last and heaviest.
   */
  /** One central impact and two orbiting strikes. The last leg always dives into the circle. */
  private spawnRain(wave: number, arm: number): void {
    const n = this.spawnCursor++, slot = this.fists[n % GATLING_FIST_POOL];
    const h = this.stormHScale, c = this.rainCenter, side = n % 2 ? -1 : 1;
    const finish = wave === SKY_RAIN.waves - 1;
    const angle = wave * 2.4 + arm * Math.PI * 2 / SKY_RAIN.arms;
    const radius = this.rainRadius * (arm === 0 ? (finish ? 0 : .12) : arm === 1 ? .56 : .88);
    const x = c.x + Math.cos(angle) * radius, z = c.z + Math.sin(angle) * radius;
    const top = c.y + 6.6 + arm * .94 + .55 * Math.sin(angle);
    _bentWay[0].set(side * .34 * h, 1.48 * h, .2);
    _bentWay[1].set(side * (1.4 + arm * .62), 3.8 + arm * .68, c.z * .24);
    _bentWay[2].set(x * .6 - side * 1.55, top + 1.35, z * .68);
    _bentWay[3].set(x + side * .65, top, z + .76);
    _bentWay[4].set(x, c.y + .48, z);
    (slot.line ??= new BentLine()).set(_bentWay, 5, 0);
    slot.active = slot.bent = true;
    slot.landed = false;
    slot.age = 0;
    slot.life = SKY_RAIN.startup / .56;
    slot.scale = (arm === 0 ? (finish ? 2.75 : 1.68) : 1.34) * this.stormScaleMult;
    slot.colorHex = this.stormColorHex;
  }

  private spawnSquare(side: number, scale: number, life: number, end = false): void {
    const n = this.spawnCursor++, slot = this.fists[n % GATLING_FIST_POOL], h = this.stormHScale, d = Math.max(3.2, this.stormTargetDist), any = () => Math.random() - 0.5;
    const astray = !end && this.stormFan > 0 && n % 2 === 1, a = astray ? 2 * any() * this.stormFan : 0, far = astray ? Math.max(3.2, this.stormFar * Math.sqrt(0.18 + 0.82 * Math.random())) : d;
    const high = !end && n % 3 === 0, out = THREE.MathUtils.clamp(far * 0.21, 1.5, 3.8) * (0.8 + 0.5 * Math.random());
    _from.set(side * 0.34 * h, (1.48 + 0.2 * any()) * h, 0.2);
    _to.set(Math.sin(a) * far + (end ? 0 : 1.1 * any()), (end ? 1.35 : 1.3 + 0.7 * any()) * h, Math.cos(a) * far + (end ? 0 : 0.6 * any()));
    const count = squareWay(_bentWay, 0, _from, _to, end ? 3 : [3, 2, 4, 3][n & 3], side * out * (high ? 0.3 : 1), out * (high ? 1.2 : 0.15 + 0.45 * Math.random()));
    (slot.line ??= new BentLine()).set(_bentWay, count, 0);
    slot.active = slot.bent = true;
    slot.landed = false;
    slot.age = 0;
    slot.life = life;
    slot.scale = scale;
    slot.colorHex = this.stormColorHex;
  }

  /** One rubber arm of a plain barrage: it swings out wide and lands on the foe's chest. Boundman's come from his moving shoulders. */
  private spawnRubber(side: number, scale: number, life: number, end?: number): void {
    const kong = this.stormFormMode === 'boundman', shoulder = kong && this.hasLiveBoundmanShoulders ? (side > 0 ? this.liveRightShoulder : this.liveLeftShoulder) : null;
    const sequence = this.spawnCursor++;
    const slot = this.fists[sequence % GATLING_FIST_POOL], h = this.stormHScale;
    const [a, b] = _bentWay;
    if (shoulder) a.copy(shoulder);
    else a.set(side * (kong ? .6 : .3) * h, 1.42 * h, .18);
    // Fire a centred pair, then mirrored lanes. Two points keep the arm taut
    // regardless of camera pitch, target distance or the shoulder animation.
    const lane=end===undefined ? volleyLane(sequence) : 0;
    const angle=lane*(this.stormFan || .18);
    const far=this.stormFar || this.stormReach;
    const contact=this.aimedStorm ? this.stormReach : Math.min(this.stormReach,this.stormTargetDist+.5);
    const distance=lane ? far*(.93+.07*Math.cos(sequence*1.8)) : contact;
    const height=end===undefined ? .64*Math.sin(sequence*2.13) : 0;
    b.set(Math.sin(angle)*distance, (1.46+height)*h, Math.cos(angle)*distance);
    (slot.line ??= new BentLine()).set(_bentWay, 2);
    slot.active = slot.bent = true;
    slot.age = 0;
    slot.life = life;
    slot.scale = scale;
    slot.colorHex = this.stormColorHex;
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
    const isBoundmanStorm = this.stormFormMode === 'boundman';
    const isGear5Storm = this.stormFormMode === 'gear5';
    const shY = (isBoundmanStorm ? 1.56 : 1.48) * this.stormHScale;
    if (this.stormActive) {
      this.stormTimer += dt;
      if (this.stormPattern === 'sky_rain') {
        const spacing = (this.stormDuration - SKY_RAIN.startup) / SKY_RAIN.waves;
        while (this.rainWave < SKY_RAIN.waves && this.stormTimer >= this.rainWave * spacing) {
          for (let arm = 0; arm < SKY_RAIN.arms; arm++) this.spawnRain(this.rainWave, arm);
          this.rainWave++;
        }
        this.stormActive = this.stormTimer < this.stormDuration;
        anyAlive = this.stormActive;
      } else if (this.stormTimer >= this.stormDuration) {
        this.stormActive = false;
      } else {
        anyAlive = true;
        this.spawnAccumulator += dt;
        const isColossalStorm = this.stormFormMode === 'gear3';
        const isGiantStorm = isBoundmanStorm || (!this.aimedStorm && this.stormScaleMult >= 1.25);
        // Leave space for the finishing fist even at 30 fps (24 slots).
        const interval = this.stormPattern==='mamba_zigzag' ? .054 :
          this.stormPattern==='storm_spiral' ? .055 : isColossalStorm ? .064 :
          isBoundmanStorm ? .045 : this.stormFormMode==='gear2' ? .032 : .036;
        const perBurst = this.stormPattern==='mamba_zigzag' ? Math.max(2,this.stormHeads) :
          isColossalStorm || isGiantStorm ? 2 : 3;
        while (this.spawnAccumulator >= interval) {
          this.spawnAccumulator -= interval;
          if (this.stormPattern === 'mamba_zigzag') {
            for (let k = 0; k < perBurst; k++) this.spawnSquare(this.spawnCursor % 2 ? 1 : -1, 1.9 * this.stormScaleMult * (0.85 + 0.3 * Math.random()), 0.36);
          } else if (this.rubber) {
            for (let k = 0; k < perBurst; k++) this.spawnRubber(this.spawnCursor % 2 ? 1 : -1, this.rubberScale * (0.8 + 0.45 * Math.random()), (isBoundmanStorm ? .26 : .196) + .018 * Math.random());
          } else if (this.stormPattern === 'storm_spiral') {
            // Alabasta Gomu Gomu no Storm: ascending corkscrew helix erupting steeply upward (+40..+68 deg)!
            for (let k = 0; k < perBurst; k++) {
              const helixAngle = elapsed * 18.0 + (this.spawnCursor + k) * 0.95;
              const rOrigin = (0.22 + ((this.spawnCursor + k) % 3) * 0.07) * this.stormHScale;
              const ox = Math.cos(helixAngle) * rOrigin;
              const oy =
                (1.15 + (0.5 + 0.5 * Math.sin(helixAngle * 0.55 + k)) * 0.45) * this.stormHScale;
              const oz = 0.24 + Math.sin(helixAngle) * rOrigin * 0.65;

              const elevDeg = 40 + (0.5 + 0.5 * Math.cos(this.spawnCursor * 1.31 + k * 2.17)) * 28;
              const elevRad = THREE.MathUtils.degToRad(elevDeg);
              const azimRad = Math.sin(helixAngle) * THREE.MathUtils.degToRad(24);

              const dx = Math.cos(elevRad) * Math.sin(azimRad);
              const dy = Math.sin(elevRad);
              const dz = Math.cos(elevRad) * Math.cos(azimRad);

              const reach = this.stormReach * (0.88 + (k % 3) * 0.08);
              const scale = (0.96 + (k === 1 ? 0.12 : 0)) * this.stormScaleMult;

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
                isGiantStorm ? 0.17 : 0.145
              );
            }
          } else {
            for (let k = 0; k < perBurst; k++) {
              const n=this.spawnCursor, lane=volleyLane(n);
              const angle=lane*(this.stormFan || .25);
              const far=lane ? (this.stormFar || this.stormReach) : Math.min(this.stormReach,this.stormTargetDist);
              const ox=(n%2 ? 1 : -1)*.38*this.stormHScale, oy=shY, oz=.24;
              const x=Math.sin(angle)*far-ox, y=.39*Math.sin(n*2.13), z=Math.cos(angle)*far-oz;
              const reach=Math.max(.01,Math.hypot(x,y,z));
              const dx=x/reach, dy=y/reach, dz=z/reach;
              const scale=this.stormScaleMult*(lane ? .78 : .95);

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
                isColossalStorm ? 0.32 : this.aimedStorm ? .19 : isGiantStorm ? 0.16 : 0.135
              );

              // Gear 5 Dawn Gatling: periodic Conqueror Haki flash rings along the impact corridor!
              if (isGear5Storm && k === 0 && this.spawnCursor % 3 === 0) {
                this.spawnAirPop(
                  ox + dx * reach * 0.72,
                  oy + dy * reach * 0.72,
                  oz + dz * reach * 0.72,
                  dx,
                  dy,
                  dz,
                  1.95
                );
              }
            }
          }
        }
      }
    }

    this.snakes.begin(elapsed);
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
      if (armSegIdx >= GATLING_FIST_POOL * 3) return;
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

      if (f.bent && f.line) {
        // Quick off the shoulder, slower before each bend, quick again after it. The blow comes at `hit` of its life; then the
        // shoulder lets go and the arm runs into the fist, so that there are never more than a few of them.
        const line = f.line, legs = line.bends.length + 1, hard = this.stormPattern === 'mamba_zigzag' || this.stormPattern === 'sky_rain', hit = hard ? 0.56 : 0.5, go = Math.min(1, u / hit) * legs, leg = Math.min(legs - 1, Math.floor(go));
        const from = leg ? line.bends[leg - 1] : 0, to = leg < legs - 1 ? line.bends[leg] : line.length;
        const head = hard ? from + (to - from) * (1 - Math.pow(1 - (go - leg), 1.6)) : line.length * (1 - Math.pow(1 - Math.min(1, u / hit), 2.2)), tail = line.length * Math.pow(THREE.MathUtils.smoothstep(u, 0.48, 1), 1.3);
        const size = f.scale * Math.min(1, 0.6 + 3 * u) * (1 - THREE.MathUtils.smoothstep(u, 0.84, 1)), flat = 1 + 0.32 * Math.exp(-Math.pow((u - hit - 0.05) / 0.07, 2));
        line.at(head, _dummy.position);
        line.along(head, _segDir);
        if (hard) {
          this.snakes.forge(line, tail, head, 0.145 * size);
          _dummy.quaternion.copy(this.snakes.fist);
          _dummy.scale.setScalar(size * (1 + 0.6 * (flat - 1)));
          if (!f.landed && u >= hit) {
            f.landed = true;
            this.onLand?.(_dummy.position, _segDir, f.scale);
          }
        } else {
          this.snakes.lay(line, tail, head, (isBoundmanStorm ? 0.1 : 0.085) * size, 0, i * 2.1);
          _dummy.lookAt(_segDir.add(_dummy.position));
          _dummy.scale.set(size * flat, size * flat, size * (1.2 - (flat - 1)));
        }
        _dummy.updateMatrix();
        this.fistMesh.setMatrixAt(i, _dummy.matrix);
        this.fistMesh.setColorAt(i, _color.setHex(f.colorHex));
      } else {
        const balloon = this.stormFormMode === 'gear3';
        const ext = balloon
          ? THREE.MathUtils.smootherstep(u, 0, .49) * (1 - THREE.MathUtils.smootherstep(u, .57, 1))
          : u < .55 ? 1 - Math.pow(1 - u / .55, 3) : Math.max(0, 1 - (u - .55) / .45);
        const dist = f.reach * ext;

        const fx = f.originX + f.dirX * dist;
        const fy = f.originY + f.dirY * dist;
        const fz = f.originZ + f.dirZ * dist;

        _dummy.position.set(fx, fy, fz);
        _pt.set(fx + f.dirX, fy + f.dirY, fz + f.dirZ);
        _dummy.lookAt(_pt);
        const compression = balloon ? Math.exp(-Math.pow((u - .53) / .115, 2)) : 0;
        const inflate = balloon ? .18 + 1.17 * Math.sqrt(ext) : 1;
        const impactPeak = balloon ? inflate * (1 + .26 * compression) : u > .4 && u < .72 ? 1.14 : 1;
        _dummy.scale.set(
          f.scale * impactPeak,
          f.scale * impactPeak,
          f.scale * (balloon ? inflate * (1.08 - .33 * compression) : 1.04 + (1 - Math.abs(u - .45)) * .12)
        );
        _dummy.updateMatrix();
        this.fistMesh.setMatrixAt(i, _dummy.matrix);
        this.fistMesh.setColorAt(i, _color.setHex(f.colorHex));

        pushArmSegment(
          f.originX,
          f.originY,
          f.originZ,
          fx,
          fy,
          fz,
          isBoundmanStorm
            ? Math.min(0.62, 0.068 * 2.4 * f.scale)
            : this.stormScaleMult >= 3.2
              ? Math.min(0.42, 0.095 * f.scale) * (balloon ? .49 + .51 * ext : 1)
              : (this.aimedStorm ? .087 : .068) * f.scale,
          f.colorHex
        );
      }
    }

    this.snakes.end();
    // Only fully extended fists carry forks. Reuse the exact hand matrices
    // so the lightning follows the contact even on a tilted or scaled rig.
    let charged=0;
    if(isGear5Storm){
      for(let i=0;i<GATLING_FIST_POOL && charged<this.arcs.instanceMatrix.count;i++){
        const f=this.fists[i];
        if(!f.active || f.age < .31*f.life || f.age > .69*f.life) continue;
        this.fistMesh.getMatrixAt(i,_boltMat4);
        this.arcs.setMatrixAt(charged++,_boltMat4);
      }
    }
    this.arcs.visible=charged>0;
    this.arcs.count=charged;
    if(charged)this.arcs.instanceMatrix.needsUpdate=true;
    for (let sIdx = armSegIdx; sIdx < GATLING_FIST_POOL * 3; sIdx++) {
      this.armSegMesh.setMatrixAt(sIdx, _zeroMatrix);
    }

    // Gear 5 Dawn Gatling: Pooled 3D Red-Black Conqueror's Haki Lightning Bolts crackling along
    // active stretching white Nika arms AND radiating from the impact barrage front! (0 GC!)
    if (isGear5Storm && anyAlive) {
      const step = Math.floor(elapsed * 13);
      let g5InstIdx = 0;
      let activeBoltCount = 0;

      // 1. Snap up to 6 jagged Haoshoku bolts directly along active Gatling rubber arms!
      for (let i = 0; i < GATLING_FIST_POOL && activeBoltCount < 6; i++) {
        const f = this.fists[(i + step * 3) % GATLING_FIST_POOL];
        if (!f.active) continue;
        // Read the actual fist transform, including the retracting rubber arms.
        const m=this.fistMesh.instanceMatrix.array, offset=((i+step*3)%GATLING_FIST_POOL)*16;
        _boltEnd.set(m[offset+12],m[offset+13],m[offset+14]);
        if (f.bent && f.line) {
          const tail=f.line.length*Math.pow(THREE.MathUtils.smoothstep(f.age/f.life,.48,1),1.3);
          f.line.at(tail,_boltStart);
        } else _boltStart.set(f.originX,f.originY,f.originZ);
        if (_boltStart.distanceToSquared(_boltEnd)<.65*.65) continue;
        const seed = step * 19.3 + activeBoltCount * 29.7;
        fillJaggedHaoshokuLine(
          _boltPts,
          GATLING_G5_SEGS_PER_BOLT,
          _boltStart,
          _boltEnd,
          0.34 * Math.max(0.9, f.scale * 0.72),
          seed
        );
        g5InstIdx = writeElasticHaoshokuPolyline(
          this.g5BoltOuterMesh,
          this.g5BoltCoreMesh,
          g5InstIdx,
          GATLING_G5_MAX_INSTANCES,
          _boltPts,
          GATLING_G5_SEGS_PER_BOLT,
          0.034 * Math.min(1.5, 0.8 + f.scale * 0.3),
          0.113 * Math.min(1.5, 0.8 + f.scale * 0.3),
          (activeBoltCount + step) % 2 === 0 ? 0xff1e3c : 0xef4444
        );
        activeBoltCount++;
      }

      // 2. Remaining 4 bolts flare outward as crackling red-black tendrils at the barrage impact zone!
      for (let k = 0; k < 4 && activeBoltCount < GATLING_G5_BOLT_COUNT; k++) {
        const seed = step * 23.1 + k * 41.3;
        const ang = (k / 4) * Math.PI * 2 + step * 0.85 + haoshokuHash(seed) * 0.55;
        const zCenter = Math.max(1.8, this.stormReach * (0.62 + Math.abs(haoshokuHash(seed + 1.4)) * 0.34));
        const rLen = (1.35 + Math.abs(haoshokuHash(seed + 2.8)) * 1.25) * this.stormHScale;
        _boltStart.set(
          haoshokuHash(seed + 3.2) * 0.55,
          shY + haoshokuHash(seed + 4.6) * 0.45,
          zCenter
        );
        _boltEnd.set(
          _boltStart.x + Math.cos(ang) * rLen,
          Math.max(0.25, _boltStart.y + Math.sin(ang) * rLen),
          zCenter + haoshokuHash(seed + 5.9) * 1.2
        );
        fillJaggedHaoshokuLine(
          _boltPts,
          GATLING_G5_SEGS_PER_BOLT,
          _boltStart,
          _boltEnd,
          0.36 * this.stormHScale,
          seed
        );
        g5InstIdx = writeElasticHaoshokuPolyline(
          this.g5BoltOuterMesh,
          this.g5BoltCoreMesh,
          g5InstIdx,
          GATLING_G5_MAX_INSTANCES,
          _boltPts,
          GATLING_G5_SEGS_PER_BOLT,
          0.045 * this.stormHScale,
          0.135 * this.stormHScale,
          k % 2 === 0 ? 0xff1e3c : 0xef4444
        );
        activeBoltCount++;
      }

      this.g5BoltOuterMesh.count = g5InstIdx;
      this.g5BoltCoreMesh.count = g5InstIdx;
      this.g5BoltOuterMesh.visible = g5InstIdx > 0;
      this.g5BoltCoreMesh.visible = g5InstIdx > 0;
      this.g5BoltOuterMesh.instanceMatrix.needsUpdate = true;
      this.g5BoltCoreMesh.instanceMatrix.needsUpdate = true;
      if (this.g5BoltOuterMesh.instanceColor) this.g5BoltOuterMesh.instanceColor.needsUpdate = true;
      if (this.g5BoltCoreMesh.instanceColor) this.g5BoltCoreMesh.instanceColor.needsUpdate = true;
    } else if (this.g5BoltOuterMesh.visible || this.g5BoltCoreMesh.visible) {
      this.g5BoltOuterMesh.count = 0;
      this.g5BoltCoreMesh.count = 0;
      this.g5BoltOuterMesh.visible = false;
      this.g5BoltCoreMesh.visible = false;
    }

    for (let i = 0; i < GATLING_AIRPOP_POOL; i++) {
      const pop = this.airPops[i];
      if (!pop.active) {
        this.airPopWhiteMesh.setMatrixAt(i, _zeroMatrix);
        this.airPopCrimsonMesh.setMatrixAt(i, _zeroMatrix);
        continue;
      }
      pop.age += dt;
      if (pop.age >= pop.life) {
        pop.active = false;
        this.airPopWhiteMesh.setMatrixAt(i, _zeroMatrix);
        this.airPopCrimsonMesh.setMatrixAt(i, _zeroMatrix);
        continue;
      }
      anyAlive = true;
      const u = pop.age / pop.life;
      const easeOut = 1 - Math.pow(1 - u, 3);
      const scale = THREE.MathUtils.lerp(0.2, pop.maxScale, easeOut);
      const fadeWhite = Math.pow(1 - u, 1.35);
      const fadeCrimson = Math.pow(1 - u, 1.75);

      _dummy.position.set(pop.x, pop.y, pop.z);
      _pt.set(pop.x + pop.dirX, pop.y + pop.dirY, pop.z + pop.dirZ);
      _dummy.lookAt(_pt);
      _dummy.scale.setScalar(scale);
      _dummy.updateMatrix();
      this.airPopWhiteMesh.setMatrixAt(i, _dummy.matrix);
      this.airPopWhiteMesh.setColorAt(i, _color.setHex(0xffffff).multiplyScalar(fadeWhite));

      _dummy.scale.setScalar(scale * 1.18);
      _dummy.updateMatrix();
      this.airPopCrimsonMesh.setMatrixAt(i, _dummy.matrix);
      this.airPopCrimsonMesh.setColorAt(
        i,
        _color.setHex(isBoundmanStorm ? 0xdc2626 : isGear5Storm ? 0xff1e3c : 0xff1e42).multiplyScalar(fadeCrimson)
      );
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
      _dummy.scale.set(
        tr.scale * fade * 0.85,
        tr.scale * fade * 0.85,
        tr.len * (0.7 + fade * 0.5)
      );
      _dummy.updateMatrix();
      this.trailMesh.setMatrixAt(i, _dummy.matrix);
      this.trailMesh.setColorAt(i, _color.setHex(tr.colorHex));
    }

    for (let i = 0; i < GATLING_SPEEDLINE_POOL; i++) {
      if (!this.stormActive || this.stormPattern === 'mamba_zigzag') {
        this.speedLineMesh.setMatrixAt(i, _zeroMatrix);
        continue;
      }
      const phase = (elapsed * 16 + i * 0.37) % 1;
      if (this.stormPattern === 'sky_rain') {
        const ang = (i / GATLING_SPEEDLINE_POOL) * Math.PI * 2 + elapsed * 3;
        const rSpread = 0.6 + (i % 5) * 0.45;
        const x = Math.cos(ang) * rSpread;
        const z = this.stormTargetDist + Math.sin(ang) * rSpread * 0.8;
        const y = 8.6 - phase * 8.2;
        _dummy.position.set(x, y, z);
        _pt.set(0, shY, this.stormTargetDist);
        _dummy.lookAt(_pt);
        const pulse = Math.sin(phase * Math.PI);
        _dummy.scale.set(0.9, 0.9, (0.85 + (i % 3) * 0.35) * pulse);
        _dummy.updateMatrix();
        this.speedLineMesh.setMatrixAt(i, _dummy.matrix);
        this.speedLineMesh.setColorAt(
          i,
          _color.setHex(i % 2 === 0 ? 0xf43f5e : 0xffffff)
        );
      } else if (this.stormPattern === 'storm_spiral') {
        const ang =
          (i / GATLING_SPEEDLINE_POOL) * Math.PI * 2 + elapsed * 14 + phase * Math.PI * 2.5;
        const rHelix = 0.28 + (i % 4) * 0.16 + phase * 0.75;
        const y = 1.15 * this.stormHScale + phase * (this.stormReach * 0.78);
        const z = 0.24 + phase * (this.stormReach * 0.52);
        _dummy.position.set(Math.cos(ang) * rHelix, y, z + Math.sin(ang) * rHelix * 0.35);
        _pt.set(
          Math.cos(ang + 0.35) * (rHelix + 0.18),
          y + 1.8,
          z + 1.1 + Math.sin(ang + 0.35) * rHelix * 0.35
        );
        _dummy.lookAt(_pt);
        const pulse = Math.sin(phase * Math.PI);
        _dummy.scale.set(0.75, 0.75, (0.75 + (i % 3) * 0.32) * pulse);
        _dummy.updateMatrix();
        this.speedLineMesh.setMatrixAt(i, _dummy.matrix);
        this.speedLineMesh.setColorAt(
          i,
          _color.setHex(i % 3 === 0 ? this.stormTrailHex : 0xffffff)
        );
      } else {
        const ang = (i / GATLING_SPEEDLINE_POOL) * Math.PI * 2 + elapsed * 5;
        const rCone = 0.18 + (i % 4) * 0.14 + phase * 0.45;
        const z = 0.45 + phase * (this.stormReach * 0.92);
        _dummy.position.set(Math.cos(ang) * rCone, shY + Math.sin(ang) * rCone * 0.72, z);
        _pt.set(_dummy.position.x * 1.08, _dummy.position.y, z + 2.0);
        _dummy.lookAt(_pt);
        const pulse = Math.sin(phase * Math.PI);
        _dummy.scale.set(0.72, 0.72, (0.7 + (i % 3) * 0.35) * pulse);
        _dummy.updateMatrix();
        this.speedLineMesh.setMatrixAt(i, _dummy.matrix);
        this.speedLineMesh.setColorAt(
          i,
          _color.setHex(
            this.stormFlaming && i % 3 === 0
              ? 0xfde047
              : i % 3 === 0
                ? this.stormTrailHex
                : 0xffffff
          )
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
    this.airPopWhiteMesh.instanceMatrix.needsUpdate = true;
    if (this.airPopWhiteMesh.instanceColor) this.airPopWhiteMesh.instanceColor.needsUpdate = true;
    this.airPopCrimsonMesh.instanceMatrix.needsUpdate = true;
    if (this.airPopCrimsonMesh.instanceColor) {
      this.airPopCrimsonMesh.instanceColor.needsUpdate = true;
    }

    if (!anyAlive && !this.stormActive) {
      this.group.visible = false;
    }
  }

  public dispose(): void {
    this.clearAll();
    this.balloonSleeve?.dispose();
    this.arcs.dispose();
    this.arcs.material.dispose();
    this.snakes.dispose();
    this.armSegGeo.dispose();
    this.airPopWhiteGeo.dispose();
    this.airPopCrimsonGeo.dispose();
    this.fistMat.dispose();
    this.armSegMat.dispose();
    if (this.ownsBoundmanMat) {
      this.boundmanHakiMat.dispose();
    }
    this.trailMat.dispose();
    this.speedLineMat.dispose();
    this.airPopWhiteMat.dispose();
    this.airPopCrimsonMat.dispose();
    this.g5BoltOuterMat.dispose();
    this.g5BoltCoreMat.dispose();
  }
}

interface BoundmanLiveRigCache {
  avatarRoot: THREE.Object3D | null;
  skeletonUuid: string | null;
  rClavicle: THREE.Bone | null;
  rUpperArm: THREE.Bone | null;
  rForearm: THREE.Bone | null;
  rForeSup: THREE.Bone | null;
  rHand: THREE.Bone | null;
  lClavicle: THREE.Bone | null;
  lUpperArm: THREE.Bone | null;
  lForearm: THREE.Bone | null;
  lForeSup: THREE.Bone | null;
  lHand: THREE.Bone | null;
  rHip: THREE.Bone | null;
  lHip: THREE.Bone | null;
  rForearmMeshes: THREE.SkinnedMesh[];
  lForearmMeshes: THREE.SkinnedMesh[];
}

/**
 * Orchestrates ALL 6 of Luffy's Distinct Elastic Limb Form Profiles:
 * 1. Base (`base`): warm skin rubber + subtle wind ring
 * 2. Gear 2 (`gear2`): flushed glossy crimson-pink Jet stretch + orange Red Hawk flame ONLY when flaming
 * 3. Gear 3 (`gear3`): Bone-Balloon 4.2x-5.5x forearm inflation + mouth air-puff ring
 * 4. Gear 4 Boundman (`boundman`): live-bone synchronized colossal muscular crimson-black Haki + deep forearm spring-compression
 * 5. Gear 4 Snakeman (`snakeman`): true `SnakemanBendingArm` with 2-4 sharp 60°-110° ricochet elbows,
 *    +25% speed/bend, King Cobra spiral coil, and pooled crisp white `AirPopRing` shockwaves!
 * 6. Gear 5 (`gear5`): crimson-edged armoured arm, cartoon squash-and-stretch, and crackling
 *    `#ff1e3c` + `#070309` 6-bolt Conqueror's Haki lightning + spiky halo (Haki obsidian ONLY for Bajrang Gun!).
 */
export class ElasticLimbController {
  public readonly group = new THREE.Group();
  public readonly gatlingPool: GatlingStormPool;

  private readonly rig: FighterRig;
  private readonly primaryTube: DynamicElasticTube;
  private readonly secondaryTube: DynamicElasticTube;
  private readonly snakemanArm: SnakemanBendingArm;
  private readonly snakemanTwinArm: SnakemanBendingArm;
  private readonly mouthBlowRing: THREE.Mesh;
  private readonly mouthBlowGeo: THREE.TorusGeometry;
  private readonly mouthBlowMat: THREE.MeshBasicMaterial;

  private readonly skinMat: THREE.Material;
  private readonly gear2Mat: THREE.Material;
  private readonly redRocHaki = new THREE.ShaderMaterial({
    uniforms: { clock: {value:0} },
    vertexShader: `
      varying vec3 n,eye,local;
      void main(){
        vec4 pos=modelViewMatrix*vec4(position,1.);
        n=normalMatrix*normal;
        eye=-pos.xyz;
        local=position;
        gl_Position=projectionMatrix*pos;
      }`,
    fragmentShader: `
      varying vec3 n,eye,local;
      uniform float clock;
      void main(){
        vec3 N=normalize(n),V=normalize(eye);
        float rim=pow(1.-clamp(dot(N,V),0.,1.),2.);
        float wave=sin(local.z*43.-clock*16.+local.x*9.+sin(local.y*34.));
        float glow=.5+.5*wave;
        float spec=pow(max(0.,dot(N,normalize(vec3(-.42,.68,.65)))),18.);
        vec3 c=vec3(.033,.001,.004)+vec3(.19,.001,.002)*glow*glow;
        c+=vec3(1.,.014,.003)*rim*(1.1+.8*glow);
        c+=vec3(1.,.36,.08)*smoothstep(.72,.96,rim)+vec3(1.,.69,.42)*spec;
        gl_FragColor=vec4(c,1.);
        #include <colorspace_fragment>
      }`
  });
  private readonly gear3HakiMat: THREE.MeshStandardMaterial;
  private readonly hakiObsidianMat: THREE.Material;
  private readonly boundmanHakiMat: THREE.MeshStandardMaterial;
  private readonly snakemanHakiMat: THREE.Material;
  private readonly royalHakiMat: THREE.Material;

  private activeOpts: ElasticStretchOptions | null = null;
  private activeMode: LuffyFormMode = 'base';
  private activeHScale = 1.04;
  private useSnakemanBending = false;
  private timer = 0;
  /** Seconds a giant fist is on its way to the place it was aimed at, see `flightOf`. 0: the old snap. */
  private flight = 0;

  // Cached live-bone resolver & double-arm suppression state for Gear 4 Boundman GLB synchronization
  private readonly boundmanCache: BoundmanLiveRigCache = {
    avatarRoot: null,
    skeletonUuid: null,
    rClavicle: null,
    rUpperArm: null,
    rForearm: null,
    rForeSup: null,
    rHand: null,
    lClavicle: null,
    lUpperArm: null,
    lForearm: null,
    lForeSup: null,
    lHand: null,
    rHip: null,
    lHip: null,
    rForearmMeshes: [],
    lForearmMeshes: [],
  };
  private readonly hiddenBoundmanMeshes: THREE.SkinnedMesh[] = [];
  private readonly collapsedBoundmanBones: THREE.Bone[] = [];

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

    this.skinMat = inked(new THREE.MeshStandardMaterial({ color: 0xeeb890 }), 'skin');

    this.gear2Mat = inked(new THREE.MeshStandardMaterial({ color: 0xff9aa2 }), 'flush');

    // Glossy Obsidian-Crimson Busoshoku Haki Armor for Gear 3 Bone-Balloon, Gear 4 Boundman, & Bajrang Gun!
    this.gear3HakiMat = inked(new THREE.MeshStandardMaterial({
      color: 0x0d0410,
      roughness: 0.14,
      metalness: 0.90,
      envMapIntensity: 1.95,
      emissive: new THREE.Color(0x881337),
      emissiveIntensity: 0.34,
    }), 'armour', true);

    this.hakiObsidianMat = inked(new THREE.MeshStandardMaterial({
      color: 0x16051a,
      roughness: 0.14,
      metalness: 0.88,
      envMapIntensity: 1.65,
      emissive: new THREE.Color(0xbe123c),
      emissiveIntensity: 0.58,
    }), 'armour', true);

    // Dedicated Dressrosa/Wano pitch-black glossy Busoshoku Haki with subtle deep crimson sheen for Gear 4 Boundman!
    this.boundmanHakiMat = inked(new THREE.MeshStandardMaterial({
      color: 0x09040b,
      roughness: 0.13,
      metalness: 0.92,
      envMapIntensity: 2.05,
      emissive: new THREE.Color(0x9f1239),
      emissiveIntensity: 0.24,
    }), 'armour', true);

    this.gatlingPool = new GatlingStormPool(this.boundmanHakiMat);

    // Dedicated Glossy Snakeman Obsidian-Crimson Metallic Busoshoku Haki Material!
    this.snakemanHakiMat = inked(new THREE.MeshStandardMaterial({
      color: 0x0b0509,
      emissive: new THREE.Color(0x7f0a22),
      emissiveIntensity: 0.24,
      metalness: 0.90,
      roughness: 0.16,
      envMapIntensity: 1.95,
    }), 'mamba', true);

    this.royalHakiMat = inked(new THREE.MeshStandardMaterial({color:0x10040a}), 'royalArmour', true);

    this.primaryTube = new DynamicElasticTube(this.skinMat);
    this.secondaryTube = new DynamicElasticTube(this.skinMat);
    this.snakemanArm = new SnakemanBendingArm(this.snakemanHakiMat);
    this.snakemanTwinArm = new SnakemanBendingArm(this.snakemanHakiMat);

    // Visible pressurized white air-puff ring when Luffy bites his thumb & blows Bone Balloon!
    this.mouthBlowGeo = new THREE.TorusGeometry(0.16, 0.04, 8, 16);
    this.mouthBlowMat = new THREE.MeshBasicMaterial({
      color: 0xf8fafc,
      transparent: true,
      opacity: 0.85,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    this.mouthBlowRing = new THREE.Mesh(this.mouthBlowGeo, this.mouthBlowMat);
    this.mouthBlowRing.visible = false;

    this.group.add(this.primaryTube.group);
    this.group.add(this.secondaryTube.group);
    this.group.add(this.snakemanArm.group);
    this.group.add(this.snakemanTwinArm.group);
    this.group.add(this.mouthBlowRing);
    this.group.add(this.gatlingPool.group);
    // Attach onto rig.root so Luffy's rubber fists, Bone-Balloon, Snakeman Python & Gatling stay visible over GLB/VRM models!
    this.group.userData.noGhost = true;
    this.rig.root.add(this.group);
  }

  public get isStretching(): boolean {
    return this.activeOpts !== null;
  }

  public get strikeTip(): THREE.Object3D | undefined {
    if (!this.activeOpts || !this.group.visible) return;
    if (this.useSnakemanBending && this.snakemanArm.fistGroup.visible) return this.snakemanArm.fistGroup;
    if (this.primaryTube.group.visible && this.primaryTube.fistGroup.visible) return this.primaryTube.fistGroup;
  }

  public triggerStretch(opts: ElasticStretchOptions, formTier: number): void {
    this.restoreRigLimbs();
    this.snakemanArm.hideAll();
    this.snakemanTwinArm.hideAll();
    this.mouthBlowRing.visible = false;


    // 1. Resolve strict 6-form mode (100% backward-compatible with numeric formTier!)
    const mode: LuffyFormMode =
      opts.formMode ??
      (opts.kingCobraCoil || (opts.snakemanBends ?? 0) >= 2
        ? 'snakeman'
        : formTier === 4
          ? 'gear5'
          : formTier === 3
            ? 'boundman'
            : formTier === 2
              ? 'gear3'
              : formTier === 1
                ? 'gear2'
                : 'base');
    this.activeMode = mode;
    // An arm needs time to get there, a heavy fist to come down: they set out sooner and arrive on the frame that hurts.
    const flight = flightOf(opts), early = flight || snapOf(opts, mode);
    if (early) opts = { ...opts, startupSec: opts.startupSec - early, activeSec: opts.activeSec + early };
    this.flight = flight;
    this.activeOpts = early ? opts : (opts = { ...opts });
    this.fullReach = opts.reach;
    this.timer = 0;

    // 2. Sync anchor origin scaling to the real rendered height of the current Luffy GLB!
    const hScale = THREE.MathUtils.clamp((opts.renderedHeight ?? 2.35) / 2.25, 0.92, 1.78);
    this.activeHScale = hScale;

    const isFoot =
      opts.limb === 'rightLeg' || opts.limb === 'leftLeg' || opts.limb === 'bothLegs';
    const giant = opts.giantScale ?? 1.0;
    const sideSign = opts.limb === 'leftArm' || opts.limb === 'leftLeg' ? -1 : 1;

    // 3. Strictly separate material assignments per form (ZERO Gear 2 bleed / ZERO wrong black fist on G5 M1!)
    let armTubeMat: THREE.Material;
    let tipMat: THREE.Material;

    switch (mode) {
      case 'gear5': {
        armTubeMat = this.royalHakiMat;
        tipMat = this.royalHakiMat;
        break;
      }
      case 'snakeman': {
        armTubeMat = this.snakemanHakiMat;
        tipMat = this.snakemanHakiMat;
        break;
      }
      case 'boundman': {
        // Pitch-black glossy Busoshoku Haki with subtle deep crimson sheen on BOTH arm and colossal clenched fist!
        armTubeMat = this.boundmanHakiMat;
        tipMat = this.boundmanHakiMat;
        break;
      }
      case 'gear3': {
        const g3Mat = opts.hakiCoated ? this.gear3HakiMat : this.skinMat;
        armTubeMat = opts.redRoc || opts.grizzlyMagnum ? this.skinMat : g3Mat;
        tipMat = opts.redRoc ? this.redRocHaki : g3Mat;
        break;
      }
      case 'gear2': {
        // Flushed glossy crimson-pink on arm + fist (Haki fist only when explicitly coated, e.g. Red Hawk)
        armTubeMat = this.gear2Mat;
        tipMat = opts.hakiCoated === true ? this.hakiObsidianMat : this.gear2Mat;
        break;
      }
      case 'base':
      default: {
        // Warm skinMat on arm + fist (Haki fist only when explicitly coated)
        armTubeMat = this.skinMat;
        tipMat = opts.hakiCoated === true ? this.hakiObsidianMat : this.skinMat;
        break;
      }
    }

    this.primaryTube.configureLimbVisual(armTubeMat, tipMat, isFoot, opts.redRoc);
    this.secondaryTube.configureLimbVisual(armTubeMat, tipMat, isFoot, opts.redRoc);

    // 4. Activate true SnakemanBendingArm for Snakeman / multi-bend Python / King Cobra!
    this.useSnakemanBending =
      !isFoot &&
      !opts.spin360 &&
      !opts.verticalAxeSlam &&
      (mode === 'snakeman' || (opts.snakemanBends ?? 0) >= 2 || Boolean(opts.kingCobraCoil));

    if (this.useSnakemanBending) {
      if (opts.limb === 'bothArms') {
        this.snakemanArm.prepare(opts, hScale, 1);
        this.snakemanTwinArm.prepare(opts, hScale, -1);
      } else {
        this.snakemanArm.prepare(opts, hScale, sideSign);
        this.snakemanTwinArm.hideAll();
      }
      this.primaryTube.group.visible = false;
      this.secondaryTube.group.visible = false;
    } else {
      this.snakemanTwinArm.hideAll();
      this.primaryTube.group.visible = true;
      this.secondaryTube.group.visible = opts.limb === 'bothArms' || opts.limb === 'bothLegs';
    }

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
    } else if (opts.limb === 'bothLegs') {
      this.rig.rightHip.visible = false;
      this.rig.leftHip.visible = false;
    }
  }

  public cancelAll(): void {
    this.activeOpts = null;
    this.useSnakemanBending = false;
    this.primaryTube.group.visible = false;
    this.secondaryTube.group.visible = false;
    this.snakemanArm.hideAll();
    this.snakemanTwinArm.hideAll();
    this.mouthBlowRing.visible = false;
    this.gatlingPool.clearAll();
    this.restoreRigLimbs();
  }

  private restoreRigLimbs(): void {
    this.rig.rightShoulder.visible = true;
    this.rig.leftShoulder.visible = true;
    this.rig.rightHip.visible = true;
    this.rig.leftHip.visible = true;
    this.restoreHiddenBoundmanLimbs();
  }

  /**
   * Immediately restores any hidden Boundman forearm/hand SkinnedMeshes or collapsed bones
   * back to visible & scale (1, 1, 1) so GLB arms can NEVER get stuck tiny or invisible!
   */
  private restoreHiddenBoundmanLimbs(): void {
    if (this.hiddenBoundmanMeshes.length > 0) {
      for (let i = 0; i < this.hiddenBoundmanMeshes.length; i++) {
        this.hiddenBoundmanMeshes[i].visible = true;
      }
      this.hiddenBoundmanMeshes.length = 0;
    }
    if (this.collapsedBoundmanBones.length > 0) {
      for (let i = 0; i < this.collapsedBoundmanBones.length; i++) {
        const bone = this.collapsedBoundmanBones[i];
        bone.scale.set(1, 1, 1);
        bone.updateMatrixWorld(true);
      }
      this.collapsedBoundmanBones.length = 0;
    }
  }

  /**
   * Cached zero-GC live-bone resolver for Boundman (`luffy_gear4_boundman.glb` and compatible GLBs).
   * Inspects `this.rig.root` once per loaded avatar/skeleton to resolve exact shoulder, upper-arm,
   * forearm/elbow, supinator, palm, hip bones AND separate forearm/hand SkinnedMeshes!
   */
  private resolveLiveBoundmanRig(): BoundmanLiveRigCache | null {
    let avatarRoot: THREE.Object3D | null = null;
    let firstSkinned: THREE.SkinnedMesh | null = null;

    const children = this.rig.root.children;
    for (let i = 0; i < children.length; i++) {
      const child = children[i];
      if (
        !child.visible ||
        child === this.group ||
        child === this.rig.bodyPivot ||
        child === this.rig.contactShadow ||
        child === this.rig.auraLight
      ) {
        continue;
      }
      let found: THREE.SkinnedMesh | null = null;
      child.traverse((obj) => {
        if (!found && (obj as THREE.SkinnedMesh).isSkinnedMesh && (obj as THREE.SkinnedMesh).skeleton) {
          found = obj as THREE.SkinnedMesh;
        }
      });
      if (found) {
        avatarRoot = child;
        firstSkinned = found;
        break;
      }
    }

    if (!avatarRoot || !firstSkinned) {
      if (this.boundmanCache.avatarRoot !== null) {
        this.restoreHiddenBoundmanLimbs();
        this.boundmanCache.avatarRoot = null;
        this.boundmanCache.skeletonUuid = null;
      }
      return null;
    }

    const skelUuid = (firstSkinned as THREE.SkinnedMesh).skeleton.uuid;
    if (
      this.boundmanCache.avatarRoot === avatarRoot &&
      this.boundmanCache.skeletonUuid === skelUuid
    ) {
      return this.boundmanCache;
    }

    // New avatar or form swap detected — restore previous avatar before re-caching!
    this.restoreHiddenBoundmanLimbs();
    const cache = this.boundmanCache;
    cache.avatarRoot = avatarRoot;
    cache.skeletonUuid = skelUuid;
    cache.rClavicle = null;
    cache.rUpperArm = null;
    cache.rForearm = null;
    cache.rForeSup = null;
    cache.rHand = null;
    cache.lClavicle = null;
    cache.lUpperArm = null;
    cache.lForearm = null;
    cache.lForeSup = null;
    cache.lHand = null;
    cache.rHip = null;
    cache.lHip = null;
    cache.rForearmMeshes.length = 0;
    cache.lForearmMeshes.length = 0;

    const skinnedMeshes: THREE.SkinnedMesh[] = [];
    const seenBones = new Set<THREE.Bone>();
    avatarRoot.traverse((obj) => {
      if ((obj as THREE.SkinnedMesh).isSkinnedMesh) {
        const sm = obj as THREE.SkinnedMesh;
        if (sm.skeleton && sm.skeleton.bones.length > 0) {
          skinnedMeshes.push(sm);
          for (let b = 0; b < sm.skeleton.bones.length; b++) {
            seenBones.add(sm.skeleton.bones[b]);
          }
        }
      }
    });

    // Pass 1: Exact `luffy_gear4_boundman.glb` bone names (highest priority, zero ambiguity!)
    seenBones.forEach((bone) => {
      const low = bone.name.toLowerCase();
      if (low === 'rarm_clavicle_032' || low.startsWith('rarm_clavicle')) cache.rClavicle = bone;
      else if (low === 'rarm_upper_038' || low.startsWith('rarm_upper')) cache.rUpperArm = bone;
      else if (low === 'rarm_fore_040' || low.startsWith('rarm_fore')) cache.rForearm = bone;
      else if (low === 'rhand_fore_sup_041' || low.startsWith('rhand_fore_sup')) cache.rForeSup = bone;
      else if (low === 'rhand_palm_042' || low.startsWith('rhand_palm')) cache.rHand = bone;
      else if (low === 'larm_clavicle_019' || low.startsWith('larm_clavicle')) cache.lClavicle = bone;
      else if (low === 'larm_upper_025' || low.startsWith('larm_upper')) cache.lUpperArm = bone;
      else if (low === 'larm_fore_027' || low.startsWith('larm_fore')) cache.lForearm = bone;
      else if (low === 'lhand_fore_sup_028' || low.startsWith('lhand_fore_sup')) cache.lForeSup = bone;
      else if (low === 'lhand_palm_029' || low.startsWith('lhand_palm')) cache.lHand = bone;
      else if (low === 'rleg_thigh_047' || low.startsWith('rleg_thigh')) cache.rHip = bone;
      else if (low === 'lleg_thigh_043' || low.startsWith('lleg_thigh')) cache.lHip = bone;
    });

    // Pass 2: Generic humanoid regex fallback if a custom Boundman GLB uses Mixamo/VRM naming
    seenBones.forEach((bone) => {
      const n = bone.name.toLowerCase();
      if (/huge|shrink|smoke|jacket|helper/.test(n)) return;
      if (
        !cache.rUpperArm &&
        !/forearm|lower|clavicle|elbow|hand|wrist/.test(n) &&
        (/(right|r)[_.]?(upper[_.]?arm|arm|shoulder_joint)/.test(n) ||
          /(upper[_.]?arm|arm)[_.]r($|_)/.test(n))
      ) {
        cache.rUpperArm = bone;
      } else if (
        !cache.lUpperArm &&
        !/forearm|lower|clavicle|elbow|hand|wrist/.test(n) &&
        (/(left|l)[_.]?(upper[_.]?arm|arm|shoulder_joint)/.test(n) ||
          /(upper[_.]?arm|arm)[_.]l($|_)/.test(n))
      ) {
        cache.lUpperArm = bone;
      } else if (
        !cache.rForearm &&
        !/supinator|fore_sup/.test(n) &&
        (/(right|r)[_.]?(forearm|lower[_.]?arm|elbow)/.test(n) ||
          /(forearm|lower[_.]?arm|elbow)[_.]r($|_)/.test(n))
      ) {
        cache.rForearm = bone;
      } else if (
        !cache.lForearm &&
        !/supinator|fore_sup/.test(n) &&
        (/(left|l)[_.]?(forearm|lower[_.]?arm|elbow)/.test(n) ||
          /(forearm|lower[_.]?arm|elbow)[_.]l($|_)/.test(n))
      ) {
        cache.lForearm = bone;
      } else if (
        !cache.rHand &&
        (/(right|r)[_.]?(hand|palm|wrist)/.test(n) || /(hand|palm|wrist)[_.]r($|_)/.test(n))
      ) {
        cache.rHand = bone;
      } else if (
        !cache.lHand &&
        (/(left|l)[_.]?(hand|palm|wrist)/.test(n) || /(hand|palm|wrist)[_.]l($|_)/.test(n))
      ) {
        cache.lHand = bone;
      }
    });

    // Classify dedicated forearm & hand SkinnedMeshes once via sampled vertex skin weights!
    // On `luffy_gear4_boundman.glb`, `r_forearm` (79.4%) + `r_hand_close` (100%) and `l_forearm` + `l_hand_close`
    // are separate SkinnedMeshes, while `r_upper_arm`/`l_upper_arm` (<4%) and `body` (0%) stay 100% visible!
    const rForeBones = new Set<THREE.Bone>();
    if (cache.rForearm) rForeBones.add(cache.rForearm);
    if (cache.rForeSup) rForeBones.add(cache.rForeSup);
    if (cache.rHand) rForeBones.add(cache.rHand);

    const lForeBones = new Set<THREE.Bone>();
    if (cache.lForearm) lForeBones.add(cache.lForearm);
    if (cache.lForeSup) lForeBones.add(cache.lForeSup);
    if (cache.lHand) lForeBones.add(cache.lHand);

    for (let m = 0; m < skinnedMeshes.length; m++) {
      const sm = skinnedMeshes[m];
      const skinIdxAttr = sm.geometry.getAttribute('skinIndex');
      const skinWAttr = sm.geometry.getAttribute('skinWeight');
      if (!skinIdxAttr || !skinWAttr || skinIdxAttr.count === 0) continue;

      const bones = sm.skeleton.bones;
      const rIdxSet = new Set<number>();
      const lIdxSet = new Set<number>();
      for (let bi = 0; bi < bones.length; bi++) {
        if (rForeBones.has(bones[bi])) rIdxSet.add(bi);
        if (lForeBones.has(bones[bi])) lIdxSet.add(bi);
      }
      if (rIdxSet.size === 0 && lIdxSet.size === 0) continue;

      const vCount = skinIdxAttr.count;
      const stride = Math.max(1, Math.floor(vCount / 48));
      let totalW = 0;
      let rW = 0;
      let lW = 0;
      for (let v = 0; v < vCount; v += stride) {
        const i0 = skinIdxAttr.getX(v);
        const i1 = skinIdxAttr.getY(v);
        const i2 = skinIdxAttr.getZ(v);
        const i3 = skinIdxAttr.getW(v);
        const w0 = skinWAttr.getX(v);
        const w1 = skinWAttr.getY(v);
        const w2 = skinWAttr.getZ(v);
        const w3 = skinWAttr.getW(v);
        totalW += w0 + w1 + w2 + w3;
        if (rIdxSet.has(i0)) rW += w0;
        if (rIdxSet.has(i1)) rW += w1;
        if (rIdxSet.has(i2)) rW += w2;
        if (rIdxSet.has(i3)) rW += w3;
        if (lIdxSet.has(i0)) lW += w0;
        if (lIdxSet.has(i1)) lW += w1;
        if (lIdxSet.has(i2)) lW += w2;
        if (lIdxSet.has(i3)) lW += w3;
      }

      if (totalW > 0.01) {
        if (rW / totalW >= 0.55) cache.rForearmMeshes.push(sm);
        else if (lW / totalW >= 0.55) cache.lForearmMeshes.push(sm);
      }
    }

    return cache;
  }

  /**
   * Samples the real live animated Boundman shoulder-to-elbow socket world position and converts it
   * into `this.group` local space (`worldToLocal`) so the elastic piston arm stays 100% glued onto
   * Boundman's bouncing, twisting torso every single frame!
   */
  private sampleLiveBoundmanSocketLocal(
    cache: BoundmanLiveRigCache,
    side: 'right' | 'left',
    out: THREE.Vector3,
    elbowBlend = 0.68
  ): boolean {
    const upper = side === 'right' ? cache.rUpperArm : cache.lUpperArm;
    const fore = side === 'right' ? cache.rForearm : cache.lForearm;
    if (!upper) return false;

    this.group.updateWorldMatrix(true, false);
    upper.updateWorldMatrix(true, false);
    upper.getWorldPosition(_liveUpperWorld);

    if (fore) {
      fore.updateWorldMatrix(true, false);
      fore.getWorldPosition(_liveForeWorld);
      out.lerpVectors(_liveUpperWorld, _liveForeWorld, elbowBlend);
    } else {
      out.copy(_liveUpperWorld);
    }

    this.group.worldToLocal(out);
    return Number.isFinite(out.x) && Number.isFinite(out.y) && Number.isFinite(out.z);
  }

  private sampleLiveBoundmanHipLocal(
    cache: BoundmanLiveRigCache,
    side: 'right' | 'left',
    out: THREE.Vector3
  ): boolean {
    const hip = side === 'right' ? cache.rHip : cache.lHip;
    if (!hip) return false;
    this.group.updateWorldMatrix(true, false);
    hip.updateWorldMatrix(true, false);
    hip.getWorldPosition(out);
    this.group.worldToLocal(out);
    return Number.isFinite(out.x) && Number.isFinite(out.y) && Number.isFinite(out.z);
  }

  /**
   * Eliminates double-arm desync during Boundman punches & Kong Organ storms by cleanly hiding
   * ONLY the striking GLB forearm & hand meshes (leaving the muscular upper-arm deltoid/bicep intact!),
   * or collapsing forearm/hand bones to 0.001 on single-mesh GLBs.
   */
  private suppressBoundmanGLBLimbs(
    cache: BoundmanLiveRigCache,
    hideRight: boolean,
    hideLeft: boolean
  ): void {
    this.restoreHiddenBoundmanLimbs();

    if (hideRight) {
      if (cache.rForearmMeshes.length > 0) {
        for (let i = 0; i < cache.rForearmMeshes.length; i++) {
          const sm = cache.rForearmMeshes[i];
          sm.visible = false;
          this.hiddenBoundmanMeshes.push(sm);
        }
      } else {
        const bones = [cache.rForearm, cache.rForeSup, cache.rHand];
        for (let i = 0; i < bones.length; i++) {
          const b = bones[i];
          if (!b) continue;
          b.scale.set(0.001, 0.001, 0.001);
          b.updateMatrixWorld(true);
          this.collapsedBoundmanBones.push(b);
        }
      }
    }

    if (hideLeft) {
      if (cache.lForearmMeshes.length > 0) {
        for (let i = 0; i < cache.lForearmMeshes.length; i++) {
          const sm = cache.lForearmMeshes[i];
          sm.visible = false;
          this.hiddenBoundmanMeshes.push(sm);
        }
      } else {
        const bones = [cache.lForearm, cache.lForeSup, cache.lHand];
        for (let i = 0; i < bones.length; i++) {
          const b = bones[i];
          if (!b) continue;
          b.scale.set(0.001, 0.001, 0.001);
          b.updateMatrixWorld(true);
          this.collapsedBoundmanBones.push(b);
        }
      }
    }
  }

  /** The length of the running blow when nobody stands in its way. */
  private fullReach = 0;
  /** The largest fist there is room for between the hero and his foe. */
  private mostGiant = Infinity;

  /** Only the arms and fists: the rings and sparks round them are drawn with the move. */
  public set plain(on: boolean) {
    this.primaryTube.plain = this.secondaryTube.plain = on;
  }

  public update(dt: number, elapsed: number, liveTargetDist?: number): void {
    if (liveTargetDist !== undefined && Number.isFinite(liveTargetDist)) {
      // In the hero's own measure: a tall form has longer arms than the metres of the ground.
      const near = liveTargetDist / Math.max(0.1, this.group.scale.z), blow = this.activeOpts;
      this.gatlingPool.setLiveTargetDistance(near);
      // A blow ends on the body it meets, and only without one at its full length. A giant fist fits between the two: both stay in sight.
      this.mostGiant = Infinity;
      if (blow && !blow.lockedPoint && !this.useSnakemanBending) {
        const one = this.primaryTube.fistRadius * 1.08;
        this.mostGiant = Math.max(0.8, (near - 0.5) * 0.4) / one;
        const r = one * Math.min(this.mostGiant, Math.max(blow.giantScale ?? 1, this.activeMode === 'gear3' ? 6.8 : 1));
        blow.reach = Math.min(this.fullReach, Math.max(1.2, near + 0.15 - 0.85 * r));
      }
      if (this.useSnakemanBending && this.activeOpts && !this.activeOpts.lockedPoint) {
        const clampedReach = THREE.MathUtils.clamp(near + 0.5, 4.5, 28.0);
        this.snakemanArm.updateLiveReach(clampedReach);
        if (this.activeOpts.limb === 'bothArms') {
          this.snakemanTwinArm.updateLiveReach(clampedReach);
        }
      }
    }

    // Synchronize Boundman Kong Organ / Kong Gatling storm origin directly to live bouncing shoulder bones!
    const boundmanStormRunning = this.gatlingPool.isBoundmanStorm;
    let boundmanRig: BoundmanLiveRigCache | null = null;
    if (boundmanStormRunning) {
      boundmanRig = this.resolveLiveBoundmanRig();
      if (
        boundmanRig &&
        this.sampleLiveBoundmanSocketLocal(boundmanRig, 'right', _liveRightSocket, 0.62) &&
        this.sampleLiveBoundmanSocketLocal(boundmanRig, 'left', _liveLeftSocket, 0.62)
      ) {
        this.gatlingPool.setLiveBoundmanShoulders(_liveRightSocket, _liveLeftSocket);
        if (this.gatlingPool.isActive) {
          this.suppressBoundmanGLBLimbs(boundmanRig, true, true);
        } else if (!this.activeOpts) {
          this.restoreHiddenBoundmanLimbs();
        }
      } else {
        this.gatlingPool.setLiveBoundmanShoulders(null, null);
      }
    } else {
      this.gatlingPool.setLiveBoundmanShoulders(null, null);
    }

    this.gatlingPool.update(dt, elapsed);

    const opts = this.activeOpts;
    if (!opts) {
      this.mouthBlowRing.visible = false;
      if (!this.gatlingPool.isActive) {
        this.restoreHiddenBoundmanLimbs();
      }
      return;
    }

    this.timer += dt;
    if (opts.redRoc) this.redRocHaki.uniforms.clock.value = this.timer;
    const totalSec = opts.startupSec + opts.activeSec + opts.recoverySec;
    if (this.timer >= totalSec) {
      this.activeOpts = null;
      this.useSnakemanBending = false;
      this.primaryTube.group.visible = false;
      this.secondaryTube.group.visible = false;
      this.snakemanArm.hideAll();
      this.snakemanTwinArm.hideAll();
      this.mouthBlowRing.visible = false;
      this.restoreRigLimbs();
      return;
    }

    const mode = this.activeMode;
    const hScale = this.activeHScale;
    // Keep the hand fixed on the selected ground point while the shoulder rises.
    if (opts.lockedPoint && this.useSnakemanBending && opts.kingCobraCoil) {
      _pt.copy(opts.lockedPoint);
      _pt.y += 1.35;
      this.group.worldToLocal(_pt);
      this.snakemanArm.lockStrikePoint(_pt);
    }
    if (opts.lockedPoint && !this.useSnakemanBending) {
      _pt.copy(opts.lockedPoint);
      _pt.y+=1.55;
      this.group.worldToLocal(_pt);
      opts.reach=Math.max(.5,_pt.z);
      opts.diagonalDropY=1.9*hScale-_pt.y;
    }
    const sideSign = opts.limb === 'leftArm' || opts.limb === 'leftLeg' ? -1 : 1;

    // -------------------------------------------------------------------------
    // TRUE SNAKEMAN BENDING ARM PATH (2-5 Sharp 60°-110° Python Ricochet Bends!)
    // -------------------------------------------------------------------------
    if (this.useSnakemanBending) {
      this.restoreHiddenBoundmanLimbs();
      this.mouthBlowRing.visible = false;
      if (opts.limb === 'bothArms') {
        this.snakemanArm.update(this.timer, elapsed, opts, hScale, 1);
        this.snakemanTwinArm.update(this.timer, elapsed, opts, hScale, -1);
      } else {
        this.snakemanArm.update(this.timer, elapsed, opts, hScale, sideSign);
      }
      return;
    }

    // Height-aligned anatomical anchor coordinates (with Boundman live-bone resolution!)
    const isBoundman = mode === 'boundman';
    if (isBoundman) {
      boundmanRig = boundmanRig ?? this.resolveLiveBoundmanRig();
    } else if (!boundmanStormRunning) {
      this.restoreHiddenBoundmanLimbs();
    }
    const shoulderX = (isBoundman ? 0.72 : 0.34) * hScale;
    const shoulderY = (isBoundman ? 1.56 : 1.48) * hScale;
    const shoulderZ = (isBoundman ? 0.22 : 0.02) * hScale;
    const hipX = (isBoundman ? 0.34 : 0.18) * hScale;
    const hipY = (isBoundman ? 0.96 : 0.88) * hScale;
    const hipZ = (isBoundman ? 0.14 : 0.02) * hScale;
    const mouthX = 0.06 * hScale;
    const mouthY = 1.82 * hScale;
    const mouthZ = 0.34 * hScale;

    const rawGiant = opts.giantScale ?? 1.0;
    const giant = Math.min(
      opts.lockedPoint ? Infinity : this.mostGiant,
      isBoundman
        ? Math.max(2.85, rawGiant)
        : mode === 'gear3'
          ? Math.max(6.8, rawGiant)
          : rawGiant
    );

    const hakiGiant =
      isBoundman ||
      (Boolean(opts.hakiCoated) && giant >= 2.2 && mode !== 'gear5');
    const flameHex = opts.flameHex ?? 0xf97316;
    const flaming = Boolean(opts.flaming);
    const isLeg =
      opts.limb === 'rightLeg' || opts.limb === 'leftLeg' || opts.limb === 'bothLegs';
    const radiusScale = Math.min(1.32, 0.78 + hScale * 0.28);
    const baseR =
      isBoundman
        ? (isLeg ? 0.24 : 0.265) * radiusScale
        : mode === 'gear5'
          ? (isLeg ? 0.125 : 0.105) * radiusScale
          : (isLeg ? 0.118 : 0.094) * radiusScale;

    // -------------------------------------------------------------------------
    // SPECIAL TRAJECTORY 1: Gear 3 Hone Fusen (Thumb-Bite Air Inflation Phase!)
    // -------------------------------------------------------------------------
    const blowWindow = opts.startupSec * (opts.redRoc ? .5 : .78);
    const isGear3Blow =
      (opts.thumbBlowInflate || mode === 'gear3' || (giant >= 3.2 && mode !== 'gear5' && mode !== 'boundman')) &&
      this.timer < blowWindow &&
      !opts.rearPullBazooka &&
      !opts.verticalAxeSlam &&
      !opts.diagonalSkySlam &&
      opts.limb !== 'bothArms' &&
      opts.limb !== 'bothLegs';

    if (isGear3Blow) {
      const blowU = THREE.MathUtils.clamp(this.timer / Math.max(0.05, blowWindow), 0, 1);
      const balloonScale =
        1.0 +
        (giant - 1.0) * (1 - Math.pow(1 - blowU, 1.85)) +
        Math.sin(blowU * Math.PI * 4) * 0.18 * blowU;

      this.mouthBlowRing.visible = true;
      this.mouthBlowRing.position.set(mouthX, mouthY, mouthZ);
      this.mouthBlowMat.color.setHex(0xe0f2fe);
      const puffPulse = (0.65 + ((blowU * 3.0) % 1.0) * 2.1) * Math.min(1.35, hScale) * 1.4;
      this.mouthBlowRing.scale.setScalar(puffPulse);
      this.mouthBlowMat.opacity = 0.85 * (1 - ((blowU * 3.0) % 1.0));

      this.p0.set(sideSign * shoulderX, shoulderY, 0.02 * hScale);
      const pullBackT = Math.max(0, (blowU - 0.42) / 0.58);
      const clear = this.clearance(balloonScale, hScale);
      this.p1.set(
        sideSign * (shoulderX + (0.12 + pullBackT * 0.5) * hScale),
        mouthY + pullBackT * 0.55 * hScale + clear * 0.3,
        (0.24 - pullBackT * 0.8) * hScale - clear * 0.2
      );
      this.p2.set(
        sideSign * (0.24 + pullBackT * 0.68) * hScale,
        mouthY + (0.06 + pullBackT * 0.85) * hScale + clear * 0.8,
        (0.38 - pullBackT * 1.35) * hScale - clear * 0.42
      );
      this.p3.set(
        sideSign * (0.08 + pullBackT * 0.62) * hScale,
        mouthY + (0.04 + pullBackT * 1.0) * hScale + clear * 1.25,
        mouthZ - pullBackT * 1.75 * hScale - clear * 0.6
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
        elapsed,
        mode,
        0
      );
      return;
    }

    // Show mouth air-puff ring during startup on Gear 3 even for two-arm / vertical moves!
    if (mode === 'gear3' && this.timer < opts.startupSec * 0.6) {
      const blowU = THREE.MathUtils.clamp(this.timer / Math.max(0.05, opts.startupSec * 0.6), 0, 1);
      this.mouthBlowRing.visible = true;
      this.mouthBlowRing.position.set(mouthX, mouthY, mouthZ);
      this.mouthBlowMat.color.setHex(0xe0f2fe);
      this.mouthBlowRing.scale.setScalar((0.65 + ((blowU * 2.5) % 1.0) * 1.9) * hScale * 1.4);
      this.mouthBlowMat.opacity = 0.85 * (1 - ((blowU * 2.5) % 1.0));
    } else {
      this.mouthBlowRing.visible = false;
    }

    // -------------------------------------------------------------------------
    // SPECIAL TRAJECTORY 2: Vertical Sky-High Giant Leg Axe (Gigant Axe / Stomp)
    // -------------------------------------------------------------------------
    if (opts.verticalAxeSlam) {
      const legSide: 'right' | 'left' = opts.limb === 'leftLeg' ? 'left' : 'right';
      if (isBoundman && boundmanRig && this.sampleLiveBoundmanHipLocal(boundmanRig, legSide, this.p0)) {
        // Anchored to live Boundman thigh bone
      } else {
        this.p0.set(sideSign * hipX, hipY, isBoundman ? hipZ : 0.04 * hScale);
      }
      const footX = isBoundman ? this.p0.x * 0.45 : sideSign * 0.16 * hScale;
      let footY = 1.4 * hScale;
      let footZ = 0.5;
      let grow = giant;
      let axePhase: ElasticAttackPhase = 'active';
      let axePhaseInten = 1.0;

      if (this.timer < opts.startupSec) {
        const u = THREE.MathUtils.clamp(this.timer / Math.max(0.05, opts.startupSec), 0, 1);
        axePhase = 'startup';
        axePhaseInten = u;
        grow = 1.2 + (giant - 1.2) * Math.min(1, u * 1.35);
        footY = THREE.MathUtils.lerp(1.5 * hScale, 12.8, 1 - Math.pow(1 - u, 2));
        footZ = THREE.MathUtils.lerp(0.2, -0.6, u);
      } else if (this.timer < opts.startupSec + opts.activeSec) {
        const u = THREE.MathUtils.clamp(
          (this.timer - opts.startupSec) / Math.max(0.05, opts.activeSec),
          0,
          1
        );
        const slamProgress = Math.min(1, u * 2.1);
        axePhase = slamProgress >= 0.88 ? 'impact' : 'active';
        axePhaseInten = slamProgress >= 0.88 ? Math.sin(Math.min(1, (u - 0.4) / 0.6) * Math.PI) : 1.0;
        const angle = slamProgress * (Math.PI * 0.48);
        footY = Math.max(0.55, Math.cos(angle) * 12.25 + 0.55);
        footZ = Math.sin(angle) * Math.min(12.2, opts.reach * 0.92);
      } else {
        const r = THREE.MathUtils.clamp(
          (this.timer - opts.startupSec - opts.activeSec) / Math.max(0.06, opts.recoverySec),
          0,
          1
        );
        axePhase = 'recovery';
        axePhaseInten = Math.max(0.05, 1 - r);
        footY = THREE.MathUtils.lerp(0.6, this.p0.y, r);
        footZ = THREE.MathUtils.lerp(Math.min(12.2, opts.reach * 0.92), 0.3, r);
        grow = THREE.MathUtils.lerp(giant, 1.0, r);
      }

      this.p1.set(
        THREE.MathUtils.lerp(this.p0.x, footX, 0.33),
        THREE.MathUtils.lerp(this.p0.y, footY, 0.36) + 0.75,
        footZ * 0.25
      );
      this.p2.set(
        THREE.MathUtils.lerp(this.p0.x, footX, 0.68),
        THREE.MathUtils.lerp(this.p0.y, footY, 0.72) + 0.55,
        footZ * 0.65
      );
      this.p3.set(footX, footY, footZ);

      const dist = Math.hypot(footY - this.p0.y, footZ);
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
        elapsed,
        mode,
        0,
        axePhase,
        axePhaseInten
      );
      return;
    }

    // -------------------------------------------------------------------------
    // Compute 4-Phase Elastic Kinematics (with Boundman Spring-Compression & G5 Squash/Stretch!)
    // -------------------------------------------------------------------------
    const doBoundmanCompress =
      (Boolean(opts.boundmanCompress) || Boolean(opts.diagonalSkySlam) || mode === 'boundman') &&
      !opts.rocketSlingshot &&
      !opts.spin360;

    let ext = 0;
    let impactSquash = 1.0;
    let arcBow = 0;
    let boundmanSleeveFlare = 0;
    let boundmanRecU = 0;
    let g5SnapStretch = 0; // 0..1 during Gear 5 rapid snap extension
    let g5ImpactPancake = 0; // 0..1 during Gear 5 peak impact pancake!
    let swing = 0; // 0..1 how far a giant fist is lifted for its next blow
    let attackPhase: ElasticAttackPhase = 'active';
    let phaseIntensity = 1.0;

    const pullDepth = opts.rearPullBazooka ? -0.68 : this.flight ? -Math.min(0.34, 2.2 / Math.max(1, opts.reach)) : -0.34;
    /** Larger than its owner: it must not stand in front of him. */
    const huge = giant >= 3.2;

    if (opts.grizzlyMagnum) {
      // Both fists reach the selected point on the damage frame, then retract together.
      const u = this.timer / Math.max(.01, opts.startupSec);
      const load = THREE.MathUtils.smoothstep(u, 0, .55);
      const punch = THREE.MathUtils.smoothstep(u, .55, 1);
      const contact = this.timer - opts.startupSec;
      const recoil = THREE.MathUtils.smoothstep(contact - opts.activeSec, 0, Math.max(.01, opts.recoverySec));
      ext = (punch - (1 - punch) * load * Math.min(.68, 4.8 / Math.max(.5, opts.reach))) * (1 - recoil);
      arcBow = load * (1 - punch) * 1.8;
      impactSquash += .23 * Math.sin(Math.PI * THREE.MathUtils.clamp(contact / .14, 0, 1));
      attackPhase = u < .55 ? 'startup' : u < 1 ? 'active' : recoil > 0 ? 'recovery' : 'impact';
    } else if (opts.redRoc) {
      // Reserve the last third of the wind-up for visible forward travel.
      const u = this.timer / opts.startupSec;
      const load = THREE.MathUtils.smoothstep(u,.5,.68);
      const release = THREE.MathUtils.smoothstep(u,.68,1);
      const recoil = THREE.MathUtils.smoothstep(this.timer-opts.startupSec-opts.activeSec,0,opts.recoverySec);
      ext = (release - (1-release)*(1.4+load*1.8)/Math.max(.5,opts.reach))*(1-recoil);
      arcBow = .6*(1-release);
      impactSquash += .14*Math.sin(Math.PI*THREE.MathUtils.clamp((this.timer-opts.startupSec)/opts.activeSec,0,1));
      attackPhase = u<.68?'startup':u<1?'active':recoil>0?'recovery':'impact';
    } else if (opts.rocketSlingshot) {
      // Rocket: Arms shoot FORWARD (+1.0) during startup, then pull body to arms!
      if (this.timer < opts.startupSec) {
        const u = this.timer / Math.max(0.04, opts.startupSec);
        ext = 1 - Math.pow(1 - u, 3);
        attackPhase = u > 0.75 ? 'impact' : 'active';
        phaseIntensity = 1.0;
      } else {
        const u =
          (this.timer - opts.startupSec) /
          Math.max(0.08, opts.activeSec + opts.recoverySec);
        ext = Math.max(0, 1 - u * 1.35);
        attackPhase = 'recovery';
        phaseIntensity = Math.max(0.1, 1 - u);
      }
    } else if (doBoundmanCompress) {
      // GEAR 4 BOUNDMAN SIGNATURE SPRING-COMPRESSION KINEMATICS!
      if (this.timer < opts.startupSec) {
        const u = THREE.MathUtils.clamp(this.timer / Math.max(0.04, opts.startupSec), 0, 1);
        boundmanSleeveFlare = Math.sin(u * Math.PI * 0.88);
        // Deep piston recoil INWARD inside Boundman's real live upper-arm socket
        ext = -u;
        arcBow = 0.08 * u;
        attackPhase = 'startup';
        phaseIntensity = u;
      } else if (this.timer < opts.startupSec + opts.activeSec) {
        const actT = this.timer - opts.startupSec;
        // Extreme snap explosion (quintic easeOut rocket punch!)
        const snapDur = this.flight || Math.min(0.064, opts.activeSec * 0.34);
        if (actT < snapDur) {
          const u = actT / Math.max(0.02, snapDur);
          const easeOutQuint = this.flight ? u * u : 1 - Math.pow(1 - u, 5);
          ext = THREE.MathUtils.lerp(0.06, 1.0, easeOutQuint);
          swing = huge ? 1 - easeOutQuint : 0;
          boundmanSleeveFlare = (1 - easeOutQuint) * 0.65;
          arcBow = (1 - easeOutQuint) * 0.14;
          attackPhase = 'active';
          phaseIntensity = 0.6 + 0.4 * easeOutQuint;
        } else {
          ext = 1.0;
          const holdU = (actT - snapDur) / Math.max(0.03, opts.activeSec - snapDur);
          impactSquash = 1.0 + 0.42 * Math.sin(holdU * Math.PI);
          arcBow = Math.sin(holdU * Math.PI * 2) * 0.08;
          attackPhase = 'impact';
          phaseIntensity = Math.sin(holdU * Math.PI);
        }
      } else {
        // Crisp damped Boundman spring snap-back cleanly rejoining the real GLB forearm (never folds behind back!)
        const recT = this.timer - (opts.startupSec + opts.activeSec);
        const r = THREE.MathUtils.clamp(recT / Math.max(0.06, opts.recoverySec), 0, 1);
        boundmanRecU = r;
        const retract = Math.pow(1 - r, 2.25);
        const elasticBump = Math.exp(-6.5 * r) * Math.sin(r * Math.PI * 2.5) * 0.12;
        ext = Math.max(0, retract + elasticBump);
        arcBow = Math.exp(-4.8 * r) * Math.sin(r * Math.PI * 3.0) * 0.12;
        attackPhase = 'recovery';
        phaseIntensity = Math.max(0.05, 1 - r);
      }
    } else if (this.timer < opts.startupSec) {
      const u = THREE.MathUtils.clamp(this.timer / Math.max(0.04, opts.startupSec), 0, 1);
      ext = pullDepth * Math.sin(u * Math.PI * 0.5);
      arcBow = 0.45 * u;
      swing = huge ? 1 : 0;
      attackPhase = 'startup';
      phaseIntensity = u;
    } else if (this.timer < opts.startupSec + opts.activeSec) {
      const actT = this.timer - opts.startupSec;
      const snapDur = this.flight ? this.flight :
        mode === 'gear2'
          ? Math.min(0.068, opts.activeSec * 0.38)
          : Math.min(0.09, opts.activeSec * 0.48);
      if (actT < snapDur) {
        const u = actT / Math.max(0.02, snapDur);
        const easeOut = this.flight ? u * u : 1 - Math.pow(1 - u, mode === 'gear2' ? 5 : 4);
        ext = THREE.MathUtils.lerp(pullDepth, 1.0, easeOut);
        // From over the shoulder down to the ground, not through the hero.
        swing = huge ? 1 - easeOut : 0;
        arcBow = (1 - easeOut) * 0.55 + 0.18;
        g5SnapStretch = Math.sin(u * Math.PI);
        attackPhase = u > 0.86 ? 'impact' : 'active';
        phaseIntensity = 0.55 + 0.45 * easeOut;
      } else {
        ext = 1.0;
        const holdU = (actT - snapDur) / Math.max(0.03, opts.activeSec - snapDur);
        impactSquash = 1.0 + 0.34 * Math.sin(holdU * Math.PI);
        arcBow = Math.sin(holdU * Math.PI * 2) * 0.16;
        g5ImpactPancake = Math.sin(holdU * Math.PI);
        if (this.flight) {
          // Flat for a moment where it lands. Between two beats it is swung up for the next blow.
          const { n, every } = opts.beats ?? { n: 1, every: 1 }, t = actT - snapDur;
          const beat = Math.min(n - 1, Math.floor(t / every)), since = t - beat * every;
          const u = beat < n - 1 ? since / every : 0;
          swing = u < 0.62 ? Math.sin(Math.min(1, Math.max(0, u - 0.16) / 0.46) * Math.PI * 0.5) : 1 - Math.pow((u - 0.62) / 0.38, 2.4);
          // Straight up and only a little: he hovers just behind it.
          swing *= 0.5;
          ext = 1 - swing * Math.min(0.3, 1.5 / Math.max(1, opts.reach));
          const flat = Math.max(0, 1 - since / 0.2);
          impactSquash = 1 + 0.14 * flat;
          g5ImpactPancake = 0.55 * flat;
          arcBow = 0;
        }
        attackPhase = 'impact';
        phaseIntensity = Math.max(0.35, g5ImpactPancake);
      }
    } else {
      const recT = this.timer - (opts.startupSec + opts.activeSec);
      const r = THREE.MathUtils.clamp(recT / Math.max(0.06, opts.recoverySec), 0, 1);
      const spring = Math.exp(-5.4 * r) * Math.cos(r * Math.PI * 5.0);
      ext = huge ? 1 - THREE.MathUtils.smoothstep(r, 0.12, 0.78) : spring * 0.68;
      arcBow = huge ? 0.3 * Math.sin(r * Math.PI) : Math.exp(-4.0 * r) * Math.sin(r * Math.PI * 5.0) * 0.36;
      attackPhase = 'recovery';
      phaseIntensity = Math.max(0.05, 1 - r);
    }

    const activeGrow =
      opts.redRoc && this.timer < opts.startupSec ? giant :
      this.timer < opts.startupSec
        ? 1.0 + (giant - 1.0) * (this.timer / Math.max(0.04, opts.startupSec))
        : this.timer > opts.startupSec + opts.activeSec
          ? THREE.MathUtils.lerp(
              giant,
              mode === 'boundman' ? 1.25 : 1.1,
              Math.min(1, ((this.timer - opts.startupSec - opts.activeSec) /
                Math.max(0.06, opts.recoverySec)) * (huge && !opts.redRoc && !opts.grizzlyMagnum ? 2.4 : 1))
            )
          : giant;

    const fistScaleBase = (isLeg ? 1.18 : 1.08) * activeGrow;
    let fScaleX = fistScaleBase * impactSquash;
    let fScaleY = fistScaleBase * impactSquash;
    let fScaleZ = fistScaleBase * (impactSquash > 1.05 ? 0.88 : 1.08);

    // Gear 5 Sun God Nika: Authentic Cartoon Squash & Stretch!
    // Long stretch during snap extension (scaleZ * 1.45, scaleX * 0.82),
    // wide cartoon pancake on peak impact (scaleX * 1.42, scaleY * 1.38, scaleZ * 0.72)!
    if (mode === 'gear5') {
      const stretchX = THREE.MathUtils.lerp(1.0, 0.82, g5SnapStretch);
      const stretchY = THREE.MathUtils.lerp(1.0, 0.82, g5SnapStretch);
      const stretchZ = THREE.MathUtils.lerp(1.0, 1.45, g5SnapStretch);

      const panX = THREE.MathUtils.lerp(1.0, 1.42, g5ImpactPancake);
      const panY = THREE.MathUtils.lerp(1.0, 1.38, g5ImpactPancake);
      const panZ = THREE.MathUtils.lerp(1.0, 0.72, g5ImpactPancake);

      fScaleX = fistScaleBase * stretchX * panX;
      fScaleY = fistScaleBase * stretchY * panY;
      fScaleZ = fistScaleBase * stretchZ * panZ;
    }

    // Boundman GLB double-arm suppression + clean handoff back to real GLB forearm during late recovery!
    const boundmanHandOff = isBoundman && !isLeg && boundmanRecU >= 0.86;
    if (isBoundman && boundmanRig && !isLeg) {
      if (boundmanHandOff) {
        this.restoreHiddenBoundmanLimbs();
        if (boundmanRecU >= 0.92) {
          this.primaryTube.group.visible = false;
          this.secondaryTube.group.visible = false;
          return;
        }
      } else {
        const hideR = opts.limb === 'rightArm' || opts.limb === 'bothArms' || boundmanStormRunning;
        const hideL = opts.limb === 'leftArm' || opts.limb === 'bothArms' || boundmanStormRunning;
        this.suppressBoundmanGLBLimbs(boundmanRig, hideR, hideL);
      }
    }

    // Anchor p0 (and q0 for bothArms) directly to live Boundman bones in `this.group` local space!
    const boundmanCompBlend =
      doBoundmanCompress && this.timer < opts.startupSec
        ? THREE.MathUtils.lerp(0.66, 0.34, Math.min(1, Math.abs(ext)))
        : 0.68;
    let hasLiveBoundmanAnchor = false;
    if (isLeg) {
      const legSide: 'right' | 'left' = opts.limb === 'leftLeg' ? 'left' : 'right';
      if (isBoundman && boundmanRig && this.sampleLiveBoundmanHipLocal(boundmanRig, legSide, this.p0)) {
        hasLiveBoundmanAnchor = true;
      } else {
        this.p0.set(sideSign * hipX, hipY, hipZ);
      }
    } else if (isBoundman && boundmanRig && opts.limb !== 'bothArms' && opts.limb !== 'bothLegs') {
      const armSide: 'right' | 'left' = opts.limb === 'leftArm' ? 'left' : 'right';
      if (this.sampleLiveBoundmanSocketLocal(boundmanRig, armSide, this.p0, boundmanCompBlend)) {
        hasLiveBoundmanAnchor = true;
      } else {
        // Fallback preserves anatomical right (-X) / left (+X) on Boundman
        this.p0.set((armSide === 'right' ? -1 : 1) * shoulderX, shoulderY, shoulderZ);
      }
    } else {
      this.p0.set(sideSign * shoulderX, shoulderY, shoulderZ);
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
      const yH = hasLiveBoundmanAnchor ? this.p0.y : isLeg ? 0.84 * hScale : 1.42 * hScale;

      this.p1.set(
        Math.sin(sweepAngle - 0.55) * (rad * 0.36),
        yH + 0.2 * hScale,
        Math.cos(sweepAngle - 0.55) * (rad * 0.36)
      );
      this.p2.set(
        Math.sin(sweepAngle - 0.25) * (rad * 0.72),
        yH + 0.08 * hScale,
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
        elapsed,
        mode,
        0,
        attackPhase,
        phaseIntensity
      );
      return;
    }

    if (opts.limb === 'bothArms' || opts.limb === 'bothLegs') {
      const isDualLegs = opts.limb === 'bothLegs';
      let hasLiveTwin = false;
      if (isDualLegs) {
        if (
          isBoundman &&
          boundmanRig &&
          this.sampleLiveBoundmanHipLocal(boundmanRig, 'right', this.p0) &&
          this.sampleLiveBoundmanHipLocal(boundmanRig, 'left', this.q0)
        ) {
          hasLiveTwin = true;
        } else {
          this.p0.set(isBoundman ? -hipX : hipX, hipY, hipZ);
          this.q0.set(isBoundman ? hipX : -hipX, hipY, hipZ);
        }
      } else if (
        isBoundman &&
        boundmanRig &&
        this.sampleLiveBoundmanSocketLocal(boundmanRig, 'right', this.p0, boundmanCompBlend) &&
        this.sampleLiveBoundmanSocketLocal(boundmanRig, 'left', this.q0, boundmanCompBlend)
      ) {
        hasLiveTwin = true;
      } else {
        this.p0.set(isBoundman ? -shoulderX : shoulderX, shoulderY, shoulderZ);
        this.q0.set(isBoundman ? shoulderX : -shoulderX, shoulderY, shoulderZ);
      }

      if (doBoundmanCompress && this.timer < opts.startupSec) {
        // Boundman Twin-Limb Spring Compression: BOTH fists/feet retract inward before launching!
        const compU = Math.min(1, Math.abs(ext));
        const shudder = Math.sin(elapsed * 70) * 0.028 * hScale * compU;
        const barrelLen = THREE.MathUtils.lerp(0.68 * hScale, 0.14 * hScale, compU);
        const tuckUp = isDualLegs ? 0.34 * hScale * compU : 0;
        const hammerCockY = !isDualLegs && opts.overheadSlam ? 1.85 * hScale * compU : 0;
        const hammerCockZ = !isDualLegs && opts.overheadSlam ? -0.45 * hScale * compU : 0;

        const pTipZ = this.p0.z + barrelLen + hammerCockZ;
        const qTipZ = this.q0.z + barrelLen + hammerCockZ;

        this.p1.set(
          this.p0.x,
          this.p0.y + 0.02 * hScale + tuckUp * 0.4 + hammerCockY * 0.45,
          THREE.MathUtils.lerp(this.p0.z, pTipZ, 0.35)
        );
        this.p2.set(
          this.p0.x,
          this.p0.y + 0.01 * hScale + tuckUp * 0.78 + hammerCockY * 0.85,
          THREE.MathUtils.lerp(this.p0.z, pTipZ, 0.72)
        );
        this.p3.set(this.p0.x + shudder, this.p0.y + tuckUp + hammerCockY, pTipZ);

        this.q1.set(
          this.q0.x,
          this.q0.y + 0.02 * hScale + tuckUp * 0.4 + hammerCockY * 0.45,
          THREE.MathUtils.lerp(this.q0.z, qTipZ, 0.35)
        );
        this.q2.set(
          this.q0.x,
          this.q0.y + 0.01 * hScale + tuckUp * 0.78 + hammerCockY * 0.85,
          THREE.MathUtils.lerp(this.q0.z, qTipZ, 0.72)
        );
        this.q3.set(this.q0.x - shudder, this.q0.y + tuckUp + hammerCockY, qTipZ);

        const compSpan = Math.max(0.22 * hScale, barrelLen);
        this.primaryTube.updateCurve(
          this.p0,
          this.p1,
          this.p2,
          this.p3,
          baseR,
          compSpan,
          fScaleX,
          fScaleY,
          fScaleZ * 0.85,
          flaming,
          flameHex,
          hakiGiant,
          elapsed,
          mode,
          boundmanSleeveFlare,
          attackPhase,
          phaseIntensity
        );
        this.secondaryTube.updateCurve(
          this.q0,
          this.q1,
          this.q2,
          this.q3,
          baseR,
          compSpan,
          fScaleX,
          fScaleY,
          fScaleZ * 0.85,
          flaming,
          flameHex,
          hakiGiant,
          elapsed + 0.4,
          mode,
          boundmanSleeveFlare,
          attackPhase,
          phaseIntensity
        );
        return;
      }

      if (isBoundman) {
        // Boundman Twin-Limb Rocket Extension (Leo Bazooka / Overhead Twin Kong Hammer / Rhino Schneider Double Dropkick)
        const extClamped = Math.max(0, ext);
        const pTargetZ = Math.max(this.p0.z + 1.15 * hScale, this.p0.z + opts.reach * 0.92);
        const qTargetZ = Math.max(this.q0.z + 1.15 * hScale, this.q0.z + opts.reach * 0.92);
        const pEndZ = THREE.MathUtils.lerp(this.p0.z + 0.16 * hScale, pTargetZ, extClamped);
        const qEndZ = THREE.MathUtils.lerp(this.q0.z + 0.16 * hScale, qTargetZ, extClamped);
        const spreadKeep = isDualLegs ? 0.68 : opts.overheadSlam ? 0.42 : 0.84;
        const pTipX = hasLiveTwin ? this.p0.x * spreadKeep : this.p0.x;
        const qTipX = hasLiveTwin ? this.q0.x * spreadKeep : this.q0.x;

        if (!isDualLegs && opts.overheadSlam) {
          // Twin Kong Hammer: swing BOTH giant Haki fists high overhead (+3.6*hScale) and hammer down toward ground (0.55*hScale)!
          const slamArc = Math.sin(Math.min(1, extClamped) * Math.PI);
          const pTipY = THREE.MathUtils.lerp(this.p0.y + 3.4 * hScale, 0.52 * hScale, extClamped);
          const qTipY = THREE.MathUtils.lerp(this.q0.y + 3.4 * hScale, 0.52 * hScale, extClamped);
          const highArc = slamArc * 1.9 * hScale;

          this.p1.set(
            THREE.MathUtils.lerp(this.p0.x, pTipX, 0.34),
            THREE.MathUtils.lerp(this.p0.y, pTipY, 0.34) + highArc,
            THREE.MathUtils.lerp(this.p0.z, pEndZ, 0.34)
          );
          this.p2.set(
            THREE.MathUtils.lerp(this.p0.x, pTipX, 0.68),
            THREE.MathUtils.lerp(this.p0.y, pTipY, 0.68) + highArc * 0.58,
            THREE.MathUtils.lerp(this.p0.z, pEndZ, 0.68)
          );
          this.p3.set(pTipX, pTipY, pEndZ);

          this.q1.set(
            THREE.MathUtils.lerp(this.q0.x, qTipX, 0.34),
            THREE.MathUtils.lerp(this.q0.y, qTipY, 0.34) + highArc,
            THREE.MathUtils.lerp(this.q0.z, qEndZ, 0.34)
          );
          this.q2.set(
            THREE.MathUtils.lerp(this.q0.x, qTipX, 0.68),
            THREE.MathUtils.lerp(this.q0.y, qTipY, 0.68) + highArc * 0.58,
            THREE.MathUtils.lerp(this.q0.z, qEndZ, 0.68)
          );
          this.q3.set(qTipX, qTipY, qEndZ);
        } else {
          const legLift = isDualLegs ? 0.36 * hScale * extClamped : 0;
          const pTipY = this.p0.y + legLift;
          const qTipY = this.q0.y + legLift;

          this.p1.set(
            THREE.MathUtils.lerp(this.p0.x, pTipX, 0.34),
            THREE.MathUtils.lerp(this.p0.y, pTipY, 0.34) + arcBow * 0.12 + legLift * 0.25,
            THREE.MathUtils.lerp(this.p0.z, pEndZ, 0.34)
          );
          this.p2.set(
            THREE.MathUtils.lerp(this.p0.x, pTipX, 0.68),
            THREE.MathUtils.lerp(this.p0.y, pTipY, 0.68) + arcBow * 0.08 + legLift * 0.15,
            THREE.MathUtils.lerp(this.p0.z, pEndZ, 0.68)
          );
          this.p3.set(pTipX, pTipY, pEndZ);

          this.q1.set(
            THREE.MathUtils.lerp(this.q0.x, qTipX, 0.34),
            THREE.MathUtils.lerp(this.q0.y, qTipY, 0.34) + arcBow * 0.12 + legLift * 0.25,
            THREE.MathUtils.lerp(this.q0.z, qEndZ, 0.34)
          );
          this.q2.set(
            THREE.MathUtils.lerp(this.q0.x, qTipX, 0.68),
            THREE.MathUtils.lerp(this.q0.y, qTipY, 0.68) + arcBow * 0.08 + legLift * 0.15,
            THREE.MathUtils.lerp(this.q0.z, qEndZ, 0.68)
          );
          this.q3.set(qTipX, qTipY, qEndZ);
        }

        const pSpan = this.p0.distanceTo(this.p3);
        const qSpan = this.q0.distanceTo(this.q3);
        this.primaryTube.updateCurve(
          this.p0,
          this.p1,
          this.p2,
          this.p3,
          baseR,
          pSpan,
          fScaleX,
          fScaleY,
          fScaleZ,
          flaming,
          flameHex,
          hakiGiant,
          elapsed,
          mode,
          boundmanSleeveFlare,
          attackPhase,
          phaseIntensity
        );
        this.secondaryTube.updateCurve(
          this.q0,
          this.q1,
          this.q2,
          this.q3,
          baseR,
          qSpan,
          fScaleX,
          fScaleY,
          fScaleZ,
          flaming,
          flameHex,
          hakiGiant,
          elapsed + 0.4,
          mode,
          boundmanSleeveFlare,
          attackPhase,
          phaseIntensity
        );
        return;
      }

      const dist = opts.reach * ext;
      const absDist = Math.abs(dist);
      const twistTurns = opts.corkscrew ? Math.PI * 3.4 : 0;

      const wideSpread =
        giant >= 3.0
          ? shoulderX * 1.15 + Math.min(2.1, Math.max(0, giant - 4.0) * 0.19)
          : (opts.rearPullBazooka && ext < 0 ? 0.6 : 0.32) * hScale;
      const rHelix = opts.corkscrew ? 0.36 * hScale : wideSpread + arcBow * 0.35;
      const a1 = 0.35 * twistTurns + elapsed * (opts.corkscrew ? 16 : 0);
      const a2 = 0.72 * twistTurns + elapsed * (opts.corkscrew ? 16 : 0);

      const minZ = opts.rearPullBazooka ? -5.2 : -1.8;
      const tipZ = Math.max(minZ, dist);
      const tipSpread = opts.grizzlyMagnum
        ? wideSpread * (1.4 - .48 * THREE.MathUtils.smoothstep(ext, 0, 1))
        : giant >= 3.0 ? wideSpread : wideSpread * 0.85;
      this.p1.set(
        Math.cos(a1) * rHelix,
        shoulderY - 0.04 * hScale + Math.sin(a1) * rHelix * 0.55,
        THREE.MathUtils.lerp(shoulderZ, tipZ, 0.34)
      );
      this.p2.set(
        Math.cos(a2) * rHelix * 0.9,
        shoulderY - 0.08 * hScale + Math.sin(a2) * rHelix * 0.55,
        THREE.MathUtils.lerp(shoulderZ, tipZ, 0.7)
      );
      this.p3.set(tipSpread, shoulderY - 0.1 * hScale, tipZ);

      this.q1.set(
        -Math.cos(a1) * rHelix,
        shoulderY - 0.04 * hScale - Math.sin(a1) * rHelix * 0.55,
        THREE.MathUtils.lerp(shoulderZ, tipZ, 0.34)
      );
      this.q2.set(
        -Math.cos(a2) * rHelix * 0.9,
        shoulderY - 0.08 * hScale - Math.sin(a2) * rHelix * 0.55,
        THREE.MathUtils.lerp(shoulderZ, tipZ, 0.7)
      );
      this.q3.set(-tipSpread, shoulderY - 0.1 * hScale, tipZ);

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
        elapsed,
        mode,
        boundmanSleeveFlare,
        attackPhase,
        phaseIntensity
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
        elapsed + 0.4,
        mode,
        boundmanSleeveFlare,
        attackPhase,
        phaseIntensity
      );
      return;
    }

    // Single Curved Elastic Arm or Leg
    if (doBoundmanCompress && this.timer < opts.startupSec) {
      // Boundman Single-Arm Spring Compression (Kong Gun / M1 / Episode 733 King Kong Gun):
      // Fist retracts DEEP inside the flared muscular forearm sleeve locked onto his live upper-arm socket!
      const compU = Math.min(1, Math.abs(ext));
      const shudder = Math.sin(elapsed * 72) * 0.028 * hScale * compU;
      const liveSideSign = this.p0.x >= 0 ? 1 : -1;

      if (opts.diagonalSkySlam) {
        const blowU = THREE.MathUtils.clamp(this.timer / Math.max(0.04, opts.startupSec), 0, 1);
        const pulse = 0.5 + 0.5 * Math.sin(elapsed * 34);
        this.mouthBlowRing.visible = true;
        this.mouthBlowRing.position.set(mouthX, mouthY, mouthZ);
        this.mouthBlowMat.color.setHex(pulse > 0.45 ? 0xffe4e6 : 0xe11d48);
        this.mouthBlowRing.scale.setScalar((0.75 + ((blowU * 3.0) % 1.0) * 1.9) * hScale);
        this.mouthBlowMat.opacity = 0.88 * (1 - ((blowU * 3.0) % 1.0) * 0.65);

        const clear = this.clearance(activeGrow, hScale);
        const cockX = this.p0.x + liveSideSign * 0.14 * hScale;
        const cockY = this.p0.y + 1.35 * hScale + clear * 1.25;
        const cockZ = this.p0.z - 0.72 * hScale + shudder - clear * 0.6;

        this.p1.set(
          this.p0.x + liveSideSign * 0.18 * hScale,
          this.p0.y + 0.85 * hScale + clear * 0.3,
          this.p0.z - 0.48 * hScale - clear * 0.2
        );
        this.p2.set(
          this.p0.x + liveSideSign * 0.18 * hScale,
          this.p0.y + 1.62 * hScale + clear * 0.8,
          this.p0.z - 0.95 * hScale - clear * 0.42
        );
        this.p3.set(cockX, cockY, cockZ);

        const cockDist = this.p0.distanceTo(this.p3);
        this.primaryTube.updateCurve(
          this.p0,
          this.p1,
          this.p2,
          this.p3,
          baseR,
          cockDist,
          fScaleX,
          fScaleY,
          fScaleZ * 0.84,
          flaming,
          flameHex,
          hakiGiant,
          elapsed,
          mode,
          boundmanSleeveFlare,
          attackPhase,
          phaseIntensity
        );
        return;
      }

      const barrelLen = THREE.MathUtils.lerp(0.68 * hScale, 0.14 * hScale, compU);
      const tipZ = this.p0.z + barrelLen;

      this.p1.set(
        this.p0.x + liveSideSign * 0.02 * hScale,
        this.p0.y + 0.02 * hScale,
        THREE.MathUtils.lerp(this.p0.z, tipZ, 0.35)
      );
      this.p2.set(
        this.p0.x + liveSideSign * 0.02 * hScale,
        this.p0.y + 0.01 * hScale,
        THREE.MathUtils.lerp(this.p0.z, tipZ, 0.72)
      );
      this.p3.set(this.p0.x + shudder, this.p0.y, tipZ);

      const compSpan = Math.max(0.22 * hScale, barrelLen);
      this.primaryTube.updateCurve(
        this.p0,
        this.p1,
        this.p2,
        this.p3,
        baseR,
        compSpan,
        fScaleX,
        fScaleY,
        fScaleZ * 0.84,
        flaming,
        flameHex,
        hakiGiant,
        elapsed,
        mode,
        boundmanSleeveFlare,
        attackPhase,
        phaseIntensity
      );
      return;
    }

    if (opts.diagonalSkySlam) {
      const extClamped = Math.max(0, ext);
      const dropY = opts.diagonalDropY ?? 10.5;
      const fwdDist = Math.max(this.p0.z + 0.25 * hScale, this.p0.z + opts.reach * extClamped);
      const liveSideSign = this.p0.x >= 0 ? 1 : -1;

      this.p3.set(
        THREE.MathUtils.lerp(this.p0.x, liveSideSign * 0.15 * hScale, Math.min(1, extClamped * 1.1)),
        this.p0.y + 0.55 * hScale - dropY * extClamped + this.clearance(activeGrow, hScale) * swing * 1.25,
        fwdDist
      );
      this.p1.set(
        THREE.MathUtils.lerp(this.p0.x, this.p3.x, 0.33) + liveSideSign * arcBow * 0.18,
        THREE.MathUtils.lerp(this.p0.y, this.p3.y, 0.33) + arcBow * 0.2,
        THREE.MathUtils.lerp(this.p0.z, this.p3.z, 0.33)
      );
      this.p2.set(
        THREE.MathUtils.lerp(this.p0.x, this.p3.x, 0.68) + liveSideSign * arcBow * 0.12,
        THREE.MathUtils.lerp(this.p0.y, this.p3.y, 0.68) + arcBow * 0.14,
        THREE.MathUtils.lerp(this.p0.z, this.p3.z, 0.68)
      );

      const diagDist = this.p0.distanceTo(this.p3);
      this.primaryTube.updateCurve(
        this.p0,
        this.p1,
        this.p2,
        this.p3,
        baseR,
        diagDist,
        fScaleX,
        fScaleY,
        fScaleZ,
        flaming,
        flameHex,
        hakiGiant,
        elapsed,
        mode,
        boundmanSleeveFlare,
        attackPhase,
        phaseIntensity
      );
      return;
    }

    if (isBoundman) {
      // Boundman Single-Arm Explosive Straight Rocket Punch along true +Z facing vector (ZERO lateral drift!)
      const extClamped = Math.max(0, ext);
      const targetZ = Math.max(this.p0.z + 1.15 * hScale, this.p0.z + opts.reach * 0.92);
      const endZ = THREE.MathUtils.lerp(this.p0.z + 0.16 * hScale, targetZ, extClamped);
      const overheadLift = opts.overheadSlam
        ? Math.sin((1 - Math.min(1, extClamped)) * Math.PI * 0.5) * 3.4
        : 0;
      const tipX = hasLiveBoundmanAnchor
        ? THREE.MathUtils.lerp(this.p0.x, this.p0.x * 0.24, Math.min(1, extClamped * 1.15))
        : THREE.MathUtils.lerp(this.p0.x, (this.p0.x >= 0 ? 1 : -1) * 0.18 * hScale, extClamped);
      const tipY = isLeg
        ? this.p0.y
        : opts.overheadSlam
          ? this.p0.y + overheadLift * 0.45
          : this.p0.y;

      this.p1.set(
        THREE.MathUtils.lerp(this.p0.x, tipX, 0.34),
        THREE.MathUtils.lerp(this.p0.y, tipY, 0.34) + arcBow * 0.12 + overheadLift * 0.6,
        THREE.MathUtils.lerp(this.p0.z, endZ, 0.34)
      );
      this.p2.set(
        THREE.MathUtils.lerp(this.p0.x, tipX, 0.68),
        THREE.MathUtils.lerp(this.p0.y, tipY, 0.68) + arcBow * 0.08 + overheadLift * 0.35,
        THREE.MathUtils.lerp(this.p0.z, endZ, 0.68)
      );
      this.p3.set(tipX, tipY, endZ);

      const span = this.p0.distanceTo(this.p3);
      this.primaryTube.updateCurve(
        this.p0,
        this.p1,
        this.p2,
        this.p3,
        baseR,
        span,
        fScaleX,
        fScaleY,
        fScaleZ,
        flaming,
        flameHex,
        hakiGiant,
        elapsed,
        mode,
        boundmanSleeveFlare,
        attackPhase,
        phaseIntensity
      );
      return;
    }

    const dist = opts.reach * ext;
    const absDist = Math.abs(dist);
    const overheadLift = opts.redRoc
      ? (1 + 3.1*THREE.MathUtils.smoothstep(this.timer/opts.startupSec,.5,.73))*
        (1-THREE.MathUtils.smoothstep(ext,0,1))*(1-THREE.MathUtils.smoothstep(this.timer,opts.startupSec,opts.startupSec+opts.activeSec))
      : opts.overheadSlam
      ? ext < 0
        ? 3.8 * Math.abs(ext) * 2.2
        : Math.sin((1 - Math.min(1, Math.max(0, ext))) * Math.PI * 0.5) * 4.2
      : 0;

    const corkAngle = opts.corkscrew ? elapsed * 24 : 0;
    const corkRadius = opts.corkscrew ? 0.32 * hScale * (1 - Math.max(0, ext) * 0.5) : 0;
    const latCurve = sideSign * (0.28 * hScale + arcBow * 0.75) + Math.cos(corkAngle) * corkRadius;
    const loaded = this.clearance(activeGrow, hScale) * swing;
    const home = huge && attackPhase === 'recovery' ? 1 - Math.max(0, ext) : 0;
    const tipY = opts.lockedPoint && opts.overheadSlam
      ? THREE.MathUtils.lerp(1.9*hScale, this.p0.y, home)-(opts.diagonalDropY??0)*Math.max(0,ext)+(this.flight ? loaded*1.25+hScale*swing : overheadLift)
      : isLeg
      ? 1.12 * hScale
      : opts.overheadSlam
        ? 1.32 * hScale + Math.max(overheadLift * 0.45, loaded * 1.25)
        : 1.42 * hScale + (giant >= 3.2 ? 0.24 * hScale : 0) + loaded * 1.25;

    const endZ = dist - loaded * 0.6;
    this.p1.set(
      this.p0.x + latCurve * 0.55,
      this.p0.y + 0.18 * hScale + overheadLift * 0.95 + Math.sin(corkAngle) * corkRadius,
      THREE.MathUtils.lerp(this.p0.z, endZ, 0.32) - (ext < 0 ? 0.45 : 0)
    );
    this.p2.set(
      this.p0.x + latCurve * 0.35,
      THREE.MathUtils.lerp(this.p0.y, tipY, 0.68) + arcBow * 0.3 + overheadLift * 0.6,
      THREE.MathUtils.lerp(this.p0.z, endZ, 0.68)
    );
    this.p3.set(sideSign * (0.08 + (this.flight ? 0.62 * swing : 0)) * hScale, tipY, endZ);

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
      elapsed,
      mode,
      boundmanSleeveFlare,
      attackPhase,
      phaseIntensity
    );
  }

  /** How far the middle of a fist of this size has to move for the hero to stay in sight. */
  private clearance(scale: number, hScale: number): number {
    return Math.max(0, this.primaryTube.fistRadius * scale - 0.45 * hScale);
  }

  public dispose(): void {
    this.cancelAll();
    this.primaryTube.dispose();
    this.secondaryTube.dispose();
    this.snakemanArm.dispose();
    this.snakemanTwinArm.dispose();
    this.gatlingPool.dispose();
    this.mouthBlowGeo.dispose();
    this.mouthBlowMat.dispose();
    this.skinMat.dispose();
    this.gear2Mat.dispose();
    this.redRocHaki.dispose();
    this.gear3HakiMat.dispose();
    this.hakiObsidianMat.dispose();
    this.boundmanHakiMat.dispose();
    this.snakemanHakiMat.dispose();
    this.royalHakiMat.dispose();
    this.rig.root.remove(this.group);
  }
}
