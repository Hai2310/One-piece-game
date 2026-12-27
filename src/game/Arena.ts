import { paintGroundLight, lightArenaMaterial } from './MobaArt';
import * as THREE from 'three';
import { Sky } from 'three/addons/objects/Sky.js';
import { GLTFLoader, type GLTF } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { DRACOLoader } from 'three/examples/jsm/loaders/DRACOLoader.js';
import { clone as cloneSkeleton } from 'three/examples/jsm/utils/SkeletonUtils.js';
import { MeshoptDecoder } from 'meshoptimizer/decoder';
import type { LoadedAssets } from './AssetManager';
import { ArenaBVHHelper } from './PhysicsAndBVH';
import { RubberWorldShaderController } from './shaders/RubberWorldShader';
import { shapePoints } from './pointShape';
import type { BossTelegraphZone, TreasureZoneNetState } from '../../shared/protocol';
import type { GraphicsQuality, StageId, WeatherId } from './types';
import {
  ArenaAnimeEnhancer,
  createAnimeCliffPerimeter,
  createAnimeOrganicProp,
} from './ArenaAnimeEnhancer';

import {
  ARENA_RADIUS,
  WIDE_ARENA_SCALE,
  computeArenaScaleForMode,
  getActiveArenaRadius,
  setActiveArenaRadius,
} from './combatRules';

export {
  ARENA_RADIUS,
  WIDE_ARENA_SCALE,
  computeArenaScaleForMode,
  getActiveArenaRadius,
  setActiveArenaRadius,
};

export interface TwinStrongholdVisualSync {
  active: boolean;
  team1Base: {
    x: number;
    z: number;
    hpRatio: number;
    underAttack: boolean;
    inFountain: boolean;
    turretFireFlash: number;
  };
  team2Base: {
    x: number;
    z: number;
    hpRatio: number;
    underAttack: boolean;
    inFountain: boolean;
    turretFireFlash: number;
  };
  objectives: Array<{
    id: 'A' | 'B' | 'C';
    x: number;
    z: number;
    ownerTeam: 0 | 1 | 2;
    capturingTeam: 0 | 1 | 2;
    capturePct: number;
    contested: boolean;
  }>;
  dominationTeam: 0 | 1 | 2;
}

export type ArenaBattleFaction = 'marine' | 'pirate';

export type MobaTowerTier =
  | 'outer_top'
  | 'inner_top'
  | 'base_top'
  | 'outer_mid'
  | 'inner_mid'
  | 'base_mid'
  | 'outer_bot'
  | 'inner_bot'
  | 'base_bot'
  | 'nexus';

export type MobaJungleMonsterKind =
  | 'king_kong'      // Purple Pit (Top-Left River) — evolves into Supreme Tyrant King Kong at 15:00!
  | 'sea_dragon'     // Gold Pit (Bottom-Right River) — One Piece Golden Sea King Dragon!
  | 'red_buff'       // Fire Gorilla / Bepo Flame Buff Camp
  | 'blue_buff'      // Sea King / Haki Blue Buff Camp
  | 'small_camp';    // Pirate Wolf / Island Beast small jungle camp

export interface MobaJungleMonsterVisual {
  id: string;
  kind: MobaJungleMonsterKind;
  x: number;
  z: number;
  yaw: number;
  hpRatio: number;
  alive: boolean;
  evolved15Min?: boolean; // true at 15:00+ for Supreme Tyrant King Kong!
  inCombat?: boolean;
}

export interface MobaHealthRelicVisual {
  id: string;
  x: number;
  z: number;
  available: boolean;
}

export interface MobaBattlefieldVisualSync {
  active: boolean;
  team1Faction: ArenaBattleFaction;
  team2Faction: ArenaBattleFaction;
  towers: Array<{
    id: string;
    team: 1 | 2;
    tier: MobaTowerTier;
    x: number;
    z: number;
    hpRatio: number;
    attackRange: number;
    alive: boolean;
    underAttack: boolean;
    targetingHero: boolean;
    fireFlash: number;
    targetPos?: { x: number; y: number; z: number } | null;
  }>;
  bushes: Array<{
    id: string;
    x: number;
    z: number;
    radius: number;
    p1Inside: boolean;
  }>;
  minions: Array<{
    id: number;
    team: 1 | 2;
    faction: ArenaBattleFaction;
    kind: 'melee' | 'siege';
    x: number;
    z: number;
    yaw: number;
    hpRatio: number;
    attacking: boolean;
  }>;
  monsters?: MobaJungleMonsterVisual[];
  healthRelics?: MobaHealthRelicVisual[];
  vanguardBeasts?: Array<{
    id: number;
    team: 1 | 2;
    x: number;
    z: number;
    yaw: number;
    hpRatio: number;
    isSupreme?: boolean;
  }>;
}

interface MobaFactionMaterials {
  stoneMat: THREE.MeshToonMaterial;
  trimMat: THREE.MeshToonMaterial;
  accentMat: THREE.MeshToonMaterial;
  pennantMat: THREE.MeshBasicMaterial;
  goldMat: THREE.MeshStandardMaterial;
}

interface MobaTowerActor {
  root: THREE.Group;
  structureGroup: THREE.Group;
  nexusSpiresGroup: THREE.Group;
  marineCrestGroup: THREE.Group;
  pirateCrestGroup: THREE.Group;
  stoneMeshes: THREE.Mesh[];
  trimMeshes: THREE.Mesh[];
  accentMeshes: THREE.Mesh[];
  goldMeshes: THREE.Mesh[];
  pennants: THREE.Mesh[];
  crystal: THREE.Mesh;
  crystalMat: THREE.MeshStandardMaterial;
  crystalHalo: THREE.Mesh;
  crystalHaloMat: THREE.MeshBasicMaterial;
  fireFlare: THREE.Mesh;
  fireFlareMat: THREE.MeshBasicMaterial;
  rangeRingMesh: THREE.Mesh;
  rangeRingMat: THREE.MeshBasicMaterial;
  rangeFillMesh: THREE.Mesh;
  rangeFillMat: THREE.MeshBasicMaterial;
  targetBeamMesh: THREE.Mesh;
  targetBeamMat: THREE.MeshBasicMaterial;
  hpBarGroup: THREE.Group;
  hpFillMesh: THREE.Mesh;
  hpFillMat: THREE.MeshBasicMaterial;
  hpTeamBadgeMat: THREE.MeshBasicMaterial;
  rubbleGroup: THREE.Group;
  rubbleEmberMat: THREE.MeshBasicMaterial;
  active: boolean;
  team: 1 | 2;
  tier: MobaTowerTier;
  appliedFaction: ArenaBattleFaction | null;
  x: number;
  z: number;
  hpRatio: number;
  attackRange: number;
  alive: boolean;
  underAttack: boolean;
  targetingHero: boolean;
  fireFlash: number;
  hasTargetPos: boolean;
  targetPos: THREE.Vector3;
}

interface MobaBushActor {
  root: THREE.Group;
  tuftGroup: THREE.Group;
  stealthRing: THREE.Mesh;
  stealthRingMat: THREE.MeshBasicMaterial;
  stealthAuraDisc: THREE.Mesh;
  stealthAuraMat: THREE.MeshBasicMaterial;
  active: boolean;
  p1Inside: boolean;
  stealthLerp: number;
  phase: number;
}

interface MobaMinionActor {
  root: THREE.Group;
  bodyRoot: THREE.Group;
  torsoMesh: THREE.Mesh;
  marineParts: THREE.Group;
  pirateParts: THREE.Group;
  weaponPivot: THREE.Group;
  marineWeapon: THREE.Mesh;
  pirateWeapon: THREE.Mesh;
  siegeCannon: THREE.Mesh;
  hpBarGroup: THREE.Group;
  hpFillMesh: THREE.Mesh;
  hpFillMat: THREE.MeshBasicMaterial;
  active: boolean;
  team: 1 | 2;
  appliedFaction: ArenaBattleFaction | null;
  kind: 'melee' | 'siege';
  attacking: boolean;
  phaseSeed: number;
}

type MobaBossClipKey = 'idle' | 'attack' | 'roar' | 'walk';

interface MobaBossMaterialRef {
  mat: THREE.MeshStandardMaterial;
  baseEmissive: THREE.Color;
  baseEmissiveIntensity: number;
  isAccent: boolean;
}

interface MobaBossGlbTemplate {
  scene: THREE.Group;
  clips: THREE.AnimationClip[];
  normalizedScale: number;
  centerX: number;
  minY: number;
  centerZ: number;
  targetHeight: number;
}

interface MobaBossGlbRig {
  wrapper: THREE.Group;
  modelRoot: THREE.Object3D;
  mixer: THREE.AnimationMixer;
  actions: Partial<Record<MobaBossClipKey, THREE.AnimationAction>>;
  activeAction: THREE.AnimationAction | null;
  activeClipKey: MobaBossClipKey | null;
  clonedMaterials: THREE.Material[];
  standardMats: MobaBossMaterialRef[];
  appliedSupremeTint: boolean | null;
  hadFlareBoost: boolean;
}

interface MobaMonsterActor {
  root: THREE.Group;
  bodyRoot: THREE.Group;
  kingKongGroup: THREE.Group;
  kkLeftArm: THREE.Group;
  kkRightArm: THREE.Group;
  kkSupremeHalo: THREE.Mesh;
  kkSupremeHaloMat: THREE.MeshBasicMaterial;
  seaDragonGroup: THREE.Group;
  sdHeadPivot: THREE.Group;
  sdLeftWing: THREE.Group;
  sdRightWing: THREE.Group;
  redBuffGroup: THREE.Group;
  rbLeftArm: THREE.Group;
  rbRightArm: THREE.Group;
  blueBuffGroup: THREE.Group;
  bbLeftArm: THREE.Group;
  bbRightArm: THREE.Group;
  smallCampGroup: THREE.Group;
  oarsGlb: MobaBossGlbRig | null;
  seaKingGlb: MobaBossGlbRig | null;
  auraRing: THREE.Mesh;
  auraRingMat: THREE.MeshBasicMaterial;
  auraDisc: THREE.Mesh;
  auraDiscMat: THREE.MeshBasicMaterial;
  hpBarGroup: THREE.Group;
  hpFillMesh: THREE.Mesh;
  hpFillMat: THREE.MeshBasicMaterial;
  active: boolean;
  kind: MobaJungleMonsterKind;
  evolved15Min: boolean;
  wasEvolved15Min: boolean;
  roarTimer: number;
  moriaFlareTimer: number;
  inCombat: boolean;
  phaseSeed: number;
}

interface MobaHealthRelicActor {
  root: THREE.Group;
  crossGroup: THREE.Group;
  orbitRing: THREE.Mesh;
  orbitRingMat: THREE.MeshBasicMaterial;
  groundRing: THREE.Mesh;
  groundRingMat: THREE.MeshBasicMaterial;
  groundGlowMat: THREE.MeshBasicMaterial;
  active: boolean;
  phase: number;
}

interface MobaVanguardActor {
  root: THREE.Group;
  bodyRoot: THREE.Group;
  proceduralGroup: THREE.Group;
  oarsGlb: MobaBossGlbRig | null;
  leftArmPivot: THREE.Group;
  rightArmPivot: THREE.Group;
  armorMeshes: THREE.Mesh[];
  supremeHalo: THREE.Mesh;
  supremeHaloMat: THREE.MeshBasicMaterial;
  auraRing: THREE.Mesh;
  auraRingMat: THREE.MeshBasicMaterial;
  hpBarGroup: THREE.Group;
  hpFillMesh: THREE.Mesh;
  hpFillMat: THREE.MeshBasicMaterial;
  hpBadgeMat: THREE.MeshBasicMaterial;
  active: boolean;
  team: 1 | 2;
  isSupreme: boolean;
  appliedSupreme: boolean | null;
  attacking: boolean;
  phaseSeed: number;
}

interface StrongholdVisualActor {
  team: 1 | 2;
  root: THREE.Group;
  crystal: THREE.Mesh;
  crystalMat: THREE.MeshStandardMaterial;
  haloInner: THREE.Mesh;
  haloInnerMat: THREE.MeshBasicMaterial;
  haloOuter: THREE.Mesh;
  haloOuterMat: THREE.MeshBasicMaterial;
  turretFlare: THREE.Mesh;
  turretFlareMat: THREE.MeshBasicMaterial;
  pennants: THREE.Mesh[];
  fountainRing: THREE.Mesh;
  fountainRingMat: THREE.MeshBasicMaterial;
  fountainAura: THREE.Mesh;
  fountainAuraMat: THREE.MeshBasicMaterial;
  shieldDome: THREE.Mesh;
  shieldDomeMat: THREE.MeshBasicMaterial;
  hpRing: THREE.Mesh;
  hpRingMat: THREE.MeshBasicMaterial;
  hpCoreRing: THREE.Mesh;
  hpCoreRingMat: THREE.MeshBasicMaterial;
  x: number;
  z: number;
  hpRatio: number;
  underAttack: boolean;
  inFountain: boolean;
  turretFireFlash: number;
}

interface TacticalObjectiveActor {
  id: 'A' | 'B' | 'C';
  root: THREE.Group;
  monolith: THREE.Mesh;
  monolithMat: THREE.MeshStandardMaterial;
  beacon: THREE.Mesh;
  beaconMat: THREE.MeshBasicMaterial;
  progressRing: THREE.Mesh;
  progressRingMat: THREE.MeshBasicMaterial;
  chevronRing: THREE.Mesh;
  chevronRingMat: THREE.MeshBasicMaterial;
  auraDisc: THREE.Mesh;
  auraDiscMat: THREE.MeshBasicMaterial;
  outerBoundary: THREE.Mesh;
  outerBoundaryMat: THREE.MeshBasicMaterial;
  x: number;
  z: number;
  ownerTeam: 0 | 1 | 2;
  capturingTeam: 0 | 1 | 2;
  capturePct: number;
  contested: boolean;
  visible: boolean;
}

interface TacticalLaneStripActor {
  mesh: THREE.Mesh;
  mat: THREE.MeshBasicMaterial;
  fromKey: 'T1' | 'T2' | 'A' | 'B';
  toKey: 'A' | 'B' | 'C';
}

interface DestructibleItem {
  group: THREE.Group;
  position: THREE.Vector3;
  radius: number;
  kind: 'crate' | 'pillar';
  intact: boolean;
  hp: number;
}

interface DebrisChunk {
  mesh: THREE.Mesh;
  vel: THREE.Vector3;
  rotVel: THREE.Vector3;
  life: number;
  maxLife: number;
}

interface GroundCrackDecal {
  mesh: THREE.Mesh;
  mat: THREE.MeshBasicMaterial;
  active: boolean;
  age: number;
  maxAge: number;
}

interface SeagullActor {
  root: THREE.Group;
  leftWing: THREE.Mesh;
  rightWing: THREE.Mesh;
  orbitRadius: number;
  orbitSpeed: number;
  phase: number;
  baseHeight: number;
}

interface TorchFlameActor {
  outerFlame: THREE.Mesh;
  innerFlame: THREE.Mesh;
  halo: THREE.Sprite;
  phase: number;
}

const _sunVec = new THREE.Vector3();
const _grassDummy = new THREE.Object3D();
const _whiteColor = new THREE.Color(0xffffff);
const _tsColorWork = new THREE.Color();
const _tsColorTarget = new THREE.Color();
const _tsColorCyan = new THREE.Color(0x38bdf8);
const _tsColorCrimson = new THREE.Color(0xf43f5e);
const _tsColorGold = new THREE.Color(0xfacc15);
const _tsColorViolet = new THREE.Color(0xc084fc);
const _tsColorAmber = new THREE.Color(0xf59e0b);
const _tsColorAlarmRed = new THREE.Color(0xef4444);
const _tsColorEmerald = new THREE.Color(0x34d399);
const _tsColorWhiteGold = new THREE.Color(0xfef08a);
const _tsColorLaneNeutral = new THREE.Color(0xd9a74a);
const _mobaColorGreen = new THREE.Color(0x22c55e);
const _mobaColorPurple = new THREE.Color(0x9333ea);
const _mobaColorVioletBright = new THREE.Color(0xc084fc);
const _mobaColorDragonGold = new THREE.Color(0xf59e0b);
const _mobaColorFireRed = new THREE.Color(0xf97316);
const _mobaColorHakiBlue = new THREE.Color(0x38bdf8);
const _mobaColorBeastTan = new THREE.Color(0xd97706);
const _mobaColorShadowViolet = new THREE.Color(0x7e22ce);
const _mobaColorSeaTurquoise = new THREE.Color(0x06b6d4);
const _mobaColorSeaFoam = new THREE.Color(0xecfeff);
const _mobaVecStart = new THREE.Vector3();
const _mobaVecEnd = new THREE.Vector3();
const _mobaVecMid = new THREE.Vector3();
const _mobaVecDir = new THREE.Vector3();
const _mobaUp = new THREE.Vector3(0, 1, 0);
const MOBA_BOSS_GLB_CACHE_BUST = 'v20_oars_seaking_3d';
const OARS_BOSS_GLB_URL = `/models/bosses/oars_thriller_bark.glb?v=${MOBA_BOSS_GLB_CACHE_BUST}`;
const SEA_KING_BOSS_GLB_URL = `/models/bosses/lord_of_the_coast.glb?v=${MOBA_BOSS_GLB_CACHE_BUST}`;
const OARS_TARGET_HEIGHT_M = 5.2;
const SEA_KING_TARGET_HEIGHT_M = 5.4;

let sharedMobaBossGltfLoader: GLTFLoader | null = null;
let sharedMobaBossDracoLoader: DRACOLoader | null = null;
let mobaBossMeshoptReadyPromise: Promise<void> | null = null;

function ensureMobaBossMeshoptReady(): Promise<void> {
  if (!mobaBossMeshoptReadyPromise) {
    mobaBossMeshoptReadyPromise =
      MeshoptDecoder?.supported && MeshoptDecoder.ready
        ? Promise.resolve(MeshoptDecoder.ready).catch(() => {
            // Non-fatal fallback if WASM decoder is unavailable
          })
        : Promise.resolve();
  }
  return mobaBossMeshoptReadyPromise;
}

function getMobaBossGltfLoader(): GLTFLoader {
  if (!sharedMobaBossGltfLoader) {
    sharedMobaBossGltfLoader = new GLTFLoader();
    if (!sharedMobaBossDracoLoader) {
      sharedMobaBossDracoLoader = new DRACOLoader();
      sharedMobaBossDracoLoader.setDecoderPath('/draco/');
    }
    sharedMobaBossGltfLoader.setDRACOLoader(sharedMobaBossDracoLoader);
    if (MeshoptDecoder?.supported) {
      sharedMobaBossGltfLoader.setMeshoptDecoder(MeshoptDecoder);
    }
  }
  return sharedMobaBossGltfLoader;
}

function createSeaKingOceanSplashTexture(): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const cx = size * 0.5;
    const cy = size * 0.5;
    ctx.clearRect(0, 0, size, size);

    // Swirling radial turquoise vortex wash
    const grad = ctx.createRadialGradient(cx, cy, size * 0.14, cx, cy, size * 0.49);
    grad.addColorStop(0.0, 'rgba(6, 182, 212, 0.0)');
    grad.addColorStop(0.32, 'rgba(34, 211, 238, 0.55)');
    grad.addColorStop(0.62, 'rgba(103, 232, 249, 0.72)');
    grad.addColorStop(0.84, 'rgba(236, 254, 255, 0.85)');
    grad.addColorStop(1.0, 'rgba(236, 254, 255, 0.0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(cx, cy, size * 0.49, 0, Math.PI * 2);
    ctx.fill();

    // 10 spiralling anime sea-foam wave arcs
    ctx.lineCap = 'round';
    for (let i = 0; i < 10; i++) {
      const baseAngle = (i / 10) * Math.PI * 2;
      const rInner = size * (0.23 + (i % 2) * 0.05);
      const rOuter = size * (0.43 + (i % 3) * 0.02);
      ctx.strokeStyle = i % 2 === 0 ? 'rgba(255, 255, 255, 0.92)' : 'rgba(165, 243, 252, 0.82)';
      ctx.lineWidth = i % 2 === 0 ? 7.5 : 5.0;
      ctx.beginPath();
      for (let s = 0; s <= 12; s++) {
        const t = s / 12;
        const a = baseAngle + t * 0.78;
        const r = rInner + (rOuter - rInner) * t;
        const x = cx + Math.cos(a) * r;
        const y = cy + Math.sin(a) * r;
        if (s === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();
    }

    // Crisp outer splashing foam droplets
    ctx.fillStyle = 'rgba(255, 255, 255, 0.9)';
    for (let d = 0; d < 28; d++) {
      const a = (d / 28) * Math.PI * 2 + (d % 3) * 0.14;
      const r = size * (0.31 + ((d * 17) % 15) * 0.011);
      const rad = 2.2 + (d % 4) * 1.4;
      ctx.beginPath();
      ctx.arc(cx + Math.cos(a) * r, cy + Math.sin(a) * r, rad, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}
const MOBA_TOWER_POOL_SIZE = 14;
const MOBA_BUSH_POOL_SIZE = 12;
const MOBA_MINION_POOL_SIZE = 36;
const MOBA_MONSTER_POOL_SIZE = 8;
const MOBA_HEALTH_RELIC_POOL_SIZE = 6;
const MOBA_VANGUARD_POOL_SIZE = 2;
const MOBA_TOWER_HP_W = 3.2;
const MOBA_MINION_HP_W = 0.88;
const MOBA_MONSTER_HP_W = 2.4;
const MOBA_VANGUARD_HP_W = 2.8;
const MAX_ARENA_DEBRIS = 24;

export class Arena {
  public readonly group = new THREE.Group();
  public readonly bvh = new ArenaBVHHelper();
  public readonly rubberShader = new RubberWorldShaderController();
  public currentStage: StageId = 'onigashima';
  public onPropShattered?: (worldPos: THREE.Vector3, kind: 'crate' | 'pillar') => void;

  // 11 Multi-World Jump Force / Iconic One Piece Arc Stage Vistas + Dynamic 2v2/3v3 Scale Root
  private arenaScale = 1.0;
  private islandScaleGroup = new THREE.Group();
  private animeEnhancer!: ArenaAnimeEnhancer;
  private primitiveLandmarkGroups: Partial<Record<StageId, THREE.Object3D[]>> = {};
  private lastPropsStage: StageId | null = null;
  private builtStages = new Set<StageId>();
  private pirateVistaBuilt = false;
  private twinStrongholdBuilt = false;
  private mobaBattlefieldBuilt = false;
  private pirateVistaGroup = new THREE.Group();
  private onigashimaSkullGroup = new THREE.Group();
  private timesSquareVistaGroup = new THREE.Group();
  private marinefordVistaGroup = new THREE.Group();
  private dressrosaColosseumGroup = new THREE.Group();
  private eniesLobbyVistaGroup = new THREE.Group();
  private eggheadVistaGroup = new THREE.Group();
  private elbafVistaGroup = new THREE.Group();
  private skypieaVistaGroup = new THREE.Group();
  private impelDownVistaGroup = new THREE.Group();
  private mirrorWorldVistaGroup = new THREE.Group();
  private dressrosaPetals?: THREE.Points;
  private dressrosaPetalGeo?: THREE.BufferGeometry;
  private dressrosaPetalMat?: THREE.PointsMaterial;
  private fightingFishActors: Array<{ root: THREE.Group; phase: number; radius: number; speed: number }> = [];
  private onigashimaLanterns: Array<{ mesh: THREE.Group; baseY: number; phase: number }> = [];
  private eniesMistRing: THREE.Mesh | null = null;
  private eniesAbyssWaterfallMat: THREE.MeshStandardMaterial | null = null;
  private eggheadHoloGroup = new THREE.Group();
  private eggheadHoloRingInner: THREE.Mesh | null = null;
  private eggheadHoloRingOuter: THREE.Mesh | null = null;
  private eggheadCrownGroup: THREE.Group | null = null;
  private elbafBifrostMat: THREE.MeshBasicMaterial | null = null;
  private elbafYggdrasilAura: THREE.Mesh | null = null;
  private skypieaMaximGroup = new THREE.Group();
  private skypieaMaximPaddles: THREE.Mesh[] = [];
  private skypieaBellHalo: THREE.Mesh | null = null;
  private impelLavaDiscs: THREE.Mesh[] = [];
  private impelFurnaceRing: THREE.Mesh | null = null;
  private mirrorWorldActors: Array<{
    root: THREE.Group;
    baseY: number;
    baseRotX: number;
    baseRotZ: number;
    phase: number;
  }> = [];
  private extraDisposables: Array<{ dispose: () => void }> = [];
  private floorEmblemCanvas: HTMLCanvasElement | null = null;
  private lastFloorEmblemStage = '';
  private floorEmblemMat!: THREE.MeshBasicMaterial;
  private floorEmblemTex: THREE.CanvasTexture | null = null;
  private marineBannerTex: THREE.CanvasTexture | null = null;
  private stageEmbers!: THREE.Points;
  private stageEmberGeo!: THREE.BufferGeometry;
  private stageEmberMat!: THREE.PointsMaterial;
  private readonly groundTime = { value: 0 };
  private topDeckMat!: THREE.MeshStandardMaterial;
  private skyPortalGroup = new THREE.Group();
  private skyscraperTex: THREE.CanvasTexture | null = null;

  // Sky, Anime Gradient Sky Dome, Moon & Clouds
  private sky!: Sky;
  private animeSkyDome!: THREE.Mesh;
  private animeSkyMat!: THREE.ShaderMaterial;
  private moonGroup = new THREE.Group();
  private cloudGroup = new THREE.Group();
  private cloudMat!: THREE.MeshToonMaterial;

  // Single-Pass GPU-Animated Grand Line Ocean (0 extra scene mirror passes, 0 blinding sun glare!)
  private oceanMesh!: THREE.Mesh;
  private oceanMat!: THREE.MeshStandardMaterial;
  private oceanGeo!: THREE.PlaneGeometry;
  private oceanTex!: THREE.Texture;
  private oceanUniforms = {
    uTime: { value: 0 },
    uWaveBoost: { value: 1.0 },
    uCrestColor: { value: new THREE.Color(0x38bdf8) },
  };
  private grassUniforms = {
    uTime: { value: 0 },
    uWind: { value: 0.16 },
  };
  private flagUniforms = {
    uTime: { value: 0 },
  };
  private foamMat!: THREE.MeshBasicMaterial;
  private dangerRingMat!: THREE.MeshBasicMaterial;

  // Living 3D Scenery Landmarks
  private trees: THREE.Object3D[] = [];
  private grassInstanced?: THREE.InstancedMesh;
  private waterfallMat?: THREE.MeshStandardMaterial;
  private waterfallFoamRing?: THREE.Mesh;
  private pirateShipGroup = new THREE.Group();
  private flagGeo?: THREE.PlaneGeometry;
  private seagulls: SeagullActor[] = [];
  private torches: TorchFlameActor[] = [];

  // Weather & Storm FX
  private currentWeather: WeatherId = 'sunset';
  private currentQuality: GraphicsQuality = 'high';
  private rainPoints!: THREE.Points;
  private rainGeo!: THREE.BufferGeometry;
  private rainMat!: THREE.PointsMaterial;
  private lightningTimer = 5.5;
  private lightningFlash = 0;

  // Destructible Props, Debris & Ground Impact Cracks
  private props: DestructibleItem[] = [];
  private debris: DebrisChunk[] = [];
  private groundCracks: GroundCrackDecal[] = [];
  private nextCrackIdx = 0;

  // Kaido Cataclysm Rising Sea Flood ("Đại Hồng Thủy")
  private tsunamiFloodGroup = new THREE.Group();
  private tsunamiFloodMat!: THREE.MeshStandardMaterial;
  private tsunamiVortexRing!: THREE.Mesh;
  private tsunamiTimer = 0;
  private tsunamiDuration = 0;

  private sharedCrateGeo = new THREE.BoxGeometry(1.7, 1.7, 1.7);
  private sharedPlankGeo = new THREE.BoxGeometry(1.45, 0.16, 0.34);
  private sharedPillarGeo = new THREE.CylinderGeometry(0.85, 1.05, 4.2, 8);
  private sharedPillarCapGeo = new THREE.BoxGeometry(2.3, 0.45, 2.3);
  private sharedPillarBaseGeo = new THREE.BoxGeometry(2.4, 0.5, 2.4);
  private sharedPropShadowGeo = new THREE.CircleGeometry(1.25, 16);
  private sharedStoneChunkGeo = new THREE.DodecahedronGeometry(0.45, 0);
  private sharedCrackGeo = new THREE.PlaneGeometry(1, 1);
  private rubberDeckCapGeo?: THREE.RingGeometry;
  private crateMat!: THREE.MeshStandardMaterial;
  private pillarMat!: THREE.MeshToonMaterial;
  private propShadowMat!: THREE.MeshBasicMaterial;
  private crateDebrisMat!: THREE.MeshBasicMaterial;
  private pillarDebrisMat!: THREE.MeshBasicMaterial;

  // Online Co-op Boss Raid AoE Telegraphs & 2v2 Treasure Rush 3D Chests
  private bossTelegraphGroup = new THREE.Group();
  private bossTelegraphPool: Array<{
    group: THREE.Group;
    fillMat: THREE.MeshBasicMaterial;
    rimMat: THREE.MeshBasicMaterial;
  }> = [];
  private treasureZoneGroup = new THREE.Group();
  private treasureActors: Array<{
    zoneId: 'A' | 'B' | 'C';
    group: THREE.Group;
    ringMat: THREE.MeshBasicMaterial;
    beaconMat: THREE.MeshBasicMaterial;
    chestLid: THREE.Mesh;
  }> = [];

  // 2v2 / 3v3 Twin Strongholds ("Nhà Phe Ta" & "Nhà Phe Địch") + 3 Mid-Map Objective Pedestals (A / B / C) + Tactical Lanes
  private twinStrongholdGroup = new THREE.Group();
  private strongholdActors: StrongholdVisualActor[] = [];
  private tacticalObjectives: TacticalObjectiveActor[] = [];
  private tacticalLaneStrips: TacticalLaneStripActor[] = [];
  private twinDominationTeam: 0 | 1 | 2 = 0;

  // 3vs3 One Piece AoV MOBA Battlefield Layer (14 Turrets/Nexuses, 12 Ambush Bushes, 36 Minions, 3-Lane River Terrain, 8 One Piece Jungle Monsters, 6 Health Relics, 2 Vanguard Siege Beasts)
  private mobaBattlefieldGroup = new THREE.Group();
  private mobaBattlefieldActive = false;
  private mobaTowerPool: MobaTowerActor[] = [];
  private mobaBushPool: MobaBushActor[] = [];
  private mobaMinionPool: MobaMinionActor[] = [];
  private mobaMonsterPool: MobaMonsterActor[] = [];
  private mobaHealthRelicPool: MobaHealthRelicActor[] = [];
  private mobaVanguardPool: MobaVanguardActor[] = [];
  private mobaTerrainOverlayGroup = new THREE.Group();
  private mobaRiverCurrentMesh: THREE.Mesh | null = null;
  private mobaRiverCurrentMat: THREE.MeshBasicMaterial | null = null;
  private mobaRiverFoamMat: THREE.MeshBasicMaterial | null = null;
  private mobaKingKongPitGroup = new THREE.Group();
  private mobaKingKongPitOuterMat: THREE.MeshBasicMaterial | null = null;
  private mobaKingKongPitInnerMesh: THREE.Mesh | null = null;
  private mobaKingKongPitInnerMat: THREE.MeshBasicMaterial | null = null;
  private mobaKingKongPitEvolved = false;
  private mobaKingKongFlareActive = 0;
  private mobaDragonPitGroup = new THREE.Group();
  private mobaDragonPitOuterMat: THREE.MeshBasicMaterial | null = null;
  private mobaDragonPitInnerMesh: THREE.Mesh | null = null;
  private mobaDragonPitInnerMat: THREE.MeshBasicMaterial | null = null;
  private mobaDragonSplashOuterMesh: THREE.Mesh | null = null;
  private mobaDragonSplashOuterMat: THREE.MeshBasicMaterial | null = null;
  private mobaDragonSplashFoamMesh: THREE.Mesh | null = null;
  private mobaDragonSplashFoamMat: THREE.MeshBasicMaterial | null = null;
  private mobaDragonSplashCrestGroup: THREE.Group | null = null;
  private mobaDragonSplashCrestMat: THREE.MeshBasicMaterial | null = null;
  private mobaSeaDragonInCombat = false;
  private disposed = false;
  private mobaBossLoadStarted = false;
  private oarsBossTemplate: MobaBossGlbTemplate | null = null;
  private seaKingBossTemplate: MobaBossGlbTemplate | null = null;
  private mobaBossRigs: MobaBossGlbRig[] = [];
  private mobaVanguardRegularArmorMat!: THREE.MeshStandardMaterial;
  private mobaVanguardSupremeArmorMat!: THREE.MeshStandardMaterial;
  private mobaMarineMats!: MobaFactionMaterials;
  private mobaPirateMats!: MobaFactionMaterials;
  private mobaMarineMinionTorsoMat!: THREE.MeshToonMaterial;
  private mobaPirateMinionTorsoMat!: THREE.MeshToonMaterial;

  constructor(
    private assets: LoadedAssets,
    private isSoftwareGl: boolean,
    private onLightningStrike?: () => void
  ) {
    this.sharedCrackGeo.rotateX(-Math.PI / 2);

    this.group.add(this.islandScaleGroup);

    this.animeEnhancer = new ArenaAnimeEnhancer(this.assets.toonGradient3, (loadedStage: StageId) => {
      this.syncPrimitiveFallbackVisibility(loadedStage);
    });
    this.group.add(this.animeEnhancer.root);

    this.pirateVistaGroup.visible = false;
    this.group.add(this.pirateVistaGroup);
    this.onigashimaSkullGroup.visible = true;
    this.group.add(this.onigashimaSkullGroup);
    this.timesSquareVistaGroup.visible = false;
    this.group.add(this.timesSquareVistaGroup);
    this.marinefordVistaGroup.visible = false;
    this.group.add(this.marinefordVistaGroup);
    this.dressrosaColosseumGroup.visible = false;
    this.group.add(this.dressrosaColosseumGroup);
    this.eniesLobbyVistaGroup.visible = false;
    this.group.add(this.eniesLobbyVistaGroup);
    this.eggheadVistaGroup.visible = false;
    this.group.add(this.eggheadVistaGroup);
    this.elbafVistaGroup.visible = false;
    this.group.add(this.elbafVistaGroup);
    this.skypieaVistaGroup.visible = false;
    this.group.add(this.skypieaVistaGroup);
    this.impelDownVistaGroup.visible = false;
    this.group.add(this.impelDownVistaGroup);
    this.mirrorWorldVistaGroup.visible = false;
    this.group.add(this.mirrorWorldVistaGroup);

    this.buildSkyAndAtmosphere();
    this.buildOcean();
    this.buildBattleIsland();
    this.buildEngravedBattleFloorInlay();
    this.buildStageAtmosphereEmbers();
    this.buildPerimeterTorches();
    this.buildStormRain();
    this.buildGroundCrackPool();
    this.buildDestructibleProps();
    this.buildOnlineModeOverlays();
    this.animeEnhancer.applyStage(this.currentStage);
    this.ensureStageBuilt(this.currentStage);
  }

  private getFlagGeometry(): THREE.PlaneGeometry {
    if (!this.flagGeo) {
      this.flagGeo = new THREE.PlaneGeometry(3.4, 1.75, 12, 6);
      this.flagGeo.translate(1.7, 0, 0); // Hinge at left edge attached to masthead!
    }
    return this.flagGeo;
  }

  private ensureStageBuilt(stage: StageId): void {
    if (this.builtStages.has(stage)) return;
    this.builtStages.add(stage);

    switch (stage) {
      case 'grandline':
        if (!this.pirateVistaBuilt) {
          this.pirateVistaBuilt = true;
          this.buildCoastalFoliageAndTrees();
          this.buildCliffWaterfall();
          this.buildPirateDockAndShip();
          this.buildSeagulls();
          this.buildDistantIslands();
        }
        break;
      case 'onigashima':
        this.buildOnigashimaSkullDomeStage();
        break;
      case 'shibuya_neo':
        this.buildTimesSquareCrossoverStage();
        break;
      case 'marineford':
        this.buildMarinefordFortressStage();
        break;
      case 'dressrosa':
        this.buildDressrosaColosseumStage();
        break;
      case 'enies_lobby':
        this.buildEniesLobbyStage();
        break;
      case 'egghead_island':
        this.buildEggheadIslandStage();
        break;
      case 'elbaf_yggdrasil':
        this.buildElbafYggdrasilStage();
        break;
      case 'skypiea_shandora':
        this.buildSkypieaShandoraStage();
        break;
      case 'impel_down':
        this.buildImpelDownStage();
        break;
      case 'whole_cake_mirror':
        this.buildWholeCakeMirrorWorldStage();
        break;
    }

    this.syncPrimitiveFallbackVisibility(stage);
    this.freezeStaticSceneGraph();
  }

  private ensureTwinStrongholdBuilt(): void {
    if (this.twinStrongholdBuilt) return;
    this.twinStrongholdBuilt = true;
    this.buildTwinStrongholdLayer();
    this.freezeStaticSceneGraph();
  }

  private ensureMobaBattlefieldBuilt(): void {
    if (this.mobaBattlefieldBuilt) return;
    this.mobaBattlefieldBuilt = true;
    this.buildMobaBattlefieldLayer();
    this.freezeStaticSceneGraph();
  }

  private registerPrimitiveLandmark(stage: StageId, ...objects: THREE.Object3D[]): void {
    let list = this.primitiveLandmarkGroups[stage];
    if (!list) {
      list = [];
      this.primitiveLandmarkGroups[stage] = list;
    }
    list.push(...objects);
  }

  private syncPrimitiveFallbackVisibility(stage: StageId): void {
    const primitives = this.primitiveLandmarkGroups[stage];
    if (!primitives) return;
    const hidePrimitives = this.animeEnhancer?.hasLoadedLandmark(stage) ?? false;
    for (let i = 0; i < primitives.length; i++) {
      primitives[i].visible = !hidePrimitives;
    }
  }

  /**
   * Freezes local matrices (`matrixAutoUpdate = false`) on all static non-animated arena props,
   * stage backdrops, sky domes, distant mountains, towers, and pillars so Three.js skips
   * recomputing 400+ static matrices across all 11 stages every single frame.
   */
  private freezeStaticSceneGraph(): void {
    const dynamic = new Set<THREE.Object3D>();
    dynamic.add(this.cloudGroup);
    dynamic.add(this.pirateShipGroup);
    if (this.waterfallFoamRing) dynamic.add(this.waterfallFoamRing);
    for (let i = 0; i < this.trees.length; i++) dynamic.add(this.trees[i]);
    for (let i = 0; i < this.seagulls.length; i++) {
      dynamic.add(this.seagulls[i].root);
      dynamic.add(this.seagulls[i].leftWing);
      dynamic.add(this.seagulls[i].rightWing);
    }
    for (let i = 0; i < this.torches.length; i++) {
      dynamic.add(this.torches[i].outerFlame);
      dynamic.add(this.torches[i].innerFlame);
      dynamic.add(this.torches[i].halo);
    }
    dynamic.add(this.skyPortalGroup);
    for (let i = 0; i < this.fightingFishActors.length; i++) {
      dynamic.add(this.fightingFishActors[i].root);
    }
    for (let i = 0; i < this.onigashimaLanterns.length; i++) {
      dynamic.add(this.onigashimaLanterns[i].mesh);
    }
    if (this.eniesMistRing) dynamic.add(this.eniesMistRing);
    if (this.eggheadHoloRingOuter) dynamic.add(this.eggheadHoloRingOuter);
    if (this.eggheadHoloRingInner) dynamic.add(this.eggheadHoloRingInner);
    if (this.eggheadCrownGroup) dynamic.add(this.eggheadCrownGroup);
    if (this.elbafYggdrasilAura) dynamic.add(this.elbafYggdrasilAura);
    dynamic.add(this.skypieaMaximGroup);
    for (let i = 0; i < this.skypieaMaximPaddles.length; i++) {
      dynamic.add(this.skypieaMaximPaddles[i]);
    }
    if (this.skypieaBellHalo) dynamic.add(this.skypieaBellHalo);
    for (let i = 0; i < this.impelLavaDiscs.length; i++) {
      dynamic.add(this.impelLavaDiscs[i]);
    }
    if (this.impelFurnaceRing) dynamic.add(this.impelFurnaceRing);
    for (let i = 0; i < this.mirrorWorldActors.length; i++) {
      dynamic.add(this.mirrorWorldActors[i].root);
    }
    dynamic.add(this.tsunamiFloodGroup);
    if (this.tsunamiVortexRing) dynamic.add(this.tsunamiVortexRing);
    for (let i = 0; i < this.groundCracks.length; i++) {
      dynamic.add(this.groundCracks[i].mesh);
    }
    for (let i = 0; i < this.debris.length; i++) {
      dynamic.add(this.debris[i].mesh);
    }
    dynamic.add(this.bossTelegraphGroup);
    for (let i = 0; i < this.bossTelegraphPool.length; i++) {
      dynamic.add(this.bossTelegraphPool[i].group);
    }
    dynamic.add(this.treasureZoneGroup);
    for (let i = 0; i < this.treasureActors.length; i++) {
      dynamic.add(this.treasureActors[i].group);
      dynamic.add(this.treasureActors[i].chestLid);
    }
    dynamic.add(this.twinStrongholdGroup);
    for (let i = 0; i < this.strongholdActors.length; i++) {
      const sh = this.strongholdActors[i];
      dynamic.add(sh.root);
      dynamic.add(sh.crystal);
      dynamic.add(sh.haloInner);
      dynamic.add(sh.haloOuter);
      dynamic.add(sh.turretFlare);
      dynamic.add(sh.fountainRing);
      dynamic.add(sh.fountainAura);
      dynamic.add(sh.shieldDome);
      dynamic.add(sh.hpRing);
      dynamic.add(sh.hpCoreRing);
      for (let p = 0; p < sh.pennants.length; p++) {
        dynamic.add(sh.pennants[p]);
      }
    }
    for (let i = 0; i < this.tacticalObjectives.length; i++) {
      const obj = this.tacticalObjectives[i];
      dynamic.add(obj.root);
      dynamic.add(obj.monolith);
      dynamic.add(obj.beacon);
      dynamic.add(obj.progressRing);
      dynamic.add(obj.chevronRing);
      dynamic.add(obj.auraDisc);
      dynamic.add(obj.outerBoundary);
    }
    for (let i = 0; i < this.tacticalLaneStrips.length; i++) {
      dynamic.add(this.tacticalLaneStrips[i].mesh);
    }
    this.mobaBattlefieldGroup.traverse((obj: THREE.Object3D) => dynamic.add(obj));
    if (this.animeEnhancer) {
      this.animeEnhancer.root.traverse((obj: THREE.Object3D) => dynamic.add(obj));
    }

    this.group.updateMatrixWorld(true);
    this.group.traverse((obj) => {
      if (!dynamic.has(obj)) {
        obj.updateMatrix();
        obj.matrixAutoUpdate = false;
      }
    });
  }

  private buildSkyAndAtmosphere(): void {
    // Physical atmospheric scattering sky kept hidden when Anime Sky Dome handles dramatic Wano/Marineford/GrandLine palettes
    this.sky = new Sky();
    this.sky.scale.setScalar(560);
    this.sky.visible = false;
    const skyUniforms = this.sky.material.uniforms;
    skyUniforms['turbidity'].value = 6.5;
    skyUniforms['rayleigh'].value = 2.4;
    skyUniforms['mieCoefficient'].value = 0.005;
    skyUniforms['mieDirectionalG'].value = 0.82;
    const phi = THREE.MathUtils.degToRad(90 - 16);
    const theta = THREE.MathUtils.degToRad(152);
    _sunVec.setFromSphericalCoords(1, phi, theta);
    skyUniforms['sunPosition'].value.copy(_sunVec);
    this.group.add(this.sky);

    // Custom One Piece Anime GPU-Shader Sky Dome (crisp 3-stop anime gradients, painted clouds, twinkling stars & dramatic horizon!)
    this.animeSkyMat = new THREE.ShaderMaterial({
      uniforms: {
        uTopColor: { value: new THREE.Color(0x070416) },
        uMidColor: { value: new THREE.Color(0x1f0e3f) },
        uHorizonColor: { value: new THREE.Color(0x881337) },
        uGlowColor: { value: new THREE.Color(0xfde68a) },
        uGlowDir: { value: new THREE.Vector3(0.0, 0.34, -0.94).normalize() },
        uCloudTint: { value: new THREE.Color(0x6b21a8) },
        uCloudOpacity: { value: 0.42 },
        uStarIntensity: { value: 0.92 },
        uTime: { value: 0 },
      },
      vertexShader: `
        varying vec3 vWorldDir;
        void main() {
          vec4 wp = modelMatrix * vec4(position, 1.0);
          vWorldDir = normalize(position);
          gl_Position = projectionMatrix * viewMatrix * wp;
        }
      `,
      fragmentShader: `
        uniform vec3 uTopColor;
        uniform vec3 uMidColor;
        uniform vec3 uHorizonColor;
        uniform vec3 uGlowColor;
        uniform vec3 uGlowDir;
        uniform vec3 uCloudTint;
        uniform float uCloudOpacity;
        uniform float uStarIntensity;
        uniform float uTime;
        varying vec3 vWorldDir;

        float hash21(vec2 p) {
          p = fract(p * vec2(123.34, 456.21));
          p += dot(p, p + 45.32);
          return fract(p.x * p.y);
        }

        float noise2(vec2 p) {
          vec2 i = floor(p);
          vec2 f = fract(p);
          f = f * f * (3.0 - 2.0 * f);
          float a = hash21(i);
          float b = hash21(i + vec2(1.0, 0.0));
          float c = hash21(i + vec2(0.0, 1.0));
          float d = hash21(i + vec2(1.0, 1.0));
          return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
        }

        float fbm(vec2 p) {
          float v = 0.0;
          float a = 0.5;
          for (int i = 0; i < 4; i++) {
            v += a * noise2(p);
            p = p * 2.04 + vec2(1.7, 9.2);
            a *= 0.5;
          }
          return v;
        }

        void main() {
          vec3 dir = normalize(vWorldDir);
          float h = clamp(dir.y, -0.25, 1.0);
          float hPos = clamp(h, 0.0, 1.0);

          // Rich cel-anime 3-band sky gradient
          vec3 col = mix(uHorizonColor, uMidColor, smoothstep(0.0, 0.28, hPos));
          col = mix(col, uTopColor, smoothstep(0.24, 0.85, hPos));

          // Dramatic horizon rim glow + Moon/Sun atmospheric halo
          float horizonBand = exp(-abs(dir.y) * 9.0) * 0.34;
          col += uHorizonColor * horizonBand;

          float glowDot = max(dot(dir, normalize(uGlowDir)), 0.0);
          col += uGlowColor * pow(glowDot, 9.0) * 0.42;
          col += uGlowColor * pow(glowDot, 48.0) * 0.58;

          // Stylized painted drifting anime cloud bands
          if (dir.y > 0.01) {
            vec2 cloudUv = dir.xz / (dir.y + 0.24) * 1.45 + vec2(uTime * 0.014, -uTime * 0.006);
            float c = fbm(cloudUv);
            float cloudBand = smoothstep(0.47, 0.72, c) * smoothstep(0.01, 0.16, dir.y) * (1.0 - smoothstep(0.62, 0.94, dir.y));
            float rimLight = smoothstep(0.56, 0.78, c) * pow(glowDot, 3.0);
            vec3 paintedCloud = mix(uCloudTint, uGlowColor, rimLight * 0.55);
            col = mix(col, paintedCloud, cloudBand * uCloudOpacity);
          }

          // Crisp anime starfield on night raid / cyber stages
          if (uStarIntensity > 0.05 && dir.y > 0.08) {
            vec2 starCell = floor(dir.xz / (dir.y + 0.35) * 95.0);
            float rnd = hash21(starCell);
            if (rnd > 0.986) {
              float twinkle = 0.55 + 0.45 * sin(uTime * 3.2 + rnd * 120.0);
              float starFade = smoothstep(0.08, 0.36, dir.y);
              col += vec3(0.95, 0.97, 1.0) * twinkle * starFade * uStarIntensity * 0.85;
            }
          }

          gl_FragColor = vec4(col, 1.0);
        }
      `,
      side: THREE.BackSide,
      depthWrite: false,
      fog: false,
    });
    this.animeSkyDome = new THREE.Mesh(
      new THREE.SphereGeometry(430, 32, 20),
      this.animeSkyMat
    );
    this.animeSkyDome.renderOrder = -10;
    this.animeSkyDome.castShadow = false;
    this.animeSkyDome.receiveShadow = false;
    this.group.add(this.animeSkyDome);

    // Colossal Glowing Anime Sulong Full Moon + Layered Golden-Silver Corona (iconic Wano Onigashima Ep. 1015 backdrop!)
    const moonCore = new THREE.Mesh(
      new THREE.SphereGeometry(12.5, 28, 22),
      new THREE.MeshBasicMaterial({ color: 0xfefce8, fog: false })
    );
    const moonInnerHalo = new THREE.Mesh(
      new THREE.RingGeometry(12.6, 20.5, 40),
      new THREE.MeshBasicMaterial({
        color: 0xfde68a,
        transparent: true,
        opacity: 0.42,
        side: THREE.DoubleSide,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        fog: false,
      })
    );
    const moonOuterHalo = new THREE.Mesh(
      new THREE.RingGeometry(20.5, 31.0, 40),
      new THREE.MeshBasicMaterial({
        color: 0xc084fc,
        transparent: true,
        opacity: 0.22,
        side: THREE.DoubleSide,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        fog: false,
      })
    );
    this.moonGroup.add(moonCore, moonInnerHalo, moonOuterHalo);
    this.moonGroup.position.set(0, 48, -130);
    this.moonGroup.lookAt(0, 4, 0);
    this.moonGroup.visible = true;
    this.group.add(this.moonGroup);

    // Stylized drifting Grand Line anime clouds
    this.cloudMat = new THREE.MeshToonMaterial({
      color: 0xfff7ed,
      gradientMap: this.assets.toonGradient3,
      transparent: true,
      opacity: 0.9,
    });
    const puffGeo = new THREE.SphereGeometry(1, 12, 10);

    for (let i = 0; i < 14; i++) {
      const cluster = new THREE.Group();
      const angle = (i / 14) * Math.PI * 2;
      const dist = 82 + (i % 3) * 28;
      const height = 23 + (i % 4) * 7;
      cluster.position.set(Math.cos(angle) * dist, height, Math.sin(angle) * dist);
      cluster.lookAt(0, height, 0);

      for (let p = 0; p < 5; p++) {
        const puff = new THREE.Mesh(puffGeo, this.cloudMat);
        const s = 3.2 + (p === 2 ? 2.4 : (p % 2) * 1.4);
        puff.scale.set(s * 1.45, s * 0.72, s);
        puff.position.set((p - 2) * 3.1, p === 2 ? 1.1 : 0, (p % 2) * 0.8);
        cluster.add(puff);
      }
      this.cloudGroup.add(cluster);
    }
    this.group.add(this.cloudGroup);
  }

  private buildOcean(): void {
    // Single-pass GPU-shader-animated Grand Line Ocean:
    // Eliminates Water.js's full second scene render pass AND prevents blinding white HDR sun-glare behind P2!
    this.oceanTex = this.assets.oceanWater;
    this.oceanGeo = new THREE.PlaneGeometry(520, 520, 56, 56);
    this.oceanGeo.rotateX(-Math.PI / 2);

    this.oceanMat = new THREE.MeshStandardMaterial({
      color: 0x0b6fa4,
      map: this.oceanTex,
      normalMap: this.assets.waterNormals,
      normalScale: new THREE.Vector2(0.45, 0.45),
      roughness: 0.28,
      metalness: 0.14,
      envMapIntensity: 0.55,
      emissive: new THREE.Color(0x04325c),
      emissiveIntensity: 0.36,
    });

    this.oceanMat.onBeforeCompile = (shader) => {
      shader.uniforms.uTime = this.oceanUniforms.uTime;
      shader.uniforms.uWaveBoost = this.oceanUniforms.uWaveBoost;
      shader.uniforms.uCrestColor = this.oceanUniforms.uCrestColor;

      shader.vertexShader =
        `
        uniform float uTime;
        uniform float uWaveBoost;
        varying float vWaveCrest;
        ` +
        shader.vertexShader.replace(
          '#include <begin_vertex>',
          `
          #include <begin_vertex>
          float waveA = sin(transformed.x * 0.075 + uTime * 1.85) * 0.42;
          float waveB = cos(transformed.z * 0.088 + uTime * 1.45) * 0.34;
          float waveC = sin((transformed.x + transformed.z) * 0.14 - uTime * 2.2) * 0.16;
          float totalWave = (waveA + waveB + waveC) * uWaveBoost;
          transformed.y += totalWave;
          vWaveCrest = smoothstep(0.28, 0.85, totalWave);
          `
        );

      shader.fragmentShader =
        `
        uniform vec3 uCrestColor;
        varying float vWaveCrest;
        ` +
        shader.fragmentShader.replace(
          '#include <color_fragment>',
          `
          #include <color_fragment>
          diffuseColor.rgb = mix(diffuseColor.rgb, uCrestColor, vWaveCrest * 0.36);
          `
        );
    };
    this.oceanMat.customProgramCacheKey = () => 'grandline_gpu_ocean_v2';

    this.oceanMesh = new THREE.Mesh(this.oceanGeo, this.oceanMat);
    this.oceanMesh.position.y = -2.2;
    this.oceanMesh.castShadow = false;
    this.oceanMesh.receiveShadow = false;
    this.group.add(this.oceanMesh);

    // Animated white shoreline surf foam ring
    const foamGeo = new THREE.RingGeometry(ARENA_RADIUS + 0.5, ARENA_RADIUS + 3.8, 64);
    foamGeo.rotateX(-Math.PI / 2);
    this.foamMat = new THREE.MeshBasicMaterial({
      color: 0xe0f7ff,
      transparent: true,
      opacity: 0.48,
      depthWrite: false,
    });
    const foamRing = new THREE.Mesh(foamGeo, this.foamMat);
    foamRing.position.y = -2.0;
    this.islandScaleGroup.add(foamRing);

    // 3. Surging Cataclysm Ocean Flood Disc (rises across arena stone deck during Kaido Ultimate / Desperation!)
    const floodGeo = new THREE.CircleGeometry(ARENA_RADIUS - 0.15, 48);
    floodGeo.rotateX(-Math.PI / 2);
    this.tsunamiFloodMat = new THREE.MeshStandardMaterial({
      color: 0x38bdf8,
      map: this.oceanTex,
      normalMap: this.assets.waterNormals,
      roughness: 0.12,
      metalness: 0.2,
      emissive: new THREE.Color(0x0284c7),
      emissiveIntensity: 0.48,
      transparent: true,
      opacity: 0.74,
      depthWrite: false,
    });
    const floodDisc = new THREE.Mesh(floodGeo, this.tsunamiFloodMat);
    this.tsunamiFloodGroup.add(floodDisc);

    const vortexGeo = new THREE.RingGeometry(3.2, ARENA_RADIUS - 1.2, 40, 2);
    vortexGeo.rotateX(-Math.PI / 2);
    this.tsunamiVortexRing = new THREE.Mesh(
      vortexGeo,
      new THREE.MeshBasicMaterial({
        color: 0xe0f2fe,
        transparent: true,
        opacity: 0.42,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    this.tsunamiVortexRing.position.y = 0.03;
    this.tsunamiFloodGroup.add(this.tsunamiVortexRing);

    this.tsunamiFloodGroup.position.y = -1.6;
    this.tsunamiFloodGroup.visible = false;
    this.islandScaleGroup.add(this.tsunamiFloodGroup);
  }

  public triggerTsunamiFlood(durationSec = 2.6): void {
    this.tsunamiDuration = durationSec;
    this.tsunamiTimer = durationSec;
    this.tsunamiFloodGroup.visible = true;
  }

  private buildBattleIsland(): void {
    const islandGroup = new THREE.Group();

    const topGeo = new THREE.CylinderGeometry(ARENA_RADIUS, ARENA_RADIUS + 0.5, 1.18, 64);
    this.topDeckMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: this.animeEnhancer.getAnimeFloorTexture(this.currentStage),
      bumpMap: this.assets.stoneBump,
      bumpScale: 0.1,
      roughness: 0.88,
      metalness: 0.04,
    });
    paintGroundLight(this.topDeckMat, this.groundTime);
    this.rubberShader.injectMaterial(this.topDeckMat, 'top_deck');
    const topDeck = new THREE.Mesh(topGeo, this.topDeckMat);
    topDeck.position.y = -0.61;
    topDeck.receiveShadow = true;
    islandGroup.add(topDeck);

    // Subdivided concentric top cap so Gear 5 RubberWorldShader ripples smoothly across the entire floor!
    this.rubberDeckCapGeo = new THREE.RingGeometry(0.05, ARENA_RADIUS - 0.04, 56, 18);
    this.rubberDeckCapGeo.rotateX(-Math.PI / 2);
    const rubberDeckCap = new THREE.Mesh(this.rubberDeckCapGeo, this.topDeckMat);
    rubberDeckCap.position.y = 0.005;
    rubberDeckCap.receiveShadow = true;
    islandGroup.add(rubberDeckCap);
    this.bvh.registerSurfaceMesh(topDeck);

    const cliffGeo = new THREE.CylinderGeometry(ARENA_RADIUS + 0.5, ARENA_RADIUS + 5.8, 6.8, 36);
    const cliffMat = new THREE.MeshToonMaterial({
      color: 0x6b5b4b,
      gradientMap: this.assets.toonGradient3,
    });
    const cliffMesh = new THREE.Mesh(cliffGeo, cliffMat);
    cliffMesh.position.y = -4.55;
    cliffMesh.castShadow = false;
    cliffMesh.receiveShadow = false;
    islandGroup.add(cliffMesh);

    // Sculpted cel-shaded anime cliff perimeter (replaces blocky BoxGeometry rim blocks & plain boulders)
    const animeCliffPerimeter = createAnimeCliffPerimeter(
      ARENA_RADIUS,
      this.assets.toonGradient3
    );
    islandGroup.add(animeCliffPerimeter);

    // Glowing ring-out warning ring
    const dangerGeo = new THREE.RingGeometry(ARENA_RADIUS - 1.35, ARENA_RADIUS - 0.85, 64);
    dangerGeo.rotateX(-Math.PI / 2);
    this.dangerRingMat = new THREE.MeshBasicMaterial({
      color: 0xff5a2a,
      transparent: true,
      opacity: 0.52,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    });
    const dangerRing = new THREE.Mesh(dangerGeo, this.dangerRingMat);
    dangerRing.position.y = 0.025;
    islandGroup.add(dangerRing);

    // Center Grand Line compass medallion inlay
    const innerRingGeo = new THREE.RingGeometry(4.6, 5.05, 48);
    innerRingGeo.rotateX(-Math.PI / 2);
    const innerRingMat = new THREE.MeshBasicMaterial({
      color: 0xd9a74a,
      transparent: true,
      opacity: 0.26,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    });
    const innerRing = new THREE.Mesh(innerRingGeo, innerRingMat);
    innerRing.position.y = 0.022;
    islandGroup.add(innerRing);

    this.islandScaleGroup.add(islandGroup);
  }

  /**
   * High-Resolution Procedural Anime Battle Medallion & Tactical Zone Rings (`1024x1024`).
   * Dynamically redraws a bespoke One Piece arc floor crest when switching between all 11 stages!
   */
  private buildEngravedBattleFloorInlay(): void {
    const canvas = document.createElement('canvas');
    canvas.width = 1024;
    canvas.height = 1024;
    this.floorEmblemCanvas = canvas;

    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 4;
    this.floorEmblemTex = tex;

    const geo = new THREE.PlaneGeometry(ARENA_RADIUS * 1.9, ARENA_RADIUS * 1.9);
    geo.rotateX(-Math.PI / 2);
    this.extraDisposables.push(geo);
    this.floorEmblemMat = new THREE.MeshBasicMaterial({
      map: tex,
      color: 0xc084fc,
      transparent: true,
      opacity: 0.24,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -2,
    });
    const inlayMesh = new THREE.Mesh(geo, this.floorEmblemMat);
    inlayMesh.position.y = 0.026;
    this.islandScaleGroup.add(inlayMesh);

    this.drawFloorEmblem(this.currentStage as string);
  }

  private drawFloorEmblem(stageKey: string): void {
    if (!this.floorEmblemCanvas || !this.floorEmblemTex || !this.floorEmblemMat) return;
    if (this.lastFloorEmblemStage === stageKey) return;
    this.lastFloorEmblemStage = stageKey;

    const ctx = this.floorEmblemCanvas.getContext('2d')!;
    const cx = 512;
    const cy = 512;
    ctx.clearRect(0, 0, 1024, 1024);
    ctx.save();

    const useNormalBlend =
      stageKey === 'whole_cake_mirror' ||
      stageKey === 'enies_lobby' ||
      stageKey === 'skypiea_shandora' ||
      stageKey === 'elbaf_yggdrasil';
    const targetBlending = useNormalBlend ? THREE.NormalBlending : THREE.AdditiveBlending;
    if (this.floorEmblemMat.blending !== targetBlending) {
      this.floorEmblemMat.blending = targetBlending;
      this.floorEmblemMat.needsUpdate = true;
    }

    if (stageKey === 'whole_cake_mirror') {
      // Classic Dark/Light Checkerboard Palace Floor + Rococo Gold Mirror Frame & Katakuri Trident Seal
      ctx.save();
      ctx.beginPath();
      ctx.arc(cx, cy, 464, 0, Math.PI * 2);
      ctx.clip();
      const tile = 58;
      for (let y = 40; y < 984; y += tile) {
        for (let x = 40; x < 984; x += tile) {
          const isDark = ((Math.floor(x / tile) + Math.floor(y / tile)) & 1) === 0;
          ctx.fillStyle = isDark ? 'rgba(38, 10, 56, 0.82)' : 'rgba(253, 242, 248, 0.78)';
          ctx.fillRect(x, y, tile, tile);
        }
      }
      ctx.restore();

      ctx.strokeStyle = 'rgba(251, 191, 36, 0.96)';
      ctx.lineWidth = 10;
      ctx.beginPath();
      ctx.arc(cx, cy, 464, 0, Math.PI * 2);
      ctx.stroke();
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(cx, cy, 442, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(cx, cy, 138, 0, Math.PI * 2);
      ctx.stroke();

      // Ornate Mirror Diamond Studs & Center Mogura Trident Crest
      ctx.fillStyle = 'rgba(244, 114, 182, 0.92)';
      for (let i = 0; i < 16; i++) {
        const a = (i / 16) * Math.PI * 2;
        ctx.save();
        ctx.translate(cx + Math.cos(a) * 453, cy + Math.sin(a) * 453);
        ctx.rotate(a + Math.PI / 4);
        ctx.fillRect(-7, -7, 14, 14);
        ctx.restore();
      }
      ctx.strokeStyle = 'rgba(251, 191, 36, 0.96)';
      ctx.lineWidth = 7;
      ctx.beginPath();
      ctx.moveTo(cx, cy + 96);
      ctx.lineTo(cx, cy - 92);
      ctx.moveTo(cx - 38, cy - 38);
      ctx.lineTo(cx - 38, cy - 82);
      ctx.moveTo(cx + 38, cy - 38);
      ctx.lineTo(cx + 38, cy - 82);
      ctx.moveTo(cx - 38, cy - 38);
      ctx.lineTo(cx + 38, cy - 38);
      ctx.stroke();
      ctx.restore();
      this.floorEmblemTex.needsUpdate = true;
      return;
    }

    if (stageKey === 'enies_lobby') {
      // Sandstone Courthouse Floor + World Government 5-Dot Cross Emblem
      ctx.strokeStyle = 'rgba(120, 53, 15, 0.85)';
      ctx.fillStyle = 'rgba(146, 64, 14, 0.78)';
      ctx.lineWidth = 7;
      ctx.beginPath();
      ctx.arc(cx, cy, 466, 0, Math.PI * 2);
      ctx.stroke();
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(cx, cy, 438, 0, Math.PI * 2);
      ctx.stroke();

      for (let i = 0; i < 36; i++) {
        const a = (i / 36) * Math.PI * 2;
        ctx.lineWidth = i % 3 === 0 ? 6 : 2.5;
        ctx.beginPath();
        ctx.moveTo(cx + Math.cos(a) * 438, cy + Math.sin(a) * 438);
        ctx.lineTo(cx + Math.cos(a) * 466, cy + Math.sin(a) * 466);
        ctx.stroke();
      }

      // World Government 5-Dot Cross Crest
      ctx.lineWidth = 22;
      ctx.strokeStyle = 'rgba(30, 58, 138, 0.82)';
      ctx.beginPath();
      ctx.moveTo(cx - 175, cy);
      ctx.lineTo(cx + 175, cy);
      ctx.moveTo(cx, cy - 175);
      ctx.lineTo(cx, cy + 175);
      ctx.stroke();

      ctx.fillStyle = 'rgba(30, 58, 138, 0.88)';
      ctx.strokeStyle = 'rgba(251, 191, 36, 0.95)';
      ctx.lineWidth = 5;
      for (const [dx, dy, rad] of [
        [0, 0, 52],
        [-175, 0, 38],
        [175, 0, 38],
        [0, -175, 38],
        [0, 175, 38],
      ]) {
        ctx.beginPath();
        ctx.arc(cx + dx, cy + dy, rad, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
      ctx.restore();
      this.floorEmblemTex.needsUpdate = true;
      return;
    }

    if (stageKey === 'skypiea_shandora') {
      // 24K Gold Shandora Aztec Sun-Dial & Enel 3-Tomoe Thunder Drums
      ctx.strokeStyle = 'rgba(180, 83, 9, 0.88)';
      ctx.fillStyle = 'rgba(250, 204, 21, 0.88)';
      ctx.lineWidth = 8;
      ctx.beginPath();
      ctx.arc(cx, cy, 466, 0, Math.PI * 2);
      ctx.stroke();
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(cx, cy, 428, 0, Math.PI * 2);
      ctx.stroke();

      // 16 Golden Shandora Solar Rays
      for (let i = 0; i < 16; i++) {
        const a = (i / 16) * Math.PI * 2;
        const tip = i % 2 === 0 ? 290 : 215;
        ctx.beginPath();
        ctx.moveTo(cx + Math.cos(a - 0.12) * 118, cy + Math.sin(a - 0.12) * 118);
        ctx.lineTo(cx + Math.cos(a) * tip, cy + Math.sin(a) * tip);
        ctx.lineTo(cx + Math.cos(a + 0.12) * 118, cy + Math.sin(a + 0.12) * 118);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      }

      ctx.beginPath();
      ctx.arc(cx, cy, 118, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // 4 Enel Raijin Tomoe Drums around outer ring
      for (let d = 0; d < 4; d++) {
        const a = (d / 4) * Math.PI * 2 + Math.PI / 4;
        const dx = cx + Math.cos(a) * 356;
        const dy = cy + Math.sin(a) * 356;
        ctx.beginPath();
        ctx.arc(dx, dy, 34, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
      ctx.restore();
      this.floorEmblemTex.needsUpdate = true;
      return;
    }

    if (stageKey === 'elbaf_yggdrasil') {
      // Nordic Runic Elder Futhark Stone Circle & Crossed Giant Swords
      ctx.strokeStyle = 'rgba(251, 191, 36, 0.92)';
      ctx.lineWidth = 7;
      ctx.beginPath();
      ctx.arc(cx, cy, 466, 0, Math.PI * 2);
      ctx.stroke();
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(cx, cy, 416, 0, Math.PI * 2);
      ctx.stroke();

      // 24 Angular Nordic Runes around perimeter ring
      ctx.lineWidth = 4;
      for (let i = 0; i < 24; i++) {
        const a = (i / 24) * Math.PI * 2;
        ctx.save();
        ctx.translate(cx + Math.cos(a) * 441, cy + Math.sin(a) * 441);
        ctx.rotate(a + Math.PI / 2);
        ctx.beginPath();
        ctx.moveTo(-6, -14);
        ctx.lineTo(-6, 14);
        ctx.moveTo(-6, -12);
        ctx.lineTo(8, -2);
        if (i % 2 === 0) {
          ctx.lineTo(-6, 6);
        } else {
          ctx.moveTo(-6, 0);
          ctx.lineTo(8, 12);
        }
        ctx.stroke();
        ctx.restore();
      }

      // Center Yggdrasil World Tree & Viking Shield Ring
      ctx.lineWidth = 6;
      ctx.beginPath();
      ctx.arc(cx, cy, 150, 0, Math.PI * 2);
      ctx.stroke();
      ctx.lineWidth = 10;
      ctx.beginPath();
      ctx.moveTo(cx, cy + 118);
      ctx.lineTo(cx, cy - 95);
      for (const s of [-1, 1]) {
        ctx.moveTo(cx, cy - 35);
        ctx.quadraticCurveTo(cx + s * 65, cy - 95, cx + s * 105, cy - 55);
        ctx.moveTo(cx, cy + 65);
        ctx.quadraticCurveTo(cx + s * 55, cy + 115, cx + s * 88, cy + 92);
      }
      ctx.stroke();
      ctx.restore();
      this.floorEmblemTex.needsUpdate = true;
      return;
    }

    // Shared crisp white additive tactical rings for glowing rune/neon/seal stages
    ctx.strokeStyle = 'rgba(255,255,255,0.9)';
    ctx.fillStyle = 'rgba(255,255,255,0.86)';

    ctx.lineWidth = 4.5;
    ctx.beginPath();
    ctx.arc(cx, cy, 466, 0, Math.PI * 2);
    ctx.stroke();

    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.arc(cx, cy, 444, 0, Math.PI * 2);
    ctx.stroke();

    for (let i = 0; i < 72; i++) {
      const a = (i / 72) * Math.PI * 2;
      const major = i % 9 === 0;
      const rIn = major ? 424 : 446;
      ctx.lineWidth = major ? 4.5 : 2;
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(a) * rIn, cy + Math.sin(a) * rIn);
      ctx.lineTo(cx + Math.cos(a) * 466, cy + Math.sin(a) * 466);
      ctx.stroke();
    }

    // West & East Squad Spawn Sigils
    for (const side of [-1, 1]) {
      const sx = cx + side * 205;
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      ctx.arc(sx, cy, 46, 0, Math.PI * 2);
      ctx.stroke();
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(sx, cy, 34, 0, Math.PI * 2);
      ctx.stroke();
    }

    if (stageKey === 'egghead_island') {
      // Neon-Cyan Hexagonal Honeycomb Tech Grid + Vegapunk Atomic Orbital Crest
      const hexR = 46;
      const dx = hexR * 1.5;
      const dy = hexR * Math.sqrt(3);
      ctx.lineWidth = 2.2;
      for (let gx = -5; gx <= 5; gx++) {
        for (let gy = -5; gy <= 5; gy++) {
          const hx = cx + gx * dx;
          const hy = cy + gy * dy + (gx % 2 !== 0 ? dy * 0.5 : 0);
          if (Math.hypot(hx - cx, hy - cy) > 385) continue;
          ctx.beginPath();
          for (let k = 0; k < 6; k++) {
            const ha = (k / 6) * Math.PI * 2;
            const px = hx + Math.cos(ha) * (hexR - 4);
            const py = hy + Math.sin(ha) * (hexR - 4);
            if (k === 0) ctx.moveTo(px, py);
            else ctx.lineTo(px, py);
          }
          ctx.closePath();
          ctx.stroke();
        }
      }
      ctx.lineWidth = 4.5;
      for (let o = 0; o < 3; o++) {
        ctx.save();
        ctx.translate(cx, cy);
        ctx.rotate((o * Math.PI) / 3);
        ctx.beginPath();
        ctx.ellipse(0, 0, 148, 56, 0, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }
    } else if (stageKey === 'impel_down') {
      // World Government Prison Octagon Seal & Crossed Sea-Prism Chains
      ctx.lineWidth = 6;
      ctx.beginPath();
      for (let k = 0; k < 8; k++) {
        const a = (k / 8) * Math.PI * 2 + Math.PI / 8;
        const px = cx + Math.cos(a) * 320;
        const py = cy + Math.sin(a) * 320;
        if (k === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.stroke();

      // Diagonal Sea-Prism Chain Bars & WG 5-Dot Prison Brand
      ctx.setLineDash([26, 14]);
      ctx.lineWidth = 9;
      ctx.beginPath();
      ctx.moveTo(cx - 260, cy - 260);
      ctx.lineTo(cx + 260, cy + 260);
      ctx.moveTo(cx + 260, cy - 260);
      ctx.lineTo(cx - 260, cy + 260);
      ctx.stroke();
      ctx.setLineDash([]);

      ctx.lineWidth = 10;
      ctx.beginPath();
      ctx.moveTo(cx - 110, cy);
      ctx.lineTo(cx + 110, cy);
      ctx.moveTo(cx, cy - 110);
      ctx.lineTo(cx, cy + 110);
      ctx.stroke();
      for (const [ox, oy, rr] of [
        [0, 0, 34],
        [-110, 0, 24],
        [110, 0, 24],
        [0, -110, 24],
        [0, 110, 24],
      ]) {
        ctx.beginPath();
        ctx.arc(cx + ox, cy + oy, rr, 0, Math.PI * 2);
        ctx.fill();
      }
    } else if (stageKey === 'onigashima') {
      // Kozuki Crescent Moon & Oni Horns Raid Crest
      ctx.setLineDash([18, 12]);
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(cx, cy, 310, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);

      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.arc(cx, cy, 126, 0.25 * Math.PI, 1.75 * Math.PI);
      ctx.stroke();
      for (const s of [-1, 1]) {
        ctx.beginPath();
        ctx.moveTo(cx + s * 42, cy - 48);
        ctx.quadraticCurveTo(cx + s * 135, cy - 115, cx + s * 95, cy - 175);
        ctx.quadraticCurveTo(cx + s * 98, cy - 95, cx + s * 22, cy - 32);
        ctx.stroke();
      }
    } else if (stageKey === 'marineford') {
      // Marine Justice Gull & Naval Anchor Medallion
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.arc(cx, cy, 134, 0, Math.PI * 2);
      ctx.stroke();
      ctx.lineWidth = 8;
      ctx.beginPath();
      ctx.moveTo(cx, cy - 92);
      ctx.lineTo(cx, cy + 88);
      ctx.moveTo(cx - 56, cy - 42);
      ctx.lineTo(cx + 56, cy - 42);
      ctx.arc(cx, cy + 12, 76, 0.18 * Math.PI, 0.82 * Math.PI);
      ctx.stroke();
    } else if (stageKey === 'dressrosa') {
      // Corrida Colosseum 12-Spear Gladiator Sunburst
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(cx, cy, 310, 0, Math.PI * 2);
      ctx.stroke();
      for (let k = 0; k < 12; k++) {
        const a = (k / 12) * Math.PI * 2;
        const tipR = k % 2 === 0 ? 156 : 104;
        ctx.beginPath();
        ctx.moveTo(cx + Math.cos(a + 0.16) * 34, cy + Math.sin(a + 0.16) * 34);
        ctx.lineTo(cx + Math.cos(a) * tipR, cy + Math.sin(a) * tipR);
        ctx.lineTo(cx + Math.cos(a - 0.16) * 34, cy + Math.sin(a - 0.16) * 34);
        ctx.closePath();
        ctx.stroke();
      }
    } else {
      // Grand Line Log Pose Compass Star & Cyber Nexus Rings
      ctx.setLineDash([18, 12]);
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(cx, cy, 310, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);

      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(cx, cy, 118, 0, Math.PI * 2);
      ctx.stroke();

      for (let k = 0; k < 8; k++) {
        const a = (k / 8) * Math.PI * 2;
        const tipR = k % 2 === 0 ? 114 : 78;
        ctx.beginPath();
        ctx.moveTo(cx + Math.cos(a + 0.2) * 26, cy + Math.sin(a + 0.2) * 26);
        ctx.lineTo(cx + Math.cos(a) * tipR, cy + Math.sin(a) * tipR);
        ctx.lineTo(cx + Math.cos(a - 0.2) * 26, cy + Math.sin(a - 0.2) * 26);
        ctx.closePath();
        ctx.stroke();
      }
    }

    ctx.restore();
    this.floorEmblemTex.needsUpdate = true;
  }

  /**
   * 220 Floating Stage Atmosphere Embers / Haki Sparks / Ice Crystals / Sea Fireflies
   */
  private buildStageAtmosphereEmbers(): void {
    const count = 220;
    const pos = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const r = 4 + Math.random() * 34;
      pos[i * 3] = Math.cos(a) * r;
      pos[i * 3 + 1] = 0.4 + Math.random() * 18;
      pos[i * 3 + 2] = Math.sin(a) * r;
    }
    this.stageEmberGeo = new THREE.BufferGeometry();
    this.stageEmberGeo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    this.stageEmberMat = shapePoints(new THREE.PointsMaterial({
      color: 0xc084fc,
      size: 0.42,
      transparent: true,
      opacity: 0.78,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    }), 'spark');
    this.stageEmbers = new THREE.Points(this.stageEmberGeo, this.stageEmberMat);
    this.stageEmbers.frustumCulled = false;
    this.group.add(this.stageEmbers);
  }

  public setArenaScale(scale: number): void {
    const clamped = THREE.MathUtils.clamp(scale, 1.0, 2.15);
    this.arenaScale = clamped;
    setActiveArenaRadius(ARENA_RADIUS * clamped);

    this.islandScaleGroup.scale.set(clamped, 1, clamped);
    this.islandScaleGroup.updateMatrix();
    this.islandScaleGroup.updateMatrixWorld(true);
    const vScaleY = 1 + (clamped - 1) * 0.36;
    const vistaGroups = [
      this.pirateVistaGroup,
      this.onigashimaSkullGroup,
      this.timesSquareVistaGroup,
      this.marinefordVistaGroup,
      this.dressrosaColosseumGroup,
      this.eniesLobbyVistaGroup,
      this.eggheadVistaGroup,
      this.elbafVistaGroup,
      this.skypieaVistaGroup,
      this.impelDownVistaGroup,
      this.mirrorWorldVistaGroup,
    ];
    for (let i = 0; i < vistaGroups.length; i++) {
      const vg = vistaGroups[i];
      vg.scale.set(clamped, vScaleY, clamped);
      vg.updateMatrix();
      vg.updateMatrixWorld(true);
    }

    this.animeEnhancer?.setArenaScale(clamped);
    this.spawnProps();
  }

  public getArenaScale(): number {
    return this.arenaScale;
  }

  /**
   * Wind-swaying stylized One Piece toon trees + `InstancedMesh` coastal grass tufts
   */
  private buildCoastalFoliageAndTrees(): void {
    const treePlacements = [
      { x: -16.2, y: 0, z: -13.6, scale: 1.08, seed: 101 },
      { x: 15.8, y: 0, z: -14.2, scale: 1.0, seed: 204 },
      { x: -19.2, y: 0, z: 7.4, scale: 0.92, seed: 309 },
      { x: 18.8, y: 0, z: 8.2, scale: 0.94, seed: 412 },
    ];

    const trunkGeo = new THREE.CylinderGeometry(0.18, 0.34, 3.2, 7);
    trunkGeo.translate(0, 1.6, 0);
    const trunkMat = new THREE.MeshToonMaterial({
      color: 0x6b4423,
      gradientMap: this.assets.toonGradient3,
    });
    const canopyGeo = new THREE.DodecahedronGeometry(1.15, 0);
    const canopyMat = new THREE.MeshToonMaterial({
      color: 0x22c55e,
      gradientMap: this.assets.toonGradient3,
    });
    const canopyHighlightMat = new THREE.MeshToonMaterial({
      color: 0x4ade80,
      gradientMap: this.assets.toonGradient3,
    });
    const canopyPuffs = [
      { x: 0, y: 3.65, z: 0, s: 1.05, highlight: true },
      { x: -0.78, y: 2.95, z: 0.45, s: 0.85, highlight: false },
      { x: 0.76, y: 3.05, z: 0.38, s: 0.82, highlight: true },
      { x: 0.05, y: 3.1, z: -0.72, s: 0.88, highlight: false },
    ];

    for (const cfg of treePlacements) {
      const tree = new THREE.Group();
      const trunk = new THREE.Mesh(trunkGeo, trunkMat);
      trunk.castShadow = false;
      trunk.receiveShadow = false;
      tree.add(trunk);

      for (const puff of canopyPuffs) {
        const crown = new THREE.Mesh(
          canopyGeo,
          puff.highlight ? canopyHighlightMat : canopyMat
        );
        crown.position.set(puff.x, puff.y, puff.z);
        crown.scale.setScalar(puff.s);
        crown.castShadow = false;
        crown.receiveShadow = false;
        tree.add(crown);
      }

      tree.scale.setScalar(cfg.scale);
      tree.position.set(cfg.x, cfg.y, cfg.z);
      tree.rotation.y = (cfg.seed % 360) * (Math.PI / 180);
      this.trees.push(tree);
      this.pirateVistaGroup.add(tree);
    }

    // 84 Instanced coastal grass blades animated on GPU via vertex shader (0 CPU matrix uploads!)
    const bladeGeo = new THREE.ConeGeometry(0.16, 0.95, 4);
    bladeGeo.translate(0, 0.47, 0);
    const bladeMat = new THREE.MeshToonMaterial({
      color: 0x4ade80,
      gradientMap: this.assets.toonGradient3,
    });
    bladeMat.onBeforeCompile = (shader) => {
      shader.uniforms.uTime = this.grassUniforms.uTime;
      shader.uniforms.uWind = this.grassUniforms.uWind;
      shader.vertexShader =
        `
        uniform float uTime;
        uniform float uWind;
        ` +
        shader.vertexShader.replace(
          '#include <begin_vertex>',
          `
          #include <begin_vertex>
          float instPhase = float(gl_InstanceID) * 0.45;
          float sway = sin(uTime * 3.1 + instPhase) * uWind * transformed.y;
          transformed.x += sway;
          transformed.z += sway * 0.55;
          `
        );
    };
    bladeMat.customProgramCacheKey = () => 'grandline_gpu_grass_v1';

    const grassCount = 84;
    this.grassInstanced = new THREE.InstancedMesh(bladeGeo, bladeMat, grassCount);

    const grassColor = new THREE.Color();
    for (let i = 0; i < grassCount; i++) {
      const clusterAngle = ((i % 14) / 14) * Math.PI * 2 + 0.18;
      const jitterA = ((i * 17) % 10 - 5) * 0.018;
      const a = clusterAngle + jitterA;
      const r = ARENA_RADIUS - 1.9 - (i % 3) * 0.45;
      const x = Math.cos(a) * r;
      const z = Math.sin(a) * r;
      const scale = 0.72 + (i % 4) * 0.16;
      const rotY = (i * 1.37) % (Math.PI * 2);

      _grassDummy.position.set(x, 0, z);
      _grassDummy.rotation.set(0, rotY, 0);
      _grassDummy.scale.set(scale, scale, scale);
      _grassDummy.updateMatrix();
      this.grassInstanced.setMatrixAt(i, _grassDummy.matrix);

      grassColor.setHSL(0.31 + (i % 3) * 0.025, 0.62, 0.42 + (i % 4) * 0.05);
      this.grassInstanced.setColorAt(i, grassColor);
    }
    this.grassInstanced.instanceMatrix.needsUpdate = true;
    this.grassInstanced.computeBoundingSphere();
    this.grassInstanced.visible = this.currentQuality !== 'low';
    this.pirateVistaGroup.add(this.grassInstanced);
  }

  /**
   * Cascading Grand Line Cliff Waterfall (`thác nước`) visible in the left background vista
   */
  private buildCliffWaterfall(): void {
    const cliffGroup = new THREE.Group();
    cliffGroup.position.set(-25.5, -2.2, -23.5);
    cliffGroup.lookAt(0, 1, 0);

    const rockMat = new THREE.MeshStandardMaterial({
      color: 0x6f6254,
      bumpMap: this.assets.stoneBump,
      bumpScale: 0.2,
      roughness: 0.88,
      metalness: 0.05,
    });
    const mossMat = new THREE.MeshToonMaterial({
      color: 0x3f7d4c,
      gradientMap: this.assets.toonGradient3,
    });

    // Multi-part tall terraced rockspire flanking the waterfall
    const leftSpire = new THREE.Mesh(new THREE.CylinderGeometry(3.2, 6.2, 22, 9), rockMat);
    leftSpire.position.set(-4.2, 9.5, 0);
    const rightSpire = new THREE.Mesh(new THREE.CylinderGeometry(2.8, 5.8, 19.5, 9), rockMat);
    rightSpire.position.set(4.2, 8.2, 0.4);
    const backArch = new THREE.Mesh(new THREE.BoxGeometry(8.5, 17.5, 4.6), rockMat);
    backArch.position.set(0, 7.6, -1.5);
    const mossCapL = new THREE.Mesh(new THREE.CylinderGeometry(3.5, 3.6, 1.3, 9), mossMat);
    mossCapL.position.set(-4.2, 20.6, 0);
    const mossCapR = new THREE.Mesh(new THREE.CylinderGeometry(3.0, 3.2, 1.2, 9), mossMat);
    mossCapR.position.set(4.2, 18.1, 0.4);

    cliffGroup.add(leftSpire, rightSpire, backArch, mossCapL, mossCapR);

    // Animated cascading water curtain
    const waterCurtainTex = this.assets.oceanWater.clone();
    waterCurtainTex.wrapS = THREE.RepeatWrapping;
    waterCurtainTex.wrapT = THREE.RepeatWrapping;
    waterCurtainTex.repeat.set(1.5, 4.5);
    waterCurtainTex.needsUpdate = true;

    this.waterfallMat = new THREE.MeshStandardMaterial({
      color: 0xe0f7ff,
      map: waterCurtainTex,
      emissive: new THREE.Color(0x38bdf8),
      emissiveIntensity: 0.48,
      roughness: 0.15,
      metalness: 0.1,
      transparent: true,
      opacity: 0.88,
    });

    const curtainGeo = new THREE.PlaneGeometry(4.4, 17.5, 8, 16);
    const curtain = new THREE.Mesh(curtainGeo, this.waterfallMat);
    curtain.position.set(0, 8.4, 1.15);
    curtain.rotation.x = -0.08;
    cliffGroup.add(curtain);

    // Plunge pool splash foam ring at base
    const splashGeo = new THREE.RingGeometry(1.4, 5.2, 28);
    splashGeo.rotateX(-Math.PI / 2);
    this.waterfallFoamRing = new THREE.Mesh(
      splashGeo,
      new THREE.MeshBasicMaterial({
        color: 0xf0f9ff,
        transparent: true,
        opacity: 0.68,
        depthWrite: false,
      })
    );
    this.waterfallFoamRing.position.set(0, 0.25, 2.2);
    cliffGroup.add(this.waterfallFoamRing);

    this.pirateVistaGroup.add(cliffGroup);
    this.registerPrimitiveLandmark('grandline', cliffGroup);
  }

  /**
   * Wooden Pirate Pier (`cầu gỗ`) + Moored Composite 3D Pirate Sailing Ship (`thuyền buồm` + `cờ bay`)
   */
  private buildPirateDockAndShip(): void {
    // 1. Multi-part Wooden Pier extending out from NE shoreline
    const dockGroup = new THREE.Group();
    dockGroup.position.set(18.5, -0.55, -13.5);
    dockGroup.rotation.y = -0.62;

    const woodDarkMat = new THREE.MeshStandardMaterial({
      color: 0x785032,
      map: this.assets.woodCrate,
      roughness: 0.86,
      metalness: 0.05,
    });
    const ropeMat = new THREE.MeshStandardMaterial({
      color: 0xd6b886,
      roughness: 0.9,
      metalness: 0.02,
    });

    const plankGeo = new THREE.BoxGeometry(3.4, 0.22, 0.72);
    const postGeo = new THREE.CylinderGeometry(0.22, 0.25, 3.8, 8);
    for (let i = 0; i < 10; i++) {
      const z = -i * 0.88;
      const plank = new THREE.Mesh(plankGeo, woodDarkMat);
      plank.position.set(0, 0, z);
      plank.castShadow = false;
      plank.receiveShadow = false;
      dockGroup.add(plank);

      if (i % 3 === 0) {
        for (const sx of [-1.45, 1.45]) {
          const post = new THREE.Mesh(postGeo, woodDarkMat);
          post.position.set(sx, -0.75, z);
          dockGroup.add(post);

          const bollardCap = new THREE.Mesh(new THREE.SphereGeometry(0.24, 8, 8), ropeMat);
          bollardCap.position.set(sx, 1.2, z);
          dockGroup.add(bollardCap);
        }
      }
    }
    this.pirateVistaGroup.add(dockGroup);
    this.registerPrimitiveLandmark('grandline', dockGroup);

    // 2. Composite 10-Part 3D Pirate Caravel / Brigantine moored off the pier
    const hullMat = new THREE.MeshStandardMaterial({
      color: 0x6b3f21,
      map: this.assets.woodCrate,
      roughness: 0.78,
      metalness: 0.08,
    });
    const trimGoldMat = new THREE.MeshStandardMaterial({
      color: 0xfbbf24,
      roughness: 0.3,
      metalness: 0.72,
    });
    const crimsonRailMat = new THREE.MeshStandardMaterial({
      color: 0x991b1b,
      roughness: 0.55,
      metalness: 0.12,
    });
    const sailMat = new THREE.MeshToonMaterial({
      color: 0xfef8ec,
      gradientMap: this.assets.toonGradient3,
      side: THREE.DoubleSide,
    });

    // Sculpted hull + keel + raised stern quarterdeck + bowsprit
    const mainHull = new THREE.Mesh(new THREE.CylinderGeometry(3.2, 1.9, 14.5, 12), hullMat);
    mainHull.rotation.x = Math.PI / 2;
    mainHull.scale.set(1.0, 1.0, 0.62);
    mainHull.position.y = 1.1;
    this.pirateShipGroup.add(mainHull);

    const deckPlank = new THREE.Mesh(new THREE.BoxGeometry(5.6, 0.35, 13.4), woodDarkMat);
    deckPlank.position.y = 2.25;
    this.pirateShipGroup.add(deckPlank);

    const sternCabin = new THREE.Mesh(new THREE.BoxGeometry(5.2, 2.6, 4.4), hullMat);
    sternCabin.position.set(0, 3.6, -4.8);
    this.pirateShipGroup.add(sternCabin);

    const cabinRail = new THREE.Mesh(new THREE.BoxGeometry(5.5, 0.35, 4.7), crimsonRailMat);
    cabinRail.position.set(0, 5.0, -4.8);
    this.pirateShipGroup.add(cabinRail);

    // Golden Lion / Sun figurehead on bow + bowsprit spar
    const bowsprit = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.24, 5.6, 8), woodDarkMat);
    bowsprit.rotation.x = Math.PI * 0.36;
    bowsprit.position.set(0, 3.1, 8.8);
    this.pirateShipGroup.add(bowsprit);

    const figurehead = new THREE.Mesh(new THREE.DodecahedronGeometry(0.85, 1), trimGoldMat);
    figurehead.position.set(0, 2.55, 7.3);
    this.pirateShipGroup.add(figurehead);

    // Main Mast + Fore Mast + Crow's Nest + Billowing Curved Sails
    const mastPositions = [
      { z: 1.4, h: 13.5, sailW: 7.4, sailH: 6.2 },
      { z: -3.2, h: 11.2, sailW: 5.8, sailH: 4.8 },
    ];

    for (const mCfg of mastPositions) {
      const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.3, mCfg.h, 10), woodDarkMat);
      mast.position.set(0, 2.2 + mCfg.h * 0.5, mCfg.z);
      this.pirateShipGroup.add(mast);

      const yardarm = new THREE.Mesh(
        new THREE.CylinderGeometry(0.12, 0.12, mCfg.sailW + 0.8, 8),
        woodDarkMat
      );
      yardarm.rotation.z = Math.PI / 2;
      yardarm.position.set(0, 2.2 + mCfg.h * 0.74, mCfg.z);
      this.pirateShipGroup.add(yardarm);

      // Curved wind-filled sail
      const sailGeo = new THREE.PlaneGeometry(mCfg.sailW, mCfg.sailH, 10, 8);
      const sPos = sailGeo.attributes.position;
      for (let i = 0; i < sPos.count; i++) {
        const u = sPos.getX(i) / (mCfg.sailW * 0.5);
        const v = sPos.getY(i) / (mCfg.sailH * 0.5);
        const belly = (1 - u * u * 0.45) * (1 - v * v * 0.65) * 1.15;
        sPos.setZ(i, belly);
      }
      sailGeo.computeVertexNormals();
      const sail = new THREE.Mesh(sailGeo, sailMat);
      sail.position.set(0, 2.2 + mCfg.h * 0.5, mCfg.z + 0.25);
      this.pirateShipGroup.add(sail);
    }

    // Crow's nest lookout bucket on main mast
    const crowsNest = new THREE.Mesh(new THREE.CylinderGeometry(0.72, 0.55, 0.85, 10), woodDarkMat);
    crowsNest.position.set(0, 13.8, 1.4);
    this.pirateShipGroup.add(crowsNest);

    // GPU-billowing Jolly Roger Pirate Flag (`cờ bay`) atop main mast
    const flagGeo = this.getFlagGeometry();
    const flagMat = new THREE.MeshBasicMaterial({
      map: this.assets.pirateFlag,
      side: THREE.DoubleSide,
    });
    flagMat.onBeforeCompile = (shader) => {
      shader.uniforms.uTime = this.flagUniforms.uTime;
      shader.vertexShader =
        `
        uniform float uTime;
        ` +
        shader.vertexShader.replace(
          '#include <begin_vertex>',
          `
          #include <begin_vertex>
          float pinFactor = clamp(transformed.x / 3.4, 0.0, 1.0);
          transformed.z += sin(transformed.x * 2.1 - uTime * 7.5) * 0.36 * pinFactor;
          `
        );
    };
    flagMat.customProgramCacheKey = () => 'grandline_gpu_flag_v1';

    const flagMesh = new THREE.Mesh(flagGeo, flagMat);
    flagMesh.position.set(0, 15.3, 1.4);
    this.pirateShipGroup.add(flagMesh);

    this.pirateShipGroup.position.set(29.5, -2.25, -23.5);
    this.pirateShipGroup.rotation.y = -2.35;
    this.pirateVistaGroup.add(this.pirateShipGroup);
    this.registerPrimitiveLandmark('grandline', this.pirateShipGroup);
  }

  /**
   * 6 Iron/Stone Pirate Braziers (`đuốc lửa`) ringing the battle island with additive glow halos
   * (zero expensive per-pixel PointLights across the entire arena!)
   */
  private buildPerimeterTorches(): void {
    const standMat = new THREE.MeshStandardMaterial({
      color: 0x292524,
      roughness: 0.48,
      metalness: 0.72,
    });
    const outerFlameMat = new THREE.MeshBasicMaterial({
      color: 0xf97316,
      transparent: true,
      opacity: 0.9,
    });
    const innerFlameMat = new THREE.MeshBasicMaterial({
      color: 0xfef08a,
    });
    const haloMat = new THREE.SpriteMaterial({
      map: this.assets.vfxFireBurst,
      color: 0xff8c24,
      transparent: true,
      opacity: 0.52,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });

    const postGeo = new THREE.CylinderGeometry(0.14, 0.22, 2.35, 8);
    const bowlGeo = new THREE.CylinderGeometry(0.52, 0.24, 0.42, 10);
    const flameGeo = new THREE.ConeGeometry(0.36, 0.95, 8);
    flameGeo.translate(0, 0.42, 0);

    for (let i = 0; i < 6; i++) {
      const angle = (i / 6) * Math.PI * 2 + Math.PI / 6;
      const r = ARENA_RADIUS - 0.95;
      const x = Math.cos(angle) * r;
      const z = Math.sin(angle) * r;

      const tGroup = new THREE.Group();
      tGroup.position.set(x, 0, z);

      const post = new THREE.Mesh(postGeo, standMat);
      post.position.y = 1.17;
      const bowl = new THREE.Mesh(bowlGeo, standMat);
      bowl.position.y = 2.42;

      const outerFlame = new THREE.Mesh(flameGeo, outerFlameMat);
      outerFlame.position.y = 2.55;
      const innerFlame = new THREE.Mesh(flameGeo, innerFlameMat);
      innerFlame.position.y = 2.58;
      innerFlame.scale.setScalar(0.56);

      const halo = new THREE.Sprite(haloMat);
      halo.position.y = 2.95;
      halo.scale.setScalar(2.4);

      tGroup.add(post, bowl, outerFlame, innerFlame, halo);

      this.torches.push({
        outerFlame,
        innerFlame,
        halo,
        phase: i * 1.37,
      });
      this.islandScaleGroup.add(tGroup);
    }
  }

  /**
   * 5 Composite 3D Seagulls (`hải âu`) wheeling and flapping overhead
   */
  private buildSeagulls(): void {
    const birdMat = new THREE.MeshToonMaterial({
      color: 0xf8fafc,
      gradientMap: this.assets.toonGradient3,
      side: THREE.DoubleSide,
    });
    const wingTipMat = new THREE.MeshBasicMaterial({
      color: 0x1e293b,
      side: THREE.DoubleSide,
    });

    const bodyGeo = new THREE.ConeGeometry(0.16, 0.85, 6);
    bodyGeo.rotateX(Math.PI / 2);
    const leftWingGeo = new THREE.PlaneGeometry(0.95, 0.28);
    leftWingGeo.rotateX(-Math.PI / 2);
    leftWingGeo.translate(-0.48, 0, 0);
    const rightWingGeo = new THREE.PlaneGeometry(0.95, 0.28);
    rightWingGeo.rotateX(-Math.PI / 2);
    rightWingGeo.translate(0.48, 0, 0);
    this.extraDisposables.push(bodyGeo, leftWingGeo, rightWingGeo, birdMat, wingTipMat);

    for (let i = 0; i < 5; i++) {
      const root = new THREE.Group();
      const body = new THREE.Mesh(bodyGeo, birdMat);
      root.add(body);

      const leftPivot = new THREE.Mesh(leftWingGeo, i % 2 === 0 ? birdMat : wingTipMat);
      leftPivot.position.set(-0.08, 0.04, 0);

      const rightPivot = new THREE.Mesh(rightWingGeo, birdMat);
      rightPivot.position.set(0.08, 0.04, 0);

      root.add(leftPivot, rightPivot);
      this.pirateVistaGroup.add(root);

      this.seagulls.push({
        root,
        leftWing: leftPivot,
        rightWing: rightPivot,
        orbitRadius: 24 + i * 5.5,
        orbitSpeed: 0.28 + (i % 3) * 0.07,
        phase: (i / 5) * Math.PI * 2,
        baseHeight: 11.5 + (i % 3) * 3.2,
      });
    }
  }

  private buildDistantIslands(): void {
    const rockMat = new THREE.MeshToonMaterial({
      color: 0x5c82a3,
      gradientMap: this.assets.toonGradient3,
    });
    const hornMat = new THREE.MeshToonMaterial({
      color: 0xdbeafe,
      gradientMap: this.assets.toonGradient3,
    });

    const layouts = [
      { x: -108, z: -118, sx: 26, sy: 22, sz: 22, horned: true },
      { x: 112, z: -112, sx: 24, sy: 20, sz: 20, horned: false },
      { x: -130, z: 36, sx: 28, sy: 16, sz: 24, horned: false },
      { x: 126, z: 48, sx: 22, sy: 24, sz: 20, horned: false },
    ];

    layouts.forEach((cfg) => {
      const mGroup = new THREE.Group();
      const base = new THREE.Mesh(
        new THREE.CylinderGeometry(cfg.sx * 0.45, cfg.sx, cfg.sy, 8),
        rockMat
      );
      base.position.y = cfg.sy * 0.35 - 3;
      mGroup.add(base);

      const peak2 = new THREE.Mesh(
        new THREE.ConeGeometry(cfg.sx * 0.5, cfg.sy * 0.85, 7),
        rockMat
      );
      peak2.position.set(cfg.sx * 0.45, cfg.sy * 0.25 - 3, 4);
      mGroup.add(peak2);

      if (cfg.horned) {
        const hornGeo = new THREE.ConeGeometry(2.6, 18, 8);
        const hornL = new THREE.Mesh(hornGeo, hornMat);
        hornL.position.set(-12, 13, 0);
        hornL.rotation.z = 0.45;
        const hornR = new THREE.Mesh(hornGeo, hornMat);
        hornR.position.set(12, 13, 0);
        hornR.rotation.z = -0.45;
        mGroup.add(hornL, hornR);
      }

      mGroup.position.set(cfg.x, 0, cfg.z);
      this.pirateVistaGroup.add(mGroup);
      this.registerPrimitiveLandmark('grandline', mGroup);
    });
  }

  /**
   * Jump Force Real-World Crossover Stage: New York Times Square Nexus Ruins!
   * Features fractured Manhattan intersection markings, 14 composite 3D skyscrapers with
   * procedural lit window facades & glowing billboards, ruined yellow cabs, and an overhead Jump Portal Rift.
   */
  private buildTimesSquareCrossoverStage(): void {
    // 1. Procedural 256x256 Manhattan Lit Skyscraper Window Grid Texture
    const winCanvas = document.createElement('canvas');
    winCanvas.width = 256;
    winCanvas.height = 256;
    const ctx = winCanvas.getContext('2d')!;
    ctx.fillStyle = '#0c1322';
    ctx.fillRect(0, 0, 256, 256);
    for (let row = 0; row < 16; row++) {
      for (let col = 0; col < 8; col++) {
        const seed = (row * 17 + col * 31) % 11;
        if (seed < 7) {
          ctx.fillStyle =
            seed === 0
              ? '#fde68a'
              : seed <= 3
                ? '#bae6fd'
                : seed <= 5
                  ? '#fef3c7'
                  : '#38bdf8';
          ctx.fillRect(col * 32 + 5, row * 16 + 4, 22, 9);
        } else {
          ctx.fillStyle = '#172136';
          ctx.fillRect(col * 32 + 5, row * 16 + 4, 22, 9);
        }
      }
    }
    const winTex = new THREE.CanvasTexture(winCanvas);
    winTex.colorSpace = THREE.SRGBColorSpace;
    winTex.wrapS = THREE.RepeatWrapping;
    winTex.wrapT = THREE.RepeatWrapping;
    winTex.repeat.set(2, 5);
    winTex.needsUpdate = true;
    this.skyscraperTex = winTex;

    // 2. Wet Fractured Manhattan Intersection Road Markings (coplanar polygonOffset)
    const asphaltDisc = new THREE.Mesh(
      new THREE.CircleGeometry(ARENA_RADIUS - 0.5, 56),
      new THREE.MeshStandardMaterial({
        color: 0x1e2533,
        roughness: 0.85,
        metalness: 0.04,
        transparent: true,
        opacity: 0.28,
        polygonOffset: true,
        polygonOffsetFactor: -1,
        polygonOffsetUnits: -1,
      })
    );
    asphaltDisc.rotation.x = -Math.PI / 2;
    asphaltDisc.position.y = 0.014;
    this.timesSquareVistaGroup.add(asphaltDisc);
    this.registerPrimitiveLandmark('shibuya_neo', asphaltDisc);

    const yellowLineMat = new THREE.MeshBasicMaterial({
      color: 0xfacc15,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
    });
    const whiteStripeMat = new THREE.MeshBasicMaterial({
      color: 0xe2e8f0,
      transparent: true,
      opacity: 0.78,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
    });
    for (const offset of [-0.28, 0.28]) {
      const lane = new THREE.Mesh(new THREE.PlaneGeometry(0.18, ARENA_RADIUS * 1.68), yellowLineMat);
      lane.rotation.x = -Math.PI / 2;
      lane.position.set(offset, 0.02, 0);
      this.timesSquareVistaGroup.add(lane);
      this.registerPrimitiveLandmark('shibuya_neo', lane);
    }
    for (let s = -4; s <= 4; s++) {
      const cwA = new THREE.Mesh(new THREE.PlaneGeometry(0.62, 2.8), whiteStripeMat);
      cwA.rotation.x = -Math.PI / 2;
      cwA.position.set(s * 1.45, 0.02, -12.2);
      const cwB = cwA.clone();
      cwB.position.z = 12.2;
      this.timesSquareVistaGroup.add(cwA, cwB);
      this.registerPrimitiveLandmark('shibuya_neo', cwA, cwB);
    }

    // 3. 14 Composite 3D Manhattan Skyscraper Towers + Emissive Shonen/Crossover Billboards
    const towerBaseMat = new THREE.MeshStandardMaterial({
      color: 0x1e293b,
      roughness: 0.52,
      metalness: 0.35,
    });
    const towerFacadeMat = new THREE.MeshStandardMaterial({
      color: 0x94a3b8,
      map: winTex,
      emissive: new THREE.Color(0x7dd3fc),
      emissiveMap: winTex,
      emissiveIntensity: 0.72,
      roughness: 0.28,
      metalness: 0.52,
    });
    const billboardPalette = [0xf59e0b, 0x38bdf8, 0xef4444, 0x10b981];

    for (let i = 0; i < 14; i++) {
      const a = (i / 14) * Math.PI * 2 + 0.15;
      const dist = 36 + (i % 3) * 8.5;
      const w = 7.5 + (i % 3) * 2.4;
      const d = 7.2 + ((i + 1) % 3) * 2.0;
      const h = 28 + (i % 4) * 9.5;

      const tGrp = new THREE.Group();
      const podium = new THREE.Mesh(new THREE.BoxGeometry(w * 1.14, 5.2, d * 1.14), towerBaseMat);
      podium.position.y = 0.4;
      const shaft = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), towerFacadeMat);
      shaft.position.y = h * 0.5 + 1.5;
      const crown = new THREE.Mesh(
        new THREE.BoxGeometry(w * 0.68, 3.6, d * 0.68),
        towerBaseMat
      );
      crown.position.y = h + 3.2;
      const spire = new THREE.Mesh(
        new THREE.CylinderGeometry(0.08, 0.26, 7.5, 6),
        towerBaseMat
      );
      spire.position.y = h + 8.6;
      tGrp.add(podium, shaft, crown, spire);

      // Glowing Times Square Billboard Panel facing inward toward the arena
      const billCol = billboardPalette[i % billboardPalette.length];
      const billboard = new THREE.Mesh(
        new THREE.PlaneGeometry(w * 0.82, 5.4),
        new THREE.MeshBasicMaterial({
          color: billCol,
          side: THREE.DoubleSide,
        })
      );
      billboard.position.set(0, 10.5 + (i % 3) * 4.5, d * 0.52 + 0.12);
      tGrp.add(billboard);

      tGrp.position.set(Math.cos(a) * dist, -2.1, Math.sin(a) * dist);
      tGrp.lookAt(0, 4, 0);
      this.timesSquareVistaGroup.add(tGrp);
      this.registerPrimitiveLandmark('shibuya_neo', tGrp);
    }

    // 4. Ruined NYC Yellow Cabs & Concrete Barriers along outer perimeter
    const cabMat = new THREE.MeshStandardMaterial({
      color: 0xeab308,
      roughness: 0.34,
      metalness: 0.42,
    });
    const glassDarkMat = new THREE.MeshStandardMaterial({
      color: 0x0f172a,
      roughness: 0.18,
      metalness: 0.7,
    });
    for (let c = 0; c < 5; c++) {
      const ang = (c / 5) * Math.PI * 2 + 0.42;
      const r = ARENA_RADIUS + 1.8;
      const cab = new THREE.Group();
      const chassis = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.72, 4.1), cabMat);
      chassis.position.y = 0.55;
      const roof = new THREE.Mesh(new THREE.BoxGeometry(1.82, 0.62, 2.1), glassDarkMat);
      roof.position.set(0, 1.18, -0.15);
      const sign = new THREE.Mesh(
        new THREE.BoxGeometry(0.65, 0.22, 0.32),
        new THREE.MeshBasicMaterial({ color: 0xfef08a })
      );
      sign.position.set(0, 1.58, -0.15);
      cab.add(chassis, roof, sign);
      cab.position.set(Math.cos(ang) * r, -0.35, Math.sin(ang) * r);
      cab.rotation.set(0.08 * ((c % 2) * 2 - 1), -ang + 0.4, 0.06);
      this.timesSquareVistaGroup.add(cab);
      this.registerPrimitiveLandmark('shibuya_neo', cab);
    }

    // 5. Overhead Jump Dimensional Crossover Sky Rift Ring
    const outerPortal = new THREE.Mesh(
      new THREE.TorusGeometry(19, 0.42, 10, 48),
      new THREE.MeshBasicMaterial({
        color: 0xfbbf24,
        transparent: true,
        opacity: 0.72,
      })
    );
    outerPortal.rotation.x = Math.PI / 2;
    const innerPortal = new THREE.Mesh(
      new THREE.TorusGeometry(14.5, 0.28, 8, 40),
      new THREE.MeshBasicMaterial({
        color: 0x38bdf8,
        transparent: true,
        opacity: 0.65,
      })
    );
    innerPortal.rotation.x = Math.PI / 2 + 0.18;
    this.skyPortalGroup.add(outerPortal, innerPortal);
    this.skyPortalGroup.position.set(0, 36, -12);
    this.timesSquareVistaGroup.add(this.skyPortalGroup);
  }

  /**
   * Marineford Shattered Fortress Plaza & Colossal Frozen Tsunami Glaciers!
   */
  private buildMarinefordFortressStage(): void {
    const wallStoneMat = new THREE.MeshStandardMaterial({
      color: 0xe2e8f0,
      bumpMap: this.assets.stoneBump,
      bumpScale: 0.12,
      roughness: 0.76,
      metalness: 0.08,
    });
    const roofTileMat = new THREE.MeshToonMaterial({
      color: 0x1e3a8a,
      gradientMap: this.assets.toonGradient3,
    });
    const goldCrestMat = new THREE.MeshStandardMaterial({
      color: 0xfbbf24,
      roughness: 0.28,
      metalness: 0.78,
    });
    const ironMat = new THREE.MeshStandardMaterial({
      color: 0x1f2937,
      roughness: 0.44,
      metalness: 0.72,
    });

    // 1. Monumental Marineford Citadel & Crescent Bastion Wall at North Horizon
    const citadel = new THREE.Group();
    citadel.position.set(0, -2.0, -37);

    const bastionBase = new THREE.Mesh(new THREE.BoxGeometry(36, 9.5, 8.5), wallStoneMat);
    bastionBase.position.y = 4.75;
    const mainKeep = new THREE.Mesh(new THREE.BoxGeometry(18, 13.5, 7.2), wallStoneMat);
    mainKeep.position.set(0, 14.5, -0.4);
    const pagodaTier1 = new THREE.Mesh(new THREE.ConeGeometry(13.5, 4.2, 4), roofTileMat);
    pagodaTier1.rotation.y = Math.PI / 4;
    pagodaTier1.position.set(0, 22.8, -0.4);
    const pagodaTier2 = new THREE.Mesh(new THREE.ConeGeometry(8.8, 3.6, 4), roofTileMat);
    pagodaTier2.rotation.y = Math.PI / 4;
    pagodaTier2.position.set(0, 27.2, -0.4);

    // Golden Crescent Crest Arch on the Citadel facade
    const gullCrest = new THREE.Mesh(
      new THREE.TorusGeometry(3.4, 0.42, 8, 24, Math.PI),
      goldCrestMat
    );
    gullCrest.position.set(0, 14.5, 3.35);

    for (const side of [-1, 1]) {
      const watchTower = new THREE.Mesh(
        new THREE.CylinderGeometry(2.6, 3.1, 16, 8),
        wallStoneMat
      );
      watchTower.position.set(side * 16.5, 8.0, 1.5);
      const spireRoof = new THREE.Mesh(new THREE.ConeGeometry(3.5, 3.8, 8), roofTileMat);
      spireRoof.position.set(side * 16.5, 17.6, 1.5);
      citadel.add(watchTower, spireRoof);
    }

    citadel.add(bastionBase, mainKeep, pagodaTier1, pagodaTier2, gullCrest);

    // Painted "MARINE" + Gull Crest Banner across the Citadel Keep facade
    const mCanvas = document.createElement('canvas');
    mCanvas.width = 512;
    mCanvas.height = 160;
    const mCtx = mCanvas.getContext('2d')!;
    mCtx.fillStyle = '#f8fafc';
    mCtx.fillRect(0, 0, 512, 160);
    mCtx.strokeStyle = '#1e3a8a';
    mCtx.lineWidth = 10;
    mCtx.strokeRect(5, 5, 502, 150);
    mCtx.fillStyle = '#1e3a8a';
    mCtx.font = '900 78px Impact, Arial Black, sans-serif';
    mCtx.textAlign = 'center';
    mCtx.textBaseline = 'middle';
    mCtx.fillText('MARINE', 256, 86);
    const mTex = new THREE.CanvasTexture(mCanvas);
    mTex.colorSpace = THREE.SRGBColorSpace;
    this.marineBannerTex = mTex;
    const marineFacadeSign = new THREE.Mesh(
      new THREE.PlaneGeometry(14.5, 4.4),
      new THREE.MeshBasicMaterial({ map: mTex })
    );
    marineFacadeSign.position.set(0, 12.2, 3.28);
    citadel.add(marineFacadeSign);

    // Sengoku Execution Scaffold Towers flanking the Citadel Plaza
    for (const side of [-1, 1]) {
      const scaffold = new THREE.Group();
      scaffold.position.set(side * 10.5, 0, 5.2);
      for (const lx of [-1.1, 1.1]) {
        for (const lz of [-1.1, 1.1]) {
          const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.2, 11.5, 6), ironMat);
          leg.position.set(lx, 5.75, lz);
          scaffold.add(leg);
        }
      }
      const platform = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.45, 3.2), goldCrestMat);
      platform.position.y = 11.5;
      scaffold.add(platform);
      citadel.add(scaffold);
    }

    this.marinefordVistaGroup.add(citadel);
    this.registerPrimitiveLandmark('marineford', citadel);

    // Anchored Marine Battleships in the Bay Horizon
    const shipHullMat = new THREE.MeshStandardMaterial({
      color: 0x334155,
      roughness: 0.58,
      metalness: 0.35,
    });
    const shipSailMat = new THREE.MeshToonMaterial({
      color: 0xf8fafc,
      gradientMap: this.assets.toonGradient3,
      side: THREE.DoubleSide,
    });
    for (const bCfg of [
      { x: -30, z: -26, rotY: 0.55 },
      { x: 31, z: -25, rotY: -0.58 },
      { x: 36, z: 12, rotY: -1.85 },
    ]) {
      const warship = new THREE.Group();
      const hull = new THREE.Mesh(new THREE.CylinderGeometry(2.8, 1.7, 13.5, 10), shipHullMat);
      hull.rotation.x = Math.PI / 2;
      hull.scale.set(1, 1, 0.6);
      hull.position.y = 0.8;
      const bridge = new THREE.Mesh(new THREE.BoxGeometry(4.2, 3.4, 4.8), wallStoneMat);
      bridge.position.set(0, 2.8, -1.5);
      const sail = new THREE.Mesh(new THREE.PlaneGeometry(6.8, 5.4), shipSailMat);
      sail.position.set(0, 6.8, 1.2);
      warship.add(hull, bridge, sail);
      warship.position.set(bCfg.x, -2.1, bCfg.z);
      warship.rotation.y = bCfg.rotY;
      this.marinefordVistaGroup.add(warship);
      this.registerPrimitiveLandmark('marineford', warship);
    }

    // 2. 6 Colossal Frozen Tsunami Ice Glaciers ringing the bay
    const glacierMat = new THREE.MeshStandardMaterial({
      color: 0xbae6fd,
      emissive: new THREE.Color(0x0284c7),
      emissiveIntensity: 0.34,
      roughness: 0.18,
      metalness: 0.22,
    });
    const glacierAngles = [-2.55, -2.05, -1.05, -0.52, 0.72, 2.38];
    glacierAngles.forEach((ang, idx) => {
      const dist = 42 + (idx % 2) * 8;
      const gCluster = new THREE.Group();
      const mainSpire = new THREE.Mesh(
        new THREE.ConeGeometry(7.5 + (idx % 3) * 1.8, 29 + (idx % 3) * 6, 6),
        glacierMat
      );
      mainSpire.position.y = 11.5;
      mainSpire.rotation.z = (idx % 2 === 0 ? 1 : -1) * 0.22;

      const subSpire = new THREE.Mesh(
        new THREE.ConeGeometry(5.2, 19, 5),
        glacierMat
      );
      subSpire.position.set(4.6, 7.2, 2.2);
      subSpire.rotation.z = -0.28;

      gCluster.add(mainSpire, subSpire);
      gCluster.position.set(Math.cos(ang) * dist, -2.5, Math.sin(ang) * dist);
      gCluster.lookAt(0, 6, 0);
      this.marinefordVistaGroup.add(gCluster);
      this.registerPrimitiveLandmark('marineford', gCluster);
    });

    // 3. Naval Cannon Bastions along perimeter rim
    for (let i = 0; i < 4; i++) {
      const ang = -Math.PI * 0.78 + (i / 3) * Math.PI * 0.56;
      const r = ARENA_RADIUS - 1.35;
      const cannon = new THREE.Group();
      const carriage = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.55, 1.5), ironMat);
      carriage.position.y = 0.28;
      const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.34, 2.1, 10), ironMat);
      barrel.rotation.x = Math.PI * 0.44;
      barrel.position.set(0, 0.72, 0.35);
      cannon.add(carriage, barrel);
      cannon.position.set(Math.cos(ang) * r, 0, Math.sin(ang) * r);
      cannon.lookAt(0, 0.5, 0);
      cannon.rotateY(Math.PI);
      this.marinefordVistaGroup.add(cannon);
      this.registerPrimitiveLandmark('marineford', cannon);
    }
  }

  /**
   * Stage 2: Onigashima Rooftop Skull Dome (Full Moon Night Raid, Horned Skull Silhouette & Obsidian Crags)
   */
  private buildOnigashimaSkullDomeStage(): void {
    const boneStoneMat = new THREE.MeshStandardMaterial({
      color: 0x52486b,
      bumpMap: this.assets.stoneBump,
      bumpScale: 0.2,
      roughness: 0.84,
      metalness: 0.12,
      emissive: new THREE.Color(0x1f1135),
      emissiveIntensity: 0.28,
    });
    const hornMat = new THREE.MeshStandardMaterial({
      color: 0x261a38,
      roughness: 0.58,
      metalness: 0.22,
    });
    const cavernGlowMat = new THREE.MeshBasicMaterial({
      color: 0xef4444,
    });
    const toriiRedMat = new THREE.MeshToonMaterial({
      color: 0xb91c1c,
      gradientMap: this.assets.toonGradient3,
    });

    // 1. Colossal Horned Skull Dome looming at North Horizon (framed beneath the Sulong Full Moon!)
    const skullRoot = new THREE.Group();
    skullRoot.position.set(0, -5.0, -58);

    const cranium = new THREE.Mesh(
      new THREE.SphereGeometry(16.5, 24, 18, 0, Math.PI * 2, 0, Math.PI * 0.68),
      boneStoneMat
    );
    cranium.position.y = 9.5;
    cranium.scale.set(1.18, 1.05, 0.92);
    skullRoot.add(cranium);

    // Cheekbones & jagged jaw teeth
    for (let t = -3; t <= 3; t++) {
      const tooth = new THREE.Mesh(new THREE.BoxGeometry(2.1, 3.8, 2.4), boneStoneMat);
      tooth.position.set(t * 2.55, 2.8, 12.2 - Math.abs(t) * 0.45);
      skullRoot.add(tooth);
    }

    // Glowing cavern eye sockets (HDR emissive-like crimson)
    for (const side of [-1, 1]) {
      const socket = new THREE.Mesh(new THREE.SphereGeometry(3.1, 14, 12), cavernGlowMat);
      socket.position.set(side * 6.2, 11.2, 12.4);
      socket.scale.set(1.2, 0.85, 0.5);
      skullRoot.add(socket);

      // Sweeping Giant Oni Horns (3-segment curved horn group)
      const hornGroup = new THREE.Group();
      hornGroup.position.set(side * 12.5, 14.5, 2.0);
      const seg1 = new THREE.Mesh(new THREE.CylinderGeometry(2.8, 4.2, 13, 10), hornMat);
      seg1.position.set(side * 4.2, 4.5, 0);
      seg1.rotation.z = -side * 0.68;
      const seg2 = new THREE.Mesh(new THREE.CylinderGeometry(1.6, 2.8, 13, 10), hornMat);
      seg2.position.set(side * 9.8, 13.2, -1.0);
      seg2.rotation.z = -side * 0.28;
      const tip = new THREE.Mesh(new THREE.ConeGeometry(1.6, 11, 10), hornMat);
      tip.position.set(side * 11.2, 24.0, -1.8);
      tip.rotation.z = side * 0.12;
      hornGroup.add(seg1, seg2, tip);
      skullRoot.add(hornGroup);
    }

    // Wano Torii Gate & Crimson Roof Crest on Skull Brow
    const toriiPillarL = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.55, 6.2, 8), toriiRedMat);
    toriiPillarL.position.set(-3.8, 25.5, 5.5);
    const toriiPillarR = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.55, 6.2, 8), toriiRedMat);
    toriiPillarR.position.set(3.8, 25.5, 5.5);
    const toriiCross = new THREE.Mesh(new THREE.BoxGeometry(11.2, 0.85, 1.1), toriiRedMat);
    toriiCross.position.set(0, 28.4, 5.5);
    skullRoot.add(toriiPillarL, toriiPillarR, toriiCross);

    // Conqueror Haki Violet-Crimson Halo Ring + Magma Base Fissure behind Skull Dome
    const hakiHalo = new THREE.Mesh(
      new THREE.RingGeometry(17.5, 21.5, 48),
      new THREE.MeshBasicMaterial({
        color: 0xa855f7,
        transparent: true,
        opacity: 0.38,
        side: THREE.DoubleSide,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    hakiHalo.position.set(0, 14.5, -2.5);
    skullRoot.add(hakiHalo);

    const magmaRim = new THREE.Mesh(
      new THREE.RingGeometry(14.5, 19.2, 40),
      new THREE.MeshBasicMaterial({
        color: 0xf97316,
        transparent: true,
        opacity: 0.46,
        side: THREE.DoubleSide,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    magmaRim.rotation.x = -Math.PI / 2;
    magmaRim.position.set(0, 1.65, 2.5);
    skullRoot.add(magmaRim);

    this.onigashimaSkullGroup.add(skullRoot);
    this.registerPrimitiveLandmark('onigashima', skullRoot);

    // 8 Drifting Wano Sky Lanterns ("Chochin") around Onigashima Night Sky
    const lanternBodyMat = new THREE.MeshBasicMaterial({ color: 0xfbbf24 });
    const lanternCapMat = new THREE.MeshBasicMaterial({ color: 0x7f1d1d });
    for (let l = 0; l < 8; l++) {
      const ang = -Math.PI * 0.85 + (l / 7) * Math.PI * 1.7;
      const dist = 26 + (l % 3) * 5.5;
      const baseY = 6.5 + (l % 4) * 2.8;
      const lg = new THREE.Group();
      const body = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 1.05, 10), lanternBodyMat);
      const capTop = new THREE.Mesh(new THREE.CylinderGeometry(0.46, 0.46, 0.14, 10), lanternCapMat);
      capTop.position.y = 0.55;
      const capBot = capTop.clone();
      capBot.position.y = -0.55;
      lg.add(body, capTop, capBot);
      lg.position.set(Math.cos(ang) * dist, baseY, Math.sin(ang) * dist);
      this.onigashimaSkullGroup.add(lg);
      this.onigashimaLanterns.push({ mesh: lg, baseY, phase: l * 1.15 });
    }

    // 2. Jagged Obsidian Rooftop Spires around the island rim
    const cragMat = new THREE.MeshToonMaterial({
      color: 0x332940,
      gradientMap: this.assets.toonGradient3,
    });
    const cragAngles = [-2.4, -1.85, -0.7, 0.65, 1.9, 2.55];
    cragAngles.forEach((ang, idx) => {
      const dist = 34 + (idx % 2) * 7;
      const spire = new THREE.Group();
      const rockA = new THREE.Mesh(new THREE.ConeGeometry(4.5, 18 + (idx % 3) * 4, 6), cragMat);
      rockA.position.y = 7;
      rockA.rotation.z = (idx % 2 === 0 ? 1 : -1) * 0.18;
      const rockB = new THREE.Mesh(new THREE.ConeGeometry(3.0, 11, 5), cragMat);
      rockB.position.set(2.8, 4, 1.4);
      rockB.rotation.z = -0.24;
      spire.add(rockA, rockB);
      spire.position.set(Math.cos(ang) * dist, -2.5, Math.sin(ang) * dist);
      spire.lookAt(0, 4, 0);
      this.onigashimaSkullGroup.add(spire);
      this.registerPrimitiveLandmark('onigashima', spire);
    });
  }

  /**
   * Stage 5: Dressrosa Corrida Colosseum (Roman Multi-Tier Grandstand Arches, Water Moat & Drifting Golden Petals)
   */
  private buildDressrosaColosseumStage(): void {
    const travertineMat = new THREE.MeshStandardMaterial({
      color: 0xfef3c7,
      bumpMap: this.assets.stoneBump,
      bumpScale: 0.1,
      roughness: 0.72,
      metalness: 0.06,
    });
    const terracottaMat = new THREE.MeshToonMaterial({
      color: 0xc2410c,
      gradientMap: this.assets.toonGradient3,
    });
    const goldBannerMat = new THREE.MeshStandardMaterial({
      color: 0xf59e0b,
      emissive: new THREE.Color(0xd97706),
      emissiveIntensity: 0.35,
      roughness: 0.35,
      metalness: 0.65,
    });

    // Multi-tier Roman Colosseum Colonnade Ring surrounding the Fighting Fish water moat (radius ~38m)
    const archCount = 20;
    const ringRadius = 38.5;
    for (let i = 0; i < archCount; i++) {
      // Leave a slight scenic gap right behind camera south-center so camera never clips into walls!
      const ang = (i / archCount) * Math.PI * 2;
      if (Math.sin(ang) > 0.86) continue;

      const segment = new THREE.Group();
      const pillar = new THREE.Mesh(new THREE.BoxGeometry(3.4, 18.5, 4.2), travertineMat);
      pillar.position.y = 7.2;
      const upperWall = new THREE.Mesh(new THREE.BoxGeometry(11.8, 5.2, 4.4), travertineMat);
      upperWall.position.y = 17.5;
      const roofCornice = new THREE.Mesh(new THREE.BoxGeometry(12.2, 1.3, 5.0), terracottaMat);
      roofCornice.position.y = 20.6;
      const crest = new THREE.Mesh(new THREE.BoxGeometry(1.6, 5.8, 0.35), goldBannerMat);
      crest.position.set(0, 12.5, 2.25);

      segment.add(pillar, upperWall, roofCornice, crest);
      segment.position.set(Math.cos(ang) * ringRadius, -2.2, Math.sin(ang) * ringRadius);
      segment.lookAt(0, 6, 0);
      this.dressrosaColosseumGroup.add(segment);
      this.registerPrimitiveLandmark('dressrosa', segment);
    }

    // 6 Horned Fighting Fish ("Cá Đấu Sĩ") circling in the Corrida Colosseum water moat!
    const fishBodyMat = new THREE.MeshToonMaterial({
      color: 0x1e293b,
      gradientMap: this.assets.toonGradient3,
    });
    const fishHornMat = new THREE.MeshStandardMaterial({
      color: 0xf8fafc,
      roughness: 0.3,
      metalness: 0.25,
    });
    const fishEyeMat = new THREE.MeshBasicMaterial({ color: 0xef4444 });
    for (let f = 0; f < 6; f++) {
      const fish = new THREE.Group();
      const dorsalFin = new THREE.Mesh(new THREE.ConeGeometry(0.55, 2.2, 4), fishBodyMat);
      dorsalFin.position.set(0, 0.75, 0);
      dorsalFin.rotation.x = -0.35;
      const backHump = new THREE.Mesh(new THREE.SphereGeometry(1.35, 10, 8), fishBodyMat);
      backHump.scale.set(0.75, 0.65, 1.75);
      backHump.position.y = -0.35;
      for (const sx of [-0.55, 0.55]) {
        const bullHorn = new THREE.Mesh(new THREE.ConeGeometry(0.2, 1.45, 7), fishHornMat);
        bullHorn.position.set(sx, 0.35, 1.55);
        bullHorn.rotation.x = 0.65;
        bullHorn.rotation.z = sx * -0.45;
        const eye = new THREE.Mesh(new THREE.SphereGeometry(0.16, 6, 6), fishEyeMat);
        eye.position.set(sx * 0.85, 0.05, 1.4);
        fish.add(bullHorn, eye);
      }
      fish.add(dorsalFin, backHump);
      fish.scale.setScalar(1.65);
      this.dressrosaColosseumGroup.add(fish);
      this.fightingFishActors.push({
        root: fish,
        phase: (f / 6) * Math.PI * 2,
        radius: 26.2 + (f % 2) * 2.8,
        speed: 0.34 + (f % 3) * 0.06,
      });
    }

    // Drifting Dressrosa Sunflower Petals
    const petalCount = 180;
    const petalPos = new Float32Array(petalCount * 3);
    for (let i = 0; i < petalCount; i++) {
      petalPos[i * 3] = (Math.random() - 0.5) * 56;
      petalPos[i * 3 + 1] = 0.5 + Math.random() * 20;
      petalPos[i * 3 + 2] = (Math.random() - 0.5) * 56;
    }
    this.dressrosaPetalGeo = new THREE.BufferGeometry();
    this.dressrosaPetalGeo.setAttribute('position', new THREE.BufferAttribute(petalPos, 3));
    this.dressrosaPetalMat = shapePoints(new THREE.PointsMaterial({
      color: 0xfacc15,
      size: 0.4,
      transparent: true,
      opacity: 0.88,
      depthWrite: false,
    }), 'petal');
    this.dressrosaPetals = new THREE.Points(this.dressrosaPetalGeo, this.dressrosaPetalMat);
    this.dressrosaPetals.frustumCulled = false;
    this.dressrosaColosseumGroup.add(this.dressrosaPetals);
  }

  /**
   * Stage 6: Enies Lobby — Tower of Law (Tháp Tư Pháp), Gates of Justice (Cổng Công Lý)
   * & Eternal Abyssal Waterfall Mist Ring! (~20 low-poly meshes, 0 extra render passes)
   */
  private buildEniesLobbyStage(): void {
    const limestoneMat = new THREE.MeshStandardMaterial({
      color: 0xfef9eb,
      bumpMap: this.assets.stoneBump,
      bumpScale: 0.12,
      roughness: 0.72,
      metalness: 0.06,
    });
    const courthouseRoofMat = new THREE.MeshToonMaterial({
      color: 0x881337,
      gradientMap: this.assets.toonGradient3,
    });
    const goldTrimMat = new THREE.MeshStandardMaterial({
      color: 0xfbbf24,
      roughness: 0.28,
      metalness: 0.76,
    });
    const gateSteelMat = new THREE.MeshStandardMaterial({
      color: 0xcbd5e1,
      roughness: 0.36,
      metalness: 0.58,
      emissive: new THREE.Color(0x1e3a8a),
      emissiveIntensity: 0.16,
    });

    // Procedural Courthouse Arched Windows + World Government Crest Facade Texture
    const facadeCanvas = document.createElement('canvas');
    facadeCanvas.width = 512;
    facadeCanvas.height = 256;
    const fCtx = facadeCanvas.getContext('2d')!;
    fCtx.fillStyle = '#fef3c7';
    fCtx.fillRect(0, 0, 512, 256);
    fCtx.strokeStyle = '#b45309';
    fCtx.lineWidth = 8;
    fCtx.strokeRect(6, 6, 500, 244);
    for (let row = 0; row < 2; row++) {
      for (let col = 0; col < 7; col++) {
        const wx = 38 + col * 68;
        const wy = 98 + row * 74;
        fCtx.fillStyle = '#1e293b';
        fCtx.beginPath();
        fCtx.arc(wx, wy, 18, Math.PI, 0);
        fCtx.lineTo(wx + 18, wy + 34);
        fCtx.lineTo(wx - 18, wy + 34);
        fCtx.closePath();
        fCtx.fill();
      }
    }
    fCtx.fillStyle = '#1e3a8a';
    fCtx.font = '900 40px Impact, Arial Black, sans-serif';
    fCtx.textAlign = 'center';
    fCtx.fillText('ENIES LOBBY', 256, 54);
    const facadeTex = new THREE.CanvasTexture(facadeCanvas);
    facadeTex.colorSpace = THREE.SRGBColorSpace;
    const facadeMat = new THREE.MeshBasicMaterial({ map: facadeTex });

    // Procedural Colossal Gates of Justice World Government 5-Dot Cross Texture
    const gateCanvas = document.createElement('canvas');
    gateCanvas.width = 512;
    gateCanvas.height = 512;
    const gCtx = gateCanvas.getContext('2d')!;
    gCtx.fillStyle = '#dbeafe';
    gCtx.fillRect(0, 0, 512, 512);
    gCtx.strokeStyle = '#64748b';
    gCtx.lineWidth = 14;
    gCtx.strokeRect(8, 8, 496, 496);
    gCtx.strokeStyle = '#1e3a8a';
    gCtx.fillStyle = '#1e3a8a';
    gCtx.lineWidth = 28;
    gCtx.beginPath();
    gCtx.moveTo(96, 256);
    gCtx.lineTo(416, 256);
    gCtx.moveTo(256, 96);
    gCtx.lineTo(256, 416);
    gCtx.stroke();
    for (const [gx, gy, gr] of [
      [256, 256, 54],
      [96, 256, 40],
      [416, 256, 40],
      [256, 96, 40],
      [256, 416, 40],
    ]) {
      gCtx.beginPath();
      gCtx.arc(gx, gy, gr, 0, Math.PI * 2);
      gCtx.fill();
    }
    const gateTex = new THREE.CanvasTexture(gateCanvas);
    gateTex.colorSpace = THREE.SRGBColorSpace;
    const gateEmblemMat = new THREE.MeshBasicMaterial({
      map: gateTex,
      transparent: true,
      opacity: 0.92,
    });

    this.extraDisposables.push(
      limestoneMat,
      courthouseRoofMat,
      goldTrimMat,
      gateSteelMat,
      facadeTex,
      facadeMat,
      gateTex,
      gateEmblemMat
    );

    // 1. Monumental Tower of Law (Tháp Tư Pháp) facing South toward the Arena
    const towerGroup = new THREE.Group();
    towerGroup.position.set(0, -2.4, -40);

    const podiumGeo = new THREE.BoxGeometry(34, 8.5, 9.5);
    const wingGeo = new THREE.BoxGeometry(10.5, 16.5, 8.2);
    const wingRoofGeo = new THREE.ConeGeometry(8.2, 4.4, 4);
    wingRoofGeo.rotateY(Math.PI / 4);
    const centerKeepGeo = new THREE.BoxGeometry(13.5, 25.5, 8.8);
    const centerRoofGeo = new THREE.ConeGeometry(10.6, 5.8, 4);
    centerRoofGeo.rotateY(Math.PI / 4);
    const facadePlaneGeo = new THREE.PlaneGeometry(30, 12.5);
    const balconyPillarGeo = new THREE.BoxGeometry(4.2, 11.5, 4.2);
    const poleGeo = new THREE.CylinderGeometry(0.12, 0.16, 6.2, 6);
    this.extraDisposables.push(
      podiumGeo,
      wingGeo,
      wingRoofGeo,
      centerKeepGeo,
      centerRoofGeo,
      facadePlaneGeo,
      balconyPillarGeo,
      poleGeo
    );

    const podium = new THREE.Mesh(podiumGeo, limestoneMat);
    podium.position.y = 4.25;
    const centerKeep = new THREE.Mesh(centerKeepGeo, limestoneMat);
    centerKeep.position.y = 14.5;
    const centerRoof = new THREE.Mesh(centerRoofGeo, courthouseRoofMat);
    centerRoof.position.y = 30.1;
    const facadePlane = new THREE.Mesh(facadePlaneGeo, facadeMat);
    facadePlane.position.set(0, 11.8, 4.82);
    towerGroup.add(podium, centerKeep, centerRoof, facadePlane);

    for (const side of [-1, 1]) {
      const wing = new THREE.Mesh(wingGeo, limestoneMat);
      wing.position.set(side * 11.8, 10.2, -0.2);
      const wRoof = new THREE.Mesh(wingRoofGeo, courthouseRoofMat);
      wRoof.position.set(side * 11.8, 20.6, -0.2);
      towerGroup.add(wing, wRoof);
    }

    // Courthouse Rooftop Flagpole Platform (Bridge of Hesitation Pillar where Sogeking shot the flag!)
    const frontPillar = new THREE.Mesh(balconyPillarGeo, limestoneMat);
    frontPillar.position.set(0, 5.75, 10.5);
    const flagPole = new THREE.Mesh(poleGeo, goldTrimMat);
    flagPole.position.set(0, 14.5, 10.5);
    const wgFlag = new THREE.Mesh(this.getFlagGeometry(), gateEmblemMat);
    wgFlag.scale.setScalar(0.85);
    wgFlag.position.set(0, 16.8, 10.5);
    towerGroup.add(frontPillar, flagPole, wgFlag);
    this.eniesLobbyVistaGroup.add(towerGroup);
    this.registerPrimitiveLandmark('enies_lobby', towerGroup);

    // 2. Colossal Gates of Justice (Cổng Công Lý) towering in the distant North horizon
    const gatesGroup = new THREE.Group();
    gatesGroup.position.set(0, -8, -110);
    const gateDoorGeo = new THREE.BoxGeometry(20, 58, 4.5);
    const gatePierGeo = new THREE.BoxGeometry(7.5, 64, 7.5);
    const gateCrestPlaneGeo = new THREE.PlaneGeometry(34, 34);
    this.extraDisposables.push(gateDoorGeo, gatePierGeo, gateCrestPlaneGeo);

    for (const side of [-1, 1]) {
      const door = new THREE.Mesh(gateDoorGeo, gateSteelMat);
      door.position.set(side * 10.3, 29, 0);
      const pier = new THREE.Mesh(gatePierGeo, limestoneMat);
      pier.position.set(side * 23.8, 32, 0.8);
      gatesGroup.add(door, pier);
    }
    const gateCrest = new THREE.Mesh(gateCrestPlaneGeo, gateEmblemMat);
    gateCrest.position.set(0, 31, 2.38);
    gatesGroup.add(gateCrest);
    this.eniesLobbyVistaGroup.add(gatesGroup);
    this.registerPrimitiveLandmark('enies_lobby', gatesGroup);

    // 3. Eternal Abyssal Waterfall Curtain, Mist Ring & Stone Bridge Viaduct Pillars
    const abyssVoidGeo = new THREE.RingGeometry(ARENA_RADIUS + 1.8, ARENA_RADIUS + 13.5, 48);
    abyssVoidGeo.rotateX(-Math.PI / 2);
    const abyssVoidMat = new THREE.MeshBasicMaterial({
      color: 0x082f49,
      transparent: true,
      opacity: 0.86,
      depthWrite: false,
    });
    const abyssVoid = new THREE.Mesh(abyssVoidGeo, abyssVoidMat);
    abyssVoid.position.y = -2.05;

    const abyssCurtainTex = this.assets.oceanWater.clone();
    abyssCurtainTex.wrapS = THREE.RepeatWrapping;
    abyssCurtainTex.wrapT = THREE.RepeatWrapping;
    abyssCurtainTex.repeat.set(8, 2.5);
    abyssCurtainTex.needsUpdate = true;
    this.eniesAbyssWaterfallMat = new THREE.MeshStandardMaterial({
      color: 0xe0f2fe,
      map: abyssCurtainTex,
      emissive: new THREE.Color(0x38bdf8),
      emissiveIntensity: 0.45,
      transparent: true,
      opacity: 0.84,
      side: THREE.BackSide,
    });
    const abyssCurtainGeo = new THREE.CylinderGeometry(
      ARENA_RADIUS + 13.5,
      ARENA_RADIUS + 12.2,
      8.5,
      40,
      1,
      true
    );
    const abyssCurtain = new THREE.Mesh(abyssCurtainGeo, this.eniesAbyssWaterfallMat);
    abyssCurtain.position.y = -5.8;

    const mistGeo = new THREE.RingGeometry(ARENA_RADIUS + 2.5, ARENA_RADIUS + 14.2, 40);
    mistGeo.rotateX(-Math.PI / 2);
    const mistMat = new THREE.MeshBasicMaterial({
      color: 0xf0f9ff,
      transparent: true,
      opacity: 0.48,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    this.eniesMistRing = new THREE.Mesh(mistGeo, mistMat);
    this.eniesMistRing.position.y = -1.65;
    this.eniesLobbyVistaGroup.add(abyssVoid, abyssCurtain, this.eniesMistRing);

    const viaductGeo = new THREE.CylinderGeometry(2.1, 2.6, 20, 8);
    const viaductInst = new THREE.InstancedMesh(viaductGeo, limestoneMat, 8);
    const dummy = new THREE.Object3D();
    for (let i = 0; i < 8; i++) {
      const a = -Math.PI * 0.5 + (i / 7 - 0.5) * Math.PI * 1.48;
      const r = ARENA_RADIUS + 16.5;
      dummy.position.set(Math.cos(a) * r, 3.2, Math.sin(a) * r);
      dummy.rotation.set(0, -a, 0);
      dummy.scale.setScalar(1);
      dummy.updateMatrix();
      viaductInst.setMatrixAt(i, dummy.matrix);
    }
    viaductInst.instanceMatrix.needsUpdate = true;
    viaductInst.computeBoundingSphere();
    this.eniesLobbyVistaGroup.add(viaductInst);
    this.registerPrimitiveLandmark('enies_lobby', viaductInst);

    this.extraDisposables.push(
      abyssVoidGeo,
      abyssVoidMat,
      abyssCurtainTex,
      this.eniesAbyssWaterfallMat,
      abyssCurtainGeo,
      mistGeo,
      mistMat,
      viaductGeo
    );
  }

  /**
   * Stage 7: Egghead Future Island — Giant Cracked Punk Records Egg Dome, Fluffy Pink-White
   * Labophase Clouds, Cyber-Pastel Towers & Rotating Holographic Rings! (~20 meshes, 0 extra passes)
   */
  private buildEggheadIslandStage(): void {
    const eggShellMat = new THREE.MeshStandardMaterial({
      color: 0xfffbeb,
      roughness: 0.28,
      metalness: 0.16,
      emissive: new THREE.Color(0xfce7f3),
      emissiveIntensity: 0.14,
    });
    const laboCloudMat = new THREE.MeshToonMaterial({
      color: 0xfce7f3,
      gradientMap: this.assets.toonGradient3,
    });
    const neonCyanMat = new THREE.MeshBasicMaterial({
      color: 0x22d3ee,
      transparent: true,
      opacity: 0.82,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const neonPinkMat = new THREE.MeshBasicMaterial({
      color: 0xf43f5e,
      transparent: true,
      opacity: 0.84,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const pastelTowerMat = new THREE.MeshStandardMaterial({
      color: 0xe0f2fe,
      roughness: 0.26,
      metalness: 0.34,
    });

    // Procedural Neon "EGGHEAD ★ PUNK RECORDS" Equator Ring Texture
    const ringCanvas = document.createElement('canvas');
    ringCanvas.width = 1024;
    ringCanvas.height = 128;
    const rCtx = ringCanvas.getContext('2d')!;
    rCtx.fillStyle = '#be185d';
    rCtx.fillRect(0, 0, 1024, 128);
    rCtx.fillStyle = '#22d3ee';
    rCtx.fillRect(0, 6, 1024, 14);
    rCtx.fillRect(0, 108, 1024, 14);
    rCtx.fillStyle = '#fef08a';
    rCtx.font = '900 58px Impact, Arial Black, sans-serif';
    rCtx.textAlign = 'center';
    rCtx.textBaseline = 'middle';
    rCtx.fillText('EGGHEAD  ★  LABOPHASE  ★  EGGHEAD', 512, 66);
    const ringTex = new THREE.CanvasTexture(ringCanvas);
    ringTex.colorSpace = THREE.SRGBColorSpace;
    ringTex.wrapS = THREE.RepeatWrapping;
    const eggBandMat = new THREE.MeshBasicMaterial({
      map: ringTex,
      side: THREE.DoubleSide,
    });

    // 1. Giant Cracked Punk Records Egg Dome perched high in Labophase
    const punkRoot = new THREE.Group();
    punkRoot.position.set(0, 15.5, -56);

    const lowerEggGeo = new THREE.SphereGeometry(
      14.5,
      24,
      14,
      0,
      Math.PI * 2,
      Math.PI * 0.36,
      Math.PI * 0.64
    );
    const upperEggGeo = new THREE.SphereGeometry(
      13.8,
      24,
      12,
      0,
      Math.PI * 2,
      0,
      Math.PI * 0.35
    );
    const eggBandGeo = new THREE.CylinderGeometry(15.1, 15.1, 3.2, 32, 1, true);
    const brainCoreGeo = new THREE.SphereGeometry(9.2, 16, 12);
    const spireGeo = new THREE.CylinderGeometry(0.35, 1.1, 8.5, 8);

    const lowerEgg = new THREE.Mesh(lowerEggGeo, eggShellMat);
    lowerEgg.scale.set(1, 1.24, 1);
    const eggBand = new THREE.Mesh(eggBandGeo, eggBandMat);
    eggBand.position.y = 1.2;
    const brainCoreMat = new THREE.MeshBasicMaterial({ color: 0x67e8f9 });
    const brainCore = new THREE.Mesh(brainCoreGeo, brainCoreMat);
    brainCore.position.y = 4.2;
    this.extraDisposables.push(brainCoreMat);

    this.eggheadCrownGroup = new THREE.Group();
    this.eggheadCrownGroup.position.set(1.6, 5.4, 0);
    this.eggheadCrownGroup.rotation.z = -0.22;
    const upperEgg = new THREE.Mesh(upperEggGeo, eggShellMat);
    upperEgg.scale.set(1, 1.32, 1);
    const antenna = new THREE.Mesh(spireGeo, pastelTowerMat);
    antenna.position.y = 20.5;
    this.eggheadCrownGroup.add(upperEgg, antenna);

    punkRoot.add(lowerEgg, eggBand, brainCore, this.eggheadCrownGroup);
    this.eggheadVistaGroup.add(punkRoot);
    this.registerPrimitiveLandmark('egghead_island', punkRoot);

    // 2. Fluffy Pink-White Labophase Island Clouds (1 InstancedMesh = 22 cloud puffs!)
    const cloudPuffGeo = new THREE.SphereGeometry(1, 12, 10);
    const cloudInst = new THREE.InstancedMesh(cloudPuffGeo, laboCloudMat, 22);
    const dummy = new THREE.Object3D();
    const cTint = new THREE.Color();
    for (let i = 0; i < 22; i++) {
      if (i < 10) {
        // Cloud cushion cradling Punk Records
        const a = (i / 10) * Math.PI * 2;
        dummy.position.set(Math.cos(a) * 14.5, 4.5 + (i % 3) * 1.4, -56 + Math.sin(a) * 10.5);
        const s = 6.2 + (i % 3) * 1.8;
        dummy.scale.set(s * 1.35, s * 0.72, s);
      } else {
        // Perimeter Labophase sky-cloud islands framed from SW -> N -> SE
        const idx = i - 10;
        const a = -Math.PI * 0.5 + (idx / 11 - 0.5) * Math.PI * 1.52;
        const r = 34 + (idx % 3) * 6;
        dummy.position.set(Math.cos(a) * r, -1.2 + (idx % 4) * 2.2, Math.sin(a) * r);
        const s = 4.2 + (idx % 3) * 1.4;
        dummy.scale.set(s * 1.4, s * 0.68, s);
      }
      dummy.rotation.set(0, i * 0.5, 0);
      dummy.updateMatrix();
      cloudInst.setMatrixAt(i, dummy.matrix);
      cTint.setHex(i % 2 === 0 ? 0xffffff : 0xfbcfe8);
      cloudInst.setColorAt(i, cTint);
    }
    cloudInst.instanceMatrix.needsUpdate = true;
    cloudInst.computeBoundingSphere();
    this.eggheadVistaGroup.add(cloudInst);
    this.registerPrimitiveLandmark('egghead_island', cloudInst);

    // 3. Futuristic Cyber-Pastel Labophase Capsule Towers
    const towerShaftGeo = new THREE.CylinderGeometry(2.4, 2.9, 17, 10);
    const towerCollarGeo = new THREE.TorusGeometry(3.05, 0.34, 8, 20);
    towerCollarGeo.rotateX(Math.PI / 2);
    const towerAngles = [-2.55, -2.0, -1.08, -0.55, 2.45];
    towerAngles.forEach((ang, idx) => {
      const dist = 36 + (idx % 2) * 5;
      const tGrp = new THREE.Group();
      const shaft = new THREE.Mesh(towerShaftGeo, pastelTowerMat);
      shaft.position.y = 7.5;
      const collar = new THREE.Mesh(
        towerCollarGeo,
        idx % 2 === 0 ? neonCyanMat : neonPinkMat
      );
      collar.position.y = 13.5;
      tGrp.add(shaft, collar);
      tGrp.position.set(Math.cos(ang) * dist, -2.0, Math.sin(ang) * dist);
      this.eggheadVistaGroup.add(tGrp);
      this.registerPrimitiveLandmark('egghead_island', tGrp);
    });

    // 4. Floating Holographic Orbital Rings rotating in update()
    this.eggheadHoloGroup.position.set(0, 19.5, -56);
    const outerHoloGeo = new THREE.TorusGeometry(24.5, 0.36, 8, 48);
    const innerHoloGeo = new THREE.TorusGeometry(19.5, 0.28, 8, 44);
    this.eggheadHoloRingOuter = new THREE.Mesh(outerHoloGeo, neonCyanMat);
    this.eggheadHoloRingOuter.rotation.x = Math.PI * 0.38;
    this.eggheadHoloRingInner = new THREE.Mesh(innerHoloGeo, neonPinkMat);
    this.eggheadHoloRingInner.rotation.y = Math.PI * 0.28;
    this.eggheadHoloGroup.add(this.eggheadHoloRingOuter, this.eggheadHoloRingInner);
    this.eggheadVistaGroup.add(this.eggheadHoloGroup);

    this.extraDisposables.push(
      eggShellMat,
      laboCloudMat,
      neonCyanMat,
      neonPinkMat,
      pastelTowerMat,
      ringTex,
      eggBandMat,
      lowerEggGeo,
      upperEggGeo,
      eggBandGeo,
      brainCoreGeo,
      spireGeo,
      cloudPuffGeo,
      towerShaftGeo,
      towerCollarGeo,
      outerHoloGeo,
      innerHoloGeo
    );
  }

  /**
   * Stage 8: Elbaf Warrior Kingdom — Gargantuan World Tree Yggdrasil, Colossal Giant Swords,
   * Viking Dragon Longhouse Prows & Luminous Rainbow Bifröst Arch! (~24 meshes, 0 extra passes)
   */
  private buildElbafYggdrasilStage(): void {
    const barkMat = new THREE.MeshStandardMaterial({
      color: 0x4a3525,
      bumpMap: this.assets.stoneBump,
      bumpScale: 0.22,
      roughness: 0.9,
      metalness: 0.04,
    });
    const canopyMat = new THREE.MeshToonMaterial({
      color: 0x15803d,
      gradientMap: this.assets.toonGradient3,
    });
    const steelBladeMat = new THREE.MeshStandardMaterial({
      color: 0x94a3b8,
      roughness: 0.34,
      metalness: 0.78,
    });
    const vikingGoldMat = new THREE.MeshStandardMaterial({
      color: 0xd97706,
      roughness: 0.32,
      metalness: 0.72,
    });
    const cragMat = new THREE.MeshToonMaterial({
      color: 0x57534e,
      gradientMap: this.assets.toonGradient3,
    });

    // Procedural 7-Band Nordic Rainbow Bifröst Texture
    const bfCanvas = document.createElement('canvas');
    bfCanvas.width = 64;
    bfCanvas.height = 256;
    const bCtx = bfCanvas.getContext('2d')!;
    const grad = bCtx.createLinearGradient(0, 0, 0, 256);
    grad.addColorStop(0.0, 'rgba(239,68,68,0.0)');
    grad.addColorStop(0.14, 'rgba(239,68,68,0.9)');
    grad.addColorStop(0.28, 'rgba(245,158,11,0.92)');
    grad.addColorStop(0.44, 'rgba(250,204,21,0.92)');
    grad.addColorStop(0.58, 'rgba(52,211,153,0.9)');
    grad.addColorStop(0.74, 'rgba(56,189,248,0.92)');
    grad.addColorStop(0.88, 'rgba(168,85,247,0.9)');
    grad.addColorStop(1.0, 'rgba(168,85,247,0.0)');
    bCtx.fillStyle = grad;
    bCtx.fillRect(0, 0, 64, 256);
    const bfTex = new THREE.CanvasTexture(bfCanvas);
    bfTex.colorSpace = THREE.SRGBColorSpace;
    this.elbafBifrostMat = new THREE.MeshBasicMaterial({
      map: bfTex,
      transparent: true,
      opacity: 0.68,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });

    // 1. Gargantuan World Tree Yggdrasil towering into the heavens behind the arena
    const treeRoot = new THREE.Group();
    treeRoot.position.set(0, -8, -82);

    const trunkGeo = new THREE.CylinderGeometry(10.5, 21.5, 76, 12);
    const rootButtressGeo = new THREE.ConeGeometry(6.5, 28, 7);
    const canopyGeo = new THREE.DodecahedronGeometry(22, 1);
    const auraGeo = new THREE.RingGeometry(22, 34, 40);

    const trunk = new THREE.Mesh(trunkGeo, barkMat);
    trunk.position.y = 36;
    treeRoot.add(trunk);

    const rootsInst = new THREE.InstancedMesh(rootButtressGeo, barkMat, 6);
    const dummy = new THREE.Object3D();
    for (let r = 0; r < 6; r++) {
      const a = (r / 6) * Math.PI * 2;
      dummy.position.set(Math.cos(a) * 16, 8, Math.sin(a) * 14);
      dummy.rotation.set(Math.sin(a) * 0.48, 0, -Math.cos(a) * 0.48);
      dummy.scale.set(1, 1, 1.3);
      dummy.updateMatrix();
      rootsInst.setMatrixAt(r, dummy.matrix);
    }
    rootsInst.instanceMatrix.needsUpdate = true;
    rootsInst.computeBoundingSphere();
    treeRoot.add(rootsInst);

    for (const [cx, cy, cz, sx, sy] of [
      [0, 72, 0, 1.85, 0.92],
      [-24, 62, 4, 1.35, 0.78],
      [24, 63, 4, 1.35, 0.78],
      [0, 84, -4, 1.3, 0.85],
    ]) {
      const crown = new THREE.Mesh(canopyGeo, canopyMat);
      crown.position.set(cx, cy, cz);
      crown.scale.set(sx, sy, 1.1);
      treeRoot.add(crown);
    }

    const yggAuraMat = new THREE.MeshBasicMaterial({
      color: 0xfbbf24,
      transparent: true,
      opacity: 0.34,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    this.extraDisposables.push(yggAuraMat);
    this.elbafYggdrasilAura = new THREE.Mesh(auraGeo, yggAuraMat);
    this.elbafYggdrasilAura.position.set(0, 42, 12);
    treeRoot.add(this.elbafYggdrasilAura);
    this.elbafVistaGroup.add(treeRoot);
    this.registerPrimitiveLandmark('elbaf_yggdrasil', treeRoot);

    // 2. Colossal Ancient Giant Swords stabbed into rocky mountain crags
    const cragGeo = new THREE.ConeGeometry(8.5, 19, 6);
    const bladeGeo = new THREE.BoxGeometry(3.4, 30, 0.75);
    const guardGeo = new THREE.BoxGeometry(9.6, 1.6, 1.8);
    const hiltGeo = new THREE.CylinderGeometry(0.85, 0.95, 7.5, 8);
    for (const sCfg of [
      { x: -37, z: -48, tiltZ: 0.24, rotY: 0.35 },
      { x: 38, z: -46, tiltZ: -0.26, rotY: -0.38 },
      { x: -42, z: -6, tiltZ: 0.18, rotY: 1.15 },
    ]) {
      const swordGrp = new THREE.Group();
      const crag = new THREE.Mesh(cragGeo, cragMat);
      crag.position.y = 6.5;

      const weapon = new THREE.Group();
      const blade = new THREE.Mesh(bladeGeo, steelBladeMat);
      blade.position.y = 14;
      const guard = new THREE.Mesh(guardGeo, vikingGoldMat);
      guard.position.y = 28.5;
      const hilt = new THREE.Mesh(hiltGeo, barkMat);
      hilt.position.y = 32.8;
      weapon.add(blade, guard, hilt);
      weapon.rotation.z = sCfg.tiltZ;

      swordGrp.add(crag, weapon);
      swordGrp.position.set(sCfg.x, -3, sCfg.z);
      swordGrp.rotation.y = sCfg.rotY;
      this.elbafVistaGroup.add(swordGrp);
      this.registerPrimitiveLandmark('elbaf_yggdrasil', swordGrp);
    }

    // 3. Viking Longhouse Dragon Prows & Golden Boss Shields on perimeter
    const prowPostGeo = new THREE.BoxGeometry(1.6, 8.5, 2.2);
    const shieldGeo = new THREE.CylinderGeometry(1.65, 1.65, 0.35, 12);
    shieldGeo.rotateX(Math.PI / 2);
    const prowsInst = new THREE.InstancedMesh(prowPostGeo, barkMat, 6);
    const shieldsInst = new THREE.InstancedMesh(shieldGeo, vikingGoldMat, 6);
    for (let p = 0; p < 6; p++) {
      const a = -Math.PI * 0.5 + (p / 5 - 0.5) * Math.PI * 1.44;
      const r = ARENA_RADIUS + 2.4;
      dummy.position.set(Math.cos(a) * r, 2.6, Math.sin(a) * r);
      dummy.rotation.set(-0.18, -a + Math.PI / 2, 0);
      dummy.scale.setScalar(1);
      dummy.updateMatrix();
      prowsInst.setMatrixAt(p, dummy.matrix);

      dummy.position.set(Math.cos(a) * (r - 0.6), 3.4, Math.sin(a) * (r - 0.6));
      dummy.rotation.set(0, -a + Math.PI / 2, 0);
      dummy.updateMatrix();
      shieldsInst.setMatrixAt(p, dummy.matrix);
    }
    prowsInst.instanceMatrix.needsUpdate = true;
    shieldsInst.instanceMatrix.needsUpdate = true;
    prowsInst.computeBoundingSphere();
    shieldsInst.computeBoundingSphere();
    this.elbafVistaGroup.add(prowsInst, shieldsInst);
    this.registerPrimitiveLandmark('elbaf_yggdrasil', prowsInst, shieldsInst);

    // 4. Luminous Translucent Rainbow Bifröst Arch spanning the sky
    const bifrostGeo = new THREE.TorusGeometry(62, 2.5, 8, 48, Math.PI);
    const bifrostMesh = new THREE.Mesh(bifrostGeo, this.elbafBifrostMat);
    bifrostMesh.position.set(0, -4, -64);
    bifrostMesh.rotation.x = -0.14;
    this.elbafVistaGroup.add(bifrostMesh);

    this.extraDisposables.push(
      barkMat,
      canopyMat,
      steelBladeMat,
      vikingGoldMat,
      cragMat,
      bfTex,
      this.elbafBifrostMat,
      trunkGeo,
      rootButtressGeo,
      canopyGeo,
      auraGeo,
      cragGeo,
      bladeGeo,
      guardGeo,
      hiltGeo,
      prowPostGeo,
      shieldGeo,
      bifrostGeo
    );
  }

  /**
   * Stage 9: Skypiea Golden Shandora — Coiling Emerald Giant Jack Beanstalk, 24K Gold Pyramid Ruins,
   * Golden Belfry Bell, Enel's Ark Maxim Airship & Upper Yard Island Clouds! (~21 meshes, 0 extra passes)
   */
  private buildSkypieaShandoraStage(): void {
    const vineMat = new THREE.MeshToonMaterial({
      color: 0x16a34a,
      gradientMap: this.assets.toonGradient3,
    });
    const gold24kMat = new THREE.MeshStandardMaterial({
      color: 0xfacc15,
      emissive: new THREE.Color(0xb45309),
      emissiveIntensity: 0.28,
      roughness: 0.22,
      metalness: 0.84,
    });
    const skyCloudMat = new THREE.MeshToonMaterial({
      color: 0xffffff,
      gradientMap: this.assets.toonGradient3,
    });
    const arkWoodMat = new THREE.MeshStandardMaterial({
      color: 0x92400e,
      roughness: 0.68,
      metalness: 0.16,
    });

    // 1. Coiling Emerald Giant Jack Beanstalk spiraling into the heavens
    const spiralPts: THREE.Vector3[] = [];
    for (let i = 0; i <= 24; i++) {
      const t = i / 24;
      const ang = t * Math.PI * 5.5;
      const rad = 3.8 * (1 - t * 0.35);
      spiralPts.push(
        new THREE.Vector3(
          -14 + Math.cos(ang) * rad,
          -6 + t * 66,
          -52 + Math.sin(ang) * rad
        )
      );
    }
    const beanCurve = new THREE.CatmullRomCurve3(spiralPts);
    const beanGeo = new THREE.TubeGeometry(beanCurve, 44, 2.35, 8, false);
    const giantJack = new THREE.Mesh(beanGeo, vineMat);
    this.skypieaVistaGroup.add(giantJack);
    this.registerPrimitiveLandmark('skypiea_shandora', giantJack);

    const leafGeo = new THREE.SphereGeometry(1, 8, 6);
    const leavesInst = new THREE.InstancedMesh(leafGeo, vineMat, 10);
    const dummy = new THREE.Object3D();
    for (let l = 0; l < 10; l++) {
      const u = 0.12 + (l / 10) * 0.78;
      const pt = beanCurve.getPointAt(u);
      const a = l * 2.2;
      dummy.position.set(pt.x + Math.cos(a) * 3.6, pt.y, pt.z + Math.sin(a) * 3.6);
      dummy.rotation.set(0.25, -a, 0.3);
      dummy.scale.set(4.4, 0.55, 2.3);
      dummy.updateMatrix();
      leavesInst.setMatrixAt(l, dummy.matrix);
    }
    leavesInst.instanceMatrix.needsUpdate = true;
    leavesInst.computeBoundingSphere();
    this.skypieaVistaGroup.add(leavesInst);
    this.registerPrimitiveLandmark('skypiea_shandora', leavesInst);

    // 2. Legendary Golden Belfry Bell of Shandora gleaming near the summit of Giant Jack!
    const belfryGroup = new THREE.Group();
    belfryGroup.position.set(-13.5, 45, -50);
    const bellBodyGeo = new THREE.CylinderGeometry(2.3, 4.4, 6.8, 16);
    const bellCrownGeo = new THREE.SphereGeometry(2.35, 14, 10);
    const bellHaloGeo = new THREE.RingGeometry(5.2, 8.8, 36);
    const bellBody = new THREE.Mesh(bellBodyGeo, gold24kMat);
    const bellCrown = new THREE.Mesh(bellCrownGeo, gold24kMat);
    bellCrown.position.y = 3.4;
    const bellHaloMat = new THREE.MeshBasicMaterial({
      color: 0xfef08a,
      transparent: true,
      opacity: 0.55,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    this.extraDisposables.push(bellHaloMat);
    this.skypieaBellHalo = new THREE.Mesh(bellHaloGeo, bellHaloMat);
    belfryGroup.add(bellBody, bellCrown, this.skypieaBellHalo);
    this.skypieaVistaGroup.add(belfryGroup);
    this.registerPrimitiveLandmark('skypiea_shandora', belfryGroup);

    // 3. Stepped 24K Gold Shandora Pyramid Ruins & Winged Totem Obelisks
    const pyramidGroup = new THREE.Group();
    pyramidGroup.position.set(14.5, -2.6, -44);
    const stepGeos: THREE.BufferGeometry[] = [];
    for (let s = 0; s < 4; s++) {
      const w = 24 - s * 5.0;
      const g = new THREE.BoxGeometry(w, 4.2, w);
      stepGeos.push(g);
      const tier = new THREE.Mesh(g, gold24kMat);
      tier.position.y = 2.1 + s * 4.2;
      pyramidGroup.add(tier);
    }
    const stairGeo = new THREE.BoxGeometry(5.4, 18.5, 3.2);
    const stairRamp = new THREE.Mesh(stairGeo, gold24kMat);
    stairRamp.position.set(0, 7.6, 9.2);
    stairRamp.rotation.x = -0.56;
    pyramidGroup.add(stairRamp);
    this.skypieaVistaGroup.add(pyramidGroup);
    this.registerPrimitiveLandmark('skypiea_shandora', pyramidGroup);

    const obeliskGeo = new THREE.BoxGeometry(1.8, 8.2, 1.8);
    const obelisksInst = new THREE.InstancedMesh(obeliskGeo, gold24kMat, 6);
    for (let o = 0; o < 6; o++) {
      const a = -Math.PI * 0.5 + (o / 5 - 0.5) * Math.PI * 1.44;
      const r = ARENA_RADIUS + 1.8;
      dummy.position.set(Math.cos(a) * r, 3.2, Math.sin(a) * r);
      dummy.rotation.set(0, -a, 0);
      dummy.scale.setScalar(1);
      dummy.updateMatrix();
      obelisksInst.setMatrixAt(o, dummy.matrix);
    }
    obelisksInst.instanceMatrix.needsUpdate = true;
    obelisksInst.computeBoundingSphere();
    this.skypieaVistaGroup.add(obelisksInst);
    this.registerPrimitiveLandmark('skypiea_shandora', obelisksInst);

    // 4. Enel's Ark Maxim Airship floating in the upper sky
    this.skypieaMaximGroup.position.set(18, 33, -54);
    const maximHullGeo = new THREE.CylinderGeometry(3.4, 1.8, 16, 10);
    maximHullGeo.rotateX(Math.PI / 2);
    const maximFaceGeo = new THREE.CircleGeometry(3.2, 16);
    const paddleGeo = new THREE.BoxGeometry(0.45, 5.8, 1.8);
    const maximHull = new THREE.Mesh(maximHullGeo, arkWoodMat);
    maximHull.scale.set(1.15, 0.72, 1);
    const maximGoldProw = new THREE.Mesh(maximFaceGeo, gold24kMat);
    maximGoldProw.position.set(0, 0.6, 8.1);
    this.skypieaMaximGroup.add(maximHull, maximGoldProw);

    this.skypieaMaximPaddles = [];
    for (const side of [-1, 1]) {
      const paddle = new THREE.Mesh(paddleGeo, gold24kMat);
      paddle.position.set(side * 4.4, 0.2, 0);
      this.skypieaMaximGroup.add(paddle);
      this.skypieaMaximPaddles.push(paddle);
    }
    this.skypieaVistaGroup.add(this.skypieaMaximGroup);

    // 5. Ring of Fluffy White Skypiea Island Clouds cradling the Battle Island
    const islandCloudInst = new THREE.InstancedMesh(leafGeo, skyCloudMat, 18);
    for (let c = 0; c < 18; c++) {
      const a = (c / 18) * Math.PI * 2;
      const r = ARENA_RADIUS + 3.4 + (c % 2) * 2.2;
      dummy.position.set(Math.cos(a) * r, -1.5 + (c % 3) * 0.45, Math.sin(a) * r);
      dummy.rotation.set(0, a, 0);
      const s = 3.8 + (c % 3) * 1.2;
      dummy.scale.set(s * 1.35, s * 0.62, s);
      dummy.updateMatrix();
      islandCloudInst.setMatrixAt(c, dummy.matrix);
    }
    islandCloudInst.instanceMatrix.needsUpdate = true;
    islandCloudInst.computeBoundingSphere();
    this.skypieaVistaGroup.add(islandCloudInst);
    this.registerPrimitiveLandmark('skypiea_shandora', islandCloudInst);

    this.extraDisposables.push(
      vineMat,
      gold24kMat,
      skyCloudMat,
      arkWoodMat,
      beanGeo,
      leafGeo,
      bellBodyGeo,
      bellCrownGeo,
      bellHaloGeo,
      ...stepGeos,
      stairGeo,
      obeliskGeo,
      maximHullGeo,
      maximFaceGeo,
      paddleGeo
    );
  }

  /**
   * Stage 10: Impel Down — Subterranean Obsidian Fortress Walls, Colossal Diagonal Sea-Prism Iron Chains,
   * Boiling Blood / Lava Cauldrons & Spike Pillars! (~17 meshes via InstancedMesh, 0 extra passes)
   */
  private buildImpelDownStage(): void {
    const obsidianMat = new THREE.MeshStandardMaterial({
      color: 0x1e1b24,
      bumpMap: this.assets.stoneBump,
      bumpScale: 0.2,
      roughness: 0.82,
      metalness: 0.24,
    });
    const seaPrismIronMat = new THREE.MeshStandardMaterial({
      color: 0x334155,
      roughness: 0.36,
      metalness: 0.84,
      emissive: new THREE.Color(0x0f172a),
      emissiveIntensity: 0.25,
    });
    const lavaGlowMat = new THREE.MeshBasicMaterial({
      color: 0xf97316,
      transparent: true,
      opacity: 0.9,
    });

    // Procedural Barred Hellfire Cell Facade Texture
    const cellCanvas = document.createElement('canvas');
    cellCanvas.width = 512;
    cellCanvas.height = 256;
    const cCtx = cellCanvas.getContext('2d')!;
    cCtx.fillStyle = '#450a0a';
    cCtx.fillRect(0, 0, 512, 256);
    const glow = cCtx.createLinearGradient(0, 256, 0, 40);
    glow.addColorStop(0, '#f97316');
    glow.addColorStop(0.6, '#b91c1c');
    glow.addColorStop(1, '#1c1917');
    cCtx.fillStyle = glow;
    cCtx.fillRect(16, 48, 480, 196);
    cCtx.fillStyle = '#0f172a';
    for (let x = 24; x < 500; x += 28) {
      cCtx.fillRect(x, 48, 10, 196);
    }
    cCtx.fillStyle = '#fde047';
    cCtx.font = '900 36px Impact, Arial Black, sans-serif';
    cCtx.textAlign = 'center';
    cCtx.fillText('IMPEL DOWN · LV.4 BLAZING HELL', 256, 36);
    const cellTex = new THREE.CanvasTexture(cellCanvas);
    cellTex.colorSpace = THREE.SRGBColorSpace;
    const cellFacadeMat = new THREE.MeshBasicMaterial({ map: cellTex });

    // 1. Central Warden Fortress Keep & Perimeter Subterranean Guard Bastions
    const keepGroup = new THREE.Group();
    keepGroup.position.set(0, -2.6, -42);
    const keepBaseGeo = new THREE.BoxGeometry(30, 18, 9.5);
    const keepTowerGeo = new THREE.CylinderGeometry(7.2, 8.8, 28, 8);
    const cellPlaneGeo = new THREE.PlaneGeometry(24, 10.5);
    const hornGeo = new THREE.ConeGeometry(2.2, 11, 6);

    const keepBase = new THREE.Mesh(keepBaseGeo, obsidianMat);
    keepBase.position.y = 9;
    const keepTower = new THREE.Mesh(keepTowerGeo, obsidianMat);
    keepTower.position.set(0, 16, -1.5);
    const cellGate = new THREE.Mesh(cellPlaneGeo, cellFacadeMat);
    cellGate.position.set(0, 8.5, 4.82);
    keepGroup.add(keepBase, keepTower, cellGate);

    for (const side of [-1, 1]) {
      const horn = new THREE.Mesh(hornGeo, obsidianMat);
      horn.position.set(side * 8.5, 29, -1.0);
      horn.rotation.z = -side * 0.42;
      keepGroup.add(horn);
    }
    this.impelDownVistaGroup.add(keepGroup);
    this.registerPrimitiveLandmark('impel_down', keepGroup);

    const bastionGeo = new THREE.CylinderGeometry(4.2, 5.2, 26, 8);
    const bastionsInst = new THREE.InstancedMesh(bastionGeo, obsidianMat, 7);
    const dummy = new THREE.Object3D();
    for (let b = 0; b < 7; b++) {
      const a = -Math.PI * 0.5 + (b / 6 - 0.5) * Math.PI * 1.5;
      const r = 41;
      dummy.position.set(Math.cos(a) * r, 9.5, Math.sin(a) * r);
      dummy.rotation.set(0, -a, 0);
      dummy.scale.setScalar(1);
      dummy.updateMatrix();
      bastionsInst.setMatrixAt(b, dummy.matrix);
    }
    bastionsInst.instanceMatrix.needsUpdate = true;
    bastionsInst.computeBoundingSphere();
    this.impelDownVistaGroup.add(bastionsInst);
    this.registerPrimitiveLandmark('impel_down', bastionsInst);

    // 2. Colossal Sea-Prism Iron Chains stretching diagonally overhead (40 links in 1 InstancedMesh!)
    const chainLinkGeo = new THREE.TorusGeometry(1.35, 0.38, 6, 12);
    const chainsInst = new THREE.InstancedMesh(chainLinkGeo, seaPrismIronMat, 40);
    const chainAnchors = [
      { start: new THREE.Vector3(-38, 28, 12), end: new THREE.Vector3(-6, 20, -40) },
      { start: new THREE.Vector3(38, 28, 12), end: new THREE.Vector3(6, 20, -40) },
      { start: new THREE.Vector3(-42, 24, -18), end: new THREE.Vector3(14, 26, -38) },
      { start: new THREE.Vector3(42, 24, -18), end: new THREE.Vector3(-14, 26, -38) },
    ];
    let linkIdx = 0;
    const dirVec = new THREE.Vector3();
    for (const span of chainAnchors) {
      dirVec.subVectors(span.end, span.start).normalize();
      for (let k = 0; k < 10; k++) {
        const u = (k + 0.5) / 10;
        dummy.position.lerpVectors(span.start, span.end, u);
        dummy.position.y -= Math.sin(u * Math.PI) * 3.2; // Natural heavy iron catenary sag!
        dummy.lookAt(span.end);
        dummy.rotateZ(k % 2 === 0 ? 0 : Math.PI / 2);
        dummy.scale.set(1.35, 0.88, 1);
        dummy.updateMatrix();
        chainsInst.setMatrixAt(linkIdx++, dummy.matrix);
      }
    }
    chainsInst.instanceMatrix.needsUpdate = true;
    chainsInst.computeBoundingSphere();
    this.impelDownVistaGroup.add(chainsInst);
    this.registerPrimitiveLandmark('impel_down', chainsInst);

    // 3. Boiling Blood / Lava Cauldrons & Iron Spike Pillars around perimeter
    const cauldronGeo = new THREE.CylinderGeometry(2.3, 1.5, 2.2, 10);
    const lavaDiscGeo = new THREE.CircleGeometry(2.05, 14);
    lavaDiscGeo.rotateX(-Math.PI / 2);
    const spikeGeo = new THREE.ConeGeometry(0.95, 6.2, 6);

    const cauldronsInst = new THREE.InstancedMesh(cauldronGeo, seaPrismIronMat, 6);
    const spikesInst = new THREE.InstancedMesh(spikeGeo, obsidianMat, 6);
    this.impelLavaDiscs = [];
    for (let i = 0; i < 6; i++) {
      const a = -Math.PI * 0.5 + (i / 5 - 0.5) * Math.PI * 1.44;
      const r = ARENA_RADIUS + 2.8;
      const x = Math.cos(a) * r;
      const z = Math.sin(a) * r;
      dummy.position.set(x, 0.2, z);
      dummy.rotation.set(0, -a, 0);
      dummy.scale.setScalar(1);
      dummy.updateMatrix();
      cauldronsInst.setMatrixAt(i, dummy.matrix);

      const lavaDisc = new THREE.Mesh(lavaDiscGeo, lavaGlowMat);
      lavaDisc.position.set(x, 1.32, z);
      this.impelDownVistaGroup.add(lavaDisc);
      this.impelLavaDiscs.push(lavaDisc);
      this.registerPrimitiveLandmark('impel_down', lavaDisc);

      const sa = a + 0.18;
      dummy.position.set(Math.cos(sa) * (r + 1.8), 2.1, Math.sin(sa) * (r + 1.8));
      dummy.rotation.set(0, -sa, (i % 2 === 0 ? 1 : -1) * 0.22);
      dummy.updateMatrix();
      spikesInst.setMatrixAt(i, dummy.matrix);
    }
    cauldronsInst.instanceMatrix.needsUpdate = true;
    spikesInst.instanceMatrix.needsUpdate = true;
    cauldronsInst.computeBoundingSphere();
    spikesInst.computeBoundingSphere();
    this.impelDownVistaGroup.add(cauldronsInst, spikesInst);
    this.registerPrimitiveLandmark('impel_down', cauldronsInst, spikesInst);

    const furnaceRingGeo = new THREE.TorusGeometry(22, 0.55, 8, 40);
    furnaceRingGeo.rotateX(Math.PI / 2);
    this.impelFurnaceRing = new THREE.Mesh(furnaceRingGeo, lavaGlowMat);
    this.impelFurnaceRing.position.set(0, 31, -18);
    this.impelDownVistaGroup.add(this.impelFurnaceRing);

    this.extraDisposables.push(
      obsidianMat,
      seaPrismIronMat,
      lavaGlowMat,
      cellTex,
      cellFacadeMat,
      keepBaseGeo,
      keepTowerGeo,
      cellPlaneGeo,
      hornGeo,
      bastionGeo,
      chainLinkGeo,
      cauldronGeo,
      lavaDiscGeo,
      spikeGeo,
      furnaceRingGeo
    );
  }

  /**
   * Stage 11: Whole Cake Mirror World — 9 Giant Floating Ornate Gold-Framed Brulee Mirrors,
   * Shattered Rose-Marble Palace Columns & Katakuri Mochi-Dough Archways! (~29 meshes, 0 extra passes)
   */
  private buildWholeCakeMirrorWorldStage(): void {
    const ornateGoldMat = new THREE.MeshStandardMaterial({
      color: 0xfbbf24,
      emissive: new THREE.Color(0x92400e),
      emissiveIntensity: 0.24,
      roughness: 0.24,
      metalness: 0.85,
    });
    const roseMarbleMat = new THREE.MeshStandardMaterial({
      color: 0xfbcfe8,
      bumpMap: this.assets.stoneBump,
      bumpScale: 0.1,
      roughness: 0.45,
      metalness: 0.08,
    });
    const mochiDoughMat = new THREE.MeshToonMaterial({
      color: 0xfef3c7,
      gradientMap: this.assets.toonGradient3,
    });

    // Procedural Iridescent Brulee Mirror Glass Texture (diagonal specular sheen + portal glow)
    const mCanvas = document.createElement('canvas');
    mCanvas.width = 256;
    mCanvas.height = 256;
    const mCtx = mCanvas.getContext('2d')!;
    const mGrad = mCtx.createLinearGradient(0, 0, 256, 256);
    mGrad.addColorStop(0, '#a5f3fc');
    mGrad.addColorStop(0.45, '#f5d0fe');
    mGrad.addColorStop(0.75, '#c084fc');
    mGrad.addColorStop(1, '#38bdf8');
    mCtx.fillStyle = mGrad;
    mCtx.fillRect(0, 0, 256, 256);
    mCtx.fillStyle = 'rgba(255,255,255,0.68)';
    mCtx.beginPath();
    mCtx.moveTo(28, 256);
    mCtx.lineTo(96, 256);
    mCtx.lineTo(228, 0);
    mCtx.lineTo(160, 0);
    mCtx.closePath();
    mCtx.fill();
    const mirrorTex = new THREE.CanvasTexture(mCanvas);
    mirrorTex.colorSpace = THREE.SRGBColorSpace;
    const mirrorGlassMat = new THREE.MeshBasicMaterial({
      map: mirrorTex,
      side: THREE.DoubleSide,
    });

    // 1. 9 Giant Floating Ornate Gold-Framed Brulee Mirrors tilted around the perimeter (SW -> N -> SE)
    const frameGeo = new THREE.TorusGeometry(4.2, 0.48, 8, 28);
    const glassGeo = new THREE.CircleGeometry(4.05, 28);
    const crownJewelGeo = new THREE.OctahedronGeometry(0.95, 0);
    this.mirrorWorldActors = [];

    for (let i = 0; i < 9; i++) {
      const a = -Math.PI * 0.5 + (i / 8 - 0.5) * Math.PI * 1.54;
      const dist = i === 4 ? 36 : 31 + (i % 3) * 4.5;
      const baseY = i === 4 ? 13.5 : 7.5 + (i % 3) * 3.8;
      const mGroup = new THREE.Group();

      const frame = new THREE.Mesh(frameGeo, ornateGoldMat);
      frame.scale.set(0.78, 1.28, 1);
      const glass = new THREE.Mesh(glassGeo, mirrorGlassMat);
      glass.scale.set(0.78, 1.28, 1);
      const crown = new THREE.Mesh(crownJewelGeo, ornateGoldMat);
      crown.position.y = 5.95;

      mGroup.add(frame, glass, crown);
      mGroup.position.set(Math.cos(a) * dist, baseY, Math.sin(a) * dist);
      mGroup.lookAt(0, 4.5, 0);
      const baseRotX = i === 4 ? 0.08 : ((i % 3) - 1) * 0.18;
      const baseRotZ = i === 4 ? 0 : (i % 2 === 0 ? 1 : -1) * 0.22;
      mGroup.rotation.x += baseRotX;
      mGroup.rotation.z += baseRotZ;

      const s = i === 4 ? 1.55 : 1.0 + (i % 2) * 0.22;
      mGroup.scale.setScalar(s);
      this.mirrorWorldVistaGroup.add(mGroup);
      this.mirrorWorldActors.push({
        root: mGroup,
        baseY,
        baseRotX: mGroup.rotation.x,
        baseRotZ: mGroup.rotation.z,
        phase: i * 0.95,
      });
    }

    // 2. Shattered Rose-Marble Palace Columns around the arena edge
    const colGeo = new THREE.CylinderGeometry(1.15, 1.35, 11.5, 10);
    const colsInst = new THREE.InstancedMesh(colGeo, roseMarbleMat, 8);
    const dummy = new THREE.Object3D();
    for (let c = 0; c < 8; c++) {
      const a = -Math.PI * 0.5 + (c / 7 - 0.5) * Math.PI * 1.48;
      const r = ARENA_RADIUS + 2.5;
      dummy.position.set(Math.cos(a) * r, 3.2 - (c % 2) * 1.4, Math.sin(a) * r);
      dummy.rotation.set(
        ((c % 3) - 1) * 0.16,
        -a,
        (c % 2 === 0 ? 1 : -1) * 0.24
      );
      dummy.scale.set(1, 0.72 + (c % 3) * 0.22, 1);
      dummy.updateMatrix();
      colsInst.setMatrixAt(c, dummy.matrix);
    }
    colsInst.instanceMatrix.needsUpdate = true;
    colsInst.computeBoundingSphere();
    this.mirrorWorldVistaGroup.add(colsInst);
    this.registerPrimitiveLandmark('whole_cake_mirror', colsInst);

    // 3. Katakuri Awakened Mochi-Dough Archways & Muso Donuts
    const mochiArchGeo = new THREE.TorusGeometry(7.8, 1.35, 8, 22, Math.PI);
    for (const mCfg of [
      { x: -16, z: -32, rotY: 0.42 },
      { x: 16, z: -32, rotY: -0.42 },
      { x: 0, z: -38, rotY: 0 },
    ]) {
      const arch = new THREE.Mesh(mochiArchGeo, mochiDoughMat);
      arch.position.set(mCfg.x, -1.2, mCfg.z);
      arch.rotation.y = mCfg.rotY;
      this.mirrorWorldVistaGroup.add(arch);
      this.registerPrimitiveLandmark('whole_cake_mirror', arch);
    }

    this.extraDisposables.push(
      ornateGoldMat,
      roseMarbleMat,
      mochiDoughMat,
      mirrorTex,
      mirrorGlassMat,
      frameGeo,
      glassGeo,
      crownJewelGeo,
      colGeo,
      mochiArchGeo
    );
  }

  public setStage(
    stage: StageId,
    scene: THREE.Scene,
    sunLight: THREE.DirectionalLight,
    hemiLight: THREE.HemisphereLight,
    rimLight: THREE.DirectionalLight
  ): void {
    this.ensureStageBuilt(stage);
    const stageKey = stage as string;
    this.currentStage = stage;
    this.pirateVistaGroup.visible = stageKey === 'grandline';
    this.onigashimaSkullGroup.visible = stageKey === 'onigashima';
    this.timesSquareVistaGroup.visible = stageKey === 'shibuya_neo';
    this.marinefordVistaGroup.visible = stageKey === 'marineford';
    this.dressrosaColosseumGroup.visible = stageKey === 'dressrosa';
    this.eniesLobbyVistaGroup.visible = stageKey === 'enies_lobby';
    this.eggheadVistaGroup.visible = stageKey === 'egghead_island';
    this.elbafVistaGroup.visible = stageKey === 'elbaf_yggdrasil';
    this.skypieaVistaGroup.visible = stageKey === 'skypiea_shandora';
    this.impelDownVistaGroup.visible = stageKey === 'impel_down';
    this.mirrorWorldVistaGroup.visible = stageKey === 'whole_cake_mirror';

    this.drawFloorEmblem(stageKey);
    this.animeEnhancer.applyStage(stage);
    this.syncPrimitiveFallbackVisibility(stage);

    // Swap hand-inked painterly anime floor texture cleanly with pure white multiplier & matte cel finish
    this.topDeckMat.map = this.animeEnhancer.getAnimeFloorTexture(stage);
    this.topDeckMat.color.setHex(0xffffff);
    this.topDeckMat.roughness = 0.88;
    this.topDeckMat.metalness = 0.04;
    this.topDeckMat.needsUpdate = true;
    this.floorEmblemMat.opacity = 0.24;

    if (stageKey === 'shibuya_neo') {
      this.dangerRingMat.color.setHex(0x38bdf8);
      this.floorEmblemMat.color.setHex(0x38bdf8);
      this.stageEmberMat?.color.setHex(0x38bdf8);
    } else if (stageKey === 'marineford') {
      this.dangerRingMat.color.setHex(0xf97316);
      this.floorEmblemMat.color.setHex(0xfbbf24);
      this.stageEmberMat?.color.setHex(0xbae6fd);
    } else if (stageKey === 'onigashima') {
      this.dangerRingMat.color.setHex(0xa855f7);
      this.floorEmblemMat.color.setHex(0xc084fc);
      this.stageEmberMat?.color.setHex(0xe879f9);
    } else if (stageKey === 'dressrosa') {
      this.dangerRingMat.color.setHex(0xf59e0b);
      this.floorEmblemMat.color.setHex(0xf59e0b);
      this.stageEmberMat?.color.setHex(0xfde047);
    } else if (stageKey === 'enies_lobby') {
      this.dangerRingMat.color.setHex(0x0284c7);
      this.floorEmblemMat.color.setHex(0xffffff);
      this.stageEmberMat?.color.setHex(0xe0f2fe);
    } else if (stageKey === 'egghead_island') {
      this.dangerRingMat.color.setHex(0xf43f5e);
      this.floorEmblemMat.color.setHex(0x22d3ee);
      this.stageEmberMat?.color.setHex(0x22d3ee);
    } else if (stageKey === 'elbaf_yggdrasil') {
      this.dangerRingMat.color.setHex(0xf59e0b);
      this.floorEmblemMat.color.setHex(0xffffff);
      this.stageEmberMat?.color.setHex(0xfde047);
    } else if (stageKey === 'skypiea_shandora') {
      this.dangerRingMat.color.setHex(0xfacc15);
      this.floorEmblemMat.color.setHex(0xffffff);
      this.stageEmberMat?.color.setHex(0xfef9c3);
    } else if (stageKey === 'impel_down') {
      this.dangerRingMat.color.setHex(0xef4444);
      this.floorEmblemMat.color.setHex(0xf97316);
      this.stageEmberMat?.color.setHex(0xf97316);
    } else if (stageKey === 'whole_cake_mirror') {
      this.dangerRingMat.color.setHex(0xec4899);
      this.floorEmblemMat.color.setHex(0xffffff);
      this.stageEmberMat?.color.setHex(0xf5d0fe);
    } else {
      this.dangerRingMat.color.setHex(0xff5a2a);
      this.floorEmblemMat.color.setHex(0x2dd4bf);
      this.stageEmberMat?.color.setHex(0x67e8f9);
    }

    const allPropsIntact = this.props.length === 0 || this.props.every((p) => p.intact);
    if (allPropsIntact && (this.lastPropsStage !== stage || this.props.length === 0)) {
      this.spawnProps();
    }

    this.applyWeather(this.currentWeather, scene, sunLight, hemiLight, rimLight);
  }

  private buildStormRain(): void {
    const dropCount = 420;
    const positions = new Float32Array(dropCount * 3);
    for (let i = 0; i < dropCount; i++) {
      positions[i * 3] = (Math.random() - 0.5) * 64;
      positions[i * 3 + 1] = Math.random() * 32;
      positions[i * 3 + 2] = (Math.random() - 0.5) * 64;
    }
    this.rainGeo = new THREE.BufferGeometry();
    this.rainGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    this.rainMat = shapePoints(new THREE.PointsMaterial({
      color: 0xbae6fd,
      size: 0.95,
      transparent: true,
      opacity: 0.6,
      depthWrite: false,
    }), 'rain');
    this.rainPoints = new THREE.Points(this.rainGeo, this.rainMat);
    this.rainPoints.visible = false;
    this.rainPoints.frustumCulled = false;
    this.group.add(this.rainPoints);
  }

  private buildGroundCrackPool(): void {
    for (let i = 0; i < 12; i++) {
      const mat = new THREE.MeshBasicMaterial({
        map: this.assets.craterCrack,
        color: 0xffffff,
        transparent: true,
        opacity: 0,
        depthWrite: false,
        polygonOffset: true,
        polygonOffsetFactor: -2,
        polygonOffsetUnits: -2,
      });
      const mesh = new THREE.Mesh(this.sharedCrackGeo, mat);
      mesh.visible = false;
      mesh.position.y = 0.032;
      mesh.renderOrder = 2;
      this.group.add(mesh);
      this.groundCracks.push({
        mesh,
        mat,
        active: false,
        age: 0,
        maxAge: 14,
      });
    }
  }

  /**
   * Spawns a radial fractured stone crater decal (`nứt sàn`) on heavy slams & Ultimates!
   */
  public spawnGroundCrack(worldPos: THREE.Vector3, radiusScale = 4.2, glowHex = 0xf59e0b): void {
    if (Math.hypot(worldPos.x, worldPos.z) > getActiveArenaRadius() - 1.2) return;
    const slot = this.groundCracks[this.nextCrackIdx];
    this.nextCrackIdx = (this.nextCrackIdx + 1) % this.groundCracks.length;

    slot.active = true;
    slot.age = 0;
    slot.maxAge = 15;
    slot.mesh.visible = true;
    slot.mesh.position.set(worldPos.x, 0.032 + (this.nextCrackIdx % 4) * 0.002, worldPos.z);
    slot.mesh.rotation.y = Math.random() * Math.PI * 2;
    slot.mesh.scale.setScalar(radiusScale);
    slot.mat.color.setHex(glowHex).lerp(_whiteColor, 0.55);
    slot.mat.opacity = 0.95;
  }

  public clearGroundCracks(): void {
    for (const c of this.groundCracks) {
      c.active = false;
      c.mesh.visible = false;
    }
  }

  public applyQuality(quality: GraphicsQuality): void {
    this.currentQuality = quality;
    this.oceanMesh.visible = true;
    if (this.grassInstanced) {
      this.grassInstanced.visible = quality !== 'low';
    }
  }

  public applyWeather(
    weather: WeatherId,
    scene: THREE.Scene,
    sunLight: THREE.DirectionalLight,
    hemiLight: THREE.HemisphereLight,
    rimLight: THREE.DirectionalLight
  ): void {
    this.currentWeather = weather;
    const skyUniforms = this.sky.material.uniforms;

    // Reset baseline ocean material properties before stage overrides (e.g. Skypiea Cloud Sea / Impel Down Lava)
    this.oceanMat.roughness = 0.28;
    this.oceanMat.metalness = 0.14;
    this.oceanMat.emissiveIntensity = 0.36;
    this.foamMat.color.setHex(0xe0f7ff);

    if (weather === 'sunset') {
      const phi = THREE.MathUtils.degToRad(90 - 19);
      const theta = THREE.MathUtils.degToRad(148);
      _sunVec.setFromSphericalCoords(1, phi, theta);
      skyUniforms['turbidity'].value = 6.2;
      skyUniforms['rayleigh'].value = 2.4;
      skyUniforms['mieCoefficient'].value = 0.005;
      skyUniforms['sunPosition'].value.copy(_sunVec);

      this.oceanMat.color.setHex(0x0b6fa4);
      this.oceanMat.emissive.setHex(0x083358);
      this.oceanUniforms.uCrestColor.value.setHex(0x7dd3fc);
      this.cloudMat.color.setHex(0xffedd5);
      this.moonGroup.visible = false;
      this.rainPoints.visible = false;

      sunLight.color.setHex(0xffe0b5);
      sunLight.intensity = 1.62;
      sunLight.position.set(24, 26, 14);
      hemiLight.color.setHex(0x93c5fd);
      hemiLight.groundColor.setHex(0x2d1e17);
      hemiLight.intensity = 0.52;
      rimLight.color.setHex(0xfb923c);
      rimLight.intensity = 0.95;

      scene.background = new THREE.Color(0xc97b58);
      scene.fog = new THREE.FogExp2(0xc47858, 0.0019);
    } else if (weather === 'storm') {
      const phi = THREE.MathUtils.degToRad(90 - 38);
      const theta = THREE.MathUtils.degToRad(160);
      _sunVec.setFromSphericalCoords(1, phi, theta);
      skyUniforms['turbidity'].value = 14;
      skyUniforms['rayleigh'].value = 1.2;
      skyUniforms['mieCoefficient'].value = 0.02;
      skyUniforms['sunPosition'].value.copy(_sunVec);

      this.oceanMat.color.setHex(0x074973);
      this.oceanMat.emissive.setHex(0x082438);
      this.oceanUniforms.uCrestColor.value.setHex(0x93c5fd);
      this.cloudMat.color.setHex(0x64748b);
      this.moonGroup.visible = false;
      this.rainPoints.visible = true;
      this.lightningTimer = 3.2;

      sunLight.color.setHex(0xcbd5e1);
      sunLight.intensity = 1.32;
      sunLight.position.set(20, 28, 12);
      hemiLight.color.setHex(0x64748b);
      hemiLight.groundColor.setHex(0x1e293b);
      hemiLight.intensity = 0.52;
      rimLight.color.setHex(0x38bdf8);
      rimLight.intensity = 1.05;

      scene.background = new THREE.Color(0x1e293b);
      scene.fog = new THREE.FogExp2(0x243247, 0.0036);
    } else {
      // Moonlight ('moonlight' — Wano Onigashima Night Raid vibe)
      const phi = THREE.MathUtils.degToRad(90 + 6);
      const theta = THREE.MathUtils.degToRad(155);
      _sunVec.setFromSphericalCoords(1, phi, theta);
      skyUniforms['turbidity'].value = 3.5;
      skyUniforms['rayleigh'].value = 0.65;
      skyUniforms['mieCoefficient'].value = 0.003;
      skyUniforms['sunPosition'].value.copy(_sunVec);

      this.oceanMat.color.setHex(0x063b63);
      this.oceanMat.emissive.setHex(0x061b33);
      this.oceanUniforms.uCrestColor.value.setHex(0x7dd3fc);
      this.cloudMat.color.setHex(0x93c5fd);
      this.moonGroup.visible = true;
      this.rainPoints.visible = false;

      sunLight.color.setHex(0xdbeafe);
      sunLight.intensity = 1.55;
      sunLight.position.set(-18, 28, 20);
      hemiLight.color.setHex(0x7dd3fc);
      hemiLight.groundColor.setHex(0x292524);
      hemiLight.intensity = 0.78;
      rimLight.color.setHex(0x60a5fa);
      rimLight.intensity = 0.88;

      scene.background = new THREE.Color(0x0f1b33);
      scene.fog = new THREE.FogExp2(0x132342, 0.0029);
    }

    const skyU = this.animeSkyMat.uniforms;
    const stageKey = this.currentStage as string;
    this.sky.visible = false;
    this.animeSkyDome.visible = true;

    if (stageKey === 'shibuya_neo') {
      // Neo-Tokyo Electric Cyberpunk Night Skyline
      skyU.uTopColor.value.setHex(0x030712);
      skyU.uMidColor.value.setHex(0x0f172a);
      skyU.uHorizonColor.value.setHex(0x0e7490);
      skyU.uGlowColor.value.setHex(0x22d3ee);
      skyU.uGlowDir.value.set(0.25, 0.28, -0.92).normalize();
      skyU.uCloudTint.value.setHex(0x312e81);
      skyU.uCloudOpacity.value = 0.36;
      skyU.uStarIntensity.value = 0.92;
      this.oceanMat.color.setHex(0x081a30);
      this.oceanMat.emissive.setHex(0x061326);
      this.oceanUniforms.uCrestColor.value.setHex(0x38bdf8);
      this.cloudMat.color.setHex(0x334155);
      this.moonGroup.position.set(-42, 54, -130);
      this.moonGroup.lookAt(0, 4, 0);
      this.moonGroup.updateMatrix();
      this.moonGroup.updateMatrixWorld(true);
      this.moonGroup.visible = true;
      sunLight.color.setHex(0xcffafe);
      sunLight.intensity = 1.62;
      hemiLight.color.setHex(0x38bdf8);
      hemiLight.groundColor.setHex(0x1e1b4b);
      hemiLight.intensity = 0.72;
      rimLight.color.setHex(0xe879f9);
      rimLight.intensity = 1.45;
      scene.background = new THREE.Color(0x060b19);
      scene.fog = new THREE.FogExp2(0x0a162b, 0.0014);
    } else if (stageKey === 'onigashima') {
      // Wano Onigashima Rooftop Full-Moon Night Raid (Episode 1015 Indigo-Crimson Anime Palette!)
      skyU.uTopColor.value.setHex(0x060414);
      skyU.uMidColor.value.setHex(0x1f0e40);
      skyU.uHorizonColor.value.setHex(0x881337);
      skyU.uGlowColor.value.setHex(0xfde68a);
      skyU.uGlowDir.value.set(0.0, 0.36, -0.93).normalize();
      skyU.uCloudTint.value.setHex(0x581c87);
      skyU.uCloudOpacity.value = 0.45;
      skyU.uStarIntensity.value = 0.95;
      this.oceanMat.color.setHex(0x130e2e);
      this.oceanMat.emissive.setHex(0x0b0720);
      this.oceanUniforms.uCrestColor.value.setHex(0xc084fc);
      this.cloudMat.color.setHex(0x581c87);
      this.moonGroup.position.set(0, 34, -124);
      this.moonGroup.lookAt(0, 4, 0);
      this.moonGroup.updateMatrix();
      this.moonGroup.updateMatrixWorld(true);
      this.moonGroup.visible = true;
      sunLight.color.setHex(0xf3e8ff);
      sunLight.intensity = 1.72;
      hemiLight.color.setHex(0xa855f7);
      hemiLight.groundColor.setHex(0x1e142e);
      hemiLight.intensity = 0.76;
      rimLight.color.setHex(0xf43f5e);
      rimLight.intensity = 1.48;
      scene.background = new THREE.Color(0x0a061c);
      scene.fog = new THREE.FogExp2(0x190d2e, 0.0013);
    } else if (stageKey === 'marineford') {
      // Marineford Paramount War Blazing Sunset & Crystal Glacial Bay!
      skyU.uTopColor.value.setHex(0x161b3e);
      skyU.uMidColor.value.setHex(0x9a3412);
      skyU.uHorizonColor.value.setHex(0xf59e0b);
      skyU.uGlowColor.value.setHex(0xfef08a);
      skyU.uGlowDir.value.set(0.32, 0.22, -0.92).normalize();
      skyU.uCloudTint.value.setHex(0xfb923c);
      skyU.uCloudOpacity.value = 0.5;
      skyU.uStarIntensity.value = 0.12;
      this.oceanMat.color.setHex(0x0c5c8a);
      this.oceanMat.emissive.setHex(0x082e4a);
      this.oceanUniforms.uCrestColor.value.setHex(0xe0f2fe);
      this.cloudMat.color.setHex(0xfed7aa);
      this.moonGroup.visible = false;
      sunLight.color.setHex(0xffd7a8);
      sunLight.intensity = 1.74;
      hemiLight.color.setHex(0xfdba74);
      hemiLight.groundColor.setHex(0x271915);
      hemiLight.intensity = 0.68;
      rimLight.color.setHex(0xf97316);
      rimLight.intensity = 1.32;
      scene.background = new THREE.Color(0x7c2d12);
      scene.fog = new THREE.FogExp2(0x6b2c1d, 0.0013);
    } else if (stageKey === 'dressrosa') {
      // Dressrosa Corrida Colosseum Mediterranean Anime Gold & Azure!
      skyU.uTopColor.value.setHex(0x0369a1);
      skyU.uMidColor.value.setHex(0x38bdf8);
      skyU.uHorizonColor.value.setHex(0xfde68a);
      skyU.uGlowColor.value.setHex(0xfffbeb);
      skyU.uGlowDir.value.set(0.42, 0.48, -0.77).normalize();
      skyU.uCloudTint.value.setHex(0xffffff);
      skyU.uCloudOpacity.value = 0.56;
      skyU.uStarIntensity.value = 0.0;
      this.moonGroup.visible = false;
      this.oceanMat.color.setHex(0x0284c7);
      this.oceanUniforms.uCrestColor.value.setHex(0xbae6fd);
      this.cloudMat.color.setHex(0xfffbeb);
      sunLight.color.setHex(0xfffbeb);
      sunLight.intensity = 1.76;
      hemiLight.color.setHex(0xfef08a);
      hemiLight.groundColor.setHex(0x3b2517);
      hemiLight.intensity = 0.72;
      rimLight.color.setHex(0xfbbf24);
      rimLight.intensity = 1.22;
      scene.background = new THREE.Color(0x0284c7);
      scene.fog = new THREE.FogExp2(0x60a5fa, 0.001);
    } else if (stageKey === 'enies_lobby') {
      // Enies Lobby Eternal Daylight Island — Crisp Cerulean Sky & Abyssal Mist
      skyU.uTopColor.value.setHex(0x0369a1);
      skyU.uMidColor.value.setHex(0x0ea5e9);
      skyU.uHorizonColor.value.setHex(0xe0f2fe);
      skyU.uGlowColor.value.setHex(0xfef9c3);
      skyU.uGlowDir.value.set(0.0, 0.56, -0.83).normalize();
      skyU.uCloudTint.value.setHex(0xffffff);
      skyU.uCloudOpacity.value = 0.58;
      skyU.uStarIntensity.value = 0.0;
      this.moonGroup.visible = false;
      this.oceanMat.color.setHex(0x0369a1);
      this.oceanMat.emissive.setHex(0x075985);
      this.oceanUniforms.uCrestColor.value.setHex(0xf0f9ff);
      this.cloudMat.color.setHex(0xffffff);
      sunLight.color.setHex(0xfffbeb);
      sunLight.intensity = 1.76;
      hemiLight.color.setHex(0xbae6fd);
      hemiLight.groundColor.setHex(0x334155);
      hemiLight.intensity = 0.74;
      rimLight.color.setHex(0x38bdf8);
      rimLight.intensity = 1.22;
      scene.background = new THREE.Color(0x0ea5e9);
      scene.fog = new THREE.FogExp2(0x7dd3fc, 0.00095);
    } else if (stageKey === 'egghead_island') {
      // Egghead Future Island — Cyber-Pastel Pink/Cyan Vegapunk Labophase Sky!
      skyU.uTopColor.value.setHex(0x1e1b4b);
      skyU.uMidColor.value.setHex(0x0284c7);
      skyU.uHorizonColor.value.setHex(0xf472b6);
      skyU.uGlowColor.value.setHex(0x67e8f9);
      skyU.uGlowDir.value.set(0.18, 0.44, -0.88).normalize();
      skyU.uCloudTint.value.setHex(0xfbcfe8);
      skyU.uCloudOpacity.value = 0.58;
      skyU.uStarIntensity.value = 0.35;
      this.moonGroup.visible = false;
      this.oceanMat.color.setHex(0x0891b2);
      this.oceanMat.emissive.setHex(0x0e7490);
      this.oceanUniforms.uCrestColor.value.setHex(0xa5f3fc);
      this.cloudMat.color.setHex(0xfce7f3);
      sunLight.color.setHex(0xf0f9ff);
      sunLight.intensity = 1.72;
      hemiLight.color.setHex(0x67e8f9);
      hemiLight.groundColor.setHex(0x3b0764);
      hemiLight.intensity = 0.76;
      rimLight.color.setHex(0xf472b6);
      rimLight.intensity = 1.38;
      scene.background = new THREE.Color(0x0e7490);
      scene.fog = new THREE.FogExp2(0x38bdf8, 0.00105);
    } else if (stageKey === 'elbaf_yggdrasil') {
      // Elbaf Warrior Kingdom — Golden-Purple Conqueror Nordic Twilight!
      skyU.uTopColor.value.setHex(0x1a0b2e);
      skyU.uMidColor.value.setHex(0x581c87);
      skyU.uHorizonColor.value.setHex(0xf59e0b);
      skyU.uGlowColor.value.setHex(0xfef08a);
      skyU.uGlowDir.value.set(0.0, 0.38, -0.92).normalize();
      skyU.uCloudTint.value.setHex(0xfbbf24);
      skyU.uCloudOpacity.value = 0.48;
      skyU.uStarIntensity.value = 0.58;
      this.moonGroup.visible = false;
      this.oceanMat.color.setHex(0x0f3460);
      this.oceanMat.emissive.setHex(0x172554);
      this.oceanUniforms.uCrestColor.value.setHex(0x6ee7b7);
      this.cloudMat.color.setHex(0xfde68a);
      sunLight.color.setHex(0xfef3c7);
      sunLight.intensity = 1.72;
      hemiLight.color.setHex(0xc084fc);
      hemiLight.groundColor.setHex(0x292524);
      hemiLight.intensity = 0.74;
      rimLight.color.setHex(0xfbbf24);
      rimLight.intensity = 1.36;
      scene.background = new THREE.Color(0x2e1065);
      scene.fog = new THREE.FogExp2(0x4c1d95, 0.00105);
    } else if (stageKey === 'skypiea_shandora') {
      // Skypiea Golden Shandora — Heavenly Sky Island & Sea of White Clouds (#e0f2fe / #f8fafc)!
      skyU.uTopColor.value.setHex(0x0284c7);
      skyU.uMidColor.value.setHex(0x38bdf8);
      skyU.uHorizonColor.value.setHex(0xfef9c3);
      skyU.uGlowColor.value.setHex(0xffffff);
      skyU.uGlowDir.value.set(-0.22, 0.58, -0.78).normalize();
      skyU.uCloudTint.value.setHex(0xffffff);
      skyU.uCloudOpacity.value = 0.68;
      skyU.uStarIntensity.value = 0.0;
      this.moonGroup.visible = false;
      this.oceanMat.color.setHex(0xe0f2fe);
      this.oceanMat.emissive.setHex(0xf8fafc);
      this.oceanMat.emissiveIntensity = 0.52;
      this.oceanMat.roughness = 0.78;
      this.oceanMat.metalness = 0.02;
      this.oceanUniforms.uCrestColor.value.setHex(0xffffff);
      this.foamMat.color.setHex(0xffffff);
      this.cloudMat.color.setHex(0xffffff);
      sunLight.color.setHex(0xfffbeb);
      sunLight.intensity = 1.76;
      hemiLight.color.setHex(0xe0f2fe);
      hemiLight.groundColor.setHex(0x78350f);
      hemiLight.intensity = 0.78;
      rimLight.color.setHex(0xfacc15);
      rimLight.intensity = 1.28;
      scene.background = new THREE.Color(0x38bdf8);
      scene.fog = new THREE.FogExp2(0xbae6fd, 0.00095);
    } else if (stageKey === 'impel_down') {
      // Impel Down Level 4 Blazing Hell — Crimson-Violet Subterranean Cavern & Boiling Blood Sea!
      skyU.uTopColor.value.setHex(0x07030c);
      skyU.uMidColor.value.setHex(0x2a0818);
      skyU.uHorizonColor.value.setHex(0x991b1b);
      skyU.uGlowColor.value.setHex(0xf97316);
      skyU.uGlowDir.value.set(0.0, 0.22, -0.97).normalize();
      skyU.uCloudTint.value.setHex(0x7f1d1d);
      skyU.uCloudOpacity.value = 0.44;
      skyU.uStarIntensity.value = 0.0;
      this.moonGroup.visible = false;
      this.oceanMat.color.setHex(0x7f1d1d);
      this.oceanMat.emissive.setHex(0xdc2626);
      this.oceanMat.emissiveIntensity = 0.56;
      this.oceanUniforms.uCrestColor.value.setHex(0xf97316);
      this.foamMat.color.setHex(0xfb923c);
      this.cloudMat.color.setHex(0x450a0a);
      sunLight.color.setHex(0xfed7aa);
      sunLight.intensity = 1.66;
      hemiLight.color.setHex(0xf87171);
      hemiLight.groundColor.setHex(0x1c1917);
      hemiLight.intensity = 0.74;
      rimLight.color.setHex(0xf97316);
      rimLight.intensity = 1.52;
      scene.background = new THREE.Color(0x1c060c);
      scene.fog = new THREE.FogExp2(0x3b0a14, 0.0015);
    } else if (stageKey === 'whole_cake_mirror') {
      // Whole Cake Mirror World — Surreal Brulee Magenta-Violet Twilight Dimension!
      skyU.uTopColor.value.setHex(0x120624);
      skyU.uMidColor.value.setHex(0x4a1259);
      skyU.uHorizonColor.value.setHex(0xdb2777);
      skyU.uGlowColor.value.setHex(0xf5d0fe);
      skyU.uGlowDir.value.set(0.15, 0.36, -0.92).normalize();
      skyU.uCloudTint.value.setHex(0xa21caf);
      skyU.uCloudOpacity.value = 0.42;
      skyU.uStarIntensity.value = 0.78;
      this.moonGroup.visible = false;
      this.oceanMat.color.setHex(0x2e1065);
      this.oceanMat.emissive.setHex(0x581c87);
      this.oceanMat.emissiveIntensity = 0.42;
      this.oceanMat.roughness = 0.14;
      this.oceanMat.metalness = 0.45;
      this.oceanUniforms.uCrestColor.value.setHex(0xf472b6);
      this.foamMat.color.setHex(0xf5d0fe);
      this.cloudMat.color.setHex(0xd8b4fe);
      sunLight.color.setHex(0xfdf4ff);
      sunLight.intensity = 1.68;
      hemiLight.color.setHex(0xe879f9);
      hemiLight.groundColor.setHex(0x2e1065);
      hemiLight.intensity = 0.74;
      rimLight.color.setHex(0xf472b6);
      rimLight.intensity = 1.42;
      scene.background = new THREE.Color(0x1e0936);
      scene.fog = new THREE.FogExp2(0x3b0764, 0.0013);
    } else if (weather === 'storm') {
      skyU.uTopColor.value.setHex(0x0f172a);
      skyU.uMidColor.value.setHex(0x1e293b);
      skyU.uHorizonColor.value.setHex(0x334155);
      skyU.uGlowColor.value.setHex(0x38bdf8);
      skyU.uCloudTint.value.setHex(0x475569);
      skyU.uCloudOpacity.value = 0.68;
      skyU.uStarIntensity.value = 0.0;
    } else {
      // Sunny Turquoise Grand Line Anime Ocean!
      skyU.uTopColor.value.setHex(0x0369a1);
      skyU.uMidColor.value.setHex(0x0ea5e9);
      skyU.uHorizonColor.value.setHex(0xbae6fd);
      skyU.uGlowColor.value.setHex(0xfef9c3);
      skyU.uGlowDir.value.set(0.35, 0.52, -0.78).normalize();
      skyU.uCloudTint.value.setHex(0xffffff);
      skyU.uCloudOpacity.value = 0.62;
      skyU.uStarIntensity.value = 0.0;
      this.moonGroup.visible = false;
      this.oceanMat.color.setHex(0x0ea5e9);
      this.oceanUniforms.uCrestColor.value.setHex(0xe0f2fe);
      this.cloudMat.color.setHex(0xffffff);
      sunLight.color.setHex(0xfff7ed);
      sunLight.intensity = 1.74;
      hemiLight.intensity = 0.68;
      rimLight.color.setHex(0x38bdf8);
      rimLight.intensity = 1.22;
      scene.background = new THREE.Color(0x0ea5e9);
      scene.fog = new THREE.FogExp2(0x38bdf8, 0.001);
    }
  }

  private buildDestructibleProps(): void {
    this.crateMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: this.assets.woodCrate,
      roughness: 0.85,
      metalness: 0.05,
    });
    this.pillarMat = new THREE.MeshToonMaterial({
      color: 0xbcae96,
      gradientMap: this.assets.toonGradient3,
    });
    this.propShadowMat = new THREE.MeshBasicMaterial({
      map: this.assets.contactShadow,
      transparent: true,
      opacity: 0.45,
      depthWrite: false,
    });
    // Pre-allocated zero-shader-recompile debris materials (avoids mid-combat clone() + shader compile!)
    this.crateDebrisMat = new THREE.MeshBasicMaterial({
      color: 0xd6b48a,
      map: this.assets.woodCrate,
    });
    this.pillarDebrisMat = new THREE.MeshBasicMaterial({
      color: 0xbcae96,
    });
    lightArenaMaterial(this.crateMat);
    lightArenaMaterial(this.pillarMat);
    this.rubberShader.injectMaterial(this.crateMat, 'crate_prop');
    this.rubberShader.injectMaterial(this.pillarMat, 'pillar_prop');

    this.spawnProps();
  }

  private buildOnlineModeOverlays(): void {
    this.bossTelegraphGroup.visible = false;
    this.group.add(this.bossTelegraphGroup);

    const fillGeo = new THREE.CircleGeometry(1, 40);
    fillGeo.rotateX(-Math.PI / 2);
    const rimGeo = new THREE.RingGeometry(0.92, 1.0, 40);
    rimGeo.rotateX(-Math.PI / 2);

    for (let i = 0; i < 6; i++) {
      const g = new THREE.Group();
      const fillMat = new THREE.MeshBasicMaterial({
        color: 0xef4444,
        transparent: true,
        opacity: 0.28,
        depthWrite: false,
        polygonOffset: true,
        polygonOffsetFactor: -2,
        polygonOffsetUnits: -2,
      });
      const rimMat = new THREE.MeshBasicMaterial({
        color: 0xfef08a,
        transparent: true,
        opacity: 0.88,
        depthWrite: false,
        polygonOffset: true,
        polygonOffsetFactor: -3,
        polygonOffsetUnits: -3,
      });
      const fill = new THREE.Mesh(fillGeo, fillMat);
      const rim = new THREE.Mesh(rimGeo, rimMat);
      rim.position.y = 0.01;
      g.add(fill, rim);
      g.visible = false;
      this.bossTelegraphGroup.add(g);
      this.bossTelegraphPool.push({ group: g, fillMat, rimMat });
    }

    this.treasureZoneGroup.visible = false;
    this.group.add(this.treasureZoneGroup);

    const chestBaseGeo = new THREE.BoxGeometry(1.3, 0.72, 0.92);
    const chestLidGeo = new THREE.CylinderGeometry(0.46, 0.46, 1.3, 12, 1, false, 0, Math.PI);
    chestLidGeo.rotateZ(Math.PI / 2);
    const chestWoodMat = new THREE.MeshStandardMaterial({
      color: 0x92400e,
      roughness: 0.65,
      metalness: 0.2,
    });
    const chestGoldMat = new THREE.MeshStandardMaterial({
      color: 0xfbbf24,
      roughness: 0.25,
      metalness: 0.88,
      emissive: new THREE.Color(0xb45309),
      emissiveIntensity: 0.35,
    });

    const zoneIds: Array<'A' | 'B' | 'C'> = ['A', 'B', 'C'];
    for (const zid of zoneIds) {
      const zg = new THREE.Group();
      const ringGeo = new THREE.RingGeometry(3.2, 3.6, 48);
      ringGeo.rotateX(-Math.PI / 2);
      const ringMat = new THREE.MeshBasicMaterial({
        color: 0xfacc15,
        transparent: true,
        opacity: 0.75,
        depthWrite: false,
        polygonOffset: true,
        polygonOffsetFactor: -2,
        polygonOffsetUnits: -2,
      });
      const ringMesh = new THREE.Mesh(ringGeo, ringMat);
      ringMesh.position.y = 0.04;
      zg.add(ringMesh);

      const beaconGeo = new THREE.CylinderGeometry(3.35, 3.35, 4.2, 32, 1, true);
      const beaconMat = new THREE.MeshBasicMaterial({
        color: 0xfacc15,
        transparent: true,
        opacity: 0.14,
        side: THREE.DoubleSide,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      });
      const beacon = new THREE.Mesh(beaconGeo, beaconMat);
      beacon.position.y = 2.1;
      zg.add(beacon);

      const chestBase = new THREE.Mesh(chestBaseGeo, chestWoodMat);
      chestBase.position.y = 0.36;
      chestBase.castShadow = !this.isSoftwareGl;
      zg.add(chestBase);

      const trimBand = new THREE.Mesh(new THREE.BoxGeometry(1.34, 0.14, 0.96), chestGoldMat);
      trimBand.position.y = 0.66;
      zg.add(trimBand);

      const chestLid = new THREE.Mesh(chestLidGeo, chestGoldMat);
      chestLid.position.y = 0.72;
      zg.add(chestLid);

      this.treasureZoneGroup.add(zg);
      this.treasureActors.push({
        zoneId: zid,
        group: zg,
        ringMat,
        beaconMat,
        chestLid,
      });
    }
  }

  public syncBossTelegraphs(zones: BossTelegraphZone[] | null | undefined): void {
    if (!zones || zones.length === 0) {
      this.bossTelegraphGroup.visible = false;
      return;
    }
    this.bossTelegraphGroup.visible = true;
    for (let i = 0; i < this.bossTelegraphPool.length; i++) {
      const item = this.bossTelegraphPool[i];
      const z = zones[i];
      if (!z) {
        item.group.visible = false;
        continue;
      }
      item.group.visible = true;
      item.group.position.set(z.x, 0.045, z.z);
      item.group.scale.setScalar(Math.max(1.2, z.radius));
      const urgency = 1 - THREE.MathUtils.clamp(z.remainingSec / Math.max(0.2, z.maxSec), 0, 1);
      item.fillMat.opacity = 0.22 + urgency * 0.42;
      item.rimMat.color.setHex(urgency > 0.7 ? 0xffffff : 0xef4444);
    }
  }

  public syncTreasureZones(zones: TreasureZoneNetState[] | null | undefined): void {
    if (!zones || zones.length === 0) {
      this.treasureZoneGroup.visible = false;
      return;
    }
    this.treasureZoneGroup.visible = true;
    for (const actor of this.treasureActors) {
      const state = zones.find((z) => z.zoneId === actor.zoneId);
      if (!state) {
        actor.group.visible = false;
        continue;
      }
      actor.group.visible = true;
      actor.group.position.set(state.x, 0, state.z);
      const colorHex =
        state.ownerTeam === 1
          ? 0x38bdf8
          : state.ownerTeam === 2
            ? 0xf43f5e
            : state.capturingTeam === 1
              ? 0x7dd3fc
              : state.capturingTeam === 2
                ? 0xfda4af
                : 0xfacc15;
      actor.ringMat.color.setHex(colorHex);
      actor.beaconMat.color.setHex(colorHex);
      actor.beaconMat.opacity = state.ownerTeam !== 0 ? 0.2 : 0.1 + state.captureProgress * 0.15;
      actor.chestLid.rotation.x = state.ownerTeam !== 0 ? -0.55 : -state.captureProgress * 0.35;
    }
  }

  /**
   * Stylized Anime 3D Twin Strongholds ("Nhà Phe Ta" Cyan/Gold West & "Nhà Phe Địch" Crimson/Obsidian East),
   * 3 Tactical Mid-Map Objective Pedestals (A / B / C), and Stone-Carved Tactical Lane Sightlines.
   * Built strictly with low-poly shared geometries & materials and zero dynamic PointLights for locked 60 FPS!
   */
  private buildTwinStrongholdLayer(): void {
    this.twinStrongholdGroup.visible = false;
    this.group.add(this.twinStrongholdGroup);

    const track = <T extends { dispose: () => void }>(res: T): T => {
      this.extraDisposables.push(res);
      return res;
    };

    // Shared Stronghold low-poly geometries
    const bastionBaseGeo = track(new THREE.CylinderGeometry(4.95, 5.55, 0.85, 8));
    const bastionDeckGeo = track(new THREE.CylinderGeometry(3.85, 4.45, 0.65, 8));
    const bastionTrimGeo = track(new THREE.CylinderGeometry(4.08, 4.08, 0.16, 8));
    const keepCoreGeo = track(new THREE.CylinderGeometry(1.55, 2.08, 3.8, 8));
    const keepRoofGeo = track(new THREE.ConeGeometry(2.38, 1.4, 8));
    const gatePillarGeo = track(new THREE.BoxGeometry(0.95, 3.45, 0.95));
    const gateArchGeo = track(new THREE.TorusGeometry(1.42, 0.34, 6, 12, Math.PI));
    const gateKeystoneGeo = track(new THREE.OctahedronGeometry(0.42, 0));
    const towerShaftGeo = track(new THREE.CylinderGeometry(0.72, 0.94, 4.8, 8));
    const towerCrownGeo = track(new THREE.CylinderGeometry(1.04, 0.86, 0.62, 8));
    const towerRoofGeo = track(new THREE.ConeGeometry(1.1, 1.18, 8));
    const flagpoleGeo = track(new THREE.CylinderGeometry(0.06, 0.06, 2.4, 6));
    const pennantGeo = track(new THREE.PlaneGeometry(1.68, 0.7, 1, 1));
    pennantGeo.translate(0.84, 0, 0);

    const crystalGeo = track(new THREE.OctahedronGeometry(0.94, 0));
    const haloInnerGeo = track(new THREE.TorusGeometry(1.54, 0.11, 8, 24));
    const haloOuterGeo = track(new THREE.TorusGeometry(2.02, 0.07, 6, 24));
    const turretFlareGeo = track(new THREE.SphereGeometry(1.35, 12, 10));

    const fountainRingGeo = track(new THREE.RingGeometry(5.65, 6.2, 48));
    fountainRingGeo.rotateX(-Math.PI / 2);
    const fountainAuraGeo = track(new THREE.CircleGeometry(5.65, 36));
    fountainAuraGeo.rotateX(-Math.PI / 2);

    const shieldDomeGeo = track(
      new THREE.SphereGeometry(4.68, 18, 12, 0, Math.PI * 2, 0, Math.PI * 0.52)
    );
    const hpRingGeo = track(new THREE.RingGeometry(4.65, 5.28, 40));
    hpRingGeo.rotateX(-Math.PI / 2);
    const hpCoreRingGeo = track(new THREE.RingGeometry(4.28, 4.6, 40));
    hpCoreRingGeo.rotateX(-Math.PI / 2);

    const poleMat = track(
      new THREE.MeshToonMaterial({
        color: 0xe2e8f0,
        gradientMap: this.assets.toonGradient3,
      })
    );

    const buildStronghold = (team: 1 | 2): StrongholdVisualActor => {
      const isTeam1 = team === 1;
      const facingDir = isTeam1 ? 1 : -1; // Team 1 West faces +X; Team 2 East faces -X
      const root = new THREE.Group();
      root.position.set(isTeam1 ? -32 : 32, 0, 0);

      const stoneMat = track(
        new THREE.MeshToonMaterial({
          color: isTeam1 ? 0xcbd5e1 : 0x262129,
          gradientMap: this.assets.toonGradient3,
        })
      );
      const stoneDarkMat = track(
        new THREE.MeshToonMaterial({
          color: isTeam1 ? 0x64748b : 0x18131a,
          gradientMap: this.assets.toonGradient3,
        })
      );
      const trimMat = track(
        new THREE.MeshStandardMaterial({
          color: isTeam1 ? 0xfacc15 : 0x991b1b,
          roughness: 0.32,
          metalness: 0.72,
          emissive: new THREE.Color(isTeam1 ? 0x854d0e : 0x450a0a),
          emissiveIntensity: 0.35,
        })
      );
      const roofMat = track(
        new THREE.MeshToonMaterial({
          color: isTeam1 ? 0x0369a1 : 0x7f1d1d,
          gradientMap: this.assets.toonGradient3,
        })
      );
      const pennantMat = track(
        new THREE.MeshBasicMaterial({
          color: isTeam1 ? 0x38bdf8 : 0xf43f5e,
          side: THREE.DoubleSide,
        })
      );
      const accentPennantMat = track(
        new THREE.MeshBasicMaterial({
          color: isTeam1 ? 0xfacc15 : 0x991b1b,
          side: THREE.DoubleSide,
        })
      );

      // 1. Fortified octagonal stone bastion platform
      const basePlinth = new THREE.Mesh(bastionBaseGeo, stoneDarkMat);
      basePlinth.position.y = 0.425;
      basePlinth.castShadow = !this.isSoftwareGl;
      basePlinth.receiveShadow = true;
      root.add(basePlinth);

      const upperDeck = new THREE.Mesh(bastionDeckGeo, stoneMat);
      upperDeck.position.y = 1.12;
      upperDeck.castShadow = !this.isSoftwareGl;
      upperDeck.receiveShadow = true;
      root.add(upperDeck);

      const deckTrim = new THREE.Mesh(bastionTrimGeo, trimMat);
      deckTrim.position.y = 1.48;
      root.add(deckTrim);

      // 2. Central fortified keep spire
      const keepCore = new THREE.Mesh(keepCoreGeo, stoneMat);
      keepCore.position.set(-0.75 * facingDir, 3.25, 0);
      keepCore.castShadow = !this.isSoftwareGl;
      keepCore.receiveShadow = true;
      root.add(keepCore);

      const keepRoof = new THREE.Mesh(keepRoofGeo, roofMat);
      keepRoof.position.set(-0.75 * facingDir, 5.45, 0);
      root.add(keepRoof);

      // 3. Arched fortress gateway facing center arena
      const gateX = 2.55 * facingDir;
      const leftGatePillar = new THREE.Mesh(gatePillarGeo, stoneDarkMat);
      leftGatePillar.position.set(gateX, 2.25, -1.45);
      leftGatePillar.castShadow = !this.isSoftwareGl;
      root.add(leftGatePillar);

      const rightGatePillar = new THREE.Mesh(gatePillarGeo, stoneDarkMat);
      rightGatePillar.position.set(gateX, 2.25, 1.45);
      rightGatePillar.castShadow = !this.isSoftwareGl;
      root.add(rightGatePillar);

      const gateArch = new THREE.Mesh(gateArchGeo, trimMat);
      gateArch.position.set(gateX, 3.72, 0);
      gateArch.rotation.y = Math.PI / 2;
      root.add(gateArch);

      const keystone = new THREE.Mesh(
        gateKeystoneGeo,
        track(
          new THREE.MeshBasicMaterial({
            color: isTeam1 ? 0x38bdf8 : 0xf43f5e,
          })
        )
      );
      keystone.position.set(gateX + 0.18 * facingDir, 5.18, 0);
      root.add(keystone);

      // 4. Twin flanking watchtowers + billowing team pennants
      const pennants: THREE.Mesh[] = [];
      const towerOffsets: Array<{ x: number; z: number; hBoost: number; mat: THREE.MeshBasicMaterial }> = [
        { x: -0.9 * facingDir, z: -3.25, hBoost: 0, mat: pennantMat },
        { x: -0.9 * facingDir, z: 3.25, hBoost: 0, mat: pennantMat },
        { x: -2.45 * facingDir, z: 0, hBoost: 0.9, mat: accentPennantMat },
      ];
      for (let i = 0; i < towerOffsets.length; i++) {
        const cfg = towerOffsets[i];
        const shaft = new THREE.Mesh(towerShaftGeo, stoneMat);
        shaft.position.set(cfg.x, 2.75 + cfg.hBoost * 0.5, cfg.z);
        shaft.scale.set(1, 1 + cfg.hBoost * 0.2, 1);
        shaft.castShadow = !this.isSoftwareGl;
        root.add(shaft);

        const crown = new THREE.Mesh(towerCrownGeo, trimMat);
        crown.position.set(cfg.x, 5.2 + cfg.hBoost, cfg.z);
        root.add(crown);

        const roof = new THREE.Mesh(towerRoofGeo, roofMat);
        roof.position.set(cfg.x, 6.08 + cfg.hBoost, cfg.z);
        root.add(roof);

        const pole = new THREE.Mesh(flagpoleGeo, poleMat);
        pole.position.set(cfg.x, 7.65 + cfg.hBoost, cfg.z);
        root.add(pole);

        const pennant = new THREE.Mesh(pennantGeo, cfg.mat);
        pennant.position.set(cfg.x, 8.42 + cfg.hBoost, cfg.z);
        pennant.rotation.y = isTeam1 ? 0 : Math.PI;
        root.add(pennant);
        pennants.push(pennant);
      }

      // 5. Rotating Haki Defense Turret Crystal + Orbital Halos + Firing Flare
      const teamHex = isTeam1 ? 0x38bdf8 : 0xf43f5e;
      const crystalMat = track(
        new THREE.MeshStandardMaterial({
          color: teamHex,
          emissive: new THREE.Color(isTeam1 ? 0x0284c7 : 0xbe123c),
          emissiveIntensity: 1.15,
          roughness: 0.18,
          metalness: 0.45,
        })
      );
      const crystal = new THREE.Mesh(crystalGeo, crystalMat);
      crystal.position.set(-0.75 * facingDir, 7.15, 0);
      root.add(crystal);

      const haloInnerMat = track(
        new THREE.MeshBasicMaterial({
          color: isTeam1 ? 0x7dd3fc : 0xfda4af,
          transparent: true,
          opacity: 0.85,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        })
      );
      const haloInner = new THREE.Mesh(haloInnerGeo, haloInnerMat);
      haloInner.position.copy(crystal.position);
      haloInner.rotation.x = Math.PI * 0.35;
      root.add(haloInner);

      const haloOuterMat = track(
        new THREE.MeshBasicMaterial({
          color: isTeam1 ? 0xfacc15 : 0xf43f5e,
          transparent: true,
          opacity: 0.7,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        })
      );
      const haloOuter = new THREE.Mesh(haloOuterGeo, haloOuterMat);
      haloOuter.position.copy(crystal.position);
      haloOuter.rotation.x = -Math.PI * 0.32;
      root.add(haloOuter);

      const turretFlareMat = track(
        new THREE.MeshBasicMaterial({
          color: 0xfef08a,
          transparent: true,
          opacity: 0.0,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        })
      );
      const turretFlare = new THREE.Mesh(turretFlareGeo, turretFlareMat);
      turretFlare.position.copy(crystal.position);
      turretFlare.visible = false;
      root.add(turretFlare);

      // 6. Glowing Sanctuary Recovery Fountain Ring (radius 6.2m)
      const fountainRingMat = track(
        new THREE.MeshBasicMaterial({
          color: isTeam1 ? 0x34d399 : 0xfb7185,
          transparent: true,
          opacity: 0.68,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
          polygonOffset: true,
          polygonOffsetFactor: -2,
          polygonOffsetUnits: -2,
        })
      );
      const fountainRing = new THREE.Mesh(fountainRingGeo, fountainRingMat);
      fountainRing.position.y = 0.055;
      root.add(fountainRing);

      const fountainAuraMat = track(
        new THREE.MeshBasicMaterial({
          color: isTeam1 ? 0x22d3ee : 0xf43f5e,
          transparent: true,
          opacity: 0.11,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
          polygonOffset: true,
          polygonOffsetFactor: -1,
          polygonOffsetUnits: -1,
        })
      );
      const fountainAura = new THREE.Mesh(fountainAuraGeo, fountainAuraMat);
      fountainAura.position.y = 0.042;
      root.add(fountainAura);

      // 7. Diegetic 3D Shield Dome & Ground HP Rings
      const shieldDomeMat = track(
        new THREE.MeshBasicMaterial({
          color: teamHex,
          transparent: true,
          opacity: 0.16,
          side: THREE.DoubleSide,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        })
      );
      const shieldDome = new THREE.Mesh(shieldDomeGeo, shieldDomeMat);
      shieldDome.position.y = 0.15;
      root.add(shieldDome);

      const hpRingMat = track(
        new THREE.MeshBasicMaterial({
          color: teamHex,
          transparent: true,
          opacity: 0.82,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
          polygonOffset: true,
          polygonOffsetFactor: -3,
          polygonOffsetUnits: -3,
        })
      );
      const hpRing = new THREE.Mesh(hpRingGeo, hpRingMat);
      hpRing.position.y = 0.075;
      root.add(hpRing);

      const hpCoreRingMat = track(
        new THREE.MeshBasicMaterial({
          color: isTeam1 ? 0xfacc15 : 0xfda4af,
          transparent: true,
          opacity: 0.6,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
          polygonOffset: true,
          polygonOffsetFactor: -3,
          polygonOffsetUnits: -3,
        })
      );
      const hpCoreRing = new THREE.Mesh(hpCoreRingGeo, hpCoreRingMat);
      hpCoreRing.position.y = 0.082;
      root.add(hpCoreRing);

      this.twinStrongholdGroup.add(root);

      return {
        team,
        root,
        crystal,
        crystalMat,
        haloInner,
        haloInnerMat,
        haloOuter,
        haloOuterMat,
        turretFlare,
        turretFlareMat,
        pennants,
        fountainRing,
        fountainRingMat,
        fountainAura,
        fountainAuraMat,
        shieldDome,
        shieldDomeMat,
        hpRing,
        hpRingMat,
        hpCoreRing,
        hpCoreRingMat,
        x: root.position.x,
        z: root.position.z,
        hpRatio: 1,
        underAttack: false,
        inFountain: false,
        turretFireFlash: 0,
      };
    };

    this.strongholdActors.push(buildStronghold(1), buildStronghold(2));

    // Shared 3 Tactical Objective Pedestal Geometries & Stone Materials (A / B / C)
    const daisGeo = track(new THREE.CylinderGeometry(2.15, 2.55, 0.42, 8));
    const daisTrimGeo = track(new THREE.RingGeometry(1.72, 2.1, 8));
    daisTrimGeo.rotateX(-Math.PI / 2);
    const monolithGeo = track(new THREE.OctahedronGeometry(0.68, 0));
    const beaconGeo = track(new THREE.CylinderGeometry(1.15, 1.75, 11.5, 20, 1, true));
    const progressRingGeo = track(new THREE.RingGeometry(2.55, 3.15, 32));
    progressRingGeo.rotateX(-Math.PI / 2);
    const chevronRingGeo = track(new THREE.TorusGeometry(3.45, 0.09, 6, 24));
    const auraDiscGeo = track(new THREE.CircleGeometry(5.2, 36));
    auraDiscGeo.rotateX(-Math.PI / 2);
    const outerBoundaryGeo = track(new THREE.RingGeometry(4.85, 5.2, 48));
    outerBoundaryGeo.rotateX(-Math.PI / 2);

    const daisStoneMat = track(
      new THREE.MeshToonMaterial({
        color: 0x475569,
        gradientMap: this.assets.toonGradient3,
      })
    );
    const daisTrimMat = track(
      new THREE.MeshBasicMaterial({
        color: 0xd9a74a,
        transparent: true,
        opacity: 0.78,
        depthWrite: false,
      })
    );

    const objIds: Array<'A' | 'B' | 'C'> = ['A', 'B', 'C'];
    const defaultObjPos: Record<'A' | 'B' | 'C', [number, number]> = {
      A: [0, -16],
      B: [0, 0],
      C: [0, 16],
    };

    for (let i = 0; i < objIds.length; i++) {
      const oid = objIds[i];
      const root = new THREE.Group();
      const [dx, dz] = defaultObjPos[oid];
      root.position.set(dx, 0, dz);

      const dais = new THREE.Mesh(daisGeo, daisStoneMat);
      dais.position.y = 0.21;
      dais.castShadow = !this.isSoftwareGl;
      dais.receiveShadow = true;
      root.add(dais);

      const daisTrim = new THREE.Mesh(daisTrimGeo, daisTrimMat);
      daisTrim.position.y = 0.43;
      root.add(daisTrim);

      const monolithMat = track(
        new THREE.MeshStandardMaterial({
          color: 0xfacc15,
          emissive: new THREE.Color(0xca8a04),
          emissiveIntensity: 1.0,
          roughness: 0.2,
          metalness: 0.5,
        })
      );
      const monolith = new THREE.Mesh(monolithGeo, monolithMat);
      monolith.position.y = 1.68;
      root.add(monolith);

      const beaconMat = track(
        new THREE.MeshBasicMaterial({
          color: 0xfacc15,
          transparent: true,
          opacity: 0.14,
          side: THREE.DoubleSide,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        })
      );
      const beacon = new THREE.Mesh(beaconGeo, beaconMat);
      beacon.position.y = 5.75;
      root.add(beacon);

      const progressRingMat = track(
        new THREE.MeshBasicMaterial({
          color: 0xfacc15,
          transparent: true,
          opacity: 0.78,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
          polygonOffset: true,
          polygonOffsetFactor: -3,
          polygonOffsetUnits: -3,
        })
      );
      const progressRing = new THREE.Mesh(progressRingGeo, progressRingMat);
      progressRing.position.y = 0.11;
      root.add(progressRing);

      const chevronRingMat = track(
        new THREE.MeshBasicMaterial({
          color: 0xfacc15,
          transparent: true,
          opacity: 0.65,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        })
      );
      const chevronRing = new THREE.Mesh(chevronRingGeo, chevronRingMat);
      chevronRing.position.y = 0.36;
      chevronRing.rotation.x = Math.PI / 2;
      root.add(chevronRing);

      const auraDiscMat = track(
        new THREE.MeshBasicMaterial({
          color: 0xfacc15,
          transparent: true,
          opacity: 0.12,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
          polygonOffset: true,
          polygonOffsetFactor: -1,
          polygonOffsetUnits: -1,
        })
      );
      const auraDisc = new THREE.Mesh(auraDiscGeo, auraDiscMat);
      auraDisc.position.y = 0.045;
      root.add(auraDisc);

      const outerBoundaryMat = track(
        new THREE.MeshBasicMaterial({
          color: 0xfacc15,
          transparent: true,
          opacity: 0.76,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
          polygonOffset: true,
          polygonOffsetFactor: -2,
          polygonOffsetUnits: -2,
        })
      );
      const outerBoundary = new THREE.Mesh(outerBoundaryGeo, outerBoundaryMat);
      outerBoundary.position.y = 0.056;
      root.add(outerBoundary);

      this.twinStrongholdGroup.add(root);

      this.tacticalObjectives.push({
        id: oid,
        root,
        monolith,
        monolithMat,
        beacon,
        beaconMat,
        progressRing,
        progressRingMat,
        chevronRing,
        chevronRingMat,
        auraDisc,
        auraDiscMat,
        outerBoundary,
        outerBoundaryMat,
        x: dx,
        z: dz,
        ownerTeam: 0,
        capturingTeam: 0,
        capturePct: 0,
        contested: false,
        visible: true,
      });
    }

    // Ground Tactical Lane Sightlines connecting West Stronghold <-> A / B / C <-> East Stronghold
    const laneStripGeo = track(new THREE.PlaneGeometry(1.42, 1.0));
    laneStripGeo.rotateX(-Math.PI / 2);

    const laneSpecs: Array<{ fromKey: 'T1' | 'T2' | 'A' | 'B'; toKey: 'A' | 'B' | 'C' }> = [
      { fromKey: 'T1', toKey: 'A' },
      { fromKey: 'T1', toKey: 'B' },
      { fromKey: 'T1', toKey: 'C' },
      { fromKey: 'T2', toKey: 'A' },
      { fromKey: 'T2', toKey: 'B' },
      { fromKey: 'T2', toKey: 'C' },
      { fromKey: 'A', toKey: 'B' },
      { fromKey: 'B', toKey: 'C' },
    ];

    for (let i = 0; i < laneSpecs.length; i++) {
      const spec = laneSpecs[i];
      const mat = track(
        new THREE.MeshBasicMaterial({
          color: 0xd9a74a,
          transparent: true,
          opacity: 0.24,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
          polygonOffset: true,
          polygonOffsetFactor: -1,
          polygonOffsetUnits: -1,
        })
      );
      const mesh = new THREE.Mesh(laneStripGeo, mat);
      mesh.position.y = 0.032;
      this.twinStrongholdGroup.add(mesh);
      this.tacticalLaneStrips.push({
        mesh,
        mat,
        fromKey: spec.fromKey,
        toKey: spec.toKey,
      });
    }
  }

  public syncTwinStrongholds(state: TwinStrongholdVisualSync | null): void {
    if (this.mobaBattlefieldActive || !state || !state.active) {
      this.twinStrongholdGroup.visible = false;
      this.twinDominationTeam = 0;
      return;
    }

    this.ensureTwinStrongholdBuilt();
    this.twinStrongholdGroup.visible = true;
    this.twinDominationTeam = state.dominationTeam;

    // 1. Sync Team 1 (West) & Team 2 (East) Stronghold states
    for (let i = 0; i < this.strongholdActors.length; i++) {
      const actor = this.strongholdActors[i];
      const base = actor.team === 1 ? state.team1Base : state.team2Base;
      actor.x = base.x;
      actor.z = base.z;
      actor.hpRatio = THREE.MathUtils.clamp(base.hpRatio, 0, 1);
      actor.underAttack = Boolean(base.underAttack);
      actor.inFountain = Boolean(base.inFountain);
      actor.turretFireFlash = THREE.MathUtils.clamp(base.turretFireFlash, 0, 1);
      actor.root.position.set(actor.x, 0, actor.z);

      // Immediate baseline color & visibility sync (refined continuously in updateTwinStrongholds)
      const alive = actor.hpRatio > 0.001;
      actor.shieldDome.visible = alive;
      actor.crystal.visible = alive;
      actor.haloInner.visible = alive;
      actor.haloOuter.visible = alive;
      if (actor.turretFireFlash > 0.02 && alive) {
        actor.turretFlare.visible = true;
        actor.turretFlareMat.opacity = Math.min(0.88, actor.turretFireFlash * 0.85);
        actor.turretFlare.scale.setScalar(0.85 + actor.turretFireFlash * 0.9);
      } else {
        actor.turretFlare.visible = false;
      }
      const domeScale = 0.72 + actor.hpRatio * 0.28;
      actor.shieldDome.scale.setScalar(domeScale);
    }

    // 2. Sync 3 Tactical Objective Pedestals (A / B / C)
    for (let i = 0; i < this.tacticalObjectives.length; i++) {
      const obj = this.tacticalObjectives[i];
      let matched: TwinStrongholdVisualSync['objectives'][number] | null = null;
      for (let j = 0; j < state.objectives.length; j++) {
        if (state.objectives[j].id === obj.id) {
          matched = state.objectives[j];
          break;
        }
      }
      if (!matched) {
        obj.visible = false;
        obj.root.visible = false;
        continue;
      }
      obj.visible = true;
      obj.root.visible = true;
      obj.x = matched.x;
      obj.z = matched.z;
      obj.ownerTeam = matched.ownerTeam;
      obj.capturingTeam = matched.capturingTeam;
      obj.capturePct =
        matched.capturePct > 1
          ? THREE.MathUtils.clamp(matched.capturePct / 100, 0, 1)
          : THREE.MathUtils.clamp(matched.capturePct, 0, 1);
      obj.contested = Boolean(matched.contested);
      obj.root.position.set(obj.x, 0, obj.z);

      // Resolve smooth color transition: Neutral Gold / Team 1 Cyan / Team 2 Crimson / Contested Electric Violet
      if (obj.contested) {
        _tsColorWork.copy(_tsColorViolet);
      } else {
        if (obj.ownerTeam === 1) _tsColorWork.copy(_tsColorCyan);
        else if (obj.ownerTeam === 2) _tsColorWork.copy(_tsColorCrimson);
        else _tsColorWork.copy(_tsColorGold);

        if (obj.capturingTeam !== 0 && obj.capturePct > 0.01) {
          _tsColorTarget.copy(obj.capturingTeam === 1 ? _tsColorCyan : _tsColorCrimson);
          _tsColorWork.lerp(_tsColorTarget, obj.capturePct);
        }
      }

      obj.monolithMat.color.copy(_tsColorWork);
      obj.monolithMat.emissive.copy(_tsColorWork);
      obj.beaconMat.color.copy(_tsColorWork);
      obj.progressRingMat.color.copy(_tsColorWork);
      obj.chevronRingMat.color.copy(_tsColorWork);
      obj.auraDiscMat.color.copy(_tsColorWork);
      obj.outerBoundaryMat.color.copy(_tsColorWork);

      const ringScale =
        obj.ownerTeam !== 0 && obj.capturingTeam === 0
          ? 1.0
          : 0.56 + obj.capturePct * 0.48;
      obj.progressRing.scale.setScalar(ringScale);
    }

    // 3. Orient & tint Ground Tactical Lane Sightlines connecting Bases <-> A / B / C
    const t1 = this.strongholdActors[0];
    const t2 = this.strongholdActors[1];
    const objA = this.tacticalObjectives[0];
    const objB = this.tacticalObjectives[1];
    const objC = this.tacticalObjectives[2];

    for (let i = 0; i < this.tacticalLaneStrips.length; i++) {
      const strip = this.tacticalLaneStrips[i];
      let x1 = 0;
      let z1 = 0;
      let pad1 = 5.4;
      let team1Hint: 0 | 1 | 2 = 0;
      let vis1 = true;

      if (strip.fromKey === 'T1' && t1) {
        x1 = t1.x;
        z1 = t1.z;
        pad1 = 6.35;
        team1Hint = 1;
      } else if (strip.fromKey === 'T2' && t2) {
        x1 = t2.x;
        z1 = t2.z;
        pad1 = 6.35;
        team1Hint = 2;
      } else if (strip.fromKey === 'A' && objA) {
        x1 = objA.x;
        z1 = objA.z;
        pad1 = 5.35;
        team1Hint = objA.ownerTeam;
        vis1 = objA.visible;
      } else if (strip.fromKey === 'B' && objB) {
        x1 = objB.x;
        z1 = objB.z;
        pad1 = 5.35;
        team1Hint = objB.ownerTeam;
        vis1 = objB.visible;
      }

      const targetObj =
        strip.toKey === 'A' ? objA : strip.toKey === 'B' ? objB : objC;
      if (!vis1 || !targetObj || !targetObj.visible) {
        strip.mesh.visible = false;
        continue;
      }

      const x2 = targetObj.x;
      const z2 = targetObj.z;
      const pad2 = 5.35;
      const dx = x2 - x1;
      const dz = z2 - z1;
      const dist = Math.hypot(dx, dz);
      const usableLen = dist - pad1 - pad2;
      if (usableLen <= 0.6) {
        strip.mesh.visible = false;
        continue;
      }

      strip.mesh.visible = true;
      const nx = dx / dist;
      const nz = dz / dist;
      const midDist = pad1 + usableLen * 0.5;
      strip.mesh.position.set(x1 + nx * midDist, 0.032, z1 + nz * midDist);
      strip.mesh.rotation.y = Math.atan2(dx, dz);
      strip.mesh.scale.set(1, 1, usableLen);

      if (this.twinDominationTeam === 1) {
        strip.mat.color.copy(_tsColorCyan);
        strip.mat.opacity = 0.34;
      } else if (this.twinDominationTeam === 2) {
        strip.mat.color.copy(_tsColorCrimson);
        strip.mat.opacity = 0.34;
      } else if (targetObj.ownerTeam === 1 && (team1Hint === 1 || team1Hint === 0)) {
        strip.mat.color.copy(_tsColorCyan);
        strip.mat.opacity = 0.28;
      } else if (targetObj.ownerTeam === 2 && (team1Hint === 2 || team1Hint === 0)) {
        strip.mat.color.copy(_tsColorCrimson);
        strip.mat.opacity = 0.28;
      } else {
        strip.mat.color.copy(_tsColorLaneNeutral);
        strip.mat.opacity = 0.2;
      }
    }
  }

  private updateTwinStrongholds(elapsed: number): void {
    // Animate Stronghold defense crystals, orbital halos, pennants, sanctuary rings & diegetic shields
    for (let i = 0; i < this.strongholdActors.length; i++) {
      const sh = this.strongholdActors[i];
      const phase = sh.team === 1 ? 0 : Math.PI;
      const teamColor = sh.team === 1 ? _tsColorCyan : _tsColorCrimson;
      const spinBoost = sh.underAttack ? 2.4 : 1.0 + sh.turretFireFlash * 2.6;

      // Rotating Haki Defense Turret Crystal & orbital halos
      if (sh.crystal.visible) {
        sh.crystal.position.y = 7.15 + Math.sin(elapsed * 2.5 + phase) * 0.28;
        sh.crystal.rotation.y = elapsed * 1.45 * spinBoost + phase;
        sh.crystal.rotation.x = Math.sin(elapsed * 1.1 + phase) * 0.22;

        sh.haloInner.position.y = sh.crystal.position.y;
        sh.haloInner.rotation.z = elapsed * 2.1 * spinBoost + phase;
        sh.haloInner.rotation.y = elapsed * 0.9 + phase;

        sh.haloOuter.position.y = sh.crystal.position.y;
        sh.haloOuter.rotation.z = -elapsed * 1.65 * spinBoost;
        sh.haloOuter.rotation.y = -elapsed * 0.75 + phase;

        if (sh.turretFireFlash > 0.02) {
          const flare = sh.turretFireFlash;
          sh.haloOuterMat.color.copy(_tsColorWhiteGold);
          sh.haloOuterMat.opacity = 0.8 + flare * 0.2;
          sh.haloOuter.scale.setScalar(1.0 + flare * 0.45);
          sh.crystalMat.emissive.copy(_tsColorWhiteGold);
          sh.crystalMat.emissiveIntensity = 1.6 + flare * 2.2;
          sh.turretFlare.position.y = sh.crystal.position.y;
        } else {
          sh.haloOuterMat.color.copy(sh.team === 1 ? _tsColorGold : _tsColorCrimson);
          sh.haloOuterMat.opacity = 0.65 + Math.sin(elapsed * 3.4 + phase) * 0.14;
          sh.haloOuter.scale.setScalar(1.0);
          sh.crystalMat.emissive.copy(teamColor);
          sh.crystalMat.emissiveIntensity = 1.05 + Math.sin(elapsed * 3.0 + phase) * 0.22;
        }
      }

      // Billowing watchtower & keep pennants
      const baseYaw = sh.team === 1 ? 0 : Math.PI;
      for (let p = 0; p < sh.pennants.length; p++) {
        const flag = sh.pennants[p];
        flag.rotation.y = baseYaw + Math.sin(elapsed * 4.2 + phase + p * 1.1) * 0.24;
        flag.rotation.z = Math.cos(elapsed * 3.1 + phase + p * 0.8) * 0.08;
      }

      // Sanctuary Recovery Fountain Ring (pulses bright emerald/cyan when inFountain is active!)
      const fountainPulse = 0.5 + 0.5 * Math.sin(elapsed * (sh.inFountain ? 6.8 : 2.6) + phase);
      if (sh.inFountain) {
        _tsColorWork.copy(_tsColorEmerald).lerp(_tsColorCyan, 0.35 * fountainPulse);
        sh.fountainRingMat.color.copy(_tsColorWork);
        sh.fountainRingMat.opacity = 0.78 + fountainPulse * 0.22;
        sh.fountainAuraMat.color.copy(_tsColorEmerald);
        sh.fountainAuraMat.opacity = 0.2 + fountainPulse * 0.14;
        sh.fountainRing.scale.setScalar(1.0 + fountainPulse * 0.04);
      } else {
        sh.fountainRingMat.color.copy(sh.team === 1 ? _tsColorEmerald : _tsColorCrimson);
        sh.fountainRingMat.opacity = 0.42 + fountainPulse * 0.18;
        sh.fountainAuraMat.color.copy(teamColor);
        sh.fountainAuraMat.opacity = 0.08 + fountainPulse * 0.04;
        sh.fountainRing.scale.setScalar(1.0);
      }

      // Diegetic 3D Shield Dome & Ground HP Rings reflecting hpRatio & underAttack
      const alarmFlash = 0.5 + 0.5 * Math.sin(elapsed * 14.0 + phase);
      if (sh.hpRatio <= 0.25) {
        _tsColorWork.copy(_tsColorAlarmRed);
      } else if (sh.hpRatio <= 0.5) {
        _tsColorWork.copy(_tsColorAmber);
      } else {
        _tsColorWork.copy(teamColor);
      }

      if (sh.underAttack) {
        _tsColorWork.lerp(_tsColorAlarmRed, 0.55 + alarmFlash * 0.45);
      }

      sh.hpRingMat.color.copy(_tsColorWork);
      sh.hpRingMat.opacity =
        sh.hpRatio <= 0.001
          ? 0.15
          : sh.underAttack || sh.hpRatio <= 0.25
            ? 0.58 + alarmFlash * 0.4
            : 0.74 + Math.sin(elapsed * 2.8 + phase) * 0.1;

      sh.hpCoreRingMat.color.copy(sh.hpRatio <= 0.25 ? _tsColorAlarmRed : _tsColorWork);
      sh.hpCoreRingMat.opacity = Math.max(0.12, sh.hpRatio * 0.65);
      sh.hpCoreRing.scale.setScalar(0.55 + sh.hpRatio * 0.45);

      if (sh.shieldDome.visible) {
        sh.shieldDomeMat.color.copy(_tsColorWork);
        const baseOpacity = 0.11 + sh.hpRatio * 0.13;
        sh.shieldDomeMat.opacity =
          sh.underAttack || sh.hpRatio <= 0.25
            ? baseOpacity + alarmFlash * 0.18
            : baseOpacity + Math.sin(elapsed * 2.4 + phase) * 0.03;
      }
    }

    // Animate 3 Tactical Mid-Map Objective Pedestals (A / B / C)
    const domPulse = this.twinDominationTeam !== 0 ? 0.5 + 0.5 * Math.sin(elapsed * 6.0) : 0;
    for (let i = 0; i < this.tacticalObjectives.length; i++) {
      const obj = this.tacticalObjectives[i];
      if (!obj.visible) continue;
      const phase = i * 2.094;
      const activeSpeed = obj.contested ? 3.2 : obj.capturingTeam !== 0 ? 2.1 : 1.0;

      obj.monolith.position.y = 1.68 + Math.sin(elapsed * 2.6 + phase) * 0.24;
      obj.monolith.rotation.y = elapsed * 1.4 * activeSpeed + phase;
      obj.monolith.rotation.z = Math.sin(elapsed * 1.7 + phase) * 0.16;

      obj.progressRing.rotation.z = elapsed * 1.15 * activeSpeed + phase;
      obj.chevronRing.rotation.z = -elapsed * 1.55 * activeSpeed - phase;

      const beamBaseOpacity = obj.contested
        ? 0.24 + Math.sin(elapsed * 10.0 + phase) * 0.09
        : obj.ownerTeam !== 0
          ? 0.2 + domPulse * 0.14
          : 0.12 + obj.capturePct * 0.16;
      obj.beaconMat.opacity = beamBaseOpacity;
      const beamScaleY = 0.92 + obj.capturePct * 0.18 + domPulse * 0.22;
      obj.beacon.scale.set(1, beamScaleY, 1);

      const auraPulse = 0.5 + 0.5 * Math.sin(elapsed * (obj.contested ? 8.5 : 3.0) + phase);
      obj.auraDiscMat.opacity =
        (obj.contested ? 0.18 : obj.ownerTeam !== 0 ? 0.14 : 0.09) +
        auraPulse * 0.07 +
        obj.capturePct * 0.08;
      obj.outerBoundaryMat.opacity = 0.62 + auraPulse * 0.26;
    }
  }

  private buildMobaBattlefieldLayer(): void {
    this.mobaBattlefieldGroup.visible = false;
    this.group.add(this.mobaBattlefieldGroup);

    const track = <T extends { dispose: () => void }>(res: T): T => {
      this.extraDisposables.push(res);
      return res;
    };

    // -------------------------------------------------------------------------
    // Shared Faction Materials: Marine (Hải Quân) vs Pirate (Hải Tặc)
    // -------------------------------------------------------------------------
    this.mobaMarineMats = {
      stoneMat: track(
        new THREE.MeshToonMaterial({
          color: 0xf1f5f9,
          gradientMap: this.assets.toonGradient3,
        })
      ),
      trimMat: track(
        new THREE.MeshToonMaterial({
          color: 0x1d4ed8,
          gradientMap: this.assets.toonGradient3,
        })
      ),
      accentMat: track(
        new THREE.MeshToonMaterial({
          color: 0x38bdf8,
          gradientMap: this.assets.toonGradient3,
        })
      ),
      pennantMat: track(
        new THREE.MeshBasicMaterial({
          color: 0x38bdf8,
          side: THREE.DoubleSide,
        })
      ),
      goldMat: track(
        new THREE.MeshStandardMaterial({
          color: 0xfacc15,
          emissive: new THREE.Color(0x854d0e),
          emissiveIntensity: 0.3,
          roughness: 0.26,
          metalness: 0.72,
        })
      ),
    };

    this.mobaPirateMats = {
      stoneMat: track(
        new THREE.MeshToonMaterial({
          color: 0x1f1a24,
          gradientMap: this.assets.toonGradient3,
        })
      ),
      trimMat: track(
        new THREE.MeshToonMaterial({
          color: 0xdc2626,
          gradientMap: this.assets.toonGradient3,
        })
      ),
      accentMat: track(
        new THREE.MeshToonMaterial({
          color: 0xf43f5e,
          gradientMap: this.assets.toonGradient3,
        })
      ),
      pennantMat: track(
        new THREE.MeshBasicMaterial({
          color: 0xf43f5e,
          side: THREE.DoubleSide,
        })
      ),
      goldMat: track(
        new THREE.MeshStandardMaterial({
          color: 0xf59e0b,
          emissive: new THREE.Color(0x78350f),
          emissiveIntensity: 0.3,
          roughness: 0.28,
          metalness: 0.68,
        })
      ),
    };

    // -------------------------------------------------------------------------
    // 1. 8 MOBA Turret Actors (6 Lane Turrets + 2 Main Nexuses)
    // -------------------------------------------------------------------------
    const pedestalGeo = track(new THREE.CylinderGeometry(1.75, 2.25, 1.05, 8));
    const collarGeo = track(new THREE.CylinderGeometry(1.42, 1.72, 0.44, 8));
    const pillarGeo = track(new THREE.CylinderGeometry(0.96, 1.32, 3.35, 8));
    const crownGeo = track(new THREE.CylinderGeometry(1.52, 1.12, 0.72, 8));
    const crownBandGeo = track(new THREE.CylinderGeometry(1.58, 1.58, 0.24, 8));
    const crenelGeo = track(new THREE.BoxGeometry(0.42, 0.42, 0.42));

    const spireShaftGeo = track(new THREE.CylinderGeometry(0.36, 0.5, 3.65, 6));
    const spireRoofGeo = track(new THREE.ConeGeometry(0.6, 1.25, 6));
    const spireFinialGeo = track(new THREE.OctahedronGeometry(0.24, 0));
    const pennantGeo = track(new THREE.PlaneGeometry(1.45, 0.66));
    pennantGeo.translate(0.72, 0, 0);

    const marineWingGeo = track(new THREE.BoxGeometry(0.16, 0.16, 1.08));
    const marinePostGeo = track(new THREE.CylinderGeometry(0.08, 0.1, 0.72, 6));
    const pirateSailGeo = track(new THREE.BoxGeometry(0.14, 1.18, 1.52));
    const pirateSkullGeo = track(new THREE.SphereGeometry(0.24, 8, 6));
    const pirateBoneGeo = track(new THREE.BoxGeometry(0.09, 0.09, 0.76));

    const crystalGeo = track(new THREE.OctahedronGeometry(0.72, 0));
    const crystalHaloGeo = track(new THREE.TorusGeometry(1.04, 0.075, 6, 20));
    const fireFlareGeo = track(new THREE.SphereGeometry(1.05, 10, 8));

    const rangeRingGeo = track(new THREE.RingGeometry(0.942, 1.0, 64));
    rangeRingGeo.rotateX(-Math.PI / 2);
    const rangeFillGeo = track(new THREE.CircleGeometry(0.985, 48));
    rangeFillGeo.rotateX(-Math.PI / 2);
    const targetBeamGeo = track(new THREE.CylinderGeometry(0.09, 0.09, 1.0, 8, 1, true));

    const hpBgGeo = track(new THREE.BoxGeometry(MOBA_TOWER_HP_W + 0.18, 0.36, 0.16));
    const hpFillGeo = track(new THREE.BoxGeometry(MOBA_TOWER_HP_W, 0.24, 0.2));
    const hpBadgeGeo = track(new THREE.BoxGeometry(0.3, 0.36, 0.22));
    const hpBgMat = track(
      new THREE.MeshBasicMaterial({
        color: 0x0f172a,
      })
    );

    const rubbleScorchGeo = track(new THREE.CircleGeometry(2.35, 18));
    rubbleScorchGeo.rotateX(-Math.PI / 2);
    const rubbleChunkGeo = track(new THREE.DodecahedronGeometry(0.54, 0));
    const rubbleEmberGeo = track(new THREE.RingGeometry(0.66, 1.52, 16));
    rubbleEmberGeo.rotateX(-Math.PI / 2);
    const rubbleScorchMat = track(
      new THREE.MeshBasicMaterial({
        color: 0x111827,
        transparent: true,
        opacity: 0.72,
        depthWrite: false,
        polygonOffset: true,
        polygonOffsetFactor: -1,
        polygonOffsetUnits: -1,
      })
    );
    const rubbleStoneMat = track(
      new THREE.MeshToonMaterial({
        color: 0x334155,
        gradientMap: this.assets.toonGradient3,
      })
    );
    const pirateBannerSkullMat = track(
      new THREE.MeshToonMaterial({
        color: 0xfef3c7,
        gradientMap: this.assets.toonGradient3,
      })
    );

    for (let i = 0; i < MOBA_TOWER_POOL_SIZE; i++) {
      const root = new THREE.Group();
      root.visible = false;

      const structureGroup = new THREE.Group();
      root.add(structureGroup);

      const stoneMeshes: THREE.Mesh[] = [];
      const trimMeshes: THREE.Mesh[] = [];
      const accentMeshes: THREE.Mesh[] = [];
      const goldMeshes: THREE.Mesh[] = [];
      const pennants: THREE.Mesh[] = [];

      const pedestal = new THREE.Mesh(pedestalGeo, this.mobaMarineMats.stoneMat);
      pedestal.position.y = 0.525;
      pedestal.castShadow = !this.isSoftwareGl;
      pedestal.receiveShadow = true;
      structureGroup.add(pedestal);
      stoneMeshes.push(pedestal);

      const collar = new THREE.Mesh(collarGeo, this.mobaMarineMats.trimMat);
      collar.position.y = 1.24;
      collar.castShadow = !this.isSoftwareGl;
      collar.receiveShadow = true;
      structureGroup.add(collar);
      trimMeshes.push(collar);

      const pillar = new THREE.Mesh(pillarGeo, this.mobaMarineMats.stoneMat);
      pillar.position.y = 3.02;
      pillar.castShadow = !this.isSoftwareGl;
      pillar.receiveShadow = true;
      structureGroup.add(pillar);
      stoneMeshes.push(pillar);

      const crown = new THREE.Mesh(crownGeo, this.mobaMarineMats.trimMat);
      crown.position.y = 4.92;
      crown.castShadow = !this.isSoftwareGl;
      structureGroup.add(crown);
      trimMeshes.push(crown);

      const crownBand = new THREE.Mesh(crownBandGeo, this.mobaMarineMats.goldMat);
      crownBand.position.y = 5.18;
      structureGroup.add(crownBand);
      goldMeshes.push(crownBand);

      const collarAccent = new THREE.Mesh(crownBandGeo, this.mobaMarineMats.accentMat);
      collarAccent.position.y = 1.48;
      collarAccent.scale.set(0.92, 0.72, 0.92);
      structureGroup.add(collarAccent);
      accentMeshes.push(collarAccent);

      for (let c = 0; c < 4; c++) {
        const ca = (c / 4) * Math.PI * 2 + Math.PI / 4;
        const crenel = new THREE.Mesh(crenelGeo, this.mobaMarineMats.stoneMat);
        crenel.position.set(Math.cos(ca) * 1.26, 5.45, Math.sin(ca) * 1.26);
        crenel.rotation.y = -ca;
        structureGroup.add(crenel);
        stoneMeshes.push(crenel);
      }

      // Twin Side Spires for Main Nexus (visible only when tier === 'nexus')
      const nexusSpiresGroup = new THREE.Group();
      nexusSpiresGroup.visible = false;
      const spireSideZ = [-1.9, 1.9];
      for (let s = 0; s < spireSideZ.length; s++) {
        const sz = spireSideZ[s];
        const spireShaft = new THREE.Mesh(spireShaftGeo, this.mobaMarineMats.stoneMat);
        spireShaft.position.set(-0.35, 1.825, sz);
        spireShaft.castShadow = !this.isSoftwareGl;
        nexusSpiresGroup.add(spireShaft);
        stoneMeshes.push(spireShaft);

        const spireRoof = new THREE.Mesh(spireRoofGeo, this.mobaMarineMats.trimMat);
        spireRoof.position.set(-0.35, 4.25, sz);
        nexusSpiresGroup.add(spireRoof);
        trimMeshes.push(spireRoof);

        const spireFinial = new THREE.Mesh(spireFinialGeo, this.mobaMarineMats.goldMat);
        spireFinial.position.set(-0.35, 5.02, sz);
        nexusSpiresGroup.add(spireFinial);
        goldMeshes.push(spireFinial);

        const pennant = new THREE.Mesh(pennantGeo, this.mobaMarineMats.pennantMat);
        pennant.position.set(-0.35, 4.78, sz);
        nexusSpiresGroup.add(pennant);
        pennants.push(pennant);
      }
      structureGroup.add(nexusSpiresGroup);

      // Marine Golden Justice Seagull Crest
      const marineCrestGroup = new THREE.Group();
      marineCrestGroup.position.set(1.22, 3.65, 0);
      const marinePost = new THREE.Mesh(marinePostGeo, this.mobaMarineMats.goldMat);
      marineCrestGroup.add(marinePost);
      const wingL = new THREE.Mesh(marineWingGeo, this.mobaMarineMats.goldMat);
      wingL.position.set(0.08, 0.2, -0.45);
      wingL.rotation.x = 0.42;
      const wingR = new THREE.Mesh(marineWingGeo, this.mobaMarineMats.goldMat);
      wingR.position.set(0.08, 0.2, 0.45);
      wingR.rotation.x = -0.42;
      marineCrestGroup.add(wingL, wingR);
      structureGroup.add(marineCrestGroup);

      // Pirate Yonko Crimson Banner & Gilded Skull Crest
      const pirateCrestGroup = new THREE.Group();
      pirateCrestGroup.position.set(1.24, 3.55, 0);
      pirateCrestGroup.visible = false;
      const pirateSail = new THREE.Mesh(pirateSailGeo, this.mobaPirateMats.trimMat);
      pirateCrestGroup.add(pirateSail);
      const pirateSkull = new THREE.Mesh(pirateSkullGeo, pirateBannerSkullMat);
      pirateSkull.position.set(0.14, 0.14, 0);
      const boneA = new THREE.Mesh(pirateBoneGeo, this.mobaPirateMats.goldMat);
      boneA.position.set(0.11, -0.16, 0);
      boneA.rotation.x = 0.62;
      const boneB = new THREE.Mesh(pirateBoneGeo, this.mobaPirateMats.goldMat);
      boneB.position.set(0.11, -0.16, 0);
      boneB.rotation.x = -0.62;
      pirateCrestGroup.add(pirateSkull, boneA, boneB);
      structureGroup.add(pirateCrestGroup);

      // Floating Rotating Energy Crystal + Orbital Halo + Firing Flare
      const crystalMat = track(
        new THREE.MeshStandardMaterial({
          color: 0x38bdf8,
          emissive: new THREE.Color(0x0284c7),
          emissiveIntensity: 1.15,
          roughness: 0.18,
          metalness: 0.48,
        })
      );
      const crystal = new THREE.Mesh(crystalGeo, crystalMat);
      crystal.position.y = 6.05;
      structureGroup.add(crystal);

      const crystalHaloMat = track(
        new THREE.MeshBasicMaterial({
          color: 0x7dd3fc,
          transparent: true,
          opacity: 0.78,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        })
      );
      const crystalHalo = new THREE.Mesh(crystalHaloGeo, crystalHaloMat);
      crystalHalo.position.y = 6.05;
      crystalHalo.rotation.x = Math.PI * 0.36;
      structureGroup.add(crystalHalo);

      const fireFlareMat = track(
        new THREE.MeshBasicMaterial({
          color: 0xfef08a,
          transparent: true,
          opacity: 0.0,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        })
      );
      const fireFlare = new THREE.Mesh(fireFlareGeo, fireFlareMat);
      fireFlare.position.y = 6.05;
      fireFlare.visible = false;
      structureGroup.add(fireFlare);

      // Crystal-Clear Circular Turret Range Ring + Ground Tint Fill
      const rangeRingMat = track(
        new THREE.MeshBasicMaterial({
          color: 0x38bdf8,
          transparent: true,
          opacity: 0.3,
          side: THREE.DoubleSide,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
          polygonOffset: true,
          polygonOffsetFactor: -3,
          polygonOffsetUnits: -3,
        })
      );
      const rangeRingMesh = new THREE.Mesh(rangeRingGeo, rangeRingMat);
      rangeRingMesh.position.y = 0.068;
      root.add(rangeRingMesh);

      const rangeFillMat = track(
        new THREE.MeshBasicMaterial({
          color: 0x38bdf8,
          transparent: true,
          opacity: 0.03,
          side: THREE.DoubleSide,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
          polygonOffset: true,
          polygonOffsetFactor: -2,
          polygonOffsetUnits: -2,
        })
      );
      const rangeFillMesh = new THREE.Mesh(rangeFillGeo, rangeFillMat);
      rangeFillMesh.position.y = 0.048;
      root.add(rangeFillMesh);

      // 3D Lock-On Laser Line (world space child of mobaBattlefieldGroup)
      const targetBeamMat = track(
        new THREE.MeshBasicMaterial({
          color: 0xef4444,
          transparent: true,
          opacity: 0.92,
          side: THREE.DoubleSide,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        })
      );
      const targetBeamMesh = new THREE.Mesh(targetBeamGeo, targetBeamMat);
      targetBeamMesh.visible = false;
      this.mobaBattlefieldGroup.add(targetBeamMesh);

      // Diegetic 3D Overhead HP Bar
      const hpBarGroup = new THREE.Group();
      hpBarGroup.position.y = 7.45;
      const hpBgMesh = new THREE.Mesh(hpBgGeo, hpBgMat);
      hpBarGroup.add(hpBgMesh);

      const hpFillMat = track(new THREE.MeshBasicMaterial({ color: 0x38bdf8 }));
      const hpFillMesh = new THREE.Mesh(hpFillGeo, hpFillMat);
      hpBarGroup.add(hpFillMesh);

      const hpTeamBadgeMat = track(new THREE.MeshBasicMaterial({ color: 0x38bdf8 }));
      const hpTeamBadge = new THREE.Mesh(hpBadgeGeo, hpTeamBadgeMat);
      hpTeamBadge.position.x = -(MOBA_TOWER_HP_W * 0.5 + 0.26);
      hpBarGroup.add(hpTeamBadge);
      root.add(hpBarGroup);

      // Destroyed Smoldering Cracked Stone Rubble Ring (shown when alive === false)
      const rubbleGroup = new THREE.Group();
      rubbleGroup.visible = false;
      const scorch = new THREE.Mesh(rubbleScorchGeo, rubbleScorchMat);
      scorch.position.y = 0.035;
      rubbleGroup.add(scorch);

      const rubbleEmberMat = track(
        new THREE.MeshBasicMaterial({
          color: 0xea580c,
          transparent: true,
          opacity: 0.5,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
          polygonOffset: true,
          polygonOffsetFactor: -2,
          polygonOffsetUnits: -2,
        })
      );
      const rubbleEmber = new THREE.Mesh(rubbleEmberGeo, rubbleEmberMat);
      rubbleEmber.position.y = 0.055;
      rubbleGroup.add(rubbleEmber);

      for (let r = 0; r < 6; r++) {
        const ra = (r / 6) * Math.PI * 2 + i * 0.35;
        const rad = 1.22 + (r % 2) * 0.42;
        const chunk = new THREE.Mesh(rubbleChunkGeo, rubbleStoneMat);
        chunk.position.set(Math.cos(ra) * rad, 0.24 + (r % 3) * 0.08, Math.sin(ra) * rad);
        chunk.rotation.set(r * 0.7, ra, r * 0.5);
        const cs = 0.78 + (r % 3) * 0.24;
        chunk.scale.set(cs * 1.15, cs * 0.58, cs);
        rubbleGroup.add(chunk);
      }
      root.add(rubbleGroup);

      this.mobaBattlefieldGroup.add(root);

      this.mobaTowerPool.push({
        root,
        structureGroup,
        nexusSpiresGroup,
        marineCrestGroup,
        pirateCrestGroup,
        stoneMeshes,
        trimMeshes,
        accentMeshes,
        goldMeshes,
        pennants,
        crystal,
        crystalMat,
        crystalHalo,
        crystalHaloMat,
        fireFlare,
        fireFlareMat,
        rangeRingMesh,
        rangeRingMat,
        rangeFillMesh,
        rangeFillMat,
        targetBeamMesh,
        targetBeamMat,
        hpBarGroup,
        hpFillMesh,
        hpFillMat,
        hpTeamBadgeMat,
        rubbleGroup,
        rubbleEmberMat,
        active: false,
        team: 1,
        tier: 'outer_top',
        appliedFaction: null,
        x: 0,
        z: 0,
        hpRatio: 1,
        attackRange: 9.5,
        alive: true,
        underAttack: false,
        targetingHero: false,
        fireFlash: 0,
        hasTargetPos: false,
        targetPos: new THREE.Vector3(),
      });
    }

    // -------------------------------------------------------------------------
    // 2. 6+ Lush 3D Tropical Ambush Bushes (mobaBushPool)
    // -------------------------------------------------------------------------
    const bushTuftGeo = track(new THREE.IcosahedronGeometry(1.0, 1));
    const bushGroundGeo = track(new THREE.CircleGeometry(3.45, 24));
    bushGroundGeo.rotateX(-Math.PI / 2);
    const bushStealthRingGeo = track(new THREE.RingGeometry(3.25, 3.65, 36));
    bushStealthRingGeo.rotateX(-Math.PI / 2);
    const bushStealthDiscGeo = track(new THREE.CircleGeometry(3.52, 32));
    bushStealthDiscGeo.rotateX(-Math.PI / 2);

    const bushDeepJadeMat = track(
      new THREE.MeshToonMaterial({
        color: 0x047857,
        gradientMap: this.assets.toonGradient3,
      })
    );
    const bushEmeraldMat = track(
      new THREE.MeshToonMaterial({
        color: 0x10b981,
        gradientMap: this.assets.toonGradient3,
      })
    );
    const bushHighlightMat = track(
      new THREE.MeshToonMaterial({
        color: 0x84cc16,
        gradientMap: this.assets.toonGradient3,
      })
    );
    const bushGroundMat = track(
      new THREE.MeshBasicMaterial({
        color: 0x064e3b,
        transparent: true,
        opacity: 0.44,
        depthWrite: false,
        polygonOffset: true,
        polygonOffsetFactor: -1,
        polygonOffsetUnits: -1,
      })
    );

    const tuftLayout: Array<{
      x: number;
      y: number;
      z: number;
      sx: number;
      sy: number;
      sz: number;
      mat: THREE.MeshToonMaterial;
    }> = [
      { x: 0.0, y: 1.02, z: 0.0, sx: 1.58, sy: 1.16, sz: 1.58, mat: bushDeepJadeMat },
      { x: 1.85, y: 0.88, z: 0.25, sx: 1.32, sy: 1.02, sz: 1.24, mat: bushEmeraldMat },
      { x: 0.65, y: 0.84, z: 1.88, sx: 1.28, sy: 0.96, sz: 1.34, mat: bushDeepJadeMat },
      { x: -1.45, y: 0.9, z: 1.32, sx: 1.36, sy: 1.04, sz: 1.22, mat: bushEmeraldMat },
      { x: -1.88, y: 0.82, z: -0.62, sx: 1.26, sy: 0.94, sz: 1.32, mat: bushDeepJadeMat },
      { x: 0.12, y: 0.92, z: -1.92, sx: 1.38, sy: 1.06, sz: 1.24, mat: bushEmeraldMat },
      { x: 0.86, y: 1.56, z: -0.58, sx: 0.96, sy: 0.72, sz: 0.96, mat: bushHighlightMat },
      { x: -0.92, y: 1.48, z: 0.68, sx: 0.92, sy: 0.7, sz: 0.92, mat: bushHighlightMat },
    ];

    for (let i = 0; i < MOBA_BUSH_POOL_SIZE; i++) {
      const root = new THREE.Group();
      root.visible = false;

      const groundMatMesh = new THREE.Mesh(bushGroundGeo, bushGroundMat);
      groundMatMesh.position.y = 0.036;
      root.add(groundMatMesh);

      const tuftGroup = new THREE.Group();
      for (let t = 0; t < tuftLayout.length; t++) {
        const cfg = tuftLayout[t];
        const tuft = new THREE.Mesh(bushTuftGeo, cfg.mat);
        tuft.position.set(cfg.x, cfg.y, cfg.z);
        tuft.scale.set(cfg.sx, cfg.sy, cfg.sz);
        tuft.rotation.set(t * 0.45, i * 0.9 + t * 0.72, t * 0.28);
        tuft.castShadow = false;
        tuft.receiveShadow = true;
        tuftGroup.add(tuft);
      }
      root.add(tuftGroup);

      const stealthRingMat = track(
        new THREE.MeshBasicMaterial({
          color: 0x34d399,
          transparent: true,
          opacity: 0.16,
          side: THREE.DoubleSide,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
          polygonOffset: true,
          polygonOffsetFactor: -2,
          polygonOffsetUnits: -2,
        })
      );
      const stealthRing = new THREE.Mesh(bushStealthRingGeo, stealthRingMat);
      stealthRing.position.y = 0.075;
      root.add(stealthRing);

      const stealthAuraMat = track(
        new THREE.MeshBasicMaterial({
          color: 0x34d399,
          transparent: true,
          opacity: 0.0,
          side: THREE.DoubleSide,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
          polygonOffset: true,
          polygonOffsetFactor: -1,
          polygonOffsetUnits: -1,
        })
      );
      const stealthAuraDisc = new THREE.Mesh(bushStealthDiscGeo, stealthAuraMat);
      stealthAuraDisc.position.y = 0.052;
      root.add(stealthAuraDisc);

      this.mobaBattlefieldGroup.add(root);

      this.mobaBushPool.push({
        root,
        tuftGroup,
        stealthRing,
        stealthRingMat,
        stealthAuraDisc,
        stealthAuraMat,
        active: false,
        p1Inside: false,
        stealthLerp: 0,
        phase: i * 1.15,
      });
    }

    // -------------------------------------------------------------------------
    // 3. Pooled 3D Marine & Pirate Minions (24 lightweight composite soldiers)
    // -------------------------------------------------------------------------
    const minionTorsoGeo = track(new THREE.BoxGeometry(0.46, 0.72, 0.3));
    const minionHeadGeo = track(new THREE.SphereGeometry(0.21, 5, 4));
    const minionCapGeo = track(new THREE.CylinderGeometry(0.22, 0.24, 0.14, 5));
    const minionBrimGeo = track(new THREE.BoxGeometry(0.32, 0.04, 0.2));
    const minionShoulderGeo = track(new THREE.BoxGeometry(0.6, 0.1, 0.24));
    const minionRifleGeo = track(new THREE.CylinderGeometry(0.038, 0.048, 0.92, 5));
    const minionBandanaGeo = track(new THREE.CylinderGeometry(0.23, 0.22, 0.14, 5));
    const minionBandanaTailGeo = track(new THREE.BoxGeometry(0.1, 0.08, 0.24));
    const minionStripeGeo = track(new THREE.BoxGeometry(0.49, 0.16, 0.33));
    const minionCutlassGeo = track(new THREE.BoxGeometry(0.06, 0.78, 0.13));
    const minionCannonGeo = track(new THREE.CylinderGeometry(0.1, 0.14, 0.78, 5));
    const minionHpBgGeo = track(new THREE.PlaneGeometry(MOBA_MINION_HP_W + 0.08, 0.14));
    const minionHpFillGeo = track(new THREE.PlaneGeometry(MOBA_MINION_HP_W, 0.09));

    this.mobaMarineMinionTorsoMat = track(
      new THREE.MeshToonMaterial({
        color: 0xf8fafc,
        gradientMap: this.assets.toonGradient3,
      })
    );
    this.mobaPirateMinionTorsoMat = track(
      new THREE.MeshToonMaterial({
        color: 0x991b1b,
        gradientMap: this.assets.toonGradient3,
      })
    );
    const minionSkinMat = track(
      new THREE.MeshToonMaterial({
        color: 0xfdba74,
        gradientMap: this.assets.toonGradient3,
      })
    );
    const minionMarineBlueMat = track(
      new THREE.MeshToonMaterial({
        color: 0x1d4ed8,
        gradientMap: this.assets.toonGradient3,
      })
    );
    const minionGoldMat = track(
      new THREE.MeshStandardMaterial({
        color: 0xfacc15,
        roughness: 0.3,
        metalness: 0.65,
      })
    );
    const minionSteelMat = track(
      new THREE.MeshToonMaterial({
        color: 0xcbd5e1,
        gradientMap: this.assets.toonGradient3,
      })
    );
    const minionPirateRedMat = track(
      new THREE.MeshToonMaterial({
        color: 0xdc2626,
        gradientMap: this.assets.toonGradient3,
      })
    );
    const minionPirateBlackMat = track(
      new THREE.MeshToonMaterial({
        color: 0x18181b,
        gradientMap: this.assets.toonGradient3,
      })
    );
    const minionHpBgMat = track(
      new THREE.MeshBasicMaterial({
        color: 0x0f172a,
        side: THREE.DoubleSide,
      })
    );

    for (let i = 0; i < MOBA_MINION_POOL_SIZE; i++) {
      const root = new THREE.Group();
      root.visible = false;

      const bodyRoot = new THREE.Group();
      root.add(bodyRoot);

      const torsoMesh = new THREE.Mesh(minionTorsoGeo, this.mobaMarineMinionTorsoMat);
      torsoMesh.position.y = 0.56;
      bodyRoot.add(torsoMesh);

      const headMesh = new THREE.Mesh(minionHeadGeo, minionSkinMat);
      headMesh.position.y = 1.12;
      bodyRoot.add(headMesh);

      // Marine Kit (blue peaked cap + brim + gold shoulder trim)
      const marineParts = new THREE.Group();
      const mCap = new THREE.Mesh(minionCapGeo, minionMarineBlueMat);
      mCap.position.set(0, 1.31, 0);
      const mBrim = new THREE.Mesh(minionBrimGeo, minionMarineBlueMat);
      mBrim.position.set(0, 1.25, 0.16);
      const mShoulder = new THREE.Mesh(minionShoulderGeo, minionGoldMat);
      mShoulder.position.set(0, 0.88, 0);
      marineParts.add(mCap, mBrim, mShoulder);
      bodyRoot.add(marineParts);

      // Pirate Kit (crimson bandana + knot tail + dark-black vest stripe)
      const pirateParts = new THREE.Group();
      pirateParts.visible = false;
      const pBandana = new THREE.Mesh(minionBandanaGeo, minionPirateRedMat);
      pBandana.position.set(0, 1.26, 0);
      const pTail = new THREE.Mesh(minionBandanaTailGeo, minionPirateRedMat);
      pTail.position.set(0, 1.23, -0.22);
      pTail.rotation.x = -0.3;
      const pStripe = new THREE.Mesh(minionStripeGeo, minionPirateBlackMat);
      pStripe.position.set(0, 0.54, 0);
      pirateParts.add(pBandana, pTail, pStripe);
      bodyRoot.add(pirateParts);

      // Weapon Pivot (rifle for Marine, curved cutlass for Pirate)
      const weaponPivot = new THREE.Group();
      weaponPivot.position.set(0.32, 0.72, 0.14);
      const marineWeapon = new THREE.Mesh(minionRifleGeo, minionSteelMat);
      marineWeapon.rotation.x = Math.PI * 0.42;
      marineWeapon.position.set(0, 0.02, 0.34);
      const pirateWeapon = new THREE.Mesh(minionCutlassGeo, minionSteelMat);
      pirateWeapon.rotation.x = Math.PI * 0.32;
      pirateWeapon.position.set(0, 0.16, 0.28);
      pirateWeapon.visible = false;
      weaponPivot.add(marineWeapon, pirateWeapon);
      bodyRoot.add(weaponPivot);

      // Siege Golden Shoulder Cannon (visible only when kind === 'siege')
      const siegeCannon = new THREE.Mesh(minionCannonGeo, minionGoldMat);
      siegeCannon.rotation.x = Math.PI * 0.46;
      siegeCannon.position.set(-0.32, 0.96, 0.18);
      siegeCannon.visible = false;
      bodyRoot.add(siegeCannon);

      // Miniature Overhead 3D HP Bar (independent of bodyRoot yaw so always readable)
      const hpBarGroup = new THREE.Group();
      hpBarGroup.position.y = 1.78;
      const hpBg = new THREE.Mesh(minionHpBgGeo, minionHpBgMat);
      hpBarGroup.add(hpBg);

      const hpFillMat = track(
        new THREE.MeshBasicMaterial({
          color: 0x38bdf8,
          side: THREE.DoubleSide,
        })
      );
      const hpFillMesh = new THREE.Mesh(minionHpFillGeo, hpFillMat);
      hpFillMesh.position.z = 0.01;
      hpBarGroup.add(hpFillMesh);
      root.add(hpBarGroup);

      this.mobaBattlefieldGroup.add(root);

      this.mobaMinionPool.push({
        root,
        bodyRoot,
        torsoMesh,
        marineParts,
        pirateParts,
        weaponPivot,
        marineWeapon,
        pirateWeapon,
        siegeCannon,
        hpBarGroup,
        hpFillMesh,
        hpFillMat,
        active: false,
        team: 1,
        appliedFaction: null,
        kind: 'melee',
        attacking: false,
        phaseSeed: i * 0.65,
      });
    }

    // -------------------------------------------------------------------------
    // 4. Arena of Valor 3-Lane + Diagonal Grand Line River Terrain Overlay
    //    (Zero z-fighting: y = 0.035..0.055, shared unit geometries, 0 lights)
    // -------------------------------------------------------------------------
    this.mobaBattlefieldGroup.add(this.mobaTerrainOverlayGroup);

    const laneUnitGeo = track(new THREE.PlaneGeometry(1, 1));
    laneUnitGeo.rotateX(-Math.PI / 2);
    const laneJointGeo = track(new THREE.CircleGeometry(0.5, 16));
    laneJointGeo.rotateX(-Math.PI / 2);

    const laneStoneMat = track(
      new THREE.MeshBasicMaterial({
        color: 0xd6c7a8,
        transparent: true,
        opacity: 0.32,
        depthWrite: false,
        polygonOffset: true,
        polygonOffsetFactor: -1,
        polygonOffsetUnits: -1,
      })
    );
    const laneCenterTrimMat = track(
      new THREE.MeshBasicMaterial({
        color: 0xfde68a,
        transparent: true,
        opacity: 0.17,
        depthWrite: false,
        polygonOffset: true,
        polygonOffsetFactor: -2,
        polygonOffsetUnits: -2,
      })
    );

    const addLanePolyline = (
      pts: Array<[number, number]>,
      width: number,
      trimWidth: number
    ): void => {
      for (let s = 0; s < pts.length - 1; s++) {
        const [x1, z1] = pts[s];
        const [x2, z2] = pts[s + 1];
        const dx = x2 - x1;
        const dz = z2 - z1;
        const len = Math.hypot(dx, dz);
        if (len < 0.01) continue;
        const angle = Math.atan2(-dz, dx);
        const mx = (x1 + x2) * 0.5;
        const mz = (z1 + z2) * 0.5;

        const seg = new THREE.Mesh(laneUnitGeo, laneStoneMat);
        seg.position.set(mx, 0.035, mz);
        seg.rotation.y = angle;
        seg.scale.set(len, 1, width);
        this.mobaTerrainOverlayGroup.add(seg);

        const trim = new THREE.Mesh(laneUnitGeo, laneCenterTrimMat);
        trim.position.set(mx, 0.039, mz);
        trim.rotation.y = angle;
        trim.scale.set(len, 1, trimWidth);
        this.mobaTerrainOverlayGroup.add(trim);
      }
      for (let p = 1; p < pts.length - 1; p++) {
        const [px, pz] = pts[p];
        const joint = new THREE.Mesh(laneJointGeo, laneStoneMat);
        joint.position.set(px, 0.0355, pz);
        joint.scale.set(width, 1, width);
        this.mobaTerrainOverlayGroup.add(joint);
      }
    };

    // Mid Lane: diagonal straight corridor Bottom-Left Base <-> Center <-> Top-Right Base
    addLanePolyline(
      [
        [-26, 26],
        [26, -26],
      ],
      4.6,
      0.52
    );

    // Top Lane: Bottom-Left Base -> West edge -> North edge -> Top-Right Base
    addLanePolyline(
      [
        [-26, 26],
        [-34, 12],
        [-35, -8],
        [-27, -25],
        [-10, -34],
        [10, -34],
        [26, -26],
      ],
      4.2,
      0.44
    );

    // Bot Lane: Bottom-Left Base -> South edge -> East edge -> Top-Right Base
    addLanePolyline(
      [
        [-26, 26],
        [-10, 34],
        [10, 34],
        [27, 25],
        [35, 8],
        [34, -12],
        [26, -26],
      ],
      4.2,
      0.44
    );

    // Base Sanctuary Plazas (Bottom-Left Team 1 & Top-Right Team 2)
    const basePlazaGeo = track(new THREE.CircleGeometry(6.6, 32));
    basePlazaGeo.rotateX(-Math.PI / 2);
    const basePlazaRingGeo = track(new THREE.RingGeometry(6.15, 6.75, 36));
    basePlazaRingGeo.rotateX(-Math.PI / 2);
    const t1PlazaMat = track(
      new THREE.MeshBasicMaterial({
        color: 0x0c4a6e,
        transparent: true,
        opacity: 0.34,
        depthWrite: false,
        polygonOffset: true,
        polygonOffsetFactor: -2,
        polygonOffsetUnits: -2,
      })
    );
    const t1PlazaRingMat = track(
      new THREE.MeshBasicMaterial({
        color: 0x38bdf8,
        transparent: true,
        opacity: 0.56,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        polygonOffset: true,
        polygonOffsetFactor: -3,
        polygonOffsetUnits: -3,
      })
    );
    const t2PlazaMat = track(
      new THREE.MeshBasicMaterial({
        color: 0x4c0519,
        transparent: true,
        opacity: 0.34,
        depthWrite: false,
        polygonOffset: true,
        polygonOffsetFactor: -2,
        polygonOffsetUnits: -2,
      })
    );
    const t2PlazaRingMat = track(
      new THREE.MeshBasicMaterial({
        color: 0xf43f5e,
        transparent: true,
        opacity: 0.56,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        polygonOffset: true,
        polygonOffsetFactor: -3,
        polygonOffsetUnits: -3,
      })
    );

    const t1Plaza = new THREE.Mesh(basePlazaGeo, t1PlazaMat);
    t1Plaza.position.set(-26, 0.041, 26);
    const t1PlazaRing = new THREE.Mesh(basePlazaRingGeo, t1PlazaRingMat);
    t1PlazaRing.position.set(-26, 0.046, 26);
    const t2Plaza = new THREE.Mesh(basePlazaGeo, t2PlazaMat);
    t2Plaza.position.set(26, 0.041, -26);
    const t2PlazaRing = new THREE.Mesh(basePlazaRingGeo, t2PlazaRingMat);
    t2PlazaRing.position.set(26, 0.046, -26);
    this.mobaTerrainOverlayGroup.add(t1Plaza, t1PlazaRing, t2Plaza, t2PlazaRing);

    // Diagonal Grand Line River Strip cutting NW (-28.5, -28.5) -> SE (+28.5, +28.5)
    const riverAngle = -Math.PI / 4;
    const riverLen = 80.5;
    const riverBedMat = track(
      new THREE.MeshBasicMaterial({
        color: 0x0e7490,
        transparent: true,
        opacity: 0.52,
        depthWrite: false,
        polygonOffset: true,
        polygonOffsetFactor: -2,
        polygonOffsetUnits: -2,
      })
    );
    const riverBed = new THREE.Mesh(laneUnitGeo, riverBedMat);
    riverBed.position.set(0, 0.042, 0);
    riverBed.rotation.y = riverAngle;
    riverBed.scale.set(riverLen, 1, 6.4);
    this.mobaTerrainOverlayGroup.add(riverBed);

    this.mobaRiverCurrentMat = track(
      new THREE.MeshBasicMaterial({
        color: 0x22d3ee,
        transparent: true,
        opacity: 0.34,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        polygonOffset: true,
        polygonOffsetFactor: -3,
        polygonOffsetUnits: -3,
      })
    );
    this.mobaRiverCurrentMesh = new THREE.Mesh(laneUnitGeo, this.mobaRiverCurrentMat);
    this.mobaRiverCurrentMesh.position.set(0, 0.046, 0);
    this.mobaRiverCurrentMesh.rotation.y = riverAngle;
    this.mobaRiverCurrentMesh.scale.set(riverLen - 2.0, 1, 3.1);
    this.mobaTerrainOverlayGroup.add(this.mobaRiverCurrentMesh);

    this.mobaRiverFoamMat = track(
      new THREE.MeshBasicMaterial({
        color: 0xa5f3fc,
        transparent: true,
        opacity: 0.34,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        polygonOffset: true,
        polygonOffsetFactor: -3,
        polygonOffsetUnits: -3,
      })
    );
    // Twin river shoreline foam rails perpendicular to NW->SE diagonal
    const perpOffset = 3.15 * Math.SQRT1_2;
    const foamN = new THREE.Mesh(laneUnitGeo, this.mobaRiverFoamMat);
    foamN.position.set(perpOffset, 0.047, -perpOffset);
    foamN.rotation.y = riverAngle;
    foamN.scale.set(riverLen - 1.5, 1, 0.34);
    const foamS = new THREE.Mesh(laneUnitGeo, this.mobaRiverFoamMat);
    foamS.position.set(-perpOffset, 0.047, perpOffset);
    foamS.rotation.y = riverAngle;
    foamS.scale.set(riverLen - 1.5, 1, 0.34);
    this.mobaTerrainOverlayGroup.add(foamN, foamS);

    // Grand Line Center Compass Medallion (Mid Lane x River intersection)
    const centerMedallionGeo = track(new THREE.RingGeometry(2.65, 3.18, 32));
    centerMedallionGeo.rotateX(-Math.PI / 2);
    const centerMedallionMat = track(
      new THREE.MeshBasicMaterial({
        color: 0xfacc15,
        transparent: true,
        opacity: 0.36,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        polygonOffset: true,
        polygonOffsetFactor: -4,
        polygonOffsetUnits: -4,
      })
    );
    const centerMedallion = new THREE.Mesh(centerMedallionGeo, centerMedallionMat);
    centerMedallion.position.set(0, 0.052, 0);
    this.mobaTerrainOverlayGroup.add(centerMedallion);

    // 2 Carved Boss Pit Alcoves flanking the River (NW King Kong Pit & SE Sea Dragon Pit)
    const pitFloorGeo = track(new THREE.CircleGeometry(5.35, 32));
    pitFloorGeo.rotateX(-Math.PI / 2);
    const pitOuterRingGeo = track(new THREE.RingGeometry(4.85, 5.6, 36));
    pitOuterRingGeo.rotateX(-Math.PI / 2);
    const pitInnerRingGeo = track(new THREE.RingGeometry(2.85, 3.35, 28));
    pitInnerRingGeo.rotateX(-Math.PI / 2);
    const pitStoneGeo = track(new THREE.DodecahedronGeometry(0.95, 0));

    // NW Pit: Purple-Obsidian King Kong Pit (#9333ea)
    this.mobaKingKongPitGroup.position.set(-14.5, 0, -14.5);
    const kkPitFloorMat = track(
      new THREE.MeshBasicMaterial({
        color: 0x1e0a3c,
        transparent: true,
        opacity: 0.62,
        depthWrite: false,
        polygonOffset: true,
        polygonOffsetFactor: -2,
        polygonOffsetUnits: -2,
      })
    );
    this.mobaKingKongPitOuterMat = track(
      new THREE.MeshBasicMaterial({
        color: 0x9333ea,
        transparent: true,
        opacity: 0.78,
        side: THREE.DoubleSide,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        polygonOffset: true,
        polygonOffsetFactor: -3,
        polygonOffsetUnits: -3,
      })
    );
    this.mobaKingKongPitInnerMat = track(
      new THREE.MeshBasicMaterial({
        color: 0xc084fc,
        transparent: true,
        opacity: 0.56,
        side: THREE.DoubleSide,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        polygonOffset: true,
        polygonOffsetFactor: -4,
        polygonOffsetUnits: -4,
      })
    );
    const kkPitStoneMat = track(
      new THREE.MeshToonMaterial({
        color: 0x3b0764,
        gradientMap: this.assets.toonGradient3,
      })
    );
    const kkPitFloor = new THREE.Mesh(pitFloorGeo, kkPitFloorMat);
    kkPitFloor.position.y = 0.048;
    const kkPitOuter = new THREE.Mesh(pitOuterRingGeo, this.mobaKingKongPitOuterMat);
    kkPitOuter.position.y = 0.052;
    this.mobaKingKongPitInnerMesh = new THREE.Mesh(pitInnerRingGeo, this.mobaKingKongPitInnerMat);
    this.mobaKingKongPitInnerMesh.position.y = 0.055;
    this.mobaKingKongPitGroup.add(kkPitFloor, kkPitOuter, this.mobaKingKongPitInnerMesh);
    for (let s = 0; s < 5; s++) {
      // Back alcove wall arc facing NW away from center river
      const a = Math.PI * 0.85 + (s / 4) * Math.PI * 0.8;
      const st = new THREE.Mesh(pitStoneGeo, kkPitStoneMat);
      st.position.set(Math.cos(a) * 5.65, 0.52 + (s % 2) * 0.18, Math.sin(a) * 5.65);
      st.scale.set(1.25, 0.85 + (s % 2) * 0.25, 1.05);
      st.rotation.set(s * 0.4, a, s * 0.3);
      this.mobaKingKongPitGroup.add(st);
    }
    this.mobaTerrainOverlayGroup.add(this.mobaKingKongPitGroup);

    // SE Pit: Gilded Amber-Gold Sea King Dragon Pit (#f59e0b)
    this.mobaDragonPitGroup.position.set(14.5, 0, 14.5);
    const sdPitFloorMat = track(
      new THREE.MeshBasicMaterial({
        color: 0x3b1806,
        transparent: true,
        opacity: 0.6,
        depthWrite: false,
        polygonOffset: true,
        polygonOffsetFactor: -2,
        polygonOffsetUnits: -2,
      })
    );
    this.mobaDragonPitOuterMat = track(
      new THREE.MeshBasicMaterial({
        color: 0xf59e0b,
        transparent: true,
        opacity: 0.78,
        side: THREE.DoubleSide,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        polygonOffset: true,
        polygonOffsetFactor: -3,
        polygonOffsetUnits: -3,
      })
    );
    this.mobaDragonPitInnerMat = track(
      new THREE.MeshBasicMaterial({
        color: 0xfde047,
        transparent: true,
        opacity: 0.56,
        side: THREE.DoubleSide,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        polygonOffset: true,
        polygonOffsetFactor: -4,
        polygonOffsetUnits: -4,
      })
    );
    const sdPitStoneMat = track(
      new THREE.MeshToonMaterial({
        color: 0x92400e,
        gradientMap: this.assets.toonGradient3,
      })
    );
    const sdPitFloor = new THREE.Mesh(pitFloorGeo, sdPitFloorMat);
    sdPitFloor.position.y = 0.048;
    const sdPitOuter = new THREE.Mesh(pitOuterRingGeo, this.mobaDragonPitOuterMat);
    sdPitOuter.position.y = 0.052;
    this.mobaDragonPitInnerMesh = new THREE.Mesh(pitInnerRingGeo, this.mobaDragonPitInnerMat);
    this.mobaDragonPitInnerMesh.position.y = 0.055;
    this.mobaDragonPitGroup.add(sdPitFloor, sdPitOuter, this.mobaDragonPitInnerMesh);

    // Animated swirling turquoise-white ocean splash ring for Episode 1 Lord of the Coast
    const splashTex = track(createSeaKingOceanSplashTexture());
    const splashOuterGeo = track(new THREE.CircleGeometry(4.95, 36));
    splashOuterGeo.rotateX(-Math.PI / 2);
    const splashFoamGeo = track(new THREE.CircleGeometry(3.85, 32));
    splashFoamGeo.rotateX(-Math.PI / 2);
    const splashCrestGeo = track(new THREE.ConeGeometry(0.68, 1.38, 4, 1, true));

    this.mobaDragonSplashOuterMat = track(
      new THREE.MeshBasicMaterial({
        map: splashTex,
        color: 0x22d3ee,
        transparent: true,
        opacity: 0.72,
        side: THREE.DoubleSide,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        polygonOffset: true,
        polygonOffsetFactor: -4,
        polygonOffsetUnits: -4,
      })
    );
    this.mobaDragonSplashOuterMesh = new THREE.Mesh(splashOuterGeo, this.mobaDragonSplashOuterMat);
    this.mobaDragonSplashOuterMesh.position.y = 0.059;
    this.mobaDragonPitGroup.add(this.mobaDragonSplashOuterMesh);

    this.mobaDragonSplashFoamMat = track(
      new THREE.MeshBasicMaterial({
        map: splashTex,
        color: 0xecfeff,
        transparent: true,
        opacity: 0.66,
        side: THREE.DoubleSide,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        polygonOffset: true,
        polygonOffsetFactor: -5,
        polygonOffsetUnits: -5,
      })
    );
    this.mobaDragonSplashFoamMesh = new THREE.Mesh(splashFoamGeo, this.mobaDragonSplashFoamMat);
    this.mobaDragonSplashFoamMesh.position.y = 0.065;
    this.mobaDragonPitGroup.add(this.mobaDragonSplashFoamMesh);

    this.mobaDragonSplashCrestMat = track(
      new THREE.MeshBasicMaterial({
        color: 0xa5f3fc,
        transparent: true,
        opacity: 0.42,
        side: THREE.DoubleSide,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    this.mobaDragonSplashCrestGroup = new THREE.Group();
    for (let w = 0; w < 8; w++) {
      const wa = (w / 8) * Math.PI * 2;
      const crest = new THREE.Mesh(splashCrestGeo, this.mobaDragonSplashCrestMat);
      crest.position.set(Math.cos(wa) * 2.55, 0.36 + (w % 2) * 0.14, Math.sin(wa) * 2.55);
      crest.rotation.y = -wa + Math.PI * 0.5;
      crest.rotation.x = 0.56;
      crest.scale.set(1.15, 0.78 + (w % 2) * 0.28, 0.34);
      this.mobaDragonSplashCrestGroup.add(crest);
    }
    this.mobaDragonPitGroup.add(this.mobaDragonSplashCrestGroup);

    for (let s = 0; s < 5; s++) {
      // Back alcove wall arc facing SE away from center river
      const a = -Math.PI * 0.15 + (s / 4) * Math.PI * 0.8;
      const st = new THREE.Mesh(pitStoneGeo, sdPitStoneMat);
      st.position.set(Math.cos(a) * 5.65, 0.52 + (s % 2) * 0.18, Math.sin(a) * 5.65);
      st.scale.set(1.25, 0.85 + (s % 2) * 0.25, 1.05);
      st.rotation.set(s * 0.4, a, s * 0.3);
      this.mobaDragonPitGroup.add(st);
    }
    this.mobaTerrainOverlayGroup.add(this.mobaDragonPitGroup);

    // -------------------------------------------------------------------------
    // 5. 8 Pooled 3D One Piece Jungle Monsters & Epic Bosses (mobaMonsterPool)
    //    (Shared geometries & materials across all 8 slots — 0 runtime allocs!)
    // -------------------------------------------------------------------------
    // Shared King Kong Gorilla Geometries & Materials
    const kkTorsoGeo = track(new THREE.CylinderGeometry(1.18, 0.82, 1.85, 8));
    const kkChestPlateGeo = track(new THREE.BoxGeometry(1.72, 1.02, 0.92));
    const kkLegGeo = track(new THREE.CylinderGeometry(0.42, 0.38, 0.95, 7));
    const kkShoulderGeo = track(new THREE.SphereGeometry(0.68, 8, 6));
    const kkUpperArmGeo = track(new THREE.CylinderGeometry(0.36, 0.42, 1.25, 7));
    const kkFistGeo = track(new THREE.DodecahedronGeometry(0.56, 0));
    const kkKnuckleBandGeo = track(new THREE.TorusGeometry(0.48, 0.08, 6, 12));
    const kkHeadGeo = track(new THREE.BoxGeometry(0.92, 0.84, 0.92));
    const kkJawGeo = track(new THREE.BoxGeometry(0.76, 0.36, 0.66));
    const kkEyeGeo = track(new THREE.BoxGeometry(0.2, 0.11, 0.08));
    const kkCrownBandGeo = track(new THREE.CylinderGeometry(0.54, 0.5, 0.24, 8));
    const kkHornGeo = track(new THREE.ConeGeometry(0.16, 0.72, 6));
    const kkManeSpikeGeo = track(new THREE.ConeGeometry(0.24, 0.95, 5));
    const kkHaloGeo = track(new THREE.TorusGeometry(1.25, 0.09, 6, 24));

    const kkObsidianMat = track(
      new THREE.MeshToonMaterial({
        color: 0x261046,
        gradientMap: this.assets.toonGradient3,
      })
    );
    const kkArmorVioletMat = track(
      new THREE.MeshToonMaterial({
        color: 0x581c87,
        gradientMap: this.assets.toonGradient3,
      })
    );
    const kkHakiGlowMat = track(
      new THREE.MeshBasicMaterial({
        color: 0xc084fc,
      })
    );
    const kkEyeCrimsonMat = track(
      new THREE.MeshBasicMaterial({
        color: 0xf43f5e,
      })
    );
    const kkCrownGoldMat = track(
      new THREE.MeshStandardMaterial({
        color: 0xfacc15,
        emissive: new THREE.Color(0x92400e),
        emissiveIntensity: 0.45,
        roughness: 0.24,
        metalness: 0.74,
      })
    );
    const kkHornIvoryMat = track(
      new THREE.MeshToonMaterial({
        color: 0xfef3c7,
        gradientMap: this.assets.toonGradient3,
      })
    );

    // Shared Golden Sea King Dragon Geometries & Materials
    const sdSegGeo = track(new THREE.SphereGeometry(0.68, 8, 6));
    const sdBellyGeo = track(new THREE.SphereGeometry(0.52, 7, 5));
    const sdFinGeo = track(new THREE.ConeGeometry(0.2, 0.78, 4));
    const sdHeadGeo = track(new THREE.BoxGeometry(0.86, 0.64, 1.32));
    const sdSnoutGeo = track(new THREE.BoxGeometry(0.62, 0.42, 0.78));
    const sdHornGeo = track(new THREE.ConeGeometry(0.11, 0.88, 5));
    const sdWhiskerGeo = track(new THREE.BoxGeometry(0.06, 0.06, 1.15));
    const sdWingGeo = track(new THREE.BoxGeometry(1.55, 0.1, 0.82));

    const sdGoldMat = track(
      new THREE.MeshStandardMaterial({
        color: 0xf59e0b,
        emissive: new THREE.Color(0x92400e),
        emissiveIntensity: 0.38,
        roughness: 0.26,
        metalness: 0.62,
      })
    );
    const sdEmeraldMat = track(
      new THREE.MeshToonMaterial({
        color: 0x10b981,
        gradientMap: this.assets.toonGradient3,
      })
    );
    const sdAmberGlowMat = track(
      new THREE.MeshBasicMaterial({
        color: 0xfef08a,
      })
    );

    // Shared Red Buff (Fire Gorilla) & Blue Buff (Sea King Guardian) & Small Camp Geometries
    const buffTorsoGeo = track(new THREE.CylinderGeometry(0.82, 0.6, 1.32, 8));
    const buffShoulderGeo = track(new THREE.SphereGeometry(0.46, 7, 6));
    const buffArmGeo = track(new THREE.BoxGeometry(0.38, 1.05, 0.38));
    const buffHeadGeo = track(new THREE.BoxGeometry(0.66, 0.58, 0.66));
    const buffCrestGeo = track(new THREE.ConeGeometry(0.22, 0.72, 5));

    const rbCrimsonMat = track(
      new THREE.MeshToonMaterial({
        color: 0xb91c1c,
        gradientMap: this.assets.toonGradient3,
      })
    );
    const rbMagmaMat = track(
      new THREE.MeshStandardMaterial({
        color: 0xf97316,
        emissive: new THREE.Color(0xea580c),
        emissiveIntensity: 0.7,
        roughness: 0.3,
        metalness: 0.35,
      })
    );
    const bbSapphireMat = track(
      new THREE.MeshToonMaterial({
        color: 0x1e3a8a,
        gradientMap: this.assets.toonGradient3,
      })
    );
    const bbCyanGlowMat = track(
      new THREE.MeshStandardMaterial({
        color: 0x38bdf8,
        emissive: new THREE.Color(0x0284c7),
        emissiveIntensity: 0.75,
        roughness: 0.22,
        metalness: 0.45,
      })
    );

    const scBodyGeo = track(new THREE.BoxGeometry(0.76, 0.54, 1.24));
    const scHeadGeo = track(new THREE.BoxGeometry(0.5, 0.44, 0.62));
    const scEarGeo = track(new THREE.ConeGeometry(0.11, 0.32, 4));
    const scTailGeo = track(new THREE.ConeGeometry(0.14, 0.66, 5));
    const scFurMat = track(
      new THREE.MeshToonMaterial({
        color: 0x92400e,
        gradientMap: this.assets.toonGradient3,
      })
    );
    const scManeMat = track(
      new THREE.MeshToonMaterial({
        color: 0xd97706,
        gradientMap: this.assets.toonGradient3,
      })
    );

    // Shared Monster Aura & Overhead HP Bar Geometries
    const monsterAuraRingGeo = track(new THREE.RingGeometry(1.55, 1.95, 28));
    monsterAuraRingGeo.rotateX(-Math.PI / 2);
    const monsterAuraDiscGeo = track(new THREE.CircleGeometry(1.82, 24));
    monsterAuraDiscGeo.rotateX(-Math.PI / 2);
    const monsterHpBgGeo = track(new THREE.BoxGeometry(MOBA_MONSTER_HP_W + 0.16, 0.3, 0.14));
    const monsterHpFillGeo = track(new THREE.BoxGeometry(MOBA_MONSTER_HP_W, 0.2, 0.18));

    for (let i = 0; i < MOBA_MONSTER_POOL_SIZE; i++) {
      const root = new THREE.Group();
      root.visible = false;

      const bodyRoot = new THREE.Group();
      root.add(bodyRoot);

      // --- 5a. King Kong Rig (Purple-Obsidian Giant Ape + Horned Crown + Haki Mane) ---
      const kingKongGroup = new THREE.Group();
      const kkLegL = new THREE.Mesh(kkLegGeo, kkObsidianMat);
      kkLegL.position.set(-0.62, 0.48, 0);
      const kkLegR = new THREE.Mesh(kkLegGeo, kkObsidianMat);
      kkLegR.position.set(0.62, 0.48, 0);
      const kkTorso = new THREE.Mesh(kkTorsoGeo, kkObsidianMat);
      kkTorso.position.set(0, 1.72, 0);
      kkTorso.castShadow = !this.isSoftwareGl;
      const kkChest = new THREE.Mesh(kkChestPlateGeo, kkArmorVioletMat);
      kkChest.position.set(0, 1.88, 0.28);
      const kkShL = new THREE.Mesh(kkShoulderGeo, kkArmorVioletMat);
      kkShL.position.set(-1.26, 2.38, 0.05);
      const kkShR = new THREE.Mesh(kkShoulderGeo, kkArmorVioletMat);
      kkShR.position.set(1.26, 2.38, 0.05);

      const kkLeftArm = new THREE.Group();
      kkLeftArm.position.set(-1.42, 2.28, 0.12);
      const kkArmLMesh = new THREE.Mesh(kkUpperArmGeo, kkObsidianMat);
      kkArmLMesh.position.set(-0.1, -0.62, 0.12);
      const kkFistL = new THREE.Mesh(kkFistGeo, kkArmorVioletMat);
      kkFistL.position.set(-0.14, -1.32, 0.24);
      const kkBandL = new THREE.Mesh(kkKnuckleBandGeo, kkHakiGlowMat);
      kkBandL.position.set(-0.14, -1.14, 0.22);
      kkBandL.rotation.x = Math.PI / 2;
      kkLeftArm.add(kkArmLMesh, kkFistL, kkBandL);

      const kkRightArm = new THREE.Group();
      kkRightArm.position.set(1.42, 2.28, 0.12);
      const kkArmRMesh = new THREE.Mesh(kkUpperArmGeo, kkObsidianMat);
      kkArmRMesh.position.set(0.1, -0.62, 0.12);
      const kkFistR = new THREE.Mesh(kkFistGeo, kkArmorVioletMat);
      kkFistR.position.set(0.14, -1.32, 0.24);
      const kkBandR = new THREE.Mesh(kkKnuckleBandGeo, kkHakiGlowMat);
      kkBandR.position.set(0.14, -1.14, 0.22);
      kkBandR.rotation.x = Math.PI / 2;
      kkRightArm.add(kkArmRMesh, kkFistR, kkBandR);

      const kkHead = new THREE.Mesh(kkHeadGeo, kkObsidianMat);
      kkHead.position.set(0, 2.86, 0.26);
      const kkJaw = new THREE.Mesh(kkJawGeo, kkArmorVioletMat);
      kkJaw.position.set(0, 2.52, 0.44);
      const kkEyeL = new THREE.Mesh(kkEyeGeo, kkEyeCrimsonMat);
      kkEyeL.position.set(-0.22, 2.92, 0.74);
      const kkEyeR = new THREE.Mesh(kkEyeGeo, kkEyeCrimsonMat);
      kkEyeR.position.set(0.22, 2.92, 0.74);
      const kkCrown = new THREE.Mesh(kkCrownBandGeo, kkCrownGoldMat);
      kkCrown.position.set(0, 3.36, 0.24);
      const kkHornL = new THREE.Mesh(kkHornGeo, kkHornIvoryMat);
      kkHornL.position.set(-0.56, 3.68, 0.22);
      kkHornL.rotation.z = 0.58;
      const kkHornR = new THREE.Mesh(kkHornGeo, kkHornIvoryMat);
      kkHornR.position.set(0.56, 3.68, 0.22);
      kkHornR.rotation.z = -0.58;

      kingKongGroup.add(
        kkLegL,
        kkLegR,
        kkTorso,
        kkChest,
        kkShL,
        kkShR,
        kkLeftArm,
        kkRightArm,
        kkHead,
        kkJaw,
        kkEyeL,
        kkEyeR,
        kkCrown,
        kkHornL,
        kkHornR
      );

      // Jagged Conqueror Haki mane spikes fanning behind shoulders
      for (let sp = 0; sp < 5; sp++) {
        const frac = (sp - 2) / 2;
        const spike = new THREE.Mesh(
          kkManeSpikeGeo,
          sp % 2 === 0 ? kkObsidianMat : kkHakiGlowMat
        );
        spike.position.set(frac * 1.15, 2.72 - Math.abs(frac) * 0.22, -0.52);
        spike.rotation.set(-0.55, 0, -frac * 0.48);
        kingKongGroup.add(spike);
      }

      // Supreme 15-Min Blazing Violet-Gold Crown Halo
      const kkSupremeHaloMat = track(
        new THREE.MeshBasicMaterial({
          color: 0xfacc15,
          transparent: true,
          opacity: 0.88,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        })
      );
      const kkSupremeHalo = new THREE.Mesh(kkHaloGeo, kkSupremeHaloMat);
      kkSupremeHalo.position.set(0, 3.72, 0.16);
      kkSupremeHalo.rotation.x = Math.PI * 0.38;
      kkSupremeHalo.visible = false;
      bodyRoot.add(kkSupremeHalo);

      kingKongGroup.visible = false;
      bodyRoot.add(kingKongGroup);

      // --- 5b. Golden Sea King Dragon Rig (Eastern Coiled Dragon) ---
      const seaDragonGroup = new THREE.Group();
      const coilCoords: Array<[number, number, number, number]> = [
        [0.0, 0.62, -1.15, 0.85],
        [-0.78, 0.92, -0.52, 0.96],
        [0.64, 1.38, -0.1, 1.05],
        [-0.36, 1.98, 0.22, 0.94],
        [0.0, 2.58, 0.42, 0.84],
      ];
      for (let c = 0; c < coilCoords.length; c++) {
        const [cx, cy, cz, cs] = coilCoords[c];
        const seg = new THREE.Mesh(sdSegGeo, sdGoldMat);
        seg.position.set(cx, cy, cz);
        seg.scale.setScalar(cs);
        seg.castShadow = !this.isSoftwareGl;
        seaDragonGroup.add(seg);

        const belly = new THREE.Mesh(sdBellyGeo, sdEmeraldMat);
        belly.position.set(cx, cy - 0.12, cz + 0.26);
        belly.scale.setScalar(cs * 0.88);
        seaDragonGroup.add(belly);

        const fin = new THREE.Mesh(sdFinGeo, sdAmberGlowMat);
        fin.position.set(cx, cy + 0.62 * cs, cz - 0.18);
        fin.rotation.x = -0.55;
        seaDragonGroup.add(fin);
      }

      const sdHeadPivot = new THREE.Group();
      sdHeadPivot.position.set(0, 2.95, 0.62);
      const sdHead = new THREE.Mesh(sdHeadGeo, sdGoldMat);
      const sdSnout = new THREE.Mesh(sdSnoutGeo, sdEmeraldMat);
      sdSnout.position.set(0, -0.06, 0.84);
      const sdEyeL = new THREE.Mesh(kkEyeGeo, sdAmberGlowMat);
      sdEyeL.position.set(-0.34, 0.14, 0.56);
      const sdEyeR = new THREE.Mesh(kkEyeGeo, sdAmberGlowMat);
      sdEyeR.position.set(0.34, 0.14, 0.56);
      const sdHornL = new THREE.Mesh(sdHornGeo, kkCrownGoldMat);
      sdHornL.position.set(-0.32, 0.58, -0.22);
      sdHornL.rotation.set(-0.45, 0, 0.35);
      const sdHornR = new THREE.Mesh(sdHornGeo, kkCrownGoldMat);
      sdHornR.position.set(0.32, 0.58, -0.22);
      sdHornR.rotation.set(-0.45, 0, -0.35);
      const sdWhiskL = new THREE.Mesh(sdWhiskerGeo, sdAmberGlowMat);
      sdWhiskL.position.set(-0.56, -0.14, 0.88);
      sdWhiskL.rotation.y = -0.52;
      const sdWhiskR = new THREE.Mesh(sdWhiskerGeo, sdAmberGlowMat);
      sdWhiskR.position.set(0.56, -0.14, 0.88);
      sdWhiskR.rotation.y = 0.52;
      sdHeadPivot.add(sdHead, sdSnout, sdEyeL, sdEyeR, sdHornL, sdHornR, sdWhiskL, sdWhiskR);
      seaDragonGroup.add(sdHeadPivot);

      const sdLeftWing = new THREE.Group();
      sdLeftWing.position.set(-0.78, 2.12, 0.1);
      const sdWingLMesh = new THREE.Mesh(sdWingGeo, sdGoldMat);
      sdWingLMesh.position.set(-0.75, 0.12, -0.12);
      sdWingLMesh.rotation.z = 0.22;
      sdLeftWing.add(sdWingLMesh);

      const sdRightWing = new THREE.Group();
      sdRightWing.position.set(0.78, 2.12, 0.1);
      const sdWingRMesh = new THREE.Mesh(sdWingGeo, sdGoldMat);
      sdWingRMesh.position.set(0.75, 0.12, -0.12);
      sdWingRMesh.rotation.z = -0.22;
      sdRightWing.add(sdWingRMesh);
      seaDragonGroup.add(sdLeftWing, sdRightWing);

      seaDragonGroup.visible = false;
      bodyRoot.add(seaDragonGroup);

      // --- 5c. Red Buff Rig (Fire Gorilla / Bepo Flame Beast) ---
      const redBuffGroup = new THREE.Group();
      const rbTorso = new THREE.Mesh(buffTorsoGeo, rbCrimsonMat);
      rbTorso.position.y = 1.05;
      const rbShL = new THREE.Mesh(buffShoulderGeo, rbMagmaMat);
      rbShL.position.set(-0.88, 1.56, 0);
      const rbShR = new THREE.Mesh(buffShoulderGeo, rbMagmaMat);
      rbShR.position.set(0.88, 1.56, 0);
      const rbHead = new THREE.Mesh(buffHeadGeo, rbCrimsonMat);
      rbHead.position.set(0, 1.92, 0.16);
      const rbCrest = new THREE.Mesh(buffCrestGeo, rbMagmaMat);
      rbCrest.position.set(0, 2.48, 0.08);
      const rbEyeL = new THREE.Mesh(kkEyeGeo, sdAmberGlowMat);
      rbEyeL.position.set(-0.17, 1.96, 0.5);
      const rbEyeR = new THREE.Mesh(kkEyeGeo, sdAmberGlowMat);
      rbEyeR.position.set(0.17, 1.96, 0.5);
      const rbLeftArm = new THREE.Group();
      rbLeftArm.position.set(-0.98, 1.48, 0.1);
      const rbArmL = new THREE.Mesh(buffArmGeo, rbMagmaMat);
      rbArmL.position.y = -0.5;
      rbLeftArm.add(rbArmL);
      const rbRightArm = new THREE.Group();
      rbRightArm.position.set(0.98, 1.48, 0.1);
      const rbArmR = new THREE.Mesh(buffArmGeo, rbMagmaMat);
      rbArmR.position.y = -0.5;
      rbRightArm.add(rbArmR);
      redBuffGroup.add(
        rbTorso,
        rbShL,
        rbShR,
        rbHead,
        rbCrest,
        rbEyeL,
        rbEyeR,
        rbLeftArm,
        rbRightArm
      );
      redBuffGroup.visible = false;
      bodyRoot.add(redBuffGroup);

      // --- 5d. Blue Buff Rig (Sea King / Haki Guardian) ---
      const blueBuffGroup = new THREE.Group();
      const bbTorso = new THREE.Mesh(buffTorsoGeo, bbSapphireMat);
      bbTorso.position.y = 1.05;
      const bbShL = new THREE.Mesh(buffShoulderGeo, bbCyanGlowMat);
      bbShL.position.set(-0.88, 1.56, 0);
      const bbShR = new THREE.Mesh(buffShoulderGeo, bbCyanGlowMat);
      bbShR.position.set(0.88, 1.56, 0);
      const bbHead = new THREE.Mesh(buffHeadGeo, bbSapphireMat);
      bbHead.position.set(0, 1.92, 0.16);
      const bbCrest = new THREE.Mesh(buffCrestGeo, bbCyanGlowMat);
      bbCrest.position.set(0, 2.5, 0.08);
      const bbEyeL = new THREE.Mesh(kkEyeGeo, bbCyanGlowMat);
      bbEyeL.position.set(-0.17, 1.96, 0.5);
      const bbEyeR = new THREE.Mesh(kkEyeGeo, bbCyanGlowMat);
      bbEyeR.position.set(0.17, 1.96, 0.5);
      const bbLeftArm = new THREE.Group();
      bbLeftArm.position.set(-0.98, 1.48, 0.1);
      const bbArmL = new THREE.Mesh(buffArmGeo, bbCyanGlowMat);
      bbArmL.position.y = -0.5;
      bbLeftArm.add(bbArmL);
      const bbRightArm = new THREE.Group();
      bbRightArm.position.set(0.98, 1.48, 0.1);
      const bbArmR = new THREE.Mesh(buffArmGeo, bbCyanGlowMat);
      bbArmR.position.y = -0.5;
      bbRightArm.add(bbArmR);
      blueBuffGroup.add(
        bbTorso,
        bbShL,
        bbShR,
        bbHead,
        bbCrest,
        bbEyeL,
        bbEyeR,
        bbLeftArm,
        bbRightArm
      );
      blueBuffGroup.visible = false;
      bodyRoot.add(blueBuffGroup);

      // --- 5e. Small Camp Rig (Pirate Wolf / Island Beast) ---
      const smallCampGroup = new THREE.Group();
      const scBody = new THREE.Mesh(scBodyGeo, scFurMat);
      scBody.position.set(0, 0.62, 0);
      const scHead = new THREE.Mesh(scHeadGeo, scManeMat);
      scHead.position.set(0, 0.96, 0.62);
      const scEarL = new THREE.Mesh(scEarGeo, scFurMat);
      scEarL.position.set(-0.18, 1.28, 0.58);
      const scEarR = new THREE.Mesh(scEarGeo, scFurMat);
      scEarR.position.set(0.18, 1.28, 0.58);
      const scTail = new THREE.Mesh(scTailGeo, scManeMat);
      scTail.position.set(0, 0.82, -0.78);
      scTail.rotation.x = -0.78;
      smallCampGroup.add(scBody, scHead, scEarL, scEarR, scTail);
      smallCampGroup.visible = false;
      bodyRoot.add(smallCampGroup);

      // Ground Aura Ring & Disc
      const auraRingMat = track(
        new THREE.MeshBasicMaterial({
          color: 0x9333ea,
          transparent: true,
          opacity: 0.68,
          side: THREE.DoubleSide,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
          polygonOffset: true,
          polygonOffsetFactor: -3,
          polygonOffsetUnits: -3,
        })
      );
      const auraRing = new THREE.Mesh(monsterAuraRingGeo, auraRingMat);
      auraRing.position.y = 0.062;
      root.add(auraRing);

      const auraDiscMat = track(
        new THREE.MeshBasicMaterial({
          color: 0x9333ea,
          transparent: true,
          opacity: 0.16,
          side: THREE.DoubleSide,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
          polygonOffset: true,
          polygonOffsetFactor: -2,
          polygonOffsetUnits: -2,
        })
      );
      const auraDisc = new THREE.Mesh(monsterAuraDiscGeo, auraDiscMat);
      auraDisc.position.y = 0.056;
      root.add(auraDisc);

      // Overhead 3D HP Bar
      const mHpBarGroup = new THREE.Group();
      mHpBarGroup.position.y = 4.2;
      const mHpBg = new THREE.Mesh(monsterHpBgGeo, hpBgMat);
      mHpBarGroup.add(mHpBg);
      const mHpFillMat = track(new THREE.MeshBasicMaterial({ color: 0xc084fc }));
      const mHpFillMesh = new THREE.Mesh(monsterHpFillGeo, mHpFillMat);
      mHpBarGroup.add(mHpFillMesh);
      root.add(mHpBarGroup);

      this.mobaBattlefieldGroup.add(root);

      this.mobaMonsterPool.push({
        root,
        bodyRoot,
        kingKongGroup,
        kkLeftArm,
        kkRightArm,
        kkSupremeHalo,
        kkSupremeHaloMat,
        seaDragonGroup,
        sdHeadPivot,
        sdLeftWing,
        sdRightWing,
        redBuffGroup,
        rbLeftArm,
        rbRightArm,
        blueBuffGroup,
        bbLeftArm,
        bbRightArm,
        smallCampGroup,
        oarsGlb: null,
        seaKingGlb: null,
        auraRing,
        auraRingMat,
        auraDisc,
        auraDiscMat,
        hpBarGroup: mHpBarGroup,
        hpFillMesh: mHpFillMesh,
        hpFillMat: mHpFillMat,
        active: false,
        kind: 'small_camp',
        evolved15Min: false,
        wasEvolved15Min: false,
        roarTimer: 0,
        moriaFlareTimer: 0,
        inCombat: false,
        phaseSeed: i * 1.27,
      });
    }

    // -------------------------------------------------------------------------
    // 6. 6 Glowing Green '+' Health Relics behind the 6 Outer Towers
    // -------------------------------------------------------------------------
    const relicHorizGeo = track(new THREE.BoxGeometry(0.92, 0.28, 0.24));
    const relicVertGeo = track(new THREE.BoxGeometry(0.28, 0.92, 0.24));
    const relicCoreHorizGeo = track(new THREE.BoxGeometry(0.68, 0.14, 0.28));
    const relicCoreVertGeo = track(new THREE.BoxGeometry(0.14, 0.68, 0.28));
    const relicOrbitGeo = track(new THREE.TorusGeometry(0.76, 0.052, 6, 20));
    const relicGroundRingGeo = track(new THREE.RingGeometry(0.84, 1.16, 24));
    relicGroundRingGeo.rotateX(-Math.PI / 2);
    const relicGroundGlowGeo = track(new THREE.CircleGeometry(1.05, 20));
    relicGroundGlowGeo.rotateX(-Math.PI / 2);

    const relicEmeraldMat = track(
      new THREE.MeshStandardMaterial({
        color: 0x22c55e,
        emissive: new THREE.Color(0x16a34a),
        emissiveIntensity: 1.1,
        roughness: 0.2,
        metalness: 0.25,
      })
    );
    const relicCoreMat = track(
      new THREE.MeshBasicMaterial({
        color: 0xdcfce7,
      })
    );

    for (let i = 0; i < MOBA_HEALTH_RELIC_POOL_SIZE; i++) {
      const root = new THREE.Group();
      root.visible = false;

      const crossGroup = new THREE.Group();
      crossGroup.position.y = 0.9;
      const barH = new THREE.Mesh(relicHorizGeo, relicEmeraldMat);
      const barV = new THREE.Mesh(relicVertGeo, relicEmeraldMat);
      const coreH = new THREE.Mesh(relicCoreHorizGeo, relicCoreMat);
      const coreV = new THREE.Mesh(relicCoreVertGeo, relicCoreMat);
      crossGroup.add(barH, barV, coreH, coreV);
      root.add(crossGroup);

      const orbitRingMat = track(
        new THREE.MeshBasicMaterial({
          color: 0x4ade80,
          transparent: true,
          opacity: 0.8,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        })
      );
      const orbitRing = new THREE.Mesh(relicOrbitGeo, orbitRingMat);
      orbitRing.position.y = 0.9;
      orbitRing.rotation.x = Math.PI * 0.32;
      root.add(orbitRing);

      const groundRingMat = track(
        new THREE.MeshBasicMaterial({
          color: 0x22c55e,
          transparent: true,
          opacity: 0.72,
          side: THREE.DoubleSide,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
          polygonOffset: true,
          polygonOffsetFactor: -3,
          polygonOffsetUnits: -3,
        })
      );
      const groundRing = new THREE.Mesh(relicGroundRingGeo, groundRingMat);
      groundRing.position.y = 0.06;
      root.add(groundRing);

      const groundGlowMat = track(
        new THREE.MeshBasicMaterial({
          color: 0x22c55e,
          transparent: true,
          opacity: 0.2,
          side: THREE.DoubleSide,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
          polygonOffset: true,
          polygonOffsetFactor: -2,
          polygonOffsetUnits: -2,
        })
      );
      const groundGlow = new THREE.Mesh(relicGroundGlowGeo, groundGlowMat);
      groundGlow.position.y = 0.054;
      root.add(groundGlow);

      this.mobaBattlefieldGroup.add(root);

      this.mobaHealthRelicPool.push({
        root,
        crossGroup,
        orbitRing,
        orbitRingMat,
        groundRing,
        groundRingMat,
        groundGlowMat,
        active: false,
        phase: i * 1.05,
      });
    }

    // -------------------------------------------------------------------------
    // 7. 2 Pooled 3D Vanguard King Kong Siege Beasts (mobaVanguardPool)
    // -------------------------------------------------------------------------
    this.mobaVanguardRegularArmorMat = track(
      new THREE.MeshStandardMaterial({
        color: 0x7e22ce,
        emissive: new THREE.Color(0x581c87),
        emissiveIntensity: 0.42,
        roughness: 0.28,
        metalness: 0.52,
      })
    );
    this.mobaVanguardSupremeArmorMat = track(
      new THREE.MeshStandardMaterial({
        color: 0xfacc15,
        emissive: new THREE.Color(0xdc2626),
        emissiveIntensity: 0.72,
        roughness: 0.22,
        metalness: 0.78,
      })
    );
    const vanguardHpBgGeo = track(new THREE.BoxGeometry(MOBA_VANGUARD_HP_W + 0.18, 0.34, 0.16));
    const vanguardHpFillGeo = track(new THREE.BoxGeometry(MOBA_VANGUARD_HP_W, 0.22, 0.2));

    for (let i = 0; i < MOBA_VANGUARD_POOL_SIZE; i++) {
      const root = new THREE.Group();
      root.visible = false;

      const bodyRoot = new THREE.Group();
      root.add(bodyRoot);

      const proceduralGroup = new THREE.Group();
      bodyRoot.add(proceduralGroup);

      const armorMeshes: THREE.Mesh[] = [];
      const vLegL = new THREE.Mesh(kkLegGeo, kkObsidianMat);
      vLegL.position.set(-0.62, 0.48, 0);
      const vLegR = new THREE.Mesh(kkLegGeo, kkObsidianMat);
      vLegR.position.set(0.62, 0.48, 0);
      const vTorso = new THREE.Mesh(kkTorsoGeo, kkObsidianMat);
      vTorso.position.set(0, 1.72, 0);
      vTorso.castShadow = !this.isSoftwareGl;

      const vChest = new THREE.Mesh(kkChestPlateGeo, this.mobaVanguardRegularArmorMat);
      vChest.position.set(0, 1.88, 0.28);
      const vShL = new THREE.Mesh(kkShoulderGeo, this.mobaVanguardRegularArmorMat);
      vShL.position.set(-1.28, 2.4, 0.05);
      const vShR = new THREE.Mesh(kkShoulderGeo, this.mobaVanguardRegularArmorMat);
      vShR.position.set(1.28, 2.4, 0.05);
      armorMeshes.push(vChest, vShL, vShR);

      const leftArmPivot = new THREE.Group();
      leftArmPivot.position.set(-1.44, 2.28, 0.12);
      const vArmL = new THREE.Mesh(kkUpperArmGeo, kkObsidianMat);
      vArmL.position.set(-0.1, -0.62, 0.12);
      const vFistL = new THREE.Mesh(kkFistGeo, this.mobaVanguardRegularArmorMat);
      vFistL.position.set(-0.14, -1.32, 0.24);
      const vBandL = new THREE.Mesh(kkKnuckleBandGeo, kkCrownGoldMat);
      vBandL.position.set(-0.14, -1.14, 0.22);
      vBandL.rotation.x = Math.PI / 2;
      armorMeshes.push(vFistL);
      leftArmPivot.add(vArmL, vFistL, vBandL);

      const rightArmPivot = new THREE.Group();
      rightArmPivot.position.set(1.44, 2.28, 0.12);
      const vArmR = new THREE.Mesh(kkUpperArmGeo, kkObsidianMat);
      vArmR.position.set(0.1, -0.62, 0.12);
      const vFistR = new THREE.Mesh(kkFistGeo, this.mobaVanguardRegularArmorMat);
      vFistR.position.set(0.14, -1.32, 0.24);
      const vBandR = new THREE.Mesh(kkKnuckleBandGeo, kkCrownGoldMat);
      vBandR.position.set(0.14, -1.14, 0.22);
      vBandR.rotation.x = Math.PI / 2;
      armorMeshes.push(vFistR);
      rightArmPivot.add(vArmR, vFistR, vBandR);

      const vHead = new THREE.Mesh(kkHeadGeo, kkObsidianMat);
      vHead.position.set(0, 2.86, 0.26);
      const vJaw = new THREE.Mesh(kkJawGeo, this.mobaVanguardRegularArmorMat);
      vJaw.position.set(0, 2.52, 0.44);
      armorMeshes.push(vJaw);
      const vEyeL = new THREE.Mesh(kkEyeGeo, sdAmberGlowMat);
      vEyeL.position.set(-0.22, 2.92, 0.74);
      const vEyeR = new THREE.Mesh(kkEyeGeo, sdAmberGlowMat);
      vEyeR.position.set(0.22, 2.92, 0.74);
      const vCrown = new THREE.Mesh(kkCrownBandGeo, kkCrownGoldMat);
      vCrown.position.set(0, 3.36, 0.24);
      const vHornL = new THREE.Mesh(kkHornGeo, kkHornIvoryMat);
      vHornL.position.set(-0.56, 3.68, 0.22);
      vHornL.rotation.z = 0.58;
      const vHornR = new THREE.Mesh(kkHornGeo, kkHornIvoryMat);
      vHornR.position.set(0.56, 3.68, 0.22);
      vHornR.rotation.z = -0.58;

      proceduralGroup.add(
        vLegL,
        vLegR,
        vTorso,
        vChest,
        vShL,
        vShR,
        leftArmPivot,
        rightArmPivot,
        vHead,
        vJaw,
        vEyeL,
        vEyeR,
        vCrown,
        vHornL,
        vHornR
      );

      for (let sp = 0; sp < 5; sp++) {
        const frac = (sp - 2) / 2;
        const spike = new THREE.Mesh(kkManeSpikeGeo, kkCrownGoldMat);
        spike.position.set(frac * 1.15, 2.72 - Math.abs(frac) * 0.22, -0.52);
        spike.rotation.set(-0.55, 0, -frac * 0.48);
        proceduralGroup.add(spike);
      }

      const supremeHaloMat = track(
        new THREE.MeshBasicMaterial({
          color: 0xfacc15,
          transparent: true,
          opacity: 0.9,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        })
      );
      const supremeHalo = new THREE.Mesh(kkHaloGeo, supremeHaloMat);
      supremeHalo.position.set(0, 3.75, 0.16);
      supremeHalo.rotation.x = Math.PI * 0.36;
      supremeHalo.visible = false;
      bodyRoot.add(supremeHalo);

      const vAuraRingMat = track(
        new THREE.MeshBasicMaterial({
          color: 0x38bdf8,
          transparent: true,
          opacity: 0.72,
          side: THREE.DoubleSide,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
          polygonOffset: true,
          polygonOffsetFactor: -3,
          polygonOffsetUnits: -3,
        })
      );
      const vAuraRing = new THREE.Mesh(monsterAuraRingGeo, vAuraRingMat);
      vAuraRing.position.y = 0.065;
      root.add(vAuraRing);

      const vHpBarGroup = new THREE.Group();
      vHpBarGroup.position.y = 4.65;
      const vHpBg = new THREE.Mesh(vanguardHpBgGeo, hpBgMat);
      vHpBarGroup.add(vHpBg);
      const vHpFillMat = track(new THREE.MeshBasicMaterial({ color: 0x38bdf8 }));
      const vHpFillMesh = new THREE.Mesh(vanguardHpFillGeo, vHpFillMat);
      vHpBarGroup.add(vHpFillMesh);
      const vHpBadgeMat = track(new THREE.MeshBasicMaterial({ color: 0x38bdf8 }));
      const vHpBadge = new THREE.Mesh(hpBadgeGeo, vHpBadgeMat);
      vHpBadge.position.x = -(MOBA_VANGUARD_HP_W * 0.5 + 0.24);
      vHpBarGroup.add(vHpBadge);
      root.add(vHpBarGroup);

      this.mobaBattlefieldGroup.add(root);

      this.mobaVanguardPool.push({
        root,
        bodyRoot,
        proceduralGroup,
        oarsGlb: null,
        leftArmPivot,
        rightArmPivot,
        armorMeshes,
        supremeHalo,
        supremeHaloMat,
        auraRing: vAuraRing,
        auraRingMat: vAuraRingMat,
        hpBarGroup: vHpBarGroup,
        hpFillMesh: vHpFillMesh,
        hpFillMat: vHpFillMat,
        hpBadgeMat: vHpBadgeMat,
        active: false,
        team: 1,
        isSupreme: false,
        appliedSupreme: null,
        attacking: false,
        phaseSeed: i * 1.9,
      });
    }
  }

  private ensureMobaBossTemplatesLoading(): void {
    if (this.mobaBossLoadStarted || this.disposed) return;
    this.mobaBossLoadStarted = true;

    void this.loadMobaBossTemplate('oars', OARS_BOSS_GLB_URL, OARS_TARGET_HEIGHT_M);
    void this.loadMobaBossTemplate('sea_king', SEA_KING_BOSS_GLB_URL, SEA_KING_TARGET_HEIGHT_M);
  }

  private async loadMobaBossTemplate(
    bossType: 'oars' | 'sea_king',
    url: string,
    targetHeight: number
  ): Promise<void> {
    try {
      await ensureMobaBossMeshoptReady();
      const gltf: GLTF = await getMobaBossGltfLoader().loadAsync(url);
      if (this.disposed) {
        this.disposeObjectResources(gltf.scene, true, true);
        return;
      }

      const scene = gltf.scene;
      scene.updateMatrixWorld(true);
      const box = new THREE.Box3().setFromObject(scene);
      const size = new THREE.Vector3();
      const center = new THREE.Vector3();
      let normalizedScale = 1.0;
      let centerX = 0;
      let minY = 0;
      let centerZ = 0;
      if (!box.isEmpty()) {
        box.getSize(size);
        box.getCenter(center);
        normalizedScale = targetHeight / Math.max(0.05, size.y);
        centerX = center.x;
        minY = box.min.y;
        centerZ = center.z;
      }

      const template: MobaBossGlbTemplate = {
        scene,
        clips: gltf.animations ?? [],
        normalizedScale,
        centerX,
        minY,
        centerZ,
        targetHeight,
      };

      if (bossType === 'oars') {
        this.oarsBossTemplate = template;
        for (let i = 0; i < this.mobaMonsterPool.length; i++) {
          const slot = this.mobaMonsterPool[i];
          if (slot.active && slot.kind === 'king_kong') {
            this.attachOarsGlbToMonster(slot);
          }
        }
        for (let i = 0; i < this.mobaVanguardPool.length; i++) {
          this.attachOarsGlbToVanguard(this.mobaVanguardPool[i]);
        }
      } else {
        this.seaKingBossTemplate = template;
        for (let i = 0; i < this.mobaMonsterPool.length; i++) {
          const slot = this.mobaMonsterPool[i];
          if (slot.active && slot.kind === 'sea_dragon') {
            this.attachSeaKingGlbToMonster(slot);
          }
        }
      }
    } catch (err) {
      // Non-fatal: keep procedural silhouette visible seamlessly if GLB is unavailable
      console.warn(`[Arena] Failed to load MOBA boss GLB (${bossType}: ${url}):`, err);
    }
  }

  private createBossGlbRig(template: MobaBossGlbTemplate): MobaBossGlbRig {
    const modelRoot = cloneSkeleton(template.scene);
    const wrapper = new THREE.Group();
    wrapper.scale.setScalar(template.normalizedScale);
    wrapper.position.set(
      -template.centerX * template.normalizedScale,
      -template.minY * template.normalizedScale,
      -template.centerZ * template.normalizedScale
    );
    wrapper.add(modelRoot);

    const clonedMaterials: THREE.Material[] = [];
    const standardMats: MobaBossMaterialRef[] = [];

    modelRoot.traverse((obj) => {
      const mesh = obj as THREE.Mesh;
      if (!mesh.isMesh) return;
      mesh.castShadow = false;
      mesh.receiveShadow = false;
      if ((mesh as THREE.SkinnedMesh).isSkinnedMesh) {
        mesh.frustumCulled = false;
      }

      const cloneAndPolishMat = (src: THREE.Material): THREE.Material => {
        const cloned = src.clone();
        clonedMaterials.push(cloned);
        if ((cloned as THREE.MeshStandardMaterial).isMeshStandardMaterial) {
          const stdMat = cloned as THREE.MeshStandardMaterial;
          stdMat.envMapIntensity = Math.max(0.85, stdMat.envMapIntensity || 1.0);
          const tag = `${mesh.name} ${stdMat.name}`.toLowerCase();
          const baseEmissive = stdMat.emissive.clone();
          const hasIntrinsicGlow =
            baseEmissive.r + baseEmissive.g + baseEmissive.b > 0.06 || Boolean(stdMat.emissiveMap);
          const isAccent =
            hasIntrinsicGlow || /eye|glow|vein|shadow|horn|aura|stitch|rune|crest|gem/.test(tag);
          standardMats.push({
            mat: stdMat,
            baseEmissive,
            baseEmissiveIntensity: stdMat.emissiveIntensity,
            isAccent,
          });
        }
        return cloned;
      };

      if (Array.isArray(mesh.material)) {
        mesh.material = mesh.material.map(cloneAndPolishMat);
      } else if (mesh.material) {
        mesh.material = cloneAndPolishMat(mesh.material);
      }
    });

    const mixer = new THREE.AnimationMixer(modelRoot);
    const actions: Partial<Record<MobaBossClipKey, THREE.AnimationAction>> = {};
    const assignIfEmpty = (key: MobaBossClipKey, clip: THREE.AnimationClip): void => {
      if (!actions[key]) {
        actions[key] = mixer.clipAction(clip);
      }
    };

    // Pass 1: exact lowercase clip name matches ('idle', 'attack', 'roar', 'walk')
    for (let i = 0; i < template.clips.length; i++) {
      const clip = template.clips[i];
      const lower = clip.name.trim().toLowerCase();
      if (lower === 'idle' || lower === 'attack' || lower === 'roar' || lower === 'walk') {
        assignIfEmpty(lower, clip);
      }
    }
    // Pass 2: tolerant suffix/prefix matching (e.g. 'Armature|idle', 'oars_walk', 'sea_attack')
    for (let i = 0; i < template.clips.length; i++) {
      const clip = template.clips[i];
      const lower = clip.name.trim().toLowerCase();
      if (lower.includes('idle')) assignIfEmpty('idle', clip);
      else if (lower.includes('attack') || lower.includes('bite') || lower.includes('slam') || lower.includes('lunge')) {
        assignIfEmpty('attack', clip);
      } else if (lower.includes('roar') || lower.includes('shout') || lower.includes('howl')) {
        assignIfEmpty('roar', clip);
      } else if (lower.includes('walk') || lower.includes('march') || lower.includes('run')) {
        assignIfEmpty('walk', clip);
      }
    }
    // Fallback if a clip exists under an unexpected name
    if (!actions.idle && template.clips.length > 0) {
      actions.idle = mixer.clipAction(template.clips[0]);
    }

    const rig: MobaBossGlbRig = {
      wrapper,
      modelRoot,
      mixer,
      actions,
      activeAction: null,
      activeClipKey: null,
      clonedMaterials,
      standardMats,
      appliedSupremeTint: null,
      hadFlareBoost: false,
    };
    this.mobaBossRigs.push(rig);
    return rig;
  }

  private playBossGlbClip(
    rig: MobaBossGlbRig,
    clipKey: MobaBossClipKey,
    timeScale: number,
    fadeSec: number,
    loopOnce = false,
    forceRestart = false
  ): void {
    const targetAction = rig.actions[clipKey] ?? rig.actions.idle;
    if (!targetAction) return;

    if (rig.activeAction === targetAction && rig.activeClipKey === clipKey && !forceRestart) {
      targetAction.timeScale = timeScale;
      return;
    }

    targetAction.enabled = true;
    targetAction.timeScale = timeScale;
    targetAction.setLoop(loopOnce ? THREE.LoopOnce : THREE.LoopRepeat, loopOnce ? 1 : Infinity);
    targetAction.clampWhenFinished = false;
    targetAction.reset();
    targetAction.play();

    if (rig.activeAction && rig.activeAction !== targetAction) {
      rig.activeAction.crossFadeTo(targetAction, fadeSec, false);
    }
    rig.activeAction = targetAction;
    rig.activeClipKey = clipKey;
  }

  private applyOarsSupremeEmissive(
    rig: MobaBossGlbRig,
    empowered: boolean,
    flareBoost: number
  ): void {
    const hasFlare = flareBoost > 0.001;
    if (rig.appliedSupremeTint === empowered && !hasFlare && !rig.hadFlareBoost) return;
    rig.appliedSupremeTint = empowered;
    rig.hadFlareBoost = hasFlare;

    for (let i = 0; i < rig.standardMats.length; i++) {
      const ref = rig.standardMats[i];
      if (!empowered) {
        ref.mat.emissive.copy(ref.baseEmissive);
        ref.mat.emissiveIntensity = ref.baseEmissiveIntensity;
      } else if (ref.isAccent) {
        // Fierce purple-gold glowing eyes & Moria shadow veins on 15-min Bạo Chúa Oars
        _tsColorWork.copy(_mobaColorVioletBright).lerp(_tsColorGold, 0.55 + flareBoost * 0.35);
        ref.mat.emissive.copy(_tsColorWork);
        ref.mat.emissiveIntensity = Math.max(ref.baseEmissiveIntensity, 1.35) + flareBoost * 0.95;
      } else {
        // Subtle Moria dark-violet shadow rim glow across body without washing out albedo
        _tsColorWork.copy(ref.baseEmissive).lerp(_mobaColorShadowViolet, 0.48 + flareBoost * 0.25);
        ref.mat.emissive.copy(_tsColorWork);
        ref.mat.emissiveIntensity = Math.max(ref.baseEmissiveIntensity, 0.26) + flareBoost * 0.35;
      }
    }
  }

  private attachOarsGlbToMonster(slot: MobaMonsterActor): void {
    if (slot.oarsGlb || !this.oarsBossTemplate) return;
    const rig = this.createBossGlbRig(this.oarsBossTemplate);
    rig.wrapper.visible = slot.kind === 'king_kong';
    slot.bodyRoot.add(rig.wrapper);
    slot.oarsGlb = rig;

    if (slot.kind === 'king_kong') {
      slot.kingKongGroup.visible = false;
      slot.bodyRoot.position.y = 0;
      slot.bodyRoot.rotation.x = 0;
      slot.bodyRoot.rotation.z = 0;
      slot.bodyRoot.scale.setScalar(slot.evolved15Min ? 1.42 : 1.0);
      slot.kkSupremeHalo.position.set(0, 5.55, 0.12);
      slot.hpBarGroup.position.y = slot.evolved15Min ? 8.35 : 5.95;
      this.applyOarsSupremeEmissive(rig, slot.evolved15Min, 0);
      if (slot.roarTimer > 0 && rig.actions.roar) {
        this.playBossGlbClip(rig, 'roar', 1.0, 0.15, true);
      } else if (slot.inCombat) {
        this.playBossGlbClip(rig, 'attack', 1.15, 0.14);
      } else {
        this.playBossGlbClip(rig, 'idle', 1.0, 0.18);
      }
    }
  }

  private attachSeaKingGlbToMonster(slot: MobaMonsterActor): void {
    if (slot.seaKingGlb || !this.seaKingBossTemplate) return;
    const rig = this.createBossGlbRig(this.seaKingBossTemplate);
    rig.wrapper.visible = slot.kind === 'sea_dragon';
    slot.bodyRoot.add(rig.wrapper);
    slot.seaKingGlb = rig;

    if (slot.kind === 'sea_dragon') {
      slot.seaDragonGroup.visible = false;
      slot.bodyRoot.position.y = 0;
      slot.bodyRoot.rotation.x = 0;
      slot.bodyRoot.rotation.z = 0;
      slot.bodyRoot.scale.setScalar(1.0);
      slot.hpBarGroup.position.y = 6.2;
      if (slot.inCombat) {
        this.playBossGlbClip(rig, 'attack', 1.2, 0.12);
      } else {
        this.playBossGlbClip(rig, 'idle', 0.95, 0.18);
      }
    }
  }

  private attachOarsGlbToVanguard(vg: MobaVanguardActor): void {
    if (vg.oarsGlb || !this.oarsBossTemplate) return;
    const rig = this.createBossGlbRig(this.oarsBossTemplate);
    vg.bodyRoot.add(rig.wrapper);
    vg.oarsGlb = rig;
    vg.proceduralGroup.visible = false;
    vg.bodyRoot.position.y = 0;
    vg.bodyRoot.rotation.x = 0;
    vg.bodyRoot.rotation.z = 0;
    vg.bodyRoot.scale.setScalar(vg.isSupreme ? 1.38 : 1.0);
    vg.supremeHalo.position.set(0, 5.55, 0.12);
    vg.hpBarGroup.position.y = vg.isSupreme ? 8.1 : 5.95;
    this.applyOarsSupremeEmissive(rig, vg.isSupreme, 0);
    this.playBossGlbClip(rig, vg.attacking ? 'attack' : 'walk', vg.attacking ? 1.18 : 1.15, 0.14);
  }

  private disposeObjectResources(
    root: THREE.Object3D,
    disposeGeometries: boolean,
    disposeTextures: boolean
  ): void {
    const disposedGeos = new Set<THREE.BufferGeometry>();
    const disposedMats = new Set<THREE.Material>();
    const disposedTexs = new Set<THREE.Texture>();

    const disposeMat = (mat: THREE.Material): void => {
      if (disposedMats.has(mat)) return;
      disposedMats.add(mat);
      if (disposeTextures) {
        for (const value of Object.values(mat as unknown as Record<string, unknown>)) {
          if (value && (value as THREE.Texture).isTexture) {
            const tex = value as THREE.Texture;
            if (!disposedTexs.has(tex)) {
              disposedTexs.add(tex);
              tex.dispose();
            }
          }
        }
      }
      mat.dispose();
    };

    root.traverse((obj) => {
      const mesh = obj as THREE.Mesh;
      if (!mesh.isMesh) return;
      if (disposeGeometries && mesh.geometry && !disposedGeos.has(mesh.geometry)) {
        disposedGeos.add(mesh.geometry);
        mesh.geometry.dispose();
      }
      if (Array.isArray(mesh.material)) {
        for (let i = 0; i < mesh.material.length; i++) {
          disposeMat(mesh.material[i]);
        }
      } else if (mesh.material) {
        disposeMat(mesh.material);
      }
    });
  }

  private disposeMobaBossAssets(): void {
    for (let i = 0; i < this.mobaBossRigs.length; i++) {
      const rig = this.mobaBossRigs[i];
      rig.mixer.stopAllAction();
      rig.mixer.uncacheRoot(rig.modelRoot);
      rig.wrapper.parent?.remove(rig.wrapper);
      for (let m = 0; m < rig.clonedMaterials.length; m++) {
        rig.clonedMaterials[m].dispose();
      }
      rig.clonedMaterials.length = 0;
      rig.standardMats.length = 0;
    }
    this.mobaBossRigs = [];

    if (this.oarsBossTemplate) {
      this.disposeObjectResources(this.oarsBossTemplate.scene, true, true);
      this.oarsBossTemplate = null;
    }
    if (this.seaKingBossTemplate) {
      this.disposeObjectResources(this.seaKingBossTemplate.scene, true, true);
      this.seaKingBossTemplate = null;
    }
  }

  private orientMobaTargetBeam(
    tower: MobaTowerActor,
    crystalWorldY: number,
    beamWidth: number
  ): void {
    _mobaVecStart.set(tower.x, crystalWorldY, tower.z);
    _mobaVecEnd.set(
      tower.targetPos.x,
      Math.max(0.85, tower.targetPos.y),
      tower.targetPos.z
    );
    _mobaVecDir.subVectors(_mobaVecEnd, _mobaVecStart);
    const dist = _mobaVecDir.length();
    if (dist <= 0.05) {
      tower.targetBeamMesh.visible = false;
      return;
    }
    _mobaVecDir.multiplyScalar(1 / dist);
    _mobaVecMid.addVectors(_mobaVecStart, _mobaVecEnd).multiplyScalar(0.5);
    tower.targetBeamMesh.position.copy(_mobaVecMid);
    if (_mobaVecDir.y < -0.999) {
      tower.targetBeamMesh.quaternion.set(1, 0, 0, 0);
    } else {
      tower.targetBeamMesh.quaternion.setFromUnitVectors(_mobaUp, _mobaVecDir);
    }
    tower.targetBeamMesh.scale.set(beamWidth, dist, beamWidth);
  }

  public syncMobaBattlefield(state: MobaBattlefieldVisualSync | null): void {
    if (!state || !state.active) {
      this.mobaBattlefieldActive = false;
      this.mobaBattlefieldGroup.visible = false;
      if (!this.mobaBattlefieldBuilt) return;
      for (let i = 0; i < this.mobaTowerPool.length; i++) {
        this.mobaTowerPool[i].active = false;
        this.mobaTowerPool[i].root.visible = false;
        this.mobaTowerPool[i].targetBeamMesh.visible = false;
      }
      for (let i = 0; i < this.mobaBushPool.length; i++) {
        this.mobaBushPool[i].active = false;
        this.mobaBushPool[i].root.visible = false;
      }
      for (let i = 0; i < this.mobaMinionPool.length; i++) {
        this.mobaMinionPool[i].active = false;
        this.mobaMinionPool[i].root.visible = false;
      }
      for (let i = 0; i < this.mobaMonsterPool.length; i++) {
        this.mobaMonsterPool[i].active = false;
        this.mobaMonsterPool[i].root.visible = false;
        this.mobaMonsterPool[i].wasEvolved15Min = false;
        this.mobaMonsterPool[i].roarTimer = 0;
        this.mobaMonsterPool[i].moriaFlareTimer = 0;
      }
      for (let i = 0; i < this.mobaHealthRelicPool.length; i++) {
        this.mobaHealthRelicPool[i].active = false;
        this.mobaHealthRelicPool[i].root.visible = false;
      }
      for (let i = 0; i < this.mobaVanguardPool.length; i++) {
        this.mobaVanguardPool[i].active = false;
        this.mobaVanguardPool[i].attacking = false;
        this.mobaVanguardPool[i].root.visible = false;
      }
      this.mobaKingKongFlareActive = 0;
      this.mobaSeaDragonInCombat = false;
      return;
    }

    this.ensureMobaBattlefieldBuilt();
    this.mobaBattlefieldActive = true;
    this.mobaBattlefieldGroup.visible = true;
    // Prevent duplicate overlapping bases with the legacy twin stronghold layer
    this.twinStrongholdGroup.visible = false;
    // Lazily trigger async cached GLB loading for Oars & Lord of the Coast on first 3v3 activation
    this.ensureMobaBossTemplatesLoading();

    // 1. Sync 14 MOBA Turret / Nexus Actors (7 per team: 3 outer + 3 inner + 1 Nexus)
    const towerCount = Math.min(state.towers.length, this.mobaTowerPool.length);
    for (let i = 0; i < this.mobaTowerPool.length; i++) {
      const actor = this.mobaTowerPool[i];
      if (i >= towerCount) {
        actor.active = false;
        actor.root.visible = false;
        actor.targetBeamMesh.visible = false;
        continue;
      }

      const data = state.towers[i];
      const faction: ArenaBattleFaction =
        data.team === 1 ? state.team1Faction : state.team2Faction;
      const isNexus = data.tier === 'nexus';
      const hpClamped = THREE.MathUtils.clamp(data.hpRatio, 0, 1);

      actor.active = true;
      actor.team = data.team;
      actor.tier = data.tier;
      actor.x = data.x;
      actor.z = data.z;
      actor.hpRatio = hpClamped;
      actor.attackRange = Math.max(1.0, data.attackRange);
      actor.alive = Boolean(data.alive);
      actor.underAttack = Boolean(data.underAttack);
      actor.targetingHero = Boolean(data.targetingHero);
      actor.fireFlash = THREE.MathUtils.clamp(data.fireFlash, 0, 1);

      if (data.targetPos) {
        actor.hasTargetPos = true;
        actor.targetPos.set(data.targetPos.x, data.targetPos.y, data.targetPos.z);
      } else {
        actor.hasTargetPos = false;
      }

      actor.root.visible = true;
      actor.root.position.set(actor.x, 0, actor.z);

      // Swap shared faction materials only when faction changes (zero allocation)
      if (actor.appliedFaction !== faction) {
        const mats = faction === 'marine' ? this.mobaMarineMats : this.mobaPirateMats;
        for (let m = 0; m < actor.stoneMeshes.length; m++) {
          actor.stoneMeshes[m].material = mats.stoneMat;
        }
        for (let m = 0; m < actor.trimMeshes.length; m++) {
          actor.trimMeshes[m].material = mats.trimMat;
        }
        for (let m = 0; m < actor.accentMeshes.length; m++) {
          actor.accentMeshes[m].material = mats.accentMat;
        }
        for (let m = 0; m < actor.goldMeshes.length; m++) {
          actor.goldMeshes[m].material = mats.goldMat;
        }
        for (let p = 0; p < actor.pennants.length; p++) {
          actor.pennants[p].material = mats.pennantMat;
        }
        actor.marineCrestGroup.visible = faction === 'marine';
        actor.pirateCrestGroup.visible = faction === 'pirate';
        actor.appliedFaction = faction;
      }

      if (!actor.alive) {
        actor.structureGroup.visible = false;
        actor.rangeRingMesh.visible = false;
        actor.rangeFillMesh.visible = false;
        actor.hpBarGroup.visible = false;
        actor.targetBeamMesh.visible = false;
        actor.rubbleGroup.visible = true;
        actor.rubbleGroup.scale.setScalar(isNexus ? 1.38 : 1.0);
        continue;
      }

      actor.rubbleGroup.visible = false;
      actor.structureGroup.visible = true;
      const distFromOrigin = Math.hypot(actor.x, actor.z);
      actor.structureGroup.rotation.y =
        distFromOrigin > 0.5
          ? Math.atan2(actor.z, -actor.x)
          : actor.team === 1
            ? Math.PI * 0.25
            : -Math.PI * 0.75;
      const isInner =
        actor.tier === 'inner_top' || actor.tier === 'inner_mid' || actor.tier === 'inner_bot';
      const towerScale = isNexus ? 1.45 : isInner ? 1.12 : 1.0;
      actor.structureGroup.scale.setScalar(towerScale);
      actor.nexusSpiresGroup.visible = isNexus;

      // Range ring scaled dynamically to attackRange
      actor.rangeRingMesh.visible = true;
      actor.rangeFillMesh.visible = true;
      actor.rangeRingMesh.scale.set(actor.attackRange, 1, actor.attackRange);
      actor.rangeFillMesh.scale.set(actor.attackRange, 1, actor.attackRange);

      // Diegetic 3D Overhead HP Bar
      actor.hpBarGroup.visible = true;
      actor.hpBarGroup.position.y = isNexus ? 10.65 : isInner ? 8.25 : 7.45;
      actor.hpBarGroup.scale.setScalar(isNexus ? 1.28 : isInner ? 1.08 : 1.0);
      const fillScaleX = Math.max(0.001, hpClamped);
      actor.hpFillMesh.scale.x = fillScaleX;
      actor.hpFillMesh.position.x = -(1 - fillScaleX) * (MOBA_TOWER_HP_W * 0.5);
      if (hpClamped <= 0.28) {
        actor.hpFillMat.color.copy(_tsColorAlarmRed);
      } else if (hpClamped <= 0.58) {
        actor.hpFillMat.color.copy(_tsColorAmber);
      } else {
        actor.hpFillMat.color.copy(actor.team === 1 ? _tsColorCyan : _mobaColorGreen);
      }
      actor.hpTeamBadgeMat.color.copy(actor.team === 1 ? _tsColorCyan : _tsColorCrimson);

      // Show Lock-On Laser Line immediately when locking hero or firing
      const showLaser =
        actor.hasTargetPos &&
        ((actor.team === 2 && actor.targetingHero) || actor.fireFlash > 0.02);
      actor.targetBeamMesh.visible = showLaser;
      if (showLaser) {
        const crystalWorldY = towerScale * 6.05;
        this.orientMobaTargetBeam(actor, crystalWorldY, 1.0 + actor.fireFlash * 0.9);
      }
    }

    // 2. Sync 6+ Tropical Ambush Bushes
    const bushCount = Math.min(state.bushes.length, this.mobaBushPool.length);
    for (let i = 0; i < this.mobaBushPool.length; i++) {
      const bush = this.mobaBushPool[i];
      if (i >= bushCount) {
        bush.active = false;
        bush.root.visible = false;
        continue;
      }
      const b = state.bushes[i];
      bush.active = true;
      bush.root.visible = true;
      bush.root.position.set(b.x, 0, b.z);
      const rScale = Math.max(0.4, b.radius / 3.6);
      bush.root.scale.set(rScale, 1, rScale);
      bush.p1Inside = Boolean(b.p1Inside);
    }

    // 3. Sync Pooled 3D Marine & Pirate Minions
    const minionCount = Math.min(state.minions.length, this.mobaMinionPool.length);
    for (let i = 0; i < this.mobaMinionPool.length; i++) {
      const minion = this.mobaMinionPool[i];
      if (i >= minionCount) {
        minion.active = false;
        minion.root.visible = false;
        continue;
      }
      const m = state.minions[i];
      minion.active = true;
      minion.root.visible = true;
      minion.root.position.set(m.x, 0, m.z);
      minion.bodyRoot.rotation.y = m.yaw;
      minion.team = m.team;
      minion.kind = m.kind;
      minion.attacking = Boolean(m.attacking);
      minion.phaseSeed = (m.id % 19) * 0.62;

      if (minion.appliedFaction !== m.faction) {
        const isMarine = m.faction === 'marine';
        minion.torsoMesh.material = isMarine
          ? this.mobaMarineMinionTorsoMat
          : this.mobaPirateMinionTorsoMat;
        minion.marineParts.visible = isMarine;
        minion.pirateParts.visible = !isMarine;
        minion.marineWeapon.visible = isMarine;
        minion.pirateWeapon.visible = !isMarine;
        minion.appliedFaction = m.faction;
      }

      const isSiege = m.kind === 'siege';
      minion.siegeCannon.visible = isSiege;
      minion.bodyRoot.scale.setScalar(isSiege ? 1.45 : 1.0);
      minion.hpBarGroup.position.y = isSiege ? 2.48 : 1.78;

      const hp = THREE.MathUtils.clamp(m.hpRatio, 0, 1);
      const fillX = Math.max(0.001, hp);
      minion.hpFillMesh.scale.x = fillX;
      minion.hpFillMesh.position.x = -(1 - fillX) * (MOBA_MINION_HP_W * 0.5);
      minion.hpFillMat.color.copy(m.team === 1 ? _tsColorCyan : _tsColorCrimson);
    }

    // 4. Sync 8 Pooled One Piece Jungle Monsters & Epic Bosses (Oars, Lord of the Coast, Buffs, Camps)
    this.mobaKingKongPitEvolved = false;
    this.mobaSeaDragonInCombat = false;
    const monsters = state.monsters ?? [];
    const monsterCount = Math.min(monsters.length, this.mobaMonsterPool.length);
    for (let i = 0; i < this.mobaMonsterPool.length; i++) {
      const slot = this.mobaMonsterPool[i];
      if (i >= monsterCount) {
        slot.active = false;
        slot.root.visible = false;
        slot.wasEvolved15Min = false;
        slot.roarTimer = 0;
        slot.moriaFlareTimer = 0;
        continue;
      }
      const data = monsters[i];

      // Keep carved boss pit alcoves centered on Oars & Lord of the Coast coordinates even while respawning
      if (data.kind === 'king_kong') {
        this.mobaKingKongPitGroup.position.set(data.x, 0, data.z);
        if (data.evolved15Min) {
          this.mobaKingKongPitEvolved = true;
        }
      } else if (data.kind === 'sea_dragon') {
        this.mobaDragonPitGroup.position.set(data.x, 0, data.z);
        if (data.alive && data.inCombat) {
          this.mobaSeaDragonInCombat = true;
        }
      }

      if (!data.alive) {
        slot.active = false;
        slot.root.visible = false;
        slot.wasEvolved15Min = false;
        slot.roarTimer = 0;
        slot.moriaFlareTimer = 0;
        continue;
      }

      slot.active = true;
      slot.kind = data.kind;
      slot.evolved15Min = Boolean(data.evolved15Min);
      slot.inCombat = Boolean(data.inCombat);
      slot.root.visible = true;
      slot.root.position.set(data.x, 0, data.z);
      slot.bodyRoot.rotation.y = data.yaw;

      // Lazily attach real 3D GLB clones as soon as templates are cached
      if (data.kind === 'king_kong' && this.oarsBossTemplate && !slot.oarsGlb) {
        this.attachOarsGlbToMonster(slot);
      } else if (data.kind === 'sea_dragon' && this.seaKingBossTemplate && !slot.seaKingGlb) {
        this.attachSeaKingGlbToMonster(slot);
      }

      const hasOarsGlb = Boolean(slot.oarsGlb);
      const hasSeaKingGlb = Boolean(slot.seaKingGlb);
      slot.kingKongGroup.visible = data.kind === 'king_kong' && !hasOarsGlb;
      slot.seaDragonGroup.visible = data.kind === 'sea_dragon' && !hasSeaKingGlb;
      if (slot.oarsGlb) {
        slot.oarsGlb.wrapper.visible = data.kind === 'king_kong';
      }
      if (slot.seaKingGlb) {
        slot.seaKingGlb.wrapper.visible = data.kind === 'sea_dragon';
      }
      slot.redBuffGroup.visible = data.kind === 'red_buff';
      slot.blueBuffGroup.visible = data.kind === 'blue_buff';
      slot.smallCampGroup.visible = data.kind === 'small_camp';
      slot.kkSupremeHalo.visible = data.kind === 'king_kong' && slot.evolved15Min;

      const hp = THREE.MathUtils.clamp(data.hpRatio, 0, 1);
      const fillX = Math.max(0.001, hp);
      slot.hpFillMesh.scale.x = fillX;
      slot.hpFillMesh.position.x = -(1 - fillX) * (MOBA_MONSTER_HP_W * 0.5);

      if (data.kind === 'king_kong') {
        const evolved = slot.evolved15Min;
        if (evolved && !slot.wasEvolved15Min) {
          slot.wasEvolved15Min = true;
          const roarDur = slot.oarsGlb?.actions.roar?.getClip().duration ?? 1.85;
          slot.roarTimer = Math.max(1.2, Math.min(3.5, roarDur));
          slot.moriaFlareTimer = Math.max(2.4, slot.roarTimer + 0.65);
          this.mobaKingKongFlareActive = 1.0;
          if (slot.oarsGlb) {
            this.playBossGlbClip(slot.oarsGlb, 'roar', 1.0, 0.15, true, true);
          }
        } else if (!evolved) {
          slot.wasEvolved15Min = false;
        }

        // Standing 5.2m normal -> 1.42x (~7.4m) for 15-min Bạo Chúa Oars Bóng Đêm
        slot.bodyRoot.scale.setScalar(hasOarsGlb ? (evolved ? 1.42 : 1.0) : (evolved ? 1.55 : 1.0));
        slot.kkSupremeHalo.position.set(0, hasOarsGlb ? 5.55 : 3.72, 0.12);
        const auraScale = evolved ? 2.15 : 1.52;
        slot.auraRing.scale.set(auraScale, 1, auraScale);
        slot.auraDisc.scale.set(auraScale, 1, auraScale);
        slot.auraRingMat.color.copy(evolved ? _tsColorGold : _mobaColorPurple);
        slot.auraDiscMat.color.copy(evolved ? _mobaColorVioletBright : _mobaColorPurple);
        slot.hpBarGroup.position.y = hasOarsGlb ? (evolved ? 8.35 : 5.95) : (evolved ? 6.4 : 4.35);
        slot.hpBarGroup.scale.setScalar(evolved ? 1.32 : 1.12);
        slot.hpFillMat.color.copy(evolved ? _tsColorGold : _mobaColorVioletBright);
        if (slot.oarsGlb) {
          this.applyOarsSupremeEmissive(
            slot.oarsGlb,
            evolved,
            slot.moriaFlareTimer > 0 ? Math.min(1, slot.moriaFlareTimer / 2.4) : 0
          );
        }
      } else if (data.kind === 'sea_dragon') {
        slot.bodyRoot.scale.setScalar(hasSeaKingGlb ? 1.0 : 1.08);
        slot.auraRing.scale.set(1.56, 1, 1.56);
        slot.auraDisc.scale.set(1.56, 1, 1.56);
        slot.auraRingMat.color.copy(_mobaColorSeaTurquoise);
        slot.auraDiscMat.color.copy(_mobaColorDragonGold);
        slot.hpBarGroup.position.y = hasSeaKingGlb ? 6.2 : 4.35;
        slot.hpBarGroup.scale.setScalar(1.14);
        slot.hpFillMat.color.copy(_tsColorGold);
      } else if (data.kind === 'red_buff') {
        slot.bodyRoot.scale.setScalar(1.0);
        slot.auraRing.scale.set(1.08, 1, 1.08);
        slot.auraDisc.scale.set(1.08, 1, 1.08);
        slot.auraRingMat.color.copy(_mobaColorFireRed);
        slot.auraDiscMat.color.copy(_tsColorAlarmRed);
        slot.hpBarGroup.position.y = 3.25;
        slot.hpBarGroup.scale.setScalar(0.92);
        slot.hpFillMat.color.copy(_mobaColorFireRed);
      } else if (data.kind === 'blue_buff') {
        slot.bodyRoot.scale.setScalar(1.0);
        slot.auraRing.scale.set(1.08, 1, 1.08);
        slot.auraDisc.scale.set(1.08, 1, 1.08);
        slot.auraRingMat.color.copy(_mobaColorHakiBlue);
        slot.auraDiscMat.color.copy(_tsColorCyan);
        slot.hpBarGroup.position.y = 3.25;
        slot.hpBarGroup.scale.setScalar(0.92);
        slot.hpFillMat.color.copy(_mobaColorHakiBlue);
      } else {
        slot.bodyRoot.scale.setScalar(1.0);
        slot.auraRing.scale.set(0.76, 1, 0.76);
        slot.auraDisc.scale.set(0.76, 1, 0.76);
        slot.auraRingMat.color.copy(_mobaColorBeastTan);
        slot.auraDiscMat.color.copy(_mobaColorBeastTan);
        slot.hpBarGroup.position.y = 2.15;
        slot.hpBarGroup.scale.setScalar(0.74);
        slot.hpFillMat.color.copy(_tsColorAmber);
      }
    }

    // 5. Sync 6 Glowing Green '+' Health Relics behind the 6 outer towers
    const relics = state.healthRelics ?? [];
    const relicCount = Math.min(relics.length, this.mobaHealthRelicPool.length);
    for (let i = 0; i < this.mobaHealthRelicPool.length; i++) {
      const relic = this.mobaHealthRelicPool[i];
      if (i >= relicCount || !relics[i].available) {
        relic.active = false;
        relic.root.visible = false;
        continue;
      }
      const r = relics[i];
      relic.active = true;
      relic.root.visible = true;
      relic.root.position.set(r.x, 0, r.z);
    }

    // 6. Sync 2 Pooled 3D Vanguard Oars Siege Beasts
    const vanguards = state.vanguardBeasts ?? [];
    const vanguardCount = Math.min(vanguards.length, this.mobaVanguardPool.length);
    for (let i = 0; i < this.mobaVanguardPool.length; i++) {
      const vg = this.mobaVanguardPool[i];
      if (i >= vanguardCount) {
        vg.active = false;
        vg.attacking = false;
        vg.root.visible = false;
        continue;
      }
      const v = vanguards[i];
      const isSupreme = Boolean(v.isSupreme);
      vg.active = true;
      vg.team = v.team;
      vg.isSupreme = isSupreme;
      vg.phaseSeed = (v.id % 13) * 0.95;
      vg.root.visible = true;
      vg.root.position.set(v.x, 0, v.z);
      vg.bodyRoot.rotation.y = v.yaw;

      // Detect whether Oars Vanguard is engaging an enemy tower/Nexus or minion wave
      const enemyTeam: 1 | 2 = v.team === 1 ? 2 : 1;
      let isAttackingTarget = false;
      for (let tIdx = 0; tIdx < state.towers.length; tIdx++) {
        const tw = state.towers[tIdx];
        if (!tw.alive || tw.team !== enemyTeam) continue;
        const stopRange = tw.tier === 'nexus' ? 5.65 : 4.45;
        if (Math.hypot(tw.x - v.x, tw.z - v.z) <= stopRange) {
          isAttackingTarget = true;
          break;
        }
      }
      if (!isAttackingTarget) {
        for (let mIdx = 0; mIdx < state.minions.length; mIdx++) {
          const mn = state.minions[mIdx];
          if (mn.team !== enemyTeam) continue;
          if (Math.hypot(mn.x - v.x, mn.z - v.z) <= 3.45) {
            isAttackingTarget = true;
            break;
          }
        }
      }
      vg.attacking = isAttackingTarget;

      if (this.oarsBossTemplate && !vg.oarsGlb) {
        this.attachOarsGlbToVanguard(vg);
      }

      const hasGlb = Boolean(vg.oarsGlb);
      vg.proceduralGroup.visible = !hasGlb;
      if (vg.oarsGlb) {
        vg.oarsGlb.wrapper.visible = true;
        this.applyOarsSupremeEmissive(vg.oarsGlb, isSupreme, 0);
      }

      if (vg.appliedSupreme !== isSupreme) {
        const armorMat = isSupreme
          ? this.mobaVanguardSupremeArmorMat
          : this.mobaVanguardRegularArmorMat;
        for (let a = 0; a < vg.armorMeshes.length; a++) {
          vg.armorMeshes[a].material = armorMat;
        }
        vg.supremeHalo.visible = isSupreme;
        vg.appliedSupreme = isSupreme;
      }

      const scale = hasGlb ? (isSupreme ? 1.38 : 1.0) : (isSupreme ? 1.42 : 1.05);
      vg.bodyRoot.scale.setScalar(scale);
      vg.supremeHalo.position.set(0, hasGlb ? 5.55 : 3.75, 0.12);
      const auraS = isSupreme ? 1.95 : 1.42;
      vg.auraRing.scale.set(auraS, 1, auraS);
      if (!isSupreme) {
        vg.auraRingMat.color.copy(v.team === 1 ? _tsColorCyan : _tsColorCrimson);
      }

      vg.hpBarGroup.position.y = hasGlb ? (isSupreme ? 8.1 : 5.95) : (isSupreme ? 6.05 : 4.65);
      vg.hpBarGroup.scale.setScalar(isSupreme ? 1.26 : 1.08);
      const hp = THREE.MathUtils.clamp(v.hpRatio, 0, 1);
      const fillX = Math.max(0.001, hp);
      vg.hpFillMesh.scale.x = fillX;
      vg.hpFillMesh.position.x = -(1 - fillX) * (MOBA_VANGUARD_HP_W * 0.5);
      vg.hpFillMat.color.copy(v.team === 1 ? _tsColorCyan : _tsColorCrimson);
      vg.hpBadgeMat.color.copy(isSupreme ? _tsColorGold : v.team === 1 ? _tsColorCyan : _tsColorCrimson);
    }
  }

  private updateMobaBattlefield(dt: number, elapsed: number): void {
    // 1. Animate 8 MOBA Towers (crystals, range rings, lock-on lasers, nexus pennants, rubble)
    for (let i = 0; i < this.mobaTowerPool.length; i++) {
      const t = this.mobaTowerPool[i];
      if (!t.active) continue;
      const phase = i * 1.13;

      if (!t.alive) {
        t.rubbleEmberMat.opacity = 0.34 + (0.5 + 0.5 * Math.sin(elapsed * 3.4 + phase)) * 0.32;
        continue;
      }

      const isNexus = t.tier === 'nexus';
      const isInner = t.tier === 'inner_top' || t.tier === 'inner_mid' || t.tier === 'inner_bot';
      const towerScale = isNexus ? 1.45 : isInner ? 1.12 : 1.0;
      const isEnemy = t.team === 2;
      const baseColor = t.team === 1 ? _tsColorCyan : _tsColorCrimson;
      const spinMult = t.targetingHero ? 2.8 : t.underAttack ? 2.1 : 1.0 + t.fireFlash * 2.5;

      // Floating rotating crystal + halo + blinding white-gold firing flare
      const bobY = 6.05 + Math.sin(elapsed * 2.6 + phase) * 0.22;
      t.crystal.position.y = bobY;
      t.crystal.rotation.y = elapsed * 1.5 * spinMult + phase;
      t.crystal.rotation.x = Math.sin(elapsed * 1.2 + phase) * 0.2;

      t.crystalHalo.position.y = bobY;
      t.crystalHalo.rotation.z = elapsed * 2.1 * spinMult + phase;
      t.crystalHalo.rotation.y = elapsed * 0.85 + phase;

      if (t.fireFlash > 0.02) {
        const f = t.fireFlash;
        t.crystalMat.color.copy(_tsColorWhiteGold);
        t.crystalMat.emissive.copy(_tsColorWhiteGold);
        t.crystalMat.emissiveIntensity = 1.8 + f * 2.8;
        t.crystalHaloMat.color.copy(_tsColorWhiteGold);
        t.crystalHaloMat.opacity = 0.85 + f * 0.15;
        t.crystalHalo.scale.setScalar(1.0 + f * 0.42);
        t.fireFlare.visible = true;
        t.fireFlare.position.y = bobY;
        t.fireFlare.scale.setScalar(0.85 + f * 1.15);
        t.fireFlareMat.opacity = Math.min(0.92, f * 0.9);
      } else {
        const crystalTint = isEnemy && t.targetingHero ? _tsColorAlarmRed : baseColor;
        t.crystalMat.color.copy(crystalTint);
        t.crystalMat.emissive.copy(crystalTint);
        t.crystalMat.emissiveIntensity =
          (isEnemy && t.targetingHero ? 1.55 : 1.05) + Math.sin(elapsed * 3.5 + phase) * 0.22;
        t.crystalHaloMat.color.copy(
          isEnemy && t.targetingHero
            ? _tsColorAlarmRed
            : t.appliedFaction === 'marine'
              ? _tsColorGold
              : _tsColorCrimson
        );
        t.crystalHaloMat.opacity = 0.68 + Math.sin(elapsed * 3.2 + phase) * 0.14;
        t.crystalHalo.scale.setScalar(1.0);
        t.fireFlare.visible = false;
      }

      // Billowing Nexus twin spire pennants
      if (isNexus) {
        for (let p = 0; p < t.pennants.length; p++) {
          t.pennants[p].rotation.y = Math.sin(elapsed * 4.4 + phase + p * 1.3) * 0.26;
          t.pennants[p].rotation.z = Math.cos(elapsed * 3.2 + phase + p * 0.9) * 0.08;
        }
      }

      // Circular Turret Range Ring & Ground Fill Visual Feedback
      if (!isEnemy) {
        // Ally tower: calm subtle cyan ring (opacity ~0.30)
        t.rangeRingMat.color.copy(_tsColorCyan);
        t.rangeRingMat.opacity = 0.3 + Math.sin(elapsed * 2.2 + phase) * 0.025;
        t.rangeFillMat.color.copy(_tsColorCyan);
        t.rangeFillMat.opacity = 0.03;
      } else if (t.targetingHero) {
        // Enemy tower LOCKING ONTO PLAYER HERO: bright pulsing crimson red ring + ground danger tint!
        const alarmPulse = 0.5 + 0.5 * Math.sin(elapsed * 14.0 + phase);
        t.rangeRingMat.color.copy(_tsColorAlarmRed);
        t.rangeRingMat.opacity = 0.88 + alarmPulse * 0.12;
        t.rangeFillMat.color.copy(_tsColorAlarmRed);
        t.rangeFillMat.opacity = 0.16 + alarmPulse * 0.11;
      } else {
        // Enemy tower NOT locking hero: clear warning amber-orange ring (opacity ~0.52)
        t.rangeRingMat.color.copy(_tsColorAmber);
        t.rangeRingMat.opacity = 0.52 + Math.sin(elapsed * 3.0 + phase) * 0.04;
        t.rangeFillMat.color.copy(_tsColorAmber);
        t.rangeFillMat.opacity = 0.055;
      }

      // 3D Lock-On Laser Line pulsing & orientation
      const showLaser =
        t.hasTargetPos && ((isEnemy && t.targetingHero) || t.fireFlash > 0.02);
      t.targetBeamMesh.visible = showLaser;
      if (showLaser) {
        const beamPulse = 0.5 + 0.5 * Math.sin(elapsed * 18.0 + phase);
        const crystalWorldY = towerScale * bobY;
        const width =
          t.fireFlash > 0.04
            ? 1.25 + t.fireFlash * 1.1
            : 0.9 + beamPulse * 0.45;
        this.orientMobaTargetBeam(t, crystalWorldY, width);

        if (t.fireFlash > 0.06) {
          _tsColorWork.copy(isEnemy ? _tsColorAlarmRed : _tsColorCyan).lerp(_tsColorWhiteGold, t.fireFlash);
          t.targetBeamMat.color.copy(_tsColorWork);
          t.targetBeamMat.opacity = 0.92;
        } else if (isEnemy && t.targetingHero) {
          t.targetBeamMat.color.copy(_tsColorAlarmRed);
          t.targetBeamMat.opacity = 0.78 + beamPulse * 0.22;
        } else {
          t.targetBeamMat.color.copy(baseColor);
          t.targetBeamMat.opacity = 0.75;
        }
      }
    }

    // 2. Animate Tropical Ambush Bushes (wind sway + stealth emerald aura shimmer)
    const stealthBlendRate = Math.min(1, dt * 8.5);
    for (let i = 0; i < this.mobaBushPool.length; i++) {
      const bush = this.mobaBushPool[i];
      if (!bush.active) continue;

      const targetStealth = bush.p1Inside ? 1 : 0;
      bush.stealthLerp += (targetStealth - bush.stealthLerp) * stealthBlendRate;
      const sway = Math.sin(elapsed * 2.1 + bush.phase);
      const swayB = Math.cos(elapsed * 1.65 + bush.phase * 1.3);
      const shimmerPulse = 0.5 + 0.5 * Math.sin(elapsed * 6.2 + bush.phase);

      bush.tuftGroup.rotation.z = sway * 0.045;
      bush.tuftGroup.rotation.x = swayB * 0.032;
      bush.tuftGroup.position.y = bush.stealthLerp * (0.14 + shimmerPulse * 0.07);
      const scaleBoost = 1.0 + bush.stealthLerp * (0.045 + shimmerPulse * 0.025);
      bush.tuftGroup.scale.setScalar(scaleBoost);

      bush.stealthRingMat.opacity =
        0.16 + bush.stealthLerp * (0.64 + shimmerPulse * 0.18);
      bush.stealthAuraMat.opacity =
        bush.stealthLerp * (0.16 + shimmerPulse * 0.08);
    }

    // 3. Animate Pooled Marine & Pirate Minions (march bob & energetic weapon chop)
    for (let i = 0; i < this.mobaMinionPool.length; i++) {
      const m = this.mobaMinionPool[i];
      if (!m.active) continue;

      const marchT = elapsed * 8.8 + m.phaseSeed;
      m.bodyRoot.position.y = Math.abs(Math.sin(marchT)) * 0.11;
      m.bodyRoot.rotation.z = Math.sin(marchT) * 0.07;

      if (m.attacking) {
        const chop = Math.sin(elapsed * 15.5 + m.phaseSeed);
        m.weaponPivot.rotation.x = -0.32 + chop * 0.85;
        m.bodyRoot.rotation.x = 0.12 + Math.max(0, chop) * 0.14;
      } else {
        m.weaponPivot.rotation.x = Math.sin(marchT) * 0.14;
        m.bodyRoot.rotation.x = 0.04;
      }
    }

    const animDt = Math.min(0.1, Math.max(0, dt));

    // 4. Animate Grand Line Diagonal River Shimmer & Carved Boss Pit Alcove Runes
    const riverPulse = 0.5 + 0.5 * Math.sin(elapsed * 2.4);
    if (this.mobaRiverCurrentMat && this.mobaRiverCurrentMesh) {
      this.mobaRiverCurrentMat.opacity = 0.28 + riverPulse * 0.16;
      const drift = Math.sin(elapsed * 1.4) * 0.28;
      this.mobaRiverCurrentMesh.position.set(drift, 0.046, -drift);
    }
    if (this.mobaRiverFoamMat) {
      this.mobaRiverFoamMat.opacity = 0.26 + (1 - riverPulse) * 0.16;
    }
    if (this.mobaKingKongPitInnerMesh && this.mobaKingKongPitInnerMat && this.mobaKingKongPitOuterMat) {
      const flare = this.mobaKingKongFlareActive;
      const kkSpeed = this.mobaKingKongPitEvolved ? 1.45 + flare * 2.1 : 0.45;
      this.mobaKingKongPitInnerMesh.rotation.y = elapsed * kkSpeed;
      const kkPulse = 0.5 + 0.5 * Math.sin(elapsed * (this.mobaKingKongPitEvolved ? 6.5 : 2.6));
      if (this.mobaKingKongPitEvolved) {
        _tsColorWork.copy(_mobaColorPurple).lerp(_tsColorGold, Math.min(1, 0.45 + kkPulse * 0.45 + flare * 0.4));
        this.mobaKingKongPitOuterMat.color.copy(_tsColorWork);
        this.mobaKingKongPitOuterMat.opacity = Math.min(1, 0.84 + kkPulse * 0.16 + flare * 0.16);
        this.mobaKingKongPitInnerMat.color.copy(_tsColorGold);
        this.mobaKingKongPitInnerMat.opacity = Math.min(1, 0.68 + kkPulse * 0.26 + flare * 0.2);
        this.mobaKingKongPitInnerMesh.scale.setScalar(1.0 + flare * 0.24);
      } else {
        this.mobaKingKongPitOuterMat.color.copy(_mobaColorPurple);
        this.mobaKingKongPitOuterMat.opacity = 0.68 + kkPulse * 0.16;
        this.mobaKingKongPitInnerMat.color.copy(_mobaColorVioletBright);
        this.mobaKingKongPitInnerMat.opacity = 0.46 + kkPulse * 0.18;
        this.mobaKingKongPitInnerMesh.scale.setScalar(1.0);
      }
    }
    if (this.mobaDragonPitInnerMesh && this.mobaDragonPitInnerMat && this.mobaDragonPitOuterMat) {
      this.mobaDragonPitInnerMesh.rotation.y = -elapsed * (this.mobaSeaDragonInCombat ? 1.15 : 0.52);
      const sdPulse = 0.5 + 0.5 * Math.sin(elapsed * (this.mobaSeaDragonInCombat ? 5.8 : 2.8) + 1.2);
      this.mobaDragonPitOuterMat.opacity = 0.68 + sdPulse * 0.18;
      this.mobaDragonPitInnerMat.opacity = 0.46 + sdPulse * 0.2;
    }
    // Animated swirling turquoise-white ocean splash ring under Lord of the Coast (SE Pit)
    if (this.mobaDragonSplashOuterMesh && this.mobaDragonSplashOuterMat) {
      const seaSpeed = this.mobaSeaDragonInCombat ? 1.85 : 0.92;
      const seaPulse = 0.5 + 0.5 * Math.sin(elapsed * (this.mobaSeaDragonInCombat ? 6.4 : 3.1));
      this.mobaDragonSplashOuterMesh.rotation.y = elapsed * seaSpeed;
      this.mobaDragonSplashOuterMesh.scale.setScalar(0.96 + seaPulse * 0.08);
      this.mobaDragonSplashOuterMat.opacity = (this.mobaSeaDragonInCombat ? 0.72 : 0.56) + seaPulse * 0.2;
    }
    if (this.mobaDragonSplashFoamMesh && this.mobaDragonSplashFoamMat) {
      const foamSpeed = this.mobaSeaDragonInCombat ? -2.35 : -1.25;
      const foamPulse = 0.5 + 0.5 * Math.cos(elapsed * (this.mobaSeaDragonInCombat ? 7.2 : 3.6));
      this.mobaDragonSplashFoamMesh.rotation.y = elapsed * foamSpeed;
      this.mobaDragonSplashFoamMesh.scale.setScalar(0.94 + foamPulse * 0.12);
      this.mobaDragonSplashFoamMat.opacity = (this.mobaSeaDragonInCombat ? 0.68 : 0.5) + foamPulse * 0.24;
    }
    if (this.mobaDragonSplashCrestGroup && this.mobaDragonSplashCrestMat) {
      const crestPulse = 0.5 + 0.5 * Math.sin(elapsed * (this.mobaSeaDragonInCombat ? 7.5 : 3.4));
      this.mobaDragonSplashCrestGroup.rotation.y = elapsed * (this.mobaSeaDragonInCombat ? 1.45 : 0.72);
      const crestScaleXZ = 0.95 + crestPulse * (this.mobaSeaDragonInCombat ? 0.16 : 0.09);
      const crestScaleY = 0.88 + crestPulse * (this.mobaSeaDragonInCombat ? 0.42 : 0.24);
      this.mobaDragonSplashCrestGroup.scale.set(crestScaleXZ, crestScaleY, crestScaleXZ);
      this.mobaDragonSplashCrestMat.opacity = (this.mobaSeaDragonInCombat ? 0.5 : 0.34) + crestPulse * 0.2;
    }

    // 5. Animate 8 Pooled One Piece Jungle Monsters & Epic Bosses
    let nextMoriaFlare = 0;
    for (let i = 0; i < this.mobaMonsterPool.length; i++) {
      const mon = this.mobaMonsterPool[i];
      if (!mon.active) continue;
      const p = mon.phaseSeed;
      const pulse = 0.5 + 0.5 * Math.sin(elapsed * (mon.inCombat ? 9.5 : 3.2) + p);

      mon.auraRing.rotation.y = elapsed * (mon.inCombat ? 1.8 : 0.65) + p;
      mon.auraRingMat.opacity = (mon.inCombat ? 0.72 : 0.52) + pulse * 0.24;
      mon.auraDiscMat.opacity = (mon.inCombat ? 0.2 : 0.11) + pulse * 0.08;

      if (mon.kind === 'king_kong') {
        if (mon.roarTimer > 0) {
          mon.roarTimer = Math.max(0, mon.roarTimer - animDt);
        }
        if (mon.moriaFlareTimer > 0) {
          mon.moriaFlareTimer = Math.max(0, mon.moriaFlareTimer - animDt);
        }
        const moriaFlare = Math.min(1, mon.moriaFlareTimer / 2.4);
        if (moriaFlare > nextMoriaFlare) nextMoriaFlare = moriaFlare;

        if (mon.oarsGlb) {
          // Real 3D Oars GLB skeletal AnimationMixer playback (grounded strictly at y = 0)
          mon.bodyRoot.position.y = 0;
          mon.bodyRoot.rotation.x = 0;
          mon.bodyRoot.rotation.z = 0;
          if (mon.roarTimer > 0 && mon.oarsGlb.actions.roar) {
            this.playBossGlbClip(mon.oarsGlb, 'roar', 1.0, 0.15, true, false);
          } else if (mon.inCombat) {
            this.playBossGlbClip(mon.oarsGlb, 'attack', 1.15, 0.14);
          } else {
            this.playBossGlbClip(mon.oarsGlb, 'idle', 1.0, 0.18);
          }
          mon.oarsGlb.mixer.update(animDt);

          if (mon.evolved15Min && moriaFlare > 0.001) {
            this.applyOarsSupremeEmissive(mon.oarsGlb, true, moriaFlare);
          }
        } else if (mon.inCombat) {
          // Procedural fallback: furious gorilla double-fist ground-pound animation
          const slam = Math.sin(elapsed * 9.5 + p);
          const slamRaise = Math.max(0, slam);
          mon.kkLeftArm.rotation.x = -0.35 - slamRaise * 1.45;
          mon.kkRightArm.rotation.x = -0.35 - slamRaise * 1.45;
          mon.kkLeftArm.rotation.z = 0.18;
          mon.kkRightArm.rotation.z = -0.18;
          mon.bodyRoot.position.y = slamRaise * 0.22;
          mon.bodyRoot.rotation.x = 0.16 - slamRaise * 0.24;
          mon.bodyRoot.rotation.z = Math.sin(elapsed * 4.8 + p) * 0.05;
        } else {
          // Procedural fallback: menacing idle sway + rhythmic chest-beat gorilla thumps
          const beatCycle = Math.sin(elapsed * 5.2 + p);
          mon.kkLeftArm.rotation.x = -0.55 - Math.max(0, beatCycle) * 0.48;
          mon.kkRightArm.rotation.x = -0.55 - Math.max(0, -beatCycle) * 0.48;
          mon.kkLeftArm.rotation.z = -0.34;
          mon.kkRightArm.rotation.z = 0.34;
          mon.bodyRoot.position.y = Math.abs(Math.sin(elapsed * 2.4 + p)) * 0.09;
          mon.bodyRoot.rotation.x = 0.04;
          mon.bodyRoot.rotation.z = Math.sin(elapsed * 1.8 + p) * 0.06;
        }

        if (mon.evolved15Min) {
          mon.kkSupremeHalo.rotation.z = elapsed * 2.8 + p;
          mon.kkSupremeHalo.rotation.y = elapsed * 1.4 + p;
          mon.kkSupremeHalo.scale.setScalar(1.0 + pulse * 0.14 + moriaFlare * 0.26);
          _tsColorWork.copy(_mobaColorVioletBright).lerp(_tsColorGold, Math.min(1, pulse + moriaFlare * 0.4));
          mon.kkSupremeHaloMat.color.copy(_tsColorWork);
          mon.kkSupremeHaloMat.opacity = Math.min(1, 0.78 + pulse * 0.22 + moriaFlare * 0.15);

          // Blazing purple-gold Moria Shadow ground aura flare on 15-min evolution!
          const flareScale = 2.15 + moriaFlare * 0.65;
          mon.auraRing.scale.set(flareScale, 1, flareScale);
          mon.auraDisc.scale.set(flareScale, 1, flareScale);
          mon.auraRingMat.color.copy(_tsColorWork);
          mon.auraRingMat.opacity = Math.min(1, 0.74 + pulse * 0.2 + moriaFlare * 0.26);
          mon.auraDiscMat.opacity = Math.min(0.65, 0.22 + pulse * 0.1 + moriaFlare * 0.28);
        }
      } else if (mon.kind === 'sea_dragon') {
        if (mon.seaKingGlb) {
          // Real 3D Episode 1 Lord of the Coast GLB skeletal AnimationMixer playback
          mon.bodyRoot.position.y = 0;
          mon.bodyRoot.rotation.x = 0;
          mon.bodyRoot.rotation.z = 0;
          if (mon.inCombat) {
            this.playBossGlbClip(mon.seaKingGlb, 'attack', 1.2, 0.12);
          } else {
            this.playBossGlbClip(mon.seaKingGlb, 'idle', 0.95, 0.18);
          }
          mon.seaKingGlb.mixer.update(animDt);
        } else {
          const flapFreq = mon.inCombat ? 9.0 : 3.4;
          const flap = Math.sin(elapsed * flapFreq + p);
          mon.bodyRoot.position.y = 0.12 + Math.sin(elapsed * 2.5 + p) * 0.14;
          mon.bodyRoot.rotation.x = mon.inCombat ? 0.12 : 0.0;
          mon.bodyRoot.rotation.z = Math.sin(elapsed * 2.1 + p) * 0.06;
          mon.sdHeadPivot.rotation.x = Math.sin(elapsed * 3.1 + p) * 0.14 + (mon.inCombat ? 0.16 : 0);
          mon.sdHeadPivot.rotation.y = Math.cos(elapsed * 2.3 + p) * 0.18;
          mon.sdLeftWing.rotation.z = 0.2 + flap * (mon.inCombat ? 0.62 : 0.32);
          mon.sdRightWing.rotation.z = -0.2 - flap * (mon.inCombat ? 0.62 : 0.32);
        }
        // Shimmering turquoise-white ocean crest tint on Lord of the Coast aura ring
        _tsColorWork.copy(_mobaColorSeaTurquoise).lerp(_mobaColorSeaFoam, pulse * 0.55);
        mon.auraRingMat.color.copy(_tsColorWork);
      } else if (mon.kind === 'red_buff') {
        const swing = Math.sin(elapsed * (mon.inCombat ? 10.5 : 3.2) + p);
        mon.bodyRoot.position.y = Math.abs(Math.sin(elapsed * 3.0 + p)) * 0.08;
        mon.bodyRoot.rotation.x = mon.inCombat ? 0.12 : 0.02;
        mon.bodyRoot.rotation.z = Math.sin(elapsed * 2.2 + p) * 0.05;
        mon.rbLeftArm.rotation.x = -0.25 + swing * (mon.inCombat ? 0.9 : 0.25);
        mon.rbRightArm.rotation.x = -0.25 - swing * (mon.inCombat ? 0.9 : 0.25);
      } else if (mon.kind === 'blue_buff') {
        const swing = Math.sin(elapsed * (mon.inCombat ? 10.0 : 2.9) + p);
        mon.bodyRoot.position.y = 0.08 + Math.sin(elapsed * 2.8 + p) * 0.1;
        mon.bodyRoot.rotation.x = mon.inCombat ? 0.1 : 0.0;
        mon.bodyRoot.rotation.z = Math.cos(elapsed * 2.0 + p) * 0.05;
        mon.bbLeftArm.rotation.x = -0.2 + swing * (mon.inCombat ? 0.85 : 0.28);
        mon.bbRightArm.rotation.x = -0.2 - swing * (mon.inCombat ? 0.85 : 0.28);
      } else {
        // Small Pirate Wolf / Island Beast hop
        mon.bodyRoot.position.y = Math.abs(Math.sin(elapsed * (mon.inCombat ? 10.0 : 3.6) + p)) * 0.11;
        mon.bodyRoot.rotation.x = mon.inCombat ? 0.1 : 0.0;
        mon.bodyRoot.rotation.z = Math.sin(elapsed * 3.0 + p) * 0.05;
      }
    }
    this.mobaKingKongFlareActive = nextMoriaFlare;

    // 6. Animate 6 Glowing Green '+' Health Relics (smooth hover at y = 0.9m + spin)
    for (let i = 0; i < this.mobaHealthRelicPool.length; i++) {
      const relic = this.mobaHealthRelicPool[i];
      if (!relic.active) continue;
      const hoverY = 0.9 + Math.sin(elapsed * 3.2 + relic.phase) * 0.14;
      const glowPulse = 0.5 + 0.5 * Math.sin(elapsed * 4.4 + relic.phase);

      relic.crossGroup.position.y = hoverY;
      relic.crossGroup.rotation.y = elapsed * 1.9 + relic.phase;

      relic.orbitRing.position.y = hoverY;
      relic.orbitRing.rotation.z = elapsed * 2.6 + relic.phase;
      relic.orbitRing.rotation.y = -elapsed * 1.1 + relic.phase;
      relic.orbitRingMat.opacity = 0.66 + glowPulse * 0.28;

      relic.groundRing.rotation.y = elapsed * 0.9 + relic.phase;
      relic.groundRingMat.opacity = 0.56 + glowPulse * 0.28;
      relic.groundGlowMat.opacity = 0.14 + glowPulse * 0.12;
    }

    // 7. Animate 2 Pooled Vanguard Oars Siege Beasts (real 3D GLB march/attack or procedural stride fallback)
    for (let i = 0; i < this.mobaVanguardPool.length; i++) {
      const vg = this.mobaVanguardPool[i];
      if (!vg.active) continue;

      if (vg.oarsGlb) {
        vg.bodyRoot.position.y = 0;
        vg.bodyRoot.rotation.x = 0;
        vg.bodyRoot.rotation.z = 0;
        if (vg.attacking) {
          this.playBossGlbClip(vg.oarsGlb, 'attack', 1.18, 0.14);
        } else {
          this.playBossGlbClip(vg.oarsGlb, 'walk', 1.15, 0.16);
        }
        vg.oarsGlb.mixer.update(animDt);
      } else {
        const strideT = elapsed * 6.8 + vg.phaseSeed;
        const stride = Math.sin(strideT);

        vg.bodyRoot.position.y = Math.abs(stride) * 0.22;
        vg.bodyRoot.rotation.z = stride * 0.08;
        vg.bodyRoot.rotation.x = 0.12 + Math.abs(stride) * 0.06;
        vg.leftArmPivot.rotation.x = -0.35 + stride * 0.88;
        vg.rightArmPivot.rotation.x = -0.35 - stride * 0.88;
        vg.leftArmPivot.rotation.z = 0.12;
        vg.rightArmPivot.rotation.z = -0.12;
      }

      vg.auraRing.rotation.y = elapsed * (vg.isSupreme ? 1.85 : 1.3) + vg.phaseSeed;
      const auraPulse = 0.5 + 0.5 * Math.sin(elapsed * 5.4 + vg.phaseSeed);
      vg.auraRingMat.opacity = (vg.isSupreme ? 0.72 : 0.62) + auraPulse * 0.26;

      if (vg.isSupreme) {
        // Blazing violet-gold Conqueror aura ring & halo on 15-min Supreme Oars Vanguard
        _tsColorWork.copy(_mobaColorVioletBright).lerp(_tsColorGold, auraPulse);
        vg.auraRingMat.color.copy(_tsColorWork);
        vg.supremeHalo.rotation.z = elapsed * 3.1 + vg.phaseSeed;
        vg.supremeHalo.rotation.y = elapsed * 1.6 + vg.phaseSeed;
        vg.supremeHalo.scale.setScalar(1.02 + auraPulse * 0.16);
        vg.supremeHaloMat.color.copy(_tsColorWork);
      }
    }
  }

  public spawnProps(): void {
    for (const p of this.props) {
      this.group.remove(p.group);
    }
    this.props = [];
    this.lastPropsStage = this.currentStage;

    const applyPropShadows = (root: THREE.Object3D): void => {
      root.traverse((child) => {
        const mesh = child as THREE.Mesh;
        if (!mesh.isMesh) return;
        const mat = mesh.material;
        const isOutline = !Array.isArray(mat) && mat?.side === THREE.BackSide;
        if (!isOutline) {
          mesh.castShadow = !this.isSoftwareGl;
          mesh.receiveShadow = true;
        } else {
          mesh.castShadow = false;
          mesh.receiveShadow = false;
        }
      });
    };

    const s = this.arenaScale;
    const crateCount = s > 1.2 ? 12 : 8;
    for (let i = 0; i < crateCount; i++) {
      const angle = (i / crateCount) * Math.PI * 2 + 0.28;
      const r = (15.2 + (i % 2) * 2.2) * s;
      const x = Math.cos(angle) * r;
      const z = Math.sin(angle) * r;

      const g = new THREE.Group();
      const propVisual = createAnimeOrganicProp(
        'crate',
        this.currentStage,
        this.assets.toonGradient3,
        this.assets.woodCrate
      );
      applyPropShadows(propVisual);
      g.add(propVisual);

      const shadow = new THREE.Mesh(this.sharedPropShadowGeo, this.propShadowMat);
      shadow.rotation.x = -Math.PI / 2;
      shadow.position.y = 0.02;
      shadow.castShadow = false;
      shadow.receiveShadow = false;
      g.add(shadow);

      g.position.set(x, 0, z);
      g.rotation.y = angle;
      this.group.add(g);
      g.traverse((obj) => {
        obj.updateMatrix();
      });
      g.updateMatrixWorld(true);
      g.traverse((obj) => {
        obj.matrixAutoUpdate = false;
      });

      this.props.push({
        group: g,
        position: new THREE.Vector3(x, 0, z),
        radius: 1.25,
        kind: 'crate',
        intact: true,
        hp: 45,
      });
    }

    const pillarCount = s > 1.2 ? 6 : 4;
    for (let i = 0; i < pillarCount; i++) {
      const angle = (i / pillarCount) * Math.PI * 2 + Math.PI / 4;
      const r = 18.2 * s;
      const x = Math.cos(angle) * r;
      const z = Math.sin(angle) * r;

      const g = new THREE.Group();
      const propVisual = createAnimeOrganicProp(
        'pillar',
        this.currentStage,
        this.assets.toonGradient3,
        this.assets.woodCrate
      );
      applyPropShadows(propVisual);
      g.add(propVisual);

      const shadow = new THREE.Mesh(this.sharedPropShadowGeo, this.propShadowMat);
      shadow.rotation.x = -Math.PI / 2;
      shadow.position.y = 0.02;
      shadow.scale.setScalar(1.18);
      shadow.castShadow = false;
      shadow.receiveShadow = false;
      g.add(shadow);

      g.position.set(x, 0, z);
      g.rotation.y = angle;
      this.group.add(g);
      g.traverse((obj) => {
        obj.updateMatrix();
      });
      g.updateMatrixWorld(true);
      g.traverse((obj) => {
        obj.matrixAutoUpdate = false;
      });

      this.props.push({
        group: g,
        position: new THREE.Vector3(x, 0, z),
        radius: 1.45,
        kind: 'pillar',
        intact: true,
        hp: 95,
      });
    }
  }

  public checkPropImpact(
    impactPos: THREE.Vector3,
    impactRadius: number,
    damage: number
  ): boolean {
    let brokeAny = false;
    for (const item of this.props) {
      if (!item.intact) continue;
      const dx = item.position.x - impactPos.x;
      const dz = item.position.z - impactPos.z;
      const distSq = dx * dx + dz * dz;
      const minR = item.radius + impactRadius;
      if (distSq <= minR * minR) {
        item.hp -= damage;
        if (item.hp <= 0) {
          this.shatterProp(item, impactPos);
          brokeAny = true;
        }
      }
    }
    return brokeAny;
  }

  private shatterProp(item: DestructibleItem, impactPos: THREE.Vector3): void {
    item.intact = false;
    this.group.remove(item.group);
    this.onPropShattered?.(item.position, item.kind);

    const pieceCount = item.kind === 'pillar' ? 8 : 7;
    const mat = item.kind === 'crate' ? this.crateDebrisMat : this.pillarDebrisMat;
    const geo = item.kind === 'crate' ? this.sharedPlankGeo : this.sharedStoneChunkGeo;

    for (let i = 0; i < pieceCount; i++) {
      const chunk = new THREE.Mesh(geo, mat);
      chunk.castShadow = false;
      chunk.receiveShadow = false;
      const scale = item.kind === 'pillar' ? 0.75 + Math.random() * 0.65 : 0.8 + Math.random() * 0.45;
      chunk.scale.setScalar(scale);
      chunk.position.set(
        item.position.x + (Math.random() - 0.5) * 1.2,
        0.6 + Math.random() * (item.kind === 'pillar' ? 2.5 : 1.1),
        item.position.z + (Math.random() - 0.5) * 1.2
      );

      const outX = item.position.x - impactPos.x + (Math.random() - 0.5) * 3;
      const outZ = item.position.z - impactPos.z + (Math.random() - 0.5) * 3;
      const len = Math.hypot(outX, outZ) || 1;
      const speed = 6 + Math.random() * 7.5;

      if (this.debris.length >= MAX_ARENA_DEBRIS) {
        const oldest = this.debris.shift();
        if (oldest) this.group.remove(oldest.mesh);
      }
      this.group.add(chunk);
      this.debris.push({
        mesh: chunk,
        vel: new THREE.Vector3((outX / len) * speed, 5.5 + Math.random() * 6.5, (outZ / len) * speed),
        rotVel: new THREE.Vector3(
          (Math.random() - 0.5) * 12,
          (Math.random() - 0.5) * 12,
          (Math.random() - 0.5) * 12
        ),
        life: 0,
        maxLife: 1.55,
      });
    }
  }

  public update(
    dt: number,
    elapsed: number,
    edgeDangerFactor: number,
    sunLight?: THREE.DirectionalLight,
    anyGear5Active = false
  ): void {
    this.groundTime.value = elapsed;
    this.rubberShader.update(dt, anyGear5Active);
    this.animeEnhancer?.update(dt, elapsed, this.currentStage);
    if (this.animeSkyMat) {
      this.animeSkyMat.uniforms.uTime.value = elapsed;
    }
    // 1. Single-pass GPU Ocean Uniforms & Texture Scroll (0 CPU vertex loops!)
    const stormWaveBoost = this.currentWeather === 'storm' ? 1.55 : 1.0;
    this.oceanUniforms.uTime.value = elapsed;
    this.oceanUniforms.uWaveBoost.value = stormWaveBoost;
    this.oceanTex.offset.x = (elapsed * 0.032 * stormWaveBoost) % 1;
    this.oceanTex.offset.y = (elapsed * 0.022 * stormWaveBoost) % 1;

    // Shoreline surf pulse
    this.foamMat.opacity = 0.38 + Math.sin(elapsed * 2.4) * 0.14;

    // 2–5. Grand Line Pirate Cove Vista animations (skip completely when hidden on the other 10 stages!)
    if (this.pirateVistaBuilt && this.pirateVistaGroup.visible) {
      // 2. Waterfall UV scroll & mist ring pulse
      if (this.waterfallFoamRing?.parent?.visible) {
        if (this.waterfallMat?.map) {
          this.waterfallMat.map.offset.y = -(elapsed * 1.35) % 1;
        }
        const splashPulse = 1 + Math.sin(elapsed * 5.5) * 0.08;
        this.waterfallFoamRing.scale.set(splashPulse, splashPulse, 1);
      }

      // 3. Moored Pirate Ship pitching on ocean swell + GPU flag uniform
      if (this.pirateShipGroup.visible) {
        this.pirateShipGroup.position.y = -2.25 + Math.sin(elapsed * 1.35) * 0.32 * stormWaveBoost;
        this.pirateShipGroup.rotation.z = Math.sin(elapsed * 1.1) * 0.045 * stormWaveBoost;
        this.pirateShipGroup.rotation.x = Math.cos(elapsed * 0.95) * 0.03 * stormWaveBoost;
        this.flagUniforms.uTime.value = elapsed;
      }

      // 4. Lightweight tree wind sway & GPU-instanced coastal grass uniform
      const windStrength = this.currentWeather === 'storm' ? 0.34 : 0.16;
      this.grassUniforms.uTime.value = elapsed;
      this.grassUniforms.uWind.value = windStrength;
      for (let i = 0; i < this.trees.length; i++) {
        this.trees[i].rotation.z = Math.sin(elapsed * 1.65 + i * 1.4) * (windStrength * 0.14);
      }

      // 5. Circling 3D Seagulls
      for (let i = 0; i < this.seagulls.length; i++) {
        const bird = this.seagulls[i];
        const a = elapsed * bird.orbitSpeed + bird.phase;
        const x = Math.cos(a) * bird.orbitRadius;
        const z = Math.sin(a) * bird.orbitRadius - 8;
        const y = bird.baseHeight + Math.sin(elapsed * 1.6 + bird.phase) * 0.9;
        bird.root.position.set(x, y, z);
        bird.root.rotation.y = -a;
        const flap = Math.sin(elapsed * 8.5 + bird.phase * 2) * 0.52;
        bird.leftWing.rotation.z = flap;
        bird.rightWing.rotation.z = -flap;
      }
    }

    // 6. Flickering Perimeter Pirate Torches (additive sprite halos, 0 per-pixel PointLights)
    const torchHaloBase = this.currentWeather === 'moonlight' ? 2.8 : 2.2;
    for (let i = 0; i < this.torches.length; i++) {
      const t = this.torches[i];
      const flicker = Math.sin(elapsed * 13.5 + t.phase) * 0.14 + Math.cos(elapsed * 21 + t.phase) * 0.08;
      t.outerFlame.scale.set(1 + flicker * 0.4, 1 + flicker, 1 + flicker * 0.4);
      t.innerFlame.scale.setScalar(0.56 + flicker * 0.25);
      t.halo.scale.setScalar(torchHaloBase + flicker * 0.8);
    }

    // 7. Storm Rain & Lightning Flash (direct Float32Array update — 0 per-vertex method call overhead)
    if (this.currentWeather === 'storm') {
      const rPos = this.rainGeo.attributes.position as THREE.BufferAttribute;
      const rArr = rPos.array as Float32Array;
      const rCount = rPos.count;
      const dyRain = 34 * dt;
      const dxRain = 5.5 * dt;
      for (let i = 0; i < rCount; i++) {
        const i3 = i * 3;
        let rx = rArr[i3] - dxRain;
        let ry = rArr[i3 + 1] - dyRain;
        if (ry < -1.5) {
          ry = 30 + Math.random() * 4;
          rx = (Math.random() - 0.5) * 64;
        }
        rArr[i3] = rx;
        rArr[i3 + 1] = ry;
      }
      rPos.needsUpdate = true;

      this.lightningTimer -= dt;
      if (this.lightningTimer <= 0) {
        this.lightningTimer = 5.5 + Math.random() * 6.5;
        this.lightningFlash = 1.0;
        this.onLightningStrike?.();
      }
      if (this.lightningFlash > 0) {
        this.lightningFlash = Math.max(0, this.lightningFlash - dt * 4.5);
        if (sunLight) {
          sunLight.intensity = 1.45 + this.lightningFlash * 3.8;
        }
      }
    }

    // 8. Cloud drift, Sky Portal rotation, Dressrosa petals & Edge danger pulse
    this.cloudGroup.rotation.y = elapsed * (this.currentWeather === 'storm' ? 0.018 : 0.006);
    if (this.timesSquareVistaGroup.visible) {
      this.skyPortalGroup.rotation.z = elapsed * 0.35;
      this.skyPortalGroup.rotation.y = Math.sin(elapsed * 0.4) * 0.15;
    }
    if (this.dressrosaColosseumGroup.visible && this.dressrosaPetalGeo) {
      const pPos = this.dressrosaPetalGeo.attributes.position as THREE.BufferAttribute;
      const pArr = pPos.array as Float32Array;
      const pCount = pPos.count;
      const dyPetal = 1.8 * dt;
      const dxScale = 1.4 * dt;
      for (let i = 0; i < pCount; i++) {
        const i3 = i * 3;
        let px = pArr[i3] + Math.sin(elapsed * 1.4 + i) * dxScale;
        let py = pArr[i3 + 1] - dyPetal;
        if (py < 0.1) {
          py = 18 + Math.random() * 4;
          px = (Math.random() - 0.5) * 54;
        }
        pArr[i3] = px;
        pArr[i3 + 1] = py;
      }
      pPos.needsUpdate = true;

      for (const fish of this.fightingFishActors) {
        const fa = elapsed * fish.speed + fish.phase;
        const fx = Math.cos(fa) * fish.radius;
        const fz = Math.sin(fa) * fish.radius;
        const rawWave = Math.sin(elapsed * 2.4 + fish.phase * 3);
        const breach = rawWave > 0 ? rawWave * 2.35 : rawWave * 0.45;
        fish.root.position.set(fx, -1.25 + breach, fz);
        fish.root.rotation.y = -fa;
        fish.root.rotation.x = Math.cos(elapsed * 2.4 + fish.phase * 3) * -0.28;
      }
    }

    if (this.onigashimaSkullGroup.visible) {
      for (const l of this.onigashimaLanterns) {
        l.mesh.position.y = l.baseY + Math.sin(elapsed * 1.3 + l.phase) * 0.75;
        l.mesh.rotation.y = elapsed * 0.4 + l.phase;
      }
    }

    if (this.eniesLobbyVistaGroup.visible) {
      if (this.eniesAbyssWaterfallMat?.map) {
        this.eniesAbyssWaterfallMat.map.offset.y = -(elapsed * 1.25) % 1;
      }
      if (this.eniesMistRing) {
        this.eniesMistRing.rotation.z = elapsed * 0.16;
        const mPulse = 1 + Math.sin(elapsed * 2.2) * 0.04;
        this.eniesMistRing.scale.set(mPulse, mPulse, 1);
      }
    }

    if (this.eggheadVistaGroup.visible) {
      if (this.eggheadHoloRingOuter) {
        this.eggheadHoloRingOuter.rotation.z = elapsed * 0.48;
        this.eggheadHoloRingOuter.rotation.y = Math.sin(elapsed * 0.5) * 0.25;
      }
      if (this.eggheadHoloRingInner) {
        this.eggheadHoloRingInner.rotation.z = -elapsed * 0.65;
        this.eggheadHoloRingInner.rotation.x = Math.cos(elapsed * 0.6) * 0.35;
      }
      if (this.eggheadCrownGroup && this.eggheadCrownGroup.parent?.visible) {
        this.eggheadCrownGroup.position.y = 5.4 + Math.sin(elapsed * 1.4) * 0.55;
      }
    }

    if (this.elbafVistaGroup.visible) {
      if (this.elbafBifrostMat) {
        this.elbafBifrostMat.opacity = 0.58 + Math.sin(elapsed * 1.8) * 0.14;
      }
      if (this.elbafYggdrasilAura && this.elbafYggdrasilAura.parent?.visible) {
        this.elbafYggdrasilAura.rotation.z = elapsed * 0.22;
      }
    }

    if (this.skypieaVistaGroup.visible) {
      this.skypieaMaximGroup.position.x = 18 + Math.sin(elapsed * 0.28) * 9.5;
      this.skypieaMaximGroup.position.y = 33 + Math.sin(elapsed * 1.15) * 0.85;
      this.skypieaMaximGroup.rotation.z = Math.sin(elapsed * 0.9) * 0.04;
      for (const p of this.skypieaMaximPaddles) {
        p.rotation.x = elapsed * 4.2;
      }
      if (this.skypieaBellHalo && this.skypieaBellHalo.parent?.visible) {
        const bScale = 1 + Math.sin(elapsed * 2.6) * 0.14;
        this.skypieaBellHalo.scale.setScalar(bScale);
      }
    }

    if (this.impelDownVistaGroup.visible) {
      const lavaPulse = 0.88 + Math.sin(elapsed * 4.2) * 0.12;
      for (let i = 0; i < this.impelLavaDiscs.length; i++) {
        if (!this.impelLavaDiscs[i].visible) continue;
        const s = 0.92 + Math.sin(elapsed * 3.8 + i * 1.3) * 0.08;
        this.impelLavaDiscs[i].scale.setScalar(s);
      }
      if (this.impelFurnaceRing) {
        this.impelFurnaceRing.rotation.z = elapsed * 0.3;
        this.impelFurnaceRing.scale.setScalar(lavaPulse);
      }
    }

    if (this.mirrorWorldVistaGroup.visible) {
      for (const m of this.mirrorWorldActors) {
        m.root.position.y = m.baseY + Math.sin(elapsed * 1.25 + m.phase) * 0.72;
        m.root.rotation.x = m.baseRotX + Math.sin(elapsed * 0.85 + m.phase) * 0.06;
        m.root.rotation.z = m.baseRotZ + Math.cos(elapsed * 0.75 + m.phase) * 0.07;
      }
    }

    if (this.stageEmberGeo && this.currentQuality !== 'low') {
      this.stageEmbers.visible = true;
      const ePos = this.stageEmberGeo.attributes.position as THREE.BufferAttribute;
      const eArr = ePos.array as Float32Array;
      const eCount = ePos.count;
      const maxR = getActiveArenaRadius() * 1.35;
      const dxEmberScale = 0.45 * dt;
      for (let i = 0; i < eCount; i++) {
        const i3 = i * 3;
        let ex = eArr[i3] + Math.sin(elapsed * 1.1 + i) * dxEmberScale;
        let ey = eArr[i3 + 1] + (0.85 + (i % 3) * 0.35) * dt;
        if (ey > 19) {
          ey = 0.3;
          const a = Math.random() * Math.PI * 2;
          const r = 3 + Math.random() * maxR;
          ex = Math.cos(a) * r;
          eArr[i3 + 2] = Math.sin(a) * r;
        }
        eArr[i3] = ex;
        eArr[i3 + 1] = ey;
      }
      ePos.needsUpdate = true;
    } else if (this.stageEmbers) {
      this.stageEmbers.visible = false;
    }
    this.dangerRingMat.opacity =
      0.34 + edgeDangerFactor * 0.45 + Math.sin(elapsed * 5.2) * 0.1;

    // 9. Ground impact crack fade-out
    for (const c of this.groundCracks) {
      if (!c.active) continue;
      c.age += dt;
      if (c.age >= c.maxAge) {
        c.active = false;
        c.mesh.visible = false;
      } else if (c.age > c.maxAge - 3) {
        c.mat.opacity = Math.max(0, ((c.maxAge - c.age) / 3) * 0.95);
      }
    }

    // 9b. Kaido Rising Sea Tsunami Flood animation
    if (this.tsunamiTimer > 0) {
      this.tsunamiTimer = Math.max(0, this.tsunamiTimer - dt);
      const u = 1 - this.tsunamiTimer / Math.max(0.1, this.tsunamiDuration);
      const rise =
        u < 0.2
          ? u / 0.2
          : u > 0.78
            ? Math.max(0, (1 - u) / 0.22)
            : 1.0;
      this.tsunamiFloodGroup.position.y = THREE.MathUtils.lerp(-0.85, 0.24, rise);
      this.tsunamiFloodMat.opacity = 0.72 * rise;
      this.tsunamiVortexRing.rotation.z = elapsed * 2.8;
      if (this.tsunamiTimer <= 0) {
        this.tsunamiFloodGroup.visible = false;
      }
    }

    // 9c. Twin Strongholds & 3 Tactical Mid-Map Objective Pedestals animation (0 cost in 1v1!)
    if (this.twinStrongholdBuilt && this.twinStrongholdGroup.visible) {
      this.updateTwinStrongholds(elapsed);
    }

    // 9d. 3vs3 One Piece MOBA Battlefield animation (Turrets, Range Rings, Lock-on Lasers, Ambush Bushes, Minions)
    if (this.mobaBattlefieldBuilt && this.mobaBattlefieldGroup.visible) {
      this.updateMobaBattlefield(dt, elapsed);
    }

    // 10. Shattering debris physics
    for (let i = this.debris.length - 1; i >= 0; i--) {
      const d = this.debris[i];
      d.life += dt;
      d.vel.y -= 24 * dt;
      d.mesh.position.addScaledVector(d.vel, dt);
      d.mesh.rotation.x += d.rotVel.x * dt;
      d.mesh.rotation.y += d.rotVel.y * dt;
      d.mesh.rotation.z += d.rotVel.z * dt;

      if (
        d.mesh.position.y < 0.22 &&
        Math.hypot(d.mesh.position.x, d.mesh.position.z) < getActiveArenaRadius()
      ) {
        d.mesh.position.y = 0.22;
        d.vel.y *= -0.35;
        d.vel.x *= 0.72;
        d.vel.z *= 0.72;
      }

      const progress = d.life / d.maxLife;
      if (progress > 0.65) {
        const shrink = Math.max(0.01, 1 - (progress - 0.65) / 0.35);
        d.mesh.scale.multiplyScalar(Math.pow(shrink, 0.14));
      }

      if (d.life >= d.maxLife) {
        this.group.remove(d.mesh);
        this.debris.splice(i, 1);
      }
    }
  }

  public dispose(): void {
    this.disposed = true;
    this.disposeMobaBossAssets();
    this.animeEnhancer?.dispose();
    this.animeSkyDome?.geometry.dispose();
    this.animeSkyMat?.dispose();
    this.bvh.clearAndDisposeTrees();
    this.sharedCrateGeo.dispose();
    this.sharedPlankGeo.dispose();
    this.sharedPillarGeo.dispose();
    this.sharedPillarCapGeo.dispose();
    this.sharedPillarBaseGeo.dispose();
    this.sharedPropShadowGeo.dispose();
    this.sharedStoneChunkGeo.dispose();
    this.sharedCrackGeo.dispose();
    this.oceanGeo.dispose();
    this.flagGeo?.dispose();
    this.rainGeo.dispose();
    this.rainMat.dispose();
    this.dressrosaPetalGeo?.dispose();
    this.dressrosaPetalMat?.dispose();
    this.crateMat.dispose();
    this.pillarMat.dispose();
    this.propShadowMat?.dispose();
    this.crateDebrisMat?.dispose();
    this.pillarDebrisMat?.dispose();
    this.dangerRingMat.dispose();
    this.foamMat.dispose();
    this.waterfallMat?.dispose();
    this.topDeckMat.dispose();
    this.rubberDeckCapGeo?.dispose();
    this.floorEmblemTex?.dispose();
    this.floorEmblemMat?.dispose();
    this.marineBannerTex?.dispose();
    this.stageEmberGeo?.dispose();
    this.stageEmberMat?.dispose();
    this.skyscraperTex?.dispose();
    for (const d of this.extraDisposables) {
      d.dispose();
    }
    this.extraDisposables = [];
    for (const c of this.groundCracks) {
      c.mat.dispose();
    }
    for (const b of this.bossTelegraphPool) {
      b.fillMat.dispose();
      b.rimMat.dispose();
    }
    for (const t of this.treasureActors) {
      t.ringMat.dispose();
      t.beaconMat.dispose();
    }
    this.strongholdActors = [];
    this.tacticalObjectives = [];
    this.tacticalLaneStrips = [];
    this.mobaTowerPool = [];
    this.mobaBushPool = [];
    this.mobaMinionPool = [];
    this.mobaMonsterPool = [];
    this.mobaHealthRelicPool = [];
    this.mobaVanguardPool = [];
    this.mobaRiverCurrentMesh = null;
    this.mobaRiverCurrentMat = null;
    this.mobaRiverFoamMat = null;
    this.mobaKingKongPitOuterMat = null;
    this.mobaKingKongPitInnerMesh = null;
    this.mobaKingKongPitInnerMat = null;
    this.mobaDragonPitOuterMat = null;
    this.mobaDragonPitInnerMesh = null;
    this.mobaDragonPitInnerMat = null;
    this.mobaDragonSplashOuterMesh = null;
    this.mobaDragonSplashOuterMat = null;
    this.mobaDragonSplashFoamMesh = null;
    this.mobaDragonSplashFoamMat = null;
    this.mobaDragonSplashCrestGroup = null;
    this.mobaDragonSplashCrestMat = null;
  }
}
