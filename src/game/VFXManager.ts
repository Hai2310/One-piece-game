import type { UnionShow } from './vfx/anime/unions';
import { UltimateArt } from './UltimateArt';
import { UltimateWarnings } from './UltimateView';
import { StepArt } from './StepArt';
import { HeroMoves, type BlowSpec, type FollowSpec, type StepSpec } from './vfx/anime/heroMoves';
import type { Bond } from './vfx/anime/signs';
import type { CastSpec } from './vfx/anime/cast';
import type { UltSpec } from './vfx/anime/ultimates';
import { StrikeEffects, strikeColor } from './StrikeEffects';
import type { FormSyncProfile } from './FormSyncProfiles';
import { ComboEffects } from './ComboEffects';
import { HERO_STROKES, ROYAL_HAKI, type MouseRoute } from '../../shared/mouseCombos';
import { FIGHTER_CATALOG, type FighterId } from '../../shared/economyCatalog';
import * as THREE from 'three';
import {
  ApplyForce,
  BatchedRenderer,
  Bezier,
  ColorOverLife,
  ConeEmitter,
  ConstantColor,
  ConstantValue,
  DonutEmitter,
  Gradient,
  HemisphereEmitter,
  IntervalValue,
  OrbitOverLife,
  ParticleSystem,
  PiecewiseBezier,
  RenderMode,
  RotationOverLife,
  SizeOverLife,
  SpeedOverLife,
  SphereEmitter,
  Vector3 as QuarksVec3,
  Vector4 as QuarksVec4,
} from 'three.quarks';
import { createNoise3D } from 'simplex-noise';
import type { LoadedAssets } from './AssetManager';
import type { ShipCannonArchetype } from '../../shared/shipsCatalog';
import type { MobaPingType } from '../../shared/protocol';
import { CombatTrailEngine } from './CombatTrailEngine';
import {
  ImpactParticles,
  spawnLayeredImpact,
  elementFromColor,
  heroFxElement,
  getSoftGlowTexture,
  type ImpactWeight,
} from './vfx/ImpactParticles';
import { burstTexture } from './vfx/burstTexture';
import {
  installAnalyticRing,
  setRingProgress,
  installAnalyticSlashCore,
  setSlashProgress,
  slashRimColor,
} from './vfx/SkillMaterials';
import { coveringGlow, glowCover } from './vfx/glowCover';
import { batchable } from './vfx/shaderBatch';
import { MobaMomentFx } from './vfx/mobaMomentFx';
import { createFormTransformFx, disposeFormTransformFx, getFormTransformFx, type FormTransformFx } from './vfx/formTransformFx';
import { getFormGlyphAtlas } from './vfx/formFxAtlas';
import { takeFormThemeForBurst } from './vfx/formThemes';

export type ElementalVFXType =
  | 'haki'
  | 'fire'
  | 'magma'
  | 'ice'
  | 'lightning'
  | 'water'
  | 'dark'
  | 'nika'
  | 'wind';

type SpriteKind = 'impact' | 'fire' | 'haki' | 'cloud' | 'slash' | 'ring';

interface PooledSprite {
  active: boolean;
  sprite: THREE.Sprite;
  vel: THREE.Vector3;
  life: number;
  maxLife: number;
  startScale: number;
  endScale: number;
  spin: number;
  gravity: number;
  baseOpacity: number;
}

interface PooledRing {
  active: boolean;
  mesh: THREE.Mesh;
  mat: THREE.MeshBasicMaterial;
  life: number;
  maxLife: number;
  startScale: number;
  endScale: number;
  baseOpacity: number;
}

interface PooledSlashArc {
  active: boolean;
  group: THREE.Group;
  outerMat: THREE.ShaderMaterial;
  coreMat: THREE.MeshBasicMaterial;
  life: number;
  maxLife: number;
  startScale: number;
  endScale: number;
  spinSpeed: number;
}

interface PooledPlasmaDome {
  active: boolean;
  mesh: THREE.Mesh;
  mat: THREE.ShaderMaterial;
  life: number;
  maxLife: number;
  startScale: number;
  endScale: number;
}

interface PooledEnergyPillar {
  active: boolean;
  group: THREE.Group;
  outerMat: THREE.ShaderMaterial;
  life: number;
  maxLife: number;
  baseRadius: number;
  height: number;
}

interface PooledSonicCone {
  active: boolean;
  mesh: THREE.Mesh;
  mat: THREE.ShaderMaterial;
  vel: THREE.Vector3;
  life: number;
  maxLife: number;
  startScale: number;
  endScale: number;
}

interface PooledLightningBolt3D {
  active: boolean;
  group: THREE.Group;
  outerMat: THREE.MeshBasicMaterial;
  coreMat: THREE.MeshBasicMaterial;
  life: number;
  maxLife: number;
  noiseSeed: number;
  baseYaw: number;
}

interface PooledRockShard {
  active: boolean;
  mesh: THREE.Mesh;
  mat: THREE.MeshBasicMaterial;
  vel: THREE.Vector3;
  rotSpeed: THREE.Vector3;
  life: number;
  maxLife: number;
  baseScale: number;
  size: THREE.Vector3;
}

interface PooledQuarksBurst {
  ps: ParticleSystem;
  colorGen: ConstantColor;
}

interface PooledSkillLight {
  active: boolean;
  group: THREE.Group;
  airMat: THREE.MeshBasicMaterial;
  groundMat: THREE.MeshBasicMaterial;
  life: number;
  maxLife: number;
  peakOpacity: number;
  baseRadius: number;
}

interface PooledSignatureMesh {
  active: boolean;
  mesh: THREE.Mesh;
  mat: THREE.MeshBasicMaterial;
  vel: THREE.Vector3;
  rotVel: THREE.Vector3;
  startScale: THREE.Vector3;
  endScale: THREE.Vector3;
  life: number;
  maxLife: number;
  baseOpacity: number;
}

interface PooledSlashCage {
  active: boolean;
  group: THREE.Group;
  bladeMat: THREE.MeshBasicMaterial;
  coreMat: THREE.MeshBasicMaterial;
  life: number;
  maxLife: number;
  detonated: boolean;
  colorHex: number;
}

interface PooledLightningCage {
  active: boolean;
  group: THREE.Group;
  rings: THREE.Mesh[];
  ringMat: THREE.MeshBasicMaterial;
  life: number;
  maxLife: number;
  detonated: boolean;
  colorHex: number;
}

interface PooledDizzyStars {
  active: boolean;
  group: THREE.Group;
  stars: THREE.Mesh[];
  starMat: THREE.MeshBasicMaterial;
  life: number;
  maxLife: number;
}

interface PooledNavalShell {
  active: boolean;
  group: THREE.Group;
  coreMesh: THREE.Mesh;
  wakeMesh: THREE.Mesh;
  haloMesh: THREE.Mesh;
  coreMat: THREE.MeshBasicMaterial;
  wakeMat: THREE.MeshBasicMaterial;
  haloMat: THREE.MeshBasicMaterial;
  startPos: THREE.Vector3;
  endPos: THREE.Vector3;
  arcHeight: number;
  delay: number;
  elapsed: number;
  flightDuration: number;
  archetype: ShipCannonArchetype;
  accentHex: number;
  secondaryHex: number;
  impacted: boolean;
}

interface PooledGaonBeam {
  active: boolean;
  group: THREE.Group;
  outerMesh: THREE.Mesh;
  coreMesh: THREE.Mesh;
  muzzleRing: THREE.Mesh;
  outerMat: THREE.MeshBasicMaterial;
  coreMat: THREE.MeshBasicMaterial;
  ringMat: THREE.MeshBasicMaterial;
  originPos: THREE.Vector3;
  sweepStart: THREE.Vector3;
  sweepEnd: THREE.Vector3;
  life: number;
  maxLife: number;
  nextShockTime: number;
  accentHex: number;
  secondaryHex: number;
}

const CATACLYSM_MAX_BOLTS = 16;
const CATACLYSM_SEGS_PER_BOLT = 10;
const CATACLYSM_MAX_INSTANCES = CATACLYSM_MAX_BOLTS * CATACLYSM_SEGS_PER_BOLT;

const TOON_STAR_COUNT = 6;
const TOON_HAKI_BOLT_COUNT = 5;
const TOON_HAKI_SEGS_PER_BOLT = 6;
const TOON_HAKI_BRANCH_COUNT = 3;
const TOON_HAKI_SEGS_PER_BRANCH = 3;
const TOON_HAKI_MAX_INSTANCES =
  TOON_HAKI_BOLT_COUNT * TOON_HAKI_SEGS_PER_BOLT +
  TOON_HAKI_BRANCH_COUNT * TOON_HAKI_SEGS_PER_BRANCH;

interface PooledConquerorCataclysm {
  active: boolean;
  group: THREE.Group;
  coreMesh: THREE.InstancedMesh;
  glowMesh: THREE.InstancedMesh;
  coreMat: THREE.MeshBasicMaterial;
  glowMat: THREE.MeshBasicMaterial;
  scorchRingMesh: THREE.Mesh;
  scorchRingMat: THREE.MeshBasicMaterial;
  scorchRimMesh: THREE.Mesh;
  scorchRimMat: THREE.MeshBasicMaterial;
  shockTorusMesh: THREE.Mesh;
  shockTorusMat: THREE.MeshBasicMaterial;
  origin: THREE.Vector3;
  radius: number;
  glowHex: number;
  boltCount: number;
  life: number;
  maxLife: number;
  regenTimer: number;
  rngState: number;
}

interface ToonStarSlot {
  mesh: THREE.Mesh;
  vel: THREE.Vector3;
  spin: THREE.Vector3;
  baseScale: number;
  squash: number;
}

interface PooledGear5ToonStarBurst {
  active: boolean;
  group: THREE.Group;
  stars: ToonStarSlot[];
  goldMat: THREE.MeshBasicMaterial;
  whiteMat: THREE.MeshBasicMaterial;
  inkGroup: THREE.Group;
  inkBlackRingMesh: THREE.Mesh;
  inkBlackRingMat: THREE.MeshBasicMaterial;
  inkWhiteRingMesh: THREE.Mesh;
  inkWhiteRingMat: THREE.MeshBasicMaterial;
  coreMesh: THREE.InstancedMesh;
  glowMesh: THREE.InstancedMesh;
  coreMat: THREE.MeshBasicMaterial;
  glowMat: THREE.MeshBasicMaterial;
  scale: number;
  floorLocalY: number;
  life: number;
  maxLife: number;
  regenTimer: number;
  rngState: number;
}

interface PooledMobaTowerShot {
  active: boolean;
  group: THREE.Group;
  coreMesh: THREE.Mesh;
  haloMesh: THREE.Mesh;
  ringAMesh: THREE.Mesh;
  ringBMesh: THREE.Mesh;
  tailMesh: THREE.Mesh;
  ribbonGroup: THREE.Group;
  ribbonWingA: THREE.Mesh;
  ribbonWingB: THREE.Mesh;
  coreMat: THREE.MeshBasicMaterial;
  haloMat: THREE.MeshBasicMaterial;
  ringAMat: THREE.MeshBasicMaterial;
  ringBMat: THREE.MeshBasicMaterial;
  tailMat: THREE.MeshBasicMaterial;
  ribbonMat: THREE.MeshBasicMaterial;
  from: THREE.Vector3;
  to: THREE.Vector3;
  colorHex: number;
  secondaryHex: number;
  life: number;
  maxLife: number;
}

interface PooledMobaRespawnRing {
  active: boolean;
  group: THREE.Group;
  ringMesh: THREE.Mesh;
  upperRingMesh: THREE.Mesh;
  ringMat: THREE.MeshBasicMaterial;
  upperMat: THREE.MeshBasicMaterial;
  life: number;
  maxLife: number;
}

interface PooledRiverRipple {
  active: boolean;
  group: THREE.Group;
  outerRing: THREE.Mesh;
  innerRing: THREE.Mesh;
  outerMat: THREE.MeshBasicMaterial;
  innerMat: THREE.MeshBasicMaterial;
  life: number;
  maxLife: number;
}

interface PooledBushLeafBurst {
  active: boolean;
  group: THREE.Group;
  leaves: THREE.Mesh[];
  vels: THREE.Vector3[];
  spins: THREE.Vector3[];
  mat: THREE.MeshBasicMaterial;
  life: number;
  maxLife: number;
  rngState: number;
}

interface PooledMobaPingBeam {
  active: boolean;
  group: THREE.Group;
  pillarMesh: THREE.Mesh;
  ringMesh: THREE.Mesh;
  iconMesh: THREE.Mesh;
  pillarMat: THREE.MeshBasicMaterial;
  ringMat: THREE.MeshBasicMaterial;
  iconMat: THREE.MeshBasicMaterial;
  life: number;
  maxLife: number;
}

interface PooledGroundCrater {
  active: boolean;
  mesh: THREE.Mesh;
  mat: THREE.MeshBasicMaterial;
  life: number;
  maxLife: number;
  targetDiameter: number;
}

interface PooledCrossFlare {
  active: boolean;
  group: THREE.Group;
  horizSprite: THREE.Sprite;
  vertSprite: THREE.Sprite;
  coreSprite: THREE.Sprite;
  horizMat: THREE.SpriteMaterial;
  vertMat: THREE.SpriteMaterial;
  coreMat: THREE.SpriteMaterial;
  life: number;
  maxLife: number;
  targetScale: number;
}

interface PooledImpactStreak {
  active: boolean;
  mesh: THREE.Mesh;
  mat: THREE.MeshBasicMaterial;
  vel: THREE.Vector3;
  life: number;
  maxLife: number;
  thickness: number;
}

const _tmpColor = new THREE.Color();
const _tmpDir = new THREE.Vector3();
const HIGH_ABOVE = { x: 0, y: 30, z: 30 };
const _vfxPosA = new THREE.Vector3();
const _vfxPosB = new THREE.Vector3();
const _vfxPosC = new THREE.Vector3();
const _vfxVel = new THREE.Vector3();
const _vfxQuat = new THREE.Quaternion();
const _vfxUpAxis = new THREE.Vector3(0, 1, 0);
const _vfxXAxis = new THREE.Vector3(1, 0, 0);
const _vfxMat4 = new THREE.Matrix4();
const _vfxZeroMat4 = new THREE.Matrix4().makeScale(0, 0, 0);
const _vfxScale = new THREE.Vector3();
const _vfxMid = new THREE.Vector3();
const _vfxSegVec = new THREE.Vector3();
const _vfxColorCore = new THREE.Color();
const _vfxColorGlow = new THREE.Color();
const _vfxBoltPts = new Float32Array((CATACLYSM_SEGS_PER_BOLT + 1) * 3);
const _boltStart = new THREE.Vector3();
const _boltEnd = new THREE.Vector3();
const _boltDir = new THREE.Vector3();
const _boltTanA = new THREE.Vector3();
const _boltTanB = new THREE.Vector3();
const _boltRefUp = new THREE.Vector3(0, 1, 0);
const _boltRefRight = new THREE.Vector3(1, 0, 0);
const _boltMainFlat = new Float32Array(25 * 3);
const _boltBranchFlat = new Float32Array(8 * 3);
const SPRITE_KINDS: readonly SpriteKind[] = ['impact', 'fire', 'haki', 'cloud', 'slash', 'ring'];

// Coherent 3D Simplex Noise field (`simplex-noise`) for organic lightning & Conqueror's Haki plasma arcs
const simplexNoise3D = createNoise3D();

function sampleSimplexFbm3D(x: number, y: number, z: number): number {
  return (
    simplexNoise3D(x, y, z) * 0.56 +
    simplexNoise3D(x * 2.18 + 17.3, y * 2.18 - 9.4, z * 2.18 + 5.7) * 0.29 +
    simplexNoise3D(x * 4.55 - 11.7, y * 4.55 + 23.1, z * 4.55 - 14.2) * 0.15
  );
}

// ============================================================================
// Shared Static Module-Level Geometries (0 Runtime VBO Uploads / 0 GC Spikes!)
// ============================================================================
const SHARED_SPHERE_GEO = new THREE.SphereGeometry(1, 12, 10);
const SHARED_SHOCKWAVE_RING_GEO = new THREE.TorusGeometry(1, 0.075, 6, 28);
const SHARED_THIN_TORUS_GEO = new THREE.TorusGeometry(1, 0.022, 6, 36);
/** A crescent: a flat edge that runs out to a point at both ends, instead of a bent pipe. */
const SHARED_SLASH_TORUS_GEO = (() => {
  const cols = 30, rows = 8, arc = Math.PI * 1.22, geo = new THREE.TorusGeometry(1, 0.1, rows, cols, arc), p = geo.attributes.position;
  for (let j = 0; j <= rows; j++) for (let i = 0; i <= cols; i++) {
    const u = (i / cols) * arc, v = (j / rows) * Math.PI * 2, thin = Math.sin((Math.PI * i) / cols) ** 0.8, out = 1 + Math.cos(v) * 0.13 * thin;
    p.setXYZ(j * (cols + 1) + i, out * Math.cos(u), out * Math.sin(u), Math.sin(v) * 0.045 * thin);
  }
  geo.computeVertexNormals();
  return geo;
})();
const SHARED_TRI_TORUS_GEO = new THREE.TorusGeometry(1, 0.075, 4, 3);
const SHARED_HEX_RUNE_GEO = new THREE.TorusGeometry(1, 0.032, 6, 6);
const SHARED_BEAM_CYL_GEO = new THREE.CylinderGeometry(1, 1, 1, 8);
const SHARED_TAPER_CYL_GEO = new THREE.CylinderGeometry(0.45, 1, 1, 7);
const SHARED_STAR_OCTA_GEO = new THREE.OctahedronGeometry(1, 0);
const SHARED_METEOR_ROCK_GEO = new THREE.DodecahedronGeometry(1, 1);
const SHARED_SHATTER_PLANE_GEO = new THREE.PlaneGeometry(1, 1);
const SHARED_FORWARD_CONE_GEO = (() => {
  const g = new THREE.ConeGeometry(1, 1, 10, 2, true);
  g.rotateX(Math.PI * 0.5);
  return g;
})();
const SHARED_SPEAR_CONE_GEO = (() => {
  const g = new THREE.ConeGeometry(1, 1, 6);
  g.rotateX(Math.PI * 0.5);
  return g;
})();
const SHARED_SPIKE_CONE_GEO = (() => {
  const g = new THREE.ConeGeometry(1, 1, 6);
  g.translate(0, 0.5, 0);
  return g;
})();
const SHARED_HEART_3D_GEO = (() => {
  const shape = new THREE.Shape();
  shape.moveTo(0, -0.55);
  shape.bezierCurveTo(-0.75, -0.05, -0.7, 0.65, 0, 0.25);
  shape.bezierCurveTo(0.7, 0.65, 0.75, -0.05, 0, -0.55);
  const g = new THREE.ExtrudeGeometry(shape, {
    depth: 0.18,
    bevelEnabled: true,
    bevelThickness: 0.05,
    bevelSize: 0.04,
    bevelSegments: 2,
  });
  g.center();
  return g;
})();
const SHARED_BAJRANG_KNUCKLE_GEO = new THREE.CapsuleGeometry(0.22, 0.38, 4, 8);
const SHARED_BAJRANG_CLOUD_CUFF_GEO = new THREE.TorusGeometry(1, 0.24, 10, 28);
const SHARED_BOX_GEO = new THREE.BoxGeometry(1, 1, 1);
const SHARED_CHAIN_LINK_GEO = new THREE.TorusGeometry(0.52, 0.14, 5, 12);
const SHARED_LIGHTNING_SEG_CYL_GEO = new THREE.CylinderGeometry(0.76, 1.0, 1.0, 5, 1, true);
const SHARED_AIR_POP_CONE_GEO = (() => {
  const g = new THREE.ConeGeometry(1.0, 1.15, 18, 1, true);
  g.translate(0, 0.575, 0);
  return g;
})();
const SHARED_MANGA_INK_RING_GEO = new THREE.RingGeometry(0.76, 1.0, 28);
const SHARED_TOON_STAR_3D_GEO = (() => {
  const shape = new THREE.Shape();
  const points = 5;
  const outerR = 0.56;
  const innerR = 0.24;
  for (let i = 0; i < points * 2; i++) {
    const r = i % 2 === 0 ? outerR : innerR;
    const ang = (i * Math.PI) / points + Math.PI * 0.5;
    const x = Math.cos(ang) * r;
    const y = Math.sin(ang) * r;
    if (i === 0) shape.moveTo(x, y);
    else shape.lineTo(x, y);
  }
  shape.closePath();
  const g = new THREE.ExtrudeGeometry(shape, {
    depth: 0.14,
    bevelEnabled: true,
    bevelThickness: 0.055,
    bevelSize: 0.045,
    bevelSegments: 2,
  });
  g.center();
  return g;
})();

function nextPooledRng(state: { rngState: number }): number {
  let x = state.rngState | 0;
  x ^= x << 13;
  x ^= x >>> 17;
  x ^= x << 5;
  state.rngState = (x >>> 0) || 1337;
  return state.rngState / 4294967296;
}

/** Turns a direction out of the sector `gap` (radians to each side) around `clear`; the rest closes up evenly. */
function aside(angle: number, clear: number, gap: number): number {
  const d = Math.atan2(Math.sin(angle - clear), Math.cos(angle - clear));
  return clear + (d < 0 ? -1 : 1) * (gap + Math.abs(d) * (1 - gap / Math.PI));
}

function softenConquerorCrimsonHex(hex: number): number {
  if (hex === 0xff002b || hex === 0xb91c1c || hex === 0x991b1b) {
    return 0xff1e3c;
  }
  if (hex === 0xf43f5e) {
    return 0xef4444;
  }
  return hex;
}

/**
 * Zero-GC helper that writes one 2-layer 3D jagged lightning bolt (`start` -> `end`)
 * directly into pre-allocated `coreMesh` and `glowMesh` `InstancedMesh` buffers.
 */
function writePooledInstancedBolt(
  coreMesh: THREE.InstancedMesh,
  glowMesh: THREE.InstancedMesh,
  startInstIdx: number,
  segments: number,
  start: THREE.Vector3,
  end: THREE.Vector3,
  coreRadius: number,
  glowRadius: number,
  jitterScale: number,
  arcLift: number,
  minY: number,
  coreHex: number,
  glowHex: number,
  rngHolder: { rngState: number }
): number {
  _boltDir.subVectors(end, start);
  const len = Math.max(0.08, _boltDir.length());
  _boltDir.multiplyScalar(1 / len);

  const refAxis = Math.abs(_boltDir.y) > 0.92 ? _boltRefRight : _boltRefUp;
  _boltTanA.crossVectors(_boltDir, refAxis).normalize();
  _boltTanB.crossVectors(_boltDir, _boltTanA).normalize();

  const jitterAmp = len * jitterScale;
  let zigSign = nextPooledRng(rngHolder) > 0.5 ? 1 : -1;

  for (let p = 0; p <= segments; p++) {
    const t = p / segments;
    const bx = start.x + (end.x - start.x) * t;
    const by = start.y + (end.y - start.y) * t;
    const bz = start.z + (end.z - start.z) * t;
    const off = p * 3;
    if (p === 0 || p === segments) {
      _vfxBoltPts[off] = bx;
      _vfxBoltPts[off + 1] = by;
      _vfxBoltPts[off + 2] = bz;
    } else {
      if (p === 2 || p === 5 || nextPooledRng(rngHolder) < 0.48) {
        zigSign = -zigSign;
      }
      const env = Math.sin(t * Math.PI);
      const jA = zigSign * (0.45 + nextPooledRng(rngHolder) * 0.65) * jitterAmp * env;
      const jB = (nextPooledRng(rngHolder) - 0.5) * 1.4 * jitterAmp * env;
      const lift = env * arcLift;
      _vfxBoltPts[off] = bx + _boltTanA.x * jA + _boltTanB.x * jB;
      _vfxBoltPts[off + 1] = Math.max(minY, by + _boltTanA.y * jA + _boltTanB.y * jB + lift);
      _vfxBoltPts[off + 2] = bz + _boltTanA.z * jA + _boltTanB.z * jB;
    }
  }

  _vfxColorCore.setHex(coreHex);
  _vfxColorGlow.setHex(glowHex);
  let instIdx = startInstIdx;

  for (let s = 0; s < segments; s++) {
    const o0 = s * 3;
    const o1 = (s + 1) * 3;
    const x0 = _vfxBoltPts[o0];
    const y0 = _vfxBoltPts[o0 + 1];
    const z0 = _vfxBoltPts[o0 + 2];
    const x1 = _vfxBoltPts[o1];
    const y1 = _vfxBoltPts[o1 + 1];
    const z1 = _vfxBoltPts[o1 + 2];

    _vfxMid.set((x0 + x1) * 0.5, (y0 + y1) * 0.5, (z0 + z1) * 0.5);
    _vfxSegVec.set(x1 - x0, y1 - y0, z1 - z0);
    const segLen = _vfxSegVec.length();

    if (segLen < 0.001) {
      coreMesh.setMatrixAt(instIdx, _vfxZeroMat4);
      glowMesh.setMatrixAt(instIdx, _vfxZeroMat4);
    } else {
      _vfxSegVec.multiplyScalar(1 / segLen);
      if (_vfxSegVec.y < -0.9995) {
        _vfxQuat.setFromAxisAngle(_vfxXAxis, Math.PI);
      } else {
        _vfxQuat.setFromUnitVectors(_vfxUpAxis, _vfxSegVec);
      }

      const taper = 1.12 - (s / segments) * 0.84;
      const cR = coreRadius * taper;
      const gR = glowRadius * taper;

      _vfxScale.set(cR, segLen * 1.1, cR);
      _vfxMat4.compose(_vfxMid, _vfxQuat, _vfxScale);
      coreMesh.setMatrixAt(instIdx, _vfxMat4);
      coreMesh.setColorAt(instIdx, _vfxColorCore);

      _vfxScale.set(gR, segLen * 1.15, gR);
      _vfxMat4.compose(_vfxMid, _vfxQuat, _vfxScale);
      glowMesh.setMatrixAt(instIdx, _vfxMat4);
      glowMesh.setColorAt(instIdx, _vfxColorGlow);
    }
    instIdx++;
  }

  return instIdx;
}

/**
 * Flowing plasma. A `shell` stands around a fighter: a dome or cone is bright at the rim and clear in the middle, a
 * beam is a soft column without an edge, and both are gone before the camera gets inside. Whoever is in it stays visible.
 */
function createVolumetricPlasmaShader(
  outerHex = 0xf97316,
  coreHex = 0xffffff,
  shell: 'dome' | 'beam' | null = null
): THREE.ShaderMaterial {
  return batchable(coveringGlow(new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uProgress: { value: 0 },
      uOuterColor: { value: new THREE.Color(outerHex) },
      uCoreColor: { value: new THREE.Color(coreHex) },
    },
    vertexShader: `
      varying vec2 vUv;
      varying vec3 vNormal;
      varying vec3 vViewPos;
      uniform float uTime;

      void main() {
        vUv = uv;
        vNormal = normalize(normalMatrix * normal);
        vec3 p = position;
        p += normal * sin(position.y * 5.0 - uTime * 18.0 + position.x * 4.0) * 0.04;
        vec4 mvPos = modelViewMatrix * vec4(p, 1.0);
        vViewPos = -mvPos.xyz;
        gl_Position = projectionMatrix * mvPos;
      }
    `,
    fragmentShader: `
      uniform float uTime;
      uniform float uProgress;
      uniform vec3 uOuterColor;
      uniform vec3 uCoreColor;
      varying vec2 vUv;
      varying vec3 vNormal;
      varying vec3 vViewPos;

      float hash(vec2 p) {
        return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
      }
      float noise(vec2 p) {
        vec2 i = floor(p);
        vec2 f = fract(p);
        vec2 u = f * f * (3.0 - 2.0 * f);
        return mix(
          mix(hash(i + vec2(0.0, 0.0)), hash(i + vec2(1.0, 0.0)), u.x),
          mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x),
          u.y
        );
      }

      void main() {
        vec2 uvFlow = vec2(vUv.x * 6.0 + uTime * 1.8, vUv.y * 4.0 - uTime * 5.5);
        float rawN = noise(uvFlow) * 0.65 + noise(uvFlow * 2.4 - uTime * 3.0) * 0.35;
        // Crisp 3-band anime cel quantization so energy arcs read like hand-drawn Sakuga rather than blurry glare
        float celN = mix(rawN, floor(rawN * 3.6) / 3.6, 0.58);

        vec3 viewDir = normalize(vViewPos);
        float ndotv = abs(dot(normalize(vNormal), viewDir));
        float fresnel = pow(1.0 - ndotv, 1.75);

        float fade = 1.0 - uProgress * uProgress;
        float erode = smoothstep(uProgress * 0.68, uProgress * 0.68 + 0.24, celN + fresnel * 0.32);
        vec3 col = mix(uOuterColor, uCoreColor, smoothstep(0.84, 0.99, celN * 0.62 + (1.0 - fresnel) * 0.38));
        ${shell
    ? `float rim = pow(1.0 - ndotv, 2.6);
        float near = smoothstep(0.8, 4.4, length(vViewPos));
        float alpha = min(0.7, erode * fade * near * (${shell === 'beam'
        ? '0.01 + rim * 0.26 + pow(ndotv, 3.0) * 0.1' : '0.03 + rim * 0.62 + step(0.7, celN) * 0.09'}));`
    : 'float alpha = min(0.74, erode * fade * (0.20 + fresnel * 0.44));'}
        if (alpha < 0.025) discard;
        gl_FragColor = vec4(col * 0.88, alpha);
      }
    `,
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
  })), shell ? `plasma-${shell}` : 'plasma', ['uTime', 'uProgress', 'uOuterColor', 'uCoreColor'],
  (u) => (shell ? 0.24 : 0.42) * (1 - u.uProgress.value ** 2));
}

/** A rough stone with its light, middle and shadow tones painted on, so an unlit chunk still looks solid. */
function createStoneChunkGeo(radius: number): THREE.BufferGeometry {
  const geo = new THREE.DodecahedronGeometry(radius, 0);
  const pos = geo.getAttribute('position') as THREE.BufferAttribute;
  const p = new THREE.Vector3();
  for (let i = 0; i < pos.count; i++) {
    p.fromBufferAttribute(pos, i);
    // The same corner gets the same dent on every face it belongs to.
    const n = Math.sin(Math.round(p.x * 100) * 12.9898 + Math.round(p.y * 100) * 78.233 + Math.round(p.z * 100) * 37.719) * 43758.5453;
    p.multiplyScalar(0.74 + (n - Math.floor(n)) * 0.42);
    pos.setXYZ(i, p.x, p.y * 0.86, p.z);
  }
  geo.computeVertexNormals();
  const normal = geo.getAttribute('normal') as THREE.BufferAttribute;
  const tones = new Float32Array(pos.count * 3);
  const light = new THREE.Vector3(0.35, 0.82, 0.45).normalize();
  for (let i = 0; i < pos.count; i++) {
    const lit = p.fromBufferAttribute(normal, i).dot(light);
    tones.fill(lit > 0.5 ? 1.3 : lit > -0.1 ? 0.72 : 0.3, i * 3, i * 3 + 3);
  }
  geo.setAttribute('color', new THREE.BufferAttribute(tones, 3));
  return geo;
}

function createJaggedLightningGeo(seed: number): THREE.BufferGeometry {
  const pts: THREE.Vector3[] = [];
  const segs = 14;
  const phaseX = seed * 3.17;
  const phaseZ = seed * 5.41 + 19.2;
  for (let i = 0; i <= segs; i++) {
    const t = i / segs;
    const envelope = Math.sin(t * Math.PI);
    const amp = envelope * 0.62;
    const nX = sampleSimplexFbm3D(t * 2.65 + phaseX, seed * 0.83, phaseZ * 0.35);
    const nZ = sampleSimplexFbm3D(phaseX * 0.45, t * 2.65 + phaseZ, seed * 1.19 + 7.4);
    // Sharp plasma kink modulation on top of coherent 3D simplex displacement
    const kinkX = Math.sign(nX) * Math.pow(Math.abs(nX), 0.82);
    const kinkZ = Math.sign(nZ) * Math.pow(Math.abs(nZ), 0.82);
    pts.push(new THREE.Vector3(kinkX * amp, t * 4.4, kinkZ * amp));
  }
  const curve = new THREE.CatmullRomCurve3(pts);
  return new THREE.TubeGeometry(curve, 22, 0.062, 5, false);
}

function createGroundCraterTexture(): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const cx = size * 0.5;
  const cy = size * 0.5;

  ctx.clearRect(0, 0, size, size);

  // 1. Dark anime scorched crater basin
  const scorch = ctx.createRadialGradient(cx, cy, 4, cx, cy, 114);
  scorch.addColorStop(0, 'rgba(14, 10, 12, 0.92)');
  scorch.addColorStop(0.38, 'rgba(26, 20, 22, 0.72)');
  scorch.addColorStop(0.72, 'rgba(24, 18, 20, 0.28)');
  scorch.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = scorch;
  ctx.beginPath();
  ctx.arc(cx, cy, 116, 0, Math.PI * 2);
  ctx.fill();

  // 2. Jagged concentric shock/fracture rings (white highlight over dark ink rim so tintHex pops)
  for (const ring of [
    { r: 34, wDark: 4.5, wLight: 1.8, alpha: 0.9 },
    { r: 64, wDark: 3.6, wLight: 1.4, alpha: 0.78 },
    { r: 94, wDark: 2.8, wLight: 1.1, alpha: 0.6 },
  ]) {
    ctx.beginPath();
    const steps = 28;
    for (let i = 0; i <= steps; i++) {
      const a = (i / steps) * Math.PI * 2;
      const jitter = ring.r + Math.sin(i * 4.3 + ring.r) * 4.2 + Math.cos(i * 7.1) * 2.1;
      const px = cx + Math.cos(a) * jitter;
      const py = cy + Math.sin(a) * jitter;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.strokeStyle = `rgba(12, 10, 12, ${ring.alpha})`;
    ctx.lineWidth = ring.wDark;
    ctx.stroke();

    ctx.strokeStyle = `rgba(255, 255, 255, ${ring.alpha * 0.72})`;
    ctx.lineWidth = ring.wLight;
    ctx.stroke();
  }

  // 3. Sharp radial anime ground fracture rays with bright inner fissure energy
  const rays = 16;
  for (let i = 0; i < rays; i++) {
    const baseAngle = (i / rays) * Math.PI * 2 + (i % 2 === 0 ? 0.08 : -0.06);
    const maxLen = 76 + ((i * 29) % 42);
    const pts: Array<[number, number]> = [[cx, cy]];
    let curR = 8;
    let curA = baseAngle;
    while (curR < maxLen) {
      curR += 15 + ((i + Math.round(curR)) % 7);
      curA += Math.sin(curR * 0.24 + i * 1.9) * 0.14;
      pts.push([cx + Math.cos(curA) * curR, cy + Math.sin(curA) * curR]);
    }

    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.beginPath();
    for (let p = 0; p < pts.length; p++) {
      if (p === 0) ctx.moveTo(pts[p][0], pts[p][1]);
      else ctx.lineTo(pts[p][0], pts[p][1]);
    }
    ctx.strokeStyle = 'rgba(10, 8, 10, 0.94)';
    ctx.lineWidth = i % 2 === 0 ? 4.4 : 3.0;
    ctx.stroke();

    ctx.strokeStyle = i % 2 === 0 ? 'rgba(255, 255, 255, 0.9)' : 'rgba(255, 255, 255, 0.62)';
    ctx.lineWidth = i % 2 === 0 ? 1.7 : 1.05;
    ctx.stroke();
  }

  // 4. White-hot shock core & outer shock ring halo (multiplied cleanly by mat.color tintHex)
  const coreGlow = ctx.createRadialGradient(cx, cy, 1, cx, cy, 34);
  coreGlow.addColorStop(0, 'rgba(255, 255, 255, 0.95)');
  coreGlow.addColorStop(0.45, 'rgba(255, 255, 255, 0.42)');
  coreGlow.addColorStop(1, 'rgba(255, 255, 255, 0)');
  ctx.fillStyle = coreGlow;
  ctx.beginPath();
  ctx.arc(cx, cy, 34, 0, Math.PI * 2);
  ctx.fill();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function createCrossFlareTexture(): THREE.CanvasTexture {
  const width = 128;
  const height = 64;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d')!;
  const cx = width * 0.5;
  const cy = height * 0.5;

  ctx.clearRect(0, 0, width, height);

  // Soft outer additive diamond bloom
  const bloom = ctx.createRadialGradient(cx, cy, 1, cx, cy, 32);
  bloom.addColorStop(0, 'rgba(255, 255, 255, 0.92)');
  bloom.addColorStop(0.35, 'rgba(255, 255, 255, 0.45)');
  bloom.addColorStop(1, 'rgba(255, 255, 255, 0)');
  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(2.0, 0.55);
  ctx.fillStyle = bloom;
  ctx.beginPath();
  ctx.arc(0, 0, 32, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Sharp Sakuga diamond lens-flare blade
  const grad = ctx.createLinearGradient(0, cy, width, cy);
  grad.addColorStop(0, 'rgba(255, 255, 255, 0)');
  grad.addColorStop(0.24, 'rgba(255, 255, 255, 0.68)');
  grad.addColorStop(0.5, 'rgba(255, 255, 255, 1)');
  grad.addColorStop(0.76, 'rgba(255, 255, 255, 0.68)');
  grad.addColorStop(1, 'rgba(255, 255, 255, 0)');

  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.moveTo(2, cy);
  ctx.quadraticCurveTo(cx - 10, cy - 3, cx, cy - 12);
  ctx.quadraticCurveTo(cx + 10, cy - 3, width - 2, cy);
  ctx.quadraticCurveTo(cx + 10, cy + 3, cx, cy + 12);
  ctx.quadraticCurveTo(cx - 10, cy + 3, 2, cy);
  ctx.closePath();
  ctx.fill();

  // Razor white-hot spine
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.moveTo(8, cy);
  ctx.lineTo(cx, cy - 3.5);
  ctx.lineTo(width - 8, cy);
  ctx.lineTo(cx, cy + 3.5);
  ctx.closePath();
  ctx.fill();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Jump Force Realistic Volumetric 3D Energy + GPU Particle (`three.quarks`) +
 * Ribbon Trail (`meshline`) + Coherent 3D Simplex Lightning (`simplex-noise`) VFX Engine:
 * - Sky-piercing GLSL plasma pillars & supernova domes
 * - Spiralling 3D Mach sonic/flame shock-cones on strikes & dashes
 * - GPU-tapered 3D anime slash crescent ribbons & real-time weapon/limb trails (`CombatTrailEngine`)
 * - Multi-octave 3D simplex-displaced jagged volumetric Haki/lightning bolts & plasma filaments
 * - Ballistic glowing magma-cracked 3D arena stone debris
 * - Elemental GPU particle bursts (`three.quarks`: sparks, embers, frost, plasma, dark vortex, Nika sun, water, wind)
 */
/** Slash core rim colour = the slash accent (the analytic core adds the white-hot spine). */
function slotRimColor(mat: THREE.MeshBasicMaterial, accentHex: number): void {
  slashRimColor(mat.color, accentHex);
}

/** Saturated accent per elemental skill type for the shared GPU impact layer. */
const ELEMENT_FX_ACCENT: Record<ElementalVFXType, number> = {
  haki: 0xff1e3c,
  fire: 0xff7a1a,
  magma: 0xff4d00,
  ice: 0x9fe8ff,
  lightning: 0x9fdcff,
  water: 0x38bdf8,
  dark: 0x9b5cff,
  nika: 0xfff3a8,
  wind: 0x5eead4,
};

export class VFXManager {
  public readonly group = new THREE.Group();
  public readonly trails = new CombatTrailEngine();
  private quarksRenderer = new BatchedRenderer();
  private quarksSparkPool: PooledQuarksBurst[] = [];
  private quarksSlashPool: PooledQuarksBurst[] = [];
  private quarksLightningPool: PooledQuarksBurst[] = [];
  private quarksEmberPool: PooledQuarksBurst[] = [];
  private quarksFrostPool: PooledQuarksBurst[] = [];
  private quarksPlasmaPool: PooledQuarksBurst[] = [];
  private quarksDarkVortexPool: PooledQuarksBurst[] = [];
  private quarksNikaSunPool: PooledQuarksBurst[] = [];
  private quarksWaterPool: PooledQuarksBurst[] = [];
  private quarksWindPool: PooledQuarksBurst[] = [];
  private sparkCursor = 0;
  private slashCursor = 0;
  private lightningCursor = 0;
  private emberCursor = 0;
  private frostCursor = 0;
  private plasmaCursor = 0;
  private darkVortexCursor = 0;
  private nikaSunCursor = 0;
  private waterCursor = 0;
  private windCursor = 0;
  private lightningSeedCounter = 1;
  /** The camera. In a close shot rocks, bolts and arcs keep out of the space between it and the fighter. */
  public lens: THREE.Object3D | null = null;
  private quarksActiveCooldown = 0;
  private quarksInitialized = false;
  private elapsed = 0;

  private spritePools: Record<SpriteKind, PooledSprite[]> = {
    impact: [],
    fire: [],
    haki: [],
    cloud: [],
    slash: [],
    ring: [],
  };
  private ringPool: PooledRing[] = [];
  private slashArcPool: PooledSlashArc[] = [];
  private domePool: PooledPlasmaDome[] = [];
  private pillarPool: PooledEnergyPillar[] = [];
  private sonicConePool: PooledSonicCone[] = [];
  private lightning3DPool: PooledLightningBolt3D[] = [];
  private rockPool: PooledRockShard[] = [];
  private skillLightPool: PooledSkillLight[] = [];
  private slashCagePool: PooledSlashCage[] = [];
  private lightningCagePool: PooledLightningCage[] = [];
  private additiveSigPool: PooledSignatureMesh[] = [];
  private solidSigPool: PooledSignatureMesh[] = [];
  private navalShellPool: PooledNavalShell[] = [];
  private gaonBeamPool: PooledGaonBeam[] = [];
  private conquerorCataclysmPool: PooledConquerorCataclysm[] = [];
  private gear5ToonStarPool: PooledGear5ToonStarBurst[] = [];
  private mobaTowerShotPool: PooledMobaTowerShot[] = [];
  private mobaRespawnRingPool: PooledMobaRespawnRing[] = [];
  private riverRipplePool: PooledRiverRipple[] = [];
  private bushLeafPool: PooledBushLeafBurst[] = [];
  private mobaPingBeamPool: PooledMobaPingBeam[] = [];
  private groundCraterPool: PooledGroundCrater[] = [];
  private crossFlarePool: PooledCrossFlare[] = [];
  private impactStreakPool: PooledImpactStreak[] = [];
  private mobaTowerShotCursor = 0;
  private mobaRespawnRingCursor = 0;
  private riverRippleCursor = 0;
  private bushLeafCursor = 0;
  private mobaPingBeamCursor = 0;
  private groundCraterCursor = 0;
  private crossFlareCursor = 0;
  private impactStreakCursor = 0;
  private cataclysmCursor = 0;
  private toonStarCursor = 0;
  private navalShellCursor = 0;
  private gaonBeamCursor = 0;
  private addSigCursor = 0;
  private solidSigCursor = 0;
  private lightCursor = 0;

  private ringGeo = new THREE.PlaneGeometry(1, 1);
  private groundCraterGeo = new THREE.PlaneGeometry(1, 1);
  private impactStreakGeo = new THREE.CylinderGeometry(0.03, 0.005, 1.0, 4);
  private razorLineGeo = new THREE.CylinderGeometry(0.022, 0.022, 5.6, 5);
  private cageTorusGeo = new THREE.TorusGeometry(2.35, 0.065, 8, 28);
  private slashOuterGeo = new THREE.RingGeometry(
    1.15,
    2.95,
    24,
    2,
    -Math.PI * 0.48,
    Math.PI * 0.96
  );
  private slashCoreGeo = new THREE.RingGeometry(
    1.65,
    2.35,
    22,
    1,
    -Math.PI * 0.44,
    Math.PI * 0.88
  );
  private domeGeo = new THREE.SphereGeometry(1, 22, 16, 0, Math.PI * 2, 0, Math.PI * 0.56);
  private pillarOuterGeo = new THREE.CylinderGeometry(1, 1.25, 1, 20, 6, true);
  private sonicConeGeo = new THREE.ConeGeometry(1.15, 2.8, 20, 5, true);
  private rockGeo = createStoneChunkGeo(0.24);
  private lightningGeos: THREE.BufferGeometry[] = [];
  private quarksMats: THREE.Material[] = [];
  private groundCraterTexture: THREE.CanvasTexture;
  private crossFlareTexture: THREE.CanvasTexture;

  constructor(private assets: LoadedAssets) {
    this.ringGeo.rotateX(-Math.PI / 2);
    this.groundCraterGeo.rotateX(-Math.PI / 2);
    this.impactStreakGeo.rotateX(Math.PI / 2);
    this.pillarOuterGeo.translate(0, 0.5, 0);
    // Orient sonic cone so tip points forward (+Z) and flared wake opens backward (-Z)
    this.sonicConeGeo.rotateX(Math.PI * 0.5);
    this.groundCraterTexture = createGroundCraterTexture();
    this.crossFlareTexture = createCrossFlareTexture();

    this.group.add(this.quarksRenderer);
    this.group.add(this.trails.group, this.combos.art.group, this.combos.ribbons.mesh, this.strikes.mesh, this.ultimateWarnings.group, this.ultimateArt.group, this.stepArt.group, this.moves.group);
    this.group.add(this.particles.group);
    this.group.add(this.mobaMoments.group);

    this.initSpritePool('impact', this.burst, 26, THREE.AdditiveBlending);
    this.initSpritePool('fire', this.assets.vfxFireBurst, 42, THREE.AdditiveBlending);
    this.initSpritePool('haki', this.assets.vfxHakiLightning, 36, THREE.NormalBlending);
    this.initSpritePool('cloud', this.assets.vfxNikaCloud, 40, THREE.NormalBlending);
    this.initSpritePool('slash', this.assets.vfxSlashArc, 28, THREE.AdditiveBlending);
    this.initSpritePool('ring', this.assets.vfxShockwaveRing, 24, THREE.AdditiveBlending);

    // Perf: Lazy-init 10 three.quarks ParticleSystem pools after Lobby Frame 0 or on first burst!
    // Call ensureQuarksInitialized() during idle warm-up or inside fireQuarksBurst().

    // 1. Ground/Air 3D shockwave planes
    for (let i = 0; i < 22; i++) {
      const mat = new THREE.MeshBasicMaterial({
        map: this.assets.vfxShockwaveRing,
        transparent: true,
        opacity: 0,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        side: THREE.DoubleSide,
      });
      installAnalyticRing(mat);
      const mesh = new THREE.Mesh(this.ringGeo, mat);
      mesh.visible = false;
      this.group.add(mesh);
      this.ringPool.push({
        active: false,
        mesh,
        mat,
        life: 0,
        maxLife: 0.4,
        startScale: 1,
        endScale: 8,
        baseOpacity: 0.9,
      });
    }

    // 2. Dual-Layer Jump Force Plasma Slash Crescents (Outer GLSL plasma + White-hot razor core)
    for (let i = 0; i < 18; i++) {
      const grp = new THREE.Group();
      const outerMat = createVolumetricPlasmaShader(0x38bdf8, 0xffffff);
      const coreMat = new THREE.MeshBasicMaterial({
        map: this.assets.vfxSlashArc,
        color: 0xffffff,
        transparent: true,
        opacity: 0,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        side: THREE.DoubleSide,
      });
      installAnalyticSlashCore(coreMat, 1.65, 2.35, -Math.PI * 0.44, Math.PI * 0.88);
      const outerMesh = new THREE.Mesh(this.slashOuterGeo, outerMat);
      const coreMesh = new THREE.Mesh(this.slashCoreGeo, coreMat);
      grp.add(outerMesh, coreMesh);
      grp.visible = false;
      this.group.add(grp);
      this.slashArcPool.push({
        active: false,
        group: grp,
        outerMat,
        coreMat,
        life: 0,
        maxLife: 0.28,
        startScale: 0.85,
        endScale: 2.35,
        spinSpeed: 8.5,
      });
    }

    // 3. Volumetric Supernova Plasma Domes (explosions, heavy slams, Ultimates)
    for (let i = 0; i < 10; i++) {
      const mat = createVolumetricPlasmaShader(0xf97316, 0xfef08a, 'dome');
      const mesh = new THREE.Mesh(this.domeGeo, mat);
      mesh.visible = false;
      this.group.add(mesh);
      this.domePool.push({
        active: false,
        mesh,
        mat,
        life: 0,
        maxLife: 0.45,
        startScale: 0.8,
        endScale: 6.5,
      });
    }

    // 4. Sky-Piercing Volumetric Energy Pillars (Transformations, Ultimates, Conqueror's Burst)
    for (let i = 0; i < 6; i++) {
      const grp = new THREE.Group();
      const outerMat = createVolumetricPlasmaShader(0xef4444, 0xffffff, 'beam');
      grp.add(new THREE.Mesh(this.pillarOuterGeo, outerMat));
      grp.visible = false;
      this.group.add(grp);
      this.pillarPool.push({
        active: false,
        group: grp,
        outerMat,
        life: 0,
        maxLife: 0.65,
        baseRadius: 2.2,
        height: 18,
      });
    }

    // 5. Spiralling 3D Mach Sonic / Flame Shockwave Cones (punches, kicks, dashes)
    for (let i = 0; i < 12; i++) {
      const mat = createVolumetricPlasmaShader(0xfbbf24, 0xffffff, 'dome');
      const mesh = new THREE.Mesh(this.sonicConeGeo, mat);
      mesh.visible = false;
      this.group.add(mesh);
      this.sonicConePool.push({
        active: false,
        mesh,
        mat,
        vel: new THREE.Vector3(),
        life: 0,
        maxLife: 0.26,
        startScale: 0.85,
        endScale: 1.95,
      });
    }

    // 6. Real 3D Organic Simplex-Noise Jagged Volumetric Lightning Bolt Tubes
    for (let g = 0; g < 8; g++) {
      this.lightningGeos.push(createJaggedLightningGeo(g + 1));
    }
    for (let i = 0; i < 24; i++) {
      const grp = new THREE.Group();
      const geo = this.lightningGeos[i % this.lightningGeos.length];
      const outerMat = new THREE.MeshBasicMaterial({
        color: 0xef4444,
        transparent: true,
        opacity: 0.9,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      const coreMat = new THREE.MeshBasicMaterial({
        color: 0xffffff,
        transparent: true,
        opacity: 0.96,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      const outerBolt = new THREE.Mesh(geo, outerMat);
      outerBolt.scale.set(1.85, 1, 1.85);
      const coreBolt = new THREE.Mesh(geo, coreMat);
      grp.add(outerBolt, coreBolt);
      grp.visible = false;
      this.group.add(grp);
      this.lightning3DPool.push({
        active: false,
        group: grp,
        outerMat,
        coreMat,
        life: 0,
        maxLife: 0.22,
        noiseSeed: (i + 1) * 2.37,
        baseYaw: 0,
      });
    }

    // 7. Ballistic 3D Glowing Arena Stone Shards (unlit MeshBasicMaterial: 0 PBR fragment cost, 0 shadow pass!)
    for (let i = 0; i < 36; i++) {
      const mat = new THREE.MeshBasicMaterial({
        color: 0xf97316,
        vertexColors: true,
      });
      const mesh = new THREE.Mesh(this.rockGeo, mat);
      mesh.castShadow = false;
      mesh.receiveShadow = false;
      mesh.visible = false;
      this.group.add(mesh);
      this.rockPool.push({
        active: false,
        mesh,
        mat,
        vel: new THREE.Vector3(),
        rotSpeed: new THREE.Vector3(),
        life: 0,
        maxLife: 0.85,
        baseScale: 1,
        size: new THREE.Vector3(1, 1, 1),
      });
    }

    // 8. 6 Pooled Zero-Shader-Recompile Volumetric Skill Flash Halos (replaces dynamic PointLights!)
    for (let i = 0; i < 6; i++) {
      const grp = new THREE.Group();
      const airMat = new THREE.MeshBasicMaterial({
        color: 0xffffff,
        transparent: true,
        opacity: 0,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      const groundMat = new THREE.MeshBasicMaterial({
        map: this.assets.vfxShockwaveRing,
        color: 0xffffff,
        transparent: true,
        opacity: 0,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        side: THREE.DoubleSide,
      });
      const airSphere = new THREE.Mesh(SHARED_SPHERE_GEO, airMat);
      airSphere.castShadow = false;
      airSphere.receiveShadow = false;
      const groundDisc = new THREE.Mesh(this.ringGeo, groundMat);
      groundDisc.castShadow = false;
      groundDisc.receiveShadow = false;
      groundDisc.position.y = -1.05;
      grp.add(airSphere, groundDisc);
      grp.visible = false;
      this.group.add(grp);
      this.skillLightPool.push({
        active: false,
        group: grp,
        airMat,
        groundMat,
        life: 0,
        maxLife: 0.32,
        peakOpacity: 0.24,
        baseRadius: 2.8,
      });
    }

    // 9. Zoro 100-Slash Frozen Space Cage ("Trăm Nhát Tĩnh Lặng" / Asura Hundred-Slash Maelstrom)
    for (let c = 0; c < 2; c++) {
      const grp = new THREE.Group();
      const bladeMat = new THREE.MeshBasicMaterial({
        color: 0x22c55e,
        transparent: true,
        opacity: 0.9,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      const coreMat = new THREE.MeshBasicMaterial({
        color: 0xffffff,
        transparent: true,
        opacity: 0.96,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      for (let b = 0; b < 14; b++) {
        const lineGrp = new THREE.Group();
        const outer = new THREE.Mesh(this.razorLineGeo, bladeMat);
        outer.scale.set(2.45, 1, 2.45);
        const core = new THREE.Mesh(this.razorLineGeo, coreMat);
        lineGrp.add(outer, core);
        lineGrp.position.set(
          Math.sin(b * 2.1) * 1.15,
          1.45 + Math.cos(b * 1.7) * 0.95,
          Math.cos(b * 2.9) * 1.15
        );
        lineGrp.rotation.set(b * 0.83, b * 1.31, b * 0.57);
        grp.add(lineGrp);
      }
      grp.visible = false;
      this.group.add(grp);
      this.slashCagePool.push({
        active: false,
        group: grp,
        bladeMat,
        coreMat,
        life: 0,
        maxLife: 0.78,
        detonated: false,
        colorHex: 0x22c55e,
      });
    }

    // 10. Sanji Electrified Lightning-Flame Prison Cage ("Ngục Hỏa Tiễn Điện")
    for (let c = 0; c < 2; c++) {
      const grp = new THREE.Group();
      const ringMat = new THREE.MeshBasicMaterial({
        color: 0x38bdf8,
        transparent: true,
        opacity: 0.92,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      const rings: THREE.Mesh[] = [];
      for (let r = 0; r < 5; r++) {
        const torus = new THREE.Mesh(this.cageTorusGeo, ringMat);
        torus.position.y = 1.65;
        torus.rotation.set((r * Math.PI) / 5, (r * Math.PI) / 3, r * 0.45);
        grp.add(torus);
        rings.push(torus);
      }
      grp.visible = false;
      this.group.add(grp);
      this.lightningCagePool.push({
        active: false,
        group: grp,
        rings,
        ringMat,
        life: 0,
        maxLife: 0.82,
        detonated: false,
        colorHex: 0x38bdf8,
      });
    }

    // 11. Pre-allocated Hero-Signature 3D Skill Mesh Pools (48 Additive + 20 Dark/Solid — 0 GC, 0 Shader Recompiles!)
    for (let i = 0; i < 48; i++) {
      const mat = new THREE.MeshBasicMaterial({
        color: 0xffffff,
        transparent: true,
        opacity: 0,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        side: THREE.DoubleSide,
      });
      const mesh = new THREE.Mesh(SHARED_SPHERE_GEO, mat);
      mesh.castShadow = false;
      mesh.receiveShadow = false;
      mesh.frustumCulled = false;
      mesh.visible = false;
      this.group.add(mesh);
      this.additiveSigPool.push({
        active: false,
        mesh,
        mat,
        vel: new THREE.Vector3(),
        rotVel: new THREE.Vector3(),
        startScale: new THREE.Vector3(1, 1, 1),
        endScale: new THREE.Vector3(1, 1, 1),
        life: 0,
        maxLife: 0.35,
        baseOpacity: 0.9,
      });
    }
    for (let i = 0; i < 20; i++) {
      const mat = new THREE.MeshBasicMaterial({
        color: 0x09090b,
        transparent: true,
        opacity: 0,
        blending: THREE.NormalBlending,
        depthWrite: false,
        side: THREE.DoubleSide,
      });
      const mesh = new THREE.Mesh(SHARED_SPHERE_GEO, mat);
      mesh.castShadow = false;
      mesh.receiveShadow = false;
      mesh.frustumCulled = false;
      mesh.visible = false;
      this.group.add(mesh);
      this.solidSigPool.push({
        active: false,
        mesh,
        mat,
        vel: new THREE.Vector3(),
        rotVel: new THREE.Vector3(),
        startScale: new THREE.Vector3(1, 1, 1),
        endScale: new THREE.Vector3(1, 1, 1),
        life: 0,
        maxLife: 0.35,
        baseOpacity: 0.92,
      });
    }

    // 12. Pre-allocated Multi-Salvo 3D Flagship Artillery Shells & Torpedoes (18 slots — 0 GC, 0 PointLight!)
    for (let i = 0; i < 18; i++) {
      const grp = new THREE.Group();
      grp.frustumCulled = false;
      const coreMat = new THREE.MeshBasicMaterial({
        color: 0xffffff,
        transparent: true,
        opacity: 0.96,
      });
      const wakeMat = new THREE.MeshBasicMaterial({
        color: 0xfbbf24,
        transparent: true,
        opacity: 0.86,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        side: THREE.DoubleSide,
      });
      const haloMat = new THREE.MeshBasicMaterial({
        color: 0xffffff,
        transparent: true,
        opacity: 0.88,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        side: THREE.DoubleSide,
      });
      const coreMesh = new THREE.Mesh(SHARED_SPHERE_GEO, coreMat);
      coreMesh.scale.set(0.46, 0.46, 0.72);
      coreMesh.frustumCulled = false;
      const wakeMesh = new THREE.Mesh(SHARED_FORWARD_CONE_GEO, wakeMat);
      wakeMesh.position.z = -1.45;
      wakeMesh.scale.set(0.62, 0.62, 3.1);
      wakeMesh.frustumCulled = false;
      const haloMesh = new THREE.Mesh(SHARED_SHOCKWAVE_RING_GEO, haloMat);
      haloMesh.scale.setScalar(0.82);
      haloMesh.frustumCulled = false;
      grp.add(coreMesh, wakeMesh, haloMesh);
      grp.visible = false;
      this.group.add(grp);
      this.navalShellPool.push({
        active: false,
        group: grp,
        coreMesh,
        wakeMesh,
        haloMesh,
        coreMat,
        wakeMat,
        haloMat,
        startPos: new THREE.Vector3(),
        endPos: new THREE.Vector3(),
        arcHeight: 8.5,
        delay: 0,
        elapsed: 0,
        flightDuration: 0.42,
        archetype: 'HEAL_SPEED',
        accentHex: 0x38bdf8,
        secondaryHex: 0xf8fafc,
        impacted: false,
      });
    }

    // 13. Pre-allocated Sweeping 3D Gaon Cannon Solar Energy Beams (2 slots — 0 GC, 0 PointLight!)
    for (let i = 0; i < 2; i++) {
      const grp = new THREE.Group();
      grp.frustumCulled = false;
      const outerMat = new THREE.MeshBasicMaterial({
        color: 0xfbbf24,
        transparent: true,
        opacity: 0.88,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        side: THREE.DoubleSide,
      });
      const coreMat = new THREE.MeshBasicMaterial({
        color: 0xffffff,
        transparent: true,
        opacity: 0.96,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      const ringMat = new THREE.MeshBasicMaterial({
        color: 0xef4444,
        transparent: true,
        opacity: 0.9,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        side: THREE.DoubleSide,
      });
      const outerMesh = new THREE.Mesh(SHARED_BEAM_CYL_GEO, outerMat);
      outerMesh.frustumCulled = false;
      const coreMesh = new THREE.Mesh(SHARED_BEAM_CYL_GEO, coreMat);
      coreMesh.frustumCulled = false;
      const muzzleRing = new THREE.Mesh(SHARED_SHOCKWAVE_RING_GEO, ringMat);
      muzzleRing.frustumCulled = false;
      grp.add(outerMesh, coreMesh, muzzleRing);
      grp.visible = false;
      this.group.add(grp);
      this.gaonBeamPool.push({
        active: false,
        group: grp,
        outerMesh,
        coreMesh,
        muzzleRing,
        outerMat,
        coreMat,
        ringMat,
        originPos: new THREE.Vector3(),
        sweepStart: new THREE.Vector3(),
        sweepEnd: new THREE.Vector3(),
        life: 0,
        maxLife: 0.92,
        nextShockTime: 0,
        accentHex: 0xfbbf24,
        secondaryHex: 0xef4444,
      });
    }

    // 14. Pre-allocated Conqueror's Haki Transformation Cataclysm Pool (2 slots x 16 2-layer 3D bolts — 0 GC, 0 PointLight!)
    _vfxColorCore.setHex(0x050005);
    _vfxColorGlow.setHex(0xff002b);
    for (let i = 0; i < 2; i++) {
      const grp = new THREE.Group();
      grp.frustumCulled = false;

      const glowMat = new THREE.MeshBasicMaterial({
        color: 0xffffff,
        transparent: true,
        opacity: 0.94,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        side: THREE.DoubleSide,
      });
      const coreMat = new THREE.MeshBasicMaterial({
        color: 0xffffff,
        transparent: true,
        opacity: 0.98,
        blending: THREE.NormalBlending,
        depthWrite: false,
        side: THREE.DoubleSide,
      });
      const glowMesh = new THREE.InstancedMesh(
        SHARED_LIGHTNING_SEG_CYL_GEO,
        glowMat,
        CATACLYSM_MAX_INSTANCES
      );
      const coreMesh = new THREE.InstancedMesh(
        SHARED_LIGHTNING_SEG_CYL_GEO,
        coreMat,
        CATACLYSM_MAX_INSTANCES
      );
      glowMesh.frustumCulled = false;
      coreMesh.frustumCulled = false;
      glowMesh.renderOrder = 2;
      coreMesh.renderOrder = 3;
      for (let k = 0; k < CATACLYSM_MAX_INSTANCES; k++) {
        glowMesh.setMatrixAt(k, _vfxZeroMat4);
        coreMesh.setMatrixAt(k, _vfxZeroMat4);
        glowMesh.setColorAt(k, _vfxColorGlow);
        coreMesh.setColorAt(k, _vfxColorCore);
      }
      glowMesh.count = 0;
      coreMesh.count = 0;

      const scorchRingMat = new THREE.MeshBasicMaterial({
        color: 0x050005,
        transparent: true,
        opacity: 0,
        blending: THREE.NormalBlending,
        depthWrite: false,
        side: THREE.DoubleSide,
      });
      const scorchRingMesh = new THREE.Mesh(SHARED_MANGA_INK_RING_GEO, scorchRingMat);
      scorchRingMesh.rotation.x = -Math.PI * 0.5;
      scorchRingMesh.position.y = 0.06;
      scorchRingMesh.frustumCulled = false;

      const scorchRimMat = new THREE.MeshBasicMaterial({
        color: 0xff002b,
        transparent: true,
        opacity: 0,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        side: THREE.DoubleSide,
      });
      const scorchRimMesh = new THREE.Mesh(SHARED_MANGA_INK_RING_GEO, scorchRimMat);
      scorchRimMesh.rotation.x = -Math.PI * 0.5;
      scorchRimMesh.position.y = 0.08;
      scorchRimMesh.frustumCulled = false;

      const shockTorusMat = new THREE.MeshBasicMaterial({
        color: 0xff002b,
        transparent: true,
        opacity: 0,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        side: THREE.DoubleSide,
      });
      const shockTorusMesh = new THREE.Mesh(SHARED_SHOCKWAVE_RING_GEO, shockTorusMat);
      shockTorusMesh.rotation.x = Math.PI * 0.5;
      shockTorusMesh.position.y = 0.14;
      shockTorusMesh.frustumCulled = false;

      grp.add(scorchRingMesh, scorchRimMesh, shockTorusMesh, glowMesh, coreMesh);
      grp.visible = false;
      this.group.add(grp);
      this.conquerorCataclysmPool.push({
        active: false,
        group: grp,
        coreMesh,
        glowMesh,
        coreMat,
        glowMat,
        scorchRingMesh,
        scorchRingMat,
        scorchRimMesh,
        scorchRimMat,
        shockTorusMesh,
        shockTorusMat,
        origin: new THREE.Vector3(),
        radius: 14,
        glowHex: 0xff002b,
        boltCount: CATACLYSM_MAX_BOLTS,
        life: 0,
        maxLife: 0.85,
        regenTimer: 0,
        rngState: 9101 + i * 7919,
      });
    }

    // 16. Pre-allocated Gear 5 Toon Star + Manga Ink Ring + Conqueror Lightning Spark Pool (10 slots — 0 GC!)
    for (let i = 0; i < 10; i++) {
      const grp = new THREE.Group();
      grp.frustumCulled = false;

      const goldMat = new THREE.MeshBasicMaterial({
        color: 0xfde047,
        transparent: true,
        opacity: 1,
      });
      const whiteMat = new THREE.MeshBasicMaterial({
        color: 0xffffff,
        transparent: true,
        opacity: 1,
      });

      const stars: ToonStarSlot[] = [];
      for (let s = 0; s < TOON_STAR_COUNT; s++) {
        const starMesh = new THREE.Mesh(SHARED_TOON_STAR_3D_GEO, s % 2 === 0 ? goldMat : whiteMat);
        starMesh.frustumCulled = false;
        grp.add(starMesh);
        stars.push({
          mesh: starMesh,
          vel: new THREE.Vector3(),
          spin: new THREE.Vector3(),
          baseScale: 0.65,
          squash: 0,
        });
      }

      const inkGroup = new THREE.Group();
      inkGroup.frustumCulled = false;
      const inkBlackRingMat = new THREE.MeshBasicMaterial({
        color: 0x050005,
        transparent: true,
        opacity: 0,
        blending: THREE.NormalBlending,
        depthWrite: false,
        side: THREE.DoubleSide,
      });
      const inkWhiteRingMat = new THREE.MeshBasicMaterial({
        color: 0xffffff,
        transparent: true,
        opacity: 0,
        blending: THREE.NormalBlending,
        depthWrite: false,
        side: THREE.DoubleSide,
      });
      const inkBlackRingMesh = new THREE.Mesh(SHARED_MANGA_INK_RING_GEO, inkBlackRingMat);
      inkBlackRingMesh.frustumCulled = false;
      inkBlackRingMesh.renderOrder = 2;
      const inkWhiteRingMesh = new THREE.Mesh(SHARED_MANGA_INK_RING_GEO, inkWhiteRingMat);
      inkWhiteRingMesh.position.z = 0.02;
      inkWhiteRingMesh.frustumCulled = false;
      inkWhiteRingMesh.renderOrder = 3;
      inkGroup.add(inkBlackRingMesh, inkWhiteRingMesh);
      grp.add(inkGroup);

      const glowMat = new THREE.MeshBasicMaterial({
        color: 0xffffff,
        transparent: true,
        opacity: 0.96,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        side: THREE.DoubleSide,
      });
      const coreMat = new THREE.MeshBasicMaterial({
        color: 0xffffff,
        transparent: true,
        opacity: 0.98,
        blending: THREE.NormalBlending,
        depthWrite: false,
        side: THREE.DoubleSide,
      });
      const glowMesh = new THREE.InstancedMesh(
        SHARED_LIGHTNING_SEG_CYL_GEO,
        glowMat,
        TOON_HAKI_MAX_INSTANCES
      );
      const coreMesh = new THREE.InstancedMesh(
        SHARED_LIGHTNING_SEG_CYL_GEO,
        coreMat,
        TOON_HAKI_MAX_INSTANCES
      );
      glowMesh.frustumCulled = false;
      coreMesh.frustumCulled = false;
      glowMesh.renderOrder = 2;
      coreMesh.renderOrder = 3;
      for (let k = 0; k < TOON_HAKI_MAX_INSTANCES; k++) {
        glowMesh.setMatrixAt(k, _vfxZeroMat4);
        coreMesh.setMatrixAt(k, _vfxZeroMat4);
        glowMesh.setColorAt(k, _vfxColorGlow);
        coreMesh.setColorAt(k, _vfxColorCore);
      }
      glowMesh.count = 0;
      coreMesh.count = 0;
      grp.add(glowMesh, coreMesh);

      grp.visible = false;
      this.group.add(grp);
      this.gear5ToonStarPool.push({
        active: false,
        group: grp,
        stars,
        goldMat,
        whiteMat,
        inkGroup,
        inkBlackRingMesh,
        inkBlackRingMat,
        inkWhiteRingMesh,
        inkWhiteRingMat,
        coreMesh,
        glowMesh,
        coreMat,
        glowMat,
        scale: 1.0,
        floorLocalY: -1.35,
        life: 0,
        maxLife: 0.56,
        regenTimer: 0,
        rngState: 5003 + i * 2027,
      });
    }

    // 17. Pre-allocated MOBA Rift Pools (100% Object-Pooled, 0 GC, 0 PointLight!)
    for (let i = 0; i < 12; i++) {
      const grp = new THREE.Group();
      grp.frustumCulled = false;
      const coreMat = new THREE.MeshBasicMaterial({
        color: 0xfffbeb,
        transparent: true,
        opacity: 0.98,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      const haloMat = new THREE.MeshBasicMaterial({
        color: 0x38bdf8,
        transparent: true,
        opacity: 0.72,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      const ringAMat = new THREE.MeshBasicMaterial({
        color: 0xfef08a,
        transparent: true,
        opacity: 0.92,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        side: THREE.DoubleSide,
      });
      const ringBMat = new THREE.MeshBasicMaterial({
        color: 0x38bdf8,
        transparent: true,
        opacity: 0.88,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        side: THREE.DoubleSide,
      });
      const tailMat = new THREE.MeshBasicMaterial({
        color: 0x93c5fd,
        transparent: true,
        opacity: 0.72,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        side: THREE.DoubleSide,
      });
      const ribbonMat = new THREE.MeshBasicMaterial({
        color: 0x93c5fd,
        transparent: true,
        opacity: 0.82,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        side: THREE.DoubleSide,
      });

      const coreMesh = new THREE.Mesh(SHARED_SPHERE_GEO, coreMat);
      coreMesh.scale.setScalar(0.38);
      coreMesh.frustumCulled = false;

      const haloMesh = new THREE.Mesh(SHARED_SPHERE_GEO, haloMat);
      haloMesh.scale.set(0.76, 0.76, 0.92);
      haloMesh.frustumCulled = false;

      const ringAMesh = new THREE.Mesh(SHARED_SHOCKWAVE_RING_GEO, ringAMat);
      ringAMesh.scale.setScalar(0.95);
      ringAMesh.rotation.set(0.65, 0.35, 0);
      ringAMesh.frustumCulled = false;

      const ringBMesh = new THREE.Mesh(SHARED_SHOCKWAVE_RING_GEO, ringBMat);
      ringBMesh.scale.setScalar(1.16);
      ringBMesh.rotation.set(-0.65, -0.35, 0.8);
      ringBMesh.frustumCulled = false;

      const tailMesh = new THREE.Mesh(SHARED_SPEAR_CONE_GEO, tailMat);
      tailMesh.scale.set(0.46, 0.46, 2.35);
      tailMesh.position.z = -1.25;
      tailMesh.rotation.y = Math.PI;
      tailMesh.frustumCulled = false;

      const ribbonGroup = new THREE.Group();
      ribbonGroup.position.z = -0.35;
      ribbonGroup.frustumCulled = false;

      const ribbonWingA = new THREE.Mesh(SHARED_SLASH_TORUS_GEO, ribbonMat);
      ribbonWingA.scale.set(0.54, 1.5, 0.42);
      ribbonWingA.rotation.set(-Math.PI * 0.5, 0.28, 0);
      ribbonWingA.frustumCulled = false;

      const ribbonWingB = new THREE.Mesh(SHARED_SLASH_TORUS_GEO, ribbonMat);
      ribbonWingB.scale.set(0.54, 1.5, 0.42);
      ribbonWingB.rotation.set(-Math.PI * 0.5, Math.PI + 0.28, 0);
      ribbonWingB.frustumCulled = false;

      ribbonGroup.add(ribbonWingA, ribbonWingB);
      grp.add(coreMesh, haloMesh, ringAMesh, ringBMesh, tailMesh, ribbonGroup);
      grp.visible = false;
      this.group.add(grp);
      this.mobaTowerShotPool.push({
        active: false,
        group: grp,
        coreMesh,
        haloMesh,
        ringAMesh,
        ringBMesh,
        tailMesh,
        ribbonGroup,
        ribbonWingA,
        ribbonWingB,
        coreMat,
        haloMat,
        ringAMat,
        ringBMat,
        tailMat,
        ribbonMat,
        from: new THREE.Vector3(),
        to: new THREE.Vector3(),
        colorHex: 0x38bdf8,
        secondaryHex: 0x93c5fd,
        life: 0,
        maxLife: 0.34,
      });
    }

    // Recall pulses can overlap for the full 3v3 roster while crowd-control rings remain active.
    for (let i = 0; i < 18; i++) {
      const grp = new THREE.Group();
      const ringMat = new THREE.MeshBasicMaterial({
        color: 0x38bdf8,
        transparent: true,
        opacity: 0.9,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        side: THREE.DoubleSide,
      });
      const upperMat = new THREE.MeshBasicMaterial({
        color: 0xffffff,
        transparent: true,
        opacity: 0.8,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        side: THREE.DoubleSide,
      });
      const ringMesh = new THREE.Mesh(SHARED_SHOCKWAVE_RING_GEO, ringMat);
      ringMesh.rotation.x = Math.PI * 0.5;
      const upperRingMesh = new THREE.Mesh(SHARED_THIN_TORUS_GEO, upperMat);
      upperRingMesh.rotation.x = Math.PI * 0.5;
      grp.add(ringMesh, upperRingMesh);
      grp.visible = false;
      this.group.add(grp);
      this.mobaRespawnRingPool.push({
        active: false,
        group: grp,
        ringMesh,
        upperRingMesh,
        ringMat,
        upperMat,
        life: 0,
        maxLife: 0.85,
      });
    }

    for (let i = 0; i < 18; i++) {
      const grp = new THREE.Group();
      const outerMat = new THREE.MeshBasicMaterial({
        color: 0x7dd3fc,
        transparent: true,
        opacity: 0.72,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        side: THREE.DoubleSide,
      });
      const innerMat = new THREE.MeshBasicMaterial({
        color: 0xe0f2fe,
        transparent: true,
        opacity: 0.65,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        side: THREE.DoubleSide,
      });
      const outerRing = new THREE.Mesh(SHARED_THIN_TORUS_GEO, outerMat);
      outerRing.rotation.x = Math.PI * 0.5;
      const innerRing = new THREE.Mesh(SHARED_THIN_TORUS_GEO, innerMat);
      innerRing.rotation.x = Math.PI * 0.5;
      grp.add(outerRing, innerRing);
      grp.visible = false;
      this.group.add(grp);
      this.riverRipplePool.push({
        active: false,
        group: grp,
        outerRing,
        innerRing,
        outerMat,
        innerMat,
        life: 0,
        maxLife: 0.65,
      });
    }

    for (let i = 0; i < 16; i++) {
      const grp = new THREE.Group();
      const mat = new THREE.MeshBasicMaterial({
        color: 0x34d399,
        transparent: true,
        opacity: 0.9,
        depthWrite: false,
        side: THREE.DoubleSide,
      });
      const leaves: THREE.Mesh[] = [];
      const vels: THREE.Vector3[] = [];
      const spins: THREE.Vector3[] = [];
      for (let k = 0; k < 5; k++) {
        const leaf = new THREE.Mesh(SHARED_SHATTER_PLANE_GEO, mat);
        leaf.scale.set(0.28, 0.14, 1);
        grp.add(leaf);
        leaves.push(leaf);
        vels.push(new THREE.Vector3());
        spins.push(new THREE.Vector3());
      }
      grp.visible = false;
      this.group.add(grp);
      this.bushLeafPool.push({
        active: false,
        group: grp,
        leaves,
        vels,
        spins,
        mat,
        life: 0,
        maxLife: 0.55,
        rngState: 7001 + i * 1301,
      });
    }

    for (let i = 0; i < 8; i++) {
      const grp = new THREE.Group();
      const pillarMat = new THREE.MeshBasicMaterial({
        color: 0xef4444,
        transparent: true,
        opacity: 0.62,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        side: THREE.DoubleSide,
      });
      const ringMat = new THREE.MeshBasicMaterial({
        color: 0xef4444,
        transparent: true,
        opacity: 0.9,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        side: THREE.DoubleSide,
      });
      const iconMat = new THREE.MeshBasicMaterial({
        color: 0xffffff,
        transparent: true,
        opacity: 0.95,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      const pillarMesh = new THREE.Mesh(this.pillarOuterGeo, pillarMat);
      pillarMesh.scale.set(0.45, 18, 0.45);
      const ringMesh = new THREE.Mesh(SHARED_SHOCKWAVE_RING_GEO, ringMat);
      ringMesh.rotation.x = Math.PI * 0.5;
      ringMesh.position.y = 0.15;
      const iconMesh = new THREE.Mesh(SHARED_STAR_OCTA_GEO, iconMat);
      iconMesh.position.y = 5.5;
      iconMesh.scale.setScalar(0.85);
      grp.add(pillarMesh, ringMesh, iconMesh);
      grp.visible = false;
      this.group.add(grp);
      this.mobaPingBeamPool.push({
        active: false,
        group: grp,
        pillarMesh,
        ringMesh,
        iconMesh,
        pillarMat,
        ringMat,
        iconMat,
        life: 0,
        maxLife: 2.2,
      });
    }

    // 18. Pre-allocated Sakuga Ground Impact Crater Decals (18 slots — 0 GC!)
    for (let i = 0; i < 18; i++) {
      const mat = new THREE.MeshBasicMaterial({
        map: this.groundCraterTexture,
        color: 0xf97316,
        transparent: true,
        opacity: 0,
        depthWrite: false,
        polygonOffset: true,
        polygonOffsetFactor: -3,
        polygonOffsetUnits: -3,
        side: THREE.DoubleSide,
      });
      const mesh = new THREE.Mesh(this.groundCraterGeo, mat);
      mesh.visible = false;
      mesh.renderOrder = 1;
      mesh.frustumCulled = false;
      this.group.add(mesh);
      this.groundCraterPool.push({
        active: false,
        mesh,
        mat,
        life: 0,
        maxLife: 2.4,
        targetDiameter: 5.2,
      });
    }

    // 19. Pre-allocated Sakuga Crossed Double-Blade Additive Diamond Lens-Flare Groups (16 slots — 0 GC!)
    for (let i = 0; i < 16; i++) {
      const grp = new THREE.Group();
      grp.frustumCulled = false;

      const horizMat = new THREE.SpriteMaterial({
        map: this.crossFlareTexture,
        color: 0xffffff,
        transparent: true,
        opacity: 0,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      const vertMat = new THREE.SpriteMaterial({
        map: this.crossFlareTexture,
        color: 0xffffff,
        transparent: true,
        opacity: 0,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        rotation: Math.PI * 0.5,
      });
      const coreMat = new THREE.SpriteMaterial({
        map: this.burst,
        color: 0xffffff,
        transparent: true,
        opacity: 0,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });

      const horizSprite = new THREE.Sprite(horizMat);
      horizSprite.renderOrder = 4;
      const vertSprite = new THREE.Sprite(vertMat);
      vertSprite.renderOrder = 4;
      const coreSprite = new THREE.Sprite(coreMat);
      coreSprite.renderOrder = 5;

      grp.add(horizSprite, vertSprite, coreSprite);
      grp.visible = false;
      this.group.add(grp);
      this.crossFlarePool.push({
        active: false,
        group: grp,
        horizSprite,
        vertSprite,
        coreSprite,
        horizMat,
        vertMat,
        coreMat,
        life: 0,
        maxLife: 0.22,
        targetScale: 2.4,
      });
    }

    // 20. Pre-allocated Elongated Velocity-Aligned Impact Spark Needles (36 slots — 0 GC!)
    for (let i = 0; i < 36; i++) {
      const mat = new THREE.MeshBasicMaterial({
        color: 0xfef08a,
        transparent: true,
        opacity: 0,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      const mesh = new THREE.Mesh(this.impactStreakGeo, mat);
      mesh.visible = false;
      mesh.frustumCulled = false;
      this.group.add(mesh);
      this.impactStreakPool.push({
        active: false,
        mesh,
        mat,
        vel: new THREE.Vector3(),
        life: 0,
        maxLife: 0.24,
        thickness: 1.0,
      });
    }

    // Ensure zero shadow-map cost across all pooled VFX meshes
    this.group.traverse((obj) => {
      const m = obj as THREE.Mesh;
      if (m.isMesh) {
        m.castShadow = false;
        m.receiveShadow = false;
      }
    });
  }

  private initQuarksPools(): void {
    const sparkMat = new THREE.MeshBasicMaterial({
      map: this.assets.vfxImpactStar,
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const slashMat = new THREE.MeshBasicMaterial({
      map: this.assets.vfxFireBurst,
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const hakiMat = new THREE.MeshBasicMaterial({
      map: this.assets.vfxHakiLightning,
      transparent: true,
      blending: THREE.NormalBlending,
      depthWrite: false,
    });
    const darkVortexMat = new THREE.MeshBasicMaterial({
      map: this.assets.vfxNikaCloud,
      transparent: true,
      blending: THREE.NormalBlending,
      depthWrite: false,
    });
    const waterSprayMat = new THREE.MeshBasicMaterial({
      map: this.assets.vfxNikaCloud,
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const windStreakMat = new THREE.MeshBasicMaterial({
      map: this.assets.vfxSlashArc,
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    this.quarksMats.push(sparkMat, slashMat, hakiMat, darkVortexMat, waterSprayMat, windStreakMat);

    const shrinkCurve = new PiecewiseBezier([[new Bezier(1, 0.82, 0.32, 0), 0]]);
    const swellShrinkCurve = new PiecewiseBezier([[new Bezier(0.38, 1.12, 0.68, 0), 0]]);
    const snapDecelCurve = new PiecewiseBezier([[new Bezier(1, 0.46, 0.14, 0.04), 0]]);

    // 1. High-velocity stretched Jump Force hit sparks
    for (let i = 0; i < 8; i++) {
      const colorGen = new ConstantColor(new QuarksVec4(1, 0.92, 0.45, 1));
      const ps = new ParticleSystem({
        duration: 0.45,
        looping: false,
        autoDestroy: false,
        worldSpace: true,
        startLife: new IntervalValue(0.2, 0.42),
        startSpeed: new IntervalValue(11, 26),
        startSize: new IntervalValue(0.28, 0.68),
        startColor: colorGen,
        emissionOverTime: new ConstantValue(0),
        emissionBursts: [
          {
            time: 0,
            count: new ConstantValue(24),
            cycle: 1,
            interval: 0.01,
            probability: 1,
          },
        ],
        shape: new SphereEmitter({ radius: 0.38, thickness: 1 }),
        material: sparkMat,
        renderMode: RenderMode.StretchedBillBoard,
        rendererEmitterSettings: { speedFactor: 0.2, lengthFactor: 2.2 },
        behaviors: [
          new SizeOverLife(shrinkCurve),
          new ApplyForce(new QuarksVec3(0, -1, 0), new ConstantValue(20)),
        ],
      });
      ps.stop();
      this.group.add(ps.emitter);
      this.quarksRenderer.addSystem(ps);
      this.quarksSparkPool.push({ ps, colorGen });
    }

    // 2. Directional sword/kick plasma ember burst
    for (let i = 0; i < 6; i++) {
      const colorGen = new ConstantColor(new QuarksVec4(0.25, 0.9, 0.65, 1));
      const ps = new ParticleSystem({
        duration: 0.4,
        looping: false,
        autoDestroy: false,
        worldSpace: true,
        startLife: new IntervalValue(0.18, 0.36),
        startSpeed: new IntervalValue(8, 19),
        startSize: new IntervalValue(0.26, 0.62),
        startColor: colorGen,
        emissionOverTime: new ConstantValue(0),
        emissionBursts: [
          {
            time: 0,
            count: new ConstantValue(18),
            cycle: 1,
            interval: 0.01,
            probability: 1,
          },
        ],
        shape: new ConeEmitter({ radius: 0.5, angle: 0.68 }),
        material: slashMat,
        renderMode: RenderMode.StretchedBillBoard,
        rendererEmitterSettings: { speedFactor: 0.14, lengthFactor: 1.6 },
        behaviors: [new SizeOverLife(shrinkCurve)],
      });
      ps.stop();
      this.group.add(ps.emitter);
      this.quarksRenderer.addSystem(ps);
      this.quarksSlashPool.push({ ps, colorGen });
    }

    // 3. Conqueror's Haki / Ultimate lightning bolts burst
    for (let i = 0; i < 6; i++) {
      const colorGen = new ConstantColor(new QuarksVec4(0.95, 0.22, 0.25, 1));
      const ps = new ParticleSystem({
        duration: 0.5,
        looping: false,
        autoDestroy: false,
        worldSpace: true,
        startLife: new IntervalValue(0.16, 0.34),
        startSpeed: new IntervalValue(5, 14),
        startSize: new IntervalValue(1.5, 3.1),
        startRotation: new IntervalValue(-Math.PI, Math.PI),
        startColor: colorGen,
        emissionOverTime: new ConstantValue(0),
        emissionBursts: [
          {
            time: 0,
            count: new ConstantValue(14),
            cycle: 1,
            interval: 0.01,
            probability: 1,
          },
        ],
        shape: new SphereEmitter({ radius: 1.3, thickness: 0.8 }),
        material: hakiMat,
        renderMode: RenderMode.BillBoard,
        behaviors: [new SizeOverLife(shrinkCurve)],
      });
      ps.stop();
      this.group.add(ps.emitter);
      this.quarksRenderer.addSystem(ps);
      this.quarksLightningPool.push({ ps, colorGen });
    }

    // 4. Elemental Preset: Rising Fiery Embers & Molten Magma Sparks (Fire / Magma)
    const emberGrad = new Gradient(
      [
        [new QuarksVec3(1.15, 1.05, 0.85), 0],
        [new QuarksVec3(1.0, 0.72, 0.35), 0.5],
        [new QuarksVec3(0.65, 0.18, 0.08), 1],
      ],
      [
        [1, 0],
        [0.88, 0.55],
        [0, 1],
      ]
    );
    for (let i = 0; i < 4; i++) {
      const colorGen = new ConstantColor(new QuarksVec4(1, 0.45, 0.12, 1));
      const ps = new ParticleSystem({
        duration: 0.68,
        looping: false,
        autoDestroy: false,
        worldSpace: true,
        startLife: new IntervalValue(0.32, 0.66),
        startSpeed: new IntervalValue(4.2, 11.2),
        startSize: new IntervalValue(0.24, 0.58),
        startRotation: new IntervalValue(-Math.PI, Math.PI),
        startColor: colorGen,
        emissionOverTime: new ConstantValue(0),
        emissionBursts: [
          {
            time: 0,
            count: new ConstantValue(24),
            cycle: 1,
            interval: 0.01,
            probability: 1,
          },
        ],
        shape: new HemisphereEmitter({ radius: 0.72, thickness: 0.9 }),
        material: slashMat,
        renderMode: RenderMode.StretchedBillBoard,
        rendererEmitterSettings: { speedFactor: 0.12, lengthFactor: 1.5 },
        behaviors: [
          new SizeOverLife(shrinkCurve),
          new ApplyForce(new QuarksVec3(0, 1, 0), new ConstantValue(11.5)),
          new ColorOverLife(emberGrad),
          new RotationOverLife(new IntervalValue(-6, 6)),
        ],
      });
      ps.stop();
      this.group.add(ps.emitter);
      this.quarksRenderer.addSystem(ps);
      this.quarksEmberPool.push({ ps, colorGen });
    }

    // 5. Elemental Preset: Crystalline Glinting Frost Shards (Ice)
    const frostGrad = new Gradient(
      [
        [new QuarksVec3(1, 1, 1), 0],
        [new QuarksVec3(0.76, 0.95, 1), 0.55],
        [new QuarksVec3(0.36, 0.78, 1), 1],
      ],
      [
        [1, 0],
        [0.9, 0.65],
        [0, 1],
      ]
    );
    for (let i = 0; i < 4; i++) {
      const colorGen = new ConstantColor(new QuarksVec4(0.55, 0.88, 1, 1));
      const ps = new ParticleSystem({
        duration: 0.65,
        looping: false,
        autoDestroy: false,
        worldSpace: true,
        startLife: new IntervalValue(0.34, 0.64),
        startSpeed: new IntervalValue(5.5, 13.5),
        startSize: new IntervalValue(0.28, 0.66),
        startRotation: new IntervalValue(-Math.PI, Math.PI),
        startColor: colorGen,
        emissionOverTime: new ConstantValue(0),
        emissionBursts: [
          {
            time: 0,
            count: new ConstantValue(24),
            cycle: 1,
            interval: 0.01,
            probability: 1,
          },
        ],
        shape: new SphereEmitter({ radius: 0.68, thickness: 0.92 }),
        material: sparkMat,
        renderMode: RenderMode.BillBoard,
        behaviors: [
          new SizeOverLife(shrinkCurve),
          new SpeedOverLife(snapDecelCurve),
          new RotationOverLife(new IntervalValue(-9.5, 9.5)),
          new ApplyForce(new QuarksVec3(0, -1, 0), new ConstantValue(3.8)),
          new ColorOverLife(frostGrad),
        ],
      });
      ps.stop();
      this.group.add(ps.emitter);
      this.quarksRenderer.addSystem(ps);
      this.quarksFrostPool.push({ ps, colorGen });
    }

    // 6. Elemental Preset: Crackling Electric Plasma Motes (Lightning / Haki)
    const plasmaGrad = new Gradient(
      [
        [new QuarksVec3(1.2, 1.2, 1.2), 0],
        [new QuarksVec3(0.95, 0.96, 1.0), 0.55],
        [new QuarksVec3(0.45, 0.68, 1.0), 1],
      ],
      [
        [1, 0],
        [0.85, 0.52],
        [0, 1],
      ]
    );
    for (let i = 0; i < 4; i++) {
      const colorGen = new ConstantColor(new QuarksVec4(0.35, 0.85, 1, 1));
      const ps = new ParticleSystem({
        duration: 0.48,
        looping: false,
        autoDestroy: false,
        worldSpace: false,
        startLife: new IntervalValue(0.18, 0.42),
        startSpeed: new IntervalValue(9.5, 22),
        startSize: new IntervalValue(0.22, 0.54),
        startColor: colorGen,
        emissionOverTime: new ConstantValue(0),
        emissionBursts: [
          {
            time: 0,
            count: new ConstantValue(26),
            cycle: 1,
            interval: 0.01,
            probability: 1,
          },
        ],
        shape: new SphereEmitter({ radius: 0.55, thickness: 1 }),
        material: sparkMat,
        renderMode: RenderMode.StretchedBillBoard,
        rendererEmitterSettings: { speedFactor: 0.24, lengthFactor: 2.5 },
        behaviors: [
          new SizeOverLife(shrinkCurve),
          new SpeedOverLife(snapDecelCurve),
          new OrbitOverLife(new IntervalValue(-8.5, 8.5), new QuarksVec3(0, 1, 0)),
          new ColorOverLife(plasmaGrad),
        ],
      });
      ps.stop();
      this.group.add(ps.emitter);
      this.quarksRenderer.addSystem(ps);
      this.quarksPlasmaPool.push({ ps, colorGen });
    }

    // 7. Elemental Preset: Dark Gravity Vortex Wisps (Yami / Nidhoggr — local XZ orbit pulling inward!)
    const darkGrad = new Gradient(
      [
        [new QuarksVec3(0.75, 0.42, 1.0), 0],
        [new QuarksVec3(0.34, 0.12, 0.55), 0.5],
        [new QuarksVec3(0.08, 0.03, 0.14), 1],
      ],
      [
        [0.92, 0],
        [0.86, 0.62],
        [0, 1],
      ]
    );
    for (let i = 0; i < 4; i++) {
      const colorGen = new ConstantColor(new QuarksVec4(0.58, 0.22, 0.92, 1));
      const ps = new ParticleSystem({
        duration: 0.66,
        looping: false,
        autoDestroy: false,
        worldSpace: false,
        startLife: new IntervalValue(0.32, 0.62),
        startSpeed: new IntervalValue(-4.4, -1.6),
        startSize: new IntervalValue(0.72, 1.58),
        startRotation: new IntervalValue(-Math.PI, Math.PI),
        startColor: colorGen,
        emissionOverTime: new ConstantValue(0),
        emissionBursts: [
          {
            time: 0,
            count: new ConstantValue(22),
            cycle: 1,
            interval: 0.01,
            probability: 1,
          },
        ],
        shape: new DonutEmitter({ radius: 2.25, donutRadius: 0.45, thickness: 1 }),
        material: darkVortexMat,
        renderMode: RenderMode.BillBoard,
        behaviors: [
          new SizeOverLife(swellShrinkCurve),
          new OrbitOverLife(new ConstantValue(7.8), new QuarksVec3(0, 0, 1)),
          new RotationOverLife(new IntervalValue(-5.5, 5.5)),
          new ColorOverLife(darkGrad),
        ],
      });
      ps.stop();
      this.group.add(ps.emitter);
      this.quarksRenderer.addSystem(ps);
      this.quarksDarkVortexPool.push({ ps, colorGen });
    }

    // 8. Elemental Preset: Golden Nika Sun Sparks (Gear 5 / Sun God / Photon)
    const nikaGrad = new Gradient(
      [
        [new QuarksVec3(1.2, 1.15, 0.92), 0],
        [new QuarksVec3(1.0, 0.92, 0.48), 0.55],
        [new QuarksVec3(1.0, 0.58, 0.26), 1],
      ],
      [
        [1, 0],
        [0.92, 0.65],
        [0, 1],
      ]
    );
    for (let i = 0; i < 4; i++) {
      const colorGen = new ConstantColor(new QuarksVec4(1, 0.94, 0.54, 1));
      const ps = new ParticleSystem({
        duration: 0.68,
        looping: false,
        autoDestroy: false,
        worldSpace: false,
        startLife: new IntervalValue(0.34, 0.65),
        startSpeed: new IntervalValue(4.2, 10.6),
        startSize: new IntervalValue(0.32, 0.78),
        startRotation: new IntervalValue(-Math.PI, Math.PI),
        startColor: colorGen,
        emissionOverTime: new ConstantValue(0),
        emissionBursts: [
          {
            time: 0,
            count: new ConstantValue(26),
            cycle: 1,
            interval: 0.01,
            probability: 1,
          },
        ],
        shape: new SphereEmitter({ radius: 0.75, thickness: 1 }),
        material: sparkMat,
        renderMode: RenderMode.BillBoard,
        behaviors: [
          new SizeOverLife(swellShrinkCurve),
          new OrbitOverLife(new ConstantValue(4.4), new QuarksVec3(0, 1, 0)),
          new ApplyForce(new QuarksVec3(0, 1, 0), new ConstantValue(6.5)),
          new RotationOverLife(new IntervalValue(-8.5, 8.5)),
          new ColorOverLife(nikaGrad),
        ],
      });
      ps.stop();
      this.group.add(ps.emitter);
      this.quarksRenderer.addSystem(ps);
      this.quarksNikaSunPool.push({ ps, colorGen });
    }

    // 9. Elemental Preset: Surging Oceanic Droplets & Sea Spray (Water)
    const waterGrad = new Gradient(
      [
        [new QuarksVec3(0.95, 1.0, 1.0), 0],
        [new QuarksVec3(0.42, 0.85, 1.0), 0.55],
        [new QuarksVec3(0.14, 0.55, 0.96), 1],
      ],
      [
        [0.92, 0],
        [0.76, 0.6],
        [0, 1],
      ]
    );
    for (let i = 0; i < 3; i++) {
      const colorGen = new ConstantColor(new QuarksVec4(0.28, 0.82, 1, 1));
      const ps = new ParticleSystem({
        duration: 0.66,
        looping: false,
        autoDestroy: false,
        worldSpace: true,
        startLife: new IntervalValue(0.34, 0.64),
        startSpeed: new IntervalValue(6.5, 14.5),
        startSize: new IntervalValue(0.45, 1.05),
        startColor: colorGen,
        emissionOverTime: new ConstantValue(0),
        emissionBursts: [
          {
            time: 0,
            count: new ConstantValue(22),
            cycle: 1,
            interval: 0.01,
            probability: 1,
          },
        ],
        shape: new HemisphereEmitter({ radius: 0.82, thickness: 0.92 }),
        material: waterSprayMat,
        renderMode: RenderMode.StretchedBillBoard,
        rendererEmitterSettings: { speedFactor: 0.14, lengthFactor: 1.5 },
        behaviors: [
          new SizeOverLife(shrinkCurve),
          new ApplyForce(new QuarksVec3(0, -1, 0), new ConstantValue(19)),
          new ColorOverLife(waterGrad),
        ],
      });
      ps.stop();
      this.group.add(ps.emitter);
      this.quarksRenderer.addSystem(ps);
      this.quarksWaterPool.push({ ps, colorGen });
    }

    // 10. Elemental Preset: Spiraling Gale / Cyclone Razor Streaks (Wind)
    const windGrad = new Gradient(
      [
        [new QuarksVec3(0.95, 1.0, 0.98), 0],
        [new QuarksVec3(0.42, 0.96, 0.78), 0.55],
        [new QuarksVec3(0.15, 0.72, 0.65), 1],
      ],
      [
        [0.94, 0],
        [0.72, 0.55],
        [0, 1],
      ]
    );
    for (let i = 0; i < 3; i++) {
      const colorGen = new ConstantColor(new QuarksVec4(0.32, 0.94, 0.72, 1));
      const ps = new ParticleSystem({
        duration: 0.56,
        looping: false,
        autoDestroy: false,
        worldSpace: false,
        startLife: new IntervalValue(0.24, 0.52),
        startSpeed: new IntervalValue(4.2, 9.8),
        startSize: new IntervalValue(0.36, 0.82),
        startColor: colorGen,
        emissionOverTime: new ConstantValue(0),
        emissionBursts: [
          {
            time: 0,
            count: new ConstantValue(20),
            cycle: 1,
            interval: 0.01,
            probability: 1,
          },
        ],
        shape: new DonutEmitter({ radius: 1.45, donutRadius: 0.35, thickness: 1 }),
        material: windStreakMat,
        renderMode: RenderMode.StretchedBillBoard,
        rendererEmitterSettings: { speedFactor: 0.2, lengthFactor: 2.1 },
        behaviors: [
          new SizeOverLife(shrinkCurve),
          new OrbitOverLife(new ConstantValue(11.5), new QuarksVec3(0, 0, 1)),
          new ApplyForce(new QuarksVec3(0, 0, 1), new ConstantValue(9.5)),
          new ColorOverLife(windGrad),
        ],
      });
      ps.stop();
      this.group.add(ps.emitter);
      this.quarksRenderer.addSystem(ps);
      this.quarksWindPool.push({ ps, colorGen });
    }
  }

  public ensureQuarksInitialized(): void {
    if (this.quarksInitialized) return;
    this.quarksInitialized = true;
    this.initQuarksPools();
  }

  private fireQuarksBurst(
    pool: PooledQuarksBurst[],
    index: number,
    pos: THREE.Vector3,
    hexColor: number,
    yaw = 0,
    pitch = 0,
    scale = 1
  ): void {
    if (!this.quarksInitialized) {
      this.ensureQuarksInitialized();
    }
    const slot = pool[index % pool.length];
    if (!slot) return;
    _tmpColor.setHex(hexColor);
    slot.colorGen.color.set(_tmpColor.r, _tmpColor.g, _tmpColor.b, 1);
    slot.ps.emitter.position.copy(pos);
    slot.ps.emitter.rotation.set(pitch, yaw, 0);
    slot.ps.emitter.scale.setScalar(THREE.MathUtils.clamp(scale, 0.55, 2.2));
    slot.ps.restart();
    this.quarksActiveCooldown = Math.max(this.quarksActiveCooldown, 1.45);
  }

  private initSpritePool(
    kind: SpriteKind,
    tex: THREE.Texture,
    count: number,
    blending: THREE.Blending
  ): void {
    for (let i = 0; i < count; i++) {
      const mat = new THREE.SpriteMaterial({
        map: tex,
        transparent: true,
        opacity: 0,
        blending,
        depthWrite: false,
      });
      const sprite = new THREE.Sprite(mat);
      sprite.visible = false;
      this.group.add(sprite);
      this.spritePools[kind].push({
        active: false,
        sprite,
        vel: new THREE.Vector3(),
        life: 0,
        maxLife: 0.4,
        startScale: 1,
        endScale: 2,
        spin: 0,
        gravity: 0,
        baseOpacity: 1,
      });
    }
  }

  private acquireSprite(kind: SpriteKind): PooledSprite | null {
    const pool = this.spritePools[kind];
    for (let i = 0; i < pool.length; i++) {
      if (!pool[i].active) return pool[i];
    }
    return pool[0];
  }

  public spawnSprite(
    kind: SpriteKind,
    pos: THREE.Vector3,
    opts: {
      color?: number;
      startScale?: number;
      endScale?: number;
      maxLife?: number;
      vel?: THREE.Vector3;
      spin?: number;
      gravity?: number;
      opacity?: number;
    } = {}
  ): void {
    const item = this.acquireSprite(kind);
    if (!item) return;
    item.active = true;
    item.life = 0;
    item.maxLife = opts.maxLife ?? 0.35;
    item.startScale = opts.startScale ?? 1.2;
    item.endScale = opts.endScale ?? 2.8;
    item.spin = opts.spin ?? 0;
    item.gravity = opts.gravity ?? 0;
    item.baseOpacity = opts.opacity ?? 1;
    if (opts.vel) {
      item.vel.copy(opts.vel);
    } else {
      item.vel.set(0, 0, 0);
    }
    item.sprite.position.copy(pos);
    item.sprite.scale.setScalar(item.startScale);
    const mat = item.sprite.material as THREE.SpriteMaterial;
    mat.color.setHex(opts.color ?? 0xffffff);
    mat.opacity = item.baseOpacity;
    mat.rotation = Math.random() * Math.PI * 2;
    item.sprite.visible = true;
  }

  public spawnShockwave(
    pos: THREE.Vector3,
    color = 0xffaa44,
    startScale = 1.2,
    endScale = 9.0,
    maxLife = 0.42,
    tiltX = 0,
    opacity?: number
  ): void {
    if (Math.abs(tiltX) < 0.5) {
      // Flat on the floor: drawn with the brush of the heroes' moves.
      this.moves.wave(pos.x, Math.max(0.02, pos.y), pos.z, startScale * 0.47, endScale * 0.5, color, maxLife * 1.15, opacity ?? 0.9);
      return;
    }
    const slot = this.ringPool.find((r) => !r.active) ?? this.ringPool[0];
    slot.active = true;
    slot.life = 0;
    slot.maxLife = maxLife;
    slot.startScale = startScale;
    slot.endScale = endScale;
    slot.baseOpacity = opacity ?? 0.9;
    slot.mesh.position.copy(pos);
    slot.mesh.position.y = Math.max(0.08, slot.mesh.position.y);
    slot.mesh.rotation.set(tiltX, Math.random() * Math.PI * 2, 0);
    slot.mesh.scale.setScalar(startScale);
    slot.mat.color.setHex(color);
    slot.mat.opacity = slot.baseOpacity * 0.55;
    setRingProgress(slot.mat, 0, true);
    slot.mesh.visible = true;
  }

  public spawnGroundCrater(
    pos: THREE.Vector3,
    radius = 2.6,
    tintHex = 0xf97316,
    duration = 2.4
  ): void {
    const slot =
      this.groundCraterPool.find((c) => !c.active) ??
      this.groundCraterPool[this.groundCraterCursor++ % this.groundCraterPool.length];
    if (!slot) return;

    slot.active = true;
    slot.life = 0;
    slot.maxLife = Math.max(0.4, duration);
    slot.targetDiameter = Math.max(0.8, radius) * 2.0;
    slot.mesh.position.set(pos.x, 0.04, pos.z);
    slot.mesh.rotation.set(0, Math.random() * Math.PI * 2, 0);
    slot.mesh.scale.setScalar(slot.targetDiameter * 0.35);
    slot.mat.color.setHex(tintHex);
    slot.mat.opacity = 0.92;
    slot.mesh.visible = true;
  }

  public spawnCrossFlare(
    pos: THREE.Vector3,
    colorHex = 0xffffff,
    scale = 2.4,
    duration = 0.22
  ): void {
    const slot =
      this.crossFlarePool.find((f) => !f.active) ??
      this.crossFlarePool[this.crossFlareCursor++ % this.crossFlarePool.length];
    if (!slot) return;

    const safeScale = Math.max(0.4, scale);
    // Hot core flash + glow card so the flare reads without bloom (MOBA view).
    this.particles.flash(pos.x, pos.y, pos.z, colorHex, safeScale * 1.15, 0.07, 1.5);
    this.particles.glow(pos.x, pos.y, pos.z, colorHex, safeScale * 1.7, Math.max(0.14, duration * 1.4), 0.5, 0.5);
    const tilt = (Math.random() - 0.5) * 0.28;
    slot.active = true;
    slot.life = 0;
    slot.maxLife = Math.max(0.08, duration);
    slot.targetScale = safeScale;
    slot.group.position.copy(pos);
    slot.horizMat.color.setHex(colorHex);
    slot.vertMat.color.setHex(colorHex);
    slot.coreMat.color.setHex(0xffffff);
    slot.horizMat.rotation = tilt;
    slot.vertMat.rotation = tilt + Math.PI * 0.5;
    slot.coreMat.rotation = Math.random() * Math.PI * 2;
    slot.horizMat.opacity = 0.98;
    slot.vertMat.opacity = 0.94;
    slot.coreMat.opacity = 1.0;

    const initLen = safeScale * 0.55;
    const initThick = safeScale * 0.24;
    slot.horizSprite.scale.set(initLen, initThick, 1);
    slot.vertSprite.scale.set(initLen * 0.8, initThick * 0.85, 1);
    slot.coreSprite.scale.setScalar(safeScale * 0.48);
    slot.group.visible = true;
  }

  public spawnDirectionalSparks(
    pos: THREE.Vector3,
    count: number,
    colorHex: number,
    speedScale = 1
  ): void {
    // GPU velocity-stretched streaks (white-hot spine, coloured rim). The old 3D needle
    // meshes were ~0.03 units thick and vanished at MOBA camera distance.
    const safeCount = Math.max(1, Math.min(24, Math.round(count)));
    this.particles.sparks(
      pos.x, pos.y, pos.z, colorHex, safeCount, 19 * speedScale,
      1, 0, pos.y < 1.2 ? 0.55 : 0.12, 0,
      0.13, 0.3, 18, 0.85, 1.4, 0.05
    );
  }

  /**
   * Jump Force Expanding Volumetric Plasma Dome!
   */
  public spawnPlasmaDome(
    pos: THREE.Vector3,
    outerColor = 0xf97316,
    coreColor = 0xffffff,
    startScale = 0.9,
    endScale = 6.2,
    maxLife = 0.42
  ): void {
    const slot = this.domePool.find((d) => !d.active) ?? this.domePool[0];
    slot.active = true;
    slot.life = 0;
    slot.maxLife = maxLife;
    slot.startScale = startScale;
    slot.endScale = endScale;
    slot.mesh.position.set(pos.x, Math.max(0.04, pos.y), pos.z);
    slot.mesh.rotation.y = Math.random() * Math.PI * 2;
    slot.mesh.scale.setScalar(startScale);
    slot.mat.uniforms.uOuterColor.value.setHex(outerColor);
    slot.mat.uniforms.uCoreColor.value.setHex(coreColor);
    slot.mat.uniforms.uProgress.value = 0;
    slot.mesh.visible = true;
  }

  /**
   * Jump Force Sky-Piercing Awakening / Ultimate Energy Pillar!
   */
  public spawnEnergyPillar(
    pos: THREE.Vector3,
    color = 0xef4444,
    radius = 2.4,
    height = 19,
    maxLife = 0.62
  ): void {
    const slot = this.pillarPool.find((p) => !p.active) ?? this.pillarPool[0];
    slot.active = true;
    slot.life = 0;
    slot.maxLife = maxLife;
    slot.baseRadius = radius * 0.68;
    slot.height = height;
    slot.group.position.set(pos.x, 0.04, pos.z);
    slot.group.scale.set(slot.baseRadius * 0.35, height, slot.baseRadius * 0.35);
    slot.outerMat.uniforms.uOuterColor.value.setHex(color);
    slot.outerMat.uniforms.uCoreColor.value.setHex(0xffffff);
    slot.outerMat.uniforms.uProgress.value = 0;
    slot.group.visible = true;

    this.spawnPlasmaDome(pos, color, 0xffffff, 0.85, radius * 1.65, maxLife * 0.75);
    this.spawnRockDebris(pos, 10, color, 1.15);
    this.spawnSkillLight(pos, color, 3.2, 14, maxLife * 0.85);
  }

  /**
   * Zero-shader-recompile Additive Volumetric Flash Halo (replaces dynamic `THREE.PointLight`!)
   */
  public spawnSkillLight(
    pos: THREE.Vector3,
    color = 0xfbbf24,
    intensity = 3.4,
    distance = 16,
    maxLife = 0.34
  ): void {
    const slot =
      this.skillLightPool.find((l) => !l.active) ??
      this.skillLightPool[this.lightCursor++ % this.skillLightPool.length];
    slot.active = true;
    slot.life = 0;
    slot.maxLife = maxLife;
    slot.peakOpacity = THREE.MathUtils.clamp(intensity * 0.055, 0.12, 0.28);
    slot.baseRadius = THREE.MathUtils.clamp(distance * 0.19, 1.8, 4.2);
    slot.airMat.color.setHex(color);
    slot.groundMat.color.setHex(color);
    slot.airMat.opacity = slot.peakOpacity;
    slot.groundMat.opacity = slot.peakOpacity * 1.15;
    // The air sphere read as a flat solid disc: replace it with a soft GPU glow card, and
    // turn the floor disc into a soft radial light pool instead of the pink/orange ring art.
    slot.airMat.visible = false;
    const softGlow = getSoftGlowTexture();
    if (slot.groundMat.map !== softGlow) {
      slot.groundMat.map = softGlow;
      slot.groundMat.needsUpdate = true;
    }
    // The 5v5 island is bright daylight stone seen from above: there a wide card only washes the fight out.
    const rift = this.floorAt !== null;
    this.particles.glow(
      pos.x, Math.max(0.9, pos.y), pos.z, color,
      slot.baseRadius * (rift ? 1.3 : 1.6), Math.max(0.16, maxLife * 1.25),
      THREE.MathUtils.clamp(intensity * 0.1, 0.28, 0.62) * (rift ? 0.6 : 0.75), 0.3
    );
    slot.group.position.set(pos.x, Math.max(1.1, pos.y + 1.1), pos.z);
    slot.group.scale.setScalar(slot.baseRadius * 0.65);
    slot.group.visible = true;
  }

  /**
   * Zoro Signature Ultimate / Desperation VFX: 24 Frozen 3D Razor Slash Lines that suspend in mid-air and detonate simultaneously!
   */
  public spawnHundredSlashFreeze(pos: THREE.Vector3, color = 0x22c55e): void {
    const slot = this.slashCagePool.find((s) => !s.active) ?? this.slashCagePool[0];
    slot.active = true;
    slot.life = 0;
    slot.maxLife = 0.78;
    slot.detonated = false;
    slot.colorHex = color;
    slot.group.position.set(pos.x, Math.max(0, pos.y), pos.z);
    slot.group.scale.setScalar(1.0);
    slot.bladeMat.color.setHex(color);
    slot.bladeMat.opacity = 0.92;
    slot.coreMat.opacity = 1.0;
    slot.group.visible = true;
    this.spawnSkillLight(pos, color, 5.2, 18, 0.8);
  }

  /**
   * Sanji Signature Ultimate / Desperation VFX: 5 Interlocking Electrified Plasma Rings caging the target before imploding!
   */
  public spawnLightningCage(pos: THREE.Vector3, color = 0x38bdf8): void {
    const slot =
      this.lightningCagePool.find((c) => !c.active) ?? this.lightningCagePool[0];
    slot.active = true;
    slot.life = 0;
    slot.maxLife = 0.84;
    slot.detonated = false;
    slot.colorHex = color;
    slot.group.position.set(pos.x, Math.max(0, pos.y), pos.z);
    slot.group.scale.setScalar(1.15);
    slot.ringMat.color.setHex(color);
    slot.ringMat.opacity = 0.94;
    slot.group.visible = true;
    this.spawn3DLightningArcs(pos, 6, color, 1.15);
    this.spawnSkillLight(pos, color, 5.4, 18, 0.85);
  }

  /**
   * Jump Force Spiralling 3D Mach Sonic / Flame Shockwave Cone along strike or dash vector!
   */
  public spawnSonicCone(
    pos: THREE.Vector3,
    yaw: number,
    color = 0xfbbf24,
    scale = 1.25,
    speed = 14
  ): void {
    const slot = this.sonicConePool.find((c) => !c.active) ?? this.sonicConePool[0];
    slot.active = true;
    slot.life = 0;
    slot.maxLife = 0.25;
    slot.startScale = scale * 0.72;
    slot.endScale = scale * 1.85;
    _tmpDir.set(Math.sin(yaw), 0, Math.cos(yaw));
    slot.mesh.position.copy(pos).addScaledVector(_tmpDir, 0.9);
    slot.mesh.lookAt(
      slot.mesh.position.x + _tmpDir.x,
      slot.mesh.position.y,
      slot.mesh.position.z + _tmpDir.z
    );
    slot.vel.copy(_tmpDir).multiplyScalar(speed);
    slot.mesh.scale.setScalar(slot.startScale);
    slot.mat.uniforms.uOuterColor.value.setHex(color);
    slot.mat.uniforms.uCoreColor.value.setHex(0xffffff);
    slot.mat.uniforms.uProgress.value = 0;
    slot.mesh.visible = true;

    // Pair high-speed dash/strike cones with a sleek swept 3D MeshLine shock arc ribbon!
    this.trails.spawnSlashRibbon(pos, yaw, {
      colorHex: color,
      secondaryHex: 0xffffff,
      radius: 1.15 * scale,
      arcAngle: Math.PI * 0.92,
      tilt: (Math.random() - 0.5) * 0.65,
      width: Math.min(0.46, 0.24 * scale),
      duration: 0.2,
      yOffset: 0,
    });
  }

  /**
   * Generates organic multi-octave 3D simplex-noise displaced plasma/lightning filament bolts
   * between `start` and `end` (plus optional forked side-branches) rendered via `CombatTrailEngine`.
   */
  public spawnSimplexLightningBolt(
    start: THREE.Vector3,
    end: THREE.Vector3,
    opts: {
      colorHex?: number;
      coreHex?: number;
      width?: number;
      displacement?: number;
      duration?: number;
      segments?: number;
      branches?: number;
      seed?: number;
    } = {}
  ): void {
    const colorHex = opts.colorHex ?? 0xef4444;
    const coreHex = opts.coreHex ?? 0xffffff;
    const width = opts.width ?? 0.2;
    const duration = opts.duration ?? 0.22;
    const segments = Math.max(6, Math.min(24, opts.segments ?? 14));
    const seed = opts.seed ?? this.lightningSeedCounter++ * 3.17;

    _boltDir.subVectors(end, start);
    const len = _boltDir.length();
    if (len < 0.08) return;
    _boltDir.multiplyScalar(1 / len);

    const refAxis = Math.abs(_boltDir.y) > 0.9 ? _boltRefRight : _boltRefUp;
    _boltTanA.crossVectors(_boltDir, refAxis).normalize();
    _boltTanB.crossVectors(_boltDir, _boltTanA).normalize();

    const displacement = opts.displacement ?? THREE.MathUtils.clamp(len * 0.19, 0.28, 1.35);
    const freq = 0.52;
    const timePhase = this.elapsed * 7.5;
    const mainCount = segments + 1;

    for (let i = 0; i <= segments; i++) {
      const t = i / segments;
      const env = Math.sin(t * Math.PI);
      const bx = THREE.MathUtils.lerp(start.x, end.x, t);
      const by = THREE.MathUtils.lerp(start.y, end.y, t);
      const bz = THREE.MathUtils.lerp(start.z, end.z, t);

      const nA = sampleSimplexFbm3D(
        bx * freq + seed,
        by * freq + timePhase,
        bz * freq - seed * 0.5
      );
      const nB = sampleSimplexFbm3D(
        bx * freq - seed * 0.7 + 31.7,
        by * freq + timePhase * 1.15 - 19.3,
        bz * freq + seed * 1.1 + 11.4
      );
      // Slight sharp kink power curve for authentic anime lightning crackle
      const kA = Math.sign(nA) * Math.pow(Math.abs(nA), 0.78) * displacement * env;
      const kB = Math.sign(nB) * Math.pow(Math.abs(nB), 0.78) * displacement * env;

      const o = i * 3;
      _boltMainFlat[o] = bx + _boltTanA.x * kA + _boltTanB.x * kB;
      _boltMainFlat[o + 1] = by + _boltTanA.y * kA + _boltTanB.y * kB;
      _boltMainFlat[o + 2] = bz + _boltTanA.z * kA + _boltTanB.z * kB;
    }

    this.trails.spawnFilamentRibbonFlat(_boltMainFlat, mainCount, {
      colorHex,
      coreHex,
      width,
      duration,
    });

    const branchCount = Math.min(2, opts.branches ?? 0);
    for (let b = 0; b < branchCount; b++) {
      const pivotIdx = Math.min(
        segments - 2,
        Math.max(2, Math.round(segments * (0.34 + b * 0.28)))
      );
      const pOff = pivotIdx * 3;
      const origX = _boltMainFlat[pOff];
      const origY = _boltMainFlat[pOff + 1];
      const origZ = _boltMainFlat[pOff + 2];
      const bSeed = seed + (b + 1) * 13.7;
      const forkSignA = simplexNoise3D(bSeed, timePhase, 2.3) >= 0 ? 1 : -1;
      const forkSignB = simplexNoise3D(bSeed + 9.1, timePhase, -4.7);
      const branchLen = len * (0.36 + b * 0.08);
      const endX =
        origX +
        (_boltDir.x * 0.55 + _boltTanA.x * forkSignA * 0.75 + _boltTanB.x * forkSignB * 0.55) *
          branchLen;
      const endY = Math.max(
        0.08,
        origY +
          (_boltDir.y * 0.55 + _boltTanA.y * forkSignA * 0.75 + _boltTanB.y * forkSignB * 0.55) *
            branchLen
      );
      const endZ =
        origZ +
        (_boltDir.z * 0.55 + _boltTanA.z * forkSignA * 0.75 + _boltTanB.z * forkSignB * 0.55) *
          branchLen;

      const bSegs = 7;
      for (let j = 0; j <= bSegs; j++) {
        const u = j / bSegs;
        const bEnv = Math.sin(u * Math.PI);
        const px = THREE.MathUtils.lerp(origX, endX, u);
        const py = THREE.MathUtils.lerp(origY, endY, u);
        const pz = THREE.MathUtils.lerp(origZ, endZ, u);
        const jitterA = sampleSimplexFbm3D(px * 0.7 + bSeed, py * 0.7, pz * 0.7) * displacement * 0.45 * bEnv;
        const jitterB = sampleSimplexFbm3D(px * 0.7, py * 0.7 + bSeed, pz * 0.7 + 19) * displacement * 0.45 * bEnv;
        const bo = j * 3;
        _boltBranchFlat[bo] = px + _boltTanA.x * jitterA + _boltTanB.x * jitterB;
        _boltBranchFlat[bo + 1] = py + _boltTanA.y * jitterA + _boltTanB.y * jitterB;
        _boltBranchFlat[bo + 2] = pz + _boltTanA.z * jitterA + _boltTanB.z * jitterB;
      }

      this.trails.spawnFilamentRibbonFlat(_boltBranchFlat, bSegs + 1, {
        colorHex,
        coreHex,
        width: width * 0.58,
        duration: duration * 0.85,
        opacity: 0.85,
      });
    }
  }

  /**
   * Spawns real 3D organic simplex-displaced jagged volumetric lightning tubes +
   * coherent 3D simplex-noise `MeshLine` plasma filaments crackling outward in 3D space!
   */
  public spawn3DLightningArcs(
    pos: THREE.Vector3,
    count = 5,
    color = 0xef4444,
    scale = 1.0
  ): void {
    const isCrimsonHaki =
      color === 0xff002b ||
      color === 0xb91c1c ||
      color === 0x991b1b ||
      color === 0xef4444 ||
      color === 0xdc2626 ||
      color === 0xe11d48 ||
      color === 0xf43f5e;
    const renderColor = softenConquerorCrimsonHex(color);
    // Close up, the arcs crackle behind the fighter instead of across the face.
    const clear = this.clearSide(pos);
    const backX = clear === null ? 0 : -Math.cos(clear) * 0.95, backZ = clear === null ? 0 : -Math.sin(clear) * 0.95;
    if (clear !== null) count = Math.ceil(count * 0.6);
    for (let i = 0; i < count; i++) {
      const slot =
        this.lightning3DPool.find((l) => !l.active) ??
        this.lightning3DPool[i % this.lightning3DPool.length];
      slot.active = true;
      slot.life = 0;
      const seed = this.lightningSeedCounter++ * 1.93 + i * 2.71;
      slot.noiseSeed = seed;
      const nX = simplexNoise3D(seed, this.elapsed * 2.1, 1.3);
      const nY = simplexNoise3D(seed + 7.1, this.elapsed * 2.1, 4.7);
      const nZ = simplexNoise3D(seed + 13.9, this.elapsed * 2.1, 8.2);

      slot.maxLife = 0.17 + Math.abs(nY) * 0.14;
      slot.group.position.set(
        pos.x + nX * 0.85 + backX,
        Math.max(0.1, pos.y + 0.35 + Math.abs(nY) * 0.95),
        pos.z + nZ * 0.85 + backZ
      );
      slot.baseYaw = (i / Math.max(1, count)) * Math.PI * 2 + nX * 0.85;
      slot.group.rotation.set(nX * 1.15, slot.baseYaw, nZ * 1.15);
      const s = (0.7 + Math.abs(nZ) * 0.65) * scale;
      slot.group.scale.set(s, s, s);
      slot.outerMat.color.setHex(renderColor);
      slot.outerMat.opacity = isCrimsonHaki ? 0.94 : 0.95;
      slot.coreMat.color.setHex(isCrimsonHaki ? 0x070309 : 0xffffff);
      if (!isCrimsonHaki && clear !== null) slot.coreMat.color.lerp(_tmpColor.setHex(renderColor), 0.45);
      slot.coreMat.opacity = 1;
      slot.group.visible = true;
    }

    // Add 1-2 coherent 3D multi-octave simplex-noise plasma filament ribbons (`MeshLine`)!
    const filamentCount = count >= 5 ? 2 : 1;
    const reach = (2.8 + scale * 1.75);
    for (let f = 0; f < filamentCount; f++) {
      const seed = this.lightningSeedCounter++ * 2.73;
      const any = (f * Math.PI) + simplexNoise3D(seed, this.elapsed * 3.2, 0.5) * Math.PI;
      const ang = clear === null ? any : aside(any, clear, 0.8);
      const elev = 0.65 + Math.abs(simplexNoise3D(seed + 4.3, this.elapsed * 2.4, 1.9)) * 2.6;
      _boltStart.set(pos.x, Math.max(0.2, pos.y + 1.15), pos.z);
      _boltEnd.set(
        pos.x + Math.cos(ang) * reach,
        Math.max(0.25, pos.y + elev * scale),
        pos.z + Math.sin(ang) * reach
      );
      this.spawnSimplexLightningBolt(_boltStart, _boltEnd, {
        colorHex: renderColor,
        coreHex: isCrimsonHaki ? 0x070309 : 0xffffff,
        width: THREE.MathUtils.clamp((isCrimsonHaki ? 0.16 : 0.17) * scale, 0.11, 0.36),
        displacement: (isCrimsonHaki ? 0.66 : 0.55) * scale,
        duration: 0.24,
        segments: 12,
        branches: isCrimsonHaki ? (count >= 6 && f === 0 ? 2 : 1) : count >= 7 && f === 0 ? 1 : 0,
        seed,
      });
    }
  }

  /** Direction (x/z angle) from a fighter to the lens while that is close; null in the wide 5v5 view. */
  private clearSide(at: { x: number; z: number }): number | null {
    const eye = this.lens?.position;
    if (!eye) return null;
    const dx = eye.x - at.x, dz = eye.z - at.z;
    return eye.y < 9 && dx * dx + dz * dz < 196 ? Math.atan2(dz, dx) : null;
  }

  /**
   * Unified 3-Library Elemental Combat Skill Burst (`CombatTrailEngine` + `simplex-noise` + `three.quarks`):
   * Spawns tailored GPU particle presets, tapered 3D crescent ribbons, and coherent 3D simplex plasma bolts!
   */
  public spawnElementalSkillBurst(
    pos: THREE.Vector3,
    element: ElementalVFXType,
    intensity = 1.0
  ): void {
    const k = THREE.MathUtils.clamp(intensity, 0.45, 2.2);
    const centerY = Math.max(0.35, pos.y + 1.25);
    _vfxPosA.set(pos.x, centerY, pos.z);
    _vfxPosB.set(pos.x, Math.max(0.08, pos.y + 0.08), pos.z);
    const baseYaw = simplexNoise3D(pos.x * 0.4, pos.z * 0.4, this.elapsed * 1.5) * Math.PI;

    // Self-glowing GPU layer on top of the element art: flash, glow card, camera ring,
    // stretched sparks, element secondaries (embers/smoke, shards/mist, crackle, spray...).
    const fxWeight: ImpactWeight = k < 0.8 ? 1 : k < 1.5 ? 2 : 3;
    spawnLayeredImpact(
      this.particles, pos.x, centerY, pos.z,
      ELEMENT_FX_ACCENT[element], fxWeight, element, 0, 0, 0.75 + k * 0.25
    );
    if (k >= 1.1 && pos.y < 3.5 && !this.reducedStrikeFx) {
      this.spawnGroundCrater(_vfxPosB, 2.2 + k * 0.8, ELEMENT_FX_ACCENT[element], 1.6 + k * 0.4);
    }

    switch (element) {
      case 'haki': {
        this.fireQuarksBurst(this.quarksLightningPool, this.lightningCursor++, _vfxPosA, 0xe11d48, 0, 0, k);
        this.fireQuarksBurst(this.quarksPlasmaPool, this.plasmaCursor++, _vfxPosA, 0xf43f5e, 0, 0, k);
        this.trails.spawnSlashRibbon(_vfxPosA, baseYaw, {
          colorHex: 0xe11d48,
          secondaryHex: 0x09090b,
          radius: 2.15 * k,
          arcAngle: Math.PI * 1.32,
          tilt: 0.42,
          width: 0.46 * Math.min(1.5, k),
          duration: 0.28,
        });
        this.trails.spawnSlashRibbon(_vfxPosA, baseYaw + Math.PI, {
          colorHex: 0xdc2626,
          secondaryHex: 0xfef08a,
          radius: 1.85 * k,
          arcAngle: Math.PI * 1.18,
          tilt: -0.48,
          width: 0.34 * Math.min(1.5, k),
          duration: 0.25,
        });
        this.spawn3DLightningArcs(pos, Math.round(4 + k * 2), 0xe11d48, 1.08 * k);
        this.spawnShockwave(_vfxPosB, 0xe11d48, 0.9 * k, 8.2 * k, 0.36, 0);
        this.spawnSkillLight(_vfxPosA, 0xe11d48, 4.2 * k, 15, 0.3);
        break;
      }
      case 'fire': {
        this.fireQuarksBurst(this.quarksEmberPool, this.emberCursor++, _vfxPosB, 0xf97316, 0, -Math.PI * 0.5, k);
        this.fireQuarksBurst(this.quarksSparkPool, this.sparkCursor++, _vfxPosA, 0xfef08a, 0, 0, k);
        this.trails.spawnSlashRibbon(_vfxPosA, baseYaw, {
          colorHex: 0xf97316,
          secondaryHex: 0xfef08a,
          radius: 2.0 * k,
          arcAngle: Math.PI * 1.25,
          tilt: 0.34,
          width: 0.44 * Math.min(1.5, k),
          duration: 0.28,
        });
        this.spawnShockwave(_vfxPosB, 0xf97316, 0.85 * k, 7.6 * k, 0.36, 0);
        this.spawnSkillLight(_vfxPosA, 0xf97316, 4.0 * k, 14, 0.3);
        break;
      }
      case 'magma': {
        this.fireQuarksBurst(this.quarksEmberPool, this.emberCursor++, _vfxPosB, 0xdc2626, 0, -Math.PI * 0.5, k * 1.15);
        this.fireQuarksBurst(this.quarksSparkPool, this.sparkCursor++, _vfxPosA, 0xf97316, 0, 0, k);
        this.trails.spawnSlashRibbon(_vfxPosA, baseYaw, {
          colorHex: 0xdc2626,
          secondaryHex: 0xf97316,
          radius: 2.25 * k,
          arcAngle: Math.PI * 1.3,
          tilt: 0.22,
          width: 0.54 * Math.min(1.5, k),
          duration: 0.32,
        });
        this.spawnPlasmaDome(_vfxPosB, 0xdc2626, 0xfbbf24, 0.85 * k, 5.4 * k, 0.38);
        this.spawnRockDebris(_vfxPosB, Math.round(6 * k), 0xea580c, k);
        this.spawnShockwave(_vfxPosB, 0xea580c, 1.0 * k, 8.4 * k, 0.4, 0);
        break;
      }
      case 'ice': {
        this.fireQuarksBurst(this.quarksFrostPool, this.frostCursor++, _vfxPosA, 0x7dd3fc, 0, 0, k);
        this.fireQuarksBurst(this.quarksSparkPool, this.sparkCursor++, _vfxPosA, 0xe0f2fe, 0, 0, k * 0.9);
        this.trails.spawnSlashRibbon(_vfxPosA, baseYaw, {
          colorHex: 0x38bdf8,
          secondaryHex: 0xe0f2fe,
          radius: 2.05 * k,
          arcAngle: Math.PI * 1.24,
          tilt: -0.32,
          width: 0.4 * Math.min(1.5, k),
          duration: 0.3,
        });
        this.spawnShockwave(_vfxPosB, 0x7dd3fc, 0.85 * k, 7.8 * k, 0.4, 0);
        this.spawnSkillLight(_vfxPosA, 0x38bdf8, 3.8 * k, 14, 0.32);
        break;
      }
      case 'lightning': {
        this.fireQuarksBurst(this.quarksPlasmaPool, this.plasmaCursor++, _vfxPosA, 0x38bdf8, 0, 0, k);
        this.fireQuarksBurst(this.quarksLightningPool, this.lightningCursor++, _vfxPosA, 0xfacc15, 0, 0, k);
        this.trails.spawnSlashRibbon(_vfxPosA, baseYaw, {
          colorHex: 0x38bdf8,
          secondaryHex: 0xfef08a,
          radius: 2.1 * k,
          arcAngle: Math.PI * 1.28,
          tilt: 0.5,
          width: 0.38 * Math.min(1.5, k),
          duration: 0.24,
        });
        this.spawn3DLightningArcs(pos, Math.round(5 + k * 2), 0x38bdf8, 1.15 * k);
        _boltStart.set(pos.x, pos.y + 7.5 * k, pos.z);
        this.spawnSimplexLightningBolt(_boltStart, _vfxPosB, {
          colorHex: 0x38bdf8,
          coreHex: 0xfef08a,
          width: 0.26 * Math.min(1.4, k),
          displacement: 0.95 * k,
          duration: 0.26,
          segments: 16,
          branches: 1,
        });
        this.spawnShockwave(_vfxPosB, 0x38bdf8, 0.9 * k, 8.0 * k, 0.34, 0);
        this.spawnSkillLight(_vfxPosA, 0x38bdf8, 4.4 * k, 15, 0.28);
        break;
      }
      case 'water': {
        this.fireQuarksBurst(this.quarksWaterPool, this.waterCursor++, _vfxPosB, 0x0ea5e9, 0, -Math.PI * 0.5, k);
        this.fireQuarksBurst(this.quarksFrostPool, this.frostCursor++, _vfxPosA, 0xbae6fd, 0, 0, k * 0.85);
        this.trails.spawnSlashRibbon(_vfxPosA, baseYaw, {
          colorHex: 0x0ea5e9,
          secondaryHex: 0xbae6fd,
          radius: 2.15 * k,
          arcAngle: Math.PI * 1.35,
          tilt: 0.24,
          width: 0.48 * Math.min(1.5, k),
          duration: 0.3,
        });
        this.spawnShockwave(_vfxPosB, 0x38bdf8, 1.0 * k, 8.6 * k, 0.42, 0);
        this.spawnSkillLight(_vfxPosA, 0x0ea5e9, 3.6 * k, 14, 0.3);
        break;
      }
      case 'dark': {
        this.fireQuarksBurst(
          this.quarksDarkVortexPool,
          this.darkVortexCursor++,
          _vfxPosA,
          0x6b21a8,
          0,
          -Math.PI * 0.5,
          k
        );
        this.fireQuarksBurst(this.quarksPlasmaPool, this.plasmaCursor++, _vfxPosA, 0xa855f7, 0, 0, k * 0.9);
        this.trails.spawnSlashRibbon(_vfxPosA, baseYaw, {
          colorHex: 0x7e22ce,
          secondaryHex: 0x09090b,
          radius: 2.2 * k,
          arcAngle: Math.PI * 1.4,
          tilt: 0.36,
          width: 0.52 * Math.min(1.5, k),
          duration: 0.32,
        });
        this.trails.spawnSlashRibbon(_vfxPosA, baseYaw + Math.PI, {
          colorHex: 0x09090b,
          secondaryHex: 0xa855f7,
          radius: 1.9 * k,
          arcAngle: Math.PI * 1.25,
          tilt: -0.44,
          width: 0.42 * Math.min(1.5, k),
          duration: 0.3,
        });
        _boltStart.set(pos.x + Math.cos(baseYaw) * 2.8 * k, centerY + 1.6 * k, pos.z + Math.sin(baseYaw) * 2.8 * k);
        this.spawnSimplexLightningBolt(_boltStart, _vfxPosA, {
          colorHex: 0x9333ea,
          coreHex: 0x09090b,
          width: 0.24 * Math.min(1.4, k),
          displacement: 0.72 * k,
          duration: 0.28,
          segments: 14,
          branches: 1,
        });
        this.spawnShockwave(_vfxPosB, 0x9333ea, 0.9 * k, 8.2 * k, 0.38, 0);
        this.spawnSkillLight(_vfxPosA, 0x9333ea, 4.0 * k, 15, 0.32);
        break;
      }
      case 'nika': {
        this.fireQuarksBurst(this.quarksNikaSunPool, this.nikaSunCursor++, _vfxPosA, 0xfef08a, 0, 0, k);
        this.fireQuarksBurst(this.quarksSparkPool, this.sparkCursor++, _vfxPosA, 0xffffff, 0, 0, k);
        this.trails.spawnSlashRibbon(_vfxPosA, baseYaw, {
          colorHex: 0xfef08a,
          secondaryHex: 0xffffff,
          radius: 2.25 * k,
          arcAngle: Math.PI * 1.38,
          tilt: 0.28,
          width: 0.46 * Math.min(1.5, k),
          duration: 0.3,
        });
        this.spawnSteamOrNikaClouds(pos, Math.round(5 + k * 2), 0xffffff, 3.0 * k);
        _boltStart.set(pos.x, pos.y + 6.5 * k, pos.z);
        this.spawnSimplexLightningBolt(_boltStart, _vfxPosA, {
          colorHex: 0xf43f5e,
          coreHex: 0xfef08a,
          width: 0.22 * Math.min(1.4, k),
          displacement: 0.85 * k,
          duration: 0.26,
          segments: 14,
          branches: 1,
        });
        this.spawnShockwave(_vfxPosB, 0xfef08a, 1.0 * k, 8.8 * k, 0.4, 0);
        this.spawnSkillLight(_vfxPosA, 0xfef08a, 4.4 * k, 16, 0.32);
        break;
      }
      case 'wind': {
        this.fireQuarksBurst(
          this.quarksWindPool,
          this.windCursor++,
          _vfxPosB,
          0x34d399,
          baseYaw,
          -Math.PI * 0.5,
          k
        );
        this.fireQuarksBurst(this.quarksSlashPool, this.slashCursor++, _vfxPosA, 0xe0f2fe, baseYaw, 0, k);
        this.trails.spawnSlashRibbon(_vfxPosA, baseYaw, {
          colorHex: 0x10b981,
          secondaryHex: 0xe0f2fe,
          radius: 2.1 * k,
          arcAngle: Math.PI * 1.42,
          tilt: 0.36,
          width: 0.42 * Math.min(1.5, k),
          duration: 0.26,
        });
        this.trails.spawnSlashRibbon(_vfxPosA, baseYaw + Math.PI * 0.85, {
          colorHex: 0x38bdf8,
          secondaryHex: 0xffffff,
          radius: 1.85 * k,
          arcAngle: Math.PI * 1.25,
          tilt: -0.42,
          width: 0.32 * Math.min(1.5, k),
          duration: 0.24,
        });
        this.spawnShockwave(_vfxPosB, 0x34d399, 0.85 * k, 7.8 * k, 0.36, 0);
        break;
      }
    }
  }

  /**
   * Erupts ballistic 3D glowing magma-cracked rock shards from heavy ground impacts!
   */
  public spawnRockDebris(
    pos: THREE.Vector3,
    count = 8,
    glowHex = 0xf97316,
    power = 1.0
  ): void {
    for (let i = 0; i < count; i++) {
      const slot =
        this.rockPool.find((r) => !r.active) ?? this.rockPool[i % this.rockPool.length];
      slot.active = true;
      slot.life = 0;
      slot.maxLife = 0.65 + Math.random() * 0.45;
      slot.baseScale = (0.65 + Math.random() * 0.95) * power;
      const angle = (i / count) * Math.PI * 2 + Math.random() * 0.5;
      const hSpd = (4.5 + Math.random() * 8.5) * power;
      slot.mesh.position.set(
        pos.x + Math.cos(angle) * 0.8,
        Math.max(0.14, pos.y + 0.15),
        pos.z + Math.sin(angle) * 0.8
      );
      slot.vel.set(
        Math.cos(angle) * hSpd,
        (7.5 + Math.random() * 8.5) * power,
        Math.sin(angle) * hSpd
      );
      slot.rotSpeed.set(
        (Math.random() - 0.5) * 14,
        (Math.random() - 0.5) * 14,
        (Math.random() - 0.5) * 14
      );
      slot.size.set(
        slot.baseScale * (0.8 + Math.random() * 0.5),
        slot.baseScale * (0.6 + Math.random() * 0.5),
        slot.baseScale * (0.8 + Math.random() * 0.5)
      );
      slot.mesh.scale.copy(slot.size);
      slot.mat.color.setHex(0x6b5d58).lerp(_tmpColor.setHex(glowHex), 0.5);
      slot.mesh.visible = true;
    }
  }

  private lastAccent = 0x9fd8ff;

  /** On the bright 5v5 map the white twin of a coloured effect becomes a pale shade of that colour. */
  private fightTint(color: number): number {
    if (color !== 0xffffff) {
      this.lastAccent = color;
      return color;
    }
    if (glowCover.value === 0) return color;
    return _tmpColor.setHex(this.lastAccent).lerp(_vfxColorCore.setHex(0xffffff), 0.42).getHex();
  }

  public spawnSlashArc3D(
    pos: THREE.Vector3,
    yaw: number,
    color = 0x38bdf8,
    scale = 1.35,
    tiltZ = 0.35
  ): void {
    color = this.fightTint(color);
    const slot = this.slashArcPool.find((s) => !s.active) ?? this.slashArcPool[0];
    slot.active = true;
    slot.life = 0;
    slot.maxLife = 0.26;
    slot.startScale = scale * 0.78;
    slot.endScale = scale * 1.78;
    slot.spinSpeed = 7.5;
    slot.group.position.copy(pos);
    slot.group.rotation.set(Math.PI / 2 + (Math.random() - 0.5) * 0.36, yaw, tiltZ);
    slot.group.scale.setScalar(slot.startScale);
    slot.outerMat.uniforms.uOuterColor.value.setHex(color);
    slot.outerMat.uniforms.uCoreColor.value.setHex(0xffffff);
    slot.outerMat.uniforms.uProgress.value = 0;
    slot.coreMat.opacity = 1;
    slotRimColor(slot.coreMat, color);
    setSlashProgress(slot.coreMat, 0);
    slot.group.visible = true;
    // Edge sparks thrown off the blade + a small glow at the cut.
    this.particles.glow(pos.x, pos.y, pos.z, color, 1.6 * scale, 0.18, 0.42, 0.4);
    this.particles.sparks(
      pos.x, pos.y, pos.z, color, 6, 13, 0.55, Math.sin(yaw), 0.2, Math.cos(yaw),
      0.1, 0.24, 9, 0.9, 1.35, 0.045
    );

    this.fireQuarksBurst(this.quarksSlashPool, this.slashCursor++, pos, color, yaw);

    // GPU-tapered 3D MeshLine anime crescent ribbon synced with every slash arc!
    this.trails.spawnSlashRibbon(pos, yaw, {
      colorHex: color,
      secondaryHex: 0xffffff,
      radius: 1.42 * scale,
      arcAngle: Math.PI * 1.2,
      tilt: tiltZ,
      width: THREE.MathUtils.clamp(0.32 * scale, 0.2, 0.62),
      duration: 0.24,
      yOffset: 0,
    });
  }

  /**
   * Anime Soru / Iaijutsu / Thunder Bagua instant high-speed vanish burst!
   */
  public spawnSoruVanishBurst(pos: THREE.Vector3, color = 0xff8fa3): void {
    _vfxPosA.set(pos.x, pos.y + 1.45, pos.z);
    this.spawnShockwave(_vfxPosA, color, 0.55, 4.8, 0.24, Math.PI * 0.5);
    this.spawnShockwave(pos, 0xffffff, 0.65, 4.2, 0.22, 0);
    this.fireQuarksBurst(this.quarksWindPool, this.windCursor++, pos, color, 0, -Math.PI * 0.5, 0.85);
    this.trails.spawnSlashRibbon(_vfxPosA, this.elapsed * 3.1, {
      colorHex: color,
      secondaryHex: 0xffffff,
      radius: 1.45,
      arcAngle: Math.PI * 1.35,
      tilt: 0.18,
      width: 0.28,
      duration: 0.2,
    });
    for (let i = 0; i < 4; i++) {
      _vfxVel.set(
        (Math.random() - 0.5) * 5,
        1.2 + Math.random() * 2.5,
        (Math.random() - 0.5) * 5
      );
      this.spawnSprite('cloud', _vfxPosA, {
        color,
        startScale: 0.9,
        endScale: 2.3,
        maxLife: 0.26,
        vel: _vfxVel,
        opacity: 0.82,
      });
    }
  }

  /**
   * Sanji Geppo (Sky Walk) / Luffy Gear 4 stepped horizontal sonic air-kick rings!
   */
  public spawnSkyWalkRings(pos: THREE.Vector3, color = 0x38bdf8): void {
    this.spawnShockwave(pos, 0xffffff, 0.45, 3.8, 0.26, 0);
    _vfxPosA.set(pos.x, Math.max(0.15, pos.y - 0.45), pos.z);
    this.spawnShockwave(_vfxPosA, color, 0.35, 2.9, 0.22, 0);
    this.spawnSprite('impact', pos, {
      color,
      startScale: 0.75,
      endScale: 2.2,
      maxLife: 0.18,
    });
  }

  /**
   * Zoro Santoryu Oni Giri / Rashomon & Sanji Grill Shot 3-Blade Intersecting X-Cross Scar!
   */
  public spawnCrossSlashScar(
    pos: THREE.Vector3,
    yaw: number,
    color = 0x22c55e,
    scale = 1.9
  ): void {
    _vfxPosA.set(pos.x, pos.y + 1.65, pos.z);
    for (const tilt of [-0.68, 0.68, 0.04]) {
      const slot = this.slashArcPool.find((s) => !s.active) ?? this.slashArcPool[0];
      slot.active = true;
      slot.life = 0;
      slot.maxLife = 0.34;
      slot.startScale = scale * 0.85;
      slot.endScale = scale * 1.95;
      slot.spinSpeed = 2.5;
      slot.group.position.copy(_vfxPosA);
      slot.group.rotation.set(Math.PI * 0.5, yaw, tilt);
      slot.group.scale.setScalar(slot.startScale);
      slot.outerMat.uniforms.uOuterColor.value.setHex(color);
      slot.outerMat.uniforms.uCoreColor.value.setHex(0xffffff);
      slot.outerMat.uniforms.uProgress.value = 0;
      slot.coreMat.opacity = 1;
      slotRimColor(slot.coreMat, color);
      setSlashProgress(slot.coreMat, 0);
      slot.group.visible = true;

      this.trails.spawnSlashRibbon(_vfxPosA, yaw, {
        colorHex: color,
        secondaryHex: 0xffffff,
        radius: 1.55 * scale,
        arcAngle: Math.PI * 1.18,
        tilt,
        width: THREE.MathUtils.clamp(0.32 * scale, 0.24, 0.58),
        duration: 0.3,
      });
    }
    this.fireQuarksBurst(this.quarksSlashPool, this.slashCursor++, _vfxPosA, color, yaw);
    this.spawnSkillLight(_vfxPosA, color, 4.6, 14, 0.3);
  }

  /**
   * Luffy Red Hawk / Sanji Flambage Shot / Kaido Flame Bagua Spiraling Inferno Tunnel!
   */
  public spawnSpiralFireTunnel(
    origin: THREE.Vector3,
    yaw: number,
    color = 0xf97316,
    steps = 7
  ): void {
    const dx = Math.sin(yaw);
    const dz = Math.cos(yaw);
    const rx = Math.cos(yaw);
    const rz = -Math.sin(yaw);

    for (let i = 0; i < steps; i++) {
      const dist = 0.9 + i * 1.15;
      const angle = i * 1.35;
      const rad = 0.65;
      _vfxPosA.set(
        origin.x + dx * dist + rx * Math.cos(angle) * rad,
        origin.y + 1.65 + Math.sin(angle) * rad,
        origin.z + dz * dist + rz * Math.cos(angle) * rad
      );
      _vfxVel.set(dx * 6, 1.4, dz * 6);

      this.spawnSprite('fire', _vfxPosA, {
        color: i % 2 === 0 ? color : 0xfef08a,
        startScale: 1.45,
        endScale: 0.4,
        maxLife: 0.34,
        vel: _vfxVel,
        spin: 8,
      });
      if (i % 3 === 0) {
        _vfxPosB.set(origin.x + dx * dist, origin.y + 1.65, origin.z + dz * dist);
        this.spawnShockwave(_vfxPosB, color, 0.6, 3.8, 0.26, Math.PI * 0.5);
      }
    }
    _vfxPosA.set(origin.x, origin.y + 1.65, origin.z);
    this.spawnSonicCone(_vfxPosA, yaw, color, 1.75, 20);
  }

  /**
   * Spawns crisp alternating Left (-1) / Right (+1) / Twin (0) 3D wind & aura arcs on every combo strike,
   * adapting arc plane, sweep direction, and shockwave shape to the exact anime `motionStyle`!
   */
  public spawnComboPunchArc(
    origin: THREE.Vector3,
    yaw: number,
    sideSign: 1 | -1 | 0,
    accentHex: number,
    isHeavy: boolean,
    motionStyle?: string
  ): void {
    const dx = Math.sin(yaw);
    const dz = Math.cos(yaw);
    const rx = Math.cos(yaw);
    const rz = -Math.sin(yaw);
    const style = motionStyle ?? '';
    const dir = sideSign === 0 ? 1 : sideSign;

    _vfxPosA.set(
      origin.x + dx * 0.85 + rx * (sideSign * 0.34),
      origin.y,
      origin.z + dz * 0.85 + rz * (sideSign * 0.34)
    );

    // Inside a barrage every further punch is one thin streak, left and right in turn: the fists stay visible.
    if (
      (style === 'combo_flurry_barrage' || style === 'gatling_storm' || style === 'flurry_kick') &&
      this.particles.flurry(_vfxPosA.x, _vfxPosA.y, _vfxPosA.z, -0.5) > 0
    ) {
      this.trails.spawnSlashRibbon(_vfxPosA, yaw + dir * 0.16, {
        colorHex: accentHex,
        secondaryHex: 0xffffff,
        radius: isHeavy ? 1.7 : 1.4,
        arcAngle: Math.PI * 0.9,
        tilt: dir * 0.46,
        width: 0.2,
        duration: 0.16,
      });
      this.particles.sparks(_vfxPosA.x, _vfxPosA.y, _vfxPosA.z, accentHex, 3, 13, 0.4, dx, 0.12, dz, 0.1, 0.2, 10, 0.85, 1.2);
      return;
    }

    // Fist-point pop: glow card + forward spark spray (heavy adds a hot flash).
    this.particles.glow(_vfxPosA.x, _vfxPosA.y, _vfxPosA.z, accentHex, isHeavy ? 2.4 : 1.5, isHeavy ? 0.22 : 0.15, 0.5, 0.45);
    if (isHeavy) this.particles.flash(_vfxPosA.x, _vfxPosA.y, _vfxPosA.z, accentHex, 1.9, 0.06, 1.4);
    this.particles.sparks(
      _vfxPosA.x, _vfxPosA.y, _vfxPosA.z, accentHex, isHeavy ? 8 : 4, isHeavy ? 15 : 11,
      0.45, dx, 0.12, dz, 0.11, 0.22, 10, 0.85, 1.3
    );

    if (
      style === 'combo_flurry_barrage' ||
      style === 'gatling_storm' ||
      style === 'flurry_kick'
    ) {
      // Twin rapid alternating punch-shock arcs!
      _vfxPosB.set(
        origin.x + dx * 0.95 + rx * 0.42,
        origin.y + 0.16,
        origin.z + dz * 0.95 + rz * 0.42
      );
      this.spawnSlashArc3D(_vfxPosB, yaw - 0.16, accentHex, isHeavy ? 1.32 : 1.05, 0.48);
      this.spawnShockwave(_vfxPosB, 0xffffff, 0.34, isHeavy ? 3.8 : 2.7, 0.16, Math.PI * 0.5);

      _vfxPosB.set(
        origin.x + dx * 1.15 - rx * 0.42,
        origin.y - 0.12,
        origin.z + dz * 1.15 - rz * 0.42
      );
      this.spawnSlashArc3D(_vfxPosB, yaw + 0.16, 0xffffff, isHeavy ? 1.24 : 0.98, -0.48);
      this.spawnShockwave(_vfxPosB, accentHex, 0.38, isHeavy ? 4.2 : 3.0, 0.18, Math.PI * 0.5);

      this.trails.spawnSlashRibbon(_vfxPosA, yaw - 0.14, {
        colorHex: accentHex,
        secondaryHex: 0xfef08a,
        radius: isHeavy ? 1.85 : 1.5,
        arcAngle: Math.PI * 1.18,
        tilt: 0.46,
        width: 0.36,
        duration: 0.19,
      });
      this.trails.spawnSlashRibbon(_vfxPosA, yaw + 0.14, {
        colorHex: 0xffffff,
        secondaryHex: accentHex,
        radius: isHeavy ? 1.75 : 1.42,
        arcAngle: Math.PI * 1.18,
        tilt: -0.46,
        width: 0.34,
        duration: 0.19,
      });
    } else if (
      style === 'combo_apex_smash' ||
      style === 'overhead_cleave' ||
      style === 'ground_slam' ||
      style === 'sky_meteor_drop'
    ) {
      // Massive vertical overhead crash crescent + ground impact ring!
      _vfxPosA.set(origin.x + dx * 1.05, origin.y + 0.25, origin.z + dz * 1.05);
      this.spawnSlashArc3D(_vfxPosA, yaw, accentHex, isHeavy ? 1.72 : 1.48, Math.PI * 0.5);
      this.spawnSlashArc3D(_vfxPosA, yaw, 0xffffff, isHeavy ? 1.45 : 1.25, Math.PI * 0.5);
      this.trails.spawnSlashRibbon(_vfxPosA, yaw, {
        colorHex: accentHex,
        secondaryHex: 0xfef08a,
        radius: isHeavy ? 2.25 : 1.9,
        arcAngle: Math.PI * 1.38,
        tilt: Math.PI * 0.5,
        width: isHeavy ? 0.54 : 0.44,
        duration: 0.26,
      });
      _vfxPosB.set(origin.x + dx * 1.45, Math.max(0.14, origin.y - 1.4), origin.z + dz * 1.45);
      this.spawnShockwave(_vfxPosB, accentHex, 0.72, isHeavy ? 6.8 : 5.0, 0.3, 0);
      this.spawnShockwave(_vfxPosB, 0xffffff, 0.52, isHeavy ? 5.2 : 3.8, 0.24, 0);
      this.spawnSkillLight(_vfxPosA, accentHex, 4.4, 14, 0.24);
    } else if (style === 'combo_uppercut' || style === 'vertical_split_kick') {
      // Steep vertically upward sweeping uppercut / sky-launcher arc!
      _vfxPosA.set(
        origin.x + dx * 0.9 + rx * (dir * 0.24),
        origin.y + 0.34,
        origin.z + dz * 0.9 + rz * (dir * 0.24)
      );
      this.spawnSlashArc3D(_vfxPosA, yaw, accentHex, isHeavy ? 1.48 : 1.2, dir * 1.18);
      this.trails.spawnSlashRibbon(_vfxPosA, yaw, {
        colorHex: accentHex,
        secondaryHex: 0xffffff,
        radius: isHeavy ? 1.95 : 1.62,
        arcAngle: Math.PI * 1.28,
        tilt: dir * 1.12,
        width: isHeavy ? 0.44 : 0.35,
        duration: 0.23,
        yOffset: 0.18,
      });
      this.spawnShockwave(_vfxPosA, 0xffffff, 0.42, isHeavy ? 4.8 : 3.4, 0.22, 0.22);
    } else if (
      style === 'combo_spin_backfist' ||
      style === 'combo_sweep_low' ||
      style === 'spin_tornado' ||
      style === 'handstand_spin'
    ) {
      // Wide sweeping horizontal 360° vortex ring arc!
      const isLowSweep = style === 'combo_sweep_low';
      _vfxPosA.set(
        origin.x + dx * 0.55,
        isLowSweep ? Math.max(0.42, origin.y - 0.85) : origin.y,
        origin.z + dz * 0.55
      );
      const flatTilt = isLowSweep ? -0.1 : 0.08 * dir;
      this.spawnSlashArc3D(_vfxPosA, yaw, accentHex, isHeavy ? 1.52 : 1.26, flatTilt);
      this.trails.spawnSlashRibbon(_vfxPosA, yaw, {
        colorHex: accentHex,
        secondaryHex: 0xfef08a,
        radius: isHeavy ? 2.25 : 1.92,
        arcAngle: Math.PI * 1.72,
        tilt: flatTilt,
        width: isHeavy ? 0.46 : 0.36,
        duration: 0.25,
      });
      this.spawnShockwave(_vfxPosA, accentHex, 0.65, isHeavy ? 5.8 : 4.4, 0.24, 0);
      this.spawnShockwave(_vfxPosA, 0xffffff, 0.45, isHeavy ? 4.4 : 3.2, 0.2, 0);
    } else if (
      style === 'combo_lunge_pierce' ||
      style === 'thunder_bagua_blitz' ||
      style === 'soru_blink'
    ) {
      // Explosive forward-piercing sonic thrust lance!
      _vfxPosA.set(origin.x + dx * 1.15, origin.y, origin.z + dz * 1.15);
      this.spawnSonicCone(_vfxPosA, yaw, accentHex, isHeavy ? 1.65 : 1.32, isHeavy ? 22 : 17);
      this.spawnSlashArc3D(_vfxPosA, yaw, 0xffffff, isHeavy ? 1.38 : 1.1, dir * 0.16);
      this.spawnShockwave(_vfxPosA, accentHex, 0.52, isHeavy ? 5.2 : 3.8, 0.22, Math.PI * 0.5);
    } else if (sideSign === 0) {
      // Twin-arm Bazooka / Finisher X-Wave!
      this.spawnSlashArc3D(_vfxPosA, yaw, accentHex, isHeavy ? 1.55 : 1.25, 0.48);
      this.spawnSlashArc3D(_vfxPosA, yaw, 0xffffff, isHeavy ? 1.38 : 1.12, -0.48);
      this.spawnShockwave(_vfxPosA, accentHex, 0.65, isHeavy ? 6.4 : 4.6, 0.28, Math.PI * 0.5);
    } else {
      // Crisp mirrored Left->Right (combo_jab_right, +1) vs Right->Left (combo_hook_left, -1) arcs!
      const sweepSign =
        style === 'combo_hook_left' ? -1 : style === 'combo_jab_right' ? 1 : sideSign;
      const tilt = sweepSign * 0.48;
      this.spawnSlashArc3D(
        _vfxPosA,
        yaw - sweepSign * 0.16,
        accentHex,
        isHeavy ? 1.38 : 1.02,
        tilt
      );
      this.trails.spawnSlashRibbon(_vfxPosA, yaw - sweepSign * 0.14, {
        colorHex: accentHex,
        secondaryHex: 0xffffff,
        radius: isHeavy ? 1.8 : 1.42,
        arcAngle: Math.PI * 1.22,
        tilt: sweepSign * 0.36,
        width: isHeavy ? 0.42 : 0.3,
        duration: isHeavy ? 0.22 : 0.18,
      });
      this.spawnShockwave(
        _vfxPosA,
        0xffffff,
        0.38,
        isHeavy ? 4.2 : 2.7,
        isHeavy ? 0.24 : 0.17,
        Math.PI * 0.5
      );
    }

    if (isHeavy) {
      this.spawnSkillLight(_vfxPosA, accentHex, 3.6, 12, 0.2);
    }
  }

  /**
   * Spectacular Multi-Layer 3D Anime Skill Cast Burst (Counter-tilted Dual Plasma Crescents +
   * Spiraling Sonic Cone + Concentric Shockwaves + Volumetric Dome + Haki Lightning + Volumetric Glow)!
   */
  public spawnDeluxeSkillBurst(
    pos: THREE.Vector3,
    yaw: number,
    accentHex: number,
    coreHex = 0xffffff,
    powerTier: 1 | 2 | 3 | 4 = 2
  ): void {
    const dx = Math.sin(yaw);
    const dz = Math.cos(yaw);
    if (this.floorAt && powerTier < 4) {
      this.spawnRiftCast(pos, dx, dz, yaw, accentHex, coreHex, powerTier);
      return;
    }
    // An arm's length ahead of the fists, so the burst never lies over the fighter's own face.
    _vfxPosA.set(pos.x + dx * 1.5, pos.y + 1.6, pos.z + dz * 1.5);
    _vfxPosB.set(pos.x, Math.max(0.08, pos.y + 0.08), pos.z);

    // 0. Layered GPU impact, sparks sprayed along the cast direction.
    spawnLayeredImpact(
      this.particles, _vfxPosA.x, _vfxPosA.y, _vfxPosA.z, accentHex,
      Math.min(3, Math.max(1, powerTier - 1)) as ImpactWeight,
      elementFromColor(accentHex), dx, dz, 0.85 + powerTier * 0.12
    );
    if (powerTier >= 3 && pos.y < 3.5 && !this.reducedStrikeFx) {
      this.spawnGroundCrater(_vfxPosB, 2.4 + powerTier * 0.5, accentHex, 1.8);
    }

    // 1. GPU Quarks High-Velocity Spark + Slash + Plasma Burst
    this.fireQuarksBurst(this.quarksSparkPool, this.sparkCursor++, _vfxPosA, accentHex);
    this.fireQuarksBurst(this.quarksSlashPool, this.slashCursor++, _vfxPosA, coreHex, yaw);
    if (powerTier >= 2) {
      this.fireQuarksBurst(
        this.quarksPlasmaPool,
        this.plasmaCursor++,
        _vfxPosA,
        accentHex,
        yaw,
        0,
        0.85 + powerTier * 0.18
      );
    }

    // 2. Counter-Rotating Dual 3D Plasma Crescents + Heroic Sweeping MeshLine Slash Ribbons
    const arcScale = 1.05 + powerTier * 0.2;
    this.spawnSlashArc3D(_vfxPosA, yaw, accentHex, arcScale, 0.54);
    this.spawnSlashArc3D(_vfxPosA, yaw, coreHex, arcScale * 0.88, -0.54);
    if (powerTier >= 3) {
      this.trails.spawnSlashRibbon(_vfxPosA, yaw, {
        colorHex: accentHex,
        secondaryHex: coreHex,
        radius: 1.85 + powerTier * 0.45,
        arcAngle: Math.PI * 1.42,
        tilt: 0.12,
        width: 0.48 + powerTier * 0.06,
        duration: 0.32,
      });
    }

    // 3. Spiraling Volumetric Mach Sonic Shock-Cone
    this.spawnSonicCone(_vfxPosA, yaw, accentHex, 1.1 + powerTier * 0.32, 16 + powerTier * 2.5);

    // 4. Concentric Ground + Vertical Air Shockwave Rings
    this.spawnShockwave(_vfxPosB, accentHex, 0.9, 6.2 + powerTier * 2.4, 0.36, 0);
    this.spawnShockwave(_vfxPosA, coreHex, 0.55, 4.8 + powerTier * 1.8, 0.28, Math.PI * 0.5);

    // 5. Volumetric Plasma Dome & Sky Pillar for EX / Super / Ultimate Tiers
    if (powerTier >= 2) {
      this.spawnPlasmaDome(
        _vfxPosB,
        accentHex,
        coreHex,
        0.75,
        3.6 + powerTier * 1.35,
        0.34 + powerTier * 0.06
      );
      this.spawn3DLightningArcs(
        pos,
        2 + powerTier * 2,
        accentHex,
        0.82 + powerTier * 0.16
      );
    }
    if (powerTier >= 3) {
      this.spawnEnergyPillar(pos, accentHex, 2.2 + powerTier * 0.35, 16 + powerTier * 2.5, 0.62);
    }

    // 6. Zero-PointLight Volumetric Flash Halo
    this.spawnSkillLight(
      _vfxPosA,
      accentHex,
      3.8 + powerTier * 0.95,
      14 + powerTier * 2.5,
      0.34 + powerTier * 0.08
    );
  }

  /**
   * A skill leaving the hand on the 5v5 island. From high above, domes, pillars and halos lie over the fighter like
   * a white sheet, so the power shows around them instead: a ring and cracks underfoot, a sweep in front of the body
   * and the burst an arm's length ahead.
   */
  private spawnRiftCast(
    pos: THREE.Vector3, dx: number, dz: number, yaw: number, accentHex: number, coreHex: number, tier: number
  ): void {
    const reach = 1.5 + tier * 0.2;
    _vfxPosA.set(pos.x + dx * reach, pos.y + 1.45, pos.z + dz * reach);
    _vfxPosB.set(pos.x, Math.max((this.floorAt?.(pos.x, pos.z) ?? 0) + 0.1, pos.y + 0.08), pos.z);
    spawnLayeredImpact(this.particles, _vfxPosA.x, _vfxPosA.y, _vfxPosA.z, accentHex, tier >= 3 ? 1 : 0,
      elementFromColor(accentHex), dx, dz, 0.8 + tier * 0.12);
    this.spawnShockwave(_vfxPosB, accentHex, 0.8, 4.4 + tier * 1.3, 0.34, 0, 0.8);
    const arc = 1.05 + tier * 0.22;
    this.spawnSlashArc3D(_vfxPosA, yaw, accentHex, arc, 0.54);
    if (tier >= 2) this.spawnSlashArc3D(_vfxPosA, yaw, coreHex, arc * 0.86, -0.54);
    if (tier >= 3) {
      this.fireQuarksBurst(this.quarksSparkPool, this.sparkCursor++, _vfxPosA, accentHex);
      if (pos.y < 3.5 && !this.reducedStrikeFx) this.spawnGroundCrater(_vfxPosB, 3.2, accentHex, 1.6);
      this.spawnRockDebris(_vfxPosB, 6, accentHex, 0.9);
    }
  }

  /** Height of the floor under a point; the 5v5 island sets it, duels are flat. */
  public floorAt: ((x: number, z: number) => number) | null = null;

  /**
   * One blow landing. Reads from the middle outwards: a jagged burst thrown along `yaw`, sparks behind it, and for
   * heavy blows a ring and dust on the ground below. Haki adds its own black and red lightning, nothing else does.
   */
  public spawnHitBurst(
    pos: THREE.Vector3,
    heavy: boolean,
    accentColor = 0xfef08a,
    withHaki = false,
    yaw?: number
  ): number {
    const hue = withHaki ? 0xff1e3c : accentColor;
    const run = spawnLayeredImpact(
      this.particles, pos.x, pos.y, pos.z, hue, heavy ? 1 : 0,
      withHaki ? 'haki' : elementFromColor(accentColor),
      yaw === undefined ? 0 : Math.sin(yaw), yaw === undefined ? 0 : Math.cos(yaw), withHaki ? 1.15 : 1
    );
    // The rest of a flurry stays small: its first blow already lit the ground and split the air.
    if (run > 0 && run % 4 !== 0) return run;

    if (heavy && run === 0) {
      this.fireQuarksBurst(this.quarksSparkPool, this.sparkCursor++, pos, accentColor);
      this.spawnSkillLight(pos, hue, 4.8, 16, 0.28);
      const floor = this.floorAt?.(pos.x, pos.z) ?? 0;
      if (pos.y - floor < 3.4) {
        _vfxPosC.set(pos.x, floor + 0.1, pos.z);
        this.spawnShockwave(_vfxPosC, hue, 0.7, 5.6, 0.34, 0, 0.75);
      }
    }
    if (!withHaki) return run;

    this.spawnCrossFlare(pos, 0xff1e3c, heavy ? 2.6 : 1.8, 0.16);
    this.spawn3DLightningArcs(pos, heavy ? 4 : 2, 0xff1e3c, heavy ? 1.16 : 0.86);
    for (let h = 0; h < (heavy ? 2 : 1); h++) {
      const ang = h * Math.PI + Math.random() * Math.PI, reach = heavy ? 4.4 : 2.95;
      _boltStart.set(pos.x, Math.max(0.25, pos.y + 0.1), pos.z);
      _boltEnd.set(
        pos.x + Math.cos(ang) * reach,
        Math.max(0.22, pos.y + (Math.random() - 0.15) * (heavy ? 2.8 : 1.9)),
        pos.z + Math.sin(ang) * reach
      );
      this.spawnSimplexLightningBolt(_boltStart, _boltEnd, {
        colorHex: h % 2 === 0 ? 0xff1e3c : 0xef4444,
        coreHex: 0x070309,
        width: heavy ? 0.22 : 0.16,
        displacement: heavy ? 0.82 : 0.56,
        duration: heavy ? 0.26 : 0.2,
        segments: 10,
        branches: heavy ? 2 : 1,
        seed: this.lightningSeedCounter++ * 3.11 + h * 17.3,
      });
    }
    return run;
  }

  /**
   * Jump Force 3v3 Tag Switch [Q] & Partner Assist [E] Golden-Cyan Dimensional Portal Burst!
   */
  public spawnJumpForceTagBurst(pos: THREE.Vector3, accentHex = 0x38bdf8): void {
    _vfxPosA.set(pos.x, Math.max(0.9, pos.y + 1.35), pos.z);
    this.fireQuarksBurst(this.quarksSparkPool, this.sparkCursor++, _vfxPosA, accentHex);
    this.spawnShockwave(_vfxPosA, accentHex, 0.6, 5.6, 0.28, Math.PI * 0.5);
    this.spawnShockwave(pos, 0xfbbf24, 0.75, 5.2, 0.26, 0);
    this.spawn3DLightningArcs(_vfxPosA, 4, accentHex, 0.92);
    this.spawnSkillLight(_vfxPosA, accentHex, 4.8, 15, 0.3);
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2;
      _vfxVel.set(Math.cos(a) * 4.6, 1.8 + Math.random() * 2.2, Math.sin(a) * 4.6);
      this.spawnSprite('cloud', pos, {
        color: i % 2 === 0 ? accentHex : 0xfef08a,
        startScale: 0.85,
        endScale: 2.4,
        maxLife: 0.3,
        vel: _vfxVel,
        opacity: 0.85,
      });
    }
  }

  /**
   * Jump Force Cinematic "AREA CHANGE!" Perimeter Barrier Shatter & Dimensional Warp Explosion!
   */
  public spawnAreaChangeShatter(pos: THREE.Vector3, yaw: number, accentHex = 0xfbbf24): void {
    _vfxPosA.set(pos.x, Math.max(1.2, pos.y + 1.5), pos.z);
    this.spawnEnergyPillar(pos, accentHex, 3.2, 22, 0.72);
    this.spawnSonicCone(_vfxPosA, yaw, 0x38bdf8, 2.35, 22);
    this.spawnShockwave(_vfxPosA, 0xffffff, 1.2, 14.5, 0.48, Math.PI * 0.5);
    this.spawnShockwave(_vfxPosA, 0x38bdf8, 0.9, 11.5, 0.42, Math.PI * 0.38);
    this.spawn3DLightningArcs(_vfxPosA, 8, 0x38bdf8, 1.45);
    this.spawnRockDebris(pos, 12, accentHex, 1.35);
    this.spawnGroundCrater(pos, 5.2, accentHex, 2.8);
  }

  public spawnCrowdControlImpact(pos: THREE.Vector3): void { this.moves.bond(pos, 'stun', this.floorAt); }

  public spawnHakiLightningBurst(
    pos: THREE.Vector3,
    count = 7,
    color = 0xef4444
  ): void {
    const renderColor = softenConquerorCrimsonHex(color);
    const isDarkCrimson =
      color === 0xff002b ||
      color === 0xff1e3c ||
      color === 0xb91c1c ||
      color === 0x991b1b ||
      color === 0xef4444 ||
      color === 0xdc2626 ||
      color === 0xe11d48 ||
      color === 0xf43f5e;
    const coreHex = isDarkCrimson ? 0x070309 : 0xffffff;

    if (count <= 5) {
      // Light / medium Conqueror strike (e.g., Gear 5 basic punch!):
      // Crisp branching red-black Haoshoku arc + sharp crimson shock ring, lightweight for 60 FPS!
      this.fireQuarksBurst(this.quarksLightningPool, this.lightningCursor++, pos, renderColor, 0, 0, 0.74);
      this.spawn3DLightningArcs(pos, Math.min(3, Math.max(2, Math.round(count * 0.65))), renderColor, 0.86);
      this.trails.spawnSlashRibbon(pos, this.elapsed * 2.5, {
        colorHex: renderColor,
        secondaryHex: coreHex,
        radius: 1.5,
        arcAngle: Math.PI * 1.18,
        tilt: 0.28,
        width: 0.26,
        duration: 0.2,
        yOffset: 1.25,
      });
      if (isDarkCrimson) {
        const seed = this.lightningSeedCounter++ * 2.89;
        const ang = Math.random() * Math.PI * 2;
        const reach = 3.1;
        _boltStart.set(pos.x, Math.max(0.25, pos.y + 0.9), pos.z);
        _boltEnd.set(
          pos.x + Math.cos(ang) * reach,
          Math.max(0.2, pos.y + 0.35 + Math.random() * 1.9),
          pos.z + Math.sin(ang) * reach
        );
        this.spawnSimplexLightningBolt(_boltStart, _boltEnd, {
          colorHex: 0xff1e3c,
          coreHex: 0x070309,
          width: 0.17,
          displacement: 0.62,
          duration: 0.21,
          segments: 10,
          branches: 1,
          seed,
        });
      }
      this.spawnShockwave(pos, renderColor, 0.42, 3.85, 0.2, (Math.random() - 0.5) * 0.45);
      for (let i = 0; i < 2; i++) {
        _vfxPosA.set(
          pos.x + (Math.random() - 0.5) * 1.8,
          pos.y + 0.6 + Math.random() * 1.6,
          pos.z + (Math.random() - 0.5) * 1.8
        );
        this.spawnSprite('haki', _vfxPosA, {
          color: renderColor,
          startScale: 1.0,
          endScale: 1.65,
          maxLife: 0.16,
          opacity: 0.72,
        });
      }
      return;
    }

    if (count < 10) {
      // Heavy Conqueror / Gear 5 impact strike: branching red-black Haoshoku arcs + sharp crimson shock ring
      this.fireQuarksBurst(this.quarksLightningPool, this.lightningCursor++, pos, renderColor, 0, 0, 0.95);
      this.spawn3DLightningArcs(pos, Math.min(5, Math.round(count * 0.65)), renderColor, 1.05);
      this.trails.spawnSlashRibbon(pos, this.elapsed * 2.5, {
        colorHex: renderColor,
        secondaryHex: coreHex,
        radius: 1.95,
        arcAngle: Math.PI * 1.35,
        tilt: 0.3,
        width: 0.35,
        duration: 0.26,
        yOffset: 1.4,
      });
      if (isDarkCrimson || count >= 8) {
        _boltStart.set(pos.x, pos.y + (count >= 8 ? 5.4 : 4.2), pos.z);
        _boltEnd.set(pos.x, pos.y + 0.15, pos.z);
        this.spawnSimplexLightningBolt(_boltStart, _boltEnd, {
          colorHex: renderColor,
          coreHex,
          width: count >= 8 ? 0.22 : 0.18,
          displacement: count >= 8 ? 0.88 : 0.72,
          duration: 0.25,
          segments: 12,
          branches: isDarkCrimson ? 2 : 1,
        });
      }
      this.spawnShockwave(pos, renderColor, 0.68, 6.8, 0.28);
      if (isDarkCrimson) {
        this.spawnShockwave(pos, 0xff1e3c, 0.45, 4.9, 0.21, Math.PI * 0.44);
      }
      this.spawnRockDebris(pos, 3, renderColor, 0.85);
      const spriteCount = count >= 8 ? 4 : 3;
      for (let i = 0; i < spriteCount; i++) {
        _vfxPosA.set(
          pos.x + (Math.random() - 0.5) * 2.6,
          pos.y + 0.5 + Math.random() * 2.4,
          pos.z + (Math.random() - 0.5) * 2.6
        );
        this.spawnSprite('haki', _vfxPosA, {
          color: renderColor,
          startScale: 1.4 + Math.random() * 0.8,
          endScale: 2.2 + Math.random() * 0.8,
          maxLife: 0.18 + Math.random() * 0.12,
          opacity: 0.76,
        });
      }
      return;
    }

    // Ultimate Conqueror impact (count >= 10)
    this.fireQuarksBurst(this.quarksLightningPool, this.lightningCursor++, pos, renderColor, 0, 0, 1.15);
    this.fireQuarksBurst(this.quarksPlasmaPool, this.plasmaCursor++, pos, renderColor, 0, 0, 1.2);
    this.spawn3DLightningArcs(pos, Math.min(7, Math.round(count * 0.65)), renderColor, 1.2);
    this.trails.spawnSlashRibbon(pos, this.elapsed * 2.5, {
      colorHex: renderColor,
      secondaryHex: coreHex,
      radius: 2.65,
      arcAngle: Math.PI * 1.4,
      tilt: 0.3,
      width: 0.44,
      duration: 0.28,
      yOffset: 1.45,
    });
    _boltStart.set(pos.x, pos.y + 6.8, pos.z);
    _boltEnd.set(pos.x, pos.y + 0.15, pos.z);
    this.spawnSimplexLightningBolt(_boltStart, _boltEnd, {
      colorHex: renderColor,
      coreHex,
      width: 0.24,
      displacement: 1.0,
      duration: 0.28,
      segments: 16,
      branches: 2,
    });
    this.spawnEnergyPillar(pos, renderColor, 1.9, 15, 0.5);
    this.spawnShockwave(pos, renderColor, 1.1, 10.5, 0.38);

    for (let i = 0; i < 5; i++) {
      _vfxPosA.set(
        pos.x + (Math.random() - 0.5) * 3.2,
        pos.y + 0.5 + Math.random() * 2.8,
        pos.z + (Math.random() - 0.5) * 3.2
      );
      this.spawnSprite('haki', _vfxPosA, {
        color: renderColor,
        startScale: 1.8 + Math.random() * 1.0,
        endScale: 2.8 + Math.random() * 1.0,
        maxLife: 0.2 + Math.random() * 0.14,
        opacity: 0.82,
      });
    }
  }

  public spawnSteamOrNikaClouds(
    pos: THREE.Vector3,
    count = 6,
    color = 0xffffff,
    spread = 2.2
  ): void {
    for (let i = 0; i < count; i++) {
      const a = (i / count) * Math.PI * 2 + Math.random() * 0.5;
      // The steam blows out from around the legs, so face and fists stay clear.
      _vfxPosA.set(
        pos.x + Math.cos(a) * 1.05,
        pos.y + 0.25 + Math.random() * 0.8,
        pos.z + Math.sin(a) * 1.05
      );
      _vfxVel.set(Math.cos(a) * spread, 1.1 + Math.random() * 1.3, Math.sin(a) * spread);
      this.spawnSprite('cloud', _vfxPosA, {
        color,
        startScale: 0.7,
        endScale: 1.9 + Math.random() * 0.9,
        maxLife: 0.45 + Math.random() * 0.25,
        vel: _vfxVel,
        opacity: 0.6,
      });
    }
  }

  public spawnTransformationAwakeningBurst(
    pos: THREE.Vector3,
    primaryHex: number,
    secondaryHex: number,
    heroHeight: number,
    withHakiLightning: boolean,
    isSteamOnly = false
  ): void {
    const safeHeight = Math.max(1.8, heroHeight || 3.2);
    const hScale = THREE.MathUtils.clamp(safeHeight / 3.2, 0.85, 2.5);
    const reduced = this.reducedStrikeFx;

    // Themed GPU spectacle (implosion -> release flash, cracks, motifs, helix, dome, drum ripples).
    // The theme comes from the hero/form palette query Fighter makes right before this call.
    const theme = takeFormThemeForBurst(primaryHex, secondaryHex);
    const fx = this.formFxSystem();
    fx.lowDetail = reduced;
    fx.burst(pos, theme, primaryHex, secondaryHex, safeHeight);

    _vfxPosA.set(pos.x, Math.max(0.08, pos.y + 0.08), pos.z);
    if (isSteamOnly) {
      // Gear 2 / Gear 3 steam: soft rings only; the GPU layer carries the steam jets.
      _vfxPosB.set(pos.x, pos.y + safeHeight * 0.45, pos.z);
      this.spawnShockwave(_vfxPosA, secondaryHex, 0.58 * hScale, 3.8 * hScale, 0.34, 0, 0.42);
      this.spawnShockwave(_vfxPosB, primaryHex, 0.44 * hScale, 2.8 * hScale, 0.28, 0, 0.42);
      return;
    }

    // Pooled punch layer at t=0 (camera trauma / sound beat); the GPU release follows ~0.2 s later.
    this.spawnShockwave(_vfxPosA, primaryHex, 1.0 * hScale, 9.6 * hScale, 0.45, 0);
    this.spawnRockDebris(pos, Math.round(4 + theme.crack * 8), primaryHex, Math.min(1.85, 1.15 * hScale));

    const lightning = withHakiLightning || theme.lightning > 0;
    if (lightning) {
      const arcScale = Math.min(1.65, 1.18 * hScale);
      const arcHex = theme.lightning > 0 && theme.lightningHex >= 0 ? theme.lightningHex : primaryHex;
      const arcs = Math.max(4, theme.lightning || 8);
      this.spawn3DLightningArcs(pos, reduced ? Math.ceil(arcs * 0.5) : arcs, arcHex, arcScale);
      if (!reduced) {
        this.spawn3DLightningArcs(pos, 3, secondaryHex, arcScale * 0.88);
        this.fireQuarksBurst(this.quarksPlasmaPool, this.plasmaCursor++, _vfxPosA, arcHex, 0, 0, hScale);
      }
    }

    const isLightAura = primaryHex === 0xffffff || primaryHex === 0xf8fafc || primaryHex === 0xe0f2fe ||
      primaryHex === 0xe2e8f0 || primaryHex === 0xfef08a || secondaryHex === 0xfef08a;
    if (isLightAura) {
      this.fireQuarksBurst(this.quarksNikaSunPool, this.nikaSunCursor++, _vfxPosA, primaryHex, 0, 0, hScale);
    } else {
      this.fireQuarksBurst(this.quarksEmberPool, this.emberCursor++, _vfxPosA, primaryHex, 0, -Math.PI * 0.5, hScale);
    }
    if (reduced) return;
    this.trails.spawnSlashRibbon(pos, this.elapsed * 2.2, {
      colorHex: primaryHex,
      secondaryHex,
      radius: 2.35 * hScale,
      arcAngle: Math.PI * 1.55,
      tilt: 0.22,
      width: 0.44 * Math.min(1.5, hScale),
      duration: 0.36,
      yOffset: safeHeight * 0.45,
    });
    this.trails.spawnSlashRibbon(pos, this.elapsed * 2.2 + Math.PI, {
      colorHex: secondaryHex,
      secondaryHex: 0xffffff,
      radius: 1.95 * hScale,
      arcAngle: Math.PI * 1.38,
      tilt: -0.34,
      width: 0.34 * Math.min(1.5, hScale),
      duration: 0.32,
      yOffset: safeHeight * 0.65,
    });
  }

  /**
   * Creates the awakening layer ahead of the first awakening, so its shaders are built along with the others.
   * Returns the picture it draws with, which does not sit in an ordinary `map`.
   */
  public readyAwakening(): THREE.Texture {
    this.formFxSystem();
    return getFormGlyphAtlas();
  }

  /** Lazily created pooled form-transformation GPU layer (lives under `this.group`). */
  private formFxSystem(): FormTransformFx {
    return getFormTransformFx(this) ?? createFormTransformFx(this, this.group, () => this.elapsed);
  }

  public spawnFireExplosion(pos: THREE.Vector3, color = 0xf97316, scale = 1.0): void {
    this.fireQuarksBurst(this.quarksSparkPool, this.sparkCursor++, pos, color);
    this.fireQuarksBurst(this.quarksEmberPool, this.emberCursor++, pos, color, 0, -Math.PI * 0.5, scale);
    this.trails.spawnSlashRibbon(pos, this.elapsed * 2.7, {
      colorHex: color,
      secondaryHex: 0xfef08a,
      radius: 2.1 * scale,
      arcAngle: Math.PI * 1.32,
      tilt: 0.25,
      width: 0.44 * Math.min(1.5, scale),
      duration: 0.28,
      yOffset: 0.9,
    });
    this.spawnPlasmaDome(pos, color, 0xfef08a, 0.9 * scale, 5.8 * scale, 0.4);
    this.spawnRockDebris(pos, Math.round(7 * scale), color, scale);

    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      _vfxVel.set(Math.cos(a) * 5.5 * scale, 3.2 + Math.random() * 4.5, Math.sin(a) * 5.5 * scale);
      this.spawnSprite('fire', pos, {
        color,
        startScale: 1.5 * scale,
        endScale: 4.5 * scale,
        maxLife: 0.36 + Math.random() * 0.18,
        vel: _vfxVel,
        spin: 3,
      });
    }
    this.spawnShockwave(pos, color, 1.2 * scale, 11.2 * scale, 0.44);
  }

  public spawnWaterSplash(pos: THREE.Vector3): void {
    this.fireQuarksBurst(this.quarksWaterPool, this.waterCursor++, pos, 0x38bdf8, 0, -Math.PI * 0.5, 1.15);
    this.trails.spawnSlashRibbon(pos, this.elapsed * 1.9, {
      colorHex: 0x0ea5e9,
      secondaryHex: 0xe0f2fe,
      radius: 2.35,
      arcAngle: Math.PI * 1.4,
      tilt: 0.15,
      width: 0.48,
      duration: 0.32,
      yOffset: 0.7,
    });
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      _vfxVel.set(Math.cos(a) * 4.2, 8 + Math.random() * 5, Math.sin(a) * 4.2);
      this.spawnSprite('cloud', pos, {
        color: 0xbaf0ff,
        startScale: 1.2,
        endScale: 3.8,
        maxLife: 0.65,
        vel: _vfxVel,
        gravity: 18,
        opacity: 0.9,
      });
    }
    this.spawnShockwave(pos, 0x7dd3fc, 1.8, 12.0, 0.55);
  }

  public update(dt: number): void {
    this.elapsed += dt;
    this.particles.lowDetail = this.reducedStrikeFx;
    this.particles.update(dt);
    this.mobaMoments.low = this.reducedStrikeFx;
    this.mobaMoments.update(dt);
    if (this.quarksInitialized && this.quarksActiveCooldown > 0) {
      this.quarksActiveCooldown = Math.max(0, this.quarksActiveCooldown - dt);
      this.quarksRenderer.update(dt);
    }
    this.trails.update(dt);
    this.combos.ribbons.update(dt);
    this.combos.art.update(dt);
    this.strikes.update(dt);
    this.ultimateWarnings.update(dt);
    this.ultimateArt.update(dt);
    this.stepArt.update(dt);
    this.moves.update(dt, this.lens?.position ?? HIGH_ABOVE, this.reducedStrikeFx);

    for (const kind of SPRITE_KINDS) {
      const pool = this.spritePools[kind];
      for (let i = 0; i < pool.length; i++) {
        const p = pool[i];
        if (!p.active) continue;
        p.life += dt;
        const t = p.life / p.maxLife;
        if (t >= 1) {
          p.active = false;
          p.sprite.visible = false;
          continue;
        }
        p.vel.y -= p.gravity * dt;
        p.sprite.position.addScaledVector(p.vel, dt);
        const s = THREE.MathUtils.lerp(
          p.startScale,
          p.endScale,
          1 - Math.pow(1 - t, 2)
        );
        p.sprite.scale.setScalar(s);
        const mat = p.sprite.material as THREE.SpriteMaterial;
        mat.opacity = (1 - t * t) * p.baseOpacity;
        mat.rotation += p.spin * dt;
      }
    }

    for (let i = 0; i < this.ringPool.length; i++) {
      const r = this.ringPool[i];
      if (!r.active) continue;
      r.life += dt;
      const t = r.life / r.maxLife;
      if (t >= 1) {
        r.active = false;
        r.mesh.visible = false;
        continue;
      }
      const s = THREE.MathUtils.lerp(
        r.startScale,
        r.endScale,
        1 - Math.pow(1 - t, 3)
      );
      r.mesh.scale.setScalar(s);
      // Punchy timing: ~2-frame fade-in, slow ease-out.
      r.mat.opacity = Math.min(1, t * 20) * Math.pow(1 - t, 1.35) * r.baseOpacity;
      setRingProgress(r.mat, t);
    }

    for (let i = 0; i < this.slashArcPool.length; i++) {
      const s = this.slashArcPool[i];
      if (!s.active) continue;
      s.life += dt;
      const t = s.life / s.maxLife;
      if (t >= 1) {
        s.active = false;
        s.group.visible = false;
        continue;
      }
      const sc = THREE.MathUtils.lerp(s.startScale, s.endScale, 1 - Math.pow(1 - t, 2));
      s.group.scale.setScalar(sc);
      s.group.rotation.z += s.spinSpeed * dt;
      s.outerMat.uniforms.uTime.value = this.elapsed;
      s.outerMat.uniforms.uProgress.value = t;
      // The analytic core sweeps in and erodes its own tail; keep opacity high until late.
      s.coreMat.opacity = Math.min(1, (1 - t) * 1.6);
      setSlashProgress(s.coreMat, t);
    }

    for (let i = 0; i < this.domePool.length; i++) {
      const d = this.domePool[i];
      if (!d.active) continue;
      d.life += dt;
      const t = d.life / d.maxLife;
      if (t >= 1) {
        d.active = false;
        d.mesh.visible = false;
        continue;
      }
      const sc = THREE.MathUtils.lerp(d.startScale, d.endScale, 1 - Math.pow(1 - t, 3));
      d.mesh.scale.setScalar(sc);
      d.mesh.rotation.y += dt * 3.2;
      d.mat.uniforms.uTime.value = this.elapsed;
      d.mat.uniforms.uProgress.value = t;
    }

    for (let i = 0; i < this.pillarPool.length; i++) {
      const p = this.pillarPool[i];
      if (!p.active) continue;
      p.life += dt;
      const t = p.life / p.maxLife;
      if (t >= 1) {
        p.active = false;
        p.group.visible = false;
        continue;
      }
      const rEnvelope =
        t < 0.22
          ? THREE.MathUtils.lerp(0.25, 1.15, t / 0.22)
          : THREE.MathUtils.lerp(1.15, 0.15, (t - 0.22) / 0.78);
      const rad = p.baseRadius * rEnvelope;
      p.group.scale.set(rad, p.height, rad);
      p.group.rotation.y += dt * 5.5;
      p.outerMat.uniforms.uTime.value = this.elapsed;
      p.outerMat.uniforms.uProgress.value = t * 0.85;
    }

    for (let i = 0; i < this.sonicConePool.length; i++) {
      const c = this.sonicConePool[i];
      if (!c.active) continue;
      c.life += dt;
      const t = c.life / c.maxLife;
      if (t >= 1) {
        c.active = false;
        c.mesh.visible = false;
        continue;
      }
      c.mesh.position.addScaledVector(c.vel, dt);
      const sc = THREE.MathUtils.lerp(c.startScale, c.endScale, 1 - Math.pow(1 - t, 2));
      c.mesh.scale.set(sc, sc, sc * 1.15);
      c.mesh.rotateZ(dt * 16);
      c.mat.uniforms.uTime.value = this.elapsed;
      c.mat.uniforms.uProgress.value = t;
    }

    for (let i = 0; i < this.lightning3DPool.length; i++) {
      const l = this.lightning3DPool[i];
      if (!l.active) continue;
      l.life += dt;
      const t = l.life / l.maxLife;
      if (t >= 1) {
        l.active = false;
        l.group.visible = false;
        continue;
      }
      // Coherent 3D simplex-noise crackle twist & plasma luminance flicker
      const twist = simplexNoise3D(l.noiseSeed, this.elapsed * 26, t * 4.2);
      const pulse = simplexNoise3D(l.noiseSeed + 19.7, this.elapsed * 34, 1.8);
      l.group.rotation.y = l.baseYaw + twist * 0.42;
      const flicker = 0.62 + (pulse * 0.5 + 0.5) * 0.38;
      l.outerMat.opacity = (1 - t) * flicker;
      l.coreMat.opacity = (1 - t * 0.78) * (0.78 + (pulse * 0.5 + 0.5) * 0.22);
    }

    for (let i = 0; i < this.rockPool.length; i++) {
      const r = this.rockPool[i];
      if (!r.active) continue;
      r.life += dt;
      const t = r.life / r.maxLife;
      if (t >= 1) {
        r.active = false;
        r.mesh.visible = false;
        continue;
      }
      r.vel.y -= 26 * dt;
      r.mesh.position.addScaledVector(r.vel, dt);
      if (r.mesh.position.y < 0.1 && r.vel.y < 0) {
        r.mesh.position.y = 0.1;
        r.vel.y *= -0.42;
        r.vel.x *= 0.72;
        r.vel.z *= 0.72;
      }
      r.mesh.rotation.x += r.rotSpeed.x * dt;
      r.mesh.rotation.y += r.rotSpeed.y * dt;
      r.mesh.rotation.z += r.rotSpeed.z * dt;
      // A rock shrinks away at its end, and when it flies at the lens.
      const near = this.lens ? THREE.MathUtils.clamp((r.mesh.position.distanceTo(this.lens.position) - 1.8) / 3.4, 0, 1) : 1;
      r.mesh.scale.copy(r.size).multiplyScalar(Math.max(0.001, near * Math.min(1, (1 - t) / 0.28)));
    }

    for (let i = 0; i < this.skillLightPool.length; i++) {
      const l = this.skillLightPool[i];
      if (!l.active) continue;
      l.life += dt;
      const t = l.life / l.maxLife;
      if (t >= 1) {
        l.active = false;
        l.airMat.opacity = 0;
        l.groundMat.opacity = 0;
        l.group.visible = false;
        continue;
      }
      const fade = 1 - t * t;
      l.airMat.opacity = l.peakOpacity * fade;
      l.groundMat.opacity = l.peakOpacity * 1.15 * fade;
      l.group.scale.setScalar(l.baseRadius * (0.65 + t * 0.55));
    }

    this.updateSignatureMeshPool(this.additiveSigPool, dt);
    this.updateSignatureMeshPool(this.solidSigPool, dt);

    for (let i = 0; i < this.slashCagePool.length; i++) {
      const sc = this.slashCagePool[i];
      if (!sc.active) continue;
      sc.life += dt;
      const t = sc.life / sc.maxLife;
      if (t >= 1) {
        sc.active = false;
        sc.group.visible = false;
        continue;
      }
      sc.group.rotation.y += dt * (t < 0.65 ? 1.8 : 14);
      if (t >= 0.65 && !sc.detonated) {
        sc.detonated = true;
        this.spawnPlasmaDome(sc.group.position, sc.colorHex, 0xffffff, 1.1, 7.2, 0.36);
        this.spawnHakiLightningBurst(sc.group.position, 8, sc.colorHex);
      }
      sc.group.scale.setScalar(t < 0.65 ? 1 + Math.sin(t * 28) * 0.04 : 1 + (t - 0.65) * 2.4);
      sc.bladeMat.opacity = t < 0.65 ? 0.92 : (1 - (t - 0.65) / 0.35) * 0.95;
      sc.coreMat.opacity = t < 0.65 ? 1.0 : 1 - (t - 0.65) / 0.35;
    }

    for (let i = 0; i < this.lightningCagePool.length; i++) {
      const lc = this.lightningCagePool[i];
      if (!lc.active) continue;
      lc.life += dt;
      const t = lc.life / lc.maxLife;
      if (t >= 1) {
        lc.active = false;
        lc.group.visible = false;
        continue;
      }
      for (let idx = 0; idx < lc.rings.length; idx++) {
        const ring = lc.rings[idx];
        ring.rotation.x += dt * (6 + idx * 2.2);
        ring.rotation.y -= dt * (5 + idx * 1.7);
      }
      if (t < 0.68) {
        // Constrict tightly around target before implosion!
        lc.group.scale.setScalar(THREE.MathUtils.lerp(1.32, 0.72, t / 0.68));
      } else {
        if (!lc.detonated) {
          lc.detonated = true;
          this.spawnFireExplosion(lc.group.position, lc.colorHex, 1.35);
          this.spawn3DLightningArcs(lc.group.position, 8, 0xfef08a, 1.35);
        }
        lc.group.scale.setScalar(0.72 + ((t - 0.68) / 0.32) * 2.5);
        lc.ringMat.opacity = (1 - (t - 0.68) / 0.32) * 0.95;
      }
    }

    for (let i = 0; i < this.dizzyStarsPool.length; i++) {
      const ds = this.dizzyStarsPool[i];
      if (!ds.active) continue;
      ds.life += dt;
      const t = ds.life / ds.maxLife;
      if (t >= 1) {
        ds.active = false;
        ds.group.visible = false;
        continue;
      }
      ds.group.rotation.y += dt * 7.5;
      ds.group.rotation.z = Math.sin(this.elapsed * 9.0) * 0.18;
      for (let sIdx = 0; sIdx < ds.stars.length; sIdx++) {
        ds.stars[sIdx].rotation.y -= dt * 9.0;
        ds.stars[sIdx].position.y = Math.sin(this.elapsed * 12 + sIdx * 1.4) * 0.14;
      }
      ds.starMat.opacity = t < 0.75 ? 1.0 : 1 - (t - 0.75) / 0.25;
    }

    // Update Pre-Pooled Arcing 3D Flagship Artillery Shells & Staggered Salvo Detonations (0 GC!)
    for (let i = 0; i < this.navalShellPool.length; i++) {
      const sh = this.navalShellPool[i];
      if (!sh.active) continue;
      sh.elapsed += dt;
      if (sh.elapsed < sh.delay) continue;

      const u = (sh.elapsed - sh.delay) / sh.flightDuration;
      if (u >= 1) {
        sh.active = false;
        sh.group.visible = false;
        if (!sh.impacted) {
          sh.impacted = true;
          this.detonatePooledNavalShell(sh);
        }
        continue;
      }

      if (!sh.group.visible) {
        sh.group.visible = true;
      }
      const arcOffset = sh.arcHeight * 4 * u * (1 - u);
      _vfxPosA.lerpVectors(sh.startPos, sh.endPos, u);
      _vfxPosA.y += arcOffset;

      const uNext = Math.min(1, u + 0.045);
      const nextArc = sh.arcHeight * 4 * uNext * (1 - uNext);
      _vfxPosB.lerpVectors(sh.startPos, sh.endPos, uNext);
      _vfxPosB.y += nextArc;

      sh.group.position.copy(_vfxPosA);
      sh.group.lookAt(_vfxPosB);
      sh.haloMesh.rotation.z += dt * 16;
    }

    // Update Pre-Pooled Sweeping 3D Gaon Cannon Energy Beam (Thousand Sunny — 0 GC!)
    for (let i = 0; i < this.gaonBeamPool.length; i++) {
      const gb = this.gaonBeamPool[i];
      if (!gb.active) continue;
      gb.life += dt;
      const t = gb.life / gb.maxLife;
      if (t >= 1) {
        gb.active = false;
        gb.group.visible = false;
        continue;
      }
      const sweepT = THREE.MathUtils.clamp(t * 1.12, 0, 1);
      _vfxPosA.lerpVectors(gb.sweepStart, gb.sweepEnd, sweepT);
      _vfxPosB.subVectors(_vfxPosA, gb.originPos);
      const beamLen = Math.max(2, _vfxPosB.length());
      _vfxPosC.addVectors(gb.originPos, _vfxPosA).multiplyScalar(0.5);
      _vfxPosB.normalize();
      _vfxQuat.setFromUnitVectors(_vfxUpAxis, _vfxPosB);

      const pulse = Math.sin(Math.min(1, t * 1.05) * Math.PI);
      const outerRad = 0.65 + pulse * 1.35;
      const coreRad = 0.28 + pulse * 0.68;

      gb.outerMesh.position.copy(_vfxPosC);
      gb.outerMesh.quaternion.copy(_vfxQuat);
      gb.outerMesh.scale.set(outerRad, beamLen, outerRad);

      gb.coreMesh.position.copy(_vfxPosC);
      gb.coreMesh.quaternion.copy(_vfxQuat);
      gb.coreMesh.scale.set(coreRad, beamLen, coreRad);

      gb.muzzleRing.position.copy(_vfxPosA);
      gb.muzzleRing.rotation.set(Math.PI * 0.5, 0, this.elapsed * 12);
      gb.muzzleRing.scale.setScalar(1.4 + pulse * 2.2);

      const fade = t < 0.72 ? 1 : Math.max(0, 1 - (t - 0.72) / 0.28);
      gb.outerMat.opacity = 0.86 * fade;
      gb.coreMat.opacity = 0.96 * fade;
      gb.ringMat.opacity = 0.9 * fade;

      if (gb.life >= gb.nextShockTime) {
        gb.nextShockTime += 0.14;
        this.spawnShockwave(_vfxPosA, gb.accentHex, 0.95, 7.6, 0.36, 0);
        this.spawnShockwave(_vfxPosA, 0xffffff, 0.6, 5.2, 0.26, 0);
        this.spawnRockDebris(_vfxPosA, 5, gb.secondaryHex, 1.08);
        this.spawnSkillLight(_vfxPosA, gb.accentHex, 4.2, 16, 0.26);
      }
    }

    // Update Pre-Pooled Conqueror's Haki Transformation Cataclysm Pool (0 GC!)
    for (let i = 0; i < this.conquerorCataclysmPool.length; i++) {
      const cat = this.conquerorCataclysmPool[i];
      if (!cat.active) continue;
      cat.life += dt;
      const t = cat.life / cat.maxLife;
      if (t >= 1) {
        cat.active = false;
        cat.group.visible = false;
        cat.coreMesh.count = 0;
        cat.glowMesh.count = 0;
        continue;
      }

      // Weighty 3-frame anime hold (~105ms cadence) over 0.85s
      cat.regenTimer -= dt;
      if (cat.regenTimer <= 0) {
        cat.regenTimer = 0.105;
        this.rebuildCataclysmBolts(cat, t);
      }

      const boltFade = t < 0.58 ? 1.0 : Math.max(0, 1 - (t - 0.58) / 0.42);
      const flicker = 0.86 + nextPooledRng(cat) * 0.14;
      cat.glowMat.opacity = 0.64 * boltFade * flicker;
      cat.coreMat.opacity = 0.96 * boltFade;

      // 360-degree ground shockwave sweep across `radius` + scorched crimson-black impact ring
      const sweepEase = 1 - Math.pow(1 - Math.min(1, t / 0.62), 2.8);
      const torusRadius = Math.max(0.8, 1.2 + sweepEase * cat.radius);
      cat.shockTorusMesh.scale.set(torusRadius, torusRadius, 1.0 + (1 - t) * 1.4);
      cat.shockTorusMat.opacity = Math.max(0, 1 - t / 0.72) * 0.62;

      const scorchEase = 1 - Math.pow(1 - Math.min(1, t / 0.35), 2.2);
      const scorchScale = 1.4 + scorchEase * (cat.radius * 0.72);
      const scorchFade = t < 0.48 ? 0.88 : Math.max(0, (1 - (t - 0.48) / 0.52) * 0.88);
      cat.scorchRingMesh.scale.setScalar(scorchScale);
      cat.scorchRingMat.opacity = scorchFade;
      cat.scorchRimMesh.scale.setScalar(scorchScale * 1.08);
      cat.scorchRimMat.opacity = scorchFade * 0.66;
    }

    // Update Pre-Pooled Gear 5 Toon Star + Manga Ink Ring + Conqueror Spark Pool (0 GC!)
    for (let i = 0; i < this.gear5ToonStarPool.length; i++) {
      const burst = this.gear5ToonStarPool[i];
      if (!burst.active) continue;
      burst.life += dt;
      const t = burst.life / burst.maxLife;
      if (t >= 1) {
        burst.active = false;
        burst.group.visible = false;
        burst.coreMesh.count = 0;
        burst.glowMesh.count = 0;
        continue;
      }

      // Bouncing golden-white 3D Toon Stars with cartoony gravity & elastic floor rebound
      const popIn = t < 0.14 ? 0.45 + (t / 0.14) * 0.85 : 1.0;
      const shrinkOut = t > 0.68 ? Math.max(0, 1 - (t - 0.68) / 0.32) : 1.0;
      for (let s = 0; s < burst.stars.length; s++) {
        const star = burst.stars[s];
        star.vel.y -= 21.5 * dt;
        star.mesh.position.addScaledVector(star.vel, dt);
        if (star.mesh.position.y < burst.floorLocalY && star.vel.y < 0) {
          star.mesh.position.y = burst.floorLocalY;
          star.vel.y = Math.abs(star.vel.y) * 0.62;
          star.vel.x *= 0.82;
          star.vel.z *= 0.82;
          star.squash = 0.36;
        }
        star.squash = Math.max(0, star.squash - dt * 2.8);
        star.mesh.rotation.x += star.spin.x * dt;
        star.mesh.rotation.y += star.spin.y * dt;
        star.mesh.rotation.z += star.spin.z * dt;
        const sc = star.baseScale * popIn * shrinkOut;
        star.mesh.scale.set(
          sc * (1 + star.squash * 0.55),
          sc * (1 - star.squash * 0.42),
          sc * (1 + star.squash * 0.35)
        );
      }
      const starOpacity = t < 0.64 ? 1.0 : Math.max(0, 1 - (t - 0.64) / 0.36);
      burst.goldMat.opacity = starOpacity;
      burst.whiteMat.opacity = starOpacity;

      // Crisp black-and-white manga ink impact ring snap (first 0.30s)
      const ringT = Math.min(1, burst.life / 0.3);
      if (ringT < 1) {
        const ringEase = 1 - Math.pow(1 - ringT, 3.0);
        const inkS = burst.scale * (0.45 + ringEase * 2.45);
        burst.inkGroup.visible = true;
        burst.inkBlackRingMesh.scale.setScalar(inkS * 1.12);
        burst.inkWhiteRingMesh.scale.setScalar(inkS * 0.94);
        const inkFade = ringT < 0.35 ? 1.0 : Math.max(0, 1 - (ringT - 0.35) / 0.65);
        burst.inkBlackRingMat.opacity = 0.94 * inkFade;
        burst.inkWhiteRingMat.opacity = 0.98 * inkFade;
      } else {
        burst.inkGroup.visible = false;
      }

      // 5 snapping branching crimson-black Conqueror Haki lightning sparks holding ~68ms per anime pose
      const sparkT = Math.min(1, burst.life / 0.44);
      if (sparkT < 1) {
        burst.regenTimer -= dt;
        if (burst.regenTimer <= 0) {
          burst.regenTimer = 0.068;
          this.rebuildToonStarConquerorSparks(burst, sparkT);
        }
        const spFade = Math.max(0, 1 - sparkT * sparkT);
        burst.glowMat.opacity = 0.94 * spFade;
        burst.coreMat.opacity = 0.99 * spFade;
      } else {
        burst.coreMesh.count = 0;
        burst.glowMesh.count = 0;
      }
    }

    for (let i = 0; i < this.mobaTowerShotPool.length; i++) {
      const ts = this.mobaTowerShotPool[i];
      if (!ts.active) continue;
      ts.life += dt;
      const t = ts.life / ts.maxLife;
      if (t >= 1) {
        ts.active = false;
        ts.group.visible = false;
        this.spawnShockwave(ts.to, ts.colorHex, 0.45, 3.4, 0.26, 0, 0.95);
        this.spawnShockwave(ts.to, 0xfef08a, 0.28, 2.1, 0.2, 0, 0.92);
        this.spawnSprite('impact', ts.to, {
          color: 0xfef08a,
          startScale: 1.85,
          endScale: 0.35,
          maxLife: 0.2,
          opacity: 0.96,
        });
        this.fireQuarksBurst(this.quarksSparkPool, this.sparkCursor++, ts.to, ts.colorHex, 0, 0, 1.0);
        this.spawnSkillLight(ts.to, ts.colorHex, 4.2, 14, 0.26);
        continue;
      }
      _vfxPosA.lerpVectors(ts.from, ts.to, t);
      _vfxPosA.y += Math.sin(t * Math.PI) * 1.15;
      const nextT = Math.min(1, t + 0.04);
      _vfxPosB.lerpVectors(ts.from, ts.to, nextT);
      _vfxPosB.y += Math.sin(nextT * Math.PI) * 1.15;
      ts.group.position.copy(_vfxPosA);
      if (_vfxPosA.distanceToSquared(_vfxPosB) > 1e-6) {
        ts.group.lookAt(_vfxPosB);
      } else {
        ts.group.lookAt(ts.to);
      }
      const spawnBoost = Math.min(1, t * 8);
      ts.group.scale.setScalar(0.75 + 0.25 * spawnBoost);
      const pulse = 1 + Math.sin(t * Math.PI * 4) * 0.1;
      ts.coreMesh.scale.setScalar(0.38 * pulse);
      ts.haloMesh.scale.set(0.76 * pulse, 0.76 * pulse, 0.92 * pulse);
      ts.ringAMesh.rotation.z += dt * 15;
      ts.ringAMesh.rotation.x += dt * 6;
      ts.ringBMesh.rotation.z -= dt * 13;
      ts.ringBMesh.rotation.y += dt * 8;
      ts.tailMesh.rotation.z += dt * 16;
      ts.ribbonGroup.rotation.z += dt * 20;
    }

    for (let i = 0; i < this.mobaRespawnRingPool.length; i++) {
      const rr = this.mobaRespawnRingPool[i];
      if (!rr.active) continue;
      rr.life += dt;
      const t = rr.life / rr.maxLife;
      if (t >= 1) {
        rr.active = false;
        rr.group.visible = false;
        continue;
      }
      const ease = 1 - Math.pow(1 - t, 2.5);
      const sc = 0.8 + ease * 3.2;
      rr.ringMesh.scale.setScalar(sc);
      rr.ringMesh.rotation.z += dt * 4.5;
      rr.ringMat.opacity = (1 - t) * 0.9;
      rr.upperRingMesh.position.y = 0.2 + ease * 3.8;
      rr.upperRingMesh.scale.setScalar(2.2 - ease * 1.1);
      rr.upperMat.opacity = (1 - t) * 0.82;
    }

    for (let i = 0; i < this.riverRipplePool.length; i++) {
      const rp = this.riverRipplePool[i];
      if (!rp.active) continue;
      rp.life += dt;
      const t = rp.life / rp.maxLife;
      if (t >= 1) {
        rp.active = false;
        rp.group.visible = false;
        continue;
      }
      const ease = 1 - Math.pow(1 - t, 2);
      rp.outerRing.scale.setScalar(0.35 + ease * 2.2);
      rp.innerRing.scale.setScalar(0.2 + ease * 1.45);
      rp.outerMat.opacity = (1 - t) * 0.72;
      rp.innerMat.opacity = (1 - t) * 0.65;
    }

    for (let i = 0; i < this.bushLeafPool.length; i++) {
      const bl = this.bushLeafPool[i];
      if (!bl.active) continue;
      bl.life += dt;
      const t = bl.life / bl.maxLife;
      if (t >= 1) {
        bl.active = false;
        bl.group.visible = false;
        continue;
      }
      for (let k = 0; k < bl.leaves.length; k++) {
        const leaf = bl.leaves[k];
        bl.vels[k].y -= 3.6 * dt;
        leaf.position.addScaledVector(bl.vels[k], dt);
        leaf.position.x += Math.sin(this.elapsed * 9 + k * 1.7) * 0.55 * dt;
        leaf.rotation.x += bl.spins[k].x * dt;
        leaf.rotation.y += bl.spins[k].y * dt;
        leaf.rotation.z += bl.spins[k].z * dt;
      }
      bl.mat.opacity = (1 - t * t) * 0.92;
    }

    for (let i = 0; i < this.mobaPingBeamPool.length; i++) {
      const pb = this.mobaPingBeamPool[i];
      if (!pb.active) continue;
      pb.life += dt;
      const t = pb.life / pb.maxLife;
      if (t >= 1) {
        pb.active = false;
        pb.group.visible = false;
        continue;
      }
      const fade = t < 0.7 ? 1.0 : Math.max(0, 1 - (t - 0.7) / 0.3);
      const pulse = (pb.life * 1.8) % 1;
      pb.ringMesh.scale.setScalar(0.8 + pulse * 4.4);
      pb.ringMat.opacity = (1 - pulse) * 0.9 * fade;
      pb.pillarMesh.scale.set(0.45 + Math.sin(pb.life * 8) * 0.08, 18, 0.45 + Math.sin(pb.life * 8) * 0.08);
      pb.pillarMat.opacity = 0.55 * fade;
      pb.iconMesh.position.y = 5.2 + Math.sin(pb.life * 6) * 0.65;
      pb.iconMesh.rotation.y += dt * 4.2;
      pb.iconMat.opacity = 0.95 * fade;
    }

    for (let i = 0; i < this.groundCraterPool.length; i++) {
      const c = this.groundCraterPool[i];
      if (!c.active) continue;
      c.life += dt;
      const t = c.life / c.maxLife;
      if (t >= 1) {
        c.active = false;
        c.mesh.visible = false;
        continue;
      }
      const popT = Math.min(1, c.life / 0.06);
      const popEase = 1 - Math.pow(1 - popT, 3);
      c.mesh.scale.setScalar(THREE.MathUtils.lerp(c.targetDiameter * 0.35, c.targetDiameter, popEase));
      const fade = t < 0.32 ? 1.0 : Math.pow(Math.max(0, 1 - (t - 0.32) / 0.68), 1.5);
      c.mat.opacity = 0.92 * fade;
    }

    for (let i = 0; i < this.crossFlarePool.length; i++) {
      const f = this.crossFlarePool[i];
      if (!f.active) continue;
      f.life += dt;
      const t = f.life / f.maxLife;
      if (t >= 1) {
        f.active = false;
        f.group.visible = false;
        continue;
      }
      const flashT = Math.min(1, f.life / 0.04);
      let lenScale: number;
      let thickScale: number;
      let alpha: number;
      if (f.life <= 0.04) {
        const popEase = 1 - Math.pow(1 - flashT, 2);
        lenScale = f.targetScale * THREE.MathUtils.lerp(0.55, 1.35, popEase);
        thickScale = f.targetScale * THREE.MathUtils.lerp(0.24, 0.38, popEase);
        alpha = 1.0;
      } else {
        const outT = (f.life - 0.04) / Math.max(0.01, f.maxLife - 0.04);
        lenScale = f.targetScale * (1.35 + outT * 0.35);
        thickScale = f.targetScale * THREE.MathUtils.lerp(0.38, 0.04, Math.pow(outT, 0.7));
        alpha = Math.pow(Math.max(0, 1 - outT), 1.65);
      }
      f.horizSprite.scale.set(lenScale, thickScale, 1);
      f.vertSprite.scale.set(lenScale * 0.78, thickScale * 0.85, 1);
      f.coreSprite.scale.setScalar(f.targetScale * (f.life <= 0.04 ? 0.56 : 0.56 * (1 - t * 0.85)));
      f.horizMat.opacity = 0.98 * alpha;
      f.vertMat.opacity = 0.94 * alpha;
      f.coreMat.opacity = alpha;
    }

    for (let i = 0; i < this.impactStreakPool.length; i++) {
      const s = this.impactStreakPool[i];
      if (!s.active) continue;
      s.life += dt;
      const t = s.life / s.maxLife;
      if (t >= 1) {
        s.active = false;
        s.mesh.visible = false;
        continue;
      }
      s.vel.y -= 18.0 * dt;
      const drag = Math.exp(-3.4 * dt);
      s.vel.multiplyScalar(drag);
      s.mesh.position.addScaledVector(s.vel, dt);
      if (s.mesh.position.y < 0.08 && s.vel.y < 0) {
        s.mesh.position.y = 0.08;
        s.vel.y *= -0.35;
        s.vel.x *= 0.7;
        s.vel.z *= 0.7;
      }
      const speedSq = s.vel.lengthSq();
      if (speedSq > 0.0004) {
        _vfxPosA.copy(s.mesh.position).add(s.vel);
        s.mesh.lookAt(_vfxPosA);
      }
      const spd = Math.sqrt(speedSq);
      const lenScale = THREE.MathUtils.clamp(0.35 + spd * 0.095, 0.3, 2.4) * (1 - t * 0.45);
      const thinScale = s.thickness * (1 - t * 0.65);
      s.mesh.scale.set(thinScale, thinScale, lenScale);
      s.mat.opacity = Math.pow(Math.max(0, 1 - t), 1.25);
    }

    for (let i = this.customFxNodes.length - 1; i >= 0; i--) {
      const node = this.customFxNodes[i];
      node.life += dt;
      const t = node.life / Math.max(0.01, node.maxLife);
      if (t >= 1) {
        this.group.remove(node.group);
        node.dispose();
        this.customFxNodes.splice(i, 1);
      } else {
        node.onUpdate(dt, t);
      }
    }
  }

  private dizzyStarGeo = new THREE.OctahedronGeometry(0.22, 0);
  private dizzyStarsPool: PooledDizzyStars[] = [];
  private customFxNodes: Array<{
    group: THREE.Group;
    life: number;
    maxLife: number;
    onUpdate: (dt: number, t: number) => void;
    dispose: () => void;
  }> = [];

  private updateSignatureMeshPool(sigPool: PooledSignatureMesh[], dt: number): void {
    for (let i = 0; i < sigPool.length; i++) {
      const sm = sigPool[i];
      if (!sm.active) continue;
      sm.life += dt;
      const t = sm.life / sm.maxLife;
      if (t >= 1) {
        sm.active = false;
        sm.mat.opacity = 0;
        sm.mesh.visible = false;
        continue;
      }
      sm.mesh.position.addScaledVector(sm.vel, dt);
      sm.mesh.rotation.x += sm.rotVel.x * dt;
      sm.mesh.rotation.y += sm.rotVel.y * dt;
      sm.mesh.rotation.z += sm.rotVel.z * dt;
      const ease = 1 - Math.pow(1 - t, 2.2);
      sm.mesh.scale.set(
        THREE.MathUtils.lerp(sm.startScale.x, sm.endScale.x, ease),
        THREE.MathUtils.lerp(sm.startScale.y, sm.endScale.y, ease),
        THREE.MathUtils.lerp(sm.startScale.z, sm.endScale.z, ease)
      );
      sm.mat.opacity = sm.baseOpacity * (1 - t * t);
    }
  }

  private registerCustomFx(
    group: THREE.Group,
    maxLife: number,
    onUpdate: (dt: number, t: number) => void,
    dispose: () => void
  ): void {
    // Cap concurrent custom FX groups for buttery 60FPS even during spam!
    if (this.customFxNodes.length >= 10) {
      const oldest = this.customFxNodes.shift();
      if (oldest) {
        this.group.remove(oldest.group);
        oldest.dispose();
      }
    }
    // Guarantee zero shadow-map overhead on all dynamic custom FX submeshes
    group.traverse((obj) => {
      const m = obj as THREE.Mesh;
      if (m.isMesh) {
        m.castShadow = false;
        m.receiveShadow = false;
      }
    });
    this.group.add(group);
    this.customFxNodes.push({ group, life: 0, maxLife, onUpdate, dispose });
  }

  /**
   * Acquires a zero-allocation pooled 3D signature mesh (`SHARED_*_GEO` + `MeshBasicMaterial`,
   * 0 VBO uploads, 0 shader recompiles, 0 shadow-map cost!).
   */
  public spawnPooledSignatureMesh(opts: {
    geo: THREE.BufferGeometry;
    x: number;
    y: number;
    z: number;
    rotX?: number;
    rotY?: number;
    rotZ?: number;
    startSx?: number;
    startSy?: number;
    startSz?: number;
    endSx?: number;
    endSy?: number;
    endSz?: number;
    vx?: number;
    vy?: number;
    vz?: number;
    rx?: number;
    ry?: number;
    rz?: number;
    colorHex: number;
    maxLife?: number;
    opacity?: number;
    additive?: boolean;
  }): void {
    const additive = opts.additive ?? true;
    const pool = additive ? this.additiveSigPool : this.solidSigPool;
    let slot = pool.find((s) => !s.active);
    if (!slot) {
      slot = additive
        ? pool[this.addSigCursor++ % pool.length]
        : pool[this.solidSigCursor++ % pool.length];
    }
    slot.active = true;
    slot.life = 0;
    slot.maxLife = opts.maxLife ?? 0.34;
    slot.baseOpacity = opts.opacity ?? 0.92;
    slot.mesh.geometry = opts.geo;
    slot.mesh.position.set(opts.x, opts.y, opts.z);
    slot.mesh.rotation.set(opts.rotX ?? 0, opts.rotY ?? 0, opts.rotZ ?? 0);
    const sSx = opts.startSx ?? 1;
    const sSy = opts.startSy ?? sSx;
    const sSz = opts.startSz ?? sSx;
    slot.startScale.set(sSx, sSy, sSz);
    slot.endScale.set(opts.endSx ?? sSx * 1.6, opts.endSy ?? sSy * 1.6, opts.endSz ?? sSz * 1.6);
    slot.mesh.scale.copy(slot.startScale);
    slot.vel.set(opts.vx ?? 0, opts.vy ?? 0, opts.vz ?? 0);
    slot.rotVel.set(opts.rx ?? 0, opts.ry ?? 0, opts.rz ?? 0);
    slot.mat.color.setHex(opts.colorHex);
    slot.mat.opacity = slot.baseOpacity;
    slot.mesh.visible = true;
  }

  public reducedStrikeFx = false;
  /**
   * Shared GPU impact layer (glow cards, flashes, stretched sparks, embers, smoke, shards,
   * camera-facing rings). Self-glowing, so it reads without bloom (MOBA). Other effect
   * modules may call it: `vfx.particles.glow/flash/ring/sparks/embers/smokePuffs/shards/swirl`.
   */
  readonly particles = new ImpactParticles();
  private readonly burst = burstTexture();
  /** Rift recall / kill / boss capture / tower collapse moments, styled per hero. */
  readonly mobaMoments = new MobaMomentFx(this.particles);
  private readonly strikeTip = new THREE.Vector3();
  readonly strikes = new StrikeEffects();
  readonly ultimateArt = new UltimateArt();
  readonly stepArt = new StepArt(this);
  /** Every hero's Q, E and R as they are drawn: fists of fire, hounds of lava, cages of string. */
  readonly moves = new HeroMoves();
  /** Draws a move. False when this hero has none for it, and the caller shows the plain pieces. */
  public castMove(spec: Omit<CastSpec, 'floor'>): boolean { return this.moves.cast({ ...spec, floor: this.floorAt }); }
  /** Draws an ultimate from the first breath to the last blow. False: this hero has no drawing for it. */
  public castUltimate(spec: Omit<UltSpec, 'floor'>): boolean { return this.moves.ult({ ...spec, floor: this.floorAt }); }
  /** Draws the joint ultimate of three heroes. */
  public castUnion(show: Omit<UnionShow, 'floor'>): void { this.moves.union({ ...show, floor: this.floorAt }); }
  /** Draws one press of a Q/E chain, or one charged click. */
  public castFollow(spec: Omit<FollowSpec, 'floor'>): void { this.moves.follow({ ...spec, floor: this.floorAt }); }
  /** A hero's blow lands, in what that hero commands. */
  public heroHit(blow: Omit<BlowSpec, 'floor'>): void { this.moves.hit({ ...blow, floor: this.floorAt }); }
  /** A hero pushes off, lands, or is suddenly gone. */
  public heroStep(step: Omit<StepSpec, 'floor'>): void { this.moves.step({ ...step, floor: this.floorAt }); }
  readonly ultimateWarnings = new UltimateWarnings();
  private readonly lastImpact = new WeakMap<THREE.Object3D, number>();

  public spawnStrikeAccent(hero: FighterId, profile: FormSyncProfile, pos: THREE.Vector3, yaw: number,
    power: number, side: number, route?: MouseRoute, impactOwner?: THREE.Object3D): void {
    const stroke = HERO_STROKES[hero];
    if (!stroke) return;
    const reduced = this.reducedStrikeFx;
    const impact = !!impactOwner;
    const edge = strikeColor(hero, profile);
    const lean = (side || 1) * stroke[2];
    const size = 0.76 + 0.18 * power + (route ? route.left * 0.075 : 0);
    // Collapse simultaneous hits on a pack without dropping another fighter's strike.
    if (impactOwner) {
      if (this.elapsed - (this.lastImpact.get(impactOwner) ?? -1) < (reduced ? 0.16 : 0.085)) return;
      this.lastImpact.set(impactOwner, this.elapsed);
      this.spawnDirectionalSparks(pos, reduced ? 3 : 3 + power, edge, 0.55 * size);
    }
    this.strikes.burst(hero, profile, pos, yaw, side, power, reduced, impact ? 'hit' : 'swing');
    const royal = profile.conquerorLightning || (ROYAL_HAKI.has(hero) && power >= 3);
    if (!royal) return;
    const count = reduced ? 1 : power >= 3 ? 3 : power === 2 ? 2 : 1;
    for (let i = 0; i < count; i++) {
      const a = yaw + (impact ? 0 : Math.PI) + lean + (i === 0 ? 0.58 : i === 1 ? -1.04 : 1.76);
      const len = (impact ? 1.52 : 1.17) * size * (i === 0 ? 1.36 : 1);
      this.strikeTip.set(pos.x + Math.sin(a) * len,
        Math.max(0.12, pos.y + (i === 1 ? -0.78 : 0.54 + lean * 0.28) * len),
        pos.z + Math.cos(a) * len);
      this.spawnSimplexLightningBolt(pos, this.strikeTip, {
        colorHex: i === 2 ? edge : 0xff173e, coreHex: 0x08020c,
        displacement: 0.35 * size, width: 0.17 * size, segments: reduced ? 7 : 12,
        duration: 0.14 + i * 0.035, branches: !reduced && power >= 2 && i === 0 ? 1 : 0,
      });
    }
  }

  public spawnChainOpener(hero: FighterId, pos: THREE.Vector3, yaw: number, tint: number, route: MouseRoute, profile: FormSyncProfile): void {
    const stroke = HERO_STROKES[hero];
    if (!stroke) return;
    const [style, , angle] = stroke;
    const edge = strikeColor(hero,profile);
    const dx = Math.sin(yaw), dz = Math.cos(yaw);
    const size = 0.74 + route.left * 0.12;
    const count = this.reducedStrikeFx ? 2 : route.left + 1;
    const geometry = style === 'shot' ? SHARED_SPEAR_CONE_GEO
      : style === 'blade' || style === 'kick' ? SHARED_SLASH_TORUS_GEO
      : style === 'crush' ? SHARED_METEOR_ROCK_GEO
      : style === 'tide' ? SHARED_THIN_TORUS_GEO
      : style === 'spiral' ? SHARED_HEX_RUNE_GEO : SHARED_STAR_OCTA_GEO;
    for (let i = 0; i < count; i++) {
      const a = angle + i * Math.PI * 2 / count;
      const x = dz * Math.cos(a), y = Math.sin(a), z = -dx * Math.cos(a);
      const r = (style === 'crush' ? 0.24 : 0.37) * size;
      // Orbiting shards collapse into the forward axis before the finishing cut.
      this.spawnPooledSignatureMesh({
        geo: geometry, x: pos.x + x * size, y: pos.y + y * size, z: pos.z + z * size,
        rotX: angle, rotY: yaw, rotZ: a, rz: angle * 8, ry: style === 'crush' ? 6 : 0,
        startSx: r, startSy: r * (style === 'blade' ? 0.35 : 1), startSz: r,
        endSx: 0.02, endSy: 0.02, endSz: r * (1 + route.right / 2),
        vx: dx * (6 + route.right) - x * size * 4, vy: -y * size * 4,
        vz: dz * (6 + route.right) - z * size * 4,
        colorHex: i % 2 ? edge : tint, opacity: 0.86, maxLife: 0.23 + i * 0.014,
      });
    }
    this.spawnDirectionalSparks(pos, count, tint, size * 0.6);
  }

  public readonly combos = new ComboEffects(this);

  /**
   * Synchronized Anime-Faithful 3D Hero-Signature Skill & Finisher VFX (100% Pooled Meshes +
   * Shared Static Geometries + Zero `PointLight`s + Zero GC!).
   * Triggered on the exact active strike frame right at the fighter's striking fist/weapon/foot!
   */
  public spawnHeroSignatureSkillVFX(
    heroId: string,
    formIndex: number,
    subMode: 'boundman' | 'snakeman',
    strikePos: THREE.Vector3,
    targetPos: THREE.Vector3,
    yaw: number,
    powerTier: 1 | 2 | 3 | 4 = 2,
    strikeSide: 1 | -1 | 0 = 1
  ): void {
    const dx = Math.sin(yaw);
    const dz = Math.cos(yaw);
    const rx = Math.cos(yaw);
    const rz = -Math.sin(yaw);
    const scaleBoost = 0.85 + powerTier * 0.24;

    // Generic cast punch shared by every hero (the per-hero art below returns early):
    // flash + glow + ring + sparks along the cast + the hero's element secondaries.
    const heroStroke = HERO_STROKES[heroId as FighterId];
    spawnLayeredImpact(
      this.particles, strikePos.x, strikePos.y, strikePos.z,
      heroStroke ? heroStroke[1] : 0xffffff,
      powerTier >= 4 ? 3 : powerTier >= 2 ? 2 : 1,
      heroFxElement(heroId), dx, dz, 0.8 + powerTier * 0.1
    );

    // 1. LUFFY (PRE-TS & POST-TS)
    if (heroId === 'luffy' || heroId === 'luffy_post_ts') {
      const isPreTs = heroId === 'luffy';
      const isGear5 = !isPreTs && formIndex >= 4;
      const isGear4 = !isPreTs && formIndex === 3;
      const isGear2OrRedHawk = formIndex === 1;

      if (isGear5) {
        // Gear 5 Nika: White toon star-sparks + billowing Nika clouds + rainbow/golden-red thunder!
        const rainbowColors = [0xfef08a, 0xf43f5e, 0x38bdf8, 0xa855f7, 0x4ade80, 0xffffff];
        for (let i = 0; i < 6; i++) {
          const ang = (i / 6) * Math.PI * 2 + yaw;
          this.spawnPooledSignatureMesh({
            geo: SHARED_STAR_OCTA_GEO,
            x: strikePos.x + Math.cos(ang) * 0.45,
            y: strikePos.y + (i % 2 === 0 ? 0.25 : -0.15),
            z: strikePos.z + Math.sin(ang) * 0.45,
            rotY: ang,
            startSx: 0.34 * scaleBoost,
            startSy: 0.38 * scaleBoost,
            startSz: 0.16 * scaleBoost,
            endSx: 0.62 * scaleBoost,
            endSy: 0.68 * scaleBoost,
            endSz: 0.22 * scaleBoost,
            vx: Math.cos(ang) * 7.2 + dx * 6,
            vy: 1.6 + (i % 3) * 1.4,
            vz: Math.sin(ang) * 7.2 + dz * 6,
            ry: 9,
            rz: 11,
            colorHex: rainbowColors[i % rainbowColors.length],
            maxLife: 0.38,
            opacity: 0.96,
            additive: true,
          });
        }
        this.spawnSteamOrNikaClouds(strikePos, 6, 0xffffff, 3.2);
        this.spawn3DLightningArcs(strikePos, 4 + powerTier, 0xf43f5e, 1.2 * scaleBoost);
        this.spawn3DLightningArcs(strikePos, 3 + powerTier, 0xfef08a, 1.1 * scaleBoost);
        this.trails.spawnSlashRibbon(strikePos, yaw, {
          colorHex: 0xfef08a,
          secondaryHex: 0xf43f5e,
          radius: 1.95 * scaleBoost,
          arcAngle: Math.PI * 1.32,
          tilt: strikeSide * 0.36,
          width: 0.44 * Math.min(1.5, scaleBoost),
          duration: 0.28,
        });
        this.spawnElementalSkillBurst(strikePos, 'nika', 0.9 * scaleBoost);
        return;
      }

      if (isGear4) {
        // Boundman / Snakeman: Crimson-black Conqueror Haki lightning arcs + pneumatic / triangle bounce rings!
        const g4Hex = subMode === 'snakeman' ? 0xf43f5e : 0xdc2626;
        const ringGeo = subMode === 'snakeman' ? SHARED_TRI_TORUS_GEO : SHARED_SHOCKWAVE_RING_GEO;
        for (let r = 0; r < 3; r++) {
          const dist = r * 1.35;
          this.spawnPooledSignatureMesh({
            geo: ringGeo,
            x: strikePos.x + dx * dist,
            y: strikePos.y,
            z: strikePos.z + dz * dist,
            rotY: yaw,
            rotZ: r * 0.6,
            startSx: (0.7 + r * 0.25) * scaleBoost,
            endSx: (1.85 + r * 0.45) * scaleBoost,
            vx: dx * 12,
            vz: dz * 12,
            rz: subMode === 'snakeman' ? 14 : 6,
            colorHex: r % 2 === 0 ? g4Hex : 0xfacc15,
            maxLife: 0.32,
            opacity: 0.92,
            additive: true,
          });
        }
        this.spawnPooledSignatureMesh({
          geo: SHARED_SPHERE_GEO,
          x: strikePos.x + dx * 0.6,
          y: strikePos.y,
          z: strikePos.z + dz * 0.6,
          startSx: 0.55 * scaleBoost,
          endSx: 1.05 * scaleBoost,
          vx: dx * 16,
          vz: dz * 16,
          colorHex: 0x16030d,
          maxLife: 0.24,
          opacity: 0.88,
          additive: false,
        });
        this.spawn3DLightningArcs(strikePos, 5 + powerTier, g4Hex, 1.28 * scaleBoost);
        this.trails.spawnSlashRibbon(strikePos, yaw, {
          colorHex: g4Hex,
          secondaryHex: 0x09090b,
          radius: 1.85 * scaleBoost,
          arcAngle: Math.PI * 1.26,
          tilt: strikeSide * 0.4,
          width: 0.44 * Math.min(1.5, scaleBoost),
          duration: 0.26,
        });
        this.spawnElementalSkillBurst(strikePos, 'haki', 0.85 * scaleBoost);
        return;
      }

      if (!isPreTs && (isGear2OrRedHawk || powerTier >= 3)) {
        // Post-TS Red Hawk / Red Roc: Fiery spiral vortex along punch vector + Haki lightning!
        this.spawnSpiralFireTunnel(strikePos, yaw, 0xf97316, 4 + powerTier);
        for (let r = 0; r < 2; r++) {
          this.spawnPooledSignatureMesh({
            geo: SHARED_SHOCKWAVE_RING_GEO,
            x: strikePos.x + dx * (0.6 + r * 1.4),
            y: strikePos.y,
            z: strikePos.z + dz * (0.6 + r * 1.4),
            rotY: yaw,
            startSx: 0.62 * scaleBoost,
            endSx: 1.95 * scaleBoost,
            vx: dx * 15,
            vz: dz * 15,
            rz: 12,
            colorHex: r === 0 ? 0xf97316 : 0xfef08a,
            maxLife: 0.28,
            opacity: 0.92,
            additive: true,
          });
        }
        this.spawn3DLightningArcs(strikePos, 3 + powerTier, 0xe11d48, 1.05);
        this.trails.spawnSlashRibbon(strikePos, yaw, {
          colorHex: 0xf97316,
          secondaryHex: 0xfef08a,
          radius: 1.75 * scaleBoost,
          arcAngle: Math.PI * 1.24,
          tilt: strikeSide * 0.32,
          width: 0.42 * Math.min(1.5, scaleBoost),
          duration: 0.26,
        });
        this.spawnElementalSkillBurst(strikePos, 'fire', 0.85 * scaleBoost);
        return;
      }

      // Pre-TS Luffy & Base Rubber Fist: High-speed concentric rubber fist afterimage rings (zero black Haki on Pre-TS!)
      const rubberRingHex = isPreTs
        ? isGear2OrRedHawk
          ? 0xfda4af
          : 0xe0f2fe
        : 0xfef08a;
      this.trails.spawnSlashRibbon(strikePos, yaw, {
        colorHex: isGear2OrRedHawk ? 0xf43f5e : rubberRingHex,
        secondaryHex: isGear2OrRedHawk ? 0xfef08a : 0xffffff,
        radius: 1.55 * scaleBoost,
        arcAngle: Math.PI * 1.16,
        tilt: strikeSide * 0.34,
        width: 0.34 * Math.min(1.4, scaleBoost),
        duration: 0.22,
      });
      for (let i = 0; i < 3; i++) {
        const d = i * 1.15;
        this.spawnPooledSignatureMesh({
          geo: SHARED_SHOCKWAVE_RING_GEO,
          x: strikePos.x + dx * d,
          y: strikePos.y,
          z: strikePos.z + dz * d,
          rotY: yaw,
          startSx: (0.48 + i * 0.16) * scaleBoost,
          endSx: (1.42 + i * 0.35) * scaleBoost,
          vx: dx * 14,
          vz: dz * 14,
          rz: 8,
          colorHex: i === 1 ? 0xffffff : rubberRingHex,
          maxLife: 0.24,
          opacity: 0.88,
          additive: true,
        });
      }
      return;
    }

    // 2. ZORO (PRE-TS & POST-TS): Triple-layered crescent sword-wave arcs aligned to slash angle!
    if (heroId === 'zoro' || heroId === 'zoro_pre_ts') {
      const isPreTs = heroId === 'zoro_pre_ts';
      const isAsura = isPreTs ? formIndex >= 2 : formIndex === 1;
      const isKoH = !isPreTs && formIndex >= 2;
      const primaryHex = isAsura
        ? 0xa855f7
        : isKoH
          ? 0x22c55e
          : isPreTs
            ? 0x38bdf8
            : 0x10b981;
      const secondaryHex = isAsura
        ? 0xe11d48
        : isKoH
          ? 0xbef264
          : isPreTs
            ? 0xf8fafc
            : 0x6ee7b7;
      const bladeCount = isAsura ? 5 : 3;
      for (let b = 0; b < bladeCount; b++) {
        const tilt = ((b / Math.max(1, bladeCount - 1)) - 0.5) * (isAsura ? 1.65 : 1.05) + strikeSide * 0.18;
        this.spawnSlashArc3D(strikePos, yaw, b % 2 === 0 ? primaryHex : secondaryHex, (1.28 + b * 0.16) * scaleBoost, tilt);
        this.spawnPooledSignatureMesh({
          geo: SHARED_SLASH_TORUS_GEO,
          x: strikePos.x + dx * 0.45,
          y: strikePos.y + (b - 1) * 0.14,
          z: strikePos.z + dz * 0.45,
          rotX: Math.PI * 0.5 + tilt * 0.45,
          rotY: yaw,
          rotZ: tilt,
          startSx: 1.05 * scaleBoost,
          endSx: 2.35 * scaleBoost,
          vx: dx * 18,
          vz: dz * 18,
          colorHex: b % 2 === 0 ? primaryHex : secondaryHex,
          maxLife: 0.27,
          opacity: 0.92,
          additive: true,
        });
      }
      if (isKoH || isAsura) {
        this.spawn3DLightningArcs(strikePos, 4 + powerTier, isAsura ? 0xe11d48 : 0x22c55e, 1.2 * scaleBoost);
        this.spawnElementalSkillBurst(strikePos, 'haki', 0.82 * scaleBoost);
      } else {
        this.spawnElementalSkillBurst(strikePos, 'wind', 0.78 * scaleBoost);
      }
      return;
    }

    // 3. SANJI (PRE-TS & POST-TS): Spinning orange Diable fire wheel & cobalt-blue Ifrit plasma lightning!
    if (heroId === 'sanji' || heroId === 'sanji_pre_ts') {
      if (formIndex === 0) {
        this.spawnElementalSkillBurst(strikePos, 'wind', 0.88 * scaleBoost);
        return;
      }
      const isIfrit = heroId === 'sanji' && formIndex >= 2;
      const outerHex = isIfrit ? 0x0284c7 : 0xf97316;
      const innerHex = isIfrit ? 0x38bdf8 : 0xfef08a;
      for (let w = 0; w < 2; w++) {
        this.spawnPooledSignatureMesh({
          geo: SHARED_SHOCKWAVE_RING_GEO,
          x: strikePos.x + dx * 0.35,
          y: strikePos.y,
          z: strikePos.z + dz * 0.35,
          rotX: 0.35 * (w === 0 ? 1 : -1),
          rotY: yaw + Math.PI * 0.5,
          startSx: (0.85 + w * 0.22) * scaleBoost,
          endSx: (2.05 + w * 0.35) * scaleBoost,
          vx: dx * 11,
          vz: dz * 11,
          rz: w === 0 ? 18 : -18,
          colorHex: w === 0 ? outerHex : innerHex,
          maxLife: 0.3,
          opacity: 0.95,
          additive: true,
        });
      }
      this.spawnSlashArc3D(strikePos, yaw, outerHex, 1.45 * scaleBoost, strikeSide * 0.52);
      this.trails.spawnSlashRibbon(strikePos, yaw, {
        colorHex: outerHex,
        secondaryHex: innerHex,
        radius: 1.95 * scaleBoost,
        arcAngle: Math.PI * 1.38,
        tilt: -strikeSide * 0.44,
        width: 0.44 * Math.min(1.5, scaleBoost),
        duration: 0.27,
      });
      if (isIfrit) {
        this.spawn3DLightningArcs(strikePos, 5 + powerTier, 0x38bdf8, 1.22 * scaleBoost);
        this.spawnElementalSkillBurst(strikePos, 'lightning', 0.88 * scaleBoost);
      } else {
        this.spawnSpiralFireTunnel(strikePos, yaw, 0xf97316, 4);
        this.spawnElementalSkillBurst(strikePos, 'fire', 0.85 * scaleBoost);
      }
      return;
    }

    // 4. GIANT PRINCE LOKI OF ELBAF (`loki_elbaf` — Ragnir Hammer & Canon Pitch-Black Winged Dragon Nidhoggr!)
    if (heroId === 'loki_elbaf') {
      const isNidhoggr = formIndex >= 2;
      if (isNidhoggr) {
        this.spawnNidhoggrClawRend(strikePos, yaw, strikeSide, {
          formIndex,
          isHeavy: powerTier >= 2,
          isFinisher: powerTier >= 3,
          scale: scaleBoost,
        });
        for (let b = 0; b < 2; b++) {
          const dist = 1.4 + b * 2.3;
          this.spawnPooledSignatureMesh({
            geo: SHARED_FORWARD_CONE_GEO,
            x: strikePos.x + dx * dist,
            y: strikePos.y + 0.35,
            z: strikePos.z + dz * dist,
            rotY: yaw,
            startSx: (0.9 + b * 0.3) * scaleBoost,
            startSy: (0.9 + b * 0.3) * scaleBoost,
            startSz: 2.8 * scaleBoost,
            endSx: (1.85 + b * 0.45) * scaleBoost,
            endSy: (1.85 + b * 0.45) * scaleBoost,
            endSz: 4.8 * scaleBoost,
            vx: dx * 19,
            vz: dz * 19,
            rz: b % 2 === 0 ? 10 : -10,
            colorHex: 0x09090b,
            maxLife: 0.34,
            opacity: 0.92,
            additive: false,
          });
        }
        this.spawnElementalSkillBurst(strikePos, 'dark', 1.05 * scaleBoost);
      } else {
        this.spawnLokiRagnirCleaveArc(strikePos, yaw, strikeSide, {
          formIndex,
          isHeavy: powerTier >= 2,
          isFinisher: powerTier >= 3,
          scale: scaleBoost,
        });
        if (powerTier >= 2) {
          _vfxPosC.set(strikePos.x + dx * 1.8, 0.08, strikePos.z + dz * 1.8);
          this.spawnEnergyPillar(
            _vfxPosC,
            formIndex === 1 ? 0xef4444 : 0xa855f7,
            1.9 * scaleBoost,
            17,
            0.44
          );
        }
        this.spawnElementalSkillBurst(strikePos, 'lightning', 1.05 * scaleBoost);
      }
      return;
    }

    // 5. BIG MOM (`bigmom_soul`): Twin Homie Elemental Combo — Golden Prometheus Fireballs + Pink-Gold Hera Storm-Bolts!
    if (heroId === 'bigmom_soul') {
      this.spawnPooledSignatureMesh({
        geo: SHARED_SPHERE_GEO,
        x: strikePos.x + rx * 0.95,
        y: strikePos.y + 0.35,
        z: strikePos.z + rz * 0.95,
        startSx: 0.72 * scaleBoost,
        endSx: 1.75 * scaleBoost,
        vx: dx * 16,
        vz: dz * 16,
        colorHex: 0xf97316,
        maxLife: 0.36,
        opacity: 0.94,
        additive: true,
      });
      this.spawnPooledSignatureMesh({
        geo: SHARED_SPHERE_GEO,
        x: strikePos.x - rx * 0.95,
        y: strikePos.y + 0.35,
        z: strikePos.z - rz * 0.95,
        startSx: 0.68 * scaleBoost,
        endSx: 1.68 * scaleBoost,
        vx: dx * 16,
        vz: dz * 16,
        colorHex: 0xec4899,
        maxLife: 0.36,
        opacity: 0.92,
        additive: true,
      });
      this.spawnSlashArc3D(strikePos, yaw, 0xf472b6, 1.95 * scaleBoost, strikeSide * 0.38);
      this.spawnSlashArc3D(strikePos, yaw, 0xfef08a, 1.65 * scaleBoost, -strikeSide * 0.25);
      this.spawn3DLightningArcs(strikePos, 5 + powerTier, 0xf472b6, 1.38 * scaleBoost);
      this.spawn3DLightningArcs(strikePos, 3, 0xfde047, 1.22 * scaleBoost);
      return;
    }

    // 6. KAIDO (`kaido`): Purple-Black Ragnaraku Thunder Dome & Searing Bolo Breath Energy Beam!
    if (heroId === 'kaido') {
      const isDragon = formIndex === 1 || formIndex >= 3;
      const beamHex = formIndex >= 3 ? 0xf97316 : 0x38bdf8;
      if (isDragon) {
        this.spawnPooledSignatureMesh({
          geo: SHARED_FORWARD_CONE_GEO,
          x: strikePos.x + dx * 2.4,
          y: strikePos.y + 0.3,
          z: strikePos.z + dz * 2.4,
          rotY: yaw,
          startSx: 0.95 * scaleBoost,
          startSy: 0.95 * scaleBoost,
          startSz: 4.8 * scaleBoost,
          endSx: 1.85 * scaleBoost,
          endSy: 1.85 * scaleBoost,
          endSz: 7.6 * scaleBoost,
          vx: dx * 20,
          vz: dz * 20,
          rz: 12,
          colorHex: beamHex,
          maxLife: 0.36,
          opacity: 0.92,
          additive: true,
        });
        this.spawnSpiralFireTunnel(strikePos, yaw, beamHex, 5);
      } else {
        _vfxPosC.set(strikePos.x, Math.max(0.08, strikePos.y - 1.1), strikePos.z);
        this.spawnPlasmaDome(_vfxPosC, 0x9333ea, 0xef4444, 0.95, 4.8 * scaleBoost, 0.34);
        this.spawn3DLightningArcs(strikePos, 6 + powerTier, 0x9333ea, 1.45 * scaleBoost);
        this.spawn3DLightningArcs(strikePos, 4, 0xef4444, 1.3 * scaleBoost);
      }
      return;
    }

    // 7. SHANKS / ROGER / RAYLEIGH: Sweeping Crimson-Black Kamusari Divine Haki Crescents + Black Lightning!
    if (heroId === 'shanks_crimson' || heroId === 'roger_king' || heroId === 'rayleigh_dark') {
      const mainHex =
        heroId === 'roger_king' ? 0xef233c : heroId === 'rayleigh_dark' ? 0xe2e8f0 : 0xe11d48;
      const subHex = heroId === 'roger_king' ? 0x09090b : 0xdc2626;
      this.spawnSlashArc3D(strikePos, yaw, mainHex, 1.85 * scaleBoost, strikeSide * 0.32);
      this.spawnSlashArc3D(strikePos, yaw, subHex, 1.6 * scaleBoost, -strikeSide * 0.24);
      this.spawn3DLightningArcs(strikePos, 6 + powerTier, subHex, 1.38 * scaleBoost);
      this.trails.spawnSlashRibbon(strikePos, yaw, {
        colorHex: mainHex,
        secondaryHex: 0x09090b,
        radius: 2.55 * scaleBoost,
        arcAngle: Math.PI * 1.42,
        tilt: strikeSide * 0.3,
        width: 0.56 * Math.min(1.5, scaleBoost),
        duration: 0.3,
      });
      this.spawnElementalSkillBurst(strikePos, 'haki', 0.95 * scaleBoost);
      return;
    }

    // 8. WHITEBEARD (`whitebeard_quake`): Translucent Cyan-White Gura Gura Air-Crack Shatter Planes!
    if (heroId === 'whitebeard_quake') {
      this.spawnPooledSignatureMesh({
        geo: SHARED_SPHERE_GEO,
        x: strikePos.x,
        y: strikePos.y,
        z: strikePos.z,
        startSx: 0.65 * scaleBoost,
        endSx: 2.1 * scaleBoost,
        colorHex: 0x7dd3fc,
        maxLife: 0.32,
        opacity: 0.55,
        additive: true,
      });
      for (let c = 0; c < 5; c++) {
        const ang = (c / 5) * Math.PI * 2 + yaw;
        this.spawnPooledSignatureMesh({
          geo: SHARED_BEAM_CYL_GEO,
          x: strikePos.x + Math.cos(ang) * 0.65,
          y: strikePos.y + Math.sin(ang) * 0.65,
          z: strikePos.z + dx * 0.35,
          rotY: yaw,
          rotZ: ang,
          startSx: 0.035,
          startSy: 1.6 * scaleBoost,
          startSz: 0.035,
          endSx: 0.015,
          endSy: 3.1 * scaleBoost,
          endSz: 0.015,
          colorHex: c % 2 === 0 ? 0xffffff : 0x38bdf8,
          maxLife: 0.34,
          opacity: 0.96,
          additive: true,
        });
      }
      _vfxPosC.set(strikePos.x, 0.08, strikePos.z);
      this.spawnShockwave(_vfxPosC, 0x7dd3fc, 1.1, 8.2 * scaleBoost, 0.38, 0);
      return;
    }

    // 9. LAW (`law_surgeon`): Expanding Translucent Azure Spherical ROOM Dome + Gamma-Green Surgical Slash!
    if (heroId === 'law_surgeon') {
      for (let a = 0; a < 2; a++) {
        this.spawnPooledSignatureMesh({
          geo: SHARED_THIN_TORUS_GEO,
          x: strikePos.x,
          y: strikePos.y,
          z: strikePos.z,
          rotX: a === 0 ? Math.PI * 0.5 : 0.4,
          rotY: yaw + a * 1.1,
          startSx: 1.2 * scaleBoost,
          endSx: 3.8 * scaleBoost,
          ry: a === 0 ? 4 : -4,
          colorHex: 0x22d3ee,
          maxLife: 0.36,
          opacity: 0.85,
          additive: true,
        });
      }
      this.spawnSlashArc3D(strikePos, yaw, 0x4ade80, 1.65 * scaleBoost, strikeSide * 0.42);
      this.trails.spawnSlashRibbon(strikePos, yaw, {
        colorHex: 0x22d3ee,
        secondaryHex: 0x4ade80,
        radius: 2.35 * scaleBoost,
        arcAngle: Math.PI * 1.38,
        tilt: strikeSide * 0.4,
        width: 0.46 * Math.min(1.5, scaleBoost),
        duration: 0.28,
      });
      this.fireQuarksBurst(this.quarksPlasmaPool, this.plasmaCursor++, strikePos, 0x22d3ee, yaw, 0, scaleBoost);
      return;
    }

    // 10. ADMIRALS, LOGIAS & WARLORDS
    if (heroId === 'akainu_magma') {
      for (let m = 0; m < 3; m++) {
        const spread = (m - 1) * 0.55;
        this.spawnPooledSignatureMesh({
          geo: SHARED_METEOR_ROCK_GEO,
          x: strikePos.x + rx * spread,
          y: strikePos.y + (m === 1 ? 0.25 : 0),
          z: strikePos.z + rz * spread,
          startSx: 0.42 * scaleBoost,
          endSx: 0.88 * scaleBoost,
          vx: dx * 15 + rx * spread * 3,
          vy: 1.2,
          vz: dz * 15 + rz * spread * 3,
          rx: 8,
          rz: 7,
          colorHex: m === 1 ? 0xf97316 : 0xdc2626,
          maxLife: 0.36,
          opacity: 0.94,
          additive: true,
        });
      }
      this.spawnFireExplosion(strikePos, 0xea580c, 0.85 * scaleBoost);
      this.spawnElementalSkillBurst(strikePos, 'magma', 0.9 * scaleBoost);
      return;
    }

    if (heroId === 'aokiji_frost') {
      for (let s = 0; s < 5; s++) {
        const dist = 0.8 + s * 0.95;
        const lat = (s % 2 === 0 ? 1 : -1) * 0.38;
        this.spawnPooledSignatureMesh({
          geo: SHARED_SPIKE_CONE_GEO,
          x: strikePos.x + dx * dist + rx * lat,
          y: Math.max(0.02, strikePos.y - 1.25),
          z: strikePos.z + dz * dist + rz * lat,
          rotX: 0.18,
          rotY: yaw + lat,
          startSx: 0.32 * scaleBoost,
          startSy: 0.25,
          startSz: 0.32 * scaleBoost,
          endSx: 0.48 * scaleBoost,
          endSy: (2.1 + (s % 2) * 0.65) * scaleBoost,
          endSz: 0.48 * scaleBoost,
          colorHex: s % 2 === 0 ? 0x38bdf8 : 0xe0f2fe,
          maxLife: 0.4,
          opacity: 0.9,
          additive: true,
        });
      }
      this.spawnElementalSkillBurst(strikePos, 'ice', 0.95 * scaleBoost);
      return;
    }

    if (heroId === 'kizaru_light') {
      for (let l = 0; l < 6; l++) {
        const offX = ((l % 3) - 1) * 0.55;
        const offY = (Math.floor(l / 3) - 0.5) * 0.55;
        this.spawnPooledSignatureMesh({
          geo: SHARED_SPEAR_CONE_GEO,
          x: strikePos.x + rx * offX,
          y: strikePos.y + offY,
          z: strikePos.z + rz * offX,
          rotY: yaw,
          startSx: 0.12,
          startSy: 0.12,
          startSz: 2.2 * scaleBoost,
          endSx: 0.06,
          endSy: 0.06,
          endSz: 4.2 * scaleBoost,
          vx: dx * 26,
          vz: dz * 26,
          colorHex: l % 2 === 0 ? 0xfef08a : 0xffffff,
          maxLife: 0.24,
          opacity: 0.96,
          additive: true,
        });
      }
      this.spawnElementalSkillBurst(strikePos, 'nika', 0.85 * scaleBoost);
      return;
    }

    if (heroId === 'ace_flame') {
      this.spawnSpiralFireTunnel(strikePos, yaw, 0xf97316, 5);
      this.spawnPooledSignatureMesh({
        geo: SHARED_SPHERE_GEO,
        x: strikePos.x + dx * 0.8,
        y: strikePos.y + 0.2,
        z: strikePos.z + dz * 0.8,
        startSx: 0.55 * scaleBoost,
        endSx: 1.65 * scaleBoost,
        vx: dx * 14,
        vz: dz * 14,
        colorHex: 0xfde047,
        maxLife: 0.32,
        opacity: 0.9,
        additive: true,
      });
      this.spawnElementalSkillBurst(strikePos, 'fire', 0.95 * scaleBoost);
      return;
    }

    if (heroId === 'enel_god') {
      _vfxPosC.set(
        THREE.MathUtils.lerp(strikePos.x, targetPos.x, 0.45),
        0.06,
        THREE.MathUtils.lerp(strikePos.z, targetPos.z, 0.45)
      );
      if (powerTier >= 2) {
        this.spawnEnergyPillar(_vfxPosC, 0x22d3ee, 1.55 * scaleBoost, 15, 0.42);
      }
      this.spawn3DLightningArcs(strikePos, 6 + powerTier, 0x22d3ee, 1.35 * scaleBoost);
      this.spawnElementalSkillBurst(strikePos, 'lightning', 1.0 * scaleBoost);
      return;
    }

    if (heroId === 'blackbeard_dark') {
      this.spawnPooledSignatureMesh({
        geo: SHARED_SPHERE_GEO,
        x: strikePos.x - rx * 0.45,
        y: strikePos.y,
        z: strikePos.z - rz * 0.45,
        startSx: 1.55 * scaleBoost,
        endSx: 0.35 * scaleBoost,
        ry: 10,
        colorHex: 0x160329,
        maxLife: 0.36,
        opacity: 0.92,
        additive: false,
      });
      this.spawnPooledSignatureMesh({
        geo: SHARED_SHOCKWAVE_RING_GEO,
        x: strikePos.x + rx * 0.45,
        y: strikePos.y,
        z: strikePos.z + rz * 0.45,
        rotY: yaw,
        startSx: 0.65 * scaleBoost,
        endSx: 2.35 * scaleBoost,
        colorHex: formIndex >= 1 ? 0x7dd3fc : 0xa855f7,
        maxLife: 0.34,
        opacity: 0.9,
        additive: true,
      });
      this.spawn3DLightningArcs(strikePos, 5, 0x9333ea, 1.25 * scaleBoost);
      this.spawnElementalSkillBurst(strikePos, 'dark', 0.95 * scaleBoost);
      return;
    }

    if (heroId === 'boa_empress') {
      for (let h = 0; h < 4; h++) {
        const ang = (h - 1.5) * 0.32 + yaw;
        this.spawnPooledSignatureMesh({
          geo: SHARED_HEART_3D_GEO,
          x: strikePos.x + Math.sin(ang) * 0.5,
          y: strikePos.y + (h % 2) * 0.25,
          z: strikePos.z + Math.cos(ang) * 0.5,
          rotY: ang,
          startSx: 0.42 * scaleBoost,
          endSx: 0.92 * scaleBoost,
          vx: Math.sin(ang) * 14,
          vy: 0.8,
          vz: Math.cos(ang) * 14,
          ry: 6,
          colorHex: h % 2 === 0 ? 0xec4899 : 0xf9a8d4,
          maxLife: 0.38,
          opacity: 0.94,
          additive: true,
        });
      }
      return;
    }

    if (heroId === 'doflamingo_string') {
      const whipColors = [0xf43f5e, 0xfef08a, 0xec4899, 0x38bdf8, 0xa855f7];
      for (let s = 0; s < 5; s++) {
        const spread = (s - 2) * 0.22;
        this.spawnPooledSignatureMesh({
          geo: SHARED_SPEAR_CONE_GEO,
          x: strikePos.x + rx * spread * 1.4,
          y: strikePos.y + (s % 2 === 0 ? 0.12 : -0.12),
          z: strikePos.z + rz * spread * 1.4,
          rotY: yaw + spread * 0.45,
          startSx: 0.06,
          startSy: 0.06,
          startSz: 2.8 * scaleBoost,
          endSx: 0.03,
          endSy: 0.03,
          endSz: 5.4 * scaleBoost,
          vx: dx * 20,
          vz: dz * 20,
          colorHex: whipColors[s],
          maxLife: 0.28,
          opacity: 0.95,
          additive: true,
        });
      }
      return;
    }

    if (heroId === 'katakuri_mochi') {
      for (let p = -1; p <= 1; p++) {
        this.spawnPooledSignatureMesh({
          geo: SHARED_SPEAR_CONE_GEO,
          x: strikePos.x + rx * p * 0.34,
          y: strikePos.y,
          z: strikePos.z + rz * p * 0.34,
          rotY: yaw,
          startSx: 0.16 * scaleBoost,
          startSy: 0.16 * scaleBoost,
          startSz: 2.4 * scaleBoost,
          endSx: 0.08 * scaleBoost,
          endSy: 0.08 * scaleBoost,
          endSz: 4.5 * scaleBoost,
          vx: dx * 22,
          vz: dz * 22,
          colorHex: p === 0 ? 0x1f0924 : 0xe11d48,
          maxLife: 0.28,
          opacity: 0.94,
          additive: p !== 0,
        });
      }
      this.spawn3DLightningArcs(strikePos, 4 + powerTier, 0xe11d48, 1.2 * scaleBoost);
      return;
    }

    if (heroId === 'marco_phoenix') {
      this.spawnSlashArc3D(strikePos, yaw + 0.48, 0x06b6d4, 1.85 * scaleBoost, 0.58);
      this.spawnSlashArc3D(strikePos, yaw - 0.48, 0x06b6d4, 1.85 * scaleBoost, -0.58);
      this.spawnSlashArc3D(strikePos, yaw, 0xfde047, 1.45 * scaleBoost, 0.05);
      return;
    }
  }

  /**
   * Flagship Naval Support Surge VFX: Ring-of-command oceanic/Haki shockwave & sky beacon in `accentHex`!
   */
  public spawnFlagshipNavalSurge(pos: THREE.Vector3, accentHex = 0xfbbf24): void {
    _vfxPosA.set(pos.x, 0.12, pos.z);
    this.spawnShockwave(_vfxPosA, accentHex, 0.9, 9.6, 0.46, 0);
    this.spawnShockwave(_vfxPosA, 0xffffff, 0.6, 6.8, 0.34, 0);
    this.spawnPooledSignatureMesh({
      geo: SHARED_HEX_RUNE_GEO,
      x: pos.x,
      y: 0.16,
      z: pos.z,
      rotX: Math.PI * 0.5,
      startSx: 1.4,
      endSx: 4.8,
      rz: 6,
      colorHex: accentHex,
      maxLife: 0.5,
      opacity: 0.92,
      additive: true,
    });
    this.spawn3DLightningArcs(pos, 6, accentHex, 1.35);
    this.spawnSkillLight(pos, accentHex, 3.6, 16, 0.42);
  }

  private detonatePooledNavalShell(sh: PooledNavalShell): void {
    const p = sh.endPos;
    const acc = sh.accentHex;
    const sec = sh.secondaryHex;

    switch (sh.archetype) {
      case 'HEAL_SPEED': {
        this.spawnShockwave(p, acc, 0.75, 6.2, 0.34, 0);
        this.spawnShockwave(p, 0xffffff, 0.5, 4.4, 0.26, 0);
        this.spawnSteamOrNikaClouds(p, 5, 0xe0f2fe, 2.6);
        this.spawnSkillLight(p, acc, 3.4, 14, 0.26);
        break;
      }
      case 'POISON_ARMOR_BREAK': {
        this.spawnPlasmaDome(p, 0x10b981, acc, 0.75, 5.4, 0.38);
        this.spawnShockwave(p, 0x10b981, 0.85, 6.8, 0.38, 0);
        this.spawnPooledSignatureMesh({
          geo: SHARED_THIN_TORUS_GEO,
          x: p.x,
          y: p.y + 0.9,
          z: p.z,
          rotX: Math.PI * 0.5,
          startSx: 0.9,
          endSx: 4.4,
          rz: 8,
          colorHex: 0x34d399,
          maxLife: 0.44,
          opacity: 0.92,
          additive: true,
        });
        this.spawnShipPoisonTickVfx(p, false);
        break;
      }
      case 'ARMOR_SHIELD_QUAKE': {
        this.spawnPlasmaDome(p, 0xe2e8f0, acc, 0.95, 6.4, 0.4);
        this.spawnShockwave(p, 0xffffff, 1.1, 8.2, 0.4, 0);
        this.spawnShockwave(p, acc, 0.7, 5.8, 0.3, Math.PI * 0.38);
        this.spawnRockDebris(p, 6, acc, 1.05);
        this.spawnSkillLight(p, 0xbae6fd, 4.2, 15, 0.3);
        break;
      }
      case 'ATK_HAKI_BUFF': {
        this.spawnPlasmaDome(p, acc, 0x09090b, 0.9, 5.8, 0.36);
        this.spawn3DLightningArcs(p, 6, acc, 1.35);
        this.spawnShockwave(p, acc, 0.95, 7.4, 0.36, 0);
        this.spawnRockDebris(p, 5, sec, 1.0);
        break;
      }
      case 'BURN_POISON_DRAIN': {
        this.spawnFireExplosion(p, acc, 1.08);
        this.spawnShockwave(p, sec, 0.85, 6.8, 0.36, 0);
        this.spawnShipPoisonTickVfx(p, true);
        break;
      }
      case 'HEAVY_GAON_CANNON': {
        this.spawnPlasmaDome(p, acc, 0xffffff, 1.0, 6.8, 0.4);
        this.spawnShockwave(p, acc, 1.1, 8.4, 0.38, 0);
        this.spawnRockDebris(p, 6, sec, 1.12);
        break;
      }
      case 'TRUE_CRIT_BARRAGE': {
        this.spawnEnergyPillar(p, acc, 1.9, 16, 0.44);
        this.spawn3DLightningArcs(p, 7, sec, 1.42);
        this.spawnShockwave(p, acc, 1.05, 8.2, 0.38, 0);
        this.spawnRockDebris(p, 6, acc, 1.12);
        break;
      }
      case 'THUNDER_STUN_COLOSSUS': {
        this.spawnEnergyPillar(p, acc, 2.15, 20, 0.48);
        this.spawn3DLightningArcs(p, 6, sec, 1.48);
        this.spawn3DLightningArcs(p, 5, acc, 1.35);
        this.spawnPooledSignatureMesh({
          geo: SHARED_HEX_RUNE_GEO,
          x: p.x,
          y: 0.14,
          z: p.z,
          rotX: Math.PI * 0.5,
          startSx: 1.2,
          endSx: 5.2,
          rz: 9,
          colorHex: sec,
          maxLife: 0.48,
          opacity: 0.94,
          additive: true,
        });
        this.spawnShockwave(p, sec, 1.0, 7.8, 0.38, 0);
        this.spawnRockDebris(p, 5, sec, 1.1);
        break;
      }
    }
  }

  /**
   * Launches a 100% Pre-Pooled Zero-GC, Zero-PointLight Multi-Salvo 3D Naval Artillery Barrage
   * raining from the off-stage ocean horizon onto `targetPos` with staggered `0.12s` impacts!
   */
  public spawnFlagshipArtilleryBarrage(opts: {
    side: 1 | 2;
    archetype: ShipCannonArchetype;
    ownerPos: THREE.Vector3;
    targetPos: THREE.Vector3;
    salvoCount: number;
    accentHex: number;
    secondaryHex: number;
  }): void {
    const count = Math.max(3, Math.min(8, Math.round(opts.salvoCount)));
    const horizonX = opts.side === 1 ? -27.5 : 27.5;
    const horizonZ = -18.5;
    const horizonY = opts.archetype === 'THUNDER_STUN_COLOSSUS' ? 24.0 : 18.5;

    // Thousand Sunny Signature: Sweeping Golden-White 3D Gaon Cannon Energy Beam from Lion Figurehead!
    if (opts.archetype === 'HEAVY_GAON_CANNON') {
      const gb =
        this.gaonBeamPool.find((b) => !b.active) ??
        this.gaonBeamPool[this.gaonBeamCursor++ % this.gaonBeamPool.length];
      gb.active = true;
      gb.life = 0;
      gb.maxLife = 0.94;
      gb.nextShockTime = 0.05;
      gb.accentHex = opts.accentHex;
      gb.secondaryHex = opts.secondaryHex;
      gb.originPos.set(horizonX, 16.5, horizonZ * 0.72);
      const sweepDir = opts.side === 1 ? 1 : -1;
      gb.sweepStart.set(opts.targetPos.x - sweepDir * 3.4, 0.25, opts.targetPos.z - 1.4);
      gb.sweepEnd.set(opts.targetPos.x + sweepDir * 2.8, 0.25, opts.targetPos.z + 1.4);
      gb.outerMat.color.setHex(opts.accentHex);
      gb.coreMat.color.setHex(0xffffff);
      gb.ringMat.color.setHex(opts.secondaryHex);
      gb.group.visible = true;
    }

    for (let i = 0; i < count; i++) {
      const sh =
        this.navalShellPool.find((s) => !s.active) ??
        this.navalShellPool[this.navalShellCursor++ % this.navalShellPool.length];
      sh.active = true;
      sh.impacted = false;
      sh.elapsed = 0;
      sh.delay = i * 0.12;
      sh.flightDuration = opts.archetype === 'THUNDER_STUN_COLOSSUS' ? 0.28 : 0.36;
      sh.arcHeight =
        opts.archetype === 'THUNDER_STUN_COLOSSUS'
          ? 2.2
          : opts.archetype === 'POISON_ARMOR_BREAK'
            ? 5.8
            : 8.6 + (i % 3) * 1.3;
      sh.archetype = opts.archetype;
      sh.accentHex = opts.accentHex;
      sh.secondaryHex = opts.secondaryHex;

      const spreadAngle = (i / Math.max(1, count)) * Math.PI * 2 + 0.45;
      const spreadRadius = i === 0 ? 0.15 : 1.15 + (i % 3) * 0.82;

      if (opts.archetype === 'THUNDER_STUN_COLOSSUS') {
        sh.startPos.set(
          opts.targetPos.x + Math.cos(spreadAngle) * (spreadRadius * 0.6),
          horizonY + (i % 2) * 2.5,
          opts.targetPos.z + Math.sin(spreadAngle) * (spreadRadius * 0.6)
        );
      } else {
        sh.startPos.set(
          horizonX + (i - count * 0.5) * 1.35,
          horizonY + (i % 2) * 1.6,
          horizonZ + (i % 3) * 1.8
        );
      }
      sh.endPos.set(
        opts.targetPos.x + Math.cos(spreadAngle) * spreadRadius,
        Math.max(0.18, opts.targetPos.y + 0.2),
        opts.targetPos.z + Math.sin(spreadAngle) * spreadRadius
      );

      // Distinct 3D projectile silhouette per cannon archetype using shared static geometries!
      if (opts.archetype === 'POISON_ARMOR_BREAK') {
        sh.coreMesh.geometry = SHARED_SPEAR_CONE_GEO;
        sh.coreMesh.scale.set(0.36, 0.36, 1.55);
        sh.coreMat.color.setHex(0xfacc15);
        sh.wakeMat.color.setHex(0x10b981);
        sh.haloMat.color.setHex(0x34d399);
      } else if (opts.archetype === 'THUNDER_STUN_COLOSSUS') {
        sh.coreMesh.geometry = SHARED_SPEAR_CONE_GEO;
        sh.coreMesh.scale.set(0.42, 0.42, 2.2);
        sh.coreMat.color.setHex(0x09090b);
        sh.wakeMat.color.setHex(opts.accentHex);
        sh.haloMat.color.setHex(opts.secondaryHex);
      } else if (opts.archetype === 'BURN_POISON_DRAIN') {
        sh.coreMesh.geometry = SHARED_METEOR_ROCK_GEO;
        sh.coreMesh.scale.setScalar(0.54);
        sh.coreMat.color.setHex(opts.accentHex);
        sh.wakeMat.color.setHex(opts.secondaryHex);
        sh.haloMat.color.setHex(0xf9a8d4);
      } else {
        sh.coreMesh.geometry = SHARED_SPHERE_GEO;
        sh.coreMesh.scale.set(0.48, 0.48, 0.68);
        sh.coreMat.color.setHex(
          opts.archetype === 'ATK_HAKI_BUFF' || opts.archetype === 'TRUE_CRIT_BARRAGE'
            ? 0x18090d
            : 0xffffff
        );
        sh.wakeMat.color.setHex(opts.accentHex);
        sh.haloMat.color.setHex(opts.secondaryHex);
      }
      sh.group.visible = false;
    }
  }

  /**
   * Zero-GC Emerald / Solar Healing Burst on Allied Fighter when Flagship Restores HP!
   */
  public spawnShipHealBurst(pos: THREE.Vector3, accentHex = 0x34d399): void {
    _vfxPosA.set(pos.x, Math.max(0.14, pos.y + 0.14), pos.z);
    this.spawnShockwave(_vfxPosA, 0x34d399, 0.7, 6.2, 0.42, 0);
    this.spawnShockwave(_vfxPosA, accentHex, 0.5, 4.6, 0.34, 0);
    for (let i = 0; i < 6; i++) {
      const ang = (i / 6) * Math.PI * 2;
      this.spawnPooledSignatureMesh({
        geo: SHARED_STAR_OCTA_GEO,
        x: pos.x + Math.cos(ang) * 0.95,
        y: pos.y + 0.6 + (i % 2) * 0.45,
        z: pos.z + Math.sin(ang) * 0.95,
        vy: 3.4 + (i % 3) * 0.8,
        ry: 6,
        startSx: 0.22,
        endSx: 0.06,
        colorHex: i % 2 === 0 ? 0x4ade80 : accentHex,
        maxLife: 0.55,
        opacity: 0.94,
        additive: true,
      });
    }
    this.spawnSkillLight(pos, 0x34d399, 3.2, 12, 0.28);
  }

  /**
   * Zero-GC Poison / Candy-Fire Bubble & Vapor Tick VFX on Poisoned Target (`0.5s` DoT ticks)!
   */
  public spawnShipPoisonTickVfx(pos: THREE.Vector3, dualBurnPoison: boolean): void {
    for (let i = 0; i < 4; i++) {
      const ang = this.elapsed * 3.1 + i * 1.57;
      const rad = 0.45 + (i % 2) * 0.35;
      _vfxPosA.set(
        pos.x + Math.cos(ang) * rad,
        pos.y + 0.75 + (i % 3) * 0.52,
        pos.z + Math.sin(ang) * rad
      );
      _vfxVel.set(Math.cos(ang) * 0.8, 2.2 + (i % 2) * 0.9, Math.sin(ang) * 0.8);
      const bubbleHex = dualBurnPoison
        ? i % 2 === 0
          ? 0xec4899
          : 0xa855f7
        : i % 2 === 0
          ? 0x22c55e
          : 0xa855f7;
      this.spawnSprite(dualBurnPoison && i % 2 === 0 ? 'fire' : 'cloud', _vfxPosA, {
        color: bubbleHex,
        startScale: 0.48,
        endScale: 1.15,
        maxLife: 0.42,
        vel: _vfxVel,
        opacity: 0.82,
      });
    }
  }

  /**
   * Zero-GC Golden/Azure Bastion Armor Shield Ring Pulse around Armored Fighter!
   */
  public spawnShipBastionAuraPulse(pos: THREE.Vector3, colorHex = 0x60a5fa): void {
    this.spawnPooledSignatureMesh({
      geo: SHARED_HEX_RUNE_GEO,
      x: pos.x,
      y: pos.y + 1.05,
      z: pos.z,
      rotX: Math.PI * 0.5,
      startSx: 1.15,
      endSx: 1.75,
      vy: 0.9,
      rz: 3.5,
      colorHex,
      maxLife: 0.44,
      opacity: 0.62,
      additive: true,
    });
  }

  /**
   * Snakeman Black Mamba: Sleek obsidian-crimson Haki target-surround sonic storm
   * with tight directional strike slashes converging on `targetPos`, crisp Mach
   * shock-rings, and subtle shoulder steam puffs + sonic rings at `origin`.
   * (100% shared static geometries + MeshBasicMaterial — zero VBO or shader compile!)
   */
  public spawnBlackMambaTriangleBarrage(
    origin: THREE.Vector3,
    targetPos: THREE.Vector3,
    accentHex = 0xdc2626,
    secondaryHex = 0xf8fafc
  ): void {
    const cleanSecHex = secondaryHex === 0xe879f9 ? 0xf8fafc : secondaryHex;
    const fxGroup = new THREE.Group();
    const disposables: Array<{ dispose: () => void }> = [];

    const obsidianMat = new THREE.MeshBasicMaterial({
      color: 0x110307,
      transparent: true,
      opacity: 0.94,
    });
    const crimsonMat = new THREE.MeshBasicMaterial({
      color: accentHex,
      transparent: true,
      opacity: 0.9,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const machWhiteMat = new THREE.MeshBasicMaterial({
      color: cleanSecHex,
      transparent: true,
      opacity: 0.88,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    const machCrimsonRingMat = new THREE.MeshBasicMaterial({
      color: accentHex,
      transparent: true,
      opacity: 0.84,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    disposables.push(obsidianMat, crimsonMat, machWhiteMat, machCrimsonRingMat);

    // Subtle shoulder white steam puffs + air-pop sonic ring at `origin`
    _vfxPosA.subVectors(targetPos, origin);
    if (_vfxPosA.lengthSq() < 1e-4) _vfxPosA.set(0, 0, 1);
    _vfxPosA.normalize();
    const latX = _vfxPosA.z;
    const latZ = -_vfxPosA.x;

    for (let s = -1; s <= 1; s += 2) {
      _vfxPosB.set(
        origin.x + latX * (s * 0.42),
        origin.y + 1.55,
        origin.z + latZ * (s * 0.42)
      );
      _vfxVel.set(
        latX * (s * 1.4) - _vfxPosA.x * 0.8,
        1.1,
        latZ * (s * 1.4) - _vfxPosA.z * 0.8
      );
      this.spawnSprite('cloud', _vfxPosB, {
        color: cleanSecHex,
        startScale: 0.45,
        endScale: 1.55,
        maxLife: 0.34,
        vel: _vfxVel,
        spin: s * 2.6,
        opacity: 0.36,
      });
    }
    _vfxPosB.set(
      origin.x + _vfxPosA.x * 0.75,
      origin.y + 1.55,
      origin.z + _vfxPosA.z * 0.75
    );
    this.spawnAirPopRing(_vfxPosB, _vfxPosA, accentHex, 0.72);

    // Tight obsidian-crimson directional strike slashes converging on `targetPos`
    interface ConvergenceSlash {
      group: THREE.Group;
      ring: THREE.Mesh;
      sx: number;
      sy: number;
      sz: number;
      ex: number;
      ey: number;
      ez: number;
      delay: number;
      baseLen: number;
    }
    const slashes: ConvergenceSlash[] = [];
    const slashCount = 8;

    for (let i = 0; i < slashCount; i++) {
      const ang = (i / slashCount) * Math.PI * 2 + (i % 2) * 0.24 + 0.18;
      const radius = 1.4 + ((i * 0.37) % 1) * 1.4; // 1.4m - 2.8m tight surround
      const height = 1.0 + ((i * 0.53) % 1) * 2.2; // 1.0m - 3.2m (never sky-towering)

      const sx = targetPos.x + Math.cos(ang) * radius;
      const sy = targetPos.y + height;
      const sz = targetPos.z + Math.sin(ang) * radius;

      const ex = targetPos.x + Math.cos(ang) * 0.28;
      const ey = targetPos.y + 0.95 + (i % 3) * 0.32;
      const ez = targetPos.z + Math.sin(ang) * 0.28;

      _vfxPosB.set(sx, sy, sz);
      _vfxPosC.set(ex, ey, ez);
      _tmpDir.subVectors(_vfxPosC, _vfxPosB);
      const segLen = Math.max(0.6, _tmpDir.length());
      _tmpDir.divideScalar(segLen);
      if (_tmpDir.y < -0.9995) {
        _vfxQuat.setFromAxisAngle(_vfxXAxis, Math.PI);
      } else {
        _vfxQuat.setFromUnitVectors(_vfxUpAxis, _tmpDir);
      }

      const slashGroup = new THREE.Group();
      slashGroup.position.set(sx, sy, sz);
      slashGroup.quaternion.copy(_vfxQuat);

      const outerBlade = new THREE.Mesh(SHARED_TAPER_CYL_GEO, obsidianMat);
      outerBlade.scale.set(0.11, segLen * 0.88, 0.11);
      const innerCore = new THREE.Mesh(SHARED_BEAM_CYL_GEO, crimsonMat);
      innerCore.scale.set(0.052, segLen * 0.96, 0.052);
      const tipCone = new THREE.Mesh(SHARED_SPEAR_CONE_GEO, obsidianMat);
      tipCone.rotation.x = -Math.PI * 0.5;
      tipCone.position.set(0, segLen * 0.44, 0);
      tipCone.scale.set(0.16, 0.16, 0.45);
      slashGroup.add(outerBlade, innerCore, tipCone);
      fxGroup.add(slashGroup);

      // Thin crisp Mach shock-ring pulsing at convergence endpoint
      const machRing = new THREE.Mesh(
        SHARED_THIN_TORUS_GEO,
        i % 2 === 0 ? machWhiteMat : machCrimsonRingMat
      );
      machRing.position.set(ex, ey, ez);
      machRing.quaternion.copy(_vfxQuat);
      machRing.rotateX(Math.PI * 0.5);
      machRing.scale.setScalar(0.25);
      machRing.visible = false;
      fxGroup.add(machRing);

      slashes.push({
        group: slashGroup,
        ring: machRing,
        sx,
        sy,
        sz,
        ex,
        ey,
        ez,
        delay: i * 0.048,
        baseLen: segLen,
      });
    }

    // Tight convergence Mach halo rings centered at target chest height
    const centerMachRings: THREE.Mesh[] = [];
    for (let r = 0; r < 3; r++) {
      const cRing = new THREE.Mesh(
        SHARED_THIN_TORUS_GEO,
        r === 1 ? machCrimsonRingMat : machWhiteMat
      );
      cRing.position.set(targetPos.x, targetPos.y + 1.25 + r * 0.25, targetPos.z);
      cRing.rotation.set(
        Math.PI * 0.5 + (r - 1) * 0.34,
        r * 0.65,
        (r - 1) * 0.25
      );
      cRing.scale.setScalar(0.6);
      fxGroup.add(cRing);
      centerMachRings.push(cRing);
    }

    _vfxPosC.set(targetPos.x, targetPos.y + 0.9, targetPos.z);
    this.spawnShockwave(_vfxPosC, cleanSecHex, 0.65, 4.8, 0.34, 0, 0.78);
    this.spawnShockwave(_vfxPosC, accentHex, 0.52, 3.9, 0.28, 0, 0.72);
    this.spawn3DLightningArcs(_vfxPosC, 7, accentHex, 1.12);

    this.registerCustomFx(
      fxGroup,
      0.68,
      (dt, t) => {
        for (let i = 0; i < slashes.length; i++) {
          const s = slashes[i];
          const localT = THREE.MathUtils.clamp((t - s.delay) / 0.28, 0, 1);
          const dashT = localT * localT;
          s.group.position.set(
            THREE.MathUtils.lerp(s.sx, s.ex, dashT),
            THREE.MathUtils.lerp(s.sy, s.ey, dashT),
            THREE.MathUtils.lerp(s.sz, s.ez, dashT)
          );
          const stretch = localT < 0.75 ? 0.65 + localT * 0.6 : Math.max(0.15, (1 - localT) * 2.4);
          s.group.scale.set(1, stretch, 1);
          s.group.visible = t >= s.delay && localT < 0.98;

          if (localT >= 0.55) {
            const rT = Math.min(1, (localT - 0.55) / 0.45);
            s.ring.visible = true;
            s.ring.scale.setScalar(0.32 + rT * 1.18);
          } else {
            s.ring.visible = false;
          }
        }

        for (let r = 0; r < centerMachRings.length; r++) {
          const ring = centerMachRings[r];
          const rT = Math.min(1, t / 0.55);
          const rEase = 1 - Math.pow(1 - rT, 2.2);
          ring.scale.setScalar(0.55 + rEase * (1.85 + r * 0.45));
          ring.rotation.z += dt * (r % 2 === 0 ? 7.5 : -6.2);
        }

        const fade = t < 0.55 ? 1 : Math.max(0, 1 - (t - 0.55) / 0.45);
        obsidianMat.opacity = 0.94 * fade;
        crimsonMat.opacity = 0.9 * fade;
        machWhiteMat.opacity = 0.88 * fade;
        machCrimsonRingMat.opacity = 0.84 * fade;
      },
      () => disposables.forEach((d) => d.dispose())
    );
  }

  /**
   * Snakeman King Cobra: Distance-aware ocean-cyan serpent body with a radiant gold edge,
   * a moving cobra head, and a compressed impact vortex synced to `targetPos`!
   */
  public spawnKingCobraCoil(
    origin: THREE.Vector3,
    targetPos: THREE.Vector3,
    accentHex = 0xbe123c,
    secondaryHex = 0xfacc15,
    impactSec?: number,
    hand?: () => THREE.Object3D | undefined
  ): void {
    origin = origin.clone();
    targetPos = targetPos.clone();
    const fxGroup = new THREE.Group();
    const disposables: Array<{ dispose: () => void }> = [];

    const dist = origin.distanceTo(targetPos);
    const safeDist = Math.max(2.0, dist);
    const distT = THREE.MathUtils.clamp((safeDist - 6.0) / 22.0, 0, 1);

    const originShoulderY = origin.y + 1.55;
    const targetCenterY = targetPos.y + 1.35;

    _vfxPosA.set(targetPos.x - origin.x, targetCenterY - originShoulderY, targetPos.z - origin.z);
    if (_vfxPosA.lengthSq() < 1e-4) _vfxPosA.set(0, 0, 1);
    _vfxPosA.normalize();
    const dirX = _vfxPosA.x;
    const dirY = _vfxPosA.y;
    const dirZ = _vfxPosA.z;

    _tmpDir.set(dirX, 0, dirZ);
    if (_tmpDir.lengthSq() < 1e-4) _tmpDir.set(0, 0, 1);
    _tmpDir.normalize();
    const rx = _tmpDir.z;
    const rz = -_tmpDir.x;

    const obsidianMat = new THREE.MeshBasicMaterial({
      color: 0x032238,
      transparent: true,
      opacity: 0.95,
    });
    const oceanMat = new THREE.MeshBasicMaterial({
      color: accentHex,
      transparent: true,
      opacity: 0.92,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const goldMat = new THREE.MeshBasicMaterial({
      color: secondaryHex,
      transparent: true,
      opacity: 0.9,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    const tunnelRingMat = new THREE.MeshBasicMaterial({
      color: accentHex,
      transparent: true,
      opacity: 0.85,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    const serpentCoreMat = new THREE.MeshBasicMaterial({
      color: 0xc9ffff,
      transparent: true,
      opacity: 0.96,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const serpentEyeMat = new THREE.MeshBasicMaterial({
      color: 0xfff6ba,
      transparent: true,
      opacity: 0.98,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    disposables.push(obsidianMat, oceanMat, goldMat, tunnelRingMat, serpentCoreMat, serpentEyeMat);

    // Subtle shoulder air-pop compression at launch
    _vfxPosB.set(origin.x + dirX * 0.8, originShoulderY, origin.z + dirZ * 0.8);
    this.spawnAirPopRing(_vfxPosB, _vfxPosA, accentHex, 0.95);

    // 1. Distance-aware compressed shockwave tunnel from origin -> targetPos
    const tunnelCount = Math.round(THREE.MathUtils.lerp(5, 11, distT));
    const weaveAmp = THREE.MathUtils.lerp(0.85, 2.35, distT);
    const tunnelRings: Array<{ mesh: THREE.Mesh; u: number; baseScale: number }> = [];
    const serpentPathPoints: THREE.Vector3[] = [];
    for (let i = 0; i <= 32; i++) {
      const u = i / 32;
      const taper = Math.sin(u * Math.PI);
      const weave = Math.sin(u * Math.PI * 2.5) * weaveAmp * taper;
      const lift = taper * THREE.MathUtils.lerp(0.7, 2.1, distT);
      serpentPathPoints.push(new THREE.Vector3(
        origin.x + dirX * safeDist * u + rx * weave,
        THREE.MathUtils.lerp(originShoulderY, targetCenterY, u) + lift,
        origin.z + dirZ * safeDist * u + rz * weave
      ));
    }
    const serpentCurve = new THREE.CatmullRomCurve3(serpentPathPoints, false, 'centripetal');
    const serpentTubeSegments = 72;
    const serpentTubeRadialSegments = 8;
    const serpentTubeIndicesPerSegment = serpentTubeRadialSegments * 6;
    const serpentGoldGeo = new THREE.TubeGeometry(
      serpentCurve,
      serpentTubeSegments,
      0.48 + distT * 0.14,
      serpentTubeRadialSegments,
      false
    );
    const serpentOceanGeo = new THREE.TubeGeometry(
      serpentCurve,
      serpentTubeSegments,
      0.34 + distT * 0.1,
      serpentTubeRadialSegments,
      false
    );
    const serpentCoreGeo = new THREE.TubeGeometry(
      serpentCurve,
      serpentTubeSegments,
      0.105 + distT * 0.035,
      6,
      false
    );
    serpentGoldGeo.setDrawRange(0, 0);
    serpentOceanGeo.setDrawRange(0, 0);
    serpentCoreGeo.setDrawRange(0, 0);
    disposables.push(serpentGoldGeo, serpentOceanGeo, serpentCoreGeo);
    const serpentGoldBody = new THREE.Mesh(serpentGoldGeo, goldMat);
    const serpentOceanBody = new THREE.Mesh(serpentOceanGeo, oceanMat);
    const serpentLightCore = new THREE.Mesh(serpentCoreGeo, serpentCoreMat);
    serpentGoldBody.renderOrder = 5;
    serpentOceanBody.renderOrder = 6;
    serpentLightCore.renderOrder = 7;
    fxGroup.add(serpentGoldBody, serpentOceanBody, serpentLightCore);

    for (let i = 0; i < tunnelCount; i++) {
      const u = 0.14 + (i / Math.max(1, tunnelCount - 1)) * 0.78;
      const taper = Math.sin(u * Math.PI);
      const weave = Math.sin(u * Math.PI * 2.5) * weaveAmp * taper;
      const lift = taper * THREE.MathUtils.lerp(0.7, 2.1, distT);

      const px = origin.x + dirX * safeDist * u + rx * weave;
      const py = THREE.MathUtils.lerp(originShoulderY, targetCenterY, u) + lift;
      const pz = origin.z + dirZ * safeDist * u + rz * weave;

      const useGold = i % 2 === 1;
      const ring = new THREE.Mesh(
        i % 3 === 0 ? SHARED_THIN_TORUS_GEO : SHARED_SHOCKWAVE_RING_GEO,
        useGold ? goldMat : tunnelRingMat
      );
      ring.position.set(px, py, pz);
      ring.lookAt(targetPos.x, targetCenterY, targetPos.z);
      const baseScale = THREE.MathUtils.lerp(0.58, 1.15, taper) * (0.9 + distT * 0.35);
      ring.scale.setScalar(baseScale);
      ring.visible = false;
      fxGroup.add(ring);
      tunnelRings.push({ mesh: ring, u, baseScale });
    }

    // 2. Advancing King Cobra energy fang-crest riding the weave toward targetPos
    const cobraHead = new THREE.Group();
    const outerFang = new THREE.Mesh(SHARED_SPEAR_CONE_GEO, obsidianMat);
    outerFang.scale.set(0.65, 0.65, 1.95);
    const innerFang = new THREE.Mesh(SHARED_SPEAR_CONE_GEO, oceanMat);
    innerFang.scale.set(0.42, 0.42, 1.65);
    const hoodCollar = new THREE.Mesh(SHARED_SHOCKWAVE_RING_GEO, goldMat);
    hoodCollar.scale.setScalar(0.88);
    const leftEye = new THREE.Mesh(SHARED_SPHERE_GEO, serpentEyeMat);
    const rightEye = new THREE.Mesh(SHARED_SPHERE_GEO, serpentEyeMat);
    leftEye.position.set(-0.2, 0.16, 0.26);
    rightEye.position.set(0.2, 0.16, 0.26);
    leftEye.scale.setScalar(0.075);
    rightEye.scale.setScalar(0.075);
    cobraHead.add(outerFang, innerFang, hoodCollar, leftEye, rightEye);
    cobraHead.position.set(origin.x, originShoulderY, origin.z);
    cobraHead.lookAt(targetPos.x, targetCenterY, targetPos.z);
    fxGroup.add(cobraHead);

    // 3. Spiraling deep-ocean + gold energy vortex centered tight around `targetPos`
    const vortexGroup = new THREE.Group();
    vortexGroup.position.set(targetPos.x, targetCenterY, targetPos.z);
    fxGroup.add(vortexGroup);

    const vortexRings: Array<{ mesh: THREE.Mesh; speed: number; baseR: number }> = [];
    const tiltPresets: Array<[number, number]> = [
      [Math.PI * 0.5, 0],
      [Math.PI * 0.5 + 0.42, 0.65],
      [Math.PI * 0.5 - 0.45, -0.75],
    ];
    for (let r = 0; r < 3; r++) {
      const mat = r === 0 ? obsidianMat : r === 1 ? oceanMat : goldMat;
      const vRing = new THREE.Mesh(
        r === 2 ? SHARED_THIN_TORUS_GEO : SHARED_SHOCKWAVE_RING_GEO,
        mat
      );
      vRing.rotation.set(tiltPresets[r][0], tiltPresets[r][1], r * 0.8);
      const baseR = 1.25 + r * 0.42 + distT * 0.45;
      vRing.scale.setScalar(baseR);
      vortexGroup.add(vRing);
      vortexRings.push({
        mesh: vRing,
        speed: (r % 2 === 0 ? 1 : -1) * (6.4 + r * 2.2),
        baseR,
      });
    }

    const vortexOrbs: Array<{
      mesh: THREE.Mesh;
      phase: number;
      heightOff: number;
      orbitR: number;
      speed: number;
    }> = [];
    const orbCount = 10;
    for (let k = 0; k < orbCount; k++) {
      const mat = k % 3 === 0 ? obsidianMat : k % 3 === 1 ? oceanMat : goldMat;
      const orb = new THREE.Mesh(SHARED_SPHERE_GEO, mat);
      const orbSize = k % 3 === 0 ? 0.24 : 0.19;
      orb.scale.setScalar(orbSize);
      vortexGroup.add(orb);
      vortexOrbs.push({
        mesh: orb,
        phase: (k / orbCount) * Math.PI * 2,
        heightOff: ((k % 5) - 2) * 0.42,
        orbitR: 1.55 + (k % 3) * 0.55 + distT * 0.5,
        speed: 8.5 + (k % 2) * 2.8,
      });
    }

    const totalDuration = impactSec ? impactSec + .52 : .76 + distT * .14;
    const travelFrac = impactSec ? impactSec / totalDuration : THREE.MathUtils.lerp(.26, .42, distT);
    let impacted = false;

    this.registerCustomFx(
      fxGroup,
      totalDuration,
      (dt, t) => {
        const u = impactSec ? THREE.MathUtils.clamp((t / travelFrac - .42) / .58, 0, 1) : Math.min(1, t / travelFrac);
        const taper = Math.sin(u * Math.PI);
        const weave = Math.sin(u * Math.PI * 2.5) * weaveAmp * taper;
        const lift = taper * THREE.MathUtils.lerp(0.7, 2.1, distT);
        const bodyProgress = t < travelFrac ? u : 1;
        const bodySegmentsShown = Math.floor(bodyProgress * serpentTubeSegments);
        const bodyIndexCount = bodySegmentsShown * serpentTubeIndicesPerSegment;
        serpentGoldGeo.setDrawRange(0, bodyIndexCount);
        serpentOceanGeo.setDrawRange(0, bodyIndexCount);
        serpentCoreGeo.setDrawRange(
          0,
          bodySegmentsShown * 6 * 6
        );

        const headX = origin.x + dirX * safeDist * u + rx * weave;
        const headY = THREE.MathUtils.lerp(originShoulderY, targetCenterY, u) + lift;
        const headZ = origin.z + dirZ * safeDist * u + rz * weave;
        cobraHead.position.set(headX, headY, headZ);

        // Aim cobra crest smoothly ahead along the curve (no allocations)
        const uNext = Math.min(1, u + 0.05);
        const nextTaper = Math.sin(uNext * Math.PI);
        const nextWeave = Math.sin(uNext * Math.PI * 2.5) * weaveAmp * nextTaper;
        const nextLift = nextTaper * THREE.MathUtils.lerp(0.7, 2.1, distT);
        _vfxPosB.set(
          origin.x + dirX * safeDist * uNext + rx * nextWeave,
          THREE.MathUtils.lerp(originShoulderY, targetCenterY, uNext) + nextLift,
          origin.z + dirZ * safeDist * uNext + rz * nextWeave
        );
        if (u < 0.98) {
          cobraHead.lookAt(_vfxPosB);
        }
        cobraHead.scale.setScalar((0.85 + u * 0.55) * (t < travelFrac + 0.14 ? 1 : Math.max(0, 1 - (t - travelFrac - 0.14) / 0.18)));
        cobraHead.visible = u > 0 && t < travelFrac + 0.32;
        const fist = hand?.();
        if (fist && cobraHead.visible) {
          fist.getWorldPosition(cobraHead.position);
          fxGroup.worldToLocal(cobraHead.position);
          if (u < 1) cobraHead.lookAt(targetPos.x, targetCenterY, targetPos.z);
        }

        // Tunnel shockwave rings pop open as the fist wave passes
        for (let i = 0; i < tunnelRings.length; i++) {
          const tr = tunnelRings[i];
          if (u >= tr.u * 0.88) {
            tr.mesh.visible = true;
            const localPulse = Math.min(1, (t - tr.u * travelFrac * 0.88) / 0.28);
            tr.mesh.scale.setScalar(tr.baseScale * (0.75 + localPulse * 0.85));
            tr.mesh.rotation.z += dt * 4.5;
          }
        }

        // Trigger King Cobra impact burst synced with arrival at `targetPos`
        if (!impacted && t >= travelFrac) {
          impacted = true;
          _vfxPosC.set(targetPos.x, targetPos.y + 0.12, targetPos.z);
          this.spawnShockwave(_vfxPosC, accentHex, 1.0, 8.6 + distT * 3.8, 0.46);
          this.spawnShockwave(_vfxPosC, secondaryHex, 0.78, 6.4 + distT * 2.6, 0.36);
          this.spawnWaterSplash(_vfxPosC);
          this.spawn3DLightningArcs(_vfxPosC, 9, accentHex, 1.45 + distT * 0.3);
          this.spawn3DLightningArcs(_vfxPosC, 6, secondaryHex, 1.18 + distT * 0.25);
          _vfxPosC.set(targetPos.x, targetCenterY, targetPos.z);
          this.spawnAirPopRing(_vfxPosC, _vfxPosA, accentHex, 1.2 + distT * 0.35);
        }

        // Spiraling energy vortex tightening & bursting around `targetPos`
        const vortexPhase = t < travelFrac
          ? 0.45 + 0.55 * (t / travelFrac)
          : 1.0 + Math.sin(Math.min(1, (t - travelFrac) / 0.35) * Math.PI) * 0.75;
        for (let r = 0; r < vortexRings.length; r++) {
          const vr = vortexRings[r];
          vr.mesh.rotation.z += dt * vr.speed;
          vr.mesh.rotation.y += dt * (vr.speed * 0.35);
          vr.mesh.scale.setScalar(vr.baseR * vortexPhase);
        }
        const tighten = t < travelFrac ? 1.15 - 0.45 * (t / travelFrac) : 0.7 + ((t - travelFrac) / (1 - travelFrac)) * 1.1;
        for (let k = 0; k < vortexOrbs.length; k++) {
          const vo = vortexOrbs[k];
          const ang = vo.phase + t * vo.speed;
          const r = vo.orbitR * tighten;
          vo.mesh.position.set(
            Math.cos(ang) * r,
            vo.heightOff * (t < travelFrac ? 1 : 0.75) + Math.sin(ang * 2) * 0.22,
            Math.sin(ang) * r
          );
        }

        const fade = t < 0.62 ? 1 : Math.max(0, 1 - (t - 0.62) / 0.38);
        obsidianMat.opacity = 0.95 * fade;
        oceanMat.opacity = 0.92 * fade;
        goldMat.opacity = 0.9 * fade;
        tunnelRingMat.opacity = 0.85 * fade;
        serpentCoreMat.opacity = 0.96 * fade;
        serpentEyeMat.opacity = 0.98 * fade;
      },
      () => disposables.forEach((d) => d.dispose())
    );
  }

  /**
   * Gear 4 Boundman Twin Kong Organ: Heavy pneumatic concentric shock-rings & twin colossal
   * obsidian-crimson afterimage cannons booming forward!
   */
  public spawnKongOrganShockwaves(
    origin: THREE.Vector3,
    yaw: number,
    accentHex = 0xdc2626
  ): void {
    const dx = Math.sin(yaw);
    const dz = Math.cos(yaw);
    const rx = Math.cos(yaw);
    const rz = -Math.sin(yaw);
    for (const side of [-1, 1]) {
      _vfxPosA.set(
        origin.x + dx * 1.1 + rx * side * 0.85,
        origin.y + 1.85,
        origin.z + dz * 1.1 + rz * side * 0.85
      );
      this.spawnSonicCone(_vfxPosA, yaw, accentHex, 1.65, 22);
      this.spawnShockwave(_vfxPosA, accentHex, 0.7, 5.8, 0.32, Math.PI * 0.5);
      _vfxPosB.set(_vfxPosA.x + dx * 2.4, _vfxPosA.y, _vfxPosA.z + dz * 2.4);
      this.spawnShockwave(_vfxPosB, 0x1f040a, 0.85, 6.6, 0.34, Math.PI * 0.5);
    }
    this.spawnSteamOrNikaClouds(origin, 8, 0xf8fafc, 3.6);
    this.spawn3DLightningArcs(origin, 7, accentHex, 1.25);
  }

  /**
   * Gear 5 White Star Gun / Dawn Star: Crisp 3D cartoon white-gold 5-pointed Nika stars,
   * billowing white cloud ring & golden-red Conqueror's Haki lightning!
   */
  public spawnGear5DawnStarBurst(
    origin: THREE.Vector3,
    targetPos: THREE.Vector3,
    accentHex = 0xfef08a
  ): void {
    for (let i = 0; i < 10; i++) {
      const ang = (i / 10) * Math.PI * 2;
      this.spawnPooledSignatureMesh({
        geo: SHARED_STAR_OCTA_GEO,
        x: targetPos.x,
        y: targetPos.y + 1.75,
        z: targetPos.z,
        startSx: 0.54,
        startSy: 0.54,
        startSz: 0.2,
        endSx: 0.82,
        endSy: 0.82,
        endSz: 0.28,
        vx: Math.cos(ang) * 7.5,
        vy: 2.2 + (i % 3) * 1.8,
        vz: Math.sin(ang) * 7.5,
        ry: 8,
        rz: 10,
        colorHex: i % 3 === 0 ? 0xdc2626 : accentHex,
        maxLife: 0.62,
        opacity: 0.98,
        additive: true,
      });
    }
    this.spawnPooledSignatureMesh({
      geo: SHARED_SHOCKWAVE_RING_GEO,
      x: targetPos.x,
      y: targetPos.y + 1.75,
      z: targetPos.z,
      rotX: Math.PI * 0.35,
      startSx: 0.95,
      endSx: 4.8,
      colorHex: accentHex,
      maxLife: 0.6,
      opacity: 0.92,
      additive: true,
    });

    this.spawnDizzyStarsBurst(targetPos);
    this.spawnSteamOrNikaClouds(origin, 10, 0xffffff, 4.2);
    this.spawnSteamOrNikaClouds(targetPos, 8, 0xffffff, 3.8);
    this.spawn3DLightningArcs(targetPos, 7, 0xdc2626, 1.5);
    this.spawn3DLightningArcs(targetPos, 6, 0xfacc15, 1.35);
    this.spawnShockwave(targetPos, accentHex, 1.1, 9.8, 0.46);
    this.spawnElementalSkillBurst(targetPos, 'nika', 1.35);
  }

  /**
   * Whitebeard Gura Gura Air-Shatter: Iconic 3D spatial glass-fracture crack lines hanging
   * in mid-air + seismic cyan-white quake shock-spheres!
   */
  public spawnQuakeAirShatter(
    targetPos: THREE.Vector3,
    accentHex = 0xe2e8f0,
    secondaryHex = 0x38bdf8
  ): void {
    const fxGroup = new THREE.Group();
    const disposables: Array<{ dispose: () => void }> = [];
    const crackMat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.98,
    });
    const haloMat = new THREE.MeshBasicMaterial({
      color: secondaryHex,
      transparent: true,
      opacity: 0.72,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const wireMat = new THREE.MeshBasicMaterial({
      color: secondaryHex,
      wireframe: true,
      transparent: true,
      opacity: 0.65,
    });
    disposables.push(crackMat, haloMat, wireMat);

    const cx = targetPos.x;
    const cy = targetPos.y + 1.9;
    const cz = targetPos.z;
    const quakeOrb = new THREE.Mesh(SHARED_SPHERE_GEO, wireMat);
    quakeOrb.position.set(cx, cy, cz);
    quakeOrb.scale.setScalar(1.35);
    fxGroup.add(quakeOrb);

    for (let i = 0; i < 14; i++) {
      const ang = (i / 14) * Math.PI * 2 + (i % 2) * 0.18;
      const len = 2.2 + (i % 3) * 1.35;
      const shard = new THREE.Mesh(SHARED_TAPER_CYL_GEO, i % 3 === 0 ? haloMat : crackMat);
      shard.position.set(
        cx + Math.cos(ang) * (len * 0.48),
        cy + Math.sin(ang) * (len * 0.48),
        cz + ((i % 3) - 1) * 0.35
      );
      shard.scale.set(0.055, len, 0.055);
      shard.rotation.z = ang - Math.PI / 2;
      shard.rotation.y = ((i % 5) - 2) * 0.22;
      fxGroup.add(shard);
    }

    this.spawnPlasmaDome(targetPos, secondaryHex, accentHex, 1.2, 10.4, 0.56);
    this.spawnShockwave(targetPos, secondaryHex, 1.3, 12.6, 0.54);
    this.spawnRockDebris(targetPos, 14, secondaryHex, 1.45);

    this.registerCustomFx(
      fxGroup,
      0.76,
      (_dt, t) => {
        const expand = 1 + Math.pow(t, 0.45) * 0.85;
        quakeOrb.scale.setScalar(expand * 1.95);
        const fade = t < 0.58 ? 1 : Math.max(0, 1 - (t - 0.58) / 0.42);
        crackMat.opacity = 0.98 * fade;
        haloMat.opacity = 0.72 * fade;
        wireMat.opacity = 0.65 * fade;
      },
      () => disposables.forEach((d) => d.dispose())
    );
  }

  /**
   * Law Ope Ope K-ROOM & Gamma Knife: Translucent spherical surgical ROOM boundary rings +
   * piercing emerald-cyan radiation blade!
   */
  public spawnOpeSurgicalRoom(
    targetPos: THREE.Vector3,
    yaw: number,
    accentHex = 0x06b6d4,
    secondaryHex = 0x4ade80
  ): void {
    const fxGroup = new THREE.Group();
    const disposables: Array<{ dispose: () => void }> = [];
    const roomMat = new THREE.MeshBasicMaterial({
      color: accentHex,
      transparent: true,
      opacity: 0.88,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const gammaMat = new THREE.MeshBasicMaterial({
      color: secondaryHex,
      transparent: true,
      opacity: 0.95,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    disposables.push(roomMat, gammaMat);

    const eqRing = new THREE.Mesh(SHARED_THIN_TORUS_GEO, roomMat);
    eqRing.rotation.x = Math.PI / 2;
    eqRing.position.set(targetPos.x, targetPos.y + 0.15, targetPos.z);
    const merRingA = new THREE.Mesh(SHARED_THIN_TORUS_GEO, roomMat);
    merRingA.position.set(targetPos.x, targetPos.y + 1.8, targetPos.z);
    merRingA.rotation.y = yaw;
    const merRingB = new THREE.Mesh(SHARED_THIN_TORUS_GEO, roomMat);
    merRingB.position.set(targetPos.x, targetPos.y + 1.8, targetPos.z);
    merRingB.rotation.y = yaw + Math.PI / 2;

    const gammaBlade = new THREE.Mesh(SHARED_SPIKE_CONE_GEO, gammaMat);
    gammaBlade.position.set(targetPos.x, targetPos.y + 3.2, targetPos.z);
    gammaBlade.scale.set(0.32, 6.2, 0.32);
    gammaBlade.rotation.x = Math.PI;

    fxGroup.add(eqRing, merRingA, merRingB, gammaBlade);
    this.spawnPlasmaDome(targetPos, accentHex, secondaryHex, 1.1, 8.8, 0.62);
    this.spawnCrossSlashScar(targetPos, yaw, secondaryHex, 2.15);
    this.spawn3DLightningArcs(targetPos, 6, secondaryHex, 1.2);

    this.registerCustomFx(
      fxGroup,
      0.78,
      (dt, t) => {
        const openScale = THREE.MathUtils.clamp(t / 0.18, 0.2, 1) * 4.6;
        eqRing.scale.setScalar(openScale);
        merRingA.scale.setScalar(openScale);
        merRingB.scale.setScalar(openScale);
        merRingA.rotation.y += dt * 2.4;
        merRingB.rotation.y -= dt * 2.4;
        gammaBlade.position.y = THREE.MathUtils.lerp(
          targetPos.y + 5.2,
          targetPos.y + 1.4,
          Math.min(1, t * 2.8)
        );
        const fade = t < 0.65 ? 1 : Math.max(0, 1 - (t - 0.65) / 0.35);
        roomMat.opacity = 0.88 * fade;
        gammaMat.opacity = 0.95 * fade;
      },
      () => disposables.forEach((d) => d.dispose())
    );
  }

  /**
   * Loki Elbaf Ragnir & Nidhoggr Thunder Fall: Obsidian-violet & golden Norse lightning judgement!
   */
  public spawnRagnirThunderFall(
    targetPos: THREE.Vector3,
    accentHex = 0xa855f7,
    secondaryHex = 0xfacc15
  ): void {
    const fxGroup = new THREE.Group();
    const disposables: Array<{ dispose: () => void }> = [];
    const goldMat = new THREE.MeshBasicMaterial({
      color: secondaryHex,
      transparent: true,
      opacity: 0.94,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const darkBoltMat = new THREE.MeshBasicMaterial({
      color: 0x09090b,
      transparent: true,
      opacity: 0.94,
    });
    const violetMat = new THREE.MeshBasicMaterial({
      color: accentHex,
      transparent: true,
      opacity: 0.88,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    disposables.push(goldMat, darkBoltMat, violetMat);

    const sealOuter = new THREE.Mesh(SHARED_HEX_RUNE_GEO, goldMat);
    sealOuter.rotation.x = Math.PI / 2;
    sealOuter.scale.setScalar(3.8);
    sealOuter.position.set(targetPos.x, targetPos.y + 0.12, targetPos.z);
    const sealInner = new THREE.Mesh(SHARED_THIN_TORUS_GEO, violetMat);
    sealInner.rotation.x = Math.PI / 2;
    sealInner.scale.setScalar(2.2);
    sealInner.position.set(targetPos.x, targetPos.y + 0.14, targetPos.z);

    const skySeal = new THREE.Mesh(SHARED_HEX_RUNE_GEO, goldMat);
    skySeal.rotation.x = Math.PI / 2;
    skySeal.position.set(targetPos.x, targetPos.y + 11.5, targetPos.z);
    skySeal.scale.setScalar(5.1);

    const outerBolt = new THREE.Mesh(SHARED_TAPER_CYL_GEO, violetMat);
    outerBolt.position.set(targetPos.x, targetPos.y + 11, targetPos.z);
    outerBolt.scale.set(0.85, 22, 0.85);
    const darkCore = new THREE.Mesh(SHARED_TAPER_CYL_GEO, darkBoltMat);
    darkCore.position.set(targetPos.x, targetPos.y + 11, targetPos.z);
    darkCore.scale.set(0.42, 22, 0.42);

    fxGroup.add(sealOuter, sealInner, skySeal, outerBolt, darkCore);
    this.spawnLightningCage(targetPos, accentHex);
    this.spawn3DLightningArcs(targetPos, 10, secondaryHex, 1.65);
    this.spawn3DLightningArcs(targetPos, 8, accentHex, 1.5);
    this.spawnRockDebris(targetPos, 12, secondaryHex, 1.35);
    _boltStart.set(targetPos.x, targetPos.y + 13.5, targetPos.z);
    _boltEnd.set(targetPos.x, targetPos.y + 0.2, targetPos.z);
    this.spawnSimplexLightningBolt(_boltStart, _boltEnd, {
      colorHex: accentHex,
      coreHex: secondaryHex,
      width: 0.44,
      displacement: 1.35,
      duration: 0.44,
      segments: 18,
      branches: 2,
    });
    this.spawnElementalSkillBurst(targetPos, 'lightning', 1.35);

    this.registerCustomFx(
      fxGroup,
      0.82,
      (dt, t) => {
        sealOuter.rotation.z += dt * 4.5;
        skySeal.rotation.z -= dt * 4.5;
        const pulse = Math.sin(Math.min(1, t * 2.2) * Math.PI);
        outerBolt.scale.set(0.42 + pulse * 0.98, 22, 0.42 + pulse * 0.98);
        darkCore.scale.set(0.22 + pulse * 0.48, 22, 0.22 + pulse * 0.48);
        const fade = t < 0.6 ? 1 : Math.max(0, 1 - (t - 0.6) / 0.4);
        goldMat.opacity = 0.94 * fade;
        violetMat.opacity = 0.88 * fade;
        darkBoltMat.opacity = 0.94 * fade;
      },
      () => disposables.forEach((d) => d.dispose())
    );
  }

  /**
   * Loki Ragnir Conqueror's Haki Cleave Arc (Forms 0–1):
   * Sweeping 3D crimson-violet + golden-white crackling lightning hammer crescent (100% pooled, 0 GC!).
   * Synchronizes with alternating L->R forehand cleave, R->L backhand sweep, rising uppercut,
   * vertical overhead bisecting meteor slam, and twin X-cleave flurry arcs!
   */
  public spawnLokiRagnirCleaveArc(
    origin: THREE.Vector3,
    yaw: number,
    strikeSide: 1 | -1 | 0,
    opts?: {
      formIndex?: number;
      isHeavy?: boolean;
      isFinisher?: boolean;
      scale?: number;
      waveSpeed?: number;
      motionStyle?: string;
    }
  ): void {
    const formIdx = opts?.formIndex ?? 0;
    const isHeavy = Boolean(opts?.isHeavy);
    const isFinisher = Boolean(opts?.isFinisher);
    const scale = Math.min(1.55,(opts?.scale ?? 1.45)*.76);
    const waveSpeed = opts?.waveSpeed ?? (isHeavy ? 14.5 : 8.5);
    const style = opts?.motionStyle ?? '';
    const primaryHex = formIdx >= 1 ? 0xdc2626 : 0xa855f7;
    const secondaryHex = formIdx >= 1 ? 0xa855f7 : 0xe11d48;
    const coreHex = 0xfef08a;

    const dx = Math.sin(yaw);
    const dz = Math.cos(yaw);
    const rx = Math.cos(yaw);
    const rz = -Math.sin(yaw);

    const isOverheadSlam =
      style === 'combo_apex_smash' ||
      style === 'overhead_cleave' ||
      style === 'ground_slam' ||
      style === 'sky_meteor_drop';
    const isFlurryX =
      style === 'combo_flurry_barrage' || style === 'gatling_storm';
    const isUppercut = style === 'combo_uppercut';
    const isLungePierce =
      style === 'combo_lunge_pierce' || style === 'thunder_bagua_blitz';
    const isLowSweep = style === 'combo_sweep_low';

    const sweepDir: 1 | -1 =
      style === 'combo_hook_left'
        ? -1
        : style === 'combo_jab_right'
          ? 1
          : strikeSide < 0
            ? -1
            : 1;
    const tilt = isOverheadSlam
      ? Math.PI * 0.5
      : isUppercut
        ? sweepDir * 1.08
        : isLowSweep
          ? -0.14
          : isLungePierce
            ? 0.08
            : strikeSide === 0
              ? 0.06
              : sweepDir * 0.46;
    const arcRadius =
      (isOverheadSlam ? 3.55 : isFinisher ? 3.25 : isHeavy ? 2.75 : 2.25) * scale;
    const arcAngle = isLowSweep
      ? Math.PI * 1.68
      : isOverheadSlam || isFinisher
        ? Math.PI * 1.56
        : Math.PI * 1.38;

    // 1. Primary Sweeping Conqueror's Haki Hammer Ribbon(s)
    if (isFlurryX) {
      // Twin crossed X-cleave lightning arcs!
      this.trails.spawnSlashRibbon(origin, yaw - 0.14, {
        colorHex: primaryHex,
        secondaryHex: coreHex,
        radius: arcRadius,
        arcAngle: Math.PI * 1.42,
        tilt: 0.52,
        width: 0.58 * Math.min(1.5, scale),
        duration: 0.28,
      });
      this.trails.spawnSlashRibbon(origin, yaw + 0.14, {
        colorHex: secondaryHex,
        secondaryHex: coreHex,
        radius: arcRadius * 0.96,
        arcAngle: Math.PI * 1.42,
        tilt: -0.52,
        width: 0.54 * Math.min(1.5, scale),
        duration: 0.28,
      });
    } else {
      this.trails.spawnSlashRibbon(origin, yaw - (isOverheadSlam ? 0 : sweepDir * 0.12), {
        colorHex: primaryHex,
        secondaryHex: coreHex,
        radius: arcRadius,
        arcAngle,
        tilt,
        width:
          (isOverheadSlam || isFinisher ? 0.74 : isHeavy ? 0.56 : 0.44) *
          Math.min(1.5, scale),
        duration: isOverheadSlam || isFinisher ? 0.36 : 0.26,
        yOffset: isLowSweep ? -0.45 : isUppercut ? 0.28 : 0,
      });
    }

    // 2. Pooled Obsidian Conqueror's Haki Shadow Crescent(s) + Golden-White Electric Core
    const spawnPair = (
      pairTilt: number,
      pairDir: 1 | -1,
      rotZOverride = 0,
      vySpeed = 0
    ): void => {
      this.spawnPooledSignatureMesh({
        geo: SHARED_SLASH_TORUS_GEO,
        x: origin.x + dx * 0.65,
        y: origin.y + (isLowSweep ? -0.45 : isUppercut ? 0.2 : 0),
        z: origin.z + dz * 0.65,
        rotX: Math.PI * 0.5 + pairTilt,
        rotY: yaw - pairDir * 0.55,
        rotZ: rotZOverride,
        startSx: arcRadius * 0.78,
        startSy: arcRadius * 0.78,
        startSz: 1.05 * scale,
        endSx: arcRadius * 1.3,
        endSy: arcRadius * 1.3,
        endSz: 1.45 * scale,
        vx: dx * waveSpeed,
        vy: vySpeed,
        vz: dz * waveSpeed,
        ry: pairDir * 5.4,
        colorHex: 0x09090b,
        maxLife: isOverheadSlam || isFinisher ? 0.34 : 0.24,
        opacity: 0.48,
        additive: false,
      });

      this.spawnPooledSignatureMesh({
        geo: SHARED_SLASH_TORUS_GEO,
        x: origin.x + dx * 0.8,
        y: origin.y + (isLowSweep ? -0.38 : isUppercut ? 0.3 : 0.08),
        z: origin.z + dz * 0.8,
        rotX: Math.PI * 0.5 + pairTilt * 0.88,
        rotY: yaw - pairDir * 0.48,
        rotZ: rotZOverride,
        startSx: arcRadius * 0.72,
        startSy: arcRadius * 0.72,
        startSz: 0.82 * scale,
        endSx: arcRadius * 1.42,
        endSy: arcRadius * 1.42,
        endSz: 1.18 * scale,
        vx: dx * (waveSpeed + 3.5),
        vy: vySpeed * 1.15,
        vz: dz * (waveSpeed + 3.5),
        ry: pairDir * 6.5,
        colorHex: coreHex,
        maxLife: isOverheadSlam || isFinisher ? 0.36 : 0.25,
        opacity: 0.69,
        additive: true,
      });
    };

    if (isFlurryX) {
      spawnPair(0.52, 1);
      spawnPair(-0.52, -1);
    } else if (isOverheadSlam) {
      // Massive vertical top-down bisecting crescent!
      spawnPair(0.04, 1, Math.PI * 0.5, -4.5);
    } else if (isUppercut) {
      // Steep rising skyward crescent!
      spawnPair(sweepDir * 1.08, sweepDir, 0, 7.2);
    } else {
      spawnPair(tilt, sweepDir);
    }

    // 3. Crackling Crimson-Violet & Golden Lightning Arcs right along Ragnir's swing trajectory
    this.spawn3DLightningArcs(
      origin,
      isOverheadSlam || isFinisher ? 5 : isHeavy || isFlurryX ? 3 : 1,
      primaryHex,
      0.82 * scale
    );
    this.spawn3DLightningArcs(
      origin,
      isOverheadSlam || isFinisher ? 4 : isHeavy || isFlurryX ? 2 : 1,
      coreHex,
      0.72 * scale
    );

    // 4. Directional Simplex Lightning Bolt(s) synchronized with exact swing vector!
    if (isFlurryX) {
      // Twin crossed X-bolts!
      _boltStart.set(origin.x - rx * 2.2 * scale + dx * 0.8, origin.y + 1.15 * scale, origin.z - rz * 2.2 * scale + dz * 0.8);
      _boltEnd.set(origin.x + rx * 2.2 * scale + dx * 2.0, origin.y - 0.85 * scale, origin.z + rz * 2.2 * scale + dz * 2.0);
      this.spawnSimplexLightningBolt(_boltStart, _boltEnd, {
        colorHex: primaryHex,
        coreHex,
        width: 0.28,
        displacement: 0.9,
        duration: 0.24,
        segments: 12,
        branches: 1,
      });
      _boltStart.set(origin.x + rx * 2.2 * scale + dx * 0.8, origin.y + 1.15 * scale, origin.z + rz * 2.2 * scale + dz * 0.8);
      _boltEnd.set(origin.x - rx * 2.2 * scale + dx * 2.0, origin.y - 0.85 * scale, origin.z - rz * 2.2 * scale + dz * 2.0);
      this.spawnSimplexLightningBolt(_boltStart, _boltEnd, {
        colorHex: secondaryHex,
        coreHex,
        width: 0.28,
        displacement: 0.9,
        duration: 0.24,
        segments: 12,
        branches: 1,
      });
    } else if (isOverheadSlam) {
      // Towering vertical sky-to-ground bisecting thunderbolt!
      _boltStart.set(origin.x + dx * 1.4, origin.y + 3.4 * scale, origin.z + dz * 1.4);
      _boltEnd.set(origin.x + dx * 2.1, 0.14, origin.z + dz * 2.1);
      this.spawnSimplexLightningBolt(_boltStart, _boltEnd, {
        colorHex: primaryHex,
        coreHex,
        width: 0.38,
        displacement: 1.05,
        duration: 0.3,
        segments: 14,
        branches: 2,
      });
    } else if (isUppercut) {
      // Steep rising skyward thunderbolt!
      _boltStart.set(origin.x + dx * 0.7 - rx * 0.6 * sweepDir, Math.max(0.25, origin.y - 0.95 * scale), origin.z + dz * 0.7 - rz * 0.6 * sweepDir);
      _boltEnd.set(origin.x + dx * 2.2 + rx * 0.8 * sweepDir, origin.y + 2.35 * scale, origin.z + dz * 2.2 + rz * 0.8 * sweepDir);
      this.spawnSimplexLightningBolt(_boltStart, _boltEnd, {
        colorHex: primaryHex,
        coreHex,
        width: 0.3,
        displacement: 0.85,
        duration: 0.26,
        segments: 12,
        branches: 2,
      });
    } else if (isLungePierce) {
      // Piercing forward horizontal thunder lance!
      _boltStart.set(origin.x + dx * 0.3, origin.y, origin.z + dz * 0.3);
      _boltEnd.set(origin.x + dx * (4.4 * scale), origin.y + 0.15, origin.z + dz * (4.4 * scale));
      this.spawnSimplexLightningBolt(_boltStart, _boltEnd, {
        colorHex: primaryHex,
        coreHex,
        width: 0.32,
        displacement: 0.75,
        duration: 0.25,
        segments: 14,
        branches: 2,
      });
    } else if (isHeavy || isFinisher || style === 'combo_jab_right' || style === 'combo_hook_left') {
      // Forehand (+1): Left-High -> Right-Low; Backhand (-1): Right-Low -> Left-High!
      _boltStart.set(
        origin.x - rx * (2.2 * scale * sweepDir) + dx * 0.9,
        origin.y + (sweepDir > 0 ? 1.05 * scale : -0.75 * scale),
        origin.z - rz * (2.2 * scale * sweepDir) + dz * 0.9
      );
      _boltEnd.set(
        origin.x + rx * (2.4 * scale * sweepDir) + dx * 2.2,
        origin.y + (sweepDir > 0 ? -0.75 * scale : 1.05 * scale),
        origin.z + rz * (2.4 * scale * sweepDir) + dz * 2.2
      );
      this.spawnSimplexLightningBolt(_boltStart, _boltEnd, {
        colorHex: primaryHex,
        coreHex,
        width: isFinisher ? 0.34 : isHeavy ? 0.24 : 0.18,
        displacement: 0.9,
        duration: 0.24,
        segments: 12,
        branches: isFinisher ? 2 : 1,
      });
    }

    // 5. Overhead Meteor Slam / Finisher Thunderclap Ground Lightning Burst & Norse Hex Seal
    if (isFinisher || isOverheadSlam || isLowSweep) {
      _vfxPosA.set(origin.x + dx * 1.8, 0.12, origin.z + dz * 1.8);
      this.spawnShockwave(_vfxPosA, primaryHex, 0.85 * scale, (isOverheadSlam ? 7.2 : 6.2) * scale, 0.38);
      this.spawnShockwave(_vfxPosA, coreHex, 0.65 * scale, (isOverheadSlam ? 5.6 : 4.9) * scale, 0.32);
      if (isOverheadSlam || isFinisher) {
        this.spawn3DLightningArcs(_vfxPosA, 7, coreHex, 1.55 * scale);
        this.spawnPooledSignatureMesh({
          geo: SHARED_HEX_RUNE_GEO,
          x: _vfxPosA.x,
          y: 0.14,
          z: _vfxPosA.z,
          rotX: Math.PI * 0.5,
          startSx: 1.5 * scale,
          endSx: (isOverheadSlam ? 6.0 : 5.2) * scale,
          rz: 6.2,
          colorHex: secondaryHex,
          maxLife: 0.44,
          opacity: 0.94,
          additive: true,
        });
        this.spawnRockDebris(_vfxPosA, isOverheadSlam ? 10 : 8, coreHex, 1.15);
      }
    }
  }

  /**
   * Loki Níðhöggr Triple-Talon Dragon Claw Rend (Forms 2–3 Hybrid & Full Dragon):
   * Three parallel obsidian-violet razor claw slashes + golden-eye shockwaves (100% pooled, 0 GC!).
   * Synchronizes rake orientation with `motionStyle` (L->R forehand, R->L backhand, rising uppercut,
   * overhead vertical twin-claw slam, and X-flurry barrage).
   */
  public spawnNidhoggrClawRend(
    origin: THREE.Vector3,
    yaw: number,
    strikeSide: 1 | -1 | 0,
    opts?: {
      formIndex?: number;
      isHeavy?: boolean;
      isFinisher?: boolean;
      scale?: number;
      motionStyle?: string;
    }
  ): void {
    const formIdx = opts?.formIndex ?? 2;
    const isHeavy = Boolean(opts?.isHeavy);
    const isFinisher = Boolean(opts?.isFinisher);
    const scale = opts?.scale ?? (formIdx >= 3 ? 1.85 : 1.55);
    const style = opts?.motionStyle ?? '';
    const dx = Math.sin(yaw);
    const dz = Math.cos(yaw);
    const rx = Math.cos(yaw);
    const rz = -Math.sin(yaw);

    const isOverheadSlam =
      style === 'combo_apex_smash' ||
      style === 'overhead_cleave' ||
      style === 'ground_slam' ||
      style === 'sky_meteor_drop';
    const isFlurryX =
      style === 'combo_flurry_barrage' || style === 'gatling_storm';
    const isUppercut = style === 'combo_uppercut';
    const sweepDir: 1 | -1 =
      style === 'combo_hook_left'
        ? -1
        : style === 'combo_jab_right'
          ? 1
          : strikeSide < 0
            ? -1
            : 1;
    const baseTilt = isOverheadSlam
      ? Math.PI * 0.5
      : isUppercut
        ? sweepDir * 1.12
        : strikeSide === 0
          ? 0.55
          : sweepDir * 0.48;
    const clawRadius = (isOverheadSlam || isFinisher ? 3.3 : isHeavy ? 2.75 : 2.35) * scale;

    // 3 Parallel Níðhöggr Razor Talons (Obsidian core + Violet-Gold lightning rim)
    for (let talon = -1; talon <= 1; talon++) {
      const yOff = isOverheadSlam ? 0.15 : talon * 0.44 * scale;
      const latOff = (isOverheadSlam ? talon * 0.52 : talon * 0.24 * sweepDir) * scale;
      this.spawnPooledSignatureMesh({
        geo: SHARED_SLASH_TORUS_GEO,
        x: origin.x + dx * 0.9 + rx * latOff,
        y: origin.y + yOff,
        z: origin.z + dz * 0.9 + rz * latOff,
        rotX: Math.PI * 0.5 + (isOverheadSlam ? 0.05 : baseTilt),
        rotY: yaw - sweepDir * 0.5,
        rotZ: isOverheadSlam ? Math.PI * 0.5 : 0,
        startSx: clawRadius * 0.72,
        startSy: clawRadius * 0.72,
        startSz: 0.78 * scale,
        endSx: clawRadius * 1.24,
        endSy: clawRadius * 1.24,
        endSz: 1.05 * scale,
        vx: dx * 15,
        vy: isUppercut ? 7.0 : isOverheadSlam ? -4.5 : 0,
        vz: dz * 15,
        ry: sweepDir * 6.8,
        colorHex: 0x09090b,
        maxLife: 0.26,
        opacity: 0.94,
        additive: false,
      });
      this.spawnPooledSignatureMesh({
        geo: SHARED_SLASH_TORUS_GEO,
        x: origin.x + dx * 1.02 + rx * latOff,
        y: origin.y + yOff + 0.04,
        z: origin.z + dz * 1.02 + rz * latOff,
        rotX: Math.PI * 0.5 + (isOverheadSlam ? 0.05 : baseTilt),
        rotY: yaw - sweepDir * 0.46,
        rotZ: isOverheadSlam ? Math.PI * 0.5 : 0,
        startSx: clawRadius * 0.76,
        startSy: clawRadius * 0.76,
        startSz: 0.64 * scale,
        endSx: clawRadius * 1.32,
        endSy: clawRadius * 1.32,
        endSz: 0.92 * scale,
        vx: dx * 17,
        vy: isUppercut ? 8.2 : isOverheadSlam ? -5.0 : 0,
        vz: dz * 17,
        ry: sweepDir * 7.4,
        colorHex: talon === 0 ? 0xfacc15 : 0x9333ea,
        maxLife: 0.28,
        opacity: 0.95,
        additive: true,
      });
    }

    // Cross-X Second Diagonal Rake on Heavy / Finisher / Flurry / Twin Strikes!
    if (isFinisher || isFlurryX || isOverheadSlam || strikeSide === 0) {
      for (let talon = -1; talon <= 1; talon++) {
        const yOff = talon * 0.44 * scale;
        this.spawnPooledSignatureMesh({
          geo: SHARED_SLASH_TORUS_GEO,
          x: origin.x + dx * 1.05,
          y: origin.y + yOff,
          z: origin.z + dz * 1.05,
          rotX: Math.PI * 0.5 - (isOverheadSlam ? 0.48 : baseTilt),
          rotY: yaw + sweepDir * 0.5,
          startSx: clawRadius * 0.78,
          startSy: clawRadius * 0.78,
          startSz: 0.72 * scale,
          endSx: clawRadius * 1.38,
          endSy: clawRadius * 1.38,
          endSz: 1.05 * scale,
          vx: dx * 18,
          vz: dz * 18,
          ry: -sweepDir * 7.2,
          colorHex: talon === 0 ? 0xfef08a : 0xdc2626,
          maxLife: 0.32,
          opacity: 0.95,
          additive: true,
        });
      }
      // Blazing Golden-Eye Shockwave Ring!
      this.spawnPooledSignatureMesh({
        geo: SHARED_SHOCKWAVE_RING_GEO,
        x: origin.x + dx * 1.75,
        y: isOverheadSlam ? 0.16 : origin.y + 0.15,
        z: origin.z + dz * 1.75,
        rotX: isOverheadSlam ? Math.PI * 0.5 : 0,
        rotY: yaw,
        startSx: 0.85 * scale,
        endSx: (isOverheadSlam ? 4.4 : 3.4) * scale,
        vx: dx * 14,
        vz: dz * 14,
        rz: 11,
        colorHex: 0xfacc15,
        maxLife: 0.34,
        opacity: 0.96,
        additive: true,
      });
    }

    this.trails.spawnSlashRibbon(origin, yaw, {
      colorHex: 0x7e22ce,
      secondaryHex: 0xfacc15,
      radius: clawRadius * 0.95,
      arcAngle: Math.PI * 1.4,
      tilt: baseTilt,
      width: 0.52 * Math.min(1.5, scale),
      duration: 0.28,
    });
    this.spawn3DLightningArcs(origin, isFinisher ? 7 : 4, 0xfacc15, 1.35 * scale);
    this.spawn3DLightningArcs(origin, isFinisher ? 5 : 3, 0x9333ea, 1.25 * scale);
  }

  /**
   * Loki W_U (Form 0: Phóng Búa Lôi Đình Elbaf) & I_neutral (Form 1: Thương Sấm Hoàng Kim Phóng Xuất):
   * High-speed spinning 3D Ragnir Thunder Hammer / Golden-Crimson Lightning Spear hurtling across the
   * arena with spiraling black-crimson & electric-violet Conqueror's Haki trails, exploding into a
   * thunderous Yggdrasil lightning pillar on impact!
   */
  public spawnLokiRagnirHammerThrow(
    origin: THREE.Vector3,
    targetPos: THREE.Vector3,
    accentHex = 0xa855f7,
    secondaryHex = 0xfacc15,
    isSpearMode = false
  ): void {
    const fxGroup = new THREE.Group();
    const disposables: Array<{ dispose: () => void }> = [];

    const ironMat = new THREE.MeshBasicMaterial({
      color: isSpearMode ? 0xfacc15 : 0x1e1b2e,
      transparent: true,
      opacity: 0.98,
    });
    const runeMat = new THREE.MeshBasicMaterial({
      color: accentHex,
      transparent: true,
      opacity: 0.95,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const goldCoreMat = new THREE.MeshBasicMaterial({
      color: secondaryHex,
      transparent: true,
      opacity: 0.96,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const hakiAuraMat = new THREE.MeshBasicMaterial({
      color: 0xdc2626,
      transparent: true,
      opacity: 0.85,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    disposables.push(ironMat, runeMat, goldCoreMat, hakiAuraMat);

    const weaponRoot = new THREE.Group();
    if (isSpearMode) {
      // Golden-Crimson Conqueror's Lightning Spear
      const shaft = new THREE.Mesh(SHARED_BEAM_CYL_GEO, goldCoreMat);
      shaft.rotation.x = Math.PI * 0.5;
      shaft.scale.set(0.18, 5.4, 0.18);
      const tip = new THREE.Mesh(SHARED_SPEAR_CONE_GEO, goldCoreMat);
      tip.position.z = 3.2;
      tip.scale.set(0.58, 0.58, 1.85);
      const guardRing = new THREE.Mesh(SHARED_HEX_RUNE_GEO, runeMat);
      guardRing.position.z = 1.65;
      guardRing.scale.setScalar(1.05);
      const helixA = new THREE.Mesh(SHARED_SHOCKWAVE_RING_GEO, hakiAuraMat);
      helixA.position.z = 0.2;
      helixA.scale.setScalar(0.85);
      const helixB = new THREE.Mesh(SHARED_SHOCKWAVE_RING_GEO, runeMat);
      helixB.position.z = -1.4;
      helixB.scale.setScalar(1.1);
      weaponRoot.add(shaft, tip, guardRing, helixA, helixB);
    } else {
      // Spinning 3D Giant Ragnir Iron Warhammer wrapped in Violet-Gold Lightning
      const handle = new THREE.Mesh(SHARED_BEAM_CYL_GEO, ironMat);
      handle.position.y = -0.75;
      handle.scale.set(0.18, 3.2, 0.18);
      const pommel = new THREE.Mesh(SHARED_STAR_OCTA_GEO, goldCoreMat);
      pommel.position.y = -2.35;
      pommel.scale.setScalar(0.38);
      const headCore = new THREE.Mesh(SHARED_BOX_GEO, ironMat);
      headCore.position.y = 1.05;
      headCore.scale.set(2.35, 1.35, 1.45);
      const headBandL = new THREE.Mesh(SHARED_BOX_GEO, runeMat);
      headBandL.position.set(-1.18, 1.05, 0);
      headBandL.scale.set(0.28, 1.5, 1.6);
      const headBandR = new THREE.Mesh(SHARED_BOX_GEO, runeMat);
      headBandR.position.set(1.18, 1.05, 0);
      headBandR.scale.set(0.28, 1.5, 1.6);
      const runeAura = new THREE.Mesh(SHARED_HEX_RUNE_GEO, goldCoreMat);
      runeAura.position.y = 1.05;
      runeAura.scale.setScalar(1.95);
      const crimsonHalo = new THREE.Mesh(SHARED_SHOCKWAVE_RING_GEO, hakiAuraMat);
      crimsonHalo.position.y = 1.05;
      crimsonHalo.rotation.y = Math.PI * 0.5;
      crimsonHalo.scale.setScalar(2.15);
      weaponRoot.add(handle, pommel, headCore, headBandL, headBandR, runeAura, crimsonHalo);
    }

    const startPos = origin.clone();
    const endPos = new THREE.Vector3(targetPos.x, Math.max(1.2, targetPos.y + 1.35), targetPos.z);
    const flightYaw = Math.atan2(endPos.x - startPos.x, endPos.z - startPos.z);

    const carrier = new THREE.Group();
    carrier.position.copy(startPos);
    carrier.rotation.y = flightYaw;
    carrier.add(weaponRoot);
    fxGroup.add(carrier);

    let trailAccum = 0;
    let impacted = false;

    this.registerCustomFx(
      fxGroup,
      0.86,
      (dt, t) => {
        trailAccum += dt;
        const flightPhase = Math.min(1, t / 0.56);
        if (flightPhase < 1) {
          carrier.position.lerpVectors(startPos, endPos, flightPhase);
          carrier.position.y += Math.sin(flightPhase * Math.PI) * (isSpearMode ? 1.15 : 2.35);
          if (isSpearMode) {
            weaponRoot.rotation.z += dt * 28;
          } else {
            weaponRoot.rotation.x += dt * 24;
          }

          if (trailAccum >= 0.05) {
            trailAccum = 0;
            this.spawnPooledSignatureMesh({
              geo: SHARED_SHOCKWAVE_RING_GEO,
              x: carrier.position.x,
              y: carrier.position.y,
              z: carrier.position.z,
              rotY: flightYaw,
              startSx: 0.72,
              endSx: 2.35,
              rz: 12,
              colorHex: Math.random() > 0.45 ? accentHex : 0xdc2626,
              maxLife: 0.24,
              opacity: 0.88,
              additive: true,
            });
            this.spawn3DLightningArcs(carrier.position, 3, secondaryHex, 1.35);
          }
        } else if (!impacted) {
          impacted = true;
          carrier.visible = false;
          _vfxPosA.set(endPos.x, 0.1, endPos.z);
          this.spawnEnergyPillar(_vfxPosA, accentHex, 2.55, 22, 0.58);
          this.spawnEnergyPillar(_vfxPosA, secondaryHex, 1.35, 24, 0.46);
          this.spawnShockwave(_vfxPosA, accentHex, 1.1, 10.5, 0.44);
          this.spawnShockwave(_vfxPosA, secondaryHex, 0.85, 8.2, 0.36);
          this.spawn3DLightningArcs(endPos, 8, secondaryHex, 1.75);
          this.spawn3DLightningArcs(endPos, 6, 0xdc2626, 1.55);
          this.spawnRockDebris(_vfxPosA, 12, secondaryHex, 1.35);
          _boltStart.set(endPos.x, endPos.y + 15.0, endPos.z);
          this.spawnSimplexLightningBolt(_boltStart, _vfxPosA, {
            colorHex: accentHex,
            coreHex: secondaryHex,
            width: 0.48,
            displacement: 1.45,
            duration: 0.42,
            segments: 16,
            branches: 2,
          });
        }

        const fade = t < 0.6 ? 1 : Math.max(0, 1 - (t - 0.6) / 0.4);
        ironMat.opacity = 0.98 * fade;
        runeMat.opacity = 0.95 * fade;
        goldCoreMat.opacity = 0.96 * fade;
        hakiAuraMat.opacity = 0.85 * fade;
      },
      () => disposables.forEach((d) => d.dispose())
    );
  }

  /**
   * Loki S_U (Xiềng Xích Hải Lâu Thạch Quét Ngang / Bão Xoáy Hắc Lôi Ragnir 360°):
   * Full 360° spinning Seastone-Chain & Black-Lightning Cyclone Vortex orbiting Loki with
   * flying dark iron chain links + electric violet-gold thunder rings!
   */
  public spawnLokiThunderVortex(
    centerPos: THREE.Vector3,
    radius = 9.5,
    accentHex = 0xa855f7,
    secondaryHex = 0xfacc15,
    includeChains = true
  ): void {
    const fxGroup = new THREE.Group();
    fxGroup.position.set(centerPos.x, centerPos.y, centerPos.z);
    const disposables: Array<{ dispose: () => void }> = [];

    const ringPrimaryMat = new THREE.MeshBasicMaterial({
      color: accentHex,
      transparent: true,
      opacity: 0.9,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const ringGoldMat = new THREE.MeshBasicMaterial({
      color: secondaryHex,
      transparent: true,
      opacity: 0.94,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const darkBoltMat = new THREE.MeshBasicMaterial({
      color: 0x09090b,
      transparent: true,
      opacity: 0.92,
    });
    const chainIronMat = new THREE.MeshBasicMaterial({
      color: 0x27272a,
      transparent: true,
      opacity: 0.96,
    });
    disposables.push(ringPrimaryMat, ringGoldMat, darkBoltMat, chainIronMat);

    // 3 Stacked Spinning Electric Violet-Gold Thunder Rings
    const rings: THREE.Mesh[] = [];
    const baseRingR = Math.max(3.6, radius * 0.52);
    for (let i = 0; i < 3; i++) {
      const mat = i === 1 ? ringGoldMat : ringPrimaryMat;
      const rMesh = new THREE.Mesh(
        i === 1 ? SHARED_THIN_TORUS_GEO : SHARED_SHOCKWAVE_RING_GEO,
        mat
      );
      rMesh.rotation.x = Math.PI * 0.5 + (i - 1) * 0.14;
      rMesh.position.y = 1.1 + i * 1.45;
      rMesh.scale.setScalar(baseRingR * (0.75 + i * 0.22));
      fxGroup.add(rMesh);
      rings.push(rMesh);
    }

    // Ground Norse Hex Rune
    const hexSeal = new THREE.Mesh(SHARED_HEX_RUNE_GEO, ringGoldMat);
    hexSeal.rotation.x = Math.PI * 0.5;
    hexSeal.position.y = 0.14;
    hexSeal.scale.setScalar(baseRingR * 0.9);
    fxGroup.add(hexSeal);

    // Counter-Orbiting Seastone Iron Chain Rings (12 heavy chain links whipping 360°!)
    const chainGroupA = new THREE.Group();
    const chainGroupB = new THREE.Group();
    if (includeChains) {
      const linkCount = 12;
      for (let i = 0; i < linkCount; i++) {
        const ang = (i / linkCount) * Math.PI * 2;
        const linkA = new THREE.Mesh(SHARED_CHAIN_LINK_GEO, chainIronMat);
        linkA.position.set(
          Math.cos(ang) * baseRingR * 0.88,
          1.75 + Math.sin(ang * 2) * 0.55,
          Math.sin(ang) * baseRingR * 0.88
        );
        linkA.rotation.set(i % 2 === 0 ? 0.35 : 1.55, -ang, 0.25);
        linkA.scale.setScalar(1.05);
        chainGroupA.add(linkA);

        const linkB = new THREE.Mesh(
          SHARED_CHAIN_LINK_GEO,
          i % 3 === 0 ? ringPrimaryMat : darkBoltMat
        );
        linkB.position.set(
          Math.cos(ang) * baseRingR * 1.12,
          3.15 + Math.cos(ang * 2) * 0.65,
          Math.sin(ang) * baseRingR * 1.12
        );
        linkB.rotation.set(i % 2 === 0 ? 1.45 : 0.3, ang, -0.35);
        linkB.scale.setScalar(0.95);
        chainGroupB.add(linkB);
      }
      fxGroup.add(chainGroupA, chainGroupB);
    }

    this.spawnShockwave(centerPos, accentHex, 1.2, radius * 1.25, 0.48);
    this.spawnShockwave(centerPos, secondaryHex, 0.9, radius * 1.0, 0.4);
    this.spawn3DLightningArcs(centerPos, 8, secondaryHex, 1.7);
    this.spawn3DLightningArcs(centerPos, 8, accentHex, 1.65);

    let boltTimer = 0;
    let boltIdx = 0;

    this.registerCustomFx(
      fxGroup,
      0.88,
      (dt, t) => {
        boltTimer += dt;
        const expand = 0.55 + Math.min(1, t * 2.1) * 0.85;
        rings[0].rotation.z += dt * 11.5;
        rings[1].rotation.z -= dt * 14.5;
        rings[2].rotation.z += dt * 12.5;
        for (let i = 0; i < 3; i++) {
          rings[i].scale.setScalar(baseRingR * (0.72 + i * 0.2) * expand);
        }
        hexSeal.rotation.z -= dt * 7.5;
        hexSeal.scale.setScalar(baseRingR * expand);

        if (includeChains) {
          chainGroupA.rotation.y += dt * 13.5;
          chainGroupB.rotation.y -= dt * 11.0;
          chainGroupA.scale.setScalar(expand);
          chainGroupB.scale.setScalar(expand);
        }

        if (boltTimer >= 0.14 && t < 0.72) {
          boltTimer = 0;
          const a = (boltIdx++ * 2.1) % (Math.PI * 2);
          const orbitR = baseRingR * expand * 0.95;
          _boltStart.set(
            centerPos.x + Math.cos(a) * orbitR,
            centerPos.y + 0.4,
            centerPos.z + Math.sin(a) * orbitR
          );
          _boltEnd.set(
            centerPos.x + Math.cos(a + 1.45) * orbitR,
            centerPos.y + 4.8,
            centerPos.z + Math.sin(a + 1.45) * orbitR
          );
          this.spawnSimplexLightningBolt(_boltStart, _boltEnd, {
            colorHex: boltIdx % 2 === 0 ? accentHex : 0xdc2626,
            coreHex: secondaryHex,
            width: 0.3,
            displacement: 1.05,
            duration: 0.22,
            segments: 12,
            branches: 1,
          });
        }

        const fade = t < 0.58 ? 1 : Math.max(0, 1 - (t - 0.58) / 0.42);
        ringPrimaryMat.opacity = 0.9 * fade;
        ringGoldMat.opacity = 0.94 * fade;
        darkBoltMat.opacity = 0.92 * fade;
        chainIronMat.opacity = 0.96 * fade;
      },
      () => disposables.forEach((d) => d.dispose())
    );
  }

  /**
   * Loki W_I / S_I / Form 0–1 O_ult (Minh Giới Elbaf: Đập Vỡ Cây Thế Giới / Thiên Phạt Sấm Sét Yggdrasil!):
   * Radial Elbaf Yggdrasil Earth-Shatter Cracks + 5 cascading sky-to-ground lightning pillars
   * (or Colossal Sky-Splitting Mega-Thunder Pillar + 8 outer orbiting Conqueror's Haki bolts +
   * dual expanding ground seismic shockwaves + floating shattered rock shards for Ultimate!).
   */
  public spawnLokiYggdrasilSlam(
    impactPos: THREE.Vector3,
    radius = 11.0,
    accentHex = 0xa855f7,
    secondaryHex = 0xfacc15,
    isUltimate = false
  ): void {
    const fxGroup = new THREE.Group();
    const floorY = Math.max(0.08, impactPos.y);
    fxGroup.position.set(impactPos.x, floorY, impactPos.z);
    const disposables: Array<{ dispose: () => void }> = [];

    const crackGlowMat = new THREE.MeshBasicMaterial({
      color: accentHex,
      transparent: true,
      opacity: 0.92,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const crackCoreMat = new THREE.MeshBasicMaterial({
      color: secondaryHex,
      transparent: true,
      opacity: 0.96,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const darkRockMat = new THREE.MeshBasicMaterial({
      color: 0x18181b,
      transparent: true,
      opacity: 0.95,
    });
    const pillarOuterMat = new THREE.MeshBasicMaterial({
      color: isUltimate ? 0xdc2626 : accentHex,
      transparent: true,
      opacity: 0.88,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    disposables.push(crackGlowMat, crackCoreMat, darkRockMat, pillarOuterMat);

    // 1. Radial Elbaf Yggdrasil Earth-Shatter Cracks (6 for skill, 8 for Ultimate!)
    const crackCount = isUltimate ? 8 : 6;
    const cracks: THREE.Mesh[] = [];
    const rockSlabs: THREE.Mesh[] = [];
    for (let i = 0; i < crackCount; i++) {
      const ang = (i / crackCount) * Math.PI * 2 + 0.18;
      const crackLen = radius * (isUltimate ? 1.15 : 0.96);

      const crackMesh = new THREE.Mesh(SHARED_SHATTER_PLANE_GEO, i % 2 === 0 ? crackGlowMat : crackCoreMat);
      crackMesh.rotation.order = 'YXZ';
      crackMesh.rotation.y = ang;
      crackMesh.rotation.x = -Math.PI * 0.5;
      crackMesh.position.set(Math.sin(ang) * crackLen * 0.48, 0.06, Math.cos(ang) * crackLen * 0.48);
      crackMesh.scale.set(isUltimate ? 1.35 : 0.92, crackLen, 1);
      fxGroup.add(crackMesh);
      cracks.push(crackMesh);

      // Upturned shattered Elbaf rock slabs bordering the fissures
      const slab = new THREE.Mesh(SHARED_BOX_GEO, darkRockMat);
      const slabDist = radius * (0.36 + (i % 3) * 0.18);
      slab.position.set(Math.sin(ang + 0.18) * slabDist, 0.45, Math.cos(ang + 0.18) * slabDist);
      slab.rotation.set(0.35 + (i % 2) * 0.25, ang, -0.25);
      slab.scale.set(0.95, isUltimate ? 1.85 : 1.25, 1.35);
      fxGroup.add(slab);
      rockSlabs.push(slab);
    }

    // 2. Norse Hex Sky & Ground Seals
    const groundSeal = new THREE.Mesh(SHARED_HEX_RUNE_GEO, crackCoreMat);
    groundSeal.rotation.x = Math.PI * 0.5;
    groundSeal.position.y = 0.12;
    groundSeal.scale.setScalar(radius * 0.65);
    const skySeal = new THREE.Mesh(SHARED_HEX_RUNE_GEO, crackGlowMat);
    skySeal.rotation.x = Math.PI * 0.5;
    skySeal.position.y = isUltimate ? 19.5 : 14.0;
    skySeal.scale.setScalar(radius * (isUltimate ? 0.95 : 0.7));
    fxGroup.add(groundSeal, skySeal);

    // 3. Central Colossal Yggdrasil Thunder Pillar
    const megaHeight = isUltimate ? 32 : 22;
    const megaPillar = new THREE.Mesh(SHARED_TAPER_CYL_GEO, pillarOuterMat);
    megaPillar.position.y = megaHeight * 0.5;
    megaPillar.scale.set(isUltimate ? 2.45 : 1.35, megaHeight, isUltimate ? 2.45 : 1.35);
    const darkBoltCore = new THREE.Mesh(SHARED_TAPER_CYL_GEO, darkRockMat);
    darkBoltCore.position.y = megaHeight * 0.5;
    darkBoltCore.scale.set(isUltimate ? 1.05 : 0.58, megaHeight, isUltimate ? 1.05 : 0.58);
    fxGroup.add(megaPillar, darkBoltCore);

    // 4. Dual Expanding Ground Seismic Shockwaves + Floating Rock Debris
    this.spawnShockwave(impactPos, accentHex, 1.4, radius * 1.48, isUltimate ? 0.62 : 0.46);
    this.spawnShockwave(impactPos, secondaryHex, 1.05, radius * 1.18, isUltimate ? 0.52 : 0.38);
    if (isUltimate) {
      this.spawnEnergyPillar(impactPos, accentHex, 4.4, 34, 0.95);
      this.spawnEnergyPillar(impactPos, secondaryHex, 2.2, 36, 0.8);
      this.spawnPlasmaDome(impactPos, 0xdc2626, secondaryHex, 1.3, radius * 0.95, 0.65);
    } else {
      this.spawnEnergyPillar(impactPos, accentHex, 2.6, 22, 0.65);
    }
    this.spawnRockDebris(impactPos, isUltimate ? 22 : 12, secondaryHex, isUltimate ? 1.85 : 1.3);
    this.spawn3DLightningArcs(impactPos, isUltimate ? 14 : 9, secondaryHex, isUltimate ? 2.15 : 1.65);
    this.spawn3DLightningArcs(impactPos, isUltimate ? 12 : 7, 0xdc2626, isUltimate ? 2.0 : 1.5);

    // Immediate Center Sky-to-Ground Bolt
    _boltStart.set(impactPos.x, floorY + (isUltimate ? 24 : 17), impactPos.z);
    _boltEnd.set(impactPos.x, floorY + 0.15, impactPos.z);
    this.spawnSimplexLightningBolt(_boltStart, _boltEnd, {
      colorHex: isUltimate ? 0xdc2626 : accentHex,
      coreHex: secondaryHex,
      width: isUltimate ? 0.65 : 0.46,
      displacement: isUltimate ? 1.75 : 1.35,
      duration: isUltimate ? 0.56 : 0.44,
      segments: 18,
      branches: 2,
    });

    // 5. Staggered Cascading Outer Pillars (5 for Skill, 8 Orbiting Conqueror's Haki Bolts for Ultimate!)
    const totalOuterBolts = isUltimate ? 8 : 5;
    let firedBolts = 0;

    this.registerCustomFx(
      fxGroup,
      isUltimate ? 1.12 : 0.88,
      (dt, t) => {
        const crackExpand = Math.min(1, t / 0.18);
        for (let i = 0; i < cracks.length; i++) {
          const crackLen = radius * (isUltimate ? 1.15 : 0.96) * crackExpand;
          cracks[i].scale.set((isUltimate ? 1.35 : 0.92) * (0.65 + 0.35 * crackExpand), crackLen, 1);
        }
        // Floating shattered rock shards rising & trembling on Ultimate / Slam!
        for (let i = 0; i < rockSlabs.length; i++) {
          rockSlabs[i].position.y += dt * (isUltimate ? 3.2 : 1.45) * (1 - t);
          rockSlabs[i].rotation.x += dt * (i % 2 === 0 ? 1.8 : -1.6);
        }

        groundSeal.rotation.z += dt * 5.2;
        skySeal.rotation.z -= dt * 5.8;
        const pulse = Math.sin(Math.min(1, t * 2.0) * Math.PI);
        const wBase = isUltimate ? 2.2 : 1.25;
        megaPillar.scale.set(wBase * (0.45 + pulse * 0.85), megaHeight, wBase * (0.45 + pulse * 0.85));
        darkBoltCore.scale.set(wBase * (0.2 + pulse * 0.38), megaHeight, wBase * (0.2 + pulse * 0.38));

        // Cascade outer sky-to-ground lightning pillars smoothly over t = 0.05..0.55!
        const targetFired = Math.min(totalOuterBolts, Math.floor((t / 0.52) * totalOuterBolts) + 1);
        while (firedBolts < targetFired) {
          const idx = firedBolts++;
          const ang = (idx / totalOuterBolts) * Math.PI * 2 + (isUltimate ? t * 2.5 : 0.35);
          const ringDist = radius * (isUltimate ? 0.68 : 0.56);
          const bx = impactPos.x + Math.cos(ang) * ringDist;
          const bz = impactPos.z + Math.sin(ang) * ringDist;
          _boltStart.set(bx, floorY + (isUltimate ? 22 : 16), bz);
          _boltEnd.set(bx, floorY + 0.1, bz);
          this.spawnSimplexLightningBolt(_boltStart, _boltEnd, {
            colorHex: idx % 2 === 0 ? accentHex : 0xdc2626,
            coreHex: secondaryHex,
            width: isUltimate ? 0.44 : 0.34,
            displacement: 1.25,
            duration: 0.38,
            segments: 16,
            branches: 1,
          });
          this.spawnEnergyPillar(_boltEnd, idx % 2 === 0 ? accentHex : 0xdc2626, isUltimate ? 1.85 : 1.35, isUltimate ? 24 : 17, 0.45);
          this.spawnShockwave(_boltEnd, secondaryHex, 0.55, isUltimate ? 5.6 : 4.2, 0.32);
        }

        const fade = t < 0.58 ? 1 : Math.max(0, 1 - (t - 0.58) / 0.42);
        crackGlowMat.opacity = 0.92 * fade;
        crackCoreMat.opacity = 0.96 * fade;
        darkRockMat.opacity = 0.95 * fade;
        pillarOuterMat.opacity = 0.88 * fade;
      },
      () => disposables.forEach((d) => d.dispose())
    );
  }

  /**
   * Loki Form 2 (Níðhöggr Hybrid): Dual Wing-Flap Dash + Giant Crimson-Gold Níðhöggr Claw X-Slashes
   * & Golden-Eye Black-Lightning Eruptions!
   */
  public spawnNidhoggrClawStorm(
    origin: THREE.Vector3,
    targetPos: THREE.Vector3,
    yaw: number,
    accentHex = 0xa855f7,
    secondaryHex = 0xfacc15
  ): void {
    const fxGroup = new THREE.Group();
    const disposables: Array<{ dispose: () => void }> = [];

    const wingObsidianMat = new THREE.MeshBasicMaterial({
      color: 0x09090b,
      transparent: true,
      opacity: 0.94,
    });
    const wingVioletMat = new THREE.MeshBasicMaterial({
      color: accentHex,
      transparent: true,
      opacity: 0.88,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const goldEyeMat = new THREE.MeshBasicMaterial({
      color: secondaryHex,
      transparent: true,
      opacity: 0.96,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    disposables.push(wingObsidianMat, wingVioletMat, goldEyeMat);

    // Sweeping Dual Bat-Wing Shock Arcs flanking Loki on takeoff/dash
    const wingGroup = new THREE.Group();
    wingGroup.position.set(origin.x, origin.y + 2.6, origin.z);
    wingGroup.rotation.y = yaw;
    const leftWingArc = new THREE.Mesh(SHARED_SLASH_TORUS_GEO, wingObsidianMat);
    leftWingArc.position.set(-2.2, 0.5, 0);
    leftWingArc.rotation.set(0.25, 0.4, 0.72);
    leftWingArc.scale.set(3.4, 2.6, 1.3);
    const rightWingArc = new THREE.Mesh(SHARED_SLASH_TORUS_GEO, wingObsidianMat);
    rightWingArc.position.set(2.2, 0.5, 0);
    rightWingArc.rotation.set(0.25, -0.4 + Math.PI, -0.72);
    rightWingArc.scale.set(3.4, 2.6, 1.3);
    const leftWingRim = new THREE.Mesh(SHARED_SLASH_TORUS_GEO, wingVioletMat);
    leftWingRim.position.copy(leftWingArc.position);
    leftWingRim.rotation.copy(leftWingArc.rotation);
    leftWingRim.scale.set(3.7, 2.85, 1.1);
    const rightWingRim = new THREE.Mesh(SHARED_SLASH_TORUS_GEO, wingVioletMat);
    rightWingRim.position.copy(rightWingArc.position);
    rightWingRim.rotation.copy(rightWingArc.rotation);
    rightWingRim.scale.set(3.7, 2.85, 1.1);
    wingGroup.add(leftWingArc, rightWingArc, leftWingRim, rightWingRim);
    fxGroup.add(wingGroup);

    // Giant X-Slash Claw Eruption centered on targetPos
    const impactCenter = new THREE.Vector3(targetPos.x, Math.max(2.1, targetPos.y + 2.0), targetPos.z);
    this.spawnNidhoggrClawRend(impactCenter, yaw, 0, {
      formIndex: 2,
      isHeavy: true,
      isFinisher: true,
      scale: 2.15,
    });
    this.spawnPlasmaDome(impactCenter, 0x09090b, secondaryHex, 1.1, 7.6, 0.48);
    this.spawnShockwave(targetPos, secondaryHex, 1.0, 11.2, 0.45);
    this.spawnShockwave(targetPos, 0xdc2626, 0.85, 9.4, 0.38);

    // Golden-Eye Halo flaring overhead at target
    const eyeHalo = new THREE.Mesh(SHARED_SHOCKWAVE_RING_GEO, goldEyeMat);
    eyeHalo.position.set(targetPos.x, targetPos.y + 2.4, targetPos.z);
    eyeHalo.rotation.y = yaw;
    eyeHalo.scale.setScalar(2.4);
    fxGroup.add(eyeHalo);

    // Twin Black-Lightning Bolts converging onto target
    for (let s = -1; s <= 1; s += 2) {
      const rx = Math.cos(yaw);
      const rz = -Math.sin(yaw);
      _boltStart.set(origin.x + rx * s * 3.2, origin.y + 4.4, origin.z + rz * s * 3.2);
      this.spawnSimplexLightningBolt(_boltStart, impactCenter, {
        colorHex: 0xdc2626,
        coreHex: secondaryHex,
        width: 0.38,
        displacement: 1.2,
        duration: 0.34,
        segments: 14,
        branches: 2,
      });
    }

    this.registerCustomFx(
      fxGroup,
      0.72,
      (dt, t) => {
        const wingSweep = Math.min(1, t * 2.8);
        leftWingArc.rotation.y = 0.4 + wingSweep * 0.95;
        leftWingRim.rotation.y = leftWingArc.rotation.y;
        rightWingArc.rotation.y = Math.PI - 0.4 - wingSweep * 0.95;
        rightWingRim.rotation.y = rightWingArc.rotation.y;
        eyeHalo.scale.setScalar(2.4 + t * 6.8);
        eyeHalo.rotation.z += dt * 9.5;

        const fade = t < 0.52 ? 1 : Math.max(0, 1 - (t - 0.52) / 0.48);
        wingObsidianMat.opacity = 0.94 * fade;
        wingVioletMat.opacity = 0.88 * fade;
        goldEyeMat.opacity = 0.96 * fade;
      },
      () => disposables.forEach((d) => d.dispose())
    );
  }

  /**
   * Loki Form 3 (Full Winged Black Dragon Níðhöggr) I_neutral & O_ult:
   * Colossal Níðhöggr Abyssal Black-Flame & Golden-Lightning Sky Breath Beam —
   * Dark obsidian-violet core + roaring golden-amber flame helix + jagged black Conqueror's
   * lightning arcs sweeping across the arena!
   */
  public spawnNidhoggrRagnarokBreath(
    origin: THREE.Vector3,
    targetPos: THREE.Vector3,
    yaw: number,
    isUltimate = false
  ): void {
    const fxGroup = new THREE.Group();
    const disposables: Array<{ dispose: () => void }> = [];

    const beamLength = isUltimate ? 34.0 : 23.0;
    const coreRadius = isUltimate ? 1.55 : 0.96;
    const outerRadius = isUltimate ? 2.85 : 1.82;

    const abyssCoreMat = new THREE.MeshBasicMaterial({
      color: 0x09090b,
      transparent: true,
      opacity: 0.97,
    });
    const violetSheathMat = new THREE.MeshBasicMaterial({
      color: 0x7e22ce,
      transparent: true,
      opacity: 0.82,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const goldenFlameMat = new THREE.MeshBasicMaterial({
      color: 0xfacc15,
      transparent: true,
      opacity: 0.94,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const crimsonArcMat = new THREE.MeshBasicMaterial({
      color: 0xdc2626,
      transparent: true,
      opacity: 0.9,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    disposables.push(abyssCoreMat, violetSheathMat, goldenFlameMat, crimsonArcMat);

    // Orient beam carrier from dragon jaw origin toward targetPos
    const aimVec = _tmpDir.copy(targetPos).sub(origin);
    if (aimVec.lengthSq() < 0.04) {
      aimVec.set(Math.sin(yaw), -0.1, Math.cos(yaw));
    } else {
      aimVec.y = Math.max(-0.55, Math.min(0.25, aimVec.y / Math.max(4, Math.hypot(aimVec.x, aimVec.z))));
      aimVec.normalize();
    }
    const beamDir = aimVec.clone();

    const beamCarrier = new THREE.Group();
    beamCarrier.position.copy(origin);
    beamCarrier.lookAt(
      origin.x + beamDir.x * 10,
      origin.y + beamDir.y * 10,
      origin.z + beamDir.z * 10
    );

    // 1. Dark Obsidian-Violet Abyssal Core Cylinder (+Z aligned via rotation.x = PI/2)
    const abyssCore = new THREE.Mesh(SHARED_BEAM_CYL_GEO, abyssCoreMat);
    abyssCore.rotation.x = Math.PI * 0.5;
    abyssCore.position.z = beamLength * 0.5;
    abyssCore.scale.set(coreRadius, beamLength, coreRadius);

    const violetSheath = new THREE.Mesh(SHARED_BEAM_CYL_GEO, violetSheathMat);
    violetSheath.rotation.x = Math.PI * 0.5;
    violetSheath.position.z = beamLength * 0.5;
    violetSheath.scale.set(outerRadius, beamLength, outerRadius);

    // Muzzle Dragon-Roar Rings
    const muzzleOuter = new THREE.Mesh(SHARED_HEX_RUNE_GEO, goldenFlameMat);
    muzzleOuter.position.z = 0.8;
    muzzleOuter.scale.setScalar(outerRadius * 1.45);
    const muzzleInner = new THREE.Mesh(SHARED_SHOCKWAVE_RING_GEO, crimsonArcMat);
    muzzleInner.position.z = 1.6;
    muzzleInner.scale.setScalar(outerRadius * 1.15);

    beamCarrier.add(abyssCore, violetSheath, muzzleOuter, muzzleInner);

    // 2. Roaring Golden-Amber Flame Helix & Pulsing Rings spiraling down the beam!
    const helixNodes: THREE.Mesh[] = [];
    const helixCount = isUltimate ? 16 : 12;
    for (let i = 0; i < helixCount; i++) {
      const node = new THREE.Mesh(
        i % 2 === 0 ? SHARED_SPHERE_GEO : SHARED_SHOCKWAVE_RING_GEO,
        i % 3 === 0 ? crimsonArcMat : goldenFlameMat
      );
      const frac = i / helixCount;
      const zPos = 1.5 + frac * (beamLength - 2.0);
      const ang = frac * Math.PI * 6;
      const rOff = outerRadius * (i % 2 === 0 ? 1.08 : 0.92);
      node.position.set(Math.cos(ang) * rOff, Math.sin(ang) * rOff, zPos);
      const s = i % 2 === 0 ? coreRadius * 0.82 : outerRadius * 1.12;
      node.scale.setScalar(s);
      beamCarrier.add(node);
      helixNodes.push(node);
    }

    fxGroup.add(beamCarrier);

    // Immediate Roar Blast at origin & impact target
    this.spawnShockwave(origin, 0xfacc15, 1.0, outerRadius * 2.8, 0.42, Math.PI * 0.5);
    this.spawnShockwave(targetPos, 0x7e22ce, 1.2, isUltimate ? 16.0 : 10.5, 0.52);
    this.spawnShockwave(targetPos, 0xfacc15, 0.95, isUltimate ? 13.5 : 8.5, 0.44);
    this.spawnElementalSkillBurst(targetPos, 'dark', isUltimate ? 1.85 : 1.35);

    let boltAccum = 0;
    let boltStep = 0;

    this.registerCustomFx(
      fxGroup,
      isUltimate ? 1.08 : 0.82,
      (dt, t) => {
        boltAccum += dt;
        const grow = Math.min(1, t / 0.14);
        const pulse = 0.88 + Math.sin(t * 42) * 0.14;
        const curLen = beamLength * grow;

        abyssCore.position.z = curLen * 0.5;
        abyssCore.scale.set(coreRadius * pulse, curLen, coreRadius * pulse);
        violetSheath.position.z = curLen * 0.5;
        violetSheath.scale.set(outerRadius * pulse, curLen, outerRadius * pulse);

        muzzleOuter.rotation.z += dt * 10.5;
        muzzleInner.rotation.z -= dt * 13.0;

        // Scroll & rotate the roaring golden-amber flame helix forward along the breath beam!
        for (let i = 0; i < helixNodes.length; i++) {
          const n = helixNodes[i];
          const frac = ((i / helixCount) + t * 2.4) % 1;
          const zPos = 1.2 + frac * Math.max(2.0, curLen - 1.4);
          const ang = frac * Math.PI * 7 + t * 14.0;
          const rOff = outerRadius * (i % 2 === 0 ? 1.12 : 0.86);
          n.position.set(Math.cos(ang) * rOff, Math.sin(ang) * rOff, zPos);
          n.rotation.z += dt * 12;
        }

        // Crackling Black-Gold Conqueror's Lightning Arcs whipping down the beam
        if (boltAccum >= 0.1 && t < 0.78) {
          boltAccum = 0;
          const segStartDist = 2.0 + ((boltStep % 3) * 0.24) * curLen;
          const segEndDist = Math.min(curLen, segStartDist + curLen * 0.42);
          boltStep++;
          _boltStart.copy(origin).addScaledVector(beamDir, segStartDist);
          _boltEnd.copy(origin).addScaledVector(beamDir, segEndDist);
          this.spawnSimplexLightningBolt(_boltStart, _boltEnd, {
            colorHex: boltStep % 2 === 0 ? 0xfacc15 : 0xdc2626,
            coreHex: 0x09090b,
            width: isUltimate ? 0.46 : 0.32,
            displacement: isUltimate ? 1.85 : 1.25,
            duration: 0.22,
            segments: 14,
            branches: isUltimate ? 2 : 1,
          });
          this.spawn3DLightningArcs(_boltEnd, isUltimate ? 5 : 3, 0xfacc15, isUltimate ? 1.75 : 1.35);
        }

        const fade = t < 0.62 ? 1 : Math.max(0, 1 - (t - 0.62) / 0.38);
        abyssCoreMat.opacity = 0.97 * fade;
        violetSheathMat.opacity = 0.82 * fade;
        goldenFlameMat.opacity = 0.94 * fade;
        crimsonArcMat.opacity = 0.9 * fade;
      },
      () => disposables.forEach((d) => d.dispose())
    );
  }

  /**
   * Doflamingo Birdcage / 16 Holy Bullets: 16 taut razor Haki-tipped string lances converging
   * from an overhead dome onto the target!
   */
  public spawnBirdcageThreadStorm(
    targetPos: THREE.Vector3,
    accentHex = 0xec4899,
    secondaryHex = 0xf9a8d4
  ): void {
    const fxGroup = new THREE.Group();
    const disposables: Array<{ dispose: () => void }> = [];
    const threadMat = new THREE.MeshBasicMaterial({
      color: secondaryHex,
      transparent: true,
      opacity: 0.92,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const hakiTipMat = new THREE.MeshBasicMaterial({
      color: accentHex,
      transparent: true,
      opacity: 0.96,
    });
    disposables.push(threadMat, hakiTipMat);

    const cx = targetPos.x;
    const cy = targetPos.y + 1.5;
    const cz = targetPos.z;
    for (let i = 0; i < 16; i++) {
      const ang = (i / 16) * Math.PI * 2;
      _vfxPosA.set(
        cx + Math.cos(ang) * 5.2,
        cy + 4.8 + (i % 2) * 1.4,
        cz + Math.sin(ang) * 5.2
      );
      _vfxPosB.set(cx - _vfxPosA.x, cy - _vfxPosA.y, cz - _vfxPosA.z);
      const len = Math.max(1, _vfxPosB.length());
      _vfxPosC.set((_vfxPosA.x + cx) * 0.5, (_vfxPosA.y + cy) * 0.5, (_vfxPosA.z + cz) * 0.5);
      _vfxPosB.normalize();
      _vfxQuat.setFromUnitVectors(_vfxUpAxis, _vfxPosB);
      const strand = new THREE.Mesh(SHARED_TAPER_CYL_GEO, threadMat);
      strand.position.copy(_vfxPosC);
      strand.quaternion.copy(_vfxQuat);
      strand.scale.set(0.055, len, 0.055);
      const tip = new THREE.Mesh(SHARED_SPIKE_CONE_GEO, hakiTipMat);
      tip.position.set(cx, cy, cz);
      tip.quaternion.copy(_vfxQuat);
      tip.scale.set(0.12, 0.95, 0.12);
      fxGroup.add(strand, tip);
    }

    this.spawnHundredSlashFreeze(targetPos, accentHex);
    this.spawnShockwave(targetPos, accentHex, 0.85, 8.2, 0.42);

    this.registerCustomFx(
      fxGroup,
      0.72,
      (dt, t) => {
        fxGroup.rotation.y += dt * 2.2;
        const fade = t < 0.62 ? 1 : Math.max(0, 1 - (t - 0.62) / 0.38);
        threadMat.opacity = 0.92 * fade;
        hakiTipMat.opacity = 0.96 * fade;
      },
      () => disposables.forEach((d) => d.dispose())
    );
  }

  /**
   * Sanji Ifrit Jambe Hell Spiral: Cobalt-blue & golden double-helix plasma tornado!
   */
  public spawnIfritPlasmaHelix(
    origin: THREE.Vector3,
    targetPos: THREE.Vector3,
    accentHex = 0x38bdf8,
    secondaryHex = 0xfacc15
  ): void {
    const center = origin.distanceTo(targetPos) < 9 ? targetPos : origin;
    this.spawnEnergyPillar(center, accentHex, 2.5, 17, 0.58);
    this.spawnLightningCage(center, accentHex);
    this.spawn3DLightningArcs(center, 8, secondaryHex, 1.3);
    this.spawnShockwave(center, accentHex, 0.9, 8.6, 0.44);
    this.spawnElementalSkillBurst(center, 'lightning', 1.25);
  }

  /**
   * Marco Immortal Phoenix Blue Nova: Twin sweeping cyan-gold phoenix flame wing arcs!
   */
  public spawnPhoenixWingNova(
    origin: THREE.Vector3,
    yaw: number,
    accentHex = 0x06b6d4,
    secondaryHex = 0xfbbf24
  ): void {
    _vfxPosC.set(origin.x, origin.y + 1.85, origin.z);
    this.spawnSlashArc3D(_vfxPosC, yaw + 0.52, accentHex, 2.75, 0.62);
    this.spawnSlashArc3D(_vfxPosC, yaw - 0.52, accentHex, 2.75, -0.62);
    this.spawnSlashArc3D(_vfxPosC, yaw, secondaryHex, 2.15, 0.08);
    this.spawnShockwave(origin, accentHex, 1.1, 9.4, 0.48);
    this.spawnShockwave(origin, secondaryHex, 0.7, 6.8, 0.38);
    this.spawnFireExplosion(origin, accentHex, 1.25);
  }

  /**
   * Rokushiki Rankyaku Tempest: 3 razor-sharp supersonic cyan-white air-scythe crescents!
   */
  public spawnRankyakuTempest(
    origin: THREE.Vector3,
    yaw: number,
    accentHex = 0x38bdf8,
    secondaryHex = 0xe0f2fe
  ): void {
    const dx = Math.sin(yaw);
    const dz = Math.cos(yaw);
    for (let i = 0; i < 3; i++) {
      _vfxPosC.set(
        origin.x + dx * (1.2 + i * 2.1),
        origin.y + 1.45 + (i - 1) * 0.25,
        origin.z + dz * (1.2 + i * 2.1)
      );
      this.spawnSlashArc3D(
        _vfxPosC,
        yaw,
        i === 1 ? secondaryHex : accentHex,
        2.1 + i * 0.35,
        (i - 1) * 0.48
      );
    }
    _vfxPosC.set(origin.x, origin.y + 1.4, origin.z);
    this.spawnSonicCone(_vfxPosC, yaw, accentHex, 1.85, 24);
    this.spawnShockwave(origin, accentHex, 0.85, 7.2, 0.36);
  }

  /**
   * Rokushiki Shigan Crimson Blitz: Soru vanish burst + pinpoint crimson-gold Shigan lances!
   */
  public spawnShiganCrimsonBlitz(
    origin: THREE.Vector3,
    targetPos: THREE.Vector3,
    yaw: number,
    accentHex = 0xfb7185,
    secondaryHex = 0xfef08a
  ): void {
    this.spawnSoruVanishBurst(origin, accentHex);
    const mx = THREE.MathUtils.lerp(origin.x, targetPos.x, 0.55);
    const my = THREE.MathUtils.lerp(origin.y, targetPos.y, 0.55) + 1.55;
    const mz = THREE.MathUtils.lerp(origin.z, targetPos.z, 0.55);
    for (let i = 0; i < 9; i++) {
      this.spawnPooledSignatureMesh({
        geo: SHARED_SPEAR_CONE_GEO,
        x: mx + Math.sin(i * 1.9) * 0.95,
        y: my + Math.cos(i * 2.3) * 0.72,
        z: mz + Math.cos(i * 1.4) * 0.95,
        rotY: yaw + ((i % 3) - 1) * 0.08,
        startSx: 0.14,
        startSy: 0.14,
        startSz: 2.2,
        endSx: 0.08,
        endSy: 0.08,
        endSz: 4.8,
        colorHex: i % 2 === 0 ? accentHex : secondaryHex,
        maxLife: 0.44,
        opacity: 0.95,
        additive: true,
      });
    }
    this.spawnHakiLightningBurst(targetPos, 8, accentHex);
  }

  /**
   * Jinbe Fish-Man Karate (`Gyojin Karate`): Spiraling deep-sea sapphire-cyan water vortex
   * rings & surging aquatic drill lance!
   */
  public spawnWaterVortexSurge(
    origin: THREE.Vector3,
    targetPos: THREE.Vector3,
    accentHex = 0x0ea5e9
  ): void {
    const fxGroup = new THREE.Group();
    const disposables: Array<{ dispose: () => void }> = [];
    const waterMat = new THREE.MeshBasicMaterial({
      color: accentHex,
      transparent: true,
      opacity: 0.86,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const foamMat = new THREE.MeshBasicMaterial({
      color: 0xbae6fd,
      transparent: true,
      opacity: 0.88,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    disposables.push(waterMat, foamMat);

    const start = new THREE.Vector3(origin.x, origin.y + 1.55, origin.z);
    const end = new THREE.Vector3(targetPos.x, targetPos.y + 1.45, targetPos.z);

    const drill = new THREE.Mesh(SHARED_FORWARD_CONE_GEO, waterMat);
    drill.position.lerpVectors(start, end, 0.52);
    drill.scale.set(1.05, 1.05, 5.8);
    drill.lookAt(end);
    fxGroup.add(drill);

    const rings: THREE.Mesh[] = [];
    for (let r = 0; r < 4; r++) {
      const ring = new THREE.Mesh(SHARED_SHOCKWAVE_RING_GEO, r % 2 === 0 ? waterMat : foamMat);
      ring.position.lerpVectors(start, end, 0.2 + r * 0.24);
      ring.lookAt(end);
      ring.scale.setScalar(1.0 + r * 0.34);
      fxGroup.add(ring);
      rings.push(ring);
    }

    this.spawnWaterSplash(targetPos);
    this.spawnShockwave(origin, accentHex, 0.85, 7.4, 0.42);

    this.registerCustomFx(
      fxGroup,
      0.68,
      (dt, t) => {
        drill.rotateZ(dt * 16);
        for (let idx = 0; idx < rings.length; idx++) {
          const rg = rings[idx];
          rg.rotateZ(dt * (idx % 2 === 0 ? 12 : -12));
          rg.scale.setScalar((1.0 + idx * 0.34) * (1 + t * 0.55));
        }
        const fade = t < 0.6 ? 1 : Math.max(0, 1 - (t - 0.6) / 0.4);
        waterMat.opacity = 0.86 * fade;
        foamMat.opacity = 0.88 * fade;
      },
      () => disposables.forEach((d) => d.dispose())
    );
  }

  /**
   * Ryusei Kazan / Geppo Meteor Rain: fiery volcanic boulders plunging diagonally from the sky!
   */
  public spawnMeteorVolcanoRain(
    targetPos: THREE.Vector3,
    accentHex = 0xf97316,
    secondaryHex = 0xdc2626
  ): void {
    const fxGroup = new THREE.Group();
    const disposables: Array<{ dispose: () => void }> = [];
    const rockMat = new THREE.MeshBasicMaterial({
      color: accentHex,
      transparent: true,
      opacity: 0.96,
    });
    const trailMat = new THREE.MeshBasicMaterial({
      color: secondaryHex,
      transparent: true,
      opacity: 0.72,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    disposables.push(rockMat, trailMat);

    const meteors: Array<{
      grp: THREE.Group;
      start: THREE.Vector3;
      end: THREE.Vector3;
      delay: number;
      exploded: boolean;
    }> = [];

    for (let i = 0; i < 6; i++) {
      const ang = (i / 6) * Math.PI * 2 + 0.25;
      const r = i === 0 ? 0.3 : 2.1 + (i % 2) * 1.7;
      const end = new THREE.Vector3(
        targetPos.x + Math.cos(ang) * r,
        targetPos.y + 0.4,
        targetPos.z + Math.sin(ang) * r
      );
      const start = new THREE.Vector3(end.x - 4.2, end.y + 13.5 + (i % 3) * 2.2, end.z - 2.6);
      const grp = new THREE.Group();
      const rock = new THREE.Mesh(SHARED_METEOR_ROCK_GEO, rockMat);
      rock.scale.setScalar(0.75);
      const trail = new THREE.Mesh(SHARED_SPIKE_CONE_GEO, trailMat);
      trail.scale.set(0.68, 4.4, 0.68);
      grp.add(rock, trail);
      grp.position.copy(start);
      grp.lookAt(end);
      grp.rotateX(Math.PI / 2);
      fxGroup.add(grp);
      meteors.push({ grp, start, end, delay: i * 0.055, exploded: false });
    }

    this.registerCustomFx(
      fxGroup,
      0.92,
      (dt, t) => {
        for (const m of meteors) {
          const lt = THREE.MathUtils.clamp((t - m.delay) / 0.44, 0, 1);
          m.grp.position.lerpVectors(m.start, m.end, lt * lt);
          m.grp.children[0].rotation.x += dt * 7;
          m.grp.children[0].rotation.z += dt * 5;
          if (lt >= 0.96 && !m.exploded) {
            m.exploded = true;
            this.spawnFireExplosion(m.end, accentHex, 1.15);
            this.spawnShockwave(m.end, secondaryHex, 0.5, 4.6, 0.32);
          }
        }
        const fade = t < 0.72 ? 1 : Math.max(0, 1 - (t - 0.72) / 0.28);
        rockMat.opacity = 0.96 * fade;
        trailMat.opacity = 0.72 * fade;
      },
      () => disposables.forEach((d) => d.dispose())
    );
  }

  /**
   * Aokiji Ice Age / Abyssal Spiral: translucent glowing glacial ice spires erupting from the floor!
   */
  public spawnGlacialIceSpikes(targetPos: THREE.Vector3, accentHex = 0x38bdf8): void {
    const fxGroup = new THREE.Group();
    const iceMat = new THREE.MeshBasicMaterial({
      color: accentHex,
      transparent: true,
      opacity: 0.88,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });

    const spikes: Array<{ mesh: THREE.Mesh; maxScaleY: number }> = [];
    for (let i = 0; i < 10; i++) {
      const ring = i < 4 ? 1.5 : 3.7;
      const ang = (i / (i < 4 ? 4 : 6)) * Math.PI * 2 + (i < 4 ? 0.4 : 0);
      const mesh = new THREE.Mesh(SHARED_SPIKE_CONE_GEO, iceMat);
      mesh.position.set(
        targetPos.x + Math.cos(ang) * ring,
        targetPos.y - 0.1,
        targetPos.z + Math.sin(ang) * ring
      );
      mesh.rotation.set(Math.sin(ang) * 0.26, ang, -Math.cos(ang) * 0.26);
      const w = 0.55 + (i % 3) * 0.15;
      mesh.scale.set(w, 0.1, w);
      fxGroup.add(mesh);
      spikes.push({ mesh, maxScaleY: i < 4 ? 5.6 : 4.0 + (i % 2) * 1.4 });
    }

    this.spawnShockwave(targetPos, accentHex, 0.8, 8.2, 0.48);
    this.spawnHakiLightningBurst(targetPos, 6, 0xbae6fd);
    this.spawnElementalSkillBurst(targetPos, 'ice', 1.35);

    this.registerCustomFx(
      fxGroup,
      0.88,
      (_dt, t) => {
        const rise = THREE.MathUtils.clamp(t / 0.22, 0, 1);
        const easeOut = 1 - Math.pow(1 - rise, 3);
        const fade = t < 0.65 ? 1 : Math.max(0, 1 - (t - 0.65) / 0.35);
        for (const s of spikes) {
          s.mesh.scale.y = Math.max(0.1, s.maxScaleY * easeOut);
        }
        iceMat.opacity = 0.88 * fade;
      },
      () => iceMat.dispose()
    );
  }

  /**
   * Kizaru Yasakani no Magatama: blinding golden photon laser beams raining from the sky!
   */
  public spawnPhotonLaserRain(targetPos: THREE.Vector3, accentHex = 0xfacc15): void {
    const fxGroup = new THREE.Group();
    const disposables: Array<{ dispose: () => void }> = [];
    const beamMat = new THREE.MeshBasicMaterial({
      color: accentHex,
      transparent: true,
      opacity: 0.9,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const coreMat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.98,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    disposables.push(beamMat, coreMat);

    const beams: Array<{ grp: THREE.Group; offset: number }> = [];
    for (let i = 0; i < 9; i++) {
      const ang = (i / 9) * Math.PI * 2;
      const r = i === 0 ? 0.2 : 1.6 + (i % 3) * 1.15;
      const grp = new THREE.Group();
      const outer = new THREE.Mesh(SHARED_TAPER_CYL_GEO, beamMat);
      outer.scale.set(0.22, 16, 0.22);
      const inner = new THREE.Mesh(SHARED_TAPER_CYL_GEO, coreMat);
      inner.scale.set(0.09, 16, 0.09);
      grp.add(outer, inner);
      grp.position.set(
        targetPos.x + Math.cos(ang) * r,
        targetPos.y + 8.0,
        targetPos.z + Math.sin(ang) * r
      );
      grp.rotation.set((i % 2 === 0 ? 1 : -1) * 0.14, ang, 0.16);
      fxGroup.add(grp);
      beams.push({ grp, offset: i * 0.05 });
    }

    this.spawnShockwave(targetPos, accentHex, 0.9, 8.8, 0.44);
    this.spawnFireExplosion(targetPos, accentHex, 1.35);

    this.registerCustomFx(
      fxGroup,
      0.66,
      (_dt, t) => {
        for (const b of beams) {
          const lt = THREE.MathUtils.clamp((t - b.offset) / 0.35, 0, 1);
          const pulse = Math.sin(lt * Math.PI);
          b.grp.scale.set(0.4 + pulse * 1.25, 1, 0.4 + pulse * 1.25);
        }
        const fade = t < 0.55 ? 1 : Math.max(0, 1 - (t - 0.55) / 0.45);
        beamMat.opacity = 0.9 * fade;
        coreMat.opacity = 0.98 * fade;
      },
      () => disposables.forEach((d) => d.dispose())
    );
  }

  /**
   * Dragon Damnation / Phantom Cross / Rankyaku Tempest: swirling 3-tier anime crescent slash vortex!
   */
  public spawnDragonSlashVortex(
    origin: THREE.Vector3,
    facingYaw: number,
    accentHex = 0x22c55e,
    secondaryHex = 0xbef264
  ): void {
    _vfxPosC.set(origin.x, origin.y + 1.6, origin.z);
    this.spawnSlashArc3D(_vfxPosC, facingYaw, accentHex, 2.35, 0.35);
    _vfxPosC.set(origin.x, origin.y + 2.4, origin.z);
    this.spawnSlashArc3D(_vfxPosC, facingYaw + 0.65, secondaryHex, 2.85, -0.55);
    _vfxPosC.set(origin.x, origin.y + 1.2, origin.z);
    this.spawnSlashArc3D(_vfxPosC, facingYaw - 0.65, accentHex, 3.1, 0.72);
    this.spawnShockwave(origin, accentHex, 1.1, 8.8, 0.46);
    this.spawn3DLightningArcs(origin, 7, secondaryHex, 1.25);
    this.spawnElementalSkillBurst(origin, 'wind', 1.25);
  }

  /**
   * Divine Departure / Ryuo Sky Split: towering crimson-black Conqueror lightning pillar + slash wave!
   */
  public spawnConquerorSkySplit(
    origin: THREE.Vector3,
    targetPos: THREE.Vector3,
    accentHex = 0xdc2626
  ): void {
    _vfxPosC.lerpVectors(origin, targetPos, 0.55);
    const splitYaw = Math.atan2(targetPos.x - origin.x, targetPos.z - origin.z);
    this.spawnEnergyPillar(_vfxPosC, accentHex, 3.2, 26, 0.78);
    this.spawnPlasmaDome(_vfxPosC, accentHex, 0x09040a, 1.2, 8.6, 0.52);
    this.spawn3DLightningArcs(_vfxPosC, 12, accentHex, 1.65);
    this.spawnHakiLightningBurst(targetPos, 14, accentHex);
    this.spawnShockwave(targetPos, accentHex, 1.2, 10.5, 0.54);
    this.trails.spawnSlashRibbon(_vfxPosC, splitYaw, {
      colorHex: accentHex,
      secondaryHex: 0x09090b,
      radius: 3.4,
      arcAngle: Math.PI * 1.48,
      tilt: 0.28,
      width: 0.68,
      duration: 0.42,
      yOffset: 1.9,
    });
    _boltStart.set(_vfxPosC.x, _vfxPosC.y + 15.0, _vfxPosC.z);
    _boltEnd.set(_vfxPosC.x, _vfxPosC.y + 0.3, _vfxPosC.z);
    this.spawnSimplexLightningBolt(_boltStart, _boltEnd, {
      colorHex: accentHex,
      coreHex: 0x09090b,
      width: 0.46,
      displacement: 1.45,
      duration: 0.44,
      segments: 18,
      branches: 2,
    });
    this.spawnElementalSkillBurst(targetPos, 'haki', 1.35);
  }

  /**
   * Galaxy Impact / Gura Quake / Conqueror Pulse: massive golden/crimson emission Haki blast sphere!
   */
  public spawnGalaxyImpactDome(
    targetPos: THREE.Vector3,
    accentHex = 0xfbbf24,
    secondaryHex = 0xf97316
  ): void {
    this.spawnPlasmaDome(targetPos, accentHex, 0xffffff, 1.4, 11.2, 0.62);
    this.spawnEnergyPillar(targetPos, secondaryHex, 3.8, 22, 0.65);
    this.spawnShockwave(targetPos, accentHex, 1.4, 12.2, 0.58);
    this.spawnShockwave(targetPos, 0xffffff, 0.8, 9.4, 0.42);
    this.spawn3DLightningArcs(targetPos, 12, accentHex, 1.8);
    this.spawnHakiLightningBurst(targetPos, 14, secondaryHex);
    this.spawnElementalSkillBurst(targetPos, 'nika', 1.45);
  }

  public spawnDizzyStarsBurst(pos: THREE.Vector3): void {
    let slot = this.dizzyStarsPool.find((d) => !d.active);
    if (!slot && this.dizzyStarsPool.length < 4) {
      const group = new THREE.Group();
      const starMat = new THREE.MeshBasicMaterial({
        color: 0xfef08a,
        transparent: true,
        opacity: 1,
      });
      const stars: THREE.Mesh[] = [];
      for (let i = 0; i < 5; i++) {
        const star = new THREE.Mesh(this.dizzyStarGeo, starMat);
        star.castShadow = false;
        star.receiveShadow = false;
        const angle = (i / 5) * Math.PI * 2;
        star.position.set(Math.cos(angle) * 0.85, 0, Math.sin(angle) * 0.85);
        star.scale.set(1.2, 1.35, 0.55);
        group.add(star);
        stars.push(star);
      }
      const haloRing = new THREE.Mesh(SHARED_THIN_TORUS_GEO, starMat);
      haloRing.castShadow = false;
      haloRing.receiveShadow = false;
      haloRing.scale.setScalar(0.85);
      haloRing.rotation.x = Math.PI / 2;
      group.add(haloRing);
      this.group.add(group);
      slot = {
        active: false,
        group,
        stars,
        starMat,
        life: 0,
        maxLife: 1.35,
      };
      this.dizzyStarsPool.push(slot);
    }
    if (!slot) return;
    slot.active = true;
    slot.life = 0;
    slot.maxLife = 1.35;
    slot.starMat.opacity = 1;
    slot.group.position.set(pos.x, pos.y + 2.65, pos.z);
    slot.group.visible = true;
    this.spawnHakiLightningBurst(pos, 6, 0xfef08a);
  }

  /**
   * Snappy Anime Jump / Sky-Walk / Nika Bounce Takeoff Ring + Upward Wind Funnel Streak (`[SPACE]` Jump)!
   */
  public spawnJumpTakeoffStreak(
    pos: THREE.Vector3,
    accentHex = 0xe2e8f0,
    isAirJump = false,
    isNikaCloud = false
  ): void {
    const basePos = _vfxPosC.set(pos.x, Math.max(0.08, pos.y + 0.06), pos.z);
    this.spawnShockwave(
      basePos,
      isNikaCloud ? 0xffffff : accentHex,
      isAirJump ? 0.55 : 0.72,
      isNikaCloud ? 5.6 : isAirJump ? 4.4 : 4.9,
      0.28
    );
    if (isNikaCloud) {
      this.spawnShockwave(basePos, 0xfef08a, 0.4, 4.2, 0.24);
      this.spawnSteamOrNikaClouds(basePos, 7, 0xffffff, 2.6);
    } else if (!isAirJump) {
      this.spawnSteamOrNikaClouds(basePos, 4, 0xe2e8f0, 1.85);
    }

    // Upward anime wind-shear funnel cone using cached SHARED_TAPER_CYL_GEO
    const root = new THREE.Group();
    root.position.set(pos.x, Math.max(0.1, pos.y + 0.15), pos.z);
    const streakMat = new THREE.MeshBasicMaterial({
      color: isNikaCloud ? 0xfef08a : accentHex,
      transparent: true,
      opacity: 0.58,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const funnel = new THREE.Mesh(SHARED_TAPER_CYL_GEO, streakMat);
    funnel.position.y = 1.05;
    funnel.scale.set(0.85, 2.1, 0.85);
    root.add(funnel);

    if (isNikaCloud) {
      const cuffMat = new THREE.MeshBasicMaterial({
        color: 0xffffff,
        transparent: true,
        opacity: 0.9,
      });
      const cloudRing = new THREE.Mesh(SHARED_BAJRANG_CLOUD_CUFF_GEO, cuffMat);
      cloudRing.rotation.x = Math.PI * 0.5;
      cloudRing.scale.setScalar(1.05);
      root.add(cloudRing);
      this.registerCustomFx(
        root,
        0.34,
        (t) => {
          funnel.scale.set(0.85 + t * 0.9, 2.1 + t * 1.9, 0.85 + t * 0.9);
          funnel.position.y = 1.05 + t * 1.1;
          cloudRing.scale.setScalar(1.05 + t * 1.85);
          streakMat.opacity = 0.58 * (1 - t);
          cuffMat.opacity = 0.9 * (1 - t);
        },
        () => {
          streakMat.dispose();
          cuffMat.dispose();
        }
      );
      return;
    }

    this.registerCustomFx(
      root,
      0.26,
      (t) => {
        funnel.scale.set(0.75 + t * 0.85, 1.8 + t * 1.7, 0.75 + t * 0.85);
        funnel.position.y = 0.95 + t * 0.95;
        streakMat.opacity = 0.54 * (1 - t);
      },
      () => streakMat.dispose()
    );
  }

  /**
   * Luffy Gear 5 Nika Comic 3D Golden Star Pop (Dawn Gatling & White Star Gun)!
   */
  public spawnGear5ComicStarPop(pos: THREE.Vector3, count = 4): void {
    const root = new THREE.Group();
    root.position.set(pos.x, pos.y + 1.45, pos.z);
    const starMat = new THREE.MeshBasicMaterial({
      color: 0xfef08a,
      transparent: true,
      opacity: 1,
    });
    const stars: Array<{ mesh: THREE.Mesh; vx: number; vy: number; vz: number; spin: number }> = [];
    const safeCount = Math.max(2, Math.min(7, count));
    for (let i = 0; i < safeCount; i++) {
      const ang = (i / safeCount) * Math.PI * 2 + Math.random() * 0.6;
      const mesh = new THREE.Mesh(this.dizzyStarGeo, starMat);
      mesh.scale.set(1.35, 1.45, 0.65);
      root.add(mesh);
      const spd = 2.6 + Math.random() * 2.8;
      stars.push({
        mesh,
        vx: Math.cos(ang) * spd,
        vy: 1.8 + Math.random() * 2.6,
        vz: Math.sin(ang) * spd,
        spin: (Math.random() - 0.5) * 14,
      });
    }
    this.registerCustomFx(
      root,
      0.42,
      (t, dt) => {
        for (let i = 0; i < stars.length; i++) {
          const s = stars[i];
          s.mesh.position.x += s.vx * dt;
          s.mesh.position.y += s.vy * dt;
          s.mesh.position.z += s.vz * dt;
          s.vy -= 7.5 * dt;
          s.mesh.rotation.z += s.spin * dt;
          s.mesh.rotation.y += s.spin * 0.7 * dt;
          const pop = t < 0.25 ? 0.7 + (t / 0.25) * 0.85 : 1.55 * (1 - (t - 0.25) / 0.75);
          s.mesh.scale.set(1.3 * pop, 1.4 * pop, 0.6 * pop);
        }
        starMat.opacity = t < 0.55 ? 1 : Math.max(0, 1 - (t - 0.55) / 0.45);
      },
      () => starMat.dispose()
    );
  }

  /**
   * Luffy Gear 5 `Gomu Gomu no Mole Pistol (Đất Cao Su Đột Kích)!` (`S+U`):
   * Punches into the rubberized arena floor at `casterPos` and erupts a giant white-gold & obsidian Haki fist
   * directly underneath the opponent up to `24m` away!
   */
  public spawnMolePistolFloorEruption(
    casterPos: THREE.Vector3,
    targetPos: THREE.Vector3
  ): void {
    const startFloor = _vfxPosA.set(casterPos.x, 0.08, casterPos.z);
    const endFloor = _vfxPosB.set(targetPos.x, 0.08, targetPos.z);

    // 1. Entry floor punch ripple at Luffy's position
    this.spawnShockwave(startFloor, 0xffffff, 0.7, 5.8, 0.34);
    this.spawnShockwave(startFloor, 0xfef08a, 0.5, 4.4, 0.28);
    this.spawnSteamOrNikaClouds(startFloor, 6, 0xffffff, 2.6);

    // 2. Traveling underground rubberized ripple rings toward target
    for (let step = 1; step <= 3; step++) {
      const f = step / 4;
      _vfxPosC.lerpVectors(startFloor, endFloor, f);
      this.spawnShockwave(_vfxPosC, 0xfef08a, 0.45, 3.8 + step * 0.6, 0.26 + step * 0.05);
    }

    // 3. Erupting 3.2m-wide Sculpted Rubberized Mound + Obsidian-Gold Haki Fist under opponent!
    const root = new THREE.Group();
    root.position.set(targetPos.x, 0, targetPos.z);

    const rubberMoundMat = new THREE.MeshBasicMaterial({
      color: 0xf8fafc,
      transparent: true,
      opacity: 0.94,
    });
    const hakiObsidianMat = new THREE.MeshStandardMaterial({
      color: 0x110516,
      roughness: 0.16,
      metalness: 0.88,
      emissive: new THREE.Color(0xdc2626),
      emissiveIntensity: 0.85,
      transparent: true,
      opacity: 0.98,
    });
    const goldAuraMat = new THREE.MeshBasicMaterial({
      color: 0xfef08a,
      transparent: true,
      opacity: 0.75,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });

    const mound = new THREE.Mesh(SHARED_SPHERE_GEO, rubberMoundMat);
    mound.scale.set(2.4, 0.9, 2.4);
    root.add(mound);

    const fistAssembly = new THREE.Group();
    const forearm = new THREE.Mesh(SHARED_BEAM_CYL_GEO, rubberMoundMat);
    forearm.position.y = -1.6;
    forearm.scale.set(0.95, 3.6, 0.95);
    fistAssembly.add(forearm);

    const cloudCuff = new THREE.Mesh(SHARED_BAJRANG_CLOUD_CUFF_GEO, rubberMoundMat);
    cloudCuff.rotation.x = Math.PI * 0.5;
    cloudCuff.position.y = 0.2;
    cloudCuff.scale.setScalar(1.35);
    fistAssembly.add(cloudCuff);

    const fistHead = new THREE.Mesh(SHARED_METEOR_ROCK_GEO, hakiObsidianMat);
    fistHead.position.y = 1.45;
    fistHead.scale.set(1.65, 1.48, 1.55);
    fistAssembly.add(fistHead);

    const fistGlow = new THREE.Mesh(SHARED_SPHERE_GEO, goldAuraMat);
    fistGlow.position.y = 1.45;
    fistGlow.scale.setScalar(1.95);
    fistAssembly.add(fistGlow);

    for (let k = 0; k < 4; k++) {
      const knuckle = new THREE.Mesh(SHARED_BAJRANG_KNUCKLE_GEO, hakiObsidianMat);
      knuckle.position.set(-0.9 + k * 0.6, 2.45, 0.32);
      knuckle.scale.setScalar(1.35);
      fistAssembly.add(knuckle);
    }

    fistAssembly.position.y = -3.2;
    root.add(fistAssembly);

    this.spawnShockwave(endFloor, 0xfef08a, 0.9, 8.6, 0.42);
    this.spawnShockwave(endFloor, 0xdc2626, 0.7, 7.2, 0.36);
    this.spawnSteamOrNikaClouds(endFloor, 9, 0xffffff, 3.4);
    this.spawn3DLightningArcs(endFloor, 7, 0xdc2626, 1.25);
    this.spawnGear5ComicStarPop(endFloor, 5);

    this.registerCustomFx(
      root,
      0.56,
      (t) => {
        const thrust =
          t < 0.28
            ? THREE.MathUtils.lerp(-3.2, 2.6, 1 - Math.pow(1 - t / 0.28, 3))
            : THREE.MathUtils.lerp(2.6, -2.4, Math.pow((t - 0.28) / 0.72, 2));
        fistAssembly.position.y = thrust;
        fistAssembly.rotation.y = t * 4.2;
        const moundSquash = Math.sin(Math.min(1, t * 1.4) * Math.PI);
        mound.scale.set(2.2 + moundSquash * 1.1, 0.45 + moundSquash * 1.25, 2.2 + moundSquash * 1.1);
        const fade = t < 0.65 ? 1 : Math.max(0, 1 - (t - 0.65) / 0.35);
        rubberMoundMat.opacity = 0.94 * fade;
        hakiObsidianMat.opacity = 0.98 * fade;
        goldAuraMat.opacity = 0.72 * fade;
      },
      () => {
        rubberMoundMat.dispose();
        hakiObsidianMat.dispose();
        goldAuraMat.dispose();
      }
    );
  }

  /**
   * Luffy Gear 5 Ultimate (`Gomu Gomu no Bajrang Gun!`):
   * Colossal `8.5m`-wide sculpted 3D Obsidian Busoshoku Haki Island Fist + Forearm wreathed in billowing
   * white Nika Hagoromo cloud cuffs, golden solar plasma, and crackling crimson-black Conqueror lightning
   * descending from `y = 22m` high in the sky straight onto `targetPos` (`23.5m` wide AoE cataclysm)!
   */
  public spawnBajrangColossalFistStrike(
    casterPos: THREE.Vector3,
    targetPos: THREE.Vector3
  ): void {
    const impactFloor = new THREE.Vector3(targetPos.x, 0.08, targetPos.z);
    const startSky = new THREE.Vector3(
      THREE.MathUtils.lerp(casterPos.x, targetPos.x, 0.65),
      Math.max(22.0, casterPos.y + 11.5),
      THREE.MathUtils.lerp(casterPos.z, targetPos.z, 0.65)
    );

    const root = new THREE.Group();
    root.position.copy(startSky);

    const obsidianMat = new THREE.MeshStandardMaterial({
      color: 0x0c0310,
      roughness: 0.14,
      metalness: 0.9,
      emissive: new THREE.Color(0xdc2626),
      emissiveIntensity: 0.96,
      transparent: true,
      opacity: 0.99,
    });
    const crimsonSheathMat = new THREE.MeshBasicMaterial({
      color: 0xe11d48,
      transparent: true,
      opacity: 0.56,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const goldSolarMat = new THREE.MeshBasicMaterial({
      color: 0xfef08a,
      transparent: true,
      opacity: 0.82,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const nikaCloudMat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.94,
    });

    // Colossal 8.5m-wide Sculpted Obsidian Haki Fist Core (radius ~4.25m -> 8.5m diameter!)
    const fistCore = new THREE.Mesh(SHARED_METEOR_ROCK_GEO, obsidianMat);
    fistCore.scale.set(4.35, 3.85, 4.15);
    root.add(fistCore);

    // 4 Sculpted Giant Haki Knuckles across the 8.5m front ridge + Thumb!
    for (let k = 0; k < 4; k++) {
      const knuckle = new THREE.Mesh(SHARED_BAJRANG_KNUCKLE_GEO, obsidianMat);
      knuckle.rotation.z = Math.PI * 0.5;
      knuckle.position.set(-2.55 + k * 1.7, -2.55, 1.55);
      knuckle.scale.set(3.4, 3.2, 3.4);
      root.add(knuckle);
    }
    const thumb = new THREE.Mesh(SHARED_BAJRANG_KNUCKLE_GEO, obsidianMat);
    thumb.rotation.set(0.35, 0.2, Math.PI * 0.42);
    thumb.position.set(3.45, -1.35, 1.85);
    thumb.scale.set(3.2, 3.5, 3.2);
    root.add(thumb);

    // Towering Obsidian Forearm extending up into the heavens
    const forearm = new THREE.Mesh(SHARED_BEAM_CYL_GEO, obsidianMat);
    forearm.position.y = 7.4;
    forearm.scale.set(2.45, 11.5, 2.45);
    root.add(forearm);

    // Crimson Ryuo Plasma Sheath & Golden Sun God Corona around the 8.5m Island Fist
    const crimsonSheath = new THREE.Mesh(SHARED_SPHERE_GEO, crimsonSheathMat);
    crimsonSheath.scale.set(4.95, 4.45, 4.85);
    root.add(crimsonSheath);

    const solarHaloA = new THREE.Mesh(SHARED_SHOCKWAVE_RING_GEO, goldSolarMat);
    solarHaloA.rotation.x = Math.PI * 0.5;
    solarHaloA.scale.setScalar(5.8);
    root.add(solarHaloA);

    // Billowing White Nika Hagoromo Cloud Cuffs wrapping Wrist & Upper Forearm
    const wristCloud = new THREE.Mesh(SHARED_BAJRANG_CLOUD_CUFF_GEO, nikaCloudMat);
    wristCloud.rotation.x = Math.PI * 0.5;
    wristCloud.position.y = 2.65;
    wristCloud.scale.setScalar(4.15);
    root.add(wristCloud);

    const upperCloud = new THREE.Mesh(SHARED_BAJRANG_CLOUD_CUFF_GEO, nikaCloudMat);
    upperCloud.rotation.x = Math.PI * 0.5;
    upperCloud.position.y = 6.2;
    upperCloud.scale.setScalar(4.95);
    root.add(upperCloud);

    // Target ground warning ring expanding to full 23.5m radius before impact!
    this.spawnShockwave(impactFloor, 0xfef08a, 2.5, 23.5, 0.42);
    this.spawnShockwave(impactFloor, 0xdc2626, 1.8, 19.5, 0.38);
    this.spawnSteamOrNikaClouds(startSky, 12, 0xffffff, 6.2);

    let impacted = false;
    let boltAccum = 0;
    const endImpactPos = new THREE.Vector3(targetPos.x, 3.1, targetPos.z);

    this.registerCustomFx(
      root,
      1.02,
      (t, dt) => {
        boltAccum += dt;
        if (t < 0.34) {
          const u = t / 0.34;
          const easeIn = u * u * (2.2 - 1.2 * u);
          root.position.lerpVectors(startSky, endImpactPos, easeIn);
          solarHaloA.rotation.z += dt * 11;
          wristCloud.rotation.z -= dt * 5;
          upperCloud.rotation.z += dt * 4;

          if (boltAccum >= 0.055) {
            boltAccum = 0;
            this.spawn3DLightningArcs(root.position, 5, 0xdc2626, 2.2);
            _boltStart.set(
              root.position.x + (Math.random() - 0.5) * 9.5,
              root.position.y + 6.5,
              root.position.z + (Math.random() - 0.5) * 9.5
            );
            this.spawnSimplexLightningBolt(_boltStart, root.position, {
              colorHex: 0xdc2626,
              coreHex: 0x09090b,
              width: 0.44,
              displacement: 1.5,
              duration: 0.22,
              segments: 14,
              branches: 1,
            });
          }
        } else {
          if (!impacted) {
            impacted = true;
            // Cataclysmic 23.5m Island-Shattering Impact!
            this.spawnPlasmaDome(impactFloor, 0xdc2626, 0xfef08a, 2.8, 23.5, 0.78);
            this.spawnPlasmaDome(impactFloor, 0xfef08a, 0xffffff, 2.0, 17.5, 0.62);
            this.spawnShockwave(impactFloor, 0xdc2626, 2.6, 24.5, 0.68);
            this.spawnShockwave(impactFloor, 0xfef08a, 2.0, 21.5, 0.58);
            this.spawnShockwave(impactFloor, 0xffffff, 1.5, 18.0, 0.5);
            this.spawnConquerorSkySplit(casterPos, impactFloor, 0xdc2626);
            this.spawnGalaxyImpactDome(impactFloor, 0xfef08a, 0xdc2626);
            this.spawnSteamOrNikaClouds(impactFloor, 18, 0xffffff, 7.5);
            this.spawnRockDebris(impactFloor, 18, 0xfbbf24, 1.9);
            this.spawnGear5ComicStarPop(impactFloor, 7);
          }
          // Heavy seismic compression squash into the crater, then clean dissipation
          const postT = (t - 0.34) / 0.68;
          const squash = postT < 0.35 ? Math.sin((postT / 0.35) * Math.PI) * 0.16 : 0;
          root.position.set(
            endImpactPos.x,
            endImpactPos.y - squash * 1.4,
            endImpactPos.z
          );
          root.scale.set(1 + squash, 1 - squash * 0.75, 1 + squash);
          solarHaloA.scale.setScalar(5.8 + postT * 9.5);
          wristCloud.scale.setScalar(4.15 + postT * 3.8);

          if (postT < 0.5 && boltAccum >= 0.08) {
            boltAccum = 0;
            this.spawn3DLightningArcs(impactFloor, 6, 0xdc2626, 2.35);
          }

          const fade = postT < 0.45 ? 1 : Math.max(0, 1 - (postT - 0.45) / 0.55);
          obsidianMat.opacity = 0.99 * fade;
          crimsonSheathMat.opacity = 0.56 * fade;
          goldSolarMat.opacity = 0.82 * fade;
          nikaCloudMat.opacity = 0.94 * fade;
        }
      },
      () => {
        obsidianMat.dispose();
        crimsonSheathMat.dispose();
        goldSolarMat.dispose();
        nikaCloudMat.dispose();
      }
    );
  }

  /**
   * Luffy Gear 3 Bone-Balloon Inflation (`Hone Fusen!`):
   * 3 staggered expanding pressurized white-cyan air-compression torus rings around Luffy (`y + 1.6m`)
   * over `0.36s`, ground air-pressure shockwave, optional Busoshoku Haki sparks / Ryuo flame sparks,
   * or pure white Pre-TS air puffs with zero black Haki.
   */
  public spawnGear3BoneBalloonBurst(
    origin: THREE.Vector3,
    facingYaw: number,
    hasHaki: boolean,
    flaming: boolean
  ): void {
    const fxGroup = new THREE.Group();
    fxGroup.position.set(origin.x, origin.y + 1.6, origin.z);
    fxGroup.rotation.y = facingYaw;
    const disposables: Array<{ dispose: () => void }> = [];

    const whiteRingMat = new THREE.MeshBasicMaterial({
      color: 0xf8fafc,
      transparent: true,
      opacity: 0.92,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const cyanRingMat = new THREE.MeshBasicMaterial({
      color: 0xe0f2fe,
      transparent: true,
      opacity: 0.88,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    disposables.push(whiteRingMat, cyanRingMat);

    const rings: Array<{ mesh: THREE.Mesh; delay: number; endRadius: number }> = [];
    const tiltsX = [Math.PI * 0.5, Math.PI * 0.5 + 0.36, Math.PI * 0.5 - 0.34];
    const tiltsZ = [0, 0.32, -0.32];
    for (let i = 0; i < 3; i++) {
      const ring = new THREE.Mesh(
        SHARED_SHOCKWAVE_RING_GEO,
        i % 2 === 0 ? whiteRingMat : cyanRingMat
      );
      ring.rotation.set(tiltsX[i], 0, tiltsZ[i]);
      ring.position.set(0, (i - 1) * 0.14, 0.18);
      ring.scale.setScalar(0.35);
      ring.visible = false;
      fxGroup.add(ring);
      rings.push({
        mesh: ring,
        delay: i * 0.14,
        endRadius: 2.35 + i * 0.55,
      });
    }

    _vfxPosA.set(origin.x, Math.max(0.08, origin.y + 0.08), origin.z);
    this.spawnShockwave(_vfxPosA, 0xe0f2fe, 0.7, 5.4, 0.34, 0, 0.86);

    if (hasHaki) {
      this.spawn3DLightningArcs(origin, 5, 0xdc2626);
    } else {
      this.spawnSteamOrNikaClouds(origin, 5, 0xf8fafc, 2.6);
    }

    if (flaming) {
      this.spawnShockwave(origin, 0xf97316, 0.55, 5.2, 0.3);
    }

    this.registerCustomFx(
      fxGroup,
      0.36,
      (dt, t) => {
        for (let i = 0; i < rings.length; i++) {
          const r = rings[i];
          const localT = THREE.MathUtils.clamp((t - r.delay) / 0.72, 0, 1);
          if (t < r.delay) {
            r.mesh.visible = false;
            continue;
          }
          r.mesh.visible = true;
          const ease = 1 - Math.pow(1 - localT, 2.5);
          r.mesh.scale.setScalar(THREE.MathUtils.lerp(0.38, r.endRadius, ease));
          r.mesh.rotation.z += dt * (i % 2 === 0 ? 5.2 : -4.6);
        }
        const fade = t < 0.35 ? 1 : Math.max(0, 1 - (t - 0.35) / 0.65);
        whiteRingMat.opacity = 0.92 * fade;
        cyanRingMat.opacity = 0.88 * fade;
      },
      () => {
        for (let i = 0; i < disposables.length; i++) disposables[i].dispose();
      }
    );
  }

  /**
   * Luffy Gear 3 Colossal Impact (`Elephant Gun` / `Elephant Gatling` / `Grizzly Magnum` / `Red Roc`):
   * Ground Mach shockwaves (`13.5m` normal / `21.0m` ult), directional supersonic air-pressure cone,
   * shattering flying boulders, and a vertical compressed air-blast dust pillar over `0.48s`.
   */
  public spawnGear3ColossalImpact(
    impactPos: THREE.Vector3,
    facingYaw: number,
    hasHaki: boolean,
    flaming: boolean,
    isUlt: boolean
  ): void {
    const radius = isUlt ? 21.0 : 13.5;
    const pillarHeight = isUlt ? 16.0 : 10.0;
    const baseRadius = isUlt ? 3.8 : 2.55;

    _vfxPosA.set(impactPos.x, Math.max(0.08, impactPos.y + 0.08), impactPos.z);
    this.spawnShockwave(_vfxPosA, 0xe0f2fe, 1.4, radius, isUlt ? 0.52 : 0.44);
    this.spawnShockwave(_vfxPosA, 0xffffff, 1.0, radius * 0.78, isUlt ? 0.44 : 0.36);

    if (hasHaki) {
      this.spawnShockwave(_vfxPosA, 0xdc2626, 1.25, radius * 0.92, isUlt ? 0.5 : 0.42);
    }
    if (flaming) {
      this.spawnShockwave(_vfxPosA, 0xf97316, 1.15, radius * 0.86, isUlt ? 0.48 : 0.4);
    }

    _vfxPosB.set(impactPos.x, Math.max(1.0, impactPos.y + 1.15), impactPos.z);
    this.spawnSonicCone(
      _vfxPosB,
      facingYaw,
      hasHaki ? 0xdc2626 : flaming ? 0xf97316 : 0xe0f2fe,
      isUlt ? 2.3 : 1.7,
      isUlt ? 24 : 18
    );

    this.spawnRockDebris(
      impactPos,
      isUlt ? 20 : 12,
      hasHaki ? 0xdc2626 : 0xe2e8f0,
      isUlt ? 2.1 : 1.5
    );

    if (hasHaki) {
      this.spawn3DLightningArcs(impactPos, isUlt ? 10 : 6, 0xdc2626, isUlt ? 1.75 : 1.3);
    } else {
      this.spawnSteamOrNikaClouds(impactPos, isUlt ? 10 : 6, 0xf8fafc, isUlt ? 4.8 : 3.2);
    }

    const fxGroup = new THREE.Group();
    fxGroup.position.set(impactPos.x, Math.max(0.04, impactPos.y), impactPos.z);
    const disposables: Array<{ dispose: () => void }> = [];

    const airDustMat = new THREE.MeshBasicMaterial({
      color: 0xe0f2fe,
      transparent: true,
      opacity: 0.62,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const airCoreMat = new THREE.MeshBasicMaterial({
      color: 0xf8fafc,
      transparent: true,
      opacity: 0.72,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const accentRingMat = new THREE.MeshBasicMaterial({
      color: hasHaki ? 0xdc2626 : flaming ? 0xf97316 : 0xffffff,
      transparent: true,
      opacity: 0.85,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    disposables.push(airDustMat, airCoreMat, accentRingMat);

    const outerPillar = new THREE.Mesh(SHARED_TAPER_CYL_GEO, airDustMat);
    outerPillar.position.y = pillarHeight * 0.5;
    outerPillar.scale.set(baseRadius, pillarHeight, baseRadius);
    fxGroup.add(outerPillar);

    const innerPillar = new THREE.Mesh(SHARED_BEAM_CYL_GEO, airCoreMat);
    innerPillar.position.y = pillarHeight * 0.45;
    innerPillar.scale.set(baseRadius * 0.48, pillarHeight * 0.9, baseRadius * 0.48);
    fxGroup.add(innerPillar);

    const midMachRing = new THREE.Mesh(SHARED_SHOCKWAVE_RING_GEO, accentRingMat);
    midMachRing.rotation.x = Math.PI * 0.5;
    midMachRing.position.y = 0.4;
    midMachRing.scale.setScalar(baseRadius * 0.9);
    fxGroup.add(midMachRing);

    this.registerCustomFx(
      fxGroup,
      0.48,
      (dt, t) => {
        const riseEase = 1 - Math.pow(1 - Math.min(1, t / 0.45), 2.6);
        const expand = 1 + t * 0.95;
        const curH = pillarHeight * (0.25 + 0.75 * riseEase);
        outerPillar.position.y = curH * 0.5;
        outerPillar.scale.set(baseRadius * expand, curH, baseRadius * expand);
        innerPillar.position.y = curH * 0.45;
        innerPillar.scale.set(baseRadius * 0.48 * expand, curH * 0.9, baseRadius * 0.48 * expand);

        midMachRing.position.y = 0.4 + t * (pillarHeight * 0.62);
        midMachRing.scale.setScalar(baseRadius * (0.9 + t * 2.2));
        midMachRing.rotation.z += dt * 7.5;

        const fade = t < 0.25 ? 1 : Math.max(0, 1 - (t - 0.25) / 0.75);
        airDustMat.opacity = 0.62 * fade;
        airCoreMat.opacity = 0.72 * fade;
        accentRingMat.opacity = 0.85 * fade;
      },
      () => {
        for (let i = 0; i < disposables.length; i++) disposables[i].dispose();
      }
    );
  }

  /**
   * Luffy Gear 4 Boundman Ultimate (`Gomu Gomu no King Kong Gun!` - Dressrosa Ep 733):
   * Diagonal sky-plunge finisher with a 5-ring pneumatic Mach-cone tunnel, obsidian-crimson air-shear cone,
   * 6 Conqueror Haki lightning arcs crackling down the plunge + Boundman sky launch steam,
   * and a `24m` city-splitting impact climax (`t >= 0.30`).
   */
  public spawnKingKongGunSkyStrike(
    casterPos: THREE.Vector3,
    targetPos: THREE.Vector3
  ): void {
    const skyStartX = casterPos.x;
    const skyStartY = casterPos.y >= 6.0 ? casterPos.y : casterPos.y + 11.0;
    const skyStartZ = casterPos.z;
    const strikeEndX = targetPos.x;
    const strikeEndY = targetPos.y > 0.1 ? Math.min(0.45, targetPos.y) : 0.3;
    const strikeEndZ = targetPos.z;

    _tmpDir.set(strikeEndX - skyStartX, strikeEndY - skyStartY, strikeEndZ - skyStartZ);
    const strikeLen = Math.max(1.0, _tmpDir.length());
    _tmpDir.divideScalar(strikeLen);
    if (_tmpDir.y < -0.9995) {
      _vfxQuat.setFromAxisAngle(_vfxXAxis, Math.PI);
    } else {
      _vfxQuat.setFromUnitVectors(_vfxUpAxis, _tmpDir);
    }
    const dirX = _tmpDir.x;
    const dirY = _tmpDir.y;
    const dirZ = _tmpDir.z;

    // Billowing white Boundman steam at sky launch
    _vfxPosA.set(skyStartX, skyStartY, skyStartZ);
    this.spawnSteamOrNikaClouds(_vfxPosA, 10, 0xffffff, 4.2);

    const fxGroup = new THREE.Group();
    const disposables: Array<{ dispose: () => void }> = [];

    const whiteRingMat = new THREE.MeshBasicMaterial({
      color: 0xf8fafc,
      transparent: true,
      opacity: 0.94,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const crimsonRingMat = new THREE.MeshBasicMaterial({
      color: 0xdc2626,
      transparent: true,
      opacity: 0.92,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const obsidianShearMat = new THREE.MeshBasicMaterial({
      color: 0x09090b,
      transparent: true,
      opacity: 0.44,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const crimsonShearMat = new THREE.MeshBasicMaterial({
      color: 0xdc2626,
      transparent: true,
      opacity: 0.56,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const shockDiscMat = new THREE.MeshBasicMaterial({
      color: 0xfef08a,
      transparent: true,
      opacity: 0.78,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const pillarCrimsonMat = new THREE.MeshBasicMaterial({
      color: 0xdc2626,
      transparent: true,
      opacity: 0.7,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const pillarGoldMat = new THREE.MeshBasicMaterial({
      color: 0xfef08a,
      transparent: true,
      opacity: 0.84,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    disposables.push(
      whiteRingMat,
      crimsonRingMat,
      obsidianShearMat,
      crimsonShearMat,
      shockDiscMat,
      pillarCrimsonMat,
      pillarGoldMat
    );

    // 1. Diagonal Pneumatic Mach-Cone Tunnel oriented along the plunge vector
    const tunnelGroup = new THREE.Group();
    tunnelGroup.position.set(skyStartX, skyStartY, skyStartZ);
    tunnelGroup.quaternion.copy(_vfxQuat);
    fxGroup.add(tunnelGroup);

    const obsidianCone = new THREE.Mesh(SHARED_AIR_POP_CONE_GEO, obsidianShearMat);
    obsidianCone.rotation.x = Math.PI;
    obsidianCone.position.y = strikeLen * 0.25;
    obsidianCone.scale.set(2.4, strikeLen * 0.35, 2.4);
    tunnelGroup.add(obsidianCone);

    const crimsonCone = new THREE.Mesh(SHARED_AIR_POP_CONE_GEO, crimsonShearMat);
    crimsonCone.rotation.x = Math.PI;
    crimsonCone.position.y = strikeLen * 0.25;
    crimsonCone.scale.set(1.75, strikeLen * 0.32, 1.75);
    tunnelGroup.add(crimsonCone);

    const machRings: Array<{ mesh: THREE.Mesh; delay: number; baseScale: number }> = [];
    for (let i = 0; i < 5; i++) {
      const u = 0.14 + (i / 4) * 0.74;
      const ring = new THREE.Mesh(
        SHARED_SHOCKWAVE_RING_GEO,
        i % 2 === 0 ? whiteRingMat : crimsonRingMat
      );
      ring.position.set(0, u * strikeLen, 0);
      ring.rotation.x = Math.PI * 0.5;
      const baseScale = 1.15 + i * 0.36;
      ring.scale.setScalar(0.5);
      ring.visible = false;
      tunnelGroup.add(ring);
      machRings.push({
        mesh: ring,
        delay: (i / 4) * 0.24,
        baseScale,
      });
    }

    // 2. Dressrosa Climax Ground Mach Disc & Towering 22m Crimson-Gold Shock Dust Pillar
    const impactFloor = new THREE.Vector3(targetPos.x, 0.08, targetPos.z);

    const groundDisc = new THREE.Mesh(SHARED_MANGA_INK_RING_GEO, shockDiscMat);
    groundDisc.rotation.x = -Math.PI * 0.5;
    groundDisc.position.set(impactFloor.x, 0.12, impactFloor.z);
    groundDisc.scale.setScalar(1.0);
    groundDisc.visible = false;
    fxGroup.add(groundDisc);

    const dustPillarOuter = new THREE.Mesh(SHARED_TAPER_CYL_GEO, pillarCrimsonMat);
    dustPillarOuter.position.set(impactFloor.x, 0.08, impactFloor.z);
    dustPillarOuter.scale.set(3.2, 1.0, 3.2);
    dustPillarOuter.visible = false;
    fxGroup.add(dustPillarOuter);

    const dustPillarCore = new THREE.Mesh(SHARED_BEAM_CYL_GEO, pillarGoldMat);
    dustPillarCore.position.set(impactFloor.x, 0.08, impactFloor.z);
    dustPillarCore.scale.set(1.45, 1.0, 1.45);
    dustPillarCore.visible = false;
    fxGroup.add(dustPillarCore);

    let impacted = false;
    let boltsSpawned = 0;

    this.registerCustomFx(
      fxGroup,
      1.0,
      (dt, t) => {
        // Sequential Conqueror Haki lightning bolts crackling along the diagonal plunge (6 total)
        while (boltsSpawned < 6 && t >= boltsSpawned * 0.045) {
          const bIdx = boltsSpawned++;
          const u0 = (bIdx / 6) * 0.45;
          const u1 = Math.min(0.98, u0 + 0.48);
          const ang = bIdx * 1.047;
          const rad = 1.65;
          const ox = Math.cos(ang) * rad;
          const oz = Math.sin(ang) * rad;
          _boltStart.set(
            skyStartX + dirX * strikeLen * u0 + ox,
            Math.max(0.2, skyStartY + dirY * strikeLen * u0),
            skyStartZ + dirZ * strikeLen * u0 + oz
          );
          _boltEnd.set(
            skyStartX + dirX * strikeLen * u1 - ox * 0.65,
            Math.max(0.2, skyStartY + dirY * strikeLen * u1),
            skyStartZ + dirZ * strikeLen * u1 - oz * 0.65
          );
          this.spawnSimplexLightningBolt(_boltStart, _boltEnd, {
            colorHex: 0xdc2626,
            coreHex: 0x09090b,
            width: 0.36,
            displacement: 1.25,
            duration: 0.32,
            segments: 14,
            branches: bIdx % 2 === 0 ? 1 : 0,
          });
        }

        // Diagonal Pneumatic Mach-Cone Tunnel progression (t = 0.00 -> 0.36)
        const plungeT = Math.min(1, t / 0.36);
        const coneHeadY = strikeLen * (0.25 + 0.75 * plungeT);
        const coneLen = strikeLen * (0.35 + 0.6 * plungeT);
        const coneRad = 2.2 + plungeT * 2.1;
        obsidianCone.position.y = coneHeadY;
        obsidianCone.scale.set(coneRad, coneLen, coneRad);
        crimsonCone.position.y = coneHeadY;
        crimsonCone.scale.set(coneRad * 0.74, coneLen * 0.92, coneRad * 0.74);

        for (let i = 0; i < machRings.length; i++) {
          const mr = machRings[i];
          if (t < mr.delay) {
            mr.mesh.visible = false;
            continue;
          }
          mr.mesh.visible = true;
          const ringT = Math.min(1, (t - mr.delay) / 0.42);
          const ringEase = 1 - Math.pow(1 - ringT, 2.2);
          mr.mesh.scale.setScalar(mr.baseScale * (0.45 + ringEase * 1.95));
          mr.mesh.rotation.z += dt * (i % 2 === 0 ? 8.5 : -7.2);
        }

        const tunnelFade = t < 0.36 ? 1 : Math.max(0, 1 - (t - 0.36) / 0.44);
        whiteRingMat.opacity = 0.94 * tunnelFade;
        crimsonRingMat.opacity = 0.92 * tunnelFade;
        obsidianShearMat.opacity = 0.44 * tunnelFade;
        crimsonShearMat.opacity = 0.56 * tunnelFade;

        // Dressrosa City-Splitting Impact Climax (t >= 0.30)
        if (t >= 0.3) {
          if (!impacted) {
            impacted = true;
            this.spawnPlasmaDome(impactFloor, 0xdc2626, 0x09090b, 1.8, 15.5, 0.68);
            this.spawnPlasmaDome(impactFloor, 0xfef08a, 0xffffff, 1.3, 11.5, 0.54);
            this.spawnShockwave(impactFloor, 0xffffff, 2.2, 24.0, 0.56);
            this.spawnShockwave(impactFloor, 0xdc2626, 1.8, 22.0, 0.62);
            this.spawnShockwave(impactFloor, 0xfef08a, 1.4, 18.0, 0.48);
            this.spawnRockDebris(impactFloor, 24, 0xdc2626, 2.2);
            this.spawnHakiLightningBurst(impactFloor, 18, 0xdc2626);
          }

          const postT = (t - 0.3) / 0.7;
          const discEase = 1 - Math.pow(1 - Math.min(1, postT / 0.72), 2.5);
          groundDisc.visible = true;
          groundDisc.scale.setScalar(2.0 + discEase * 22.0);
          shockDiscMat.opacity = 0.78 * (1 - postT);

          const pillarRise = 1 - Math.pow(1 - Math.min(1, postT / 0.38), 2.8);
          const pillarH = 22.0 * (0.2 + 0.8 * pillarRise);
          const pillarExpand = 1.0 + postT * 1.15;
          dustPillarOuter.visible = true;
          dustPillarOuter.position.y = 0.08 + pillarH * 0.5;
          dustPillarOuter.scale.set(3.4 * pillarExpand, pillarH, 3.4 * pillarExpand);

          dustPillarCore.visible = true;
          dustPillarCore.position.y = 0.08 + pillarH * 0.46;
          dustPillarCore.scale.set(1.5 * pillarExpand, pillarH * 0.92, 1.5 * pillarExpand);

          const pillarFade = postT < 0.3 ? 1 : Math.max(0, 1 - (postT - 0.3) / 0.7);
          pillarCrimsonMat.opacity = 0.7 * pillarFade;
          pillarGoldMat.opacity = 0.84 * pillarFade;
        }
      },
      () => {
        for (let i = 0; i < disposables.length; i++) disposables[i].dispose();
      }
    );
  }

  /**
   * Awakened Big Mom (`bigmom_soul` Form 1) `Uy Quốc Bá Hải: Misery Hồng Liên Đại Trảm!`:
   * `20.5m` wide-area Soul Queen Cataclysm — 6 sky-to-ground violet-gold Zeus thunder pillars,
   * concentric crimson-gold Prometheus solar fire rings, and a blazing `28m` ground slash scar!
   */
  public spawnBigMomAwakenedSovereignCataclysm(
    casterPos: THREE.Vector3,
    targetPos: THREE.Vector3,
    yaw: number
  ): void {
    const centerFloor = _vfxPosA.set(casterPos.x, 0.08, casterPos.z);
    const fwdX = Math.sin(yaw);
    const fwdZ = Math.cos(yaw);
    const rightX = Math.cos(yaw);
    const rightZ = -Math.sin(yaw);

    // 1. Concentric 20.5m Soul Queen Prometheus Solar Fire & Sovereign Haki Dome + Rings!
    this.spawnPlasmaDome(centerFloor, 0xec4899, 0xfef08a, 2.0, 20.5, 0.68);
    this.spawnShockwave(centerFloor, 0xf97316, 1.8, 21.0, 0.58);
    this.spawnShockwave(centerFloor, 0xe879f9, 1.5, 18.5, 0.52);
    this.spawnShockwave(centerFloor, 0xfacc15, 1.2, 15.5, 0.45);
    this.spawnElementalSkillBurst(casterPos, 'fire', 1.75);
    this.spawnElementalSkillBurst(targetPos, 'lightning', 1.65);

    // 2. 6 Sky-to-Ground Violet-Gold Zeus Thunder Pillars around her & sweeping down the slash corridor!
    for (let i = 0; i < 6; i++) {
      const forwardDist = 4.2 + i * 5.2;
      const sideSign = i % 2 === 0 ? 1 : -1;
      const lateralOffset = sideSign * (3.2 + (i % 3) * 2.1);
      const px = casterPos.x + fwdX * forwardDist + rightX * lateralOffset;
      const pz = casterPos.z + fwdZ * forwardDist + rightZ * lateralOffset;
      _vfxPosB.set(px, 0.08, pz);
      const pillarHex = i % 2 === 0 ? 0xe879f9 : 0xfacc15;
      this.spawnEnergyPillar(_vfxPosB, pillarHex, 2.35, 21, 0.62);
      _boltStart.set(px + (Math.random() - 0.5) * 2.5, 21.0, pz + (Math.random() - 0.5) * 2.5);
      this.spawnSimplexLightningBolt(_boltStart, _vfxPosB, {
        colorHex: 0xe879f9,
        coreHex: 0xfef08a,
        width: 0.42,
        displacement: 1.35,
        duration: 0.44,
        segments: 16,
        branches: 2,
      });
    }

    // 3. Blazing 28m-long Molten Crimson-Violet Ground Slash Scar along the Sovereign Wave path!
    const root = new THREE.Group();
    root.position.set(casterPos.x + fwdX * 14.5, 0.11, casterPos.z + fwdZ * 14.5);
    root.rotation.y = yaw;

    const scarOuterMat = new THREE.MeshBasicMaterial({
      color: 0xf97316,
      transparent: true,
      opacity: 0.85,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const scarCoreMat = new THREE.MeshBasicMaterial({
      color: 0xfef08a,
      transparent: true,
      opacity: 0.95,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const violetRingMat = new THREE.MeshBasicMaterial({
      color: 0xe879f9,
      transparent: true,
      opacity: 0.82,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
      depthWrite: false,
    });

    const scarOuter = new THREE.Mesh(SHARED_SHATTER_PLANE_GEO, scarOuterMat);
    scarOuter.rotation.x = -Math.PI * 0.5;
    scarOuter.scale.set(3.8, 28.0, 1);
    root.add(scarOuter);

    const scarCore = new THREE.Mesh(SHARED_SHATTER_PLANE_GEO, scarCoreMat);
    scarCore.rotation.x = -Math.PI * 0.5;
    scarCore.position.y = 0.02;
    scarCore.scale.set(1.45, 27.2, 1);
    root.add(scarCore);

    const sovereignHalo = new THREE.Mesh(SHARED_SHOCKWAVE_RING_GEO, violetRingMat);
    sovereignHalo.rotation.x = Math.PI * 0.5;
    sovereignHalo.position.set(0, 0.25, -11.5);
    sovereignHalo.scale.setScalar(4.2);
    root.add(sovereignHalo);

    this.registerCustomFx(
      root,
      0.86,
      (t) => {
        const expand = Math.min(1, t / 0.25);
        scarOuter.scale.set(3.8 * (0.55 + expand * 0.65), 28.0 * expand, 1);
        scarCore.scale.set(1.45 * (0.6 + expand * 0.5), 27.2 * expand, 1);
        sovereignHalo.scale.setScalar(4.2 + t * 15.5);
        const fade = t < 0.48 ? 1 : Math.max(0, 1 - (t - 0.48) / 0.52);
        scarOuterMat.opacity = 0.85 * fade;
        scarCoreMat.opacity = 0.95 * fade;
        violetRingMat.opacity = 0.82 * fade;
      },
      () => {
        scarOuterMat.dispose();
        scarCoreMat.dispose();
        violetRingMat.dispose();
      }
    );
  }

  /**
   * 2-Hero Duo Union (`HỢP KÍCH SONG TƯỚNG`) & 3-Hero Triple Union (`HỢP KÍCH TAM TƯỚNG`)
   * 3D Converging Grand Union Assault:
   * - Dynamically renders 2 massive twin-helix converging beams (2-Hero) or 3 colossal tri-elemental
   *   converging beams (3-Hero) from every attacker straight into `targetPos`.
   * - Includes ground Haki summoning circles + vertical aura pillars at each hero's feet,
   *   white-hot additive plasma beams with traveling energy pulse rings & spiraling helix orbs,
   *   a central multi-color Supernova Singularity with interlocking tilted hero Haki orbital rings,
   *   12 Conqueror Haki lightning arcs, a 24m arena Mach shockwave disc, and a 38m Sky-Split Pillar!
   * - Zero geometry allocations per cast; every created material is disposed cleanly on expiry.
   */
  public spawnGrandUnionAssault(
    origins: Array<{ pos: THREE.Vector3; color: number }>,
    targetPos: THREE.Vector3,
    options?: { durationSec?: number; chargeFrac?: number }
  ): void {
    if (origins.length === 0) return;

    const durationSec = Math.max(1.2, options?.durationSec ?? 2.85);
    const chargeFrac = THREE.MathUtils.clamp(options?.chargeFrac ?? 0.24, 0.08, 0.45);
    const isDuo = origins.length === 2;
    const primaryColor = origins[0].color;
    const secondaryColor = origins[origins.length > 1 ? 1 : 0].color;
    const impactCenter = new THREE.Vector3(targetPos.x, Math.max(1.35, targetPos.y), targetPos.z);
    const impactFloor = new THREE.Vector3(targetPos.x, 0.1, targetPos.z);

    const root = new THREE.Group();
    const disposableMats: THREE.MeshBasicMaterial[] = [];
    const makeAdditiveMat = (colorHex: number, opacity: number): THREE.MeshBasicMaterial => {
      const m = new THREE.MeshBasicMaterial({
        color: colorHex,
        transparent: true,
        opacity,
        blending: THREE.AdditiveBlending,
        side: THREE.DoubleSide,
        depthWrite: false,
      });
      disposableMats.push(m);
      return m;
    };

    interface BeamRig {
      originFloor: THREE.Vector3;
      outerMesh: THREE.Mesh;
      coreMesh: THREE.Mesh;
      muzzleMesh: THREE.Mesh;
      outerMat: THREE.MeshBasicMaterial;
      coreMat: THREE.MeshBasicMaterial;
      muzzleMat: THREE.MeshBasicMaterial;
      groundRing: THREE.Mesh;
      hexRune: THREE.Mesh;
      auraPillar: THREE.Mesh;
      groundMat: THREE.MeshBasicMaterial;
      runeMat: THREE.MeshBasicMaterial;
      auraPillarMat: THREE.MeshBasicMaterial;
      pulseRings: THREE.Mesh[];
      pulseMat: THREE.MeshBasicMaterial;
      helixOrbs: THREE.Mesh[];
      helixMat: THREE.MeshBasicMaterial;
      length: number;
      baseOuterRadius: number;
      baseCoreRadius: number;
      colorHex: number;
      phaseOffset: number;
    }

    const beamRigs: BeamRig[] = [];
    const originDir = new THREE.Vector3();

    for (let i = 0; i < origins.length; i++) {
      const { pos, color } = origins[i];
      const floorPos = new THREE.Vector3(pos.x, 0.12, pos.z);

      // 1. Ground Haki Summoning Circle + Inner Hex Rune + Sleek Translucent Vertical Aura Pillar
      const groundMat = makeAdditiveMat(color, 0);
      const runeColor = _tmpColor.setHex(color).lerp(new THREE.Color(0xffffff), 0.45).getHex();
      const runeMat = makeAdditiveMat(runeColor, 0);
      const auraPillarMat = makeAdditiveMat(color, 0);

      const groundRing = new THREE.Mesh(SHARED_SHOCKWAVE_RING_GEO, groundMat);
      groundRing.rotation.x = Math.PI * 0.5;
      groundRing.position.copy(floorPos);
      groundRing.scale.setScalar(1.5);
      root.add(groundRing);

      const hexRune = new THREE.Mesh(SHARED_HEX_RUNE_GEO, runeMat);
      hexRune.rotation.x = Math.PI * 0.5;
      hexRune.position.set(floorPos.x, 0.16, floorPos.z);
      hexRune.scale.setScalar(1.05);
      root.add(hexRune);

      const auraPillar = new THREE.Mesh(SHARED_BEAM_CYL_GEO, auraPillarMat);
      auraPillar.position.set(floorPos.x, 7.0, floorPos.z);
      auraPillar.scale.set(0.58, 14.0, 0.58);
      root.add(auraPillar);

      // 2. Converging Elemental Beam Group oriented cleanly from hero origin -> target impact center
      originDir.subVectors(impactCenter, pos);
      const dist = Math.max(1.2, originDir.length());
      originDir.divideScalar(dist);

      const beamGroup = new THREE.Group();
      beamGroup.position.copy(pos);
      if (originDir.y < -0.999) {
        beamGroup.quaternion.setFromAxisAngle(new THREE.Vector3(1, 0, 0), Math.PI);
      } else {
        beamGroup.quaternion.setFromUnitVectors(_vfxUpAxis, originDir);
      }
      root.add(beamGroup);

      const outerMat = makeAdditiveMat(color, 0);
      const coreTint = _tmpColor.setHex(0xffffff).lerp(new THREE.Color(color), 0.14).getHex();
      const coreMat = makeAdditiveMat(coreTint, 0);
      const muzzleMat = makeAdditiveMat(0xffffff, 0.45);
      const pulseMat = makeAdditiveMat(runeColor, 0);
      const helixMat = makeAdditiveMat(color, 0);

      const baseOuterRadius = isDuo ? 0.76 : 0.64;
      const baseCoreRadius = isDuo ? 0.27 : 0.23;

      const outerMesh = new THREE.Mesh(SHARED_BEAM_CYL_GEO, outerMat);
      outerMesh.position.set(0, 0.025, 0);
      outerMesh.scale.set(baseOuterRadius, 0.05, baseOuterRadius);
      outerMesh.visible = false;
      beamGroup.add(outerMesh);

      const coreMesh = new THREE.Mesh(SHARED_BEAM_CYL_GEO, coreMat);
      coreMesh.position.set(0, 0.025, 0);
      coreMesh.scale.set(baseCoreRadius, 0.05, baseCoreRadius);
      coreMesh.visible = false;
      beamGroup.add(coreMesh);

      const muzzleMesh = new THREE.Mesh(SHARED_SPHERE_GEO, muzzleMat);
      muzzleMesh.scale.setScalar(0.18);
      beamGroup.add(muzzleMesh);

      // 4 Traveling Energy Ring Pulses sliding rapidly from origin -> target
      const pulseRings: THREE.Mesh[] = [];
      for (let r = 0; r < 4; r++) {
        const ring = new THREE.Mesh(SHARED_SHOCKWAVE_RING_GEO, pulseMat);
        ring.rotation.x = Math.PI * 0.5;
        ring.scale.setScalar(baseOuterRadius * 1.45);
        ring.visible = false;
        beamGroup.add(ring);
        pulseRings.push(ring);
      }

      // Spiraling Twin-Helix / Elemental Orbit Nodes wrapping around each converging beam
      const helixCount = isDuo ? 4 : 2;
      const helixOrbs: THREE.Mesh[] = [];
      for (let h = 0; h < helixCount; h++) {
        const orb = new THREE.Mesh(SHARED_SPHERE_GEO, helixMat);
        orb.scale.setScalar(isDuo ? 0.34 : 0.26);
        orb.visible = false;
        beamGroup.add(orb);
        helixOrbs.push(orb);
      }

      beamRigs.push({
        originFloor: floorPos,
        outerMesh,
        coreMesh,
        muzzleMesh,
        outerMat,
        coreMat,
        muzzleMat,
        groundRing,
        hexRune,
        auraPillar,
        groundMat,
        runeMat,
        auraPillarMat,
        pulseRings,
        pulseMat,
        helixOrbs,
        helixMat,
        length: dist,
        baseOuterRadius,
        baseCoreRadius,
        colorHex: color,
        phaseOffset: i * ((Math.PI * 2) / Math.max(1, origins.length)),
      });

      // Immediate origin burst so every attacker visually ignites on frame 1!
      this.spawnJumpForceTagBurst(floorPos, color);
      this.spawnShockwave(floorPos, color, 0.85, 5.2, 0.52);
      this.spawnSkillLight(pos, color, 4.8, 18, 0.9);
    }

    // 3. Central Multi-Color Converging Supernova Singularity at `targetPos`
    const supernovaGroup = new THREE.Group();
    supernovaGroup.position.copy(impactCenter);
    supernovaGroup.visible = false;
    root.add(supernovaGroup);

    const coreNovaMat = makeAdditiveMat(0xfffbeb, 0.96);
    const outerNovaMat = makeAdditiveMat(0xf59e0b, 0.72);
    const coreNova = new THREE.Mesh(SHARED_SPHERE_GEO, coreNovaMat);
    coreNova.scale.setScalar(0.8);
    supernovaGroup.add(coreNova);

    const outerNova = new THREE.Mesh(SHARED_SPHERE_GEO, outerNovaMat);
    outerNova.scale.setScalar(1.15);
    supernovaGroup.add(outerNova);

    const orbitalTiltPresets: Array<[number, number]> = [
      [0.48, 0.22],
      [-0.58, 0.85],
      [1.18, -0.45],
    ];
    const orbitalRings: Array<{
      mesh: THREE.Mesh;
      mat: THREE.MeshBasicMaterial;
      speed: number;
    }> = [];
    for (let i = 0; i < origins.length; i++) {
      const ringMat = makeAdditiveMat(origins[i].color, 0.92);
      const ringMesh = new THREE.Mesh(SHARED_SHOCKWAVE_RING_GEO, ringMat);
      const preset = orbitalTiltPresets[i % orbitalTiltPresets.length];
      ringMesh.rotation.set(preset[0], preset[1], i * 0.7);
      ringMesh.scale.setScalar(1.8);
      supernovaGroup.add(ringMesh);
      orbitalRings.push({
        mesh: ringMesh,
        mat: ringMat,
        speed: (i % 2 === 0 ? 1 : -1) * (5.2 + i * 1.6),
      });
    }

    // 4. Climax Horizontal 24m Mach Shockwave Disc + 38m Golden-Prismatic Sky-Split Pillar
    const machDiscMat = makeAdditiveMat(0xfef08a, 0);
    const machDisc = new THREE.Mesh(SHARED_SHOCKWAVE_RING_GEO, machDiscMat);
    machDisc.rotation.x = Math.PI * 0.5;
    machDisc.position.set(impactFloor.x, 0.24, impactFloor.z);
    machDisc.scale.setScalar(2.0);
    machDisc.visible = false;
    root.add(machDisc);

    const machHaloMat = makeAdditiveMat(primaryColor, 0);
    const machHalo = new THREE.Mesh(SHARED_THIN_TORUS_GEO, machHaloMat);
    machHalo.rotation.x = Math.PI * 0.5;
    machHalo.position.set(impactFloor.x, 0.34, impactFloor.z);
    machHalo.scale.setScalar(2.0);
    machHalo.visible = false;
    root.add(machHalo);

    const skyPillarOuterMat = makeAdditiveMat(0xf59e0b, 0);
    const skyPillarCoreMat = makeAdditiveMat(0xffffff, 0);
    const skyPillarOuter = new THREE.Mesh(SHARED_BEAM_CYL_GEO, skyPillarOuterMat);
    skyPillarOuter.position.set(impactFloor.x, 19.0, impactFloor.z);
    skyPillarOuter.scale.set(3.2, 38.0, 3.2);
    skyPillarOuter.visible = false;
    root.add(skyPillarOuter);

    const skyPillarCore = new THREE.Mesh(SHARED_BEAM_CYL_GEO, skyPillarCoreMat);
    skyPillarCore.position.set(impactFloor.x, 19.0, impactFloor.z);
    skyPillarCore.scale.set(1.35, 38.0, 1.35);
    skyPillarCore.visible = false;
    root.add(skyPillarCore);

    let lightningStage = 0;
    let climaxDetonated = false;

    const spawnConquerorBolts = (count: number, radiusSpread: number): void => {
      for (let b = 0; b < count; b++) {
        const ang = (b / count) * Math.PI * 2 + Math.random() * 0.5;
        const rad = radiusSpread * (0.65 + Math.random() * 0.55);
        const boltColor = origins[b % origins.length].color;
        _boltStart.set(
          impactCenter.x + Math.cos(ang) * 0.8,
          impactCenter.y + (Math.random() - 0.3) * 2.2,
          impactCenter.z + Math.sin(ang) * 0.8
        );
        _boltEnd.set(
          impactCenter.x + Math.cos(ang) * rad,
          0.25 + Math.random() * 5.2,
          impactCenter.z + Math.sin(ang) * rad
        );
        this.spawnSimplexLightningBolt(_boltStart, _boltEnd, {
          colorHex: b % 2 === 0 ? 0xfacc15 : boltColor,
          coreHex: 0x09090b,
          width: 0.38,
          displacement: 1.45,
          duration: 0.34,
          segments: 14,
          branches: 1,
        });
      }
    };

    const beamSpan = Math.max(0.12, 0.62 - chargeFrac);
    const boltT1 = chargeFrac + beamSpan * 0.22;
    const boltT2 = chargeFrac + beamSpan * 0.6;
    const boltT3 = Math.min(0.61, chargeFrac + beamSpan * 0.92);

    this.registerCustomFx(
      root,
      durationSec,
      (dt, t) => {
        // Phase 1 (t < chargeFrac): Clear 3-hero charge-up
        // Phase 2 (chargeFrac <= t < 0.72): Synchronized 3-beam convergence
        // Phase 3 (t >= 0.62): Climax Supernova Detonation + taper fade (0.72 -> 1.0)
        const beamActive = t >= chargeFrac;
        const chargeRamp = Math.min(1, t / 0.12);
        const chargeT = Math.min(1, t / chargeFrac);
        const shootT = t < chargeFrac ? 0 : Math.min(1, (t - chargeFrac) / 0.14);
        const shootEase = 1 - Math.pow(1 - shootT, 3);
        const beamFade = t < 0.72 ? 1 : Math.max(0, 1 - (t - 0.72) / 0.28);
        const pulseBeat = 1 + Math.sin(t * 42) * 0.14;
        const postFrac = beamActive ? (t - chargeFrac) / Math.max(0.01, 1 - chargeFrac) : 0;

        for (let i = 0; i < beamRigs.length; i++) {
          const rig = beamRigs[i];
          const curLen = beamActive ? Math.max(0.05, rig.length * shootEase) : 0.05;
          const swell = (0.75 + 0.52 * Math.sin(Math.min(1, postFrac * 1.45) * Math.PI)) * pulseBeat;
          const outerRad = rig.baseOuterRadius * swell * (0.45 + 0.55 * beamFade);
          const coreRad = rig.baseCoreRadius * (0.9 + 0.25 * pulseBeat) * beamFade;

          rig.outerMesh.visible = beamActive && beamFade > 0.01;
          rig.outerMesh.position.y = curLen * 0.5;
          rig.outerMesh.scale.set(outerRad, curLen, outerRad);
          rig.outerMat.opacity = beamActive ? 0.86 * beamFade : 0;

          rig.coreMesh.visible = beamActive && beamFade > 0.01;
          rig.coreMesh.position.y = curLen * 0.5;
          rig.coreMesh.scale.set(coreRad, curLen, coreRad);
          rig.coreMat.opacity = beamActive ? 0.98 * beamFade : 0;

          const muzzleScale = beamActive
            ? (0.92 + 0.28 * Math.sin(Math.min(1, postFrac * 1.3) * Math.PI)) * pulseBeat * beamFade
            : (0.18 + 0.74 * chargeT) * (0.94 + 0.06 * Math.sin(t * 42));
          rig.muzzleMesh.scale.setScalar(muzzleScale);
          rig.muzzleMat.opacity = beamActive ? 0.95 * beamFade : 0.45 + 0.5 * chargeT;

          // Ground summoning circle + hex rune + sleek translucent vertical aura pillar
          const circleScale = 1.5 + Math.min(1, t / Math.max(0.14, chargeFrac)) * 2.1;
          rig.groundRing.scale.setScalar(circleScale);
          rig.groundRing.rotation.z += dt * 3.8;
          rig.groundMat.opacity = 0.92 * chargeRamp * beamFade;

          rig.hexRune.scale.setScalar(circleScale * 0.74);
          rig.hexRune.rotation.z -= dt * 5.2;
          rig.runeMat.opacity = 0.86 * chargeRamp * beamFade;

          const pillarRad = 0.58 * (0.86 + 0.26 * Math.sin(Math.min(1, t * 1.5) * Math.PI)) * (beamActive ? beamFade : 0.75 + 0.25 * chargeT);
          rig.auraPillar.scale.set(pillarRad, 14.0, pillarRad);
          rig.auraPillarMat.opacity = Math.min(0.24, 0.24 * chargeRamp * beamFade);

          // Sliding energy pulse rings from origin -> target (active only after beam launch)
          for (let r = 0; r < rig.pulseRings.length; r++) {
            const frac = (postFrac * 2.75 + r / rig.pulseRings.length) % 1;
            const ring = rig.pulseRings[r];
            ring.visible = beamActive && frac <= shootEase && beamFade > 0.05;
            ring.position.y = rig.length * frac;
            const ringR = rig.baseOuterRadius * (1.3 + Math.sin(frac * Math.PI) * 0.95);
            ring.scale.setScalar(ringR);
            ring.rotation.z += dt * 9.0;
          }
          rig.pulseMat.opacity = beamActive ? 0.9 * beamFade : 0;

          // Spiraling twin-helix / elemental energy orbs racing along the beam
          const helixOrbitRadius = isDuo ? rig.baseOuterRadius * 1.75 : rig.baseOuterRadius * 1.35;
          for (let h = 0; h < rig.helixOrbs.length; h++) {
            const frac = (postFrac * 2.1 + h / rig.helixOrbs.length) % 1;
            const orb = rig.helixOrbs[h];
            orb.visible = beamActive && frac <= shootEase && beamFade > 0.05;
            const swirlAngle = frac * Math.PI * 6 + t * 14 + rig.phaseOffset + h * Math.PI;
            orb.position.set(
              Math.cos(swirlAngle) * helixOrbitRadius,
              rig.length * frac,
              Math.sin(swirlAngle) * helixOrbitRadius
            );
          }
          rig.helixMat.opacity = beamActive ? 0.92 * beamFade : 0;
        }

        // Central Supernova Singularity growth (0.8m -> 6.8m) & interlocking hero Haki orbital rings
        if (beamActive) {
          supernovaGroup.visible = true;
          const novaGrow = Math.min(1, Math.max(0, (t - chargeFrac) / Math.max(0.14, 0.72 - chargeFrac)));
          const novaEase = 1 - Math.pow(1 - novaGrow, 2.4);
          const novaFade = beamFade;
          const coreScale = 0.8 + novaEase * 5.2 * (0.94 + Math.sin(t * 36) * 0.06);
          const outerScale = 1.15 + novaEase * 6.45;
          coreNova.scale.setScalar(coreScale);
          outerNova.scale.setScalar(outerScale);
          coreNovaMat.opacity = 0.96 * novaFade;
          outerNovaMat.opacity = 0.68 * novaFade;

          for (let i = 0; i < orbitalRings.length; i++) {
            const orb = orbitalRings[i];
            orb.mesh.rotation.z += dt * orb.speed;
            orb.mesh.rotation.y += dt * (orb.speed * 0.45);
            orb.mesh.scale.setScalar(1.8 + novaEase * (5.6 + i * 0.85));
            orb.mat.opacity = 0.92 * novaFade;
          }
        } else {
          supernovaGroup.visible = false;
        }

        // Staged Conqueror Haki Lightning Arcs (12 bolts total across 3 crisp waves during Phase 2)
        if (lightningStage === 0 && t >= boltT1) {
          lightningStage = 1;
          spawnConquerorBolts(4, 10.5);
          this.spawn3DLightningArcs(impactCenter, 8, primaryColor, 1.85);
        } else if (lightningStage === 1 && t >= boltT2) {
          lightningStage = 2;
          spawnConquerorBolts(4, 13.5);
          this.spawn3DLightningArcs(impactCenter, 10, 0xfacc15, 2.15);
        } else if (lightningStage === 2 && t >= boltT3) {
          lightningStage = 3;
          spawnConquerorBolts(4, 16.0);
        }

        // Phase 3: Climax Shockwave Dome + 38m Sky-Split Pillar detonation at t >= 0.62!
        if (!climaxDetonated && t >= 0.62) {
          climaxDetonated = true;
          machDisc.visible = true;
          machHalo.visible = true;
          skyPillarOuter.visible = true;
          skyPillarCore.visible = true;

          this.spawnPlasmaDome(impactFloor, primaryColor, 0xffffff, 2.0, 15.5, 0.72);
          this.spawnPlasmaDome(impactFloor, 0xf59e0b, 0xfffbeb, 1.5, 11.8, 0.58);
          this.spawnShockwave(impactFloor, 0xfef08a, 2.0, 24.0, 0.68);
          this.spawnShockwave(impactFloor, primaryColor, 1.8, 21.0, 0.62);
          this.spawnShockwave(impactFloor, secondaryColor, 1.5, 18.0, 0.55);
          this.spawnGalaxyImpactDome(impactFloor, 0xfacc15, primaryColor);
          this.spawnFireExplosion(impactCenter, primaryColor, isDuo ? 1.65 : 2.0);
          this.spawnHakiLightningBurst(impactFloor, isDuo ? 16 : 20, 0xfacc15);
          this.spawnRockDebris(impactFloor, 18, 0xfbbf24, 1.75);
        }

        if (climaxDetonated) {
          const cT = Math.min(1, (t - 0.62) / 0.38);
          const cEase = 1 - Math.pow(1 - cT, 2.6);
          const cFade = cT < 0.35 ? 1 : Math.max(0, 1 - (cT - 0.35) / 0.65);

          // 24m horizontal Mach shockwave disc sweeping across the arena floor
          const discScale = 2.0 + cEase * 22.0;
          machDisc.scale.set(discScale, discScale, 1.0);
          machDiscMat.opacity = 0.92 * cFade;

          machHalo.scale.setScalar(2.2 + cEase * 23.5);
          machHaloMat.opacity = 0.85 * cFade;

          // 38m towering golden-prismatic sky-split beam
          const skyRad = (3.4 + Math.sin(cT * Math.PI) * 2.2) * (0.4 + 0.6 * cFade);
          const skyCoreRad = 1.45 * cFade;
          skyPillarOuter.scale.set(skyRad, 38.0, skyRad);
          skyPillarOuterMat.opacity = 0.82 * cFade;
          skyPillarCore.scale.set(skyCoreRad, 38.0, skyCoreRad);
          skyPillarCoreMat.opacity = 0.96 * cFade;
        }
      },
      () => {
        for (let i = 0; i < disposableMats.length; i++) {
          disposableMats[i].dispose();
        }
      }
    );
  }

  private rebuildCataclysmBolts(cat: PooledConquerorCataclysm, progress: number): void {
    const clear = this.clearSide(cat.origin);
    const count = clear === null ? cat.boltCount : Math.ceil(cat.boltCount * 0.6);
    const expand = 0.42 + Math.min(1, progress * 2.2) * 0.58;
    const thicknessFade = Math.max(0.35, 1.0 - progress * 0.58);
    const coreR = (clear === null ? 0.068 : 0.04) * thicknessFade;
    const glowR = coreR * 1.72;
    const originY = Math.max(1.2, cat.origin.y + 1.45);
    let instIdx = 0;

    for (let b = 0; b < count; b++) {
      const any = (b / count) * Math.PI * 2 + (nextPooledRng(cat) - 0.5) * 0.36;
      // Close up they fan out behind the fighter, whose body and face stay free.
      const ang = clear === null ? any : aside(any, clear, b % 3 === 0 ? 1.35 : 1.75);
      const dist = cat.radius * expand * (0.44 + nextPooledRng(cat) * 0.56);
      const isSkyStrike = b % 3 === 0;

      if (isSkyStrike) {
        // Colossal sky-to-ground Conqueror Haki lightning pillar slamming around the perimeter
        const topDist = dist * (0.62 + nextPooledRng(cat) * 0.28);
        _boltStart.set(
          Math.cos(ang) * topDist,
          7.5 + nextPooledRng(cat) * 6.5,
          Math.sin(ang) * topDist
        );
        _boltEnd.set(
          Math.cos(ang + (nextPooledRng(cat) - 0.5) * 0.25) * dist,
          0.05,
          Math.sin(ang + (nextPooledRng(cat) - 0.5) * 0.25) * dist
        );
      } else {
        // Violent 360-degree radiating Conqueror bolt erupting from hero & grounding sharply into arena floor!
        const startR = 0.4 + nextPooledRng(cat) * 0.75;
        _boltStart.set(
          Math.cos(ang) * startR,
          originY + (nextPooledRng(cat) - 0.35) * 1.4,
          Math.sin(ang) * startR
        );
        const endAng = ang + (nextPooledRng(cat) - 0.5) * 0.42;
        _boltEnd.set(
          Math.cos(endAng) * dist,
          0.05,
          Math.sin(endAng) * dist
        );
      }

      const arcLift = isSkyStrike ? 0 : 1.4 + nextPooledRng(cat) * 2.8;
      instIdx = writePooledInstancedBolt(
        cat.coreMesh,
        cat.glowMesh,
        instIdx,
        CATACLYSM_SEGS_PER_BOLT,
        _boltStart,
        _boltEnd,
        coreR,
        glowR,
        0.22,
        arcLift,
        0.05,
        0x070205,
        cat.glowHex,
        cat
      );
    }

    cat.coreMesh.count = instIdx;
    cat.glowMesh.count = instIdx;
    cat.coreMesh.instanceMatrix.needsUpdate = true;
    cat.glowMesh.instanceMatrix.needsUpdate = true;
    if (cat.coreMesh.instanceColor) cat.coreMesh.instanceColor.needsUpdate = true;
    if (cat.glowMesh.instanceColor) cat.glowMesh.instanceColor.needsUpdate = true;
  }

  private rebuildToonStarConquerorSparks(
    burst: PooledGear5ToonStarBurst,
    progress: number
  ): void {
    const reach = burst.scale * (2.25 + progress * 1.55);
    const coreR = 0.036 * burst.scale * (1.0 - progress * 0.42);
    const glowR = coreR * 2.05;
    let instIdx = 0;
    let branchCursor = 0;

    for (let b = 0; b < TOON_HAKI_BOLT_COUNT; b++) {
      const ang = (b / TOON_HAKI_BOLT_COUNT) * Math.PI * 2 + (nextPooledRng(burst) - 0.5) * 0.65;
      const elev = (nextPooledRng(burst) - 0.2) * 1.75 * burst.scale;
      const boltReach = reach * (0.82 + nextPooledRng(burst) * 0.42);
      const glowHex = b % 2 === 0 ? 0xff1e3c : 0xef4444;
      _boltStart.set(
        Math.cos(ang) * 0.16 * burst.scale,
        0,
        Math.sin(ang) * 0.16 * burst.scale
      );
      _boltEnd.set(
        Math.cos(ang) * boltReach,
        Math.max(burst.floorLocalY, elev),
        Math.sin(ang) * boltReach
      );
      instIdx = writePooledInstancedBolt(
        burst.coreMesh,
        burst.glowMesh,
        instIdx,
        TOON_HAKI_SEGS_PER_BOLT,
        _boltStart,
        _boltEnd,
        coreR,
        glowR,
        0.32,
        0.38 * burst.scale,
        burst.floorLocalY,
        0x070309,
        glowHex,
        burst
      );

      // Fork a crisp branching red-black Haoshoku tendril off 3 of the 5 bolts!
      if (branchCursor < TOON_HAKI_BRANCH_COUNT && b % 2 === 0) {
        branchCursor++;
        const forkPivot = 3 * 3;
        _vfxPosA.set(
          _vfxBoltPts[forkPivot],
          _vfxBoltPts[forkPivot + 1],
          _vfxBoltPts[forkPivot + 2]
        );
        const forkAng = ang + (branchCursor % 2 === 0 ? 1 : -1) * (0.65 + nextPooledRng(burst) * 0.55);
        const forkLen = boltReach * (0.52 + nextPooledRng(burst) * 0.25);
        _vfxPosB.set(
          _vfxPosA.x + Math.cos(forkAng) * forkLen,
          Math.max(burst.floorLocalY, _vfxPosA.y + (nextPooledRng(burst) - 0.3) * 1.15 * burst.scale),
          _vfxPosA.z + Math.sin(forkAng) * forkLen
        );
        instIdx = writePooledInstancedBolt(
          burst.coreMesh,
          burst.glowMesh,
          instIdx,
          TOON_HAKI_SEGS_PER_BRANCH,
          _vfxPosA,
          _vfxPosB,
          coreR * 0.68,
          glowR * 0.74,
          0.28,
          0.18 * burst.scale,
          burst.floorLocalY,
          0x070309,
          0xff1e3c,
          burst
        );
      }
    }

    burst.coreMesh.count = instIdx;
    burst.glowMesh.count = instIdx;
    burst.coreMesh.instanceMatrix.needsUpdate = true;
    burst.glowMesh.instanceMatrix.needsUpdate = true;
    if (burst.coreMesh.instanceColor) burst.coreMesh.instanceColor.needsUpdate = true;
    if (burst.glowMesh.instanceColor) burst.glowMesh.instanceColor.needsUpdate = true;
  }

  /**
   * 100% Object-Pooled 360-Degree Conqueror's Haki Transformation Cataclysm!
   * Triggered on Gear 5 Transform, Zoro King of Hell, Kaido Hybrid/Flame Dragon, Loki & Yonko Awakenings:
   * - Up to 16 colossal 2-layer 3D jagged Conqueror Haki bolts (pitch-black `#050005` inner core +
   *   blazing `glowHex` outer glow) radiating outward & striking the ground, re-jittering over `0.85s`
   * - Expanding 360-degree ground shockwave ring (`radius` sweep) + scorched crimson-black impact ring
   * - Radial burst of crimson-gold spark embers & rising dust debris (0 GC, 0 PointLight!)
   */
  public spawnConquerorTransformCataclysm(
    pos: THREE.Vector3,
    radius = 14,
    glowHex = 0xff002b,
    boltCount = 16
  ): void {
    let slot = this.conquerorCataclysmPool.find((c) => !c.active);
    if (!slot) {
      slot = this.conquerorCataclysmPool[this.cataclysmCursor++ % this.conquerorCataclysmPool.length];
    }
    if (!slot) return;

    const safeRadius = Math.max(4, radius);
    const safeBolts = Math.max(4, Math.min(CATACLYSM_MAX_BOLTS, Math.round(boltCount)));
    const softenedGlow = softenConquerorCrimsonHex(glowHex);

    slot.active = true;
    slot.life = 0;
    slot.maxLife = 0.85;
    slot.regenTimer = 0.105;
    slot.radius = safeRadius;
    slot.glowHex = softenedGlow;
    slot.boltCount = safeBolts;
    slot.origin.set(pos.x, pos.y, pos.z);

    slot.group.position.set(pos.x, 0, pos.z);
    slot.scorchRimMat.color.setHex(slot.glowHex);
    slot.shockTorusMat.color.setHex(slot.glowHex);
    slot.scorchRingMesh.scale.setScalar(1.4);
    slot.scorchRimMesh.scale.setScalar(1.55);
    slot.shockTorusMesh.scale.set(1.2, 1.2, 2.4);
    slot.group.visible = true;

    this.rebuildCataclysmBolts(slot, 0);

    // Pooled 360-degree shockwave rings + crimson-gold embers + rising dust debris (ZERO GC / ZERO PointLight)
    _vfxPosA.set(pos.x, 0.08, pos.z);
    this.spawnShockwave(_vfxPosA, slot.glowHex, 1.4, safeRadius * 1.05, 0.58);
    this.spawnShockwave(_vfxPosA, 0xfef08a, 1.0, safeRadius * 0.78, 0.46);
    this.spawnSkillLight(pos, slot.glowHex, 2.6, safeRadius, 0.42);
    this.spawnRockDebris(_vfxPosA, 10, slot.glowHex, 1.25);
    this.spawnGroundCrater(_vfxPosA, Math.max(3.6, safeRadius * 0.55), softenedGlow, 2.8);
    // GPU glowing crack web + (crimson Haki only) cracked sky dome; upgrades a burst spawned here this frame.
    const formCrimson = ((glowHex >> 16) & 255) > 150 && ((glowHex >> 8) & 255) < 90 && (glowHex & 255) < 110;
    const formFx = this.formFxSystem();
    formFx.lowDetail = this.reducedStrikeFx;
    formFx.cataclysm(pos, safeRadius, softenedGlow, formCrimson);

    _vfxPosB.set(pos.x, pos.y + 1.25, pos.z);
    this.fireQuarksBurst(this.quarksEmberPool, this.emberCursor++, _vfxPosB, slot.glowHex, 0, 0, 1.45);
    this.fireQuarksBurst(this.quarksSparkPool, this.sparkCursor++, _vfxPosB, 0xfef08a, 0, 0, 1.35);

    for (let d = 0; d < 8; d++) {
      const ang = (d / 8) * Math.PI * 2 + nextPooledRng(slot) * 0.35;
      const dist = 1.4 + nextPooledRng(slot) * 2.2;
      _vfxPosC.set(pos.x + Math.cos(ang) * dist, 0.35, pos.z + Math.sin(ang) * dist);
      _vfxVel.set(Math.cos(ang) * (safeRadius * 0.65), 1.8 + nextPooledRng(slot) * 2.2, Math.sin(ang) * (safeRadius * 0.65));
      this.spawnSprite('cloud', _vfxPosC, {
        color: d % 2 === 0 ? 0xd6d3d1 : 0xfef3c7,
        startScale: 1.4,
        endScale: 3.9,
        maxLife: 0.56,
        vel: _vfxVel,
        spin: (d % 2 === 0 ? 1 : -1) * 3.2,
        opacity: 0.48,
      });
    }
  }

  /** The air bursts where something fast turns or sets off: at every bend of the Snakeman's arm, behind every heavy fist. */
  public spawnAirPopRing(pos: THREE.Vector3, dir: THREE.Vector3, accentHex = 0xff002b, scale = 1.0): void {
    this.moves.airPop(pos, Math.atan2(dir.x, dir.z), accentHex, Math.max(0.35, scale));
  }

  /**
   * 100% Object-Pooled Luffy Gear 5 Nika Impact Burst (`Gear5ToonStarBurst`)!
   * Triggered when Gear 5 lands M1 / Skill / White Star Gun strikes:
   * - 6 bouncing golden-white 3D Toon Star polyhedra flying outward with elastic floor rebound
   * - Crisp black-and-white manga ink impact ring
   * - 3 snapping crimson-black (`#050005` + `#ff002b`) Conqueror Haki lightning sparks (0 GC!)
   */
  public spawnGear5ToonStarBurst(pos: THREE.Vector3, scale = 1.0): void {
    let slot = this.gear5ToonStarPool.find((b) => !b.active);
    if (!slot) {
      slot = this.gear5ToonStarPool[this.toonStarCursor++ % this.gear5ToonStarPool.length];
    }
    if (!slot) return;

    const safeScale = Math.max(0.45, scale);
    const centerY = Math.max(0.45, pos.y);
    slot.active = true;
    slot.life = 0;
    slot.maxLife = 0.56;
    slot.regenTimer = 0.042;
    slot.scale = safeScale;
    slot.floorLocalY = 0.14 - centerY;

    slot.group.position.set(pos.x, centerY, pos.z);
    slot.group.visible = true;

    for (let s = 0; s < slot.stars.length; s++) {
      const star = slot.stars[s];
      const ang = (s / slot.stars.length) * Math.PI * 2 + (nextPooledRng(slot) - 0.5) * 0.55;
      const spd = (3.4 + nextPooledRng(slot) * 3.8) * safeScale;
      star.mesh.position.set(0, 0, 0);
      star.vel.set(
        Math.cos(ang) * spd,
        (3.2 + nextPooledRng(slot) * 4.4) * safeScale,
        Math.sin(ang) * spd
      );
      star.spin.set(
        (nextPooledRng(slot) - 0.5) * 14,
        (nextPooledRng(slot) - 0.5) * 16,
        (nextPooledRng(slot) - 0.5) * 18
      );
      star.baseScale = (0.58 + nextPooledRng(slot) * 0.34) * safeScale;
      star.squash = 0.25;
      star.mesh.scale.setScalar(star.baseScale * 0.5);
    }

    slot.goldMat.opacity = 1;
    slot.whiteMat.opacity = 1;

    slot.inkGroup.visible = true;
    slot.inkGroup.rotation.set(
      (nextPooledRng(slot) - 0.5) * 0.65,
      nextPooledRng(slot) * Math.PI * 2,
      (nextPooledRng(slot) - 0.5) * 0.45
    );
    slot.inkBlackRingMesh.scale.setScalar(safeScale * 0.5);
    slot.inkWhiteRingMesh.scale.setScalar(safeScale * 0.42);
    slot.inkBlackRingMat.opacity = 0.94;
    slot.inkWhiteRingMat.opacity = 0.98;

    // Sharp electric crimson Haoshoku shock ring snapping outward on Gear 5 punch impacts!
    this.spawnShockwave(
      pos,
      0xff1e3c,
      0.34 * safeScale,
      3.85 * safeScale,
      0.22,
      (nextPooledRng(slot) - 0.5) * 0.75
    );

    this.rebuildToonStarConquerorSparks(slot, 0);
  }

  public spawnMobaTowerShot(
    from: THREE.Vector3,
    to: THREE.Vector3,
    team: 1 | 2
  ): void {
    let slot = this.mobaTowerShotPool.find((s) => !s.active);
    if (!slot) {
      slot = this.mobaTowerShotPool[this.mobaTowerShotCursor++ % this.mobaTowerShotPool.length];
    }
    if (!slot) return;
    const colorHex = team === 1 ? 0x38bdf8 : 0xef4444;
    const secondaryHex = team === 1 ? 0x93c5fd : 0xf97316;
    const accentHex = 0xfef08a;
    slot.active = true;
    slot.life = 0;
    slot.maxLife = 0.34;
    slot.colorHex = colorHex;
    slot.secondaryHex = secondaryHex;
    slot.from.copy(from);
    slot.to.copy(to);
    slot.coreMat.color.setHex(0xfffbeb);
    slot.haloMat.color.setHex(colorHex);
    slot.ringAMat.color.setHex(accentHex);
    slot.ringBMat.color.setHex(colorHex);
    slot.tailMat.color.setHex(secondaryHex);
    slot.ribbonMat.color.setHex(secondaryHex);
    slot.ringAMesh.rotation.set(0.65, 0.35, 0);
    slot.ringBMesh.rotation.set(-0.65, -0.35, 0.8);
    slot.tailMesh.rotation.set(0, Math.PI, 0);
    slot.ribbonGroup.rotation.set(0, 0, 0);
    slot.group.scale.setScalar(0.75);
    slot.group.position.copy(from);
    slot.group.lookAt(to);
    slot.group.visible = true;

    this.spawnShockwave(from, colorHex, 0.38, 2.4, 0.2, Math.PI * 0.35, 0.9);
    this.spawnSprite('impact', from, {
      color: accentHex,
      startScale: 1.5,
      endScale: 0.45,
      maxLife: 0.16,
      opacity: 0.95,
    });
    this.spawnSkillLight(from, colorHex, 3.8, 12, 0.22);
  }

  /**
   * Tower / nexus collapse: shock, cracks, debris, smoke column, embers; tinted by the destroying
   * hero when known. Deduplicated (the structure sync and the event may both report it).
   */
  public spawnMobaTowerDestroyBurst(
    pos: THREE.Vector3,
    opts?: { heroId?: FighterId; formTier?: number; nexus?: boolean; allyDestroyed?: boolean }
  ): void {
    const lk = opts?.heroId ? MobaMomentFx.look(opts.heroId, opts.formTier ?? 0) : null;
    const nexus = opts?.nexus === true;
    const gy = Math.max(0, pos.y - 0.5);
    // Team colour = the side that lost the structure.
    const team = opts?.allyDestroyed ? 0x38bdf8 : 0xff4d4d;
    if (!this.mobaMoments.towerCollapse(pos.x, gy, pos.z, nexus, lk, team)) return;
    _vfxPosA.set(pos.x, Math.max(0.2, pos.y), pos.z);
    this.spawnFireExplosion(_vfxPosA, 0xf97316, nexus ? 2.6 : 1.6);
    if (!this.reducedStrikeFx) this.spawnRockDebris(_vfxPosA, nexus ? 18 : 10, 0x94a3b8, nexus ? 2 : 1.4);
    this.spawnSkillLight(_vfxPosA, lk?.mid ?? 0xf97316, nexus ? 7 : 5, nexus ? 24 : 16, nexus ? 0.7 : 0.45);
  }

  public spawnMobaRespawnRing(pos: THREE.Vector3, colorHex: number): void {
    let slot = this.mobaRespawnRingPool.find((r) => !r.active);
    if (!slot) {
      slot = this.mobaRespawnRingPool[this.mobaRespawnRingCursor++ % this.mobaRespawnRingPool.length];
    }
    if (!slot) return;
    slot.active = true;
    slot.life = 0;
    slot.maxLife = 0.85;
    slot.ringMat.color.setHex(colorHex);
    slot.upperMat.color.setHex(0xffffff);
    slot.ringMat.opacity = 0.9;
    slot.upperMat.opacity = 0.82;
    slot.group.position.set(pos.x, Math.max(0.15, pos.y + 0.15), pos.z);
    slot.ringMesh.scale.setScalar(0.8);
    slot.upperRingMesh.position.y = 0.2;
    slot.upperRingMesh.scale.setScalar(2.2);
    slot.group.visible = true;
  }

  /** Hero-specific one-shot recall seal (legacy pulse API; the channel itself is `tickMobaRecall`). */
  public spawnMobaRecallSeal(
    pos: THREE.Vector3,
    heroId: FighterId,
    formTier: number,
    channelProgress: number,
    pulse: number
  ): void {
    this.mobaMoments.recallPulse(pos.x, pos.y, pos.z, MobaMomentFx.look(heroId, formTier), channelProgress, pulse);
  }

  /** Per-frame recall channel for one hero (rune circle filling with progress, motes, motif). */
  public tickMobaRecall(
    uid: string,
    pos: THREE.Vector3,
    heroId: FighterId,
    formTier: number,
    progress: number,
    light: boolean,
    profile?: FormSyncProfile
  ): void {
    this.mobaMoments.tickRecall(uid, pos.x, pos.y, pos.z, MobaMomentFx.look(heroId, formTier, profile), progress, light);
  }

  /** Recall finished: departure column at the channel spot (if shown) and arrival seal at base. */
  public completeMobaRecall(
    uid: string,
    basePos: THREE.Vector3,
    heroId: FighterId,
    formTier: number,
    showDeparture: boolean,
    light: boolean,
    profile?: FormSyncProfile
  ): void {
    this.mobaMoments.recallComplete(
      uid, MobaMomentFx.look(heroId, formTier, profile), basePos.x, basePos.y, basePos.z, showDeparture, light
    );
  }

  /** Hero kill finisher at the victim, in the killer's style. */
  public spawnMobaHeroKill(
    pos: THREE.Vector3,
    killerId: FighterId | undefined,
    formTier: number,
    opts: { multiKill?: number; firstBlood?: boolean; shutdown?: boolean; profile?: FormSyncProfile }
  ): void {
    const multi = Math.max(1, opts.multiKill ?? 1);
    let tier = 1 + Math.min(4, multi - 1) * 0.2;
    if (opts.firstBlood) tier += 0.3;
    if (opts.shutdown) tier += 0.25;
    const badge = opts.firstBlood ? 0xff2d2d : opts.shutdown ? 0xffc94a : null;
    this.mobaMoments.heroKill(pos.x, pos.y, pos.z, MobaMomentFx.look(killerId, formTier, opts.profile), tier, multi, badge);
    this.spawnSkillLight(_vfxPosA.set(pos.x, pos.y + 1.2, pos.z), MobaMomentFx.look(killerId, formTier).mid, 3 + tier, 10, 0.3);
  }

  /** Boss slain: dissolve at the pit, energy streams into the killer and allies (live positions). */
  public spawnMobaBossCapture(
    pos: THREE.Vector3,
    monsterKind: string | undefined,
    killerId: FighterId | undefined,
    formTier: number,
    allyTeam: boolean,
    targets: THREE.Vector3[]
  ): void {
    const monsterHex = monsterKind === 'kraken' ? 0xa855f7 : 0x22d3ee;
    this.mobaMoments.bossCapture(
      pos.x, pos.y, pos.z, monsterHex, MobaMomentFx.look(killerId, formTier), allyTeam ? 0x38bdf8 : 0xff4d4d, targets
    );
    this.spawnSkillLight(_vfxPosA.set(pos.x, pos.y + 2, pos.z), monsterHex, 6, 20, 0.6);
  }

  public spawnRiverRipple(pos: THREE.Vector3): void {
    let slot = this.riverRipplePool.find((r) => !r.active);
    if (!slot) {
      slot = this.riverRipplePool[this.riverRippleCursor++ % this.riverRipplePool.length];
    }
    if (!slot) return;
    slot.active = true;
    slot.life = 0;
    slot.maxLife = 0.65;
    slot.group.position.set(pos.x, 0.1, pos.z);
    slot.outerRing.scale.setScalar(0.35);
    slot.innerRing.scale.setScalar(0.2);
    slot.outerMat.opacity = 0.72;
    slot.innerMat.opacity = 0.65;
    slot.group.visible = true;
  }

  public spawnBushLeafRustle(pos: THREE.Vector3): void {
    let slot = this.bushLeafPool.find((b) => !b.active);
    if (!slot) {
      slot = this.bushLeafPool[this.bushLeafCursor++ % this.bushLeafPool.length];
    }
    if (!slot) return;
    slot.active = true;
    slot.life = 0;
    slot.maxLife = 0.55;
    slot.mat.opacity = 0.92;
    slot.group.position.set(pos.x, Math.max(0.8, pos.y + 1.0), pos.z);
    for (let k = 0; k < slot.leaves.length; k++) {
      const ang = (k / slot.leaves.length) * Math.PI * 2 + nextPooledRng(slot) * 0.6;
      const spd = 1.4 + nextPooledRng(slot) * 1.6;
      slot.leaves[k].position.set(
        (nextPooledRng(slot) - 0.5) * 0.8,
        (nextPooledRng(slot) - 0.5) * 0.5,
        (nextPooledRng(slot) - 0.5) * 0.8
      );
      slot.leaves[k].rotation.set(
        nextPooledRng(slot) * Math.PI,
        nextPooledRng(slot) * Math.PI,
        nextPooledRng(slot) * Math.PI
      );
      slot.vels[k].set(Math.cos(ang) * spd, 1.8 + nextPooledRng(slot) * 1.6, Math.sin(ang) * spd);
      slot.spins[k].set(
        (nextPooledRng(slot) - 0.5) * 10,
        (nextPooledRng(slot) - 0.5) * 12,
        (nextPooledRng(slot) - 0.5) * 10
      );
    }
    slot.group.visible = true;
  }

  /** Pooled zero-GC Crowd Control visual ring/burst (stun stars, frost slow, emerald root, violet silence, crimson knockback, indigo pull). */
  /** Somebody has been stunned, slowed, tied down… */
  /** Venom that stays on the ground where an R landed. */
  public spawnGroundPool(pos: THREE.Vector3, radius: number, sec: number): void { this.moves.pool(pos, radius, sec, 'venom', this.floorAt); }
  public spawnCcRingBurst(pos: THREE.Vector3, kind: Bond): void { this.moves.bond(pos, kind, this.floorAt); }

  public spawnMobaPingBeam(pos: THREE.Vector3, pingType: MobaPingType): void {
    let slot = this.mobaPingBeamPool.find((p) => !p.active);
    if (!slot) {
      slot = this.mobaPingBeamPool[this.mobaPingBeamCursor++ % this.mobaPingBeamPool.length];
    }
    if (!slot) return;
    const colorHex =
      pingType === 'attack'
        ? 0xef4444
        : pingType === 'retreat'
          ? 0xfacc15
          : pingType === 'gather'
            ? 0x38bdf8
            : 0xf97316;
    slot.active = true;
    slot.life = 0;
    slot.maxLife = 2.2;
    slot.pillarMat.color.setHex(colorHex);
    slot.ringMat.color.setHex(colorHex);
    slot.iconMat.color.setHex(colorHex);
    slot.group.position.set(pos.x, Math.max(0, pos.y), pos.z);
    slot.group.visible = true;
  }

  public dispose(): void {
    for (const node of this.customFxNodes) {
      this.group.remove(node.group);
      node.dispose();
    }
    this.customFxNodes = [];
    disposeFormTransformFx(this);
    this.particles.dispose();
    this.mobaMoments.dispose();
    this.dizzyStarGeo.dispose();
    this.dizzyStarsPool.forEach((d) => d.starMat.dispose());
    this.ringGeo.dispose();
    this.groundCraterGeo.dispose();
    this.impactStreakGeo.dispose();
    this.groundCraterTexture.dispose();
    this.crossFlareTexture.dispose();
    this.razorLineGeo.dispose();
    this.cageTorusGeo.dispose();
    this.slashOuterGeo.dispose();
    this.slashCoreGeo.dispose();
    this.domeGeo.dispose();
    this.pillarOuterGeo.dispose();
    this.sonicConeGeo.dispose();
    this.rockGeo.dispose();
    this.lightningGeos.forEach((g) => g.dispose());
    this.quarksSparkPool.forEach((b) => b.ps.dispose());
    this.quarksSlashPool.forEach((b) => b.ps.dispose());
    this.quarksLightningPool.forEach((b) => b.ps.dispose());
    this.quarksEmberPool.forEach((b) => b.ps.dispose());
    this.quarksFrostPool.forEach((b) => b.ps.dispose());
    this.quarksPlasmaPool.forEach((b) => b.ps.dispose());
    this.quarksDarkVortexPool.forEach((b) => b.ps.dispose());
    this.quarksNikaSunPool.forEach((b) => b.ps.dispose());
    this.quarksWaterPool.forEach((b) => b.ps.dispose());
    this.quarksWindPool.forEach((b) => b.ps.dispose());
    this.quarksMats.forEach((m) => m.dispose());
    this.trails.dispose();
    this.combos.ribbons.dispose();
    this.combos.art.dispose();
    this.strikes.dispose();
    this.ultimateWarnings.dispose();
    this.ultimateArt.dispose();
    this.stepArt.dispose();
    this.moves.dispose();
    Object.values(this.spritePools).forEach((pool) => {
      pool.forEach((p) => (p.sprite.material as THREE.Material).dispose());
    });
    this.ringPool.forEach((r) => r.mat.dispose());
    this.slashArcPool.forEach((s) => {
      s.outerMat.dispose();
      s.coreMat.dispose();
    });
    this.domePool.forEach((d) => d.mat.dispose());
    this.pillarPool.forEach((p) => p.outerMat.dispose());
    this.sonicConePool.forEach((c) => c.mat.dispose());
    this.lightning3DPool.forEach((l) => {
      l.outerMat.dispose();
      l.coreMat.dispose();
    });
    this.rockPool.forEach((r) => r.mat.dispose());
    this.skillLightPool.forEach((l) => {
      l.airMat.dispose();
      l.groundMat.dispose();
    });
    this.additiveSigPool.forEach((s) => s.mat.dispose());
    this.solidSigPool.forEach((s) => s.mat.dispose());
    this.navalShellPool.forEach((sh) => {
      sh.coreMat.dispose();
      sh.wakeMat.dispose();
      sh.haloMat.dispose();
    });
    this.gaonBeamPool.forEach((gb) => {
      gb.outerMat.dispose();
      gb.coreMat.dispose();
      gb.ringMat.dispose();
    });
    this.slashCagePool.forEach((s) => {
      s.bladeMat.dispose();
      s.coreMat.dispose();
    });
    this.lightningCagePool.forEach((c) => c.ringMat.dispose());
    this.conquerorCataclysmPool.forEach((cat) => {
      cat.coreMesh.dispose();
      cat.glowMesh.dispose();
      cat.coreMat.dispose();
      cat.glowMat.dispose();
      cat.scorchRingMat.dispose();
      cat.scorchRimMat.dispose();
      cat.shockTorusMat.dispose();
    });
    this.gear5ToonStarPool.forEach((burst) => {
      burst.goldMat.dispose();
      burst.whiteMat.dispose();
      burst.inkBlackRingMat.dispose();
      burst.inkWhiteRingMat.dispose();
      burst.coreMesh.dispose();
      burst.glowMesh.dispose();
      burst.coreMat.dispose();
      burst.glowMat.dispose();
    });
    this.mobaTowerShotPool.forEach((ts) => {
      ts.coreMat.dispose();
      ts.haloMat.dispose();
      ts.ringAMat.dispose();
      ts.ringBMat.dispose();
      ts.tailMat.dispose();
      ts.ribbonMat.dispose();
    });
    this.mobaRespawnRingPool.forEach((rr) => {
      rr.ringMat.dispose();
      rr.upperMat.dispose();
    });
    this.riverRipplePool.forEach((rp) => {
      rp.outerMat.dispose();
      rp.innerMat.dispose();
    });
    this.bushLeafPool.forEach((bl) => {
      bl.mat.dispose();
    });
    this.mobaPingBeamPool.forEach((pb) => {
      pb.pillarMat.dispose();
      pb.ringMat.dispose();
      pb.iconMat.dispose();
    });
    this.groundCraterPool.forEach((c) => c.mat.dispose());
    this.crossFlarePool.forEach((f) => {
      f.horizMat.dispose();
      f.vertMat.dispose();
      f.coreMat.dispose();
    });
    this.impactStreakPool.forEach((s) => s.mat.dispose());
  }
}
