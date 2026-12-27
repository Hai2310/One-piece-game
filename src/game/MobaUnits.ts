import { lightArenaMaterial, radialInlay } from './MobaArt';
import { PoseTrack, mobaNet, type TrackPose } from '../network/netTiming';
import * as THREE from 'three';
import * as YUKA from 'yuka';
import { GLTFLoader, type GLTF } from 'three/addons/loaders/GLTFLoader.js';
import { DRACOLoader } from 'three/addons/loaders/DRACOLoader.js';
import * as SkeletonUtils from 'three/examples/jsm/utils/SkeletonUtils.js';
import { mergeSkinnedParts, shareSkeletons } from './skinnedParts';
import { MeshoptDecoder } from 'meshoptimizer/decoder';
import { BossMoveFx, BossWhirlpool, FX_INK, monsterInk } from './BossMoveFx';
import { MinionArmy, type MinionMotion, type MinionTarget } from './minions/army';
import { LEGION, type MinionKind } from './minions/designs';
import { liveCanvas } from './liveCanvas';
import { BOSS_BLOWS_TO_THROW, BOSS_MOVES, type BossKind, type BossMoveId, type BossMoveNet } from '../../shared/bossMoves';
import { BOSS_EVOLVE_SEC, BOSS_FINAL_SEC, BOSS_FORMS, monsterLevelAt, type BossStage } from '../../shared/bossGrowth';
import { getAppLanguage, getLocalizedFightText } from '../i18n';
import type { CrowdControlKind } from '../../shared/crowdControl';
import type { MobaMapThemeId } from '../../shared/combatConstants';
import type {
  MobaMinionNetState,
  MobaMinionType,
  MobaMonsterNetState,
  MobaMonsterType,
} from '../../shared/protocol';

const HP_BAR_CAPACITY = 192;
const INTERP_DURATION_SEC = 0.1; // fallback only (no snapshot history yet)
const TRACK_TMP: TrackPose = { x: 0, y: 0, z: 0, yaw: 0 };
const LOD_TIER0_SQ = 48 * 48;
const LOD_TIER1_SQ = 76 * 76;
const LOD_CULL_SQ = 118 * 118;
const MANGA_INK_HEX = 0x120d1c;
const HIT_FLASH_DURATION_SEC = 0.16;
const UNIT_SCALE = new THREE.Vector3(1, 1, 1);
const HIT_FLASH_COLOR = new THREE.Color(0xfff1d6);
const TMP_EMISSIVE_COLOR = new THREE.Color();

/** `lifeSize`: built in game metres around the spot it rises from, with its own fight clips. */
interface MonsterModel {
  url: string;
  targetHeight: number;
  lifeSize?: boolean;
}
const MONSTER_GLB_CONFIG: Record<MobaMonsterType, MonsterModel> = {
  sea_king: { url: '/models/bosses/tide_dragon.glb', targetHeight: 9.4, lifeSize: true },
  kraken: { url: '/models/bosses/captain_kraken.glb', targetHeight: 8.1, lifeSize: true },
  red_buff: { url: '/models/monsters/moba_red_buff_magma_titan.glb', targetHeight: 4.3 },
  blue_buff: { url: '/models/monsters/moba_blue_buff_frost_leviathan.glb', targetHeight: 4.1 },
  wolves: { url: '/models/monsters/moba_jungle_wolf_pack.glb', targetHeight: 2.3 },
  giant_crab: { url: '/models/monsters/moba_giant_reef_crab.glb', targetHeight: 2.65 },
  baboon_swordsman: { url: '/models/monsters/moba_humandrill_swordsman.glb', targetHeight: 3.45 },
  sea_ostrich: { url: '/models/monsters/moba_sea_ostrich.glb', targetHeight: 3.2 },
};

/** The river bosses once they have evolved. `size`: how much larger they stand on the map. */
const WARLORD: MonsterModel = { url: '/models/bosses/captain_kraken_war.glb', targetHeight: 8.8, lifeSize: true };
const EMPEROR: MonsterModel = { url: '/models/bosses/captain_kraken_emperor.glb', targetHeight: 10.4, lifeSize: true };
const STORM_DRAGON: MonsterModel = { url: '/models/bosses/tide_dragon_storm.glb', targetHeight: 11.1, lifeSize: true };
const BOSS_LOOKS: Record<BossKind, Record<BossStage, { model: MonsterModel; size: number }>> = {
  kraken: { 1: { model: MONSTER_GLB_CONFIG.kraken, size: 1 }, 2: { model: WARLORD, size: 1.12 }, 3: { model: EMPEROR, size: 1.22 } },
  sea_king: { 1: { model: MONSTER_GLB_CONFIG.sea_king, size: 1 }, 2: { model: STORM_DRAGON, size: 1.12 }, 3: { model: STORM_DRAGON, size: 1.12 } },
};
const isRiverBoss = (kind: MobaMonsterType): kind is BossKind => kind === 'sea_king' || kind === 'kraken';
const modelOf = (kind: MobaMonsterType, form: BossStage): MonsterModel => (isRiverBoss(kind) ? BOSS_LOOKS[kind][form].model : MONSTER_GLB_CONFIG[kind]);
/** The next form is fetched a minute before it is needed. */
const FETCH_SECOND_FORM_LEVEL = monsterLevelAt(BOSS_EVOLVE_SEC - 60);
const FETCH_LAST_FORM_LEVEL = monsterLevelAt(BOSS_FINAL_SEC - 60);

const BOSS_RISE_SEC = 1.3;
const BOSS_SINK_SEC = 1.6;
/** A boss that evolves goes under this fast and comes up again in its new form. */
const BOSS_MORPH_SEC = 0.95;
/** Deep enough to hide antlers and hat below the water. */
const depthOf = (entry: MonsterVisualEntry): number => modelOf(entry.kind, entry.form).targetHeight + 1.7;
/** Announced attack -> clip and the moment in the clip at which it lands. Camps have no clips, see `campPose`. */
const BOSS_CLIPS: Partial<Record<BossMoveId, { name: string; hitSec: number; then?: string }>> = {
  slam: { name: 'Slam', hitSec: 1.15 },
  whirl: { name: 'Whirl', hitSec: 1.4 },
  breath: { name: 'Breath', hitSec: 1.1 },
  sweep: { name: 'Sweep', hitSec: 1.05 },
  upheaval: { name: 'Slam', hitSec: 1.15 },
  // breathes in deeply, then roars the sea up
  geysers: { name: 'Breath', hitSec: 0.92, then: 'Roar' },
};

/** Acting of a river boss: one-shot clips over its idle loop. */
interface BossRig {
  clips: Map<string, THREE.AnimationAction>;
  playing: THREE.AnimationAction | null;
  /** Seconds left of the clip in progress. */
  left: number;
  /** Seconds left of an announced attack; normal blows do not cut in. */
  special: number;
  inCombat: boolean;
  rise: number;
  sink: number;
  mouth: THREE.Object3D | null;
}

/** Name and wind-up of an announced attack, hung under the boss's HP bar. */
interface BossCast {
  sprite: THREE.Sprite;
  ctx: CanvasRenderingContext2D;
  tex: THREE.CanvasTexture;
  move: BossMoveId | null;
  t: number;
  windup: number;
  drawn: number;
  /** Normal blows since the last throw, shown as lit pips while no attack is announced. */
  blows: number;
  pips: number;
}

const GLOWING_MONSTER_PART = /eye|glint|core|lava|magma|frost|gem|rune|crystal|glow|foam/i;

/** One-colour body parts without glow or outline role can share a material with vertex colours. */
function isPlainMonsterPart(mesh: THREE.SkinnedMesh): boolean {
  const m = mesh.material as THREE.MeshStandardMaterial;
  return (
    m.type === 'MeshStandardMaterial' && !m.map && !m.emissiveMap && !m.alphaMap && !m.transparent &&
    m.emissive.getHex() === 0 && !/outline/i.test(mesh.name) && !/outline/i.test(m.name) &&
    !GLOWING_MONSTER_PART.test(m.name)
  );
}

const MINION_VARIANTS: readonly MobaMinionType[] = [
  'melee',
  'ranged',
  'cannon',
  'super',
  'mini_kraken',
];

function createToonGradientTexture(): THREE.DataTexture {
  const data = new Uint8Array([
    86, 86, 86, 255,
    152, 152, 152, 255,
    224, 224, 224, 255,
    255, 255, 255, 255,
  ]);
  const tex = new THREE.DataTexture(data, 4, 1, THREE.RGBAFormat);
  tex.minFilter = THREE.NearestFilter;
  tex.magFilter = THREE.NearestFilter;
  tex.needsUpdate = true;
  return tex;
}

interface MinionInterpRecord {
  id: number;
  team: 1 | 2;
  kind: MinionKind;
  prevX: number;
  prevY: number;
  prevZ: number;
  targetX: number;
  targetY: number;
  targetZ: number;
  curX: number;
  curY: number;
  curZ: number;
  prevYaw: number;
  targetYaw: number;
  curYaw: number;
  interpTimer: number;
  track: PoseTrack;
  lastNetSeq: number;
  hpRatio: number;
  attacking: boolean;
  ccKind: CrowdControlKind | null;
  lastSeenEpoch: number;
  motion: MinionMotion;
}

/** Attack of a jungle camp in progress. */
interface CampCast {
  id: BossMoveId;
  toss: boolean;
  t: number;
  windup: number;
}

/**
 * Body of a camp monster during its attack. `q` runs to 1 at the blow, `after` counts the seconds since.
 * Quake: a crouch, a leap and a stamp. Toss: head down to the ground, then it whips up.
 */
function campPose(toss: boolean, q: number, after: number): { pitch: number; lift: number; tall: number } {
  if (q < 1) {
    const down = THREE.MathUtils.smoothstep(q, 0, toss ? 0.6 : 0.42);
    if (toss) {
      const whip = THREE.MathUtils.smoothstep(q, 0.84, 1);
      return { pitch: 0.44 * down - 0.98 * whip, lift: 0.5 * whip, tall: 1 - 0.24 * down + 0.4 * whip };
    }
    const air = q < 0.46 ? 0 : Math.sin((((q - 0.46) / 0.54) ** 0.8) * Math.PI);
    return { pitch: 0.18 * down - 0.4 * air, lift: 1.9 * air, tall: 1 - 0.24 * down * (1 - air) + 0.08 * air };
  }
  const k = Math.max(0, 1 - after / 0.38);
  return toss ? { pitch: -0.54 * k, lift: 0.5 * k * k, tall: 1 + 0.16 * k } : { pitch: 0.16 * k, lift: 0, tall: 1 - 0.32 * k * Math.cos((1 - k) * 5) };
}

/** What the minions need to know about the rest of the match. */
export interface MinionSurroundings {
  localTeam: 1 | 2;
  /** Where the player's own hero stands. */
  x: number;
  z: number;
  heroes: ReadonlyArray<{ team: 1 | 2; x: number; z: number; alive: boolean }>;
  towers: ReadonlyArray<{ team: 1 | 2; x: number; z: number; alive: boolean }>;
}

interface MonsterVisualEntry {
  id: string;
  kind: MobaMonsterType;
  root: THREE.Group;
  modelPivot: THREE.Group;
  vehicle: YUKA.Vehicle;
  seekBehavior: YUKA.SeekBehavior;
  animatedLimbs: THREE.Object3D[];
  tentacles: THREE.Object3D[];
  orbitalGroups: THREE.Object3D[];
  groundRuneGroup: THREE.Group | null;
  corePulseMesh: THREE.Mesh | null;
  awakenedHaloGroup: THREE.Group | null;
  awakenedRingA: THREE.Mesh | null;
  awakenedRingB: THREE.Mesh | null;
  awakenedShardOrbit: THREE.Group | null;
  awakenedShards: THREE.Object3D[];
  stunHalo: THREE.Mesh;
  mixer: THREE.AnimationMixer | null;
  idleAction: THREE.AnimationAction | null;
  attackAction: THREE.AnimationAction | null;
  playingAttackClip: boolean;
  vortexGroup: THREE.Group | null;
  whirlpool: BossWhirlpool | null;
  boss: BossRig | null;
  cast: BossCast | null;
  /** Form of a river boss that is on show. */
  form: BossStage;
  /** Seconds into the change to the next form, -1 when none is under way. */
  morphT: number;
  camp: CampCast | null;
  glbLoaded: boolean;
  glbRequested: boolean;
  hpSprite: THREE.Sprite;
  baseHpY: number;
  hpCanvas: HTMLCanvasElement;
  hpCtx: CanvasRenderingContext2D | null;
  hpTex: THREE.CanvasTexture;
  lastHpDrawn: number;
  lastMaxHpDrawn: number;
  lastStageDrawn: BossStage;
  lastLevelDrawn: number;
  lastAlive: boolean;
  currentYaw: number;
  curY: number;
  lastHp: number;
  hitFlashTimer: number;
  hitFlashActive: boolean;
  flashMaterials: Array<THREE.MeshStandardMaterial | THREE.MeshToonMaterial>;
  lungeOffset: number;
  lastAttackSeq: number;
  attackAnimTimer: number;
  attackSwingSign: 1 | -1;
  attackFxFired: boolean;
  prevWorldX: number;
  prevWorldZ: number;
  smoothedMoveSpeed: number;
  walkCyclePhase: number;
}

/**
 * Renders 60+ MOBA lane minions via 96-capacity InstancedMesh pools (3-tier distance LOD,
 * 100ms smooth interpolation, single-draw-call instanced HP bars) and Jungle Monsters /
 * River Epics driven by YUKA.Vehicle + SeekBehavior + GLTFLoader Sea King.
 */
export class MobaUnits {
  public readonly group = new THREE.Group();
  public readonly bossFx = new BossMoveFx();
  /** Called with a freshly loaded monster model, before it is first drawn. */
  public onModelLoaded: ((model: THREE.Object3D) => void) | null = null;
  /** A river boss surfaces, attacks somebody or goes down. */
  public onBossRoar: ((kind: MobaMonsterType, x: number, z: number) => void) | null = null;
  /** A river boss changes into its next form. */
  public onBossEvolve: ((kind: BossKind, stage: BossStage, x: number, z: number) => void) | null = null;

  private readonly toonGradient: THREE.DataTexture;
  private readonly outlineSingleMat: THREE.MeshBasicMaterial;
  private readonly glbOutlineMat: THREE.MeshBasicMaterial;

  private readonly disposablesGeo: THREE.BufferGeometry[] = [];
  private readonly disposablesMat: THREE.Material[] = [];
  private readonly disposablesTex: THREE.Texture[] = [];

  public readonly army: MinionArmy;
  private readonly minionRecords = new Map<number, MinionInterpRecord>();
  private readonly monsterEntries = new Map<string, MonsterVisualEntry>();
  /** By address; the bosses change into other models during a match. */
  private readonly monsterGlbCache = new Map<string, Promise<GLTF | null>>();
  private readonly monsterGlbReady = new Map<string, GLTF>();
  /** Height of the ground, set by the engine. */
  public groundAt: (x: number, z: number) => number = () => 0;
  private readonly monsterGlbQueue: Array<{ entry: MonsterVisualEntry; kind: MobaMonsterType }> = [];
  private monsterGlbQueueRunning = false;
  private monsterGlbTimer: number | null = null;

  // Instanced mini HP bars for minions
  private readonly hpInstanced: THREE.InstancedMesh;
  private readonly hpRatioAttr: THREE.InstancedBufferAttribute;
  private readonly hpTeamAttr: THREE.InstancedBufferAttribute;
  private readonly hpRatioData = new Float32Array(HP_BAR_CAPACITY);
  private readonly hpTeamData = new Float32Array(HP_BAR_CAPACITY);

  private readonly dummy = new THREE.Object3D();
  private readonly tmpAttackPos = new THREE.Vector3();

  private syncEpoch = 0;
  private disposed = false;
  private readonly mountedAtMs = Date.now();

  private gltfLoader: GLTFLoader | null = null;
  private dracoLoader: DRACOLoader | null = null;

  constructor(mapTheme: MobaMapThemeId = 'grandline_classic') {
    this.group.name = 'MobaUnits';
    this.group.add(this.bossFx.group);
    this.bossFx.mouthOf = (id, out) => {
      const jaw = this.monsterEntries.get(id)?.boss?.mouth;
      if (!jaw) return false;
      jaw.updateWorldMatrix(true, false);
      out.set(0, 2.1, 0).applyMatrix4(jaw.matrixWorld);
      return true;
    };

    this.toonGradient = createToonGradientTexture();
    this.disposablesTex.push(this.toonGradient);

    this.outlineSingleMat = this.trackMat(
      new THREE.MeshBasicMaterial({
        color: MANGA_INK_HEX,
        side: THREE.BackSide,
      })
    );

    this.glbOutlineMat = this.trackMat(
      new THREE.MeshBasicMaterial({
        color: MANGA_INK_HEX,
        side: THREE.FrontSide,
      })
    );

    this.army = new MinionArmy(mapTheme, this.toonGradient, MANGA_INK_HEX);
    this.group.add(this.army.group);

    // Instanced mini HP bars (1 draw call for all active minions)
    const hpGeo = this.trackGeo(new THREE.PlaneGeometry(1.52, 0.19));
    this.hpRatioAttr = new THREE.InstancedBufferAttribute(this.hpRatioData, 1);
    this.hpRatioAttr.setUsage(THREE.DynamicDrawUsage);
    this.hpTeamAttr = new THREE.InstancedBufferAttribute(this.hpTeamData, 1);
    this.hpTeamAttr.setUsage(THREE.DynamicDrawUsage);
    hpGeo.setAttribute('aHpRatio', this.hpRatioAttr);
    hpGeo.setAttribute('aTeam', this.hpTeamAttr);

    const hpMat = this.trackMat(
      new THREE.ShaderMaterial({
        vertexShader: /* glsl */ `
          attribute float aHpRatio;
          attribute float aTeam;
          varying vec2 vUv;
          varying float vHpRatio;
          varying float vTeam;
          void main() {
            vUv = uv;
            vHpRatio = aHpRatio;
            vTeam = aTeam;
            vec4 localPos = vec4(position, 1.0);
            #ifdef USE_INSTANCING
              localPos = instanceMatrix * localPos;
            #endif
            gl_Position = projectionMatrix * modelViewMatrix * localPos;
          }
        `,
        fragmentShader: /* glsl */ `
          varying vec2 vUv;
          varying float vHpRatio;
          varying float vTeam;
          void main() {
            float border = step(vUv.x, 0.03) + step(0.97, vUv.x) + step(vUv.y, 0.14) + step(0.86, vUv.y);
            if (border > 0.5) {
              gl_FragColor = vec4(0.05, 0.08, 0.15, 0.92);
              return;
            }
            float innerX = (vUv.x - 0.03) / 0.94;
            if (innerX <= vHpRatio) {
              vec3 allyCol = vec3(0.22, 0.74, 0.97);
              vec3 enemyCol = vec3(0.94, 0.27, 0.27);
              vec3 col = vTeam < 1.5 ? allyCol : enemyCol;
              gl_FragColor = vec4(col, 0.96);
            } else {
              gl_FragColor = vec4(0.1, 0.13, 0.22, 0.85);
            }
          }
        `,
        transparent: true,
        depthWrite: false,
      })
    );

    this.hpInstanced = new THREE.InstancedMesh(hpGeo, hpMat, HP_BAR_CAPACITY);
    this.hpInstanced.count = 0;
    this.hpInstanced.frustumCulled = false;
    this.hpInstanced.renderOrder = 18;
    this.group.add(this.hpInstanced);
  }

  private trackGeo<T extends THREE.BufferGeometry>(geo: T): T {
    this.disposablesGeo.push(geo);
    return geo;
  }

  private trackMat<T extends THREE.Material>(mat: T): T {
    lightArenaMaterial(mat);
    this.disposablesMat.push(mat);
    return mat;
  }

  private getOrCreateMonster(m: MobaMonsterNetState): MonsterVisualEntry {
    const existing = this.monsterEntries.get(m.id);
    if (existing) return existing;

    const root = new THREE.Group();
    root.name = `Monster_${m.id}`;
    root.frustumCulled = false;
    this.group.add(root);

    const modelPivot = new THREE.Group();
    modelPivot.frustumCulled = false;
    root.add(modelPivot);

    const vehicle = new YUKA.Vehicle();
    vehicle.position.set(m.x, 0, m.z);
    vehicle.maxSpeed = m.kind === 'sea_king' || m.kind === 'kraken' ? 4.5 : 6.8;
    vehicle.maxForce = 18;
    vehicle.updateOrientation = false;

    const seekBehavior = new YUKA.SeekBehavior(new YUKA.Vector3(m.x, 0, m.z));
    vehicle.steering.add(seekBehavior);

    const animatedLimbs: THREE.Object3D[] = [];
    const tentacles: THREE.Object3D[] = [];
    const orbitalGroups: THREE.Object3D[] = [];

    const corePulseMesh = this.buildProceduralMonsterRig(
      m.kind,
      modelPivot,
      animatedLimbs,
      tentacles,
      orbitalGroups
    );

    const isMinorCamp =
      m.kind === 'wolves' ||
      m.kind === 'giant_crab' ||
      m.kind === 'baboon_swordsman' ||
      m.kind === 'sea_ostrich';
    const groundRuneGroup =
      m.kind === 'blue_buff' || m.kind === 'red_buff'
        ? this.buildBuffGroundRune(root, m.kind === 'blue_buff')
        : isMinorCamp
          ? this.buildMinorCampGroundRune(root, m.kind)
          : null;

    const isEpic = m.kind === 'sea_king' || m.kind === 'kraken';
    const lifeSize = Boolean(MONSTER_GLB_CONFIG[m.kind].lifeSize);
    const awakenedHalo = isEpic && !lifeSize ? this.buildAwakenedBossHalo(root, m.kind) : null;
    const whirlpool = m.kind === 'sea_king' || m.kind === 'kraken' ? new BossWhirlpool(m.kind) : null;
    if (whirlpool) {
      whirlpool.wear(m.st ?? 1);
      root.add(whirlpool.mesh);
    }
    const cast = whirlpool ? this.buildBossCast(root) : null;

    // Floating HP sprite (256x52 crisp header + segmented bar + exact numeric HP)
    const { canvas: hpCanvas, ctx: hpCtx, tex: hpTex } = liveCanvas(256, 52);
    this.disposablesTex.push(hpTex);

    const hpMat = this.trackMat(
      new THREE.SpriteMaterial({
        map: hpTex,
        transparent: true,
        depthWrite: false,
        depthTest: false,
      })
    );
    const hpSprite = new THREE.Sprite(hpMat);
    const isBuff = m.kind === 'blue_buff' || m.kind === 'red_buff';
    const baseHpY =
      isEpic
        ? MONSTER_GLB_CONFIG[m.kind].targetHeight + 0.6
        : isBuff
          ? 4.4
          : 3.4;
    hpSprite.position.set(0, baseHpY, 0);
    hpSprite.scale.set(isEpic ? 5.8 : 3.2, isEpic ? 1.16 : 0.65, 1);
    hpSprite.frustumCulled = false;
    hpSprite.renderOrder = 20;
    root.add(hpSprite);

    const stunHaloGeo = this.trackGeo(
      new THREE.TorusGeometry(isEpic ? 2.2 : 1.05, isEpic ? 0.14 : 0.08, 6, 18)
    );
    stunHaloGeo.rotateX(Math.PI / 2);
    const stunHaloMat = this.trackMat(
      new THREE.MeshBasicMaterial({
        color: 0xfacc15,
        transparent: true,
        opacity: 0.9,
      })
    );
    const stunHalo = new THREE.Mesh(stunHaloGeo, stunHaloMat);
    stunHalo.position.set(0, Math.max(1.8, baseHpY - 1.1), 0);
    stunHalo.frustumCulled = false;
    stunHalo.visible = false;
    root.add(stunHalo);

    const entry: MonsterVisualEntry = {
      id: m.id,
      kind: m.kind,
      root,
      modelPivot,
      vehicle,
      seekBehavior,
      animatedLimbs,
      tentacles,
      orbitalGroups,
      groundRuneGroup,
      corePulseMesh,
      awakenedHaloGroup: awakenedHalo?.group ?? null,
      awakenedRingA: awakenedHalo?.ringA ?? null,
      awakenedRingB: awakenedHalo?.ringB ?? null,
      awakenedShardOrbit: awakenedHalo?.shardOrbit ?? null,
      awakenedShards: awakenedHalo?.shards ?? [],
      stunHalo,
      mixer: null,
      idleAction: null,
      attackAction: null,
      playingAttackClip: false,
      vortexGroup: isEpic && !whirlpool ? this.buildEpicWaterVortex(root, m.kind) : null,
      whirlpool,
      boss: null,
      cast,
      form: isRiverBoss(m.kind) ? m.st ?? 1 : 1,
      morphT: -1,
      camp: null,
      glbLoaded: false,
      glbRequested: false,
      hpSprite,
      baseHpY,
      hpCanvas,
      hpCtx,
      hpTex,
      lastHpDrawn: -1,
      lastMaxHpDrawn: -1,
      lastStageDrawn: 1,
      lastLevelDrawn: 0,
      lastAlive: m.alive,
      currentYaw: m.facingYaw,
      curY: 0,
      lastHp: m.hp,
      hitFlashTimer: 0,
      hitFlashActive: false,
      flashMaterials: [],
      lungeOffset: 0,
      lastAttackSeq: m.attackSeq ?? 0,
      attackAnimTimer: 0,
      attackSwingSign: 1,
      attackFxFired: true,
      prevWorldX: m.x,
      prevWorldZ: m.z,
      smoothedMoveSpeed: 0,
      walkCyclePhase: 0,
    };
    this.rebuildMonsterFlashMaterials(entry);

    if (m.alive && Date.now() - this.mountedAtMs >= 2000) {
      this.enqueueMonsterGlb(entry, m.kind);
    }

    this.monsterEntries.set(m.id, entry);
    return entry;
  }

  private buildMinorCampGroundRune(parent: THREE.Group, kind: MobaMonsterType): THREE.Group {
    const runeGroup = new THREE.Group();
    runeGroup.position.set(0, 0.06, 0);
    parent.add(runeGroup);

    let radius = 1.76;
    let primaryHex = 0xf59e0b;
    let secondaryHex = 0xfde68a;
    let sigilSides = 6;

    if (kind === 'wolves') {
      radius = 1.98;
      primaryHex = 0x94a3b8;
      secondaryHex = 0xf59e0b;
      sigilSides = 6;
    } else if (kind === 'giant_crab') {
      radius = 1.82;
      primaryHex = 0xef4444;
      secondaryHex = 0xf97316;
      sigilSides = 8;
    } else if (kind === 'baboon_swordsman') {
      radius = 1.72;
      primaryHex = 0xdc2626;
      secondaryHex = 0xe2e8f0;
      sigilSides = 5;
    } else if (kind === 'sea_ostrich') {
      radius = 1.76;
      primaryHex = 0xf59e0b;
      secondaryHex = 0x38bdf8;
      sigilSides = 6;
    }

    const outerGeo = this.trackGeo(new THREE.RingGeometry(radius - 0.13, radius, 28));
    outerGeo.rotateX(-Math.PI / 2);
    const outerMat = this.trackMat(
      new THREE.MeshBasicMaterial({
        color: primaryHex,
        transparent: true,
        opacity: 0.5,
        side: THREE.DoubleSide,
        depthWrite: false,
      })
    );
    const outerMesh = new THREE.Mesh(outerGeo, outerMat);
    outerMesh.renderOrder = 4;
    runeGroup.add(outerMesh);

    const sigilGeo = this.trackGeo(
      radialInlay(radius * 0.89, sigilSides * 2)
    );
    sigilGeo.rotateX(-Math.PI / 2);
    const sigilMat = this.trackMat(
      new THREE.MeshBasicMaterial({
        color: secondaryHex,
        transparent: true,
        opacity: 0.42,
        side: THREE.DoubleSide,
        depthWrite: false,
      })
    );
    const sigilMesh = new THREE.Mesh(sigilGeo, sigilMat);
    sigilMesh.position.y = 0.008;
    sigilMesh.renderOrder = 4;
    runeGroup.add(sigilMesh);

    const discGeo = this.trackGeo(new THREE.CircleGeometry(radius * 0.6, 24));
    discGeo.rotateX(-Math.PI / 2);
    const discMat = this.trackMat(
      new THREE.MeshBasicMaterial({
        color: primaryHex,
        transparent: true,
        opacity: 0.12,
        side: THREE.DoubleSide,
        depthWrite: false,
      })
    );
    const discMesh = new THREE.Mesh(discGeo, discMat);
    discMesh.position.y = 0.004;
    discMesh.renderOrder = 3;
    runeGroup.add(discMesh);

    return runeGroup;
  }

  private buildBuffGroundRune(parent: THREE.Group, isBlue: boolean): THREE.Group {
    const runeGroup = new THREE.Group();
    runeGroup.position.set(0, 0.08, 0);
    parent.add(runeGroup);

    const primaryHex = isBlue ? 0x38bdf8 : 0xf97316;
    const secondaryHex = isBlue ? 0xcffafe : 0xffda79;

    const outerGeo = this.trackGeo(new THREE.RingGeometry(2.15, 2.45, 32));
    outerGeo.rotateX(-Math.PI / 2);
    const outerMat = this.trackMat(
      new THREE.MeshBasicMaterial({
        color: primaryHex,
        transparent: true,
        opacity: 0.85,
        side: THREE.DoubleSide,
        depthWrite: false,
      })
    );
    const outerMesh = new THREE.Mesh(outerGeo, outerMat);
    outerMesh.renderOrder = 5;
    runeGroup.add(outerMesh);

    const sigilGeo = this.trackGeo(radialInlay(2.08, isBlue ? 12 : 8));
    sigilGeo.rotateX(-Math.PI / 2);
    const sigilMat = this.trackMat(
      new THREE.MeshBasicMaterial({
        color: secondaryHex,
        transparent: true,
        opacity: 0.72,
        side: THREE.DoubleSide,
        depthWrite: false,
      })
    );
    const sigilMesh = new THREE.Mesh(sigilGeo, sigilMat);
    sigilMesh.position.y = 0.01;
    sigilMesh.renderOrder = 5;
    runeGroup.add(sigilMesh);

    const discGeo = this.trackGeo(new THREE.CircleGeometry(1.35, 24));
    discGeo.rotateX(-Math.PI / 2);
    const discMat = this.trackMat(
      new THREE.MeshBasicMaterial({
        color: primaryHex,
        transparent: true,
        opacity: 0.22,
        side: THREE.DoubleSide,
        depthWrite: false,
      })
    );
    const discMesh = new THREE.Mesh(discGeo, discMat);
    discMesh.position.y = 0.005;
    discMesh.renderOrder = 4;
    runeGroup.add(discMesh);

    return runeGroup;
  }

  private buildAwakenedBossHalo(
    parent: THREE.Group,
    kind: MobaMonsterType
  ): {
    group: THREE.Group;
    ringA: THREE.Mesh;
    ringB: THREE.Mesh;
    shardOrbit: THREE.Group;
    shards: THREE.Object3D[];
  } {
    const isKraken = kind === 'kraken';
    const haloGroup = new THREE.Group();
    haloGroup.position.set(0, isKraken ? 5.6 : 5.8, 0);
    haloGroup.visible = false;
    parent.add(haloGroup);

    // 2 glowing counter-rotating torus energy rings (golden-crimson for Sea King / royal-violet & gold for Kraken)
    const outerColor = isKraken ? 0xa855f7 : 0xfbbf24;
    const innerColor = isKraken ? 0xfbbf24 : 0xef4444;

    const ringAGeo = this.trackGeo(new THREE.TorusGeometry(isKraken ? 5.0 : 4.8, 0.16, 8, 44));
    const ringAMat = this.trackMat(
      new THREE.MeshBasicMaterial({ color: outerColor, transparent: true, opacity: 0.9 })
    );
    const ringA = new THREE.Mesh(ringAGeo, ringAMat);
    ringA.rotation.x = Math.PI * 0.36;
    haloGroup.add(ringA);

    const ringBGeo = this.trackGeo(new THREE.TorusGeometry(isKraken ? 6.2 : 5.8, 0.14, 8, 48));
    const ringBMat = this.trackMat(
      new THREE.MeshBasicMaterial({ color: innerColor, transparent: true, opacity: 0.86 })
    );
    const ringB = new THREE.Mesh(ringBGeo, ringBMat);
    ringB.rotation.x = -Math.PI * 0.32;
    haloGroup.add(ringB);

    // Orbiting awakened crystal shards
    const shardOrbit = new THREE.Group();
    haloGroup.add(shardOrbit);

    const shards: THREE.Object3D[] = [];
    const shardRadius = isKraken ? 6.6 : 6.2;
    const shardGeo = new THREE.OctahedronGeometry(0.48, 0);
    for (let s = 0; s < 8; s++) {
      const ang = (s / 8) * Math.PI * 2;
      const shardHex = isKraken
        ? (s % 2 === 0 ? 0xc084fc : 0xfde047)
        : (s % 2 === 0 ? 0xfde047 : 0xef4444);
      const emissiveHex = isKraken
        ? (s % 2 === 0 ? 0x9333ea : 0xd97706)
        : (s % 2 === 0 ? 0xd97706 : 0xb91c1c);
      const shard = this.addOutlinedMesh(
        shardOrbit,
        shardGeo.clone(),
        shardHex,
        [Math.cos(ang) * shardRadius, ((s % 2) - 0.5) * 1.15, Math.sin(ang) * shardRadius],
        [s * 0.45, ang, 0.35],
        [0.85, 1.45, 0.85],
        emissiveHex
      );
      shards.push(shard);
    }
    shardGeo.dispose();

    return { group: haloGroup, ringA, ringB, shardOrbit, shards };
  }

  private addOutlinedMesh(
    parent: THREE.Object3D,
    geo: THREE.BufferGeometry,
    colorHex: number,
    pos: [number, number, number],
    rot?: [number, number, number],
    scale?: [number, number, number],
    emissiveHex = 0x000000
  ): THREE.Mesh {
    this.trackGeo(geo);
    const mat = this.trackMat(
      new THREE.MeshToonMaterial({
        color: colorHex,
        emissive: emissiveHex,
        emissiveIntensity: emissiveHex !== 0 ? 0.65 : 0,
        gradientMap: this.toonGradient,
      })
    );
    const mesh = new THREE.Mesh(geo, mat);
    mesh.frustumCulled = false;
    mesh.position.set(pos[0], pos[1], pos[2]);
    if (rot) mesh.rotation.set(rot[0], rot[1], rot[2]);
    if (scale) mesh.scale.set(scale[0], scale[1], scale[2]);
    parent.add(mesh);

    const outline = new THREE.Mesh(geo, this.outlineSingleMat);
    outline.frustumCulled = false;
    outline.position.copy(mesh.position);
    outline.rotation.copy(mesh.rotation);
    outline.scale.set(
      (scale ? scale[0] : 1) * 1.055,
      (scale ? scale[1] : 1) * 1.055,
      (scale ? scale[2] : 1) * 1.055
    );
    parent.add(outline);

    return mesh;
  }

  private buildProceduralMonsterRig(
    kind: MobaMonsterType,
    pivot: THREE.Group,
    limbs: THREE.Object3D[],
    tentacles: THREE.Object3D[],
    orbitalGroups: THREE.Object3D[]
  ): THREE.Mesh | null {
    if (kind === 'red_buff') {
      // Imposing Magma-Armored Volcanic Titan (Gấu Nham Thạch · Bùa Đỏ)
      // Sturdy basalt legs
      this.addOutlinedMesh(pivot, new THREE.CylinderGeometry(0.32, 0.4, 0.85, 7), 0x1c1917, [-0.55, 0.42, 0]);
      this.addOutlinedMesh(pivot, new THREE.CylinderGeometry(0.32, 0.4, 0.85, 7), 0x1c1917, [0.55, 0.42, 0]);

      // Obsidian armored torso shell
      this.addOutlinedMesh(pivot, new THREE.DodecahedronGeometry(1.12, 1), 0x291512, [0, 1.55, -0.05], undefined, [1.18, 1.15, 0.96]);

      // Glowing cracked molten chest core + fissure magma plates
      const coreMesh = this.addOutlinedMesh(
        pivot,
        new THREE.IcosahedronGeometry(0.68, 0),
        0xf97316,
        [0, 1.58, 0.46],
        [0.2, 0.4, 0],
        [1.0, 1.12, 0.72],
        0xea580c
      );
      this.addOutlinedMesh(pivot, new THREE.OctahedronGeometry(0.34, 0), 0xfef08a, [0, 1.62, 0.84], undefined, [0.85, 1.1, 0.45], 0xf97316);
      // Cracked magma ribs
      this.addOutlinedMesh(pivot, new THREE.BoxGeometry(1.35, 0.14, 0.35), 0xf97316, [0, 1.25, 0.75], [0, 0, 0.18], undefined, 0xea580c);
      this.addOutlinedMesh(pivot, new THREE.BoxGeometry(1.25, 0.14, 0.35), 0xf97316, [0, 1.88, 0.72], [0, 0, -0.18], undefined, 0xea580c);

      // Fierce volcanic helm head, blazing eyes & obsidian-flame horns
      this.addOutlinedMesh(pivot, new THREE.DodecahedronGeometry(0.62, 0), 0x1c1917, [0, 2.68, 0.48], undefined, [1.08, 0.95, 1.05]);
      this.addOutlinedMesh(pivot, new THREE.SphereGeometry(0.14, 6, 6), 0xfef08a, [-0.24, 2.75, 1.02], undefined, undefined, 0xfbbf24);
      this.addOutlinedMesh(pivot, new THREE.SphereGeometry(0.14, 6, 6), 0xfef08a, [0.24, 2.75, 1.02], undefined, undefined, 0xfbbf24);
      this.addOutlinedMesh(pivot, new THREE.ConeGeometry(0.2, 0.88, 5), 0xf97316, [-0.46, 3.22, 0.32], [-0.35, 0, 0.42], undefined, 0xea580c);
      this.addOutlinedMesh(pivot, new THREE.ConeGeometry(0.2, 0.88, 5), 0xf97316, [0.46, 3.22, 0.32], [-0.35, 0, -0.42], undefined, 0xea580c);

      // Jagged obsidian-flame shoulder plates
      for (const side of [-1, 1] as const) {
        this.addOutlinedMesh(
          pivot,
          new THREE.DodecahedronGeometry(0.58, 0),
          0x1c1917,
          [side * 1.18, 2.22, 0.02],
          [0, 0, side * -0.35],
          [1.15, 0.85, 1.1]
        );
        this.addOutlinedMesh(
          pivot,
          new THREE.ConeGeometry(0.24, 0.92, 5),
          0xf97316,
          [side * 1.38, 2.75, -0.05],
          [0, 0, side * -0.48],
          undefined,
          0xef4444
        );
        this.addOutlinedMesh(
          pivot,
          new THREE.ConeGeometry(0.18, 0.68, 5),
          0xfbbf24,
          [side * 1.05, 2.68, 0.25],
          [0.25, 0, side * -0.25],
          undefined,
          0xf97316
        );
      }

      // Heavy articulated volcanic gauntlets
      const armLPivot = new THREE.Group();
      armLPivot.position.set(-1.26, 1.95, 0.12);
      pivot.add(armLPivot);
      this.addOutlinedMesh(armLPivot, new THREE.BoxGeometry(0.46, 0.85, 0.46), 0x451a03, [0, -0.42, 0.12]);
      this.addOutlinedMesh(armLPivot, new THREE.DodecahedronGeometry(0.38, 0), 0xf97316, [0, -0.95, 0.22], undefined, undefined, 0xea580c);

      const armRPivot = new THREE.Group();
      armRPivot.position.set(1.26, 1.95, 0.12);
      pivot.add(armRPivot);
      this.addOutlinedMesh(armRPivot, new THREE.BoxGeometry(0.46, 0.85, 0.46), 0x451a03, [0, -0.42, 0.12]);
      this.addOutlinedMesh(armRPivot, new THREE.DodecahedronGeometry(0.38, 0), 0xf97316, [0, -0.95, 0.22], undefined, undefined, 0xea580c);
      limbs.push(armLPivot, armRPivot);

      // Orbiting magma ember shards & volcanic energy ring
      const magmaRingGeo = this.trackGeo(new THREE.TorusGeometry(2.1, 0.055, 6, 28));
      const magmaRingMat = this.trackMat(
        new THREE.MeshBasicMaterial({ color: 0xf97316, transparent: true, opacity: 0.72 })
      );
      const orbitA = new THREE.Group();
      orbitA.position.set(0, 1.75, 0);
      const ringMeshA = new THREE.Mesh(magmaRingGeo, magmaRingMat);
      ringMeshA.rotation.x = Math.PI / 2;
      orbitA.add(ringMeshA);
      pivot.add(orbitA);
      orbitalGroups.push(orbitA);

      const shardOrbit = new THREE.Group();
      shardOrbit.position.set(0, 1.85, 0);
      pivot.add(shardOrbit);
      const emberGeo = new THREE.OctahedronGeometry(0.24, 0);
      for (let s = 0; s < 6; s++) {
        const ang = (s / 6) * Math.PI * 2;
        const shard = this.addOutlinedMesh(
          shardOrbit,
          emberGeo.clone(),
          s % 2 === 0 ? 0xf97316 : 0xfef08a,
          [Math.cos(ang) * 2.15, ((s % 2) - 0.5) * 0.45, Math.sin(ang) * 2.15],
          [s * 0.5, ang, 0.4],
          [0.85, 1.35, 0.85],
          0xea580c
        );
        limbs.push(shard);
      }
      emberGeo.dispose();
      orbitalGroups.push(shardOrbit);

      return coreMesh;
    } else if (kind === 'blue_buff') {
      // Majestic Floating Frost-Sea Leviathan / Sapphire Sentinel (Cá Voi Băng · Bùa Xanh)
      // Sculpted armored leviathan body & glowing ice belly
      const bodyCore = this.addOutlinedMesh(
        pivot,
        new THREE.SphereGeometry(1.18, 12, 9),
        0x0369a1,
        [0, 1.65, 0],
        undefined,
        [0.98, 0.88, 1.58]
      );
      this.addOutlinedMesh(
        pivot,
        new THREE.SphereGeometry(0.88, 10, 8),
        0x38bdf8,
        [0, 1.36, 0.12],
        undefined,
        [0.9, 0.52, 1.48],
        0x0284c7
      );
      // Armored frost crest & luminous eyes
      this.addOutlinedMesh(
        pivot,
        new THREE.DodecahedronGeometry(0.76, 0),
        0x0c4a6e,
        [0, 1.92, 1.12],
        [0.25, 0, 0],
        [1.0, 0.72, 1.25]
      );
      this.addOutlinedMesh(pivot, new THREE.SphereGeometry(0.15, 6, 6), 0xe0f2fe, [-0.46, 1.78, 1.48], undefined, undefined, 0x7dd3fc);
      this.addOutlinedMesh(pivot, new THREE.SphereGeometry(0.15, 6, 6), 0xe0f2fe, [0.46, 1.78, 1.48], undefined, undefined, 0x7dd3fc);

      // Faceted glowing ice-crystal dorsal crown (5 crystalline spires)
      const crownSpecs: Array<{ x: number; y: number; z: number; rx: number; rz: number; r: number; h: number }> = [
        { x: 0, y: 2.78, z: 0.45, rx: -0.18, rz: 0, r: 0.34, h: 1.28 },
        { x: -0.44, y: 2.55, z: 0.15, rx: -0.22, rz: 0.36, r: 0.26, h: 1.02 },
        { x: 0.44, y: 2.55, z: 0.15, rx: -0.22, rz: -0.36, r: 0.26, h: 1.02 },
        { x: 0, y: 2.58, z: -0.35, rx: -0.42, rz: 0, r: 0.28, h: 1.12 },
        { x: 0, y: 2.32, z: -0.95, rx: -0.58, rz: 0, r: 0.22, h: 0.85 },
      ];
      for (const c of crownSpecs) {
        this.addOutlinedMesh(
          pivot,
          new THREE.ConeGeometry(c.r, c.h, 5),
          0xbae6fd,
          [c.x, c.y, c.z],
          [c.rx, 0, c.rz],
          undefined,
          0x38bdf8
        );
      }

      // Sculpted pectoral crystal wings/fins + bifurcated tail
      const finL = this.addOutlinedMesh(
        pivot,
        new THREE.BoxGeometry(1.38, 0.16, 0.68),
        0x7dd3fc,
        [-1.18, 1.45, 0.28],
        [0, 0.35, -0.22],
        undefined,
        0x0284c7
      );
      const finR = this.addOutlinedMesh(
        pivot,
        new THREE.BoxGeometry(1.38, 0.16, 0.68),
        0x7dd3fc,
        [1.18, 1.45, 0.28],
        [0, -0.35, 0.22],
        undefined,
        0x0284c7
      );
      const tail = this.addOutlinedMesh(
        pivot,
        new THREE.BoxGeometry(1.55, 0.18, 0.72),
        0x38bdf8,
        [0, 1.65, -1.85],
        [-0.18, 0, 0],
        undefined,
        0x0369a1
      );
      limbs.push(finL, finR, tail);

      // Twin tilted crystalline orbital rings
      const ringAGeo = this.trackGeo(new THREE.TorusGeometry(2.15, 0.06, 6, 28));
      const ringAMat = this.trackMat(
        new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.78 })
      );
      const ringAGroup = new THREE.Group();
      ringAGroup.position.set(0, 1.75, 0);
      const ringAMesh = new THREE.Mesh(ringAGeo, ringAMat);
      ringAMesh.rotation.x = Math.PI / 2;
      ringAGroup.add(ringAMesh);
      pivot.add(ringAGroup);
      orbitalGroups.push(ringAGroup);

      const ringBGeo = this.trackGeo(new THREE.TorusGeometry(1.75, 0.05, 6, 24));
      const ringBMat = this.trackMat(
        new THREE.MeshBasicMaterial({ color: 0xbae6fd, transparent: true, opacity: 0.74 })
      );
      const ringBGroup = new THREE.Group();
      ringBGroup.position.set(0, 1.75, 0);
      const ringBMesh = new THREE.Mesh(ringBGeo, ringBMat);
      ringBMesh.rotation.x = Math.PI / 2;
      ringBGroup.add(ringBMesh);
      pivot.add(ringBGroup);
      orbitalGroups.push(ringBGroup);

      // Floating sapphire mana shards orbiting smoothly
      const shardOrbit = new THREE.Group();
      shardOrbit.position.set(0, 1.8, 0);
      pivot.add(shardOrbit);
      const shardGeo = new THREE.OctahedronGeometry(0.24, 0);
      for (let s = 0; s < 6; s++) {
        const ang = (s / 6) * Math.PI * 2;
        const shard = this.addOutlinedMesh(
          shardOrbit,
          shardGeo.clone(),
          s % 2 === 0 ? 0x7dd3fc : 0xe0f2fe,
          [Math.cos(ang) * 2.22, ((s % 2) - 0.5) * 0.42, Math.sin(ang) * 2.22],
          [0.3, ang, 0.3],
          [0.75, 1.45, 0.75],
          0x38bdf8
        );
        limbs.push(shard);
      }
      shardGeo.dispose();
      orbitalGroups.push(shardOrbit);

      return bodyCore;
    } else if (kind === 'wolves') {
      // Alpha Wolf + 2 Pack Pups (4 legs + paws, pointed ears, glowing amber eyes, chest ruff)
      const offsets: Array<[number, number, number]> = [
        [0, 0, 1.0],
        [-0.95, -0.5, 0.72],
        [0.95, -0.5, 0.72],
      ];
      const legCoords: Array<[number, number, string]> = [
        [-0.22, 0.42, 'legF'],
        [0.22, 0.42, 'legF'],
        [-0.22, -0.42, 'legB'],
        [0.22, -0.42, 'legB'],
      ];
      for (const [ox, oz, sc] of offsets) {
        const wolf = new THREE.Group();
        wolf.position.set(ox, 0, oz);
        wolf.scale.setScalar(sc);
        pivot.add(wolf);

        // Torso & head
        this.addOutlinedMesh(wolf, new THREE.BoxGeometry(0.62, 0.56, 1.24), 0x475569, [0, 0.78, 0]);
        this.addOutlinedMesh(wolf, new THREE.DodecahedronGeometry(0.32, 0), 0x64748b, [0, 1.04, 0.62], undefined, [0.95, 0.88, 1.05]);
        this.addOutlinedMesh(wolf, new THREE.ConeGeometry(0.22, 0.52, 6), 0x64748b, [0, 0.98, 0.94], [Math.PI / 2, 0, 0]);

        // Fluffy chest ruff on Alpha & pups
        this.addOutlinedMesh(
          wolf,
          new THREE.DodecahedronGeometry(0.4, 0),
          0xcbd5e1,
          [0, 0.84, 0.54],
          [0.2, 0, 0],
          [1.06, 0.92, 0.78]
        );
        this.addOutlinedMesh(
          wolf,
          new THREE.ConeGeometry(0.18, 0.42, 5),
          0x94a3b8,
          [0, 0.64, 0.66],
          [Math.PI * 0.72, 0, 0]
        );

        // Pointed ears
        this.addOutlinedMesh(wolf, new THREE.ConeGeometry(0.11, 0.34, 5), 0x475569, [-0.19, 1.34, 0.56], [0.16, 0, 0.22]);
        this.addOutlinedMesh(wolf, new THREE.ConeGeometry(0.11, 0.34, 5), 0x475569, [0.19, 1.34, 0.56], [0.16, 0, -0.22]);

        // Glowing amber eyes
        this.addOutlinedMesh(wolf, new THREE.SphereGeometry(0.06, 6, 6), 0xfef08a, [-0.14, 1.08, 0.86], undefined, undefined, 0xf59e0b);
        this.addOutlinedMesh(wolf, new THREE.SphereGeometry(0.06, 6, 6), 0xfef08a, [0.14, 1.08, 0.86], undefined, undefined, 0xf59e0b);

        // 4 articulated legs + paws
        for (const [lx, lz, legName] of legCoords) {
          const legPivot = new THREE.Group();
          legPivot.name = legName;
          legPivot.position.set(lx, 0.58, lz);
          wolf.add(legPivot);
          this.addOutlinedMesh(legPivot, new THREE.CylinderGeometry(0.1, 0.08, 0.5, 6), 0x334155, [0, -0.25, 0]);
          this.addOutlinedMesh(legPivot, new THREE.BoxGeometry(0.17, 0.11, 0.23), 0x94a3b8, [0, -0.52, 0.04]);
          limbs.push(legPivot);
        }

        // Bushy tail
        const tail = this.addOutlinedMesh(wolf, new THREE.ConeGeometry(0.15, 0.58, 5), 0x334155, [0, 0.94, -0.78], [-0.85, 0, 0]);
        tail.name = 'tail';
        limbs.push(tail);
      }
    } else if (kind === 'giant_crab') {
      // Giant Reef Crab (8 jointed legs, twin eye stalks, spiked carapace studs, segmented orange-gold pincers)
      this.addOutlinedMesh(pivot, new THREE.CylinderGeometry(1.05, 1.15, 0.68, 8), 0xdc2626, [0, 0.92, 0], undefined, [1.25, 1, 0.92]);
      this.addOutlinedMesh(pivot, new THREE.CylinderGeometry(0.88, 0.95, 0.26, 8), 0x991b1b, [0, 0.62, 0], undefined, [1.18, 1, 0.86]);

      // Spiked carapace studs
      const studCoords: Array<[number, number, number, number, number]> = [
        [0, 1.28, 0.15, 0, 0],
        [-0.55, 1.24, 0.22, 0.15, 0.28],
        [0.55, 1.24, 0.22, 0.15, -0.28],
        [-0.42, 1.22, -0.35, -0.22, 0.22],
        [0.42, 1.22, -0.35, -0.22, -0.22],
        [0, 1.2, -0.52, -0.32, 0],
      ];
      for (const [sx, sy, sz, rx, rz] of studCoords) {
        this.addOutlinedMesh(pivot, new THREE.ConeGeometry(0.13, 0.34, 5), 0xfca5a5, [sx, sy, sz], [rx, 0, rz]);
      }

      // Twin eye stalks + glowing eye beads
      for (const side of [-1, 1] as const) {
        this.addOutlinedMesh(pivot, new THREE.CylinderGeometry(0.05, 0.065, 0.38, 6), 0xb91c1c, [side * 0.34, 1.32, 0.66], [0.24, 0, side * -0.15]);
        this.addOutlinedMesh(pivot, new THREE.SphereGeometry(0.09, 6, 6), 0xfef08a, [side * 0.38, 1.52, 0.72], undefined, undefined, 0xf59e0b);
      }

      // Segmented orange-gold pincers
      for (const side of [-1, 1] as const) {
        const clawPivot = new THREE.Group();
        clawPivot.name = 'claw';
        clawPivot.position.set(side * 1.12, 0.96, 0.65);
        pivot.add(clawPivot);

        this.addOutlinedMesh(clawPivot, new THREE.CylinderGeometry(0.16, 0.14, 0.48, 6), 0xea580c, [side * 0.06, 0, 0.18], [Math.PI / 2.4, 0, side * -0.22]);
        this.addOutlinedMesh(clawPivot, new THREE.DodecahedronGeometry(0.36, 0), 0xf97316, [side * 0.14, 0.06, 0.48], undefined, [1.02, 0.82, 1.25]);
        this.addOutlinedMesh(clawPivot, new THREE.ConeGeometry(0.16, 0.52, 5), 0xfbbf24, [side * 0.06, 0.22, 0.82], [Math.PI * 0.42, 0, side * 0.12]);
        this.addOutlinedMesh(clawPivot, new THREE.ConeGeometry(0.14, 0.46, 5), 0xf59e0b, [side * 0.16, -0.06, 0.8], [Math.PI * 0.56, 0, side * -0.1]);
        limbs.push(clawPivot);
      }

      // 8 jointed reef legs (4 per side)
      const zOffsets = [0.5, 0.18, -0.16, -0.48];
      for (const side of [-1, 1] as const) {
        for (let idx = 0; idx < zOffsets.length; idx++) {
          const legPivot = new THREE.Group();
          legPivot.name = 'crabLeg';
          legPivot.position.set(side * 0.96, 0.72, zOffsets[idx]);
          legPivot.rotation.y = side * (0.38 - idx * 0.25);
          pivot.add(legPivot);

          this.addOutlinedMesh(legPivot, new THREE.CylinderGeometry(0.085, 0.1, 0.58, 6), 0xb91c1c, [side * 0.28, 0.04, 0], [0, 0, side * -1.2]);
          this.addOutlinedMesh(legPivot, new THREE.ConeGeometry(0.09, 0.74, 6), 0x991b1b, [side * 0.58, -0.34, 0], [0, 0, side * 2.85]);
          limbs.push(legPivot);
        }
      }
    } else if (kind === 'baboon_swordsman') {
      // Humandrill Swordsman (sculpted legs, muscular arms, mandrill crest/muzzle, tattered cape, katana blade)
      // Sculpted stance legs & feet
      for (const side of [-1, 1] as const) {
        const legPivot = new THREE.Group();
        legPivot.name = 'leg';
        legPivot.position.set(side * 0.34, 0.86, 0);
        pivot.add(legPivot);
        this.addOutlinedMesh(legPivot, new THREE.CylinderGeometry(0.21, 0.16, 0.48, 7), 0x374151, [0, -0.22, 0.02], [0.12, 0, 0]);
        this.addOutlinedMesh(legPivot, new THREE.CylinderGeometry(0.15, 0.12, 0.44, 7), 0x1f2937, [0, -0.58, -0.02], [-0.1, 0, 0]);
        this.addOutlinedMesh(legPivot, new THREE.BoxGeometry(0.25, 0.13, 0.4), 0x111827, [0, -0.8, 0.08]);
        limbs.push(legPivot);
      }

      // Muscular torso & chest armor plate
      this.addOutlinedMesh(pivot, new THREE.DodecahedronGeometry(0.62, 0), 0x1f2937, [0, 1.32, 0], undefined, [1.06, 1.12, 0.82]);
      this.addOutlinedMesh(pivot, new THREE.BoxGeometry(0.86, 0.42, 0.58), 0x374151, [0, 1.56, 0.06]);

      // Mandrill head, crimson/slate muzzle, crest & glowing eyes
      this.addOutlinedMesh(pivot, new THREE.SphereGeometry(0.38, 8, 7), 0x4b5563, [0, 2.08, 0.08]);
      this.addOutlinedMesh(pivot, new THREE.BoxGeometry(0.32, 0.24, 0.38), 0xb91c1c, [0, 1.98, 0.38]);
      this.addOutlinedMesh(pivot, new THREE.BoxGeometry(0.16, 0.18, 0.36), 0xfca5a5, [0, 2.02, 0.41]);
      this.addOutlinedMesh(pivot, new THREE.ConeGeometry(0.22, 0.58, 5), 0x991b1b, [0, 2.38, -0.04], [-0.55, 0, 0]);
      this.addOutlinedMesh(pivot, new THREE.SphereGeometry(0.06, 6, 6), 0xfef08a, [-0.14, 2.14, 0.41], undefined, undefined, 0xef4444);
      this.addOutlinedMesh(pivot, new THREE.SphereGeometry(0.06, 6, 6), 0xfef08a, [0.14, 2.14, 0.41], undefined, undefined, 0xef4444);

      // Tattered crimson cape
      const capePivot = new THREE.Group();
      capePivot.name = 'cape';
      capePivot.position.set(0, 1.72, -0.4);
      capePivot.rotation.x = 0.22;
      pivot.add(capePivot);
      this.addOutlinedMesh(capePivot, new THREE.BoxGeometry(0.96, 1.12, 0.08), 0x7f1d1d, [0, -0.56, -0.04]);
      this.addOutlinedMesh(capePivot, new THREE.ConeGeometry(0.16, 0.42, 4), 0x991b1b, [-0.32, -1.24, -0.04], [Math.PI, 0, 0]);
      this.addOutlinedMesh(capePivot, new THREE.ConeGeometry(0.18, 0.48, 4), 0x450a0a, [0, -1.28, -0.04], [Math.PI, 0, 0]);
      this.addOutlinedMesh(capePivot, new THREE.ConeGeometry(0.16, 0.42, 4), 0x991b1b, [0.32, -1.24, -0.04], [Math.PI, 0, 0]);
      limbs.push(capePivot);

      // Muscular off-arm
      const offArm = new THREE.Group();
      offArm.name = 'offArm';
      offArm.position.set(-0.74, 1.56, 0.06);
      pivot.add(offArm);
      this.addOutlinedMesh(offArm, new THREE.CylinderGeometry(0.17, 0.14, 0.46, 6), 0x374151, [0, -0.22, 0], [0, 0, 0.18]);
      this.addOutlinedMesh(offArm, new THREE.CylinderGeometry(0.14, 0.12, 0.42, 6), 0x4b5563, [-0.08, -0.58, 0.1], [-0.35, 0, 0]);
      this.addOutlinedMesh(offArm, new THREE.DodecahedronGeometry(0.16, 0), 0x1f2937, [-0.08, -0.82, 0.2]);
      limbs.push(offArm);

      // Muscular sword arm + Katana blade & gold tsuba
      const swordArm = new THREE.Group();
      swordArm.name = 'swordArm';
      swordArm.position.set(0.76, 1.56, 0.1);
      pivot.add(swordArm);
      this.addOutlinedMesh(swordArm, new THREE.CylinderGeometry(0.18, 0.15, 0.48, 6), 0x374151, [0, -0.22, 0.04], [-0.25, 0, -0.15]);
      this.addOutlinedMesh(swordArm, new THREE.CylinderGeometry(0.15, 0.13, 0.42, 6), 0x4b5563, [0.06, -0.48, 0.24], [-0.85, 0, 0]);
      this.addOutlinedMesh(swordArm, new THREE.CylinderGeometry(0.05, 0.05, 0.44, 6), 0x111827, [0.08, -0.34, 0.46], [0.45, 0, 0]);
      this.addOutlinedMesh(swordArm, new THREE.CylinderGeometry(0.18, 0.18, 0.06, 8), 0xfbbf24, [0.08, -0.14, 0.56], [0.45, 0, 0]);
      this.addOutlinedMesh(swordArm, new THREE.BoxGeometry(0.06, 1.82, 0.18), 0xf8fafc, [0.08, 0.72, 0.98], [0.45, 0, 0]);
      this.addOutlinedMesh(swordArm, new THREE.ConeGeometry(0.09, 0.32, 4), 0xe2e8f0, [0.08, 1.66, 1.43], [0.45, 0, 0]);
      limbs.push(swordArm);
    } else if (kind === 'sea_ostrich') {
      // Sea Ostrich (clawed legs, glowing eye beads, feather crest, fanned tail plumage)
      this.addOutlinedMesh(pivot, new THREE.SphereGeometry(0.62, 8, 7), 0xf59e0b, [0, 1.32, 0], undefined, [0.92, 0.92, 1.28]);
      this.addOutlinedMesh(pivot, new THREE.SphereGeometry(0.42, 7, 6), 0xfde68a, [0, 1.22, 0.36], undefined, [0.82, 0.75, 0.78]);

      // Neck, head, beak, glowing eye beads & aqua-gold feather crest
      this.addOutlinedMesh(pivot, new THREE.CylinderGeometry(0.16, 0.21, 1.02, 6), 0xfbbf24, [0, 2.02, 0.48], [0.22, 0, 0]);
      this.addOutlinedMesh(pivot, new THREE.SphereGeometry(0.28, 8, 6), 0xfbbf24, [0, 2.52, 0.62]);
      this.addOutlinedMesh(pivot, new THREE.ConeGeometry(0.16, 0.48, 5), 0xea580c, [0, 2.48, 0.92], [Math.PI / 2, 0, 0]);
      this.addOutlinedMesh(pivot, new THREE.SphereGeometry(0.065, 6, 6), 0xfef08a, [-0.18, 2.58, 0.74], undefined, undefined, 0x38bdf8);
      this.addOutlinedMesh(pivot, new THREE.SphereGeometry(0.065, 6, 6), 0xfef08a, [0.18, 2.58, 0.74], undefined, undefined, 0x38bdf8);

      // Feather crest
      this.addOutlinedMesh(pivot, new THREE.ConeGeometry(0.09, 0.52, 5), 0x0ea5e9, [0, 2.84, 0.46], [-0.72, 0, 0]);
      this.addOutlinedMesh(pivot, new THREE.ConeGeometry(0.08, 0.44, 5), 0xfde047, [-0.1, 2.78, 0.48], [-0.65, 0, 0.25]);
      this.addOutlinedMesh(pivot, new THREE.ConeGeometry(0.08, 0.44, 5), 0x38bdf8, [0.1, 2.78, 0.48], [-0.65, 0, -0.25]);

      // Clawed legs
      for (const side of [-1, 1] as const) {
        const legPivot = new THREE.Group();
        legPivot.name = 'leg';
        legPivot.position.set(side * 0.28, 0.84, 0.04);
        pivot.add(legPivot);
        this.addOutlinedMesh(legPivot, new THREE.CylinderGeometry(0.08, 0.06, 0.78, 6), 0xd97706, [0, -0.39, 0]);
        for (const toeAngle of [-0.42, 0, 0.42]) {
          this.addOutlinedMesh(
            legPivot,
            new THREE.ConeGeometry(0.045, 0.28, 4),
            0x1e293b,
            [Math.sin(toeAngle) * 0.1, -0.8, 0.12],
            [Math.PI / 2, toeAngle, 0]
          );
        }
        limbs.push(legPivot);
      }

      // Wings
      const wingL = this.addOutlinedMesh(pivot, new THREE.BoxGeometry(0.75, 0.12, 0.55), 0xd97706, [-0.68, 1.38, 0]);
      wingL.name = 'wing';
      const wingR = this.addOutlinedMesh(pivot, new THREE.BoxGeometry(0.75, 0.12, 0.55), 0xd97706, [0.68, 1.38, 0]);
      wingR.name = 'wing';
      limbs.push(wingL, wingR);

      // Fanned tail plumage
      const tailFan = new THREE.Group();
      tailFan.name = 'tailFan';
      tailFan.position.set(0, 1.48, -0.74);
      pivot.add(tailFan);
      const tailColors = [0x38bdf8, 0xfde047, 0xf97316, 0xfde047, 0x38bdf8];
      for (let f = 0; f < tailColors.length; f++) {
        const yaw = (f - 2) * 0.28;
        this.addOutlinedMesh(
          tailFan,
          new THREE.BoxGeometry(0.16, 0.06, 0.76),
          tailColors[f],
          [Math.sin(yaw) * 0.36, Math.abs(f - 2) * 0.06, -Math.cos(yaw) * 0.36],
          [-0.42, -yaw, 0]
        );
      }
      limbs.push(tailFan);
    } else if (kind === 'kraken') {
      // Abyssal Kraken (Colossal Multi-tentacle Epic Boss — 1.95x baseline)
      const krakenContainer = new THREE.Group();
      krakenContainer.scale.setScalar(1.95);
      pivot.add(krakenContainer);

      // Canon Surume: coral-orange spotted dome, angry brows, glowing golden slit eyes
      this.addOutlinedMesh(krakenContainer, new THREE.SphereGeometry(1.65, 12, 10), 0xe85a2c, [0, 3.0, 0], undefined, [1.0, 1.3, 1.0]);
      this.addOutlinedMesh(krakenContainer, new THREE.SphereGeometry(1.2, 10, 8), 0xf3d5b2, [0, 2.1, 0.5], undefined, [1.0, 0.7, 0.9]);
      for (const [sx, sy, sz] of [[0.6, 4.3, -0.6], [-0.8, 3.9, -0.3], [0.2, 4.6, 0.4], [-0.3, 3.4, -1.2]] as Array<[number, number, number]>) {
        this.addOutlinedMesh(krakenContainer, new THREE.SphereGeometry(0.26, 6, 5), 0x9e2a18, [sx, sy, sz], undefined, [1, 0.8, 0.7]);
      }
      for (const side of [-1, 1] as const) {
        this.addOutlinedMesh(krakenContainer, new THREE.BoxGeometry(0.75, 0.2, 0.34), 0x9e2a18, [side * 0.66, 2.78, 1.3], [0.2, side * -0.3, side * 0.42]);
        this.addOutlinedMesh(krakenContainer, new THREE.SphereGeometry(0.34, 8, 6), 0xfde047, [side * 0.62, 2.4, 1.38], undefined, undefined, 0xfacc15);
        this.addOutlinedMesh(krakenContainer, new THREE.BoxGeometry(0.07, 0.4, 0.06), 0x110c14, [side * 0.62, 2.4, 1.7]);
        this.addOutlinedMesh(krakenContainer, new THREE.SphereGeometry(0.07, 5, 5), 0xffffff, [side * 0.52, 2.55, 1.72]);
      }
      this.addOutlinedMesh(krakenContainer, new THREE.CylinderGeometry(0.22, 0.17, 0.7, 7), 0xe85a2c, [1.7, 2.3, 0.4], [0.1, 0, -1.15]);
      this.addOutlinedMesh(krakenContainer, new THREE.SphereGeometry(0.2, 7, 6), 0xf2b8a6, [0, 1.5, 1.45], undefined, [1.2, 0.8, 0.8]);

      for (let t = 0; t < 8; t++) {
        const ang = (t / 8) * Math.PI * 2;
        const tPivot = new THREE.Group();
        tPivot.position.set(Math.cos(ang) * 1.1, 1.4, Math.sin(ang) * 1.1);
        tPivot.rotation.y = -ang;
        krakenContainer.add(tPivot);

        this.addOutlinedMesh(tPivot, new THREE.CylinderGeometry(0.28, 0.42, 1.7, 7), 0xe05830, [0.7, -0.5, 0], [0, 0, -0.85]);
        this.addOutlinedMesh(tPivot, new THREE.ConeGeometry(0.26, 1.5, 6), 0xc2410c, [1.75, -0.75, 0], [0, 0, -1.2]);
        for (const u of [0.5, 1.0, 1.5]) {
          this.addOutlinedMesh(tPivot, new THREE.SphereGeometry(0.1, 5, 5), 0xf8d4c8, [u * 0.9 + 0.2, -0.55 - u * 0.42, 0.22]);
        }
        tentacles.push(tPivot);
      }
    } else {
      // sea_king procedural fallback (1.85x baseline; replaced once lord_of_the_coast.glb finishes loading)
      const seaKingFallback = new THREE.Group();
      seaKingFallback.scale.setScalar(1.85);
      pivot.add(seaKingFallback);

      // Canon Sea King: jade serpentine neck, cream belly, flared orange gill-frills, fanged jaws
      this.addOutlinedMesh(seaKingFallback, new THREE.CylinderGeometry(0.95, 1.2, 2.2, 10), 0x0f766e, [0, 1.1, -0.3]);
      this.addOutlinedMesh(seaKingFallback, new THREE.CylinderGeometry(0.8, 0.95, 1.8, 10), 0x0f8a78, [0, 2.7, 0.0], [0.28, 0, 0]);
      this.addOutlinedMesh(seaKingFallback, new THREE.BoxGeometry(0.9, 3.4, 0.2), 0xf3e0b5, [0, 1.8, 0.78], [0.1, 0, 0]);
      this.addOutlinedMesh(seaKingFallback, new THREE.SphereGeometry(1.05, 10, 8), 0x14b8a6, [0, 3.9, 0.55], undefined, [1, 0.9, 1.25]);
      this.addOutlinedMesh(seaKingFallback, new THREE.BoxGeometry(1.0, 0.5, 1.5), 0x0d9488, [0, 3.5, 1.75]);
      for (let t = -3; t <= 3; t++) {
        this.addOutlinedMesh(seaKingFallback, new THREE.ConeGeometry(0.07, 0.3, 4), 0xf8fafc, [t * 0.13, 3.2, 2.3], [Math.PI, 0, 0]);
      }
      for (const side of [-1, 1] as const) {
        this.addOutlinedMesh(seaKingFallback, new THREE.SphereGeometry(0.2, 6, 6), 0xff5e1a, [side * 0.55, 4.15, 1.4], undefined, undefined, 0xef4444);
        this.addOutlinedMesh(seaKingFallback, new THREE.ConeGeometry(0.4, 1.5, 4), 0xf97316, [side * 1.2, 3.9, -0.1], [0, 0, side * -1.2]);
        this.addOutlinedMesh(seaKingFallback, new THREE.ConeGeometry(0.16, 1.1, 5), 0xfbbf24, [side * 0.5, 4.8, 0.2], [-0.3, 0, side * 0.35]);
      }
      const fin = this.addOutlinedMesh(seaKingFallback, new THREE.BoxGeometry(0.22, 2.4, 1.0), 0xf97316, [0, 2.4, -1.0]);
      limbs.push(fin);
    }
    return null;
  }

  private getGltfLoader(): GLTFLoader {
    if (!this.gltfLoader) {
      this.gltfLoader = new GLTFLoader();
      this.dracoLoader = new DRACOLoader();
      this.dracoLoader.setDecoderPath('/draco/');
      this.dracoLoader.setWorkerLimit(2);
      this.gltfLoader.setDRACOLoader(this.dracoLoader);
      if (MeshoptDecoder?.supported) {
        this.gltfLoader.setMeshoptDecoder(MeshoptDecoder);
      }
    }
    return this.gltfLoader;
  }

  private buildEpicWaterVortex(parent: THREE.Group, kind: MobaMonsterType): THREE.Group {
    const group = new THREE.Group();
    group.name = 'EpicWaterVortex';
    group.position.set(0, 0.12, 0);
    const isKraken = kind === 'kraken';
    const foamHex = isKraken ? 0xfde68a : 0xe0f2fe;
    const waterHex = isKraken ? 0xf97316 : 0x22d3ee;
    const dangerHex = isKraken ? 0xfb7185 : 0xfbbf24;

    const mkRing = (inner: number, outer: number, hex: number, opacity: number, segs = 48) => {
      const geo = this.trackGeo(segs === 48
        ? new THREE.RingGeometry(inner, outer, segs)
        : radialInlay(outer, segs, segs === 7 ? 1.32 : -1.45));
      geo.rotateX(-Math.PI / 2);
      const mat = this.trackMat(
        new THREE.MeshBasicMaterial({
          color: hex,
          transparent: true,
          opacity,
          depthWrite: false,
          side: THREE.DoubleSide,
        })
      );
      const mesh = new THREE.Mesh(geo, mat);
      mesh.renderOrder = 5;
      mesh.frustumCulled = false;
      group.add(mesh);
      return mesh;
    };
    mkRing(4.4, 4.75, dangerHex, 0.55).name = 'danger';
    mkRing(6.0, 6.35, waterHex, 0.4, 7).name = 'swirlA';
    mkRing(7.6, 7.9, foamHex, 0.34, 5).name = 'swirlB';
    const discGeo = this.trackGeo(new THREE.CircleGeometry(4.3, 40));
    discGeo.rotateX(-Math.PI / 2);
    const disc = new THREE.Mesh(
      discGeo,
      this.trackMat(
        new THREE.MeshBasicMaterial({
          color: waterHex,
          transparent: true,
          opacity: 0.16,
          depthWrite: false,
          side: THREE.DoubleSide,
        })
      )
    );
    disc.position.y = -0.02;
    disc.renderOrder = 4;
    disc.frustumCulled = false;
    group.add(disc);
    parent.add(group);
    return group;
  }

  private syncClonedGlbMaterials(mesh: THREE.Mesh): void {
    const isOutlineMesh = /outline/i.test(mesh.name);
    const convertMaterial = (mat: THREE.Material): THREE.Material => {
      if (isOutlineMesh || /outline/i.test(mat.name)) {
        return this.glbOutlineMat;
      }
      if (mat instanceof THREE.MeshStandardMaterial) {
        // True anime cel-shading: convert PBR into a 4-band MeshToonMaterial
        const toon = new THREE.MeshToonMaterial({
          color: mat.color.clone(),
          map: mat.map,
          alphaMap: mat.alphaMap,
          transparent: mat.transparent,
          opacity: mat.opacity,
          alphaTest: mat.alphaTest,
          side: mat.side,
          depthWrite: mat.depthWrite,
          emissive: mat.emissive.clone(),
          emissiveMap: mat.emissiveMap,
          emissiveIntensity: mat.emissiveIntensity,
          vertexColors: mat.vertexColors,
          gradientMap: this.toonGradient,
        });
        toon.name = mat.name;
        if (GLOWING_MONSTER_PART.test(mat.name)) {
          if (toon.emissive.getHex() === 0x000000) {
            toon.emissive.copy(toon.color);
          }
          toon.emissiveIntensity = Math.max(0.85, toon.emissiveIntensity || 0.85);
        }
        return this.trackMat(toon);
      }
      const cloned = mat.clone();
      this.trackMat(cloned);
      return cloned;
    };

    if (Array.isArray(mesh.material)) {
      mesh.material = mesh.material.map(convertMaterial);
    } else if (mesh.material) {
      mesh.material = convertMaterial(mesh.material);
    }
  }

  private enqueueMonsterGlb(entry: MonsterVisualEntry, kind: MobaMonsterType): void {
    if (this.disposed || entry.glbRequested) return;
    entry.glbRequested = true;
    if (kind === 'sea_king' || kind === 'kraken') {
      this.monsterGlbQueue.unshift({ entry, kind });
    } else {
      this.monsterGlbQueue.push({ entry, kind });
    }
    if (!this.monsterGlbQueueRunning) {
      void this.drainMonsterGlbQueue();
    }
  }

  private async drainMonsterGlbQueue(): Promise<void> {
    if (this.monsterGlbQueueRunning) return;
    this.monsterGlbQueueRunning = true;
    try {
      const initialWaitMs = Math.max(0, 2400 - (Date.now() - this.mountedAtMs));
      if (initialWaitMs > 0) {
        await new Promise<void>((resolve) => {
          this.monsterGlbTimer = window.setTimeout(() => {
            this.monsterGlbTimer = null;
            resolve();
          }, initialWaitMs);
        });
      }
      while (!this.disposed && this.monsterGlbQueue.length > 0) {
        const next = this.monsterGlbQueue.shift()!;
        if (next.kind !== 'sea_king' && next.kind !== 'kraken') {
          const minorWaitMs = Math.max(0, 4500 - (Date.now() - this.mountedAtMs));
          if (minorWaitMs > 0) {
            await new Promise<void>((resolve) => {
              this.monsterGlbTimer = window.setTimeout(() => {
                this.monsterGlbTimer = null;
                resolve();
              }, minorWaitMs);
            });
            if (this.disposed) break;
          }
        }
        await this.loadMonsterGlb(next.entry, next.kind);
        if (this.disposed || this.monsterGlbQueue.length === 0) break;
        await new Promise<void>((resolve) => {
          this.monsterGlbTimer = window.setTimeout(() => {
            this.monsterGlbTimer = null;
            resolve();
          }, 500);
        });
      }
    } finally {
      this.monsterGlbQueueRunning = false;
    }
  }

  /** One download per model; null when it fails, and the next call tries again. */
  private fetchMonsterGlb(url: string): Promise<GLTF | null> {
    let promise = this.monsterGlbCache.get(url);
    if (!promise) {
      promise = this.getGltfLoader().loadAsync(url).then((gltf) => {
        // A wolf pack is 63 skinned pieces on one skeleton; join them once for all its clones.
        this.disposablesGeo.push(
          ...mergeSkinnedParts(gltf.scene, {
            keyOf: (mesh) => `${(mesh.material as THREE.Material).uuid}|${/outline/i.test(mesh.name)}`,
            foldColor: isPlainMonsterPart,
          })
        );
        this.monsterGlbReady.set(url, gltf);
        return gltf;
      }).catch(() => {
        window.setTimeout(() => this.monsterGlbCache.delete(url), 15000);
        return null;
      });
      this.monsterGlbCache.set(url, promise);
    }
    return promise;
  }

  private async loadMonsterGlb(entry: MonsterVisualEntry, kind: MobaMonsterType): Promise<void> {
    const gltf = await this.fetchMonsterGlb(modelOf(kind, entry.form).url);
    // Without the file the stylized procedural body stays.
    if (gltf && !this.disposed) this.dressMonster(entry, gltf, modelOf(kind, entry.form));
  }

  /** Puts a loaded model on a monster in place of whatever it wears. */
  private dressMonster(entry: MonsterVisualEntry, gltf: GLTF, { targetHeight, lifeSize }: MonsterModel): void {
    if (entry.mixer) {
      entry.mixer.stopAllAction();
      entry.mixer.uncacheRoot(entry.mixer.getRoot());
      entry.mixer = entry.idleAction = entry.attackAction = null;
    }
    // Clear procedural fallback meshes inside modelPivot
    while (entry.modelPivot.children.length > 0) {
      entry.modelPivot.remove(entry.modelPivot.children[0]);
    }
    entry.animatedLimbs.length = 0;
    entry.tentacles.length = 0;
    entry.orbitalGroups.length = 0;
    entry.corePulseMesh = null;
    entry.hitFlashActive = false;

    const model = SkeletonUtils.clone(gltf.scene);
    shareSkeletons(model);
    // Normalize bounding scale to monster targetHeight and ground feet at y = 0
    const box = new THREE.Box3().setFromObject(model);
    const size = new THREE.Vector3();
    box.getSize(size);
    if (!lifeSize) {
      const heightDim = Math.max(0.01, size.y);
      const scale = targetHeight / heightDim;
      model.scale.setScalar(scale);
      model.updateMatrixWorld(true);

      box.setFromObject(model);
      const center = new THREE.Vector3();
      box.getCenter(center);
      model.position.x -= center.x;
      model.position.z -= center.z;
      model.position.y -= box.min.y;
    }

    model.traverse((obj) => {
      obj.frustumCulled = false;
      const mesh = obj as THREE.Mesh;
      if (mesh.isMesh) {
        mesh.castShadow = false;
        mesh.receiveShadow = false;
        this.syncClonedGlbMaterials(mesh);
      }
    });

    entry.modelPivot.add(model);
    entry.glbLoaded = true;
    this.rebuildMonsterFlashMaterials(entry);
    this.onModelLoaded?.(model);

    if (gltf.animations && gltf.animations.length > 0) {
      const mixer = new THREE.AnimationMixer(model);
      const idleClip =
        gltf.animations.find((clip) => /idle/i.test(clip.name)) ?? gltf.animations[0];
      const action = mixer.clipAction(idleClip);
      action.setLoop(THREE.LoopRepeat, Infinity);
      action.play();
      entry.mixer = mixer;
      entry.idleAction = action;
      if (lifeSize) {
        const clips = new Map<string, THREE.AnimationAction>();
        for (const clip of gltf.animations) {
          if (clip === idleClip) continue;
          const once = mixer.clipAction(clip);
          once.setLoop(THREE.LoopOnce, 1);
          once.clampWhenFinished = true;
          clips.set(clip.name, once);
        }
        entry.boss = {
          clips, playing: null, left: 0, special: 0, inCombat: false, rise: 0, sink: 0,
          mouth: model.getObjectByName('jaw') ?? null,
        };
        return;
      }
      const attackClip = gltf.animations.find(
        (clip) => clip !== idleClip && /attack|roar|slam|bite/i.test(clip.name)
      );
      if (attackClip) {
        const atkAction = mixer.clipAction(attackClip);
        atkAction.setLoop(THREE.LoopRepeat, Infinity);
        atkAction.enabled = true;
        atkAction.setEffectiveWeight(0);
        entry.attackAction = atkAction;
      }
    }
  }

  private playBossClip(entry: MonsterVisualEntry, name: string, speed = 1): void {
    const rig = entry.boss;
    const next = rig?.clips.get(name);
    if (!rig || !next) return;
    const prev = rig.playing ?? entry.idleAction;
    next.reset();
    next.timeScale = speed;
    next.setEffectiveWeight(1).play();
    if (prev && prev !== next) prev.crossFadeTo(next, 0.1, false);
    rig.playing = next;
    rig.left = next.getClip().duration / speed;
  }

  /** Runs the boss's timers and hands back to the idle loop when a clip ends. */
  private stepBossRig(entry: MonsterVisualEntry, dt: number): void {
    const rig = entry.boss!;
    rig.special = Math.max(0, rig.special - dt);
    rig.rise = Math.max(0, rig.rise - dt);
    rig.sink = Math.max(0, rig.sink - dt);
    if (!rig.playing) return;
    rig.left -= dt;
    if (rig.left > 0.22 || !entry.idleAction) return;
    entry.idleAction.enabled = true;
    entry.idleAction.setEffectiveWeight(1).play();
    rig.playing.crossFadeTo(entry.idleAction, 0.22, false);
    rig.playing = null;
  }

  private buildBossCast(root: THREE.Group): BossCast | null {
    const { ctx, tex } = liveCanvas(384, 54);
    if (!ctx) return null;
    tex.colorSpace = THREE.SRGBColorSpace;
    this.disposablesTex.push(tex);
    const sprite = new THREE.Sprite(
      this.trackMat(new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false, depthTest: false }))
    );
    sprite.frustumCulled = false;
    sprite.renderOrder = 21;
    sprite.visible = false;
    root.add(sprite);
    return { sprite, ctx, tex, move: null, t: 0, windup: 1, drawn: -1, blows: 0, pips: -1 };
  }

  /** A hero goes up into the air: a boss throw lifts it on a column of water. */
  public carryHero(x: number, ground: number, z: number, lift: number, sec: number): void {
    const ink = this.bossFx.thrownBy(x, z);
    if (ink === null) return;
    const y = Math.max(0.1, ground);
    this.bossFx.spout(x, y, z, 0.85, lift, sec * 1.06, ink);
    this.bossFx.burst(x, y, z, 1.8, 1.3, 0.6, ink);
  }

  private hangBossCast(entry: MonsterVisualEntry, cast: BossCast): void {
    const hp = entry.hpSprite;
    const h = hp.scale.x * (54 / 384);
    cast.sprite.scale.set(hp.scale.x, h, 1);
    cast.sprite.center.set(0.5, 1 + (hp.scale.y * 0.5 + hp.scale.x * 0.012) / h);
    cast.sprite.position.copy(hp.position);
  }

  /** Three pips under the HP bar: one lights up with every blow, and the full row means the big throw is next. */
  private showBossBlows(entry: MonsterVisualEntry, cast: BossCast): void {
    const lit = Math.min(BOSS_BLOWS_TO_THROW, cast.blows);
    cast.sprite.visible = lit > 0 && entry.hpSprite.visible;
    if (!cast.sprite.visible) return;
    this.hangBossCast(entry, cast);
    (cast.sprite.material as THREE.SpriteMaterial).opacity = 1;
    if (cast.pips === lit) return;
    cast.pips = lit;
    const { ctx } = cast;
    const [w, ch] = [ctx.canvas.width, ctx.canvas.height];
    const full = lit >= BOSS_BLOWS_TO_THROW;
    ctx.clearRect(0, 0, w, ch);
    ctx.font = '900 24px Inter, system-ui, sans-serif';
    ctx.textBaseline = 'middle';
    ctx.lineJoin = 'round';
    const label = getAppLanguage() === 'en' ? 'THROW' : 'HẤT TUNG';
    const text = ctx.measureText(label).width;
    const step = 34;
    const wide = text + 20 + step * BOSS_BLOWS_TO_THROW;
    const x0 = (w - wide) / 2;
    ctx.fillStyle = full ? 'rgba(88, 12, 20, 0.92)' : 'rgba(10, 8, 26, 0.82)';
    ctx.beginPath();
    ctx.roundRect(x0 - 14, 5, wide + 24, ch - 10, 12);
    ctx.fill();
    ctx.lineWidth = 2.5;
    ctx.strokeStyle = full ? '#ffd84a' : 'rgba(255, 216, 74, 0.5)';
    ctx.stroke();
    ctx.textAlign = 'left';
    ctx.fillStyle = full ? '#fff1a8' : '#e9e2ff';
    ctx.fillText(label, x0, ch / 2 + 1.5);
    for (let i = 0; i < BOSS_BLOWS_TO_THROW; i++) {
      const x = x0 + text + 20 + step * (i + 0.5);
      const r = i < lit ? 13 : 10;
      ctx.beginPath();
      ctx.moveTo(x, ch / 2 - r);
      ctx.lineTo(x + r, ch / 2);
      ctx.lineTo(x, ch / 2 + r);
      ctx.lineTo(x - r, ch / 2);
      ctx.closePath();
      ctx.fillStyle = i < lit ? (full ? '#ff4d3d' : '#ffb52e') : 'rgba(255, 255, 255, 0.14)';
      ctx.fill();
      ctx.lineWidth = 2;
      ctx.strokeStyle = i < lit ? '#fff3c4' : 'rgba(255, 255, 255, 0.4)';
      ctx.stroke();
    }
    cast.tex.needsUpdate = true;
  }

  /** Fills the bar while the boss winds up, flashes when the blow lands, then goes away. */
  private stepBossCast(entry: MonsterVisualEntry, dt: number): void {
    const cast = entry.cast;
    if (!cast) return;
    if (!cast.move) {
      if (entry.whirlpool) this.showBossBlows(entry, cast);
      return;
    }
    cast.t += dt;
    const spec = BOSS_MOVES[cast.move];
    const past = cast.t - cast.windup;
    const then = BOSS_CLIPS[cast.move]?.then;
    if (past >= 0 && past - dt < 0 && then) this.playBossClip(entry, then, 1.3);
    if (past > 0.35) {
      cast.move = null;
      cast.pips = -1;
      cast.sprite.visible = false;
      return;
    }
    cast.sprite.visible = entry.hpSprite.visible;
    (cast.sprite.material as THREE.SpriteMaterial).opacity = past > 0.15 ? 1 - (past - 0.15) / 0.2 : 1;
    this.hangBossCast(entry, cast);
    const q = Math.min(1, cast.t / cast.windup);
    const step = past >= 0 ? 100 : Math.floor(q * 40);
    if (step === cast.drawn) return;
    cast.drawn = step;
    const { ctx } = cast;
    const [w, ch] = [ctx.canvas.width, ctx.canvas.height];
    const tint = '#' + spec.color.toString(16).padStart(6, '0');
    ctx.clearRect(0, 0, w, ch);
    ctx.fillStyle = 'rgba(10, 8, 26, 0.9)';
    ctx.beginPath();
    ctx.roundRect(3, 3, w - 6, ch - 6, 12);
    ctx.fill();
    ctx.save();
    ctx.clip();
    const hot = ctx.createLinearGradient(0, 0, w, 0);
    hot.addColorStop(0, tint);
    hot.addColorStop(1, '#ff5533');
    ctx.fillStyle = past >= 0 ? '#ffffff' : hot;
    ctx.fillRect(3, 3, (w - 6) * q, ch - 6);
    ctx.fillStyle = 'rgba(255, 255, 255, 0.22)';
    ctx.fillRect(3, 3, (w - 6) * q, (ch - 6) * 0.42);
    ctx.restore();
    ctx.lineWidth = 3;
    ctx.strokeStyle = '#ffd84a';
    ctx.beginPath();
    ctx.roundRect(3, 3, w - 6, ch - 6, 12);
    ctx.stroke();
    ctx.font = '900 25px Inter, system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.lineWidth = 6;
    ctx.lineJoin = 'round';
    ctx.strokeStyle = 'rgba(8, 6, 24, 0.95)';
    const name = getAppLanguage() === 'en' ? spec.en : spec.vi;
    ctx.strokeText(name, w / 2, ch / 2 + 1.5, w - 26);
    ctx.fillStyle = '#fff7d6';
    ctx.fillText(name, w / 2, ch / 2 + 1.5, w - 26);
    cast.tex.needsUpdate = true;
  }

  /** An announced attack: marks on the ground, its name under the HP bar and the matching clip. */
  public startBossMove(net: BossMoveNet): void {
    const spec = BOSS_MOVES[net.move];
    const entry = this.monsterEntries.get(net.monsterId);
    if (!spec || !entry) return;
    const windup = Math.max(0.12, net.windupMs / 1000);
    // The pit floor lies below the water; everything here happens on its surface.
    this.bossFx.start({ ...net, stage: entry.form }, (x, z) => Math.max(0.1, this.groundAt(x, z)));
    entry.cast ??= this.buildBossCast(entry.root);
    if (entry.cast) {
      entry.cast.move = net.move;
      entry.cast.t = 0;
      entry.cast.drawn = -1;
      entry.cast.windup = windup;
      if (spec.thrower) entry.cast.blows = 0;
    }
    if (spec.camp) entry.camp = { id: net.move, toss: Boolean(spec.thrower), t: 0, windup };
    const clip = BOSS_CLIPS[net.move];
    if (!entry.boss || !clip) return;
    this.playBossClip(entry, clip.name, clip.hitSec / windup);
    entry.boss.special = windup + spec.recoverMs / 1000;
  }

  public cancelBossMove(monsterId: string): void {
    this.bossFx.cancel(monsterId);
    const entry = this.monsterEntries.get(monsterId);
    if (!entry) return;
    entry.camp = null;
    if (entry.cast) {
      entry.cast.move = null;
      entry.cast.sprite.visible = false;
    }
    const rig = entry.boss;
    if (rig && rig.special > 0) {
      rig.special = 0;
      rig.left = Math.min(rig.left, 0.22);
    }
  }

  /** Attacks of a jungle camp come with the snapshot, so nobody learns of one through the fog. */
  private stepCampMove(entry: MonsterVisualEntry, mon: MobaMonsterNetState, dt: number): void {
    if (entry.camp) {
      entry.camp.t += dt;
      const late = entry.camp.t - entry.camp.windup;
      if (late > 0.4) entry.camp = null;
      // gone from the snapshot well before its time: somebody broke it off
      else if (!mon.mv && late < -0.22) this.cancelBossMove(mon.id);
    }
    if (!mon.mv || (entry.camp && entry.camp.id === mon.mv[0] && entry.camp.t < entry.camp.windup + 0.25)) return;
    const [move, landsInMs] = mon.mv;
    if (landsInMs < 90) return;
    this.startBossMove({ monsterId: mon.id, move, yaw: mon.facingYaw, zones: [[mon.x, mon.z]], windupMs: landsInMs });
  }

  /** Fetches the next form of a river boss ahead of time and changes it once the server says so. */
  private stepBossForm(entry: MonsterVisualEntry, mon: MobaMonsterNetState, dt: number): void {
    if (!isRiverBoss(mon.kind) || !entry.glbLoaded) return;
    const want: BossStage = mon.st ?? 1;
    const level = mon.lv ?? 1;
    const ahead: BossStage = mon.kind === 'kraken' && level >= FETCH_LAST_FORM_LEVEL ? 3 : level >= FETCH_SECOND_FORM_LEVEL ? 2 : 1;
    if (!mon.gone && Math.max(want, ahead) > entry.form) void this.fetchMonsterGlb(modelOf(mon.kind, want > ahead ? want : ahead).url);
    if (want === entry.form && entry.morphT < 0) return;
    const next = this.monsterGlbReady.get(modelOf(mon.kind, want).url);
    if (!next) return;
    const { x, z } = entry.root.position;
    const up = mon.alive && entry.lastAlive;
    if (up && entry.morphT < 0) {
      // under water with a roar
      entry.morphT = 0;
      this.cancelBossMove(mon.id);
      this.playBossClip(entry, 'Roar', 1.2);
      this.onBossRoar?.(mon.kind, x, z);
      this.bossFx.burst(x, 0, z, 7, 3.4, 1.1, monsterInk(mon.kind, want));
      return;
    }
    if (up && entry.morphT < BOSS_MORPH_SEC) {
      entry.morphT += dt;
      return;
    }
    if (!mon.alive && entry.boss && entry.boss.sink > 0) return;
    entry.morphT = -1;
    entry.form = want;
    this.dressMonster(entry, next, modelOf(mon.kind, want));
    entry.whirlpool?.wear(want);
    const size = BOSS_LOOKS[mon.kind][want].size;
    entry.root.scale.setScalar(size);
    if (!up || !entry.boss) return;
    entry.boss.rise = BOSS_RISE_SEC;
    this.playBossClip(entry, 'Roar');
    this.bossFx.evolve(x, 0.1, z, monsterInk(mon.kind, want), size);
    this.onBossRoar?.(mon.kind, x, z);
    this.onBossEvolve?.(mon.kind, want, x, z);
  }

  private rebuildMonsterFlashMaterials(entry: MonsterVisualEntry): void {
    const seen = new Set<THREE.Material>();
    const list: Array<THREE.MeshStandardMaterial | THREE.MeshToonMaterial> = [];
    entry.modelPivot.traverse((obj) => {
      const mesh = obj as THREE.Mesh;
      if (!mesh.isMesh) return;
      const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
      for (let m = 0; m < mats.length; m++) {
        const mat = mats[m];
        if (!mat || seen.has(mat) || mat === this.outlineSingleMat || mat === this.glbOutlineMat) {
          continue;
        }
        seen.add(mat);
        if (
          mat instanceof THREE.MeshStandardMaterial ||
          mat instanceof THREE.MeshToonMaterial
        ) {
          if (typeof mat.userData.__baseEmissiveHex !== 'number') {
            mat.userData.__baseEmissiveHex = mat.emissive.getHex();
            mat.userData.__baseEmissiveIntensity = mat.emissiveIntensity;
          }
          list.push(mat);
        }
      }
    });
    entry.flashMaterials = list;
  }

  private applyMonsterHitFlash(entry: MonsterVisualEntry, flashAlpha: number): void {
    entry.hitFlashActive = true;
    const mats = entry.flashMaterials;
    for (let i = 0; i < mats.length; i++) {
      const mat = mats[i];
      TMP_EMISSIVE_COLOR.setHex(mat.userData.__baseEmissiveHex as number);
      mat.emissive.copy(TMP_EMISSIVE_COLOR).lerp(HIT_FLASH_COLOR, flashAlpha * 0.85);
      mat.emissiveIntensity =
        (mat.userData.__baseEmissiveIntensity as number) + flashAlpha * 1.15;
    }
  }

  private restoreMonsterHitFlash(entry: MonsterVisualEntry): void {
    if (!entry.hitFlashActive) return;
    entry.hitFlashActive = false;
    const mats = entry.flashMaterials;
    for (let i = 0; i < mats.length; i++) {
      const mat = mats[i];
      if (typeof mat.userData.__baseEmissiveHex === 'number') {
        mat.emissive.setHex(mat.userData.__baseEmissiveHex as number);
        mat.emissiveIntensity = mat.userData.__baseEmissiveIntensity as number;
      }
    }
  }

  private getMonsterHudMeta(kind: MobaMonsterType, stage: BossStage): { label: string; fillHex: string; borderHex: string; segments: number } {
    if (isRiverBoss(kind)) {
      const form = BOSS_FORMS[kind][stage];
      const icon = stage > 1 ? '👑' : kind === 'kraken' ? '🐙' : '🐉';
      const fills = kind === 'kraken' ? ['#a855f7', '#12b5a0', '#ef3340'] : ['#14b8a6', '#4f8dff', '#4f8dff'];
      return { label: `${icon} ${getAppLanguage() === 'en' ? form.en : form.vi}`, fillHex: fills[stage - 1], borderHex: '#fde047', segments: 6 + stage * 2 };
    }
    const camp = (label: string, fillHex: string, borderHex: string, segments: number) => ({
      label: getLocalizedFightText(label, getAppLanguage()), fillHex, borderHex, segments,
    });
    switch (kind) {
      case 'blue_buff': return camp('❄️ BÙA XANH', '#0ea5e9', '#7dd3fc', 4);
      case 'red_buff': return camp('🔥 BÙA ĐỎ', '#f97316', '#fdba74', 4);
      case 'wolves': return camp('🐺 SÓI RỪNG', '#f59e0b', '#cbd5e1', 3);
      case 'giant_crab': return camp('🦀 CUA KHỔNG LỒ', '#f59e0b', '#fca5a5', 3);
      case 'baboon_swordsman': return camp('⚔️ KHỈ KIẾM SĨ', '#f59e0b', '#fca5a5', 3);
      default: return camp('🐦 ĐÀ ĐIỂU BIỂN', '#f59e0b', '#fde68a', 3);
    }
  }

  private redrawMonsterHpBar(
    entry: MonsterVisualEntry,
    hp: number,
    maxHp: number,
    stage: BossStage,
    level: number
  ): void {
    const ctx = entry.hpCtx;
    if (!ctx) return;

    const w = entry.hpCanvas.width;
    const h = entry.hpCanvas.height;
    ctx.clearRect(0, 0, w, h);

    const safeMax = Math.max(1, Math.round(maxHp));
    const safeHp = Math.max(0, Math.min(safeMax, Math.ceil(hp)));
    const pct = Math.max(0, Math.min(1, safeHp / safeMax));
    const isAwakened = stage > 1;
    const meta = this.getMonsterHudMeta(entry.kind, stage);

    // Outer dark header + bar shell
    ctx.fillStyle = isAwakened ? 'rgba(24, 14, 10, 0.94)' : 'rgba(8, 12, 24, 0.92)';
    ctx.beginPath();
    ctx.roundRect(4, 2, w - 8, h - 4, 7);
    ctx.fill();

    // Header badge pill (left) + full camp label
    ctx.fillStyle = isAwakened ? '#f59e0b' : meta.fillHex;
    ctx.beginPath();
    ctx.roundRect(8, 5, 42, 16, 4);
    ctx.fill();

    ctx.font = 'bold 10px Inter, system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#08101c';
    ctx.fillText(`Lv.${level}`, 29, 13.5);

    ctx.font = isAwakened
      ? 'bold 11.5px Inter, system-ui, sans-serif'
      : 'bold 13px Inter, system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillStyle = isAwakened ? '#fef08a' : '#f8fafc';
    ctx.fillText(meta.label, 56, 13.5, w - 64);

    // Segmented HP Bar track
    const barX = 8;
    const barY = 24;
    const barW = w - 16;
    const barH = 21;

    ctx.fillStyle = 'rgba(15, 23, 42, 0.95)';
    ctx.beginPath();
    ctx.roundRect(barX, barY, barW, barH, 5);
    ctx.fill();

    const fillW = Math.max(0, barW * pct);
    if (fillW > 0) {
      ctx.fillStyle = meta.fillHex;
      ctx.beginPath();
      ctx.roundRect(barX, barY, fillW, barH, 5);
      ctx.fill();
    }

    // Crisp segment notches
    ctx.strokeStyle = 'rgba(8, 12, 24, 0.62)';
    ctx.lineWidth = 2;
    for (let s = 1; s < meta.segments; s++) {
      const sx = barX + (barW * s) / meta.segments;
      ctx.beginPath();
      ctx.moveTo(sx, barY);
      ctx.lineTo(sx, barY + barH);
      ctx.stroke();
    }

    // Outer accent border (thick golden frame for 10-min awakened bosses)
    ctx.strokeStyle = isAwakened ? '#fde047' : meta.borderHex;
    ctx.lineWidth = isAwakened ? 3 : 2;
    ctx.beginPath();
    ctx.roundRect(4, 2, w - 8, h - 4, 7);
    ctx.stroke();

    if (isAwakened) {
      ctx.strokeStyle = 'rgba(245, 158, 11, 0.55)';
      ctx.lineWidth = 1.25;
      ctx.beginPath();
      ctx.roundRect(7, 5, w - 14, h - 10, 5);
      ctx.stroke();
    }

    // Exact numeric HP centered in bar with dark outline for readability
    const hpText = `${safeHp}/${safeMax}`;
    ctx.font = 'bold 12px Inter, system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.lineWidth = 3;
    ctx.strokeStyle = 'rgba(8, 12, 24, 0.9)';
    ctx.strokeText(hpText, w / 2, barY + barH / 2 + 0.5);
    ctx.fillStyle = '#ffffff';
    ctx.fillText(hpText, w / 2, barY + barH / 2 + 0.5);

    entry.hpTex.needsUpdate = true;
  }

  /** Gone from the snapshot: beaten, or did it only walk out of sight? */
  private wasBeaten(rec: MinionInterpRecord, now: number, cameraPos: THREE.Vector3, around?: MinionSurroundings): boolean {
    if ((rec.curX - cameraPos.x) ** 2 + (rec.curZ - cameraPos.z) ** 2 > LOD_TIER1_SQ) return false;
    return !around || rec.team === around.localTeam || rec.hpRatio < 0.5 || now - rec.motion.hurtAt < 0.7
      || (rec.curX - around.x) ** 2 + (rec.curZ - around.z) ** 2 < 13 * 13;
  }

  /** Who a shooting minion aims at: the nearest enemy in front of it. */
  private aimOfMinion(rec: MinionInterpRecord, minions: readonly MobaMinionNetState[], around?: MinionSurroundings): MinionTarget | null {
    const sin = Math.sin(rec.curYaw), cos = Math.cos(rec.curYaw);
    let best: MinionTarget | null = null, bestScore = 15;
    const look = (o: { team: 1 | 2; x: number; z: number }, height: number, reach: number) => {
      if (o.team === rec.team) return;
      const dx = o.x - rec.curX, dz = o.z - rec.curZ, d = Math.hypot(dx, dz);
      if (d > reach || dx * sin + dz * cos < d * 0.86) return;
      const score = d + Math.abs(dx * cos - dz * sin) * 2.5;
      if (score < bestScore) { bestScore = score; best = { team: o.team, x: o.x, z: o.z, height }; }
    };
    for (const m of minions) if (m.hp > 0) look(m, 1.15, 11);
    if (around) {
      for (const h of around.heroes) if (h.alive) look(h, 1.3, 11);
      for (const t of around.towers) if (t.alive) look(t, 2.6, 14);
    }
    return best;
  }

  private readonly viewFrustum = new THREE.Frustum();
  private readonly viewProj = new THREE.Matrix4();
  private readonly viewSphere = new THREE.Sphere();
  private hasViewFrustum = false;

  /** Camera used to skip drawing / animating off-screen jungle monsters (their meshes are not frustum-culled individually). */
  public setViewCamera(camera: THREE.Camera): void {
    camera.updateMatrixWorld();
    this.viewProj.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
    this.viewFrustum.setFromProjectionMatrix(this.viewProj);
    this.hasViewFrustum = true;
  }

  /** Greatest height at (x, z), within lo..hi, that stays below `ndcY` on screen. */
  private highestOnScreen(x: number, z: number, ndcY: number, lo: number, hi: number): number {
    if (!this.hasViewFrustum) return hi;
    const e = this.viewProj.elements;
    const y0 = e[1] * x + e[9] * z + e[13];
    const w0 = e[3] * x + e[11] * z + e[15];
    const slope = e[5] - ndcY * e[7];
    if (Math.abs(slope) < 1e-5) return hi;
    return THREE.MathUtils.clamp((ndcY * w0 - y0) / slope, lo, hi);
  }

  /** Colour of the water around a river boss. */
  private foamOf(entry: MonsterVisualEntry): number {
    const ink = isRiverBoss(entry.kind) ? monsterInk(entry.kind, entry.form) : FX_INK.water;
    return ink === FX_INK.violet ? FX_INK.water : ink;
  }

  private isOnScreen(x: number, y: number, z: number, radius: number): boolean {
    if (!this.hasViewFrustum) return true;
    this.viewSphere.center.set(x, y, z);
    this.viewSphere.radius = radius;
    return this.viewFrustum.intersectsSphere(this.viewSphere);
  }

  public syncState(
    minions: MobaMinionNetState[],
    monsters: MobaMonsterNetState[],
    cameraPos: THREE.Vector3,
    dt: number,
    elapsed: number,
    onMonsterAttack?: (pos: THREE.Vector3, yaw: number, kind: MobaMonsterType) => void,
    around?: MinionSurroundings
  ): void {
    const safeDt = Math.max(0, Math.min(0.1, dt));
    this.syncEpoch++;

    // ---------------- MINIONS (InstancedMesh + 100ms Interp + 3-Tier LOD) ----------------
    this.army.begin(safeDt, elapsed);

    if (monsters.some((mon) => mon.st === 3)) this.army.readyLegion();
    for (let i = 0; i < minions.length; i++) {
      const m = minions[i];
      if (m.hp <= 0) continue;
      const kind: MinionKind = m.kr ? LEGION[m.kind] : m.kind;

      const targetY = Math.max(0, m.y ?? 0);
      const ccKind = m.cc && m.cc.length > 0 ? m.cc[0].k : null;
      let rec = this.minionRecords.get(m.id);
      if (!rec) {
        rec = {
          id: m.id,
          team: m.team,
          kind,
          prevX: m.x,
          prevY: targetY,
          prevZ: m.z,
          targetX: m.x,
          targetY,
          targetZ: m.z,
          curX: m.x,
          curY: targetY,
          curZ: m.z,
          prevYaw: m.facingYaw,
          targetYaw: m.facingYaw,
          curYaw: m.facingYaw,
          interpTimer: INTERP_DURATION_SEC,
          track: new PoseTrack(),
          lastNetSeq: -1,
          hpRatio: m.maxHp > 0 ? m.hp / m.maxHp : 1,
          attacking: m.attacking,
          ccKind,
          lastSeenEpoch: this.syncEpoch,
          motion: this.army.enlist(m.id, m.team, kind, m.x, m.z, m.maxHp > 0 ? m.hp / m.maxHp : 1),
        };
        rec.track.push(mobaNet.lastSampleTimeMs || performance.now(), m.x, m.z, m.facingYaw);
        rec.lastNetSeq = mobaNet.snapshotSeq;
        this.minionRecords.set(m.id, rec);
      } else {
        if (rec.kind !== kind) {
          // it turns into a kraken in a column of water
          rec.kind = kind;
          rec.motion = this.army.enlist(m.id, m.team, kind, rec.curX, rec.curZ, m.maxHp > 0 ? m.hp / m.maxHp : 1);
          const ground = Math.max(0.05, this.groundAt(rec.curX, rec.curZ));
          this.bossFx.burst(rec.curX, ground, rec.curZ, 1.5, 1.7, 0.7);
          this.bossFx.spout(rec.curX, ground, rec.curZ, 0.6, 2.6, 0.75);
        }
        rec.lastSeenEpoch = this.syncEpoch;
        rec.hpRatio = m.maxHp > 0 ? Math.max(0, Math.min(1, m.hp / m.maxHp)) : 1;
        rec.attacking = m.attacking;
        rec.targetY = targetY;
        rec.ccKind = ccKind;

        if (rec.lastNetSeq !== mobaNet.snapshotSeq) {
          // New snapshot: add one history sample (stamped on the server-clock timeline when available)
          rec.lastNetSeq = mobaNet.snapshotSeq;
          const dxm = m.x - rec.targetX;
          const dzm = m.z - rec.targetZ;
          if (dxm * dxm + dzm * dzm > 144) rec.track.reset(); // teleport / respawn: no smear
          // The server sends each minion's motion only every other tick (15 Hz, alternating by
          // id); the merged snapshot repeats the old pose in between. pushSnapshot holds that
          // one repeat back instead of stamping it with the new time (that caused stop-go
          // judder). An attacking minion is standing still, so its repeats are real.
          rec.track.pushSnapshot(
            mobaNet.lastSampleTimeMs || performance.now(),
            m.x,
            m.z,
            m.facingYaw,
            0,
            mobaNet.renderTimeMs(performance.now()),
            m.attacking ? 0 : 1
          );
        }
        if (
          Math.abs(m.x - rec.targetX) > 0.005 ||
          Math.abs(m.z - rec.targetZ) > 0.005
        ) {
          rec.prevX = rec.curX;
          rec.prevZ = rec.curZ;
          rec.targetX = m.x;
          rec.targetZ = m.z;
          rec.prevYaw = rec.curYaw;
          rec.targetYaw = m.facingYaw;
          rec.interpTimer = 0;
        }
      }
    }

    // Prune dead/removed minions & sample the snapshot history at renderTime (adaptive buffer)
    const frameNowMs = performance.now();
    let hpCount = 0;

    for (const [id, rec] of this.minionRecords.entries()) {
      if (rec.lastSeenEpoch !== this.syncEpoch) {
        this.minionRecords.delete(id);
        if (this.wasBeaten(rec, elapsed, cameraPos, around)) this.army.fall(rec.motion, rec.curX, rec.curY, rec.curZ, rec.curYaw);
        continue;
      }

      if (rec.track.count > 0 && rec.track.sample(mobaNet.renderTimeMs(frameNowMs), frameNowMs, TRACK_TMP)) {
        rec.curX = TRACK_TMP.x;
        rec.curZ = TRACK_TMP.z;
        rec.curYaw = TRACK_TMP.yaw;
      } else if (rec.interpTimer < INTERP_DURATION_SEC) {
        rec.interpTimer = Math.min(INTERP_DURATION_SEC, rec.interpTimer + safeDt);
        const alpha = rec.interpTimer / INTERP_DURATION_SEC;
        rec.curX = rec.prevX + (rec.targetX - rec.prevX) * alpha;
        rec.curZ = rec.prevZ + (rec.targetZ - rec.prevZ) * alpha;

        let yawDiff = rec.targetYaw - rec.prevYaw;
        while (yawDiff > Math.PI) yawDiff -= Math.PI * 2;
        while (yawDiff < -Math.PI) yawDiff += Math.PI * 2;
        rec.curYaw = rec.prevYaw + yawDiff * alpha;
      } else {
        rec.curX = rec.targetX;
        rec.curZ = rec.targetZ;
        rec.curYaw = rec.targetYaw;
      }

      const dxCam = rec.curX - cameraPos.x;
      const dzCam = rec.curZ - cameraPos.z;
      const distSq = dxCam * dxCam + dzCam * dzCam;
      if (distSq > LOD_CULL_SQ) continue;

      rec.curY = THREE.MathUtils.lerp(rec.curY, rec.targetY, Math.min(1, safeDt * 18));
      this.army.march(
        rec.motion, rec.curX, rec.curY, rec.curZ, rec.curYaw, rec.attacking, rec.hpRatio, rec.ccKind,
        distSq < LOD_TIER0_SQ ? 'near' : distSq < LOD_TIER1_SQ ? 'mid' : 'far',
        () => this.aimOfMinion(rec, minions, around)
      );

      // Instanced mini HP bar
      if (hpCount < HP_BAR_CAPACITY && distSq < LOD_TIER1_SQ) {
        this.dummy.position.set(rec.curX, this.army.barHeight(rec.motion) + rec.curY, rec.curZ);
        // Face camera cleanly
        const yawToCam = Math.atan2(cameraPos.x - rec.curX, cameraPos.z - rec.curZ);
        this.dummy.rotation.set(-0.45, yawToCam, 0);
        this.dummy.scale.setScalar(1);
        this.dummy.updateMatrix();

        this.hpInstanced.setMatrixAt(hpCount, this.dummy.matrix);
        this.hpRatioData[hpCount] = rec.hpRatio;
        this.hpTeamData[hpCount] = rec.team;
        hpCount++;
      }
    }

    this.army.finish(cameraPos);

    this.hpInstanced.count = hpCount;
    this.hpInstanced.visible = hpCount > 0;
    if (hpCount > 0) {
      this.hpInstanced.instanceMatrix.needsUpdate = true;
      this.hpRatioAttr.needsUpdate = true;
      this.hpTeamAttr.needsUpdate = true;
    }

    // ---------------- JUNGLE MONSTERS & RIVER EPICS (YUKA.Vehicle + SeekBehavior) ----------------
    for (let i = 0; i < monsters.length; i++) {
      const mon = monsters[i];
      const entry = this.getOrCreateMonster(mon);
      if (entry.whirlpool) this.stepBossForm(entry, mon, safeDt);
      else if (mon.alive) this.stepCampMove(entry, mon, safeDt);

      if (!mon.alive) {
        if (entry.camp) this.cancelBossMove(mon.id);
        // Fetch the river bosses well before they first appear.
        if (entry.whirlpool && !entry.glbRequested && Date.now() - this.mountedAtMs >= 9000) {
          this.enqueueMonsterGlb(entry, mon.kind);
        }
        if (entry.boss && entry.whirlpool) {
          const rig = entry.boss;
          if (entry.lastAlive) {
            rig.sink = BOSS_SINK_SEC;
            this.cancelBossMove(mon.id);
            this.playBossClip(entry, 'Roar', 1.3);
            this.onBossRoar?.(mon.kind, mon.x, mon.z);
            this.bossFx.burst(entry.root.position.x, 0, entry.root.position.z, 6.5, 3.2, 1.1, this.foamOf(entry));
          }
          if (rig.sink > 0) {
            this.stepBossRig(entry, safeDt);
            const k = 1 - rig.sink / BOSS_SINK_SEC;
            entry.modelPivot.position.set(0, -depthOf(entry) * k * k, 0);
            entry.modelPivot.rotation.set(0, entry.currentYaw + k * 0.7, 0);
            entry.modelPivot.scale.copy(UNIT_SCALE);
            entry.root.visible = rig.sink > 0 && this.isOnScreen(entry.root.position.x, 1.5, entry.root.position.z, 14);
            entry.hpSprite.visible = false;
            entry.stunHalo.visible = false;
            entry.lastAlive = false;
            this.restoreMonsterHitFlash(entry);
            if (entry.root.visible) entry.mixer?.update(safeDt);
            entry.whirlpool.update(safeDt, entry.modelPivot.rotation.y, true, false, 1 - k * k);
            continue;
          }
        }
        entry.root.visible = false;
        entry.stunHalo.visible = false;
        entry.curY = 0;
        entry.lastAlive = false;
        entry.lastHp = mon.hp;
        entry.hitFlashTimer = 0;
        entry.lungeOffset = 0;
        entry.attackAnimTimer = 0;
        entry.smoothedMoveSpeed = 0;
        entry.modelPivot.scale.copy(UNIT_SCALE);
        entry.modelPivot.position.set(0, 0, 0);
        entry.modelPivot.rotation.set(0, entry.currentYaw, 0);
        if (entry.mixer) entry.mixer.timeScale = 1.0;
        this.restoreMonsterHitFlash(entry);
        continue;
      }

      if (!entry.glbRequested && Date.now() - this.mountedAtMs >= 2200) {
        this.enqueueMonsterGlb(entry, mon.kind);
      }

      const primaryCcKind = mon.cc && mon.cc.length > 0 ? mon.cc[0].k : null;

      const isEpic = mon.kind === 'sea_king' || mon.kind === 'kraken';
      const stage: BossStage = isEpic ? mon.st ?? 1 : 1;
      const level = mon.lv ?? 1;
      const isEvolved = stage > 1;
      const targetScale = isRiverBoss(mon.kind) ? BOSS_LOOKS[mon.kind][entry.form].size : 1.0;
      const evolvedHpLift = mon.kind === 'sea_king' ? 3.4 : 3.2;
      const targetHpY = entry.baseHpY + (isEvolved ? evolvedHpLift : 0);

      if (!entry.lastAlive && mon.alive) {
        // Snap Yuka vehicle & evolved scale on respawn
        entry.vehicle.position.set(mon.x, 0, mon.z);
        entry.vehicle.velocity.set(0, 0, 0);
        entry.root.scale.setScalar(targetScale);
        entry.hpSprite.position.y = targetHpY;
        entry.lastAlive = true;
        entry.lastHp = mon.hp;
        entry.hitFlashTimer = 0;
        entry.lungeOffset = 0;
        entry.lastAttackSeq = mon.attackSeq ?? 0;
        entry.attackAnimTimer = 0;
        entry.attackFxFired = true;
        entry.prevWorldX = mon.x;
        entry.prevWorldZ = mon.z;
        entry.smoothedMoveSpeed = 0;
        entry.modelPivot.scale.copy(UNIT_SCALE);
        this.restoreMonsterHitFlash(entry);
        entry.hpSprite.visible = true;
        if (entry.boss) {
          entry.boss.rise = BOSS_RISE_SEC;
          entry.boss.sink = 0;
          entry.boss.inCombat = false;
          this.playBossClip(entry, 'Roar');
          this.onBossRoar?.(mon.kind, mon.x, mon.z);
          this.bossFx.burst(mon.x, 0, mon.z, 7, 4.4, 1.2, this.foamOf(entry));
        }
      }
      const onScreen = this.isOnScreen(mon.x, 1.5, mon.z, isEpic ? 14 : 7);
      entry.root.visible = onScreen;

      // Hit-flash + elastic squash-pop detection
      if (mon.hp < entry.lastHp) {
        entry.hitFlashTimer = HIT_FLASH_DURATION_SEC;
      }
      entry.lastHp = mon.hp;

      if (entry.hitFlashTimer > 0) {
        entry.hitFlashTimer = Math.max(0, entry.hitFlashTimer - safeDt);
        const t = entry.hitFlashTimer / HIT_FLASH_DURATION_SEC;
        const squash = (entry.boss ? 0.035 : 0.15) * Math.pow(t, 0.7) * Math.cos((1 - t) * Math.PI * 1.5);
        const xz = 1 + squash;
        const y = 1 - squash * 0.85;
        entry.modelPivot.scale.set(xz, y, xz);
        this.applyMonsterHitFlash(entry, entry.boss ? t * 0.45 : t);
      } else {
        this.restoreMonsterHitFlash(entry);
        if (
          Math.abs(entry.modelPivot.scale.x - 1) > 0.002 ||
          Math.abs(entry.modelPivot.scale.y - 1) > 0.002
        ) {
          entry.modelPivot.scale.lerp(UNIT_SCALE, Math.min(1, safeDt * 18));
        } else {
          entry.modelPivot.scale.copy(UNIT_SCALE);
        }
      }

      // Smoothly scale colossal 10-min awakened boss toward 1.35x and lift HP bar cleanly
      const scaleLerp = Math.min(1, safeDt * 5.5);
      const nextScale = THREE.MathUtils.lerp(entry.root.scale.x, targetScale, scaleLerp);
      entry.root.scale.setScalar(nextScale);
      entry.hpSprite.position.y = THREE.MathUtils.lerp(
        entry.hpSprite.position.y,
        targetHpY,
        scaleLerp
      );
      if (isEpic) {
        // Colossal bosses: keep the HP bar low (inside the camera frame) and readable at any
        // distance. The sprite is a child of the scaled root, so convert world units to local.
        const rs = Math.max(0.01, entry.root.scale.x);
        const camDist = Math.hypot(
          cameraPos.x - mon.x,
          cameraPos.y - 1.5,
          cameraPos.z - mon.z
        );
        const worldW = THREE.MathUtils.clamp(camDist * 0.2, 5.8, 13);
        // Above its head, or as high as still fits below the score panel.
        const top = (entry.boss ? modelOf(mon.kind, entry.form).targetHeight + 0.9 : 6.2) * rs;
        entry.hpSprite.position.y = this.highestOnScreen(mon.x, mon.z, entry.boss ? 0.66 : 1, 3.4, top) / rs;
        entry.hpSprite.scale.set(worldW / rs, (worldW * 0.2) / rs, 1);
      }
      this.stepBossCast(entry, safeDt);

      // Toggle & animate Awakened Boss Halo (counter-rotating torus energy rings + crystal shards)
      if (entry.awakenedHaloGroup) {
        entry.awakenedHaloGroup.visible = isEvolved;
        if (isEvolved) {
          if (entry.awakenedRingA) {
            entry.awakenedRingA.rotation.x = Math.PI * 0.36 + Math.sin(elapsed * 1.1) * 0.14;
            entry.awakenedRingA.rotation.y = elapsed * 1.45;
          }
          if (entry.awakenedRingB) {
            entry.awakenedRingB.rotation.x = -Math.PI * 0.32 + Math.cos(elapsed * 0.9) * 0.14;
            entry.awakenedRingB.rotation.y = -elapsed * 1.85;
            entry.awakenedRingB.rotation.z = elapsed * 0.65;
          }
          if (entry.awakenedShardOrbit) {
            entry.awakenedShardOrbit.rotation.y = elapsed * 1.35;
          }
          for (let s = 0; s < entry.awakenedShards.length; s++) {
            const shard = entry.awakenedShards[s];
            shard.rotation.y = elapsed * 2.4 + s;
            shard.rotation.x = elapsed * 1.7 + s * 0.6;
          }
        }
      }

      // Update Yuka SeekBehavior target & step vehicle (snap fast on knockback / pull displacement)
      entry.seekBehavior.target.set(mon.x, 0, mon.z);
      const dx = mon.x - entry.vehicle.position.x;
      const dz = mon.z - entry.vehicle.position.z;
      const distSq = dx * dx + dz * dz;

      if (distSq > 144) {
        entry.vehicle.position.set(mon.x, 0, mon.z);
        entry.vehicle.velocity.set(0, 0, 0);
      } else if (primaryCcKind === 'knockback' || primaryCcKind === 'pull' || distSq > 6.25) {
        const snapT = Math.min(1, safeDt * 22);
        entry.vehicle.position.x += dx * snapT;
        entry.vehicle.position.z += dz * snapT;
        entry.vehicle.velocity.set(0, 0, 0);
      } else if (distSq > 0.04) {
        entry.vehicle.update(Math.min(0.05, safeDt));
        // Dampen velocity softly near target to avoid overshoot oscillation
        if (distSq < 1.2) {
          entry.vehicle.velocity.multiplyScalar(0.75);
        }
      } else {
        entry.vehicle.velocity.set(0, 0, 0);
      }

      const prevPosX = entry.prevWorldX;
      const prevPosZ = entry.prevWorldZ;
      entry.root.position.set(entry.vehicle.position.x, 0, entry.vehicle.position.z);
      const frameMoveDist = Math.hypot(
        entry.vehicle.position.x - prevPosX,
        entry.vehicle.position.z - prevPosZ
      );
      entry.prevWorldX = entry.vehicle.position.x;
      entry.prevWorldZ = entry.vehicle.position.z;
      const instantSpeed = safeDt > 1e-4 ? frameMoveDist / safeDt : 0;
      entry.smoothedMoveSpeed = THREE.MathUtils.lerp(
        entry.smoothedMoveSpeed,
        Math.min(14, instantSpeed),
        Math.min(1, safeDt * 10)
      );
      const isMoving = entry.smoothedMoveSpeed > 0.35;
      if (isMoving) {
        entry.walkCyclePhase += safeDt * (4.2 + Math.min(8, entry.smoothedMoveSpeed * 0.9));
      }

      // Smoothly orient toward movement velocity or server facingYaw
      const vx = entry.vehicle.velocity.x;
      const vz = entry.vehicle.velocity.z;
      const speedSq = vx * vx + vz * vz;
      const targetYaw =
        mon.inCombat
          ? mon.facingYaw
          : speedSq > 0.25
            ? Math.atan2(vx, vz)
            : mon.facingYaw;
      let yawDiff = targetYaw - entry.currentYaw;
      while (yawDiff > Math.PI) yawDiff -= Math.PI * 2;
      while (yawDiff < -Math.PI) yawDiff += Math.PI * 2;
      entry.currentYaw += yawDiff * Math.min(1, safeDt * 12);

      // Sync explicit strike pulse from server attackSeq (triggers full shape-matched attack choreography!)
      const MONSTER_ATK_DUR = 0.62;
      const incomingSeq = mon.attackSeq ?? 0;
      if (incomingSeq > entry.lastAttackSeq) {
        if (entry.cast) entry.cast.blows += incomingSeq - entry.lastAttackSeq;
        entry.lastAttackSeq = incomingSeq;
        entry.attackAnimTimer = MONSTER_ATK_DUR;
        entry.attackSwingSign = entry.attackSwingSign === 1 ? -1 : 1;
        entry.attackFxFired = false;
        if (entry.boss && entry.boss.special <= 0) {
          this.playBossClip(entry, entry.attackSwingSign === 1 ? 'AttackA' : 'AttackB', 1.25);
        }
      } else if (mon.attacking && entry.attackAnimTimer <= 0) {
        entry.attackAnimTimer = MONSTER_ATK_DUR;
        entry.attackSwingSign = entry.attackSwingSign === 1 ? -1 : 1;
        entry.attackFxFired = false;
      }
      if (entry.attackAnimTimer > 0) {
        entry.attackAnimTimer = Math.max(0, entry.attackAnimTimer - safeDt);
      }

      const showStunHalo =
        primaryCcKind === 'stun' || primaryCcKind === 'airborne' || primaryCcKind === 'root';
      const camp = showStunHalo ? null : entry.camp;
      const isActivelyStriking = entry.attackAnimTimer > 0 && !showStunHalo && !camp;
      const isAttacking =
        (isActivelyStriking || Boolean(mon.attacking) || Boolean(camp && camp.t > camp.windup * 0.45)) && !showStunHalo;
      entry.stunHalo.visible = showStunHalo;
      if (showStunHalo) {
        entry.stunHalo.rotation.z = elapsed * 6.5;
        entry.stunHalo.position.y = Math.max(1.8, entry.baseHpY - 1.1) + entry.curY;
      }

      // Shape-matched full-body choreography (drives BOTH GLB models and procedural rigs!)
      let animPitchX = 0;
      let animYawOff = 0;
      let animRollZ = 0;
      let animLunge = 0;
      let animLiftY = 0;
      let animScaleX = 1;
      let animScaleY = 1;
      let animScaleZ = 1;

      if (showStunHalo) {
        animPitchX = primaryCcKind === 'airborne' ? -0.36 : 0;
        animRollZ =
          primaryCcKind === 'stun' || primaryCcKind === 'root'
            ? Math.sin(elapsed * 26 + i) * 0.24
            : 0;
      } else if (primaryCcKind === 'knockback' || primaryCcKind === 'pull') {
        animPitchX = primaryCcKind === 'knockback' ? -0.34 : 0.24;
      } else if (camp) {
        const pose = campPose(camp.toss, camp.t / camp.windup, camp.t - camp.windup);
        animPitchX = pose.pitch;
        animLiftY = pose.lift;
        animScaleY = pose.tall;
        animScaleX = animScaleZ = 1 + (1 - pose.tall) * 0.55;
        // it shivers with strain just before the blow
        if (camp.t < camp.windup) animRollZ = Math.sin(elapsed * 60) * 0.02 * (camp.t / camp.windup);
      } else if (isActivelyStriking) {
        const p = 1 - entry.attackAnimTimer / MONSTER_ATK_DUR;
        const sgn = entry.attackSwingSign;
        if (!entry.attackFxFired && p >= 0.36) {
          entry.attackFxFired = true;
          if (onMonsterAttack) {
            const reach = entry.boss ? 5.1 : isEpic ? 3.2 : mon.kind === 'red_buff' || mon.kind === 'blue_buff' ? 2.4 : 1.7;
            this.tmpAttackPos.set(
              entry.vehicle.position.x + Math.sin(entry.currentYaw) * reach,
              isEpic ? 2.1 : 1.35,
              entry.vehicle.position.z + Math.cos(entry.currentYaw) * reach
            );
            onMonsterAttack(this.tmpAttackPos, entry.currentYaw, mon.kind);
          }
        }

        const wind = p < 0.34 ? p / 0.34 : 0;
        const strike = p >= 0.34 && p < 0.7 ? Math.sin(((p - 0.34) / 0.36) * Math.PI) : 0;
        const recov = p >= 0.7 ? 1 - (p - 0.7) / 0.3 : 0;

        if (mon.kind === 'red_buff') {
          if (p < 0.34) {
            animPitchX = -0.36 * wind;
            animYawOff = -0.45 * sgn * wind;
            animRollZ = -0.18 * sgn * wind;
            animLiftY = 0.44 * wind;
            animLunge = -0.32 * wind;
            animScaleY = 1 + 0.12 * wind;
            animScaleX = 1 - 0.05 * wind;
          } else if (p < 0.7) {
            const sweep = (p - 0.34) / 0.36;
            animPitchX = -0.36 + 0.84 * strike;
            animYawOff = (-0.45 + 1.05 * sweep) * sgn;
            animRollZ = 0.24 * sgn * strike;
            animLunge = 1.28 * strike;
            animLiftY = 0.22 * (1 - sweep);
            animScaleX = 1 + 0.14 * strike;
            animScaleZ = 1 + 0.12 * strike;
            animScaleY = 1 - 0.14 * strike;
          } else {
            animPitchX = 0.18 * recov;
            animYawOff = 0.38 * sgn * recov;
            animLunge = 0.24 * recov;
          }
        } else if (mon.kind === 'blue_buff') {
          if (p < 0.34) {
            animPitchX = -0.32 * wind;
            animYawOff = -0.52 * sgn * wind;
            animRollZ = 0.32 * sgn * wind;
            animLiftY = 0.7 * wind;
            animLunge = -0.42 * wind;
            animScaleZ = 1 - 0.1 * wind;
            animScaleX = 1 + 0.08 * wind;
          } else if (p < 0.7) {
            const sweep = (p - 0.34) / 0.36;
            animPitchX = 0.38 * strike;
            animYawOff = (-0.52 + 1.18 * sweep) * sgn;
            animRollZ = -0.34 * sgn * strike;
            animLunge = 1.48 * strike;
            animLiftY = 0.32 * Math.sin(sweep * Math.PI);
            animScaleZ = 1 + 0.16 * strike;
            animScaleX = 1 - 0.08 * strike;
          } else {
            animYawOff = 0.32 * sgn * recov;
            animRollZ = -0.14 * sgn * recov;
            animLunge = 0.28 * recov;
          }
        } else if (mon.kind === 'wolves') {
          if (p < 0.32) {
            animPitchX = 0.18 * wind;
            animLiftY = -0.14 * wind;
            animLunge = -0.28 * wind;
            animScaleY = 1 - 0.16 * wind;
            animScaleZ = 1 - 0.08 * wind;
          } else if (p < 0.72) {
            const sweep = (p - 0.32) / 0.4;
            const arc = Math.sin(sweep * Math.PI);
            animPitchX = 0.44 * arc;
            animYawOff = Math.sin(sweep * Math.PI * 3) * 0.26;
            animLiftY = 0.68 * arc;
            animLunge = 1.38 * arc;
            animScaleZ = 1 + 0.18 * arc;
            animScaleY = 1 - 0.06 * arc;
          } else {
            animLunge = 0.2 * recov;
          }
        } else if (mon.kind === 'giant_crab') {
          if (p < 0.34) {
            animPitchX = -0.38 * wind;
            animRollZ = 0.26 * sgn * wind;
            animLiftY = 0.26 * wind;
            animLunge = -0.22 * wind;
          } else if (p < 0.7) {
            animPitchX = 0.36 * strike;
            animRollZ = -0.3 * sgn * strike;
            animLunge = 1.02 * strike;
            animScaleX = 1 + 0.14 * strike;
            animScaleY = 1 - 0.12 * strike;
          } else {
            animPitchX = 0.14 * recov;
            animLunge = 0.18 * recov;
          }
        } else if (mon.kind === 'baboon_swordsman') {
          if (p < 0.32) {
            animPitchX = -0.24 * wind;
            animYawOff = -0.72 * sgn * wind;
            animRollZ = -0.2 * sgn * wind;
            animLunge = -0.3 * wind;
          } else if (p < 0.68) {
            const sweep = (p - 0.32) / 0.36;
            animPitchX = 0.38 * strike;
            animYawOff = (-0.72 + 1.56 * sweep) * sgn;
            animRollZ = 0.26 * sgn * strike;
            animLunge = 1.36 * strike;
            animLiftY = 0.22 * strike;
          } else {
            animYawOff = 0.45 * sgn * recov;
            animLunge = 0.22 * recov;
          }
        } else if (mon.kind === 'sea_ostrich') {
          if (p < 0.32) {
            animPitchX = -0.38 * wind;
            animLiftY = 0.46 * wind;
            animLunge = -0.24 * wind;
          } else if (p < 0.68) {
            animPitchX = 0.56 * strike;
            animLunge = 1.28 * strike;
            animLiftY = 0.18 * strike;
            animScaleZ = 1 + 0.16 * strike;
          } else {
            animPitchX = 0.18 * recov;
          }
        } else if (mon.kind === 'kraken') {
          if (p < 0.36) {
            animPitchX = -0.28 * wind;
            animYawOff = -0.38 * sgn * wind;
            animLiftY = 0.92 * wind;
            animScaleX = 1 + 0.1 * wind;
            animScaleY = 1 + 0.12 * wind;
          } else if (p < 0.72) {
            const sweep = (p - 0.36) / 0.36;
            animPitchX = 0.38 * strike;
            animYawOff = (-0.38 + 0.82 * sweep) * sgn;
            animLunge = 1.62 * strike;
            animScaleX = 1 + 0.18 * strike;
            animScaleY = 1 - 0.15 * strike;
          } else {
            animPitchX = 0.14 * recov;
            animLunge = 0.3 * recov;
          }
        } else {
          if (p < 0.34) {
            animPitchX = -0.34 * wind;
            animYawOff = -0.46 * sgn * wind;
            animRollZ = 0.22 * sgn * wind;
            animLiftY = 0.95 * wind;
            animLunge = -0.45 * wind;
          } else if (p < 0.7) {
            const sweep = (p - 0.34) / 0.36;
            animPitchX = 0.48 * strike;
            animYawOff = (-0.46 + 0.96 * sweep) * sgn;
            animRollZ = -0.24 * sgn * strike;
            animLunge = 1.78 * strike;
            animScaleZ = 1 + 0.16 * strike;
          } else {
            animPitchX = 0.18 * recov;
            animLunge = 0.35 * recov;
          }
        }
      } else if (isMoving) {
        const wc = entry.walkCyclePhase;
        if (mon.kind === 'blue_buff') {
          animYawOff = Math.sin(wc * 0.9) * 0.24;
          animRollZ = Math.cos(wc * 0.9) * 0.16;
          animLiftY = Math.sin(wc * 1.4) * 0.22;
        } else if (mon.kind === 'red_buff') {
          animRollZ = Math.sin(wc) * 0.15;
          animLiftY = Math.abs(Math.sin(wc)) * 0.24;
          animPitchX = 0.1 + Math.abs(Math.cos(wc)) * 0.08;
        } else if (mon.kind === 'wolves') {
          animPitchX = Math.sin(wc * 1.35) * 0.22;
          animLiftY = Math.abs(Math.sin(wc * 1.35)) * 0.34;
        } else if (mon.kind === 'giant_crab') {
          animRollZ = Math.sin(wc * 1.6) * 0.2;
          animYawOff = Math.cos(wc * 1.6) * 0.16;
          animLiftY = Math.abs(Math.sin(wc * 1.6)) * 0.14;
        } else if (mon.kind === 'sea_ostrich') {
          animPitchX = 0.16 + Math.sin(wc * 1.5) * 0.14;
          animLiftY = Math.abs(Math.sin(wc * 1.5)) * 0.32;
        } else if (mon.kind === 'sea_king' || mon.kind === 'kraken') {
          animYawOff = Math.sin(wc * 0.85) * 0.22;
          animRollZ = Math.cos(wc * 0.85) * 0.12;
          animLiftY = Math.sin(wc * 1.1) * 0.26;
        } else {
          animRollZ = Math.sin(wc) * 0.14;
          animLiftY = Math.abs(Math.sin(wc)) * 0.22;
          animPitchX = 0.12;
        }
      } else {
        const breath = Math.sin(elapsed * (mon.inCombat ? 4.8 : 2.3) + i * 1.1);
        if (mon.kind === 'blue_buff') {
          animYawOff = Math.sin(elapsed * 1.5 + i) * 0.12;
          animRollZ = Math.cos(elapsed * 1.5 + i) * 0.08;
        } else if (mon.kind === 'sea_king' || mon.kind === 'kraken') {
          animYawOff = Math.sin(elapsed * 1.3 + i) * 0.1;
          animScaleY = 1 + breath * 0.035;
        } else {
          animScaleY = 1 + breath * 0.04;
          animScaleX = 1 - breath * 0.025;
        }
      }

      if (entry.boss) {
        // The clips do the acting; code only adds a small push into the blow.
        animPitchX = animRollZ = animLiftY = 0;
        animScaleX = animScaleY = animScaleZ = 1;
        animYawOff *= isActivelyStriking || entry.boss.special > 0 ? 0 : 0.5;
        animLunge *= 0.45;
        if (mon.inCombat && !entry.boss.inCombat && entry.boss.special <= 0) {
          this.playBossClip(entry, 'Roar');
          this.onBossRoar?.(mon.kind, mon.x, mon.z);
        }
        entry.boss.inCombat = mon.inCombat;
        if (!mon.inCombat && entry.cast) entry.cast.blows = 0;
        this.stepBossRig(entry, safeDt);
        const under = entry.morphT >= 0 ? entry.morphT / BOSS_MORPH_SEC : entry.boss.rise / BOSS_RISE_SEC;
        animLiftY = -depthOf(entry) * under * under;
        if (entry.morphT >= 0) animYawOff += under * 1.1;
      }
      entry.modelPivot.rotation.set(animPitchX, entry.currentYaw + animYawOff, animRollZ);
      if (entry.hitFlashTimer <= 0) {
        entry.modelPivot.scale.set(animScaleX, animScaleY, animScaleZ);
      }

      // Update GLB AnimationMixer (freeze while stunned/rooted, speed up during attack)
      if (entry.mixer) {
        const targetTimeScale = showStunHalo ? 0.08 : entry.boss ? 1 : isAttacking ? 1.75 : isMoving ? 1.35 : 1.0;
        entry.mixer.timeScale = THREE.MathUtils.lerp(
          entry.mixer.timeScale,
          targetTimeScale,
          Math.min(1, safeDt * 12)
        );
        if (entry.attackAction && entry.idleAction) {
          const wantAttack = isAttacking && !showStunHalo;
          if (wantAttack !== entry.playingAttackClip) {
            entry.playingAttackClip = wantAttack;
            const to = wantAttack ? entry.attackAction : entry.idleAction;
            const from = wantAttack ? entry.idleAction : entry.attackAction;
            to.reset().play();
            to.crossFadeFrom(from, 0.18, false);
          }
        }
        if (onScreen) entry.mixer.update(safeDt);
      }

      entry.whirlpool?.update(safeDt, entry.modelPivot.rotation.y, mon.inCombat, isEvolved, entry.boss ? 1 - (entry.boss.rise / BOSS_RISE_SEC) ** 2 : 0);
      if (entry.vortexGroup) {
        const spin = mon.inCombat ? 1.8 : 1.0;
        const pulse = 1 + Math.sin(elapsed * (mon.inCombat ? 7 : 2.4) + i) * (mon.inCombat ? 0.07 : 0.03);
        entry.vortexGroup.scale.setScalar(pulse);
        for (let vi = 0; vi < entry.vortexGroup.children.length; vi++) {
          const ring = entry.vortexGroup.children[vi];
          if (ring.name === 'swirlA') ring.rotation.y = elapsed * 0.9 * spin;
          else if (ring.name === 'swirlB') ring.rotation.y = -elapsed * 0.6 * spin;
          else if (ring.name === 'danger') ring.rotation.y = elapsed * 0.25;
        }
      }

      // Procedural limb, orbital rings, floating shards & tentacle animation
      const speedMult = mon.inCombat ? 7.5 : 2.8;
      for (let l = 0; l < entry.animatedLimbs.length; l++) {
        const limb = entry.animatedLimbs[l];
        const phase = elapsed * speedMult + l * 1.4;
        if (mon.kind === 'baboon_swordsman') {
          if (limb.name === 'swordArm') {
            limb.rotation.x = mon.inCombat ? Math.sin(phase) * 0.82 : Math.sin(phase) * 0.14;
          } else if (limb.name === 'offArm') {
            limb.rotation.x = mon.inCombat ? -Math.sin(phase) * 0.45 : -Math.sin(phase) * 0.1;
          } else if (limb.name === 'cape') {
            limb.rotation.x = 0.22 + Math.sin(elapsed * (mon.inCombat ? 7 : 3)) * 0.12;
          } else if (limb.name === 'leg') {
            limb.rotation.x = mon.inCombat ? Math.sin(phase) * 0.38 : Math.sin(phase) * 0.08;
          } else {
            limb.rotation.x = mon.inCombat ? Math.sin(phase) * 0.75 : Math.sin(phase) * 0.14;
          }
        } else if (mon.kind === 'wolves') {
          if (limb.name === 'tail') {
            limb.rotation.z = Math.sin(phase * 1.4) * 0.35;
          } else {
            const stridePhase = phase + (limb.name === 'legB' ? Math.PI : 0);
            limb.rotation.x = Math.sin(stridePhase) * (mon.inCombat ? 0.55 : 0.22);
          }
        } else if (mon.kind === 'giant_crab') {
          if (limb.name === 'claw') {
            limb.rotation.x = Math.sin(phase) * (mon.inCombat ? 0.42 : 0.14);
            limb.rotation.z = Math.cos(phase) * 0.12;
          } else {
            limb.rotation.y = Math.sin(phase * 1.5) * (mon.inCombat ? 0.28 : 0.08);
            limb.rotation.z = Math.sin(phase * 1.5) * 0.12;
          }
        } else if (mon.kind === 'sea_ostrich') {
          if (limb.name === 'leg') {
            limb.rotation.x = Math.sin(phase) * (mon.inCombat ? 0.52 : 0.15);
          } else if (limb.name === 'tailFan') {
            limb.rotation.x = Math.sin(phase * 0.8) * 0.18;
          } else {
            limb.rotation.z = Math.sin(phase) * (mon.inCombat ? 0.48 : 0.22);
          }
        } else if (mon.kind === 'red_buff') {
          if (l < 2) {
            limb.rotation.x = mon.inCombat ? Math.sin(phase) * 0.65 : Math.sin(phase) * 0.16;
            limb.rotation.z = (l === 0 ? -1 : 1) * (0.1 + Math.sin(phase * 0.5) * 0.08);
          } else {
            limb.rotation.y = elapsed * 2.4 + l;
            limb.rotation.x = elapsed * 1.6 + l * 0.7;
          }
        } else if (mon.kind === 'blue_buff') {
          if (l < 2) {
            limb.rotation.z = Math.sin(phase) * 0.24;
          } else if (l === 2) {
            limb.rotation.y = Math.sin(phase * 0.9) * 0.28;
          } else {
            limb.rotation.y = elapsed * 2.2 + l;
            limb.rotation.x = elapsed * 1.4 + l * 0.6;
          }
        } else {
          limb.rotation.z = Math.sin(phase) * 0.24;
        }
      }

      if (entry.orbitalGroups.length > 0) {
        if (mon.kind === 'blue_buff') {
          // Twin tilted crystalline orbital rings + floating sapphire mana shards
          if (entry.orbitalGroups[0]) {
            entry.orbitalGroups[0].rotation.z = 0.48;
            entry.orbitalGroups[0].rotation.x = 0.22;
            entry.orbitalGroups[0].rotation.y = elapsed * 1.15;
          }
          if (entry.orbitalGroups[1]) {
            entry.orbitalGroups[1].rotation.z = -0.54;
            entry.orbitalGroups[1].rotation.x = -0.26;
            entry.orbitalGroups[1].rotation.y = -elapsed * 1.45;
          }
          if (entry.orbitalGroups[2]) {
            entry.orbitalGroups[2].rotation.y = elapsed * 1.75;
            entry.orbitalGroups[2].rotation.z = Math.sin(elapsed * 0.8) * 0.18;
          }
        } else if (mon.kind === 'red_buff') {
          // Volcanic ember halo ring + orbiting magma ember shards
          if (entry.orbitalGroups[0]) {
            entry.orbitalGroups[0].rotation.z = 0.32;
            entry.orbitalGroups[0].rotation.x = -0.18;
            entry.orbitalGroups[0].rotation.y = -elapsed * 1.25;
          }
          if (entry.orbitalGroups[1]) {
            entry.orbitalGroups[1].rotation.y = elapsed * 1.85;
            entry.orbitalGroups[1].rotation.x = Math.sin(elapsed * 0.9) * 0.2;
          }
        }
      }

      if (entry.groundRuneGroup) {
        const isBuffCamp = mon.kind === 'blue_buff' || mon.kind === 'red_buff';
        const runeSpeed = isBuffCamp
          ? (mon.kind === 'blue_buff' ? 0.65 : -0.75)
          : (mon.kind === 'giant_crab' || mon.kind === 'baboon_swordsman' ? -0.35 : 0.35);
        entry.groundRuneGroup.rotation.y = elapsed * runeSpeed;
      }

      if (entry.corePulseMesh && mon.kind === 'red_buff') {
        const pulse = 1 + Math.sin(elapsed * 4.5 + i) * 0.07;
        entry.corePulseMesh.scale.set(pulse, 1.12 * pulse, 0.72 * pulse);
      }

      for (let t = 0; t < entry.tentacles.length; t++) {
        const tentacle = entry.tentacles[t];
        const wave = Math.sin(elapsed * (mon.inCombat ? 6.5 : 3.2) + t * 0.85);
        tentacle.rotation.z = wave * 0.28;
        tentacle.position.y = 1.4 + Math.cos(elapsed * 3.0 + t) * 0.18;
      }

      // Hovering bob for Frost-Sea Leviathan / breathing lift + shape-matched attack lunge & vertical arc
      const bobY =
        mon.kind === 'blue_buff'
          ? 0.38 + Math.sin(elapsed * 2.4 + i) * 0.28
          : mon.kind === 'red_buff'
            ? Math.sin(elapsed * 2.2 + i) * 0.08
            : 0;
      entry.lungeOffset = THREE.MathUtils.lerp(
        entry.lungeOffset,
        animLunge,
        Math.min(1, safeDt * 22)
      );
      if (!isActivelyStriking && Math.abs(entry.lungeOffset) < 0.002) {
        entry.lungeOffset = 0;
      }
      entry.curY = THREE.MathUtils.lerp(
        entry.curY,
        Math.max(0, mon.y ?? 0),
        Math.min(1, safeDt * 18)
      );
      entry.modelPivot.position.set(
        Math.sin(entry.currentYaw) * entry.lungeOffset,
        entry.boss ? animLiftY + entry.curY : Math.max(0, bobY + animLiftY + entry.curY),
        Math.cos(entry.currentYaw) * entry.lungeOffset
      );

      // Redraw monster HP bar on change
      if (
        Math.abs(mon.hp - entry.lastHpDrawn) > 1 ||
        mon.maxHp !== entry.lastMaxHpDrawn ||
        stage !== entry.lastStageDrawn ||
        level !== entry.lastLevelDrawn
      ) {
        entry.lastHpDrawn = mon.hp;
        entry.lastMaxHpDrawn = mon.maxHp;
        entry.lastStageDrawn = stage;
        entry.lastLevelDrawn = level;
        this.redrawMonsterHpBar(entry, mon.hp, mon.maxHp, stage, level);
      }
    }
    this.bossFx.update(safeDt);
  }

  public dispose(): void {
    this.disposed = true;
    this.monsterGlbQueue.length = 0;
    if (this.monsterGlbTimer !== null) {
      window.clearTimeout(this.monsterGlbTimer);
      this.monsterGlbTimer = null;
    }
    for (const entry of this.monsterEntries.values()) {
      if (entry.mixer) {
        entry.mixer.stopAllAction();
        entry.mixer.uncacheRoot(entry.mixer.getRoot());
        entry.mixer = null;
      }
    }
    for (const entry of this.monsterEntries.values()) entry.whirlpool?.dispose();
    this.bossFx.dispose();
    this.monsterEntries.clear();
    this.monsterGlbCache.clear();
    this.monsterGlbReady.clear();
    this.minionRecords.clear();
    this.army.dispose();

    for (const geo of this.disposablesGeo) {
      geo.dispose();
    }
    for (const mat of this.disposablesMat) {
      mat.dispose();
    }
    for (const tex of this.disposablesTex) {
      tex.dispose();
    }
    this.disposablesGeo.length = 0;
    this.disposablesMat.length = 0;
    this.disposablesTex.length = 0;
    if (this.dracoLoader) {
      this.dracoLoader.dispose();
      this.dracoLoader = null;
    }
  }
}
