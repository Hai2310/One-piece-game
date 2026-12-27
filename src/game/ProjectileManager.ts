import * as THREE from 'three';
import type { LoadedAssets } from './AssetManager';
import type { VFXManager } from './VFXManager';
import { coveringGlow } from './vfx/glowCover';
import { batchable } from './vfx/shaderBatch';
import {
  spawnLayeredImpact,
  spawnElementSecondary,
  elementFromColor,
  type FxElement,
} from './vfx/ImpactParticles';

export type ProjectileKind =
  | 'crescent_slash'
  | 'cross_slash'
  | 'dragon_slash'
  | 'mouth_beam'
  | 'fire_beam'
  | 'bolo_breath_beam'
  | 'lightning_bolt'
  | 'python_homing'
  | 'wind_scythe'
  | 'shockwave_orb'
  | 'tornado'
  | 'sovereign_slash'
  | 'maser_laser'
  | 'colossal_meteor';

export interface BoloBreathBeamRig {
  mouthFlareCore: THREE.Mesh;
  mouthFlareCorona: THREE.Mesh;
  mouthEmberRingA: THREE.Mesh;
  mouthEmberRingB: THREE.Mesh;
  beamCore: THREE.Mesh;
  beamOuterSheath: THREE.Mesh;
  spiralHelixA: THREE.Mesh;
  spiralHelixB: THREE.Mesh;
  lightningHelixA?: THREE.Mesh;
  lightningHelixB?: THREE.Mesh;
  machRings: THREE.Mesh[];
  impactHeadGroup: THREE.Group;
  impactFireball: THREE.Mesh;
  impactCrown: THREE.Mesh;
  impactLightningCrown?: THREE.Mesh;
  beamScale: number;
}

export interface SustainedBeamHitResult {
  hit: boolean;
  hitPos: THREE.Vector3;
  distanceAlongBeam: number;
  tickIndex: number;
  isFinalBurst: boolean;
}

export function claimProjectileHit(p: Pick<ActiveProjectile, 'dragonStrike' | 'reflected'>): boolean {
  if (!p.dragonStrike || p.reflected) return true;
  if (p.dragonStrike.didHitEnemy) return false;
  p.dragonStrike.hitsRemaining = 0;
  p.dragonStrike.didHitEnemy = true;
  return true;
}

export interface SpawnProjectileOptions {
  sourceSlot?: string;
  kaminari?: boolean;
  ownerSlot: 1 | 2;
  kind: ProjectileKind;
  origin: THREE.Vector3;
  direction: THREE.Vector3;
  speed?: number;
  radius?: number;
  damage: number;
  knockback?: number;
  color?: number;
  secondaryColor?: number;
  /** Optional outer lightning accent color (e.g. royal purple 0xa855f7 wrapping Flame Dragon). */
  lightningColor?: number;
  /** Optional radial visual scale multiplier for colossal beam widths (default 1.0). */
  beamScale?: number;
  maxLife?: number;
  /** Convenience alias for maxLife (sustained beams default to 1.45s). */
  duration?: number;
  /** Max beam reach in meters for sustained beams like 'bolo_breath_beam' (default 54m). */
  range?: number;
  /** Multi-hit burn tick interval in seconds for sustained beams (default 0.16s). */
  tickInterval?: number;
  burn?: boolean;
  guardBreak?: boolean;
  hakiLightning?: boolean;
  homingBends?: number;
  isUltimateProjectile?: boolean;
  ultCastId?: number;
  aoeSplashRadius?: number;
  /** Render-only projectile (used when authoritative/aimed ultimate already computes hits). */
  visualOnly?: boolean;
}

export interface ActiveProjectile {
  /** The hero draws this shot as part of its move: here it only does the harm. */
  unseen?: boolean;
  sourceSlot?: string;
  kaminari?: boolean;
  /** Dragon Damnation's aerial slash and landing share one damage opportunity. */
  dragonStrike?: {didHitEnemy:boolean; hitsRemaining:number};
  id: number;
  ownerSlot: 1 | 2;
  kind: ProjectileKind;
  mesh: THREE.Group;
  shaderMats: THREE.ShaderMaterial[];
  position: THREE.Vector3;
  velocity: THREE.Vector3;
  radius: number;
  damage: number;
  knockback: number;
  burn: boolean;
  guardBreak: boolean;
  hakiLightning: boolean;
  life: number;
  maxLife: number;
  homingBendsLeft: number;
  bendTimer: number;
  color: number;
  secondaryColor: number;
  lightningColor?: number;
  beamScale: number;
  reflected: boolean;
  isUltimateProjectile: boolean;
  ultCastId: number;
  aoeSplashRadius: number;
  visualOnly?: boolean;
  groundDetonated: boolean;
  detonated: boolean;
  /** Level direction a running dragon breath is being turned to. */
  beamTurn?: { x: number; z: number };
  // Sustained Kamehameha-style beam fields ('bolo_breath_beam')
  isSustainedBeam: boolean;
  beamOrigin: THREE.Vector3;
  beamDirection: THREE.Vector3;
  beamMaxRange: number;
  beamCurrentLength: number;
  beamRadius: number;
  beamTickInterval: number;
  beamTickCooldown: number;
  beamTotalTicks: number;
  beamEndPosition: THREE.Vector3;
  boloRig?: BoloBreathBeamRig;
}

const MAX_ACTIVE_PROJECTILES = 36;
const BOLO_BREATH_REF_LENGTH = 54.0;
const BOLO_BREATH_ERUPT_TIME = 0.18;
const BOLO_BREATH_MACH_RING_COUNT = 6;
const _toTarget = new THREE.Vector3();
const _tmpLookTarget = new THREE.Vector3();
const _tmpSpawnDir = new THREE.Vector3();
const _tmpFloorWake = new THREE.Vector3();
const _tmpBeamToTarget = new THREE.Vector3();
const _tmpBeamClosest = new THREE.Vector3();
const _tmpBeamSparkPos = new THREE.Vector3();
const _tmpBeamTipFloor = new THREE.Vector3();
const _tmpBeamTanA = new THREE.Vector3();
const _tmpBeamTanB = new THREE.Vector3();
const _tmpBeamUpRef = new THREE.Vector3(0, 1, 0);
const _tmpBeamRightRef = new THREE.Vector3(1, 0, 0);
const _tmpBoltStart = new THREE.Vector3();
const _tmpBoltEnd = new THREE.Vector3();

// Shared immutable projectile core/accent materials so spawns NEVER compile fresh PBR/Basic materials!
let matSharedWhiteCore85: THREE.MeshBasicMaterial | null = null;
let matSharedWhiteCore92: THREE.MeshBasicMaterial | null = null;
let matSharedWhiteCore95: THREE.MeshBasicMaterial | null = null;
let matSharedYellowCore96: THREE.MeshBasicMaterial | null = null;
let matSharedYellowCore98: THREE.MeshBasicMaterial | null = null;
let matSharedBoloGoldCore: THREE.MeshBasicMaterial | null = null;
let matSharedTornadoInner: THREE.MeshBasicMaterial | null = null;
let matSharedPythonFist: THREE.MeshStandardMaterial | null = null;
let matSharedPythonTrail: THREE.MeshStandardMaterial | null = null;

function ensureCachedSharedMaterials(): void {
  if (matSharedWhiteCore85) return;
  matSharedWhiteCore85 = new THREE.MeshBasicMaterial({
    color: 0xffffff,
    transparent: true,
    opacity: 0.85,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  matSharedWhiteCore92 = new THREE.MeshBasicMaterial({
    color: 0xffffff,
    transparent: true,
    opacity: 0.92,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  matSharedWhiteCore95 = new THREE.MeshBasicMaterial({
    color: 0xffffff,
    transparent: true,
    opacity: 0.95,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  matSharedYellowCore96 = new THREE.MeshBasicMaterial({
    color: 0xfef9c3,
    transparent: true,
    opacity: 0.96,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  matSharedYellowCore98 = new THREE.MeshBasicMaterial({
    color: 0xfef9c3,
    transparent: true,
    opacity: 0.98,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  matSharedBoloGoldCore = new THREE.MeshBasicMaterial({
    color: 0xfffbeb,
    transparent: true,
    opacity: 0.98,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  matSharedTornadoInner = new THREE.MeshBasicMaterial({
    color: 0xffffff,
    transparent: true,
    opacity: 0.55,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  matSharedPythonFist = new THREE.MeshStandardMaterial({
    color: 0x160612,
    roughness: 0.14,
    metalness: 0.88,
    emissive: new THREE.Color(0xe11d48),
    emissiveIntensity: 0.72,
  });
  matSharedPythonTrail = new THREE.MeshStandardMaterial({
    color: 0x1c0814,
    roughness: 0.22,
    metalness: 0.82,
    emissive: new THREE.Color(0xbe123c),
    emissiveIntensity: 0.48,
  });
}

// Shared cached projectile geometries so spawning projectiles allocates ZERO GPU geometry buffers!
let geoCrescentOuter: THREE.BufferGeometry | null = null;
let geoCrescentCore: THREE.BufferGeometry | null = null;
let geoWindScythe: THREE.BufferGeometry | null = null;
let geoBeamCore: THREE.BufferGeometry | null = null;
let geoBeamOuter: THREE.BufferGeometry | null = null;
let geoMouthLaserCore: THREE.BufferGeometry | null = null;
let geoMouthLaserOuter: THREE.BufferGeometry | null = null;
let geoMuzzleTorus: THREE.BufferGeometry | null = null;
let geoSphereMed: THREE.BufferGeometry | null = null;
let geoSphereSmall: THREE.BufferGeometry | null = null;
let geoZigZagBolt: THREE.BufferGeometry | null = null;
let geoBoltHalo: THREE.BufferGeometry | null = null;
let geoPythonFist: THREE.BufferGeometry | null = null;
let geoPythonWake: THREE.BufferGeometry | null = null;
let geoPythonTrail: THREE.BufferGeometry | null = null;
let geoDragonSnout: THREE.BufferGeometry | null = null;
let geoDragonHelix: THREE.BufferGeometry | null = null;
let geoTornadoOuter: THREE.BufferGeometry | null = null;
let geoTornadoInner: THREE.BufferGeometry | null = null;
let geoSovereignWideArc: THREE.BufferGeometry | null = null;
let geoSovereignTallArc: THREE.BufferGeometry | null = null;
let geoSovereignCoreArc: THREE.BufferGeometry | null = null;
let geoSovereignHelixRibbon: THREE.BufferGeometry | null = null;
let geoMaserCore: THREE.BufferGeometry | null = null;
let geoMaserOuter: THREE.BufferGeometry | null = null;
let geoMaserHelix: THREE.BufferGeometry | null = null;
let geoMaserStarburst: THREE.BufferGeometry | null = null;
let geoColossalMeteorCore: THREE.BufferGeometry | null = null;
let geoColossalMeteorCorona: THREE.BufferGeometry | null = null;
let geoColossalMeteorRing: THREE.BufferGeometry | null = null;
let geoColossalMeteorTail: THREE.BufferGeometry | null = null;
// Colossal 54m Kaido Dragon Kamehameha Bolo Breath cached geometries
let geoBoloMouthCore: THREE.BufferGeometry | null = null;
let geoBoloMouthCorona: THREE.BufferGeometry | null = null;
let geoBoloMouthEmberRing: THREE.BufferGeometry | null = null;
let geoBoloBeamCore: THREE.BufferGeometry | null = null;
let geoBoloBeamOuter: THREE.BufferGeometry | null = null;
let geoBoloSpiralHelixA: THREE.BufferGeometry | null = null;
let geoBoloSpiralHelixB: THREE.BufferGeometry | null = null;
let geoBoloLightningHelixA: THREE.BufferGeometry | null = null;
let geoBoloLightningHelixB: THREE.BufferGeometry | null = null;
let geoBoloMachRing: THREE.BufferGeometry | null = null;
let geoBoloImpactCore: THREE.BufferGeometry | null = null;
let geoBoloImpactFireball: THREE.BufferGeometry | null = null;
let geoBoloImpactCrown: THREE.BufferGeometry | null = null;

function ensureCachedGeometries(): void {
  if (geoCrescentOuter) return;
  geoCrescentOuter = new THREE.RingGeometry(0.85, 2.45, 20, 2, -Math.PI * 0.44, Math.PI * 0.88);
  geoCrescentCore = new THREE.RingGeometry(1.4, 1.98, 18, 1, -Math.PI * 0.4, Math.PI * 0.8);
  geoWindScythe = new THREE.RingGeometry(1.1, 2.85, 22, 1, -Math.PI * 0.48, Math.PI * 0.96);

  geoBeamCore = new THREE.CylinderGeometry(0.42, 0.54, 4.6, 12);
  geoBeamCore.rotateX(Math.PI / 2);
  geoBeamOuter = new THREE.CylinderGeometry(0.88, 1.18, 5.0, 14, 3, true);
  geoBeamOuter.rotateX(Math.PI / 2);

  // Kaido 16m Roaring Bolo Breath continuous plasma cylinder (extends forward from Z=0..15.5)
  geoMouthLaserCore = new THREE.CylinderGeometry(0.55, 0.78, 15.5, 14);
  geoMouthLaserCore.rotateX(Math.PI / 2);
  geoMouthLaserCore.translate(0, 0, 5.5);
  geoMouthLaserOuter = new THREE.CylinderGeometry(1.15, 1.65, 16.0, 16, 4, true);
  geoMouthLaserOuter.rotateX(Math.PI / 2);
  geoMouthLaserOuter.translate(0, 0, 5.5);
  geoMuzzleTorus = new THREE.TorusGeometry(1.35, 0.16, 8, 20);

  geoSphereMed = new THREE.SphereGeometry(0.85, 14, 12);
  geoSphereSmall = new THREE.SphereGeometry(0.45, 10, 8);

  // Jagged 3D Zig-Zag Thunder Spear for Gear 5 Kaminari & Thor!
  const boltCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0, -2.8),
    new THREE.Vector3(0.35, 0.24, -1.6),
    new THREE.Vector3(-0.38, -0.22, -0.4),
    new THREE.Vector3(0.32, 0.28, 0.9),
    new THREE.Vector3(-0.22, -0.15, 2.0),
    new THREE.Vector3(0, 0, 3.2),
  ]);
  geoZigZagBolt = new THREE.TubeGeometry(boltCurve, 20, 0.22, 7, false);
  geoBoltHalo = new THREE.CylinderGeometry(0.95, 0.3, 6.0, 12, 3, true);
  geoBoltHalo.rotateX(Math.PI / 2);

  geoPythonFist = new THREE.DodecahedronGeometry(0.76, 1);
  geoPythonWake = new THREE.ConeGeometry(0.95, 2.8, 14, 2, true);
  geoPythonWake.rotateX(Math.PI * 0.5);
  geoPythonTrail = new THREE.CylinderGeometry(0.26, 0.2, 3.6, 8);
  geoPythonTrail.rotateX(Math.PI / 2);

  // Sculpted Dragon Slash Head + Helical Coil for Zoro Dragon Damnation / 1080 Phoenix!
  geoDragonSnout = new THREE.ConeGeometry(0.92, 3.2, 8);
  geoDragonSnout.rotateX(Math.PI / 2);
  const helixPts: THREE.Vector3[] = [];
  for (let i = 0; i <= 24; i++) {
    const u = i / 24;
    const ang = u * Math.PI * 5.0;
    const r = 1.25 * (1 - u * 0.45);
    helixPts.push(new THREE.Vector3(Math.cos(ang) * r, Math.sin(ang) * r, -3.6 + u * 5.2));
  }
  geoDragonHelix = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(helixPts), 28, 0.16, 6, false);

  geoTornadoOuter = new THREE.CylinderGeometry(1.35, 0.36, 6.2, 18, 5, true);
  geoTornadoInner = new THREE.CylinderGeometry(0.72, 0.2, 5.8, 14, 3, true);

  // Colossal 8.5m-wide x 5.8m-tall Sovereign Conqueror Sword Wave (Big Mom Misery, Shanks/Roger Kamusari, Zoro KoH)
  geoSovereignWideArc = new THREE.RingGeometry(2.15, 4.32, 28, 2, -Math.PI * 0.48, Math.PI * 0.96);
  geoSovereignTallArc = new THREE.RingGeometry(1.55, 2.95, 24, 2, -Math.PI * 0.46, Math.PI * 0.92);
  geoSovereignCoreArc = new THREE.RingGeometry(2.55, 3.65, 24, 1, -Math.PI * 0.44, Math.PI * 0.88);
  const sovRibbonPts: THREE.Vector3[] = [];
  for (let i = 0; i <= 24; i++) {
    const u = i / 24;
    const x = -4.25 + u * 8.5;
    const archZ = Math.cos((u - 0.5) * Math.PI) * 2.15;
    const waveY = Math.sin(u * Math.PI * 3.0) * 1.35;
    sovRibbonPts.push(new THREE.Vector3(x, waveY, archZ));
  }
  geoSovereignHelixRibbon = new THREE.TubeGeometry(
    new THREE.CatmullRomCurve3(sovRibbonPts),
    28,
    0.24,
    7,
    false
  );

  // Colossal 22m-long x 2.8m-diameter Hyper-Plasma Maser Laser Beam
  geoMaserCore = new THREE.CylinderGeometry(0.82, 1.04, 21.6, 14);
  geoMaserCore.rotateX(Math.PI / 2);
  geoMaserCore.translate(0, 0, 8.2);
  geoMaserOuter = new THREE.CylinderGeometry(1.32, 1.48, 22.0, 18, 5, true);
  geoMaserOuter.rotateX(Math.PI / 2);
  geoMaserOuter.translate(0, 0, 8.2);
  const maserHelixPts: THREE.Vector3[] = [];
  for (let i = 0; i <= 32; i++) {
    const u = i / 32;
    const ang = u * Math.PI * 7.0;
    const r = 1.56;
    maserHelixPts.push(new THREE.Vector3(Math.cos(ang) * r, Math.sin(ang) * r, -2.2 + u * 21.2));
  }
  geoMaserHelix = new THREE.TubeGeometry(
    new THREE.CatmullRomCurve3(maserHelixPts),
    36,
    0.18,
    6,
    false
  );
  geoMaserStarburst = new THREE.TorusGeometry(2.25, 0.22, 8, 24);

  // Colossal 4.6m-diameter Cosmic Meteor / Miniature Entei Sun / Dark Raigo Sphere
  geoColossalMeteorCore = new THREE.DodecahedronGeometry(2.18, 2);
  geoColossalMeteorCorona = new THREE.SphereGeometry(2.42, 18, 14);
  geoColossalMeteorRing = new THREE.TorusGeometry(3.15, 0.22, 8, 24);
  geoColossalMeteorTail = new THREE.ConeGeometry(2.35, 7.2, 16, 2, true);
  geoColossalMeteorTail.rotateX(-Math.PI * 0.5);
  geoColossalMeteorTail.translate(0, 0, -3.6);

  // Colossal 54m Kamehameha-Style Bolo Breath Fire Beam (Kaido Dragon / Flame Dragon Ultimate!)
  // 1. Dragon-Mouth Charge Flare Sphere (r=1.45m core + r=2.15m corona + swirling ember rings)
  geoBoloMouthCore = new THREE.SphereGeometry(1.45, 18, 14);
  geoBoloMouthCorona = new THREE.SphereGeometry(2.15, 18, 14);
  geoBoloMouthEmberRing = new THREE.TorusGeometry(2.35, 0.22, 10, 28);

  // 2. Unit-length Beam Core (r=0.95m, Z=0..1 -> scaled dynamically 4m..54m)
  geoBoloBeamCore = new THREE.CylinderGeometry(0.95, 0.95, 1.0, 18);
  geoBoloBeamCore.rotateX(Math.PI / 2);
  geoBoloBeamCore.translate(0, 0, 0.5);

  // 3. Unit-length Roaring Outer Spiral Flame Sheath (r=1.85m, Z=0..1) + Dual 54m Spiral Flame Ribbons
  geoBoloBeamOuter = new THREE.CylinderGeometry(1.85, 1.98, 1.0, 22, 6, true);
  geoBoloBeamOuter.rotateX(Math.PI / 2);
  geoBoloBeamOuter.translate(0, 0, 0.5);

  const boloHelixPtsA: THREE.Vector3[] = [];
  const boloHelixPtsB: THREE.Vector3[] = [];
  const helixSteps = 64;
  for (let i = 0; i <= helixSteps; i++) {
    const u = i / helixSteps;
    const z = u * BOLO_BREATH_REF_LENGTH;
    const angA = u * Math.PI * 15.0; // 7.5 full revolutions across 54m
    const angB = -u * Math.PI * 13.0 + Math.PI; // counter-wound outer flame ribbon
    const rA = 2.05 + Math.sin(u * Math.PI * 6.0) * 0.16;
    const rB = 2.42 + Math.cos(u * Math.PI * 5.0) * 0.18;
    boloHelixPtsA.push(new THREE.Vector3(Math.cos(angA) * rA, Math.sin(angA) * rA, z));
    boloHelixPtsB.push(new THREE.Vector3(Math.cos(angB) * rB, Math.sin(angB) * rB, z));
  }
  geoBoloSpiralHelixA = new THREE.TubeGeometry(
    new THREE.CatmullRomCurve3(boloHelixPtsA),
    72,
    0.26,
    6,
    false
  );
  geoBoloSpiralHelixB = new THREE.TubeGeometry(
    new THREE.CatmullRomCurve3(boloHelixPtsB),
    72,
    0.21,
    6,
    false
  );

  // Outer dual purple-lightning helices wrapping wider around the blazing fire beam!
  const boloLightPtsA: THREE.Vector3[] = [];
  const boloLightPtsB: THREE.Vector3[] = [];
  for (let i = 0; i <= helixSteps; i++) {
    const u = i / helixSteps;
    const z = u * BOLO_BREATH_REF_LENGTH;
    const angA = u * Math.PI * 19.0 + Math.PI * 0.45;
    const angB = -u * Math.PI * 17.0 - Math.PI * 0.45;
    const rA = 2.74 + Math.sin(u * Math.PI * 9.0) * 0.24;
    const rB = 3.06 + Math.cos(u * Math.PI * 8.0) * 0.24;
    boloLightPtsA.push(new THREE.Vector3(Math.cos(angA) * rA, Math.sin(angA) * rA, z));
    boloLightPtsB.push(new THREE.Vector3(Math.cos(angB) * rB, Math.sin(angB) * rB, z));
  }
  geoBoloLightningHelixA = new THREE.TubeGeometry(
    new THREE.CatmullRomCurve3(boloLightPtsA),
    80,
    0.16,
    5,
    false
  );
  geoBoloLightningHelixB = new THREE.TubeGeometry(
    new THREE.CatmullRomCurve3(boloLightPtsB),
    80,
    0.14,
    5,
    false
  );

  // 4. Expanding Mach Shockwave Compression Rings (6 rings spaced & sliding along 54m beam)
  geoBoloMachRing = new THREE.TorusGeometry(2.55, 0.24, 10, 28);

  // 5. Impact Fireball Detonation Head (r=2.8m molten fireball + r=1.75m blinding core + shock crown)
  geoBoloImpactCore = new THREE.SphereGeometry(1.75, 16, 12);
  geoBoloImpactFireball = new THREE.SphereGeometry(2.8, 20, 16);
  geoBoloImpactCrown = new THREE.TorusGeometry(3.45, 0.3, 10, 28);
}

function createBeamPlasmaShader(outerHex: number, coreHex = 0xffffff): THREE.ShaderMaterial {
  return batchable(coveringGlow(new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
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
        p += normal * sin(position.y * 7.0 - uTime * 22.0 + position.x * 5.0) * 0.05;
        vec4 mvPos = modelViewMatrix * vec4(p, 1.0);
        vViewPos = -mvPos.xyz;
        gl_Position = projectionMatrix * mvPos;
      }
    `,
    fragmentShader: `
      uniform float uTime;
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
        vec2 flow = vec2(vUv.x * 5.0 + uTime * 2.5, vUv.y * 4.5 - uTime * 8.0);
        float n = noise(flow) * 0.65 + noise(flow * 2.2 + uTime * 3.0) * 0.35;
        vec3 viewDir = normalize(vViewPos);
        float ndotv = abs(dot(normalize(vNormal), viewDir));
        float fresnel = pow(1.0 - ndotv, 1.5);
        vec3 col = mix(uOuterColor, uCoreColor, smoothstep(0.42, 0.88, n * 0.7 + ndotv * 0.45));
        float alpha = smoothstep(0.18, 0.75, n + 0.32) * (0.45 + fresnel * 0.75);
        gl_FragColor = vec4(col * 1.45, alpha);
      }
    `,
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
  })), 'beam', ['uTime', 'uOuterColor', 'uCoreColor'], () => 0.42);
}

/** A mesh with the shader every energy shot uses, so that it can be built before the first one is fired. */
export function projectileShaderSample(): THREE.Mesh<THREE.BufferGeometry, THREE.Material> {
  return new THREE.Mesh(new THREE.PlaneGeometry(1, 1), createBeamPlasmaShader(0xffffff));
}

export class ProjectileManager {
  public readonly group = new THREE.Group();
  public projectiles: ActiveProjectile[] = [];
  /** Above 0: shots fired now belong to a drawn move of this length in metres. They are not shown, and end soon after it. */
  public unseen = 0;
  private nextId = 1;
  private elapsed = 0;
  private readonly razorCoreMat: THREE.MeshBasicMaterial;

  constructor(private assets: LoadedAssets, private vfx: VFXManager) {
    ensureCachedGeometries();
    ensureCachedSharedMaterials();
    this.razorCoreMat = new THREE.MeshBasicMaterial({
      map: this.assets.vfxSlashArc,
      color: 0xffffff,
      transparent: true,
      opacity: 0.96,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
  }

  public spawn(opts: SpawnProjectileOptions): ActiveProjectile {
    ensureCachedGeometries();
    ensureCachedSharedMaterials();
    if (this.projectiles.length >= MAX_ACTIVE_PROJECTILES) {
      const evictIdx = this.projectiles.findIndex((p) => !p.isUltimateProjectile);
      this.removeAt(evictIdx >= 0 ? evictIdx : 0);
    }
    const isBoloBeam = opts.kind === 'bolo_breath_beam';
    const color = opts.color ?? (isBoloBeam ? 0xff4500 : 0x38bdf8);
    const secondaryColor = opts.secondaryColor ?? 0xfef08a;
    const lightningColor = opts.lightningColor;
    const beamScale = Math.max(1.0, opts.beamScale ?? 1.0);
    const radius = opts.radius ?? (isBoloBeam ? 3.4 : 1.2);
    const speed = opts.speed ?? (isBoloBeam ? 0 : 28);
    const maxLife = opts.duration ?? opts.maxLife ?? (isBoloBeam ? 1.45 : 1.85);
    const beamMaxRange = opts.range ?? (isBoloBeam ? BOLO_BREATH_REF_LENGTH : 0);
    const beamTickInterval = opts.tickInterval ?? 0.16;
    const mesh = new THREE.Group();
    const shaderMats: THREE.ShaderMaterial[] = [];
    let boloRig: BoloBreathBeamRig | undefined;

    if (opts.kind === 'crescent_slash') {
      const plasmaMat = createBeamPlasmaShader(color, 0xffffff);
      shaderMats.push(plasmaMat);
      const outerWave = new THREE.Mesh(geoCrescentOuter!, plasmaMat);
      outerWave.rotation.z = Math.PI * 0.5;

      const razorCore = new THREE.Mesh(geoCrescentCore!, this.razorCoreMat);
      razorCore.rotation.z = Math.PI * 0.5;
      mesh.add(outerWave, razorCore);
    } else if (opts.kind === 'cross_slash') {
      // Zoro Santoryu Rashomon / Oni Giri & Sanji Grill Shot 3-Blade X-Wave!
      const plasmaMat = createBeamPlasmaShader(color, 0xfef08a);
      shaderMats.push(plasmaMat);
      for (const tilt of [-0.62, 0.62, 0]) {
        const blade = new THREE.Mesh(geoCrescentOuter!, plasmaMat);
        blade.rotation.set(0, 0, Math.PI * 0.5 + tilt);
        blade.scale.setScalar(tilt === 0 ? 0.92 : 1.05);
        mesh.add(blade);
      }
    } else if (opts.kind === 'dragon_slash') {
      // Zoro 1080 Pound King Phoenix / Dragon Damnation Coiled 3D Dragon Wave!
      const dragonMat = createBeamPlasmaShader(color, 0xfef08a);
      shaderMats.push(dragonMat);
      const head = new THREE.Mesh(geoDragonSnout!, dragonMat);
      head.position.z = 1.6;
      const helix = new THREE.Mesh(geoDragonHelix!, dragonMat);
      const coreGlow = new THREE.Mesh(geoBeamCore!, matSharedWhiteCore85!);
      mesh.add(head, helix, coreGlow);
    } else if (opts.kind === 'wind_scythe') {
      // Kaido Kaifu (Demolition Gust): Wide horizontal razor crescent wind scythe!
      const plasmaMat = createBeamPlasmaShader(color, 0xffffff);
      shaderMats.push(plasmaMat);
      const scythe = new THREE.Mesh(geoWindScythe!, plasmaMat);
      scythe.rotation.x = Math.PI * 0.5;
      scythe.rotation.z = Math.PI * 0.5;
      mesh.add(scythe);
    } else if (opts.kind === 'mouth_beam') {
      // Kaido Bolo Breath / Magma Bolo Breath: Colossal 16m Roaring Dragon Laser!
      const core = new THREE.Mesh(geoMouthLaserCore!, matSharedYellowCore96!);
      const plasmaMat = createBeamPlasmaShader(color, 0xfef08a);
      shaderMats.push(plasmaMat);
      const outer = new THREE.Mesh(geoMouthLaserOuter!, plasmaMat);
      const muzzleRing = new THREE.Mesh(geoMuzzleTorus!, plasmaMat);
      muzzleRing.position.z = -1.2;
      const tipSphere = new THREE.Mesh(geoSphereMed!, plasmaMat);
      tipSphere.scale.setScalar(1.85);
      tipSphere.position.z = 13.0;
      mesh.add(core, outer, muzzleRing, tipSphere);
    } else if (opts.kind === 'fire_beam') {
      const core = new THREE.Mesh(geoBeamCore!, matSharedWhiteCore95!);
      const plasmaMat = createBeamPlasmaShader(color, 0xfef08a);
      shaderMats.push(plasmaMat);
      const outer = new THREE.Mesh(geoBeamOuter!, plasmaMat);
      outer.scale.setScalar(Math.max(0.85, radius * 0.72));
      const headSphere = new THREE.Mesh(geoSphereMed!, plasmaMat);
      headSphere.scale.setScalar(Math.max(0.85, radius * 0.88));
      headSphere.position.z = 2.2;
      mesh.add(core, outer, headSphere);
    } else if (opts.kind === 'bolo_breath_beam') {
      // Kaido Dragon Kamehameha-Style Colossal Sustained Fire Beam ('bolo_breath_beam')!
      const flameSheathMat = createBeamPlasmaShader(color, secondaryColor);
      const crimsonRibbonMat = createBeamPlasmaShader(0xff3b00, color);
      const solarShockMat = createBeamPlasmaShader(secondaryColor, 0xffffff);
      shaderMats.push(flameSheathMat, crimsonRibbonMat, solarShockMat);
      const lightningMat =
        lightningColor !== undefined
          ? createBeamPlasmaShader(lightningColor, 0xf3e8ff)
          : null;
      if (lightningMat) {
        shaderMats.push(lightningMat);
      }

      // 1. Dragon-Mouth Charge Flare Sphere (r=1.45m blinding core + molten corona + dual ember rings)
      const mouthFlareCore = new THREE.Mesh(geoBoloMouthCore!, matSharedBoloGoldCore!);
      const mouthFlareCorona = new THREE.Mesh(geoBoloMouthCorona!, flameSheathMat);
      const mouthEmberRingA = new THREE.Mesh(
        geoBoloMouthEmberRing!,
        lightningMat ?? crimsonRibbonMat
      );
      mouthEmberRingA.rotation.set(0.32, 0.25, 0);
      const mouthEmberRingB = new THREE.Mesh(geoBoloMouthEmberRing!, solarShockMat);
      mouthEmberRingB.rotation.set(-0.45, -0.35, Math.PI * 0.25);
      mouthEmberRingB.scale.setScalar(0.86 * beamScale);

      // 2. Colossal Stretched Beam Core (incandescent white-gold plasma cylinder)
      const beamCore = new THREE.Mesh(geoBoloBeamCore!, matSharedBoloGoldCore!);
      beamCore.scale.set(beamScale, beamScale, 4.0);

      // 3. Roaring Outer Spiral Flame Sheath + Dual Counter-Rotating Spiral Flame Ribbons
      const beamOuterSheath = new THREE.Mesh(geoBoloBeamOuter!, flameSheathMat);
      beamOuterSheath.scale.set(beamScale, beamScale, 4.0);
      const spiralHelixA = new THREE.Mesh(geoBoloSpiralHelixA!, crimsonRibbonMat);
      spiralHelixA.scale.set(beamScale, beamScale, 4.0 / BOLO_BREATH_REF_LENGTH);
      const spiralHelixB = new THREE.Mesh(geoBoloSpiralHelixB!, solarShockMat);
      spiralHelixB.scale.set(beamScale, beamScale, 4.0 / BOLO_BREATH_REF_LENGTH);

      // Optional Outer Wrapping Purple Conqueror Lightning Helices (Flame Dragon Ultimate!)
      let lightningHelixA: THREE.Mesh | undefined;
      let lightningHelixB: THREE.Mesh | undefined;
      if (lightningMat) {
        lightningHelixA = new THREE.Mesh(geoBoloLightningHelixA!, lightningMat);
        lightningHelixA.scale.set(beamScale, beamScale, 4.0 / BOLO_BREATH_REF_LENGTH);
        lightningHelixB = new THREE.Mesh(geoBoloLightningHelixB!, lightningMat);
        lightningHelixB.scale.set(beamScale, beamScale, 4.0 / BOLO_BREATH_REF_LENGTH);
        mesh.add(lightningHelixA, lightningHelixB);
      }

      // 4. Expanding Mach Shockwave Compression Rings sliding along the beam corridor
      const machRings: THREE.Mesh[] = [];
      for (let k = 0; k < BOLO_BREATH_MACH_RING_COUNT; k++) {
        const ringMat = lightningMat && k % 2 === 1
          ? lightningMat
          : k % 2 === 0
            ? solarShockMat
            : flameSheathMat;
        const ring = new THREE.Mesh(geoBoloMachRing!, ringMat);
        ring.position.z = Math.max(0.8, (k / BOLO_BREATH_MACH_RING_COUNT) * 4.0);
        machRings.push(ring);
        mesh.add(ring);
      }

      // 5. Impact Fireball Detonation Head (molten fireball + blinding core + shock crown + outer violet crown)
      const impactHeadGroup = new THREE.Group();
      impactHeadGroup.position.z = 4.0;
      const impactInnerCore = new THREE.Mesh(geoBoloImpactCore!, matSharedBoloGoldCore!);
      const impactFireball = new THREE.Mesh(geoBoloImpactFireball!, flameSheathMat);
      const impactCrown = new THREE.Mesh(geoBoloImpactCrown!, solarShockMat);
      impactHeadGroup.add(impactInnerCore, impactFireball, impactCrown);
      let impactLightningCrown: THREE.Mesh | undefined;
      if (lightningMat) {
        impactLightningCrown = new THREE.Mesh(geoBoloImpactCrown!, lightningMat);
        impactLightningCrown.scale.setScalar(1.26);
        impactLightningCrown.rotation.set(0.42, 0.3, Math.PI * 0.2);
        impactHeadGroup.add(impactLightningCrown);
      }

      mesh.add(
        mouthFlareCore,
        mouthFlareCorona,
        mouthEmberRingA,
        mouthEmberRingB,
        beamCore,
        beamOuterSheath,
        spiralHelixA,
        spiralHelixB,
        impactHeadGroup
      );

      boloRig = {
        mouthFlareCore,
        mouthFlareCorona,
        mouthEmberRingA,
        mouthEmberRingB,
        beamCore,
        beamOuterSheath,
        spiralHelixA,
        spiralHelixB,
        lightningHelixA,
        lightningHelixB,
        machRings,
        impactHeadGroup,
        impactFireball,
        impactCrown,
        impactLightningCrown,
        beamScale,
      };
    } else if (opts.kind === 'lightning_bolt') {
      // Gear 5 Kaminari High-Voltage Electric Blue Jagged 3D Thunder Spear!
      const bolt = new THREE.Mesh(geoZigZagBolt!, matSharedWhiteCore95!);
      const outerBoltMat = createBeamPlasmaShader(color, secondaryColor);
      const outerBolt = new THREE.Mesh(geoZigZagBolt!, outerBoltMat);
      outerBolt.scale.set(1.42, 1.42, 1.04);
      const sheathMat = createBeamPlasmaShader(secondaryColor, 0xe0f2fe);
      shaderMats.push(outerBoltMat, sheathMat);
      const halo = new THREE.Mesh(geoBoltHalo!, sheathMat);
      halo.scale.set(0.88, 0.88, 1.05);
      mesh.add(bolt, outerBolt, halo);
      if (opts.kaminari) {
        halo.scale.multiplyScalar(.7);
        for (const side of [-1, 1]) {
          const fork = new THREE.Mesh(geoZigZagBolt!, outerBoltMat);
          fork.position.set(side * .47, .23 * side, -1.05);
          fork.rotation.set(side * .27, side * .68, 0);
          fork.scale.set(.55, .55, .57);
          mesh.add(fork);
        }
      }
    } else if (opts.kind === 'python_homing') {
      // Snakeman Cobra-Hooded Obsidian Busoshoku Haki Fist + Crimson Shock-Wake!
      const fist = new THREE.Mesh(geoPythonFist!, matSharedPythonFist!);
      const wakeMat = createBeamPlasmaShader(0xe11d48, 0xfecdd3);
      shaderMats.push(wakeMat);
      const wakeCone = new THREE.Mesh(geoPythonWake!, wakeMat);
      wakeCone.position.z = -0.6;
      const trail = new THREE.Mesh(geoPythonTrail!, matSharedPythonTrail!);
      trail.position.z = -1.9;
      mesh.add(fist, wakeCone, trail);
    } else if (opts.kind === 'tornado') {
      const outerFunnelMat = createBeamPlasmaShader(color, 0xffffff);
      shaderMats.push(outerFunnelMat);
      const sc = Math.max(0.9, radius * 0.72);
      const outerCone = new THREE.Mesh(geoTornadoOuter!, outerFunnelMat);
      outerCone.scale.set(sc, 1.05, sc);
      outerCone.position.y = 3.0;

      const innerCone = new THREE.Mesh(geoTornadoInner!, matSharedTornadoInner!);
      innerCone.scale.set(sc, 1.0, sc);
      innerCone.position.y = 2.9;
      mesh.add(outerCone, innerCone);
    } else if (opts.kind === 'sovereign_slash') {
      // Colossal 8.5m-wide x 5.8m-tall 3D multi-layered Sovereign Conqueror Sword Wave!
      const primaryMat = createBeamPlasmaShader(color, secondaryColor);
      const accentMat = createBeamPlasmaShader(secondaryColor, 0xffffff);
      shaderMats.push(primaryMat, accentMat);

      // Horizontal 8.5m sweeping crescent wave leading along +Z
      const wideWave = new THREE.Mesh(geoSovereignWideArc!, primaryMat);
      wideWave.rotation.x = Math.PI * 0.5;
      wideWave.rotation.z = Math.PI * 0.5;

      const wideRazorCore = new THREE.Mesh(geoSovereignCoreArc!, this.razorCoreMat);
      wideRazorCore.rotation.x = Math.PI * 0.5;
      wideRazorCore.rotation.z = Math.PI * 0.5;

      // Crossed 5.8m-tall diagonal & vertical sovereign blade crescents
      const tallBladeA = new THREE.Mesh(geoSovereignTallArc!, primaryMat);
      tallBladeA.rotation.set(0, -Math.PI * 0.5, 0.36);
      const tallBladeB = new THREE.Mesh(geoSovereignTallArc!, accentMat);
      tallBladeB.rotation.set(0, -Math.PI * 0.5, -0.36);

      // Blazing helical fire/lightning ribbon wrapping across the 8.5m wave front
      const ribbon = new THREE.Mesh(geoSovereignHelixRibbon!, accentMat);
      mesh.add(wideWave, wideRazorCore, tallBladeA, tallBladeB, ribbon);
    } else if (opts.kind === 'maser_laser') {
      // Colossal 22m-long x 2.8m-diameter Hyper-Plasma Laser Beam + Helical Rings + Muzzle Starburst!
      const primaryMat = createBeamPlasmaShader(color, secondaryColor);
      const helixMat = createBeamPlasmaShader(secondaryColor, 0xffffff);
      shaderMats.push(primaryMat, helixMat);

      const core = new THREE.Mesh(geoMaserCore!, matSharedYellowCore98!);
      const outer = new THREE.Mesh(geoMaserOuter!, primaryMat);
      const helix = new THREE.Mesh(geoMaserHelix!, helixMat);

      const muzzleRingA = new THREE.Mesh(geoMaserStarburst!, primaryMat);
      muzzleRingA.position.z = -1.6;
      const muzzleRingB = new THREE.Mesh(geoMaserStarburst!, helixMat);
      muzzleRingB.position.z = -1.2;
      muzzleRingB.rotation.z = Math.PI * 0.25;
      muzzleRingB.scale.setScalar(0.82);

      const tipSphere = new THREE.Mesh(geoSphereMed!, helixMat);
      tipSphere.scale.setScalar(2.25);
      tipSphere.position.z = 18.2;

      mesh.add(core, outer, helix, muzzleRingA, muzzleRingB, tipSphere);
    } else if (opts.kind === 'colossal_meteor') {
      // Colossal 4.6m-diameter Burning 3D Asteroid / Miniature Sun / Dark Raigo Sphere!
      const coreMat = createBeamPlasmaShader(color, secondaryColor);
      const coronaMat = createBeamPlasmaShader(secondaryColor, 0xffffff);
      shaderMats.push(coreMat, coronaMat);

      const asteroidCore = new THREE.Mesh(geoColossalMeteorCore!, coreMat);
      const innerHeart = new THREE.Mesh(geoSphereMed!, matSharedYellowCore98!);
      innerHeart.scale.setScalar(2.1);
      const corona = new THREE.Mesh(geoColossalMeteorCorona!, coronaMat);
      const shockRing = new THREE.Mesh(geoColossalMeteorRing!, coronaMat);
      shockRing.rotation.x = Math.PI * 0.35;
      const reentryTail = new THREE.Mesh(geoColossalMeteorTail!, coreMat);

      mesh.add(asteroidCore, innerHeart, corona, shockRing, reentryTail);
    } else {
      const orbMat = createBeamPlasmaShader(color, 0xffffff);
      shaderMats.push(orbMat);
      const orb = new THREE.Mesh(geoSphereMed!, orbMat);
      orb.scale.setScalar(radius);
      const core = new THREE.Mesh(geoSphereSmall!, matSharedWhiteCore92!);
      core.scale.setScalar(radius);
      mesh.add(orb, core);
    }

    mesh.traverse((child) => {
      child.castShadow = false;
      child.receiveShadow = false;
    });

    _tmpSpawnDir.copy(opts.direction).normalize();
    mesh.position.copy(opts.origin);
    _tmpLookTarget.copy(opts.origin).add(_tmpSpawnDir);
    mesh.lookAt(_tmpLookTarget);
    this.group.add(mesh);

    const beamOrigin = opts.origin.clone();
    const beamDirection = _tmpSpawnDir.clone();
    const initialBeamLength = isBoloBeam ? 4.0 : 0;
    const beamEndPosition = beamOrigin.clone().addScaledVector(beamDirection, initialBeamLength);

    if (isBoloBeam) {
      // Immediate Kamehameha dragon-jaw eruption flash!
      this.vfx.spawnPlasmaDome(beamOrigin, color, secondaryColor, 1.4 * beamScale, 8.2 * beamScale, 0.36);
      this.vfx.spawnShockwave(beamOrigin, secondaryColor, 1.2 * beamScale, 9.2 * beamScale, 0.32, Math.PI * 0.5);
      if (lightningColor !== undefined) {
        this.vfx.spawnPlasmaDome(beamOrigin, lightningColor, 0xf3e8ff, 1.6 * beamScale, 9.6 * beamScale, 0.4);
        this.vfx.spawn3DLightningArcs(beamOrigin, 9, lightningColor, 1.45 * beamScale);
      }
    }

    const proj: ActiveProjectile = {
      id: this.nextId++,
      sourceSlot: opts.sourceSlot,
      ownerSlot: opts.ownerSlot,
      kind: opts.kind,
      kaminari: opts.kaminari,
      mesh,
      shaderMats,
      position: opts.origin.clone(),
      velocity: isBoloBeam ? new THREE.Vector3(0, 0, 0) : _tmpSpawnDir.clone().multiplyScalar(speed),
      radius,
      damage: opts.damage,
      knockback: opts.knockback ?? (isBoloBeam ? 18 : 12),
      burn: opts.burn ?? isBoloBeam,
      guardBreak: opts.guardBreak ?? isBoloBeam,
      hakiLightning: opts.hakiLightning ?? false,
      life: 0,
      maxLife,
      homingBendsLeft: opts.homingBends ?? 0,
      bendTimer: 0.22,
      color,
      secondaryColor,
      lightningColor,
      beamScale,
      reflected: false,
      isUltimateProjectile: opts.isUltimateProjectile ?? isBoloBeam,
      ultCastId: opts.ultCastId ?? 0,
      visualOnly: Boolean(opts.visualOnly),
      aoeSplashRadius:
        opts.aoeSplashRadius ??
        (opts.kind === 'colossal_meteor'
          ? 14.0
          : opts.kind === 'bolo_breath_beam'
            ? 11.5
            : opts.kind === 'sovereign_slash'
              ? 9.0
              : opts.kind === 'maser_laser'
                ? 7.5
                : 0),
      groundDetonated: false,
      detonated: false,
      isSustainedBeam: isBoloBeam,
      beamOrigin,
      beamDirection,
      beamMaxRange,
      beamCurrentLength: initialBeamLength,
      beamRadius: radius,
      beamTickInterval,
      beamTickCooldown: 0,
      beamTotalTicks: 0,
      beamEndPosition,
      boloRig,
    };

    this.projectiles.push(proj);
    if (this.unseen) this.hide(proj, this.unseen);
    else this.spawnMuzzleFlash(proj);
    return proj;
  }

  private hide(p: ActiveProjectile, drawn: number): void {
    p.unseen = true;
    p.mesh.visible = false;
    const speed = Math.hypot(p.velocity.x, p.velocity.z);
    if (p.isSustainedBeam) { p.beamMaxRange = Math.min(p.beamMaxRange, drawn + 3.5); return; }
    if (speed < 1) return;
    // The drawn blow lands at this very moment, so the harm must not come half a second later, nor further away than it was drawn.
    const reach = drawn + 0.6, k = Math.min(110 / speed, Math.max(1, reach / 0.12 / speed));
    if (k > 1) p.velocity.multiplyScalar(k);
    p.maxLife = Math.min(p.maxLife, reach / (speed * Math.max(1, k)));
  }

  /** Cast flash at the launch point: hot flash, glow card, ring and a forward spark cone. */
  private spawnMuzzleFlash(p: ActiveProjectile): void {
    const fx = this.vfx.particles;
    if (!fx) return;
    const o = p.position;
    const v = p.velocity;
    const sp = Math.hypot(v.x, v.y, v.z) || 1;
    const big = p.isUltimateProjectile ? 1.5 : 1;
    const s = Math.min(2.2, Math.max(0.8, (p.beamScale || 1) * big));
    fx.flash(o.x, o.y, o.z, p.color, 2.2 * s, 0.07, 1.5);
    fx.glow(o.x, o.y, o.z, p.color, 3.0 * s, 0.24, 0.55, 0.5);
    fx.ring(o.x, o.y, o.z, p.secondaryColor || p.color, 0.6 * s, 3.2 * s, 0.2, 0.9, 0.7);
    fx.sparks(o.x, o.y, o.z, p.color, Math.round(8 * s), 14, 0.42,
      v.x / sp, v.y / sp + 0.1, v.z / sp, 0.12, 0.24, 6, 0.85, 1.35);
  }

  /** Luminous wake: a short-lived glow card per frame plus trailing sparks/element motes. */
  private spawnProjectileWake(p: ActiveProjectile, dt: number): void {
    const fx = this.vfx.particles;
    if (!fx || p.kind === 'bolo_breath_beam') return;
    const o = p.position;
    const bs = p.beamScale || 1;
    const size = Math.min(6, Math.max(1.1, p.radius * 2.6)) * Math.min(2, bs);
    if (!fx.lowDetail || Math.random() < 0.5) fx.glow(o.x, o.y, o.z, p.color, size, 0.16, 0.32, 0.45);
    // ~30 sparks per second, thrown backward from the flight direction.
    if (Math.random() < dt * 30) {
      const v = p.velocity;
      const sp = Math.hypot(v.x, v.y, v.z) || 1;
      fx.sparks(o.x, o.y, o.z, Math.random() < 0.5 ? p.color : p.secondaryColor || p.color, 1,
        Math.min(9, sp * 0.25), 0.6, -v.x / sp, -v.y / sp + 0.2, -v.z / sp, 0.11, 0.3, 4, 0.8, 1.25);
    }
    if (!fx.lowDetail && Math.random() < dt * 6) {
      spawnElementSecondary(fx, projectileElement(p), o.x, o.y, o.z, 0.45 * Math.min(1.6, bs), p.color);
    }
  }

  /**
   * Optional per-frame anchor update so Kaido Dragon's sustained Bolo Breath stays locked to his jaws!
   */
  public updateBeamAnchor(
    p: ActiveProjectile,
    origin: THREE.Vector3,
    direction?: THREE.Vector3
  ): void {
    if (!p.isSustainedBeam) return;
    p.beamOrigin.copy(origin);
    if (direction && direction.lengthSq() > 1e-6) {
      p.beamDirection.copy(direction).normalize();
    }
    p.mesh.position.copy(p.beamOrigin);
    _tmpLookTarget.copy(p.beamOrigin).add(p.beamDirection);
    p.mesh.lookAt(_tmpLookTarget);
    p.beamEndPosition.copy(p.beamOrigin).addScaledVector(p.beamDirection, p.beamCurrentLength);
  }

  public commitSustainedBeamTick(p: ActiveProjectile): void {
    if (!p.isSustainedBeam) return;
    p.beamTickCooldown = p.beamTickInterval;
    p.beamTotalTicks++;
  }

  /**
   * Sweeps the sustained fire beam corridor against a target and consumes a multi-tick burn hit every `beamTickInterval` (0.16s).
   * Pass `{ commitTick: false }` when hitting multiple targets in the same tick and call `commitSustainedBeamTick(p)` once afterwards.
   */
  public tryConsumeSustainedBeamHit(
    p: ActiveProjectile,
    targetCenter: THREE.Vector3,
    targetRadius = 1.35,
    opts?: { commitTick?: boolean }
  ): SustainedBeamHitResult | null {
    if (!p.isSustainedBeam || p.beamTickCooldown > 0) return null;

    _tmpBeamToTarget.subVectors(targetCenter, p.beamOrigin);
    const rawProj = _tmpBeamToTarget.dot(p.beamDirection);
    if (rawProj < -1.5 || rawProj > p.beamCurrentLength + targetRadius) {
      return null;
    }
    const clampedProj = Math.max(0, Math.min(p.beamCurrentLength, rawProj));
    _tmpBeamClosest.copy(p.beamOrigin).addScaledVector(p.beamDirection, clampedProj);

    const hitThreshold = p.beamRadius + targetRadius;
    if (_tmpBeamClosest.distanceToSquared(targetCenter) > hitThreshold * hitThreshold) {
      return null;
    }

    const commitTick = opts?.commitTick !== false;
    if (commitTick) {
      p.beamTickCooldown = p.beamTickInterval;
      p.beamTotalTicks++;
    }
    const isFinalBurst = p.life >= p.maxLife - p.beamTickInterval * 1.15;
    const bs = p.beamScale || 1;
    const boltHex = p.lightningColor ?? p.secondaryColor;

    // Scorched hit-sparks & fire burst directly at the contact point inside the fire corridor!
    if (!p.unseen) {
      this.vfx.spawnSprite('fire', _tmpBeamClosest, {
        color: p.color,
        startScale: 3.0 * Math.min(1.5, bs),
        endScale: 0.65 * Math.min(1.5, bs),
        maxLife: 0.26,
      });
      this.vfx.spawnShockwave(_tmpBeamClosest, p.secondaryColor, 1.0 * bs, 6.4 * bs, 0.24);
      if (p.lightningColor !== undefined) {
        this.vfx.spawnShockwave(_tmpBeamClosest, p.lightningColor, 1.1 * bs, 7.6 * bs, 0.28);
      }
      if (p.hakiLightning || isFinalBurst) {
        this.vfx.spawn3DLightningArcs(_tmpBeamClosest, isFinalBurst ? 7 : 3, boltHex, 1.35 * Math.min(1.5, bs));
      }
    }

    return {
      hit: true,
      hitPos: _tmpBeamClosest.clone(),
      distanceAlongBeam: clampedProj,
      tickIndex: p.beamTotalTicks + (commitTick ? 0 : 1),
      isFinalBurst,
    };
  }

  /**
   * Spawns dramatic impact explosion dome, crater shockwaves & lightning when a giant Ultimate projectile detonates!
   */
  public detonateImpact(p: ActiveProjectile): void {
    if (p.detonated) return;
    p.detonated = true;
    if (p.unseen) return;
    if (this.vfx.particles) {
      const at = p.kind === 'bolo_breath_beam' ? p.beamEndPosition : p.position;
      const v = p.velocity;
      spawnLayeredImpact(
        this.vfx.particles, at.x, at.y, at.z, p.color,
        p.isUltimateProjectile || p.kind === 'colossal_meteor' ? 3 : 2,
        projectileElement(p), v.x, v.z, Math.min(2.2, Math.max(0.85, p.beamScale || 1))
      );
    }

    if (p.kind === 'bolo_breath_beam') {
      const impactPt = p.beamEndPosition;
      const bs = p.beamScale || 1;
      const boltHex = p.lightningColor ?? p.secondaryColor;
      _tmpBeamTipFloor.set(impactPt.x, Math.max(0.15, Math.min(2.2, impactPt.y)), impactPt.z);
      this.vfx.spawnPlasmaDome(impactPt, p.color, p.secondaryColor, 2.2 * bs, 17.5 * bs, 0.62);
      this.vfx.spawnEnergyPillar(_tmpBeamTipFloor, p.color, 4.4 * bs, 26.0 * Math.min(1.4, bs), 0.66);
      this.vfx.spawnShockwave(_tmpBeamTipFloor, p.color, 2.0 * bs, 18.5 * bs, 0.54);
      this.vfx.spawnShockwave(_tmpBeamTipFloor, p.secondaryColor, 1.5 * bs, 14.5 * bs, 0.46);
      this.vfx.spawn3DLightningArcs(impactPt, 9, boltHex, 1.75 * Math.min(1.5, bs));
      this.vfx.spawnGroundCrater(_tmpBeamTipFloor, 6.4 * bs, p.color, 3.2);
      this.vfx.spawnCrossFlare(impactPt, p.secondaryColor, 4.8 * Math.min(1.5, bs), 0.34);
      this.vfx.spawnDirectionalSparks(impactPt, 16, p.secondaryColor, 1.55 * Math.min(1.5, bs));
      if (p.lightningColor !== undefined) {
        this.vfx.spawnPlasmaDome(_tmpBeamTipFloor, p.lightningColor, 0xf3e8ff, 2.4 * bs, 19.5 * bs, 0.68);
        this.vfx.spawnShockwave(_tmpBeamTipFloor, p.lightningColor, 2.2 * bs, 21.5 * bs, 0.58);
        this.vfx.spawn3DLightningArcs(_tmpBeamTipFloor, 10, p.lightningColor, 2.15);
      }
    } else if (p.kind === 'colossal_meteor') {
      _tmpFloorWake.set(p.position.x, Math.max(0.12, Math.min(1.4, p.position.y)), p.position.z);
      this.vfx.spawnPlasmaDome(_tmpFloorWake, p.color, p.secondaryColor, 1.8, 14.2, 0.58);
      this.vfx.spawnEnergyPillar(_tmpFloorWake, p.color, 3.8, 22, 0.65);
      this.vfx.spawnShockwave(_tmpFloorWake, p.color, 1.8, 15.5, 0.52);
      this.vfx.spawnShockwave(_tmpFloorWake, p.secondaryColor, 1.2, 12.0, 0.44);
      this.vfx.spawn3DLightningArcs(_tmpFloorWake, 8, p.secondaryColor, 1.65);
      this.vfx.spawnGroundCrater(_tmpFloorWake, 6.8, p.color, 3.2);
      this.vfx.spawnCrossFlare(_tmpFloorWake, p.secondaryColor, 4.6, 0.32);
      this.vfx.spawnDirectionalSparks(_tmpFloorWake, 16, p.secondaryColor, 1.55);
    } else if (p.kind === 'sovereign_slash') {
      this.vfx.spawnPlasmaDome(p.position, p.color, p.secondaryColor, 1.5, 9.2, 0.48);
      this.vfx.spawnShockwave(p.position, p.color, 1.4, 11.5, 0.42);
      this.vfx.spawn3DLightningArcs(p.position, 6, p.secondaryColor, 1.35);
      this.vfx.spawnCrossFlare(p.position, p.secondaryColor, 3.8, 0.26);
      this.vfx.spawnDirectionalSparks(p.position, 12, p.secondaryColor, 1.3);
      if (p.position.y < 3.6) {
        this.vfx.spawnGroundCrater(p.position, 4.4, p.color, 2.6);
      }
    } else if (p.kind === 'maser_laser') {
      this.vfx.spawnPlasmaDome(p.position, p.color, p.secondaryColor, 1.3, 8.2, 0.44);
      this.vfx.spawnShockwave(p.position, p.secondaryColor, 1.2, 10.2, 0.38);
      this.vfx.spawn3DLightningArcs(p.position, 5, p.color, 1.25);
      this.vfx.spawnCrossFlare(p.position, p.secondaryColor, 3.4, 0.25);
      this.vfx.spawnDirectionalSparks(p.position, 11, p.secondaryColor, 1.25);
      if (p.position.y < 3.6) {
        this.vfx.spawnGroundCrater(p.position, 3.8, p.color, 2.5);
      }
    } else if (p.kind === 'lightning_bolt') {
      _tmpFloorWake.set(p.position.x, Math.max(0.12, Math.min(1.2, p.position.y)), p.position.z);
      _tmpBeamTipFloor.set(p.position.x, _tmpFloorWake.y + 15.0, p.position.z);
      this.vfx.spawnSimplexLightningBolt(_tmpBeamTipFloor, _tmpFloorWake, {
        colorHex: 0x2563eb,
        coreHex: 0xf0f9ff,
        width: 0.34,
        displacement: 1.15,
        duration: 0.34,
        segments: 14,
        branches: 2,
      });
      this.vfx.spawnEnergyPillar(_tmpFloorWake, p.secondaryColor, 2.0, 17.5, 0.42);
      this.vfx.spawnShockwave(_tmpFloorWake, p.secondaryColor, 1.0, 11.2, 0.36);
      this.vfx.spawnShockwave(_tmpFloorWake, 0x2563eb, 0.8, 8.6, 0.30);
      this.vfx.spawn3DLightningArcs(_tmpFloorWake, 7, p.secondaryColor, 1.45);
      this.vfx.spawnRockDebris(_tmpFloorWake, 8, p.secondaryColor, 1.15);
      this.vfx.spawnGroundCrater(_tmpFloorWake, 4.6, p.secondaryColor, 2.8);
      this.vfx.spawnCrossFlare(_tmpFloorWake, p.secondaryColor, 3.8, 0.26);
      this.vfx.spawnDirectionalSparks(_tmpFloorWake, 12, p.secondaryColor, 1.35);
    } else {
      this.vfx.spawnCrossFlare(p.position, p.color, 1.9, 0.2);
      this.vfx.spawnDirectionalSparks(p.position, 7, p.secondaryColor, 0.95);
      this.vfx.spawnShockwave(p.position, p.color, 0.45, Math.max(2.6, p.radius * 3.8), 0.22);
      if (p.position.y < 3.2) {
        this.vfx.spawnGroundCrater(p.position, Math.max(1.8, p.radius * 1.4), p.color);
      }
    }
  }

  /**
   * Gear 5 Rubberized Terrain Reflect: reverses incoming enemy projectiles cleanly back at attacker!
   */
  public reflectNearby(
    reflectorSlot: 1 | 2,
    center: THREE.Vector3,
    radius: number
  ): number {
    let reflectedCount = 0;
    for (const p of this.projectiles) {
      if (p.ownerSlot === reflectorSlot || p.isUltimateProjectile || p.isSustainedBeam) continue;
      if (p.position.distanceTo(center) <= radius + p.radius) {
        p.ownerSlot = reflectorSlot;
        p.sourceSlot = undefined;
        p.velocity.multiplyScalar(-1.35);
        p.damage = Math.round(p.damage * 1.25);
        p.life = 0;
        p.reflected = true;
        _tmpLookTarget.copy(p.position).add(p.velocity);
        p.mesh.lookAt(_tmpLookTarget);
        this.vfx.spawnSteamOrNikaClouds(p.position, 5, 0xffffff, 3.2);
        this.vfx.spawnShockwave(p.position, 0xffffff, 1.0, 6.5, 0.35);
        reflectedCount++;
      }
    }
    return reflectedCount;
  }

  public update(
    dt: number,
    getTargetPos: (ownerSlot: 1 | 2) => THREE.Vector3
  ): void {
    this.elapsed += dt;
    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      const p = this.projectiles[i];
      if (p.groundDetonated) {
        this.removeAt(i);
        continue;
      }
      p.life += dt;
      if (p.life >= p.maxLife) {
        this.detonateImpact(p);
        this.removeAt(i);
        continue;
      }

      for (let m = 0; m < p.shaderMats.length; m++) {
        p.shaderMats[m].uniforms.uTime.value = this.elapsed;
      }
      if (!p.unseen) this.spawnProjectileWake(p, dt);

      // Colossal 54m Kaido Dragon Kamehameha Bolo Breath Sustained Fire Beam!
      if (p.kind === 'bolo_breath_beam' && p.boloRig) {
        p.beamTickCooldown = Math.max(0, p.beamTickCooldown - dt);

        // Rapid Kamehameha eruption from 4m -> beamMaxRange (54m) in the first 0.18s!
        const eruptU = Math.min(1, p.life / BOLO_BREATH_ERUPT_TIME);
        const eruptEase = 1 - Math.pow(1 - eruptU, 3);
        p.beamCurrentLength = 4.0 + (p.beamMaxRange - 4.0) * eruptEase;

        // Smooth taper during the final 0.22s extinguish
        const timeLeft = p.maxLife - p.life;
        const fadeEnv = timeLeft < 0.22 ? Math.max(0.06, timeLeft / 0.22) : 1.0;

        // High-frequency Kamehameha beam pulsing diameter oscillation (scaled by beamScale)
        const rig = p.boloRig;
        const bs = rig.beamScale || 1;
        const corePulse = (0.94 + Math.sin(this.elapsed * 46) * 0.14) * fadeEnv * bs;
        const sheathPulse = (0.96 + Math.cos(this.elapsed * 38) * 0.16) * fadeEnv * bs;
        const mouthPulse = (0.96 + Math.sin(this.elapsed * 52) * 0.18) * fadeEnv * bs;

        // 1. Dragon-Mouth Charge Flare Sphere & Counter-Rotating Ember Rings
        rig.mouthFlareCore.scale.setScalar(mouthPulse);
        rig.mouthFlareCorona.scale.setScalar(mouthPulse * (1.04 + Math.cos(this.elapsed * 34) * 0.12));
        rig.mouthEmberRingA.rotation.z += dt * 13.5;
        rig.mouthEmberRingA.rotation.x += dt * 4.2;
        rig.mouthEmberRingA.scale.setScalar(mouthPulse);
        rig.mouthEmberRingB.rotation.z -= dt * 11.0;
        rig.mouthEmberRingB.rotation.y += dt * 5.6;
        rig.mouthEmberRingB.scale.setScalar(mouthPulse * 0.88);

        // 2. Colossal Stretched Beam Core
        rig.beamCore.scale.set(corePulse, corePulse, p.beamCurrentLength);
        rig.beamCore.rotation.z += dt * 14.0;

        // 3. Roaring Outer Spiral Flame Sheath + Counter-Rotating Longitudinal Spiral Ribbons
        rig.beamOuterSheath.scale.set(sheathPulse, sheathPulse, p.beamCurrentLength);
        rig.beamOuterSheath.rotation.z += dt * 11.0;
        const helixZScale = p.beamCurrentLength / BOLO_BREATH_REF_LENGTH;
        rig.spiralHelixA.scale.set(sheathPulse, sheathPulse, helixZScale);
        rig.spiralHelixA.rotation.z += dt * 17.5;
        rig.spiralHelixB.scale.set(sheathPulse, sheathPulse, helixZScale);
        rig.spiralHelixB.rotation.z -= dt * 13.5;

        // Outer Purple Lightning Helices Coiling Around the Blazing Flames
        if (rig.lightningHelixA && rig.lightningHelixB) {
          const boltPulse = sheathPulse * (1.03 + Math.sin(this.elapsed * 58) * 0.09);
          rig.lightningHelixA.scale.set(boltPulse, boltPulse, helixZScale);
          rig.lightningHelixA.rotation.z += dt * 24.0;
          rig.lightningHelixB.scale.set(boltPulse, boltPulse, helixZScale);
          rig.lightningHelixB.rotation.z -= dt * 21.0;
        }

        // 4. Expanding Mach Shockwave Compression Rings sliding forward along the beam!
        for (let k = 0; k < rig.machRings.length; k++) {
          const ring = rig.machRings[k];
          const ringU = (k / BOLO_BREATH_MACH_RING_COUNT + p.life * 1.55) % 1.0;
          ring.position.z = Math.max(1.2, ringU * p.beamCurrentLength);
          const radial =
            (0.76 + ringU * 0.74 + Math.sin(this.elapsed * 34 + k * 1.35) * 0.08) * fadeEnv * bs;
          ring.scale.set(radial, radial, 1.0 + ringU * 0.55);
          ring.rotation.z += dt * (k % 2 === 0 ? 9.5 : -9.5);
        }

        // 5. Impact Fireball Detonation Head tracking leading tip
        rig.impactHeadGroup.position.z = p.beamCurrentLength;
        const headScale =
          (0.86 + Math.min(0.38, eruptU * 0.38) + Math.sin(this.elapsed * 42) * 0.14) * fadeEnv * bs;
        rig.impactHeadGroup.scale.setScalar(headScale);
        rig.impactFireball.rotation.x += dt * 5.4;
        rig.impactFireball.rotation.y += dt * 6.8;
        rig.impactCrown.rotation.z -= dt * 12.5;
        if (rig.impactLightningCrown) {
          rig.impactLightningCrown.rotation.z += dt * 18.0;
          rig.impactLightningCrown.rotation.x -= dt * 6.5;
        }

        if (p.beamTurn) {
          // The breath sweeps with the dragon's head.
          const level = Math.hypot(p.beamDirection.x, p.beamDirection.z);
          p.beamDirection.set(p.beamTurn.x * level, p.beamDirection.y, p.beamTurn.z * level);
          p.beamTurn = undefined;
          p.mesh.position.copy(p.beamOrigin);
          p.mesh.lookAt(_tmpLookTarget.copy(p.beamOrigin).add(p.beamDirection));
        }

        // Keep 3D mesh anchored at dragon jaws; update beam tip & closest-point hitbox proxy `p.position`
        p.mesh.position.copy(p.beamOrigin);
        p.beamEndPosition
          .copy(p.beamOrigin)
          .addScaledVector(p.beamDirection, p.beamCurrentLength);

        const target = getTargetPos(p.ownerSlot);
        _tmpBeamToTarget.subVectors(target, p.beamOrigin);
        const projDist = Math.max(
          0,
          Math.min(p.beamCurrentLength, _tmpBeamToTarget.dot(p.beamDirection))
        );
        p.position.copy(p.beamOrigin).addScaledVector(p.beamDirection, projDist);
        if (p.unseen) continue;

        // Build perpendicular frame around beamDirection for orbiting purple lightning & wide fire blooms
        const refAx = Math.abs(p.beamDirection.y) > 0.9 ? _tmpBeamRightRef : _tmpBeamUpRef;
        _tmpBeamTanA.crossVectors(p.beamDirection, refAx).normalize();
        _tmpBeamTanB.crossVectors(p.beamDirection, _tmpBeamTanA).normalize();
        const hasVioletLightning = p.lightningColor !== undefined;
        const fireColorPick =
          Math.random() < 0.36 ? p.secondaryColor : Math.random() < 0.55 ? 0xff6a00 : p.color;

        // Continuous bright blazing ember sparks & scorched corridor fire blooms along the beam & impact head!
        if (Math.random() < (hasVioletLightning ? 0.96 : 0.82)) {
          _tmpBeamSparkPos.copy(p.beamEndPosition);
          _tmpBeamSparkPos.x += (Math.random() - 0.5) * 5.2 * bs;
          _tmpBeamSparkPos.y += (Math.random() - 0.5) * 4.2 * bs;
          _tmpBeamSparkPos.z += (Math.random() - 0.5) * 5.2 * bs;
          this.vfx.spawnSprite('fire', _tmpBeamSparkPos, {
            color: fireColorPick,
            startScale: 3.4 * Math.min(1.6, bs),
            endScale: 0.55 * bs,
            maxLife: 0.32,
          });
        }
        if (Math.random() < (hasVioletLightning ? 0.9 : 0.65)) {
          const sampleDist = Math.random() * p.beamCurrentLength;
          const phi = Math.random() * Math.PI * 2;
          const rSpread = (1.1 + Math.random() * 1.45) * bs;
          _tmpBeamSparkPos
            .copy(p.beamOrigin)
            .addScaledVector(p.beamDirection, sampleDist)
            .addScaledVector(_tmpBeamTanA, Math.cos(phi) * rSpread)
            .addScaledVector(_tmpBeamTanB, Math.sin(phi) * rSpread);
          this.vfx.spawnSprite('fire', _tmpBeamSparkPos, {
            color: Math.random() < 0.4 ? 0xfef08a : p.color,
            startScale: 2.65 * Math.min(1.55, bs),
            endScale: 0.45 * bs,
            maxLife: 0.28,
          });
          if (Math.random() < 0.42) {
            _tmpFloorWake.set(_tmpBeamSparkPos.x, 0.14, _tmpBeamSparkPos.z);
            this.vfx.spawnShockwave(
              _tmpFloorWake,
              hasVioletLightning && Math.random() < 0.45 ? p.lightningColor! : p.color,
              1.2 * bs,
              7.4 * bs,
              0.27
            );
          }
        }
        // Dazzling purple lightning bolts coiling & leaping around the blazing flame perimeter!
        if (hasVioletLightning) {
          const boltHex = p.lightningColor!;
          if (Math.random() < 0.85) {
            const z0 = Math.random() * Math.max(4, p.beamCurrentLength - 7);
            const z1 = Math.min(p.beamCurrentLength, z0 + 6 + Math.random() * 9);
            const ang0 = Math.random() * Math.PI * 2;
            const ang1 = ang0 + (Math.random() < 0.5 ? 1 : -1) * (0.9 + Math.random() * 1.2);
            const ringR = 2.65 * bs;
            _tmpBoltStart
              .copy(p.beamOrigin)
              .addScaledVector(p.beamDirection, z0)
              .addScaledVector(_tmpBeamTanA, Math.cos(ang0) * ringR)
              .addScaledVector(_tmpBeamTanB, Math.sin(ang0) * ringR);
            _tmpBoltEnd
              .copy(p.beamOrigin)
              .addScaledVector(p.beamDirection, z1)
              .addScaledVector(_tmpBeamTanA, Math.cos(ang1) * ringR * 1.08)
              .addScaledVector(_tmpBeamTanB, Math.sin(ang1) * ringR * 1.08);
            this.vfx.spawnSimplexLightningBolt(_tmpBoltStart, _tmpBoltEnd, {
              colorHex: boltHex,
              coreHex: 0xf5d0fe,
              width: 0.28 * Math.min(1.45, bs),
              displacement: 1.05 * bs,
              duration: 0.24,
              segments: 12,
              branches: 2,
            });
          }
          if (Math.random() < 0.58) {
            const arcDist = Math.random() * p.beamCurrentLength;
            const phi = Math.random() * Math.PI * 2;
            const perimeterR = 2.35 * bs;
            _tmpBeamSparkPos
              .copy(p.beamOrigin)
              .addScaledVector(p.beamDirection, arcDist)
              .addScaledVector(_tmpBeamTanA, Math.cos(phi) * perimeterR)
              .addScaledVector(_tmpBeamTanB, Math.sin(phi) * perimeterR);
            this.vfx.spawn3DLightningArcs(_tmpBeamSparkPos, 3, boltHex, 1.45 * Math.min(1.4, bs));
          }
        } else if (p.hakiLightning && Math.random() < 0.45) {
          const arcDist = Math.random() * p.beamCurrentLength;
          _tmpBeamSparkPos.copy(p.beamOrigin).addScaledVector(p.beamDirection, arcDist);
          this.vfx.spawn3DLightningArcs(_tmpBeamSparkPos, 2, p.secondaryColor, 1.25);
        }
        continue;
      }

      // Snakeman Python 90-degree mid-air homing bend + Mach ring!
      if (p.kind === 'python_homing' && p.homingBendsLeft > 0) {
        p.bendTimer -= dt;
        if (p.bendTimer <= 0) {
          p.homingBendsLeft--;
          p.bendTimer = 0.24;
          const target = getTargetPos(p.ownerSlot);
          _toTarget.subVectors(target, p.position);
          _toTarget.y = Math.max(-2, target.y + 1.6 - p.position.y);
          const speed = p.velocity.length() * 1.14;
          if (_toTarget.lengthSq() > 0.1) {
            p.velocity.copy(_toTarget.normalize().multiplyScalar(speed));
            _tmpLookTarget.copy(p.position).add(p.velocity);
            p.mesh.lookAt(_tmpLookTarget);
            if (!p.unseen) {
              this.vfx.spawnShockwave(p.position, 0xe11d48, 0.6, 4.0, 0.24, Math.PI * 0.45);
              this.vfx.spawn3DLightningArcs(p.position, 2, 0xe11d48, 0.75);
            }
          }
        }
      }

      p.position.addScaledVector(p.velocity, dt);
      p.mesh.position.copy(p.position);

      if (p.kind === 'colossal_meteor') {
        if (p.mesh.children[0]) {
          p.mesh.children[0].rotation.x += dt * 3.4;
          p.mesh.children[0].rotation.y += dt * 4.2;
        }
        if (p.mesh.children[3]) {
          p.mesh.children[3].rotation.z += dt * 7.5;
        }
        if (p.position.y <= 1.2) {
          p.position.y = 1.2;
          p.mesh.position.y = 1.2;
          p.groundDetonated = true;
          this.detonateImpact(p);
          continue;
        }
      } else if (p.kind === 'tornado') {
        p.mesh.rotation.y += dt * 16;
      } else if (p.kind === 'maser_laser') {
        p.mesh.rotateZ(dt * 18);
      } else if (p.kind === 'lightning_bolt') {
        p.mesh.rotateZ(dt * 14);
        const floor = p.kaminari ? this.vfx.floorAt?.(p.position.x, p.position.z) ?? 0 : 0;
        if (p.position.y <= floor + .85) {
          p.position.y = floor + .85;
          p.mesh.position.y = p.position.y;
          p.groundDetonated = true;
          this.detonateImpact(p);
          continue;
        }
      } else if (
        p.kind === 'fire_beam' ||
        p.kind === 'mouth_beam' ||
        p.kind === 'dragon_slash'
      ) {
        p.mesh.rotateZ(dt * 14);
      }

      if (
        p.kind !== 'colossal_meteor' &&
        p.kind !== 'lightning_bolt' &&
        p.position.y <= 0.45 &&
        p.velocity.y < 0
      ) {
        p.position.y = 0.45;
        p.mesh.position.y = 0.45;
        this.detonateImpact(p);
        this.removeAt(i);
        continue;
      }

      if (p.unseen) continue;
      if (p.kind === 'sovereign_slash') {
        // Ground shock-scar wake + blazing fire/Conqueror lightning along the arena floor!
        if (Math.random() < 0.72) {
          _tmpFloorWake.set(p.position.x, 0.12, p.position.z);
          this.vfx.spawnShockwave(_tmpFloorWake, p.color, 1.1, 6.2, 0.24);
          if (p.burn) {
            this.vfx.spawnSprite('fire', p.position, {
              color: p.color,
              startScale: 2.15,
              endScale: 0.45,
              maxLife: 0.26,
            });
          }
          if (p.hakiLightning) {
            this.vfx.spawn3DLightningArcs(p.position, 2, p.secondaryColor, 1.05);
          }
        }
      } else if (p.kind === 'colossal_meteor' || p.kind === 'maser_laser') {
        if (Math.random() < 0.65) {
          this.vfx.spawnSprite('fire', p.position, {
            color: p.color,
            startScale: p.kind === 'colossal_meteor' ? 2.65 : 2.1,
            endScale: 0.5,
            maxLife: 0.28,
          });
          if (p.hakiLightning) {
            this.vfx.spawn3DLightningArcs(p.position, 2, p.secondaryColor, 1.15);
          }
        }
      } else if (Math.random() < 0.46) {
        if (p.kind === 'fire_beam' || p.kind === 'mouth_beam') {
          this.vfx.spawnSprite('fire', p.position, {
            color: p.color,
            startScale: p.kind === 'mouth_beam' ? 1.85 : 1.35,
            endScale: 0.35,
            maxLife: 0.24,
          });
        } else if (
          p.kind === 'lightning_bolt' ||
          p.kind === 'dragon_slash' ||
          p.hakiLightning
        ) {
          this.vfx.spawn3DLightningArcs(
            p.position,
            1,
            p.kind === 'lightning_bolt' ? p.secondaryColor : p.color,
            0.7
          );
        }
      }
    }
  }

  public removeAt(index: number): void {
    const p = this.projectiles[index];
    this.group.remove(p.mesh);
    // Dispose only per-projectile ShaderMaterials (geometries and invariant core/accent materials are shared!)
    for (let i = 0; i < p.shaderMats.length; i++) {
      p.shaderMats[i].dispose();
    }
    this.projectiles.splice(index, 1);
  }

  public clearAll(): void {
    while (this.projectiles.length > 0) {
      this.removeAt(0);
    }
  }
}

const PROJECTILE_FX_ELEMENT: Partial<Record<ProjectileKind, FxElement>> = {
  fire_beam: 'fire',
  bolo_breath_beam: 'fire',
  colossal_meteor: 'magma',
  lightning_bolt: 'lightning',
  maser_laser: 'nika',
  wind_scythe: 'wind',
  tornado: 'wind',
  crescent_slash: 'wind',
  cross_slash: 'wind',
};

/** Element of a projectile's impact layers: by kind, else guessed from its colour. */
function projectileElement(p: ActiveProjectile): FxElement {
  if (p.hakiLightning) return 'haki';
  return PROJECTILE_FX_ELEMENT[p.kind] ?? elementFromColor(p.color);
}
