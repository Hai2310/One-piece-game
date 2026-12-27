import { bladeTouches } from './vfx/anime/waveContact';
import { momentName } from '../../shared/ultimateMoments';
import { UNION, UNION_GROUND, UNION_STAGE, duelGround, unionArt, unionOfStage, unionSpec, type UnionFinale, type UnionNet } from '../../shared/unions';
import { UnionStage } from './unionStage';
import { RIFT_ENTRY_MS, type RiftEntry } from '../components/rift/riftEntry';
import { chargeHint, passives } from '../../shared/ultimatePassives';
import { CHARGE, chargedSpec, previewStep, strikeOf, ultimatePlan, viewPlan, type StepUnit } from '../../shared/ultimateSteps';
import { DuelStepHost, heardPress } from './duelStepHost';
import type { StepBody, StepHero } from './StepArt';
import { UltimateView } from './UltimateView';
import { SpellAim, SPELL_REACH, SPELL_TAP_MS, spellDirection, spellTarget, type SpellFoe } from './SpellAim';
import { drainHeal, supportHeal, ultimateDamage, precisionHit } from '../../shared/ultimateTechniques';
import { steerCast, steerRate,  spinLaunchDirection, remainingControl, pulseDamage, aimUltimate, ultimateHits, ultimateSpec, type AimPoint, type UltimateCast } from '../../shared/ultimateTargeting';
import { SkillChains, type SkillBeat } from './SkillChains';
import { MouseChains } from './MouseChains';
import { mouseVisualState, mouseVisuals, ROYAL_HAKI } from '../../shared/mouseCombos';
import { RIFT_WALK_SPEED } from '../../shared/mobaWorkshop';
import * as THREE from 'three';
import { installHiddenSubtreeSkip, StaticTransformFreezer } from './matrixUpdateOptimizer';
import { heroMaterialKey, mergeSkinnedParts, shareSkeletons } from './skinnedParts';
import gsap from 'gsap';
import { supportPulse } from '../../shared/supportKits';
import { skillBand } from '../../shared/heroKits';
import { BOT_REACH } from '../../shared/botReach';
import { FOLLOW_BASE_DAMAGE, FOLLOW_MAX_TARGETS, chainStep, followAroundSelf, followAtPoint, followHitTest, followSearchRange, followSlot, followUpFor, recastSlot, type FollowBand, type FollowPoint } from '../../shared/followUps';
import { ChainStrikes, offPath, strikeSeen, type ChainFoe, type FollowStrike } from './ChainStrikes';
import { PoseTrack, mobaNet, reconcileOwnPosition, type TrackPose } from '../network/netTiming';
import Stats from 'stats-gl';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import {
  BloomEffect,
  ChromaticAberrationEffect,
  EffectComposer,
  EffectPass,
  RenderPass,
  SMAAEffect,
  ToneMappingEffect,
  ToneMappingMode,
  VignetteEffect,
} from 'postprocessing';
import { AssetManager } from './AssetManager';
import type { MobaArena } from './MobaArena';
import type { MobaStructures } from './MobaStructures';
import type { MobaUnits, MinionSurroundings } from './MobaUnits';
import type { FogOfWar } from './FogOfWar';
import type { StealthVisualController } from './StealthVisualController';
import { MobaMatchSimulation, type MobaSimHeroInit } from '../server/mobaSimulation';
import { driveMobaBots, getMobaBotInfo, registerMobaBotTiers } from '../server/mobaBots';
import { botStanding, generateUniqueBotNames } from '../server/mobaBotSkill';
import { splitBotName } from '../../shared/botChat';
import { EffectBatcher, singlePassEffects } from './EffectBatcher';
import { keepPrograms } from './programKeeper';
import { Foreground } from './foreground';
import { drawUnseen, unseenSamples } from './firstDraw';
import { HeroGhost } from './heroGhost';
import { HitNumbers, type HitSpec } from './hitNumbers';
import { MOST_SEEN, type Seen } from './vfx/anime/field';
import { HIT, isGoldLine, type MobaFeedGold, type MobaFeedLine } from '../../shared/mobaFeed';
import { liveCanvas } from './liveCanvas';
import { KRAKEN_BLESSING } from '../../shared/bossGrowth';
import { insideBossMove, type BossKind, type BossMoveNet, type BossMoveSpec } from '../../shared/bossMoves';
import { LocalTeamChat, teamChat } from './teamChat';
import {
  Arena,
  ARENA_RADIUS,
  computeArenaScaleForMode,
  getActiveArenaRadius,
  type TwinStrongholdVisualSync,
} from './Arena';
import { VFXManager } from './VFXManager';
import { CombatText3DEngine } from './CombatText3DEngine';
import type { SpecialModeLaunchDetail } from './specialModesCatalog';
import { resolveHeroAudioArchetype, SoundManager } from './SoundManager';
import type { Mood } from './BattleScore';
import { ProjectileManager, claimProjectileHit, projectileShaderSample } from './ProjectileManager';
import { StrikeSurface } from './StrikeSurface';
import { CameraRig, type InspectionStudioBounds, type StageArea } from './CameraRig';
import { ScreenImpactFx } from './ScreenImpactFx';
import { breathHits, breathSlot } from '../../shared/dragonBreath';
import { duelBlockstopSec, duelHitstopSec } from './impactFeel';
import {
  canMobaStrikeHit,
  SKILL_BODY,
  skillStrikes,
  firstOnTheWay,
  isInMobaCone,
  mobaCameraMove,
  MOBA_AIM_ASSIST_HALF_ANGLE,
  pickMobaAutoFaceTarget,
  pickMobaSkillTarget,
  isAheadOf,
  type MobaAimCandidate,
} from './mobaAim';
import { Fighter, classifySkillMotionStyle, type FighterCallbacks, type ShipCombatStatusPill } from './Fighter';
import { YukaFighterAI } from './YukaFighterAI';
import { RapierDestructionWorld } from './PhysicsAndBVH';
import { LocalLoopbackNetworkAdapter, NET_ACTION_BITS } from './NetworkAdapter';
import { loadVrmAvatar, type LoadedVrmAvatar } from './VRMCharacterLoader';
import {
  loadModelManifest,
  loadNavalFlagship3D,
  loadPetCompanion3D,
  loadUniversalAnimeAvatar,
  prefetchMatchModels,
  prewarmFighterFormModels,
  resolveActiveSkinOutfitModelPath,
  resolveCanonicalFormKey,
  resolveManifestBaseEntryForForm,
  tryLoadFormModelOverride,
  type Gear5ShowcaseEmote,
  type LoadedNavalFlagship3D,
  type LoadedPetCompanion3D,
  type LoadedUniversalAvatar,
  type ModelManifestFile,
} from './UniversalAnimeModelLoader';
import { computePetActiveBonuses, getPetById } from '../../shared/petsCatalog';
import {
  ALL_SHIP_IDS,
  clampShipLevel,
  computeShipCombatBonuses,
  DEFAULT_STARTER_SHIP_ID,
  isValidShipId,
  MAX_SHIP_RAGE,
  SHIPS_CATALOG,
  SHIPS_WEAKEST_TO_STRONGEST,
  type ComputedShipCombatBonuses,
  type ShipCannonArchetype,
  type ShipId,
} from '../../shared/shipsCatalog';
import { computeSkinnedWorldBox, LUFFY_BASE_FBX_MODEL_PATH } from './LuffyFbxBaseLoader';
import {
  createInitialBattleItemInventoryState,
  getBattleItemByHotkey,
  getBattleItemById,
  type BattleItemId,
  type BattleItemInventoryState,
} from '../../shared/battleItemsCatalog';
import { getCharacterSpec, getCombosData, preloadRuntimeSpecs } from './specsLoader';
import { hasManifestModel } from './modelManifest';
import {
  DEFAULT_SETTINGS,
  fillKeys,
  getSettings,
  isKeyCaptureActive,
  isTouchScreen,
  KeyRemapper,
  subscribeSettings,
  updateSettings,
  type GameSettings,
} from './GameSettings';
import {
  FIGHTER_CATALOG,
  SKIN_CATALOG,
  type FighterId,
  type ScrollSlot,
} from '../../shared/economyCatalog';
import {
  MATCH_ROUND_DURATION_BY_MODE,
  MOBA_ITEM_MAP,
  MOBA_MAP_CONFIG,
  MOBA_PARALYSIS_LEVEL,
  MOBA_MAP_THEMES,
  MOBA_WALL_SPECS,
  RANKED_FAIR_PLAY_CAPS,
  type MobaMapThemeId,
} from '../../shared/combatConstants';
import {
  getMobaEarlyUnlockStatus,
  getMobaUnlockedFormTier,
  isPointInRiver,
  isPointInsideTeamBase,
  resolveBushIdAtPoint,
  selectMatchMvpUid,
} from '../../shared/mobaRules';
import { riftLine, type MatchReport } from '../../shared/matchReport';
import {
  MOBA_HERO_BODY_RADIUS,
  type MobaSolidObstacle,
  buildDefaultMobaStaticPropObstacles,
  mobaStartPoint,
  buildMobaObstacles,
  getMobaMonsterCollisionRadius,
  moveWithMobaCollision,
  resolveEnemyLockedTowerBarriers,
  resolveMobaCircleObstacles,
} from '../../shared/mobaCollision';
import { getAppLanguage, getLocalizedFightText, getLocalizedFormName, STAGE_LABELS_I18N, translate } from '../i18n';
import { formatCcLabel, getHeroMobaCcKit } from '../../shared/crowdControl';
import type { CustomSkillBinding } from '../../shared/customSkillsCatalog';
import type {
  BossRaidNetState,
  ClientWsPacket,
  MatchSlot,
  MobaEventNetPayload,
  MobaHeroBuffState,
  MobaHeroNetState,
  MobaMinionNetState,
  MobaMonsterNetState,
  MobaPingType,
  MobaSummonerSpellId,
  MobaSurrenderVoteState,
  MobaTowerNetState,
  OnlineQueueMode,
  RelayBattleNetState,
  RelayPendingTagRequest,
  RelayTeamMemberNetState,
  ServerWsPacket,
  TreasureRushNetState,
  UltimateCastNetPayload,
} from '../../shared/protocol';
import {
  AREA_CHANGE_COOLDOWN_SEC,
  AREA_CHANGE_CRASH_DAMAGE,
  InputBufferQueue,
  MAX_RAGE,
  PARTNER_ASSIST_COOLDOWN_SEC,
  STAGE_LABELS,
  TAG_SWITCH_COOLDOWN_SEC,
  assignSquadSlot,
  buildDefaultSquad,
  calculateHitOutcome,
  calculateRingOutPenalty,
  evaluateHakiClashWinner,
  getActiveFormSkills,
  getAwakenReadyState,
  getNextStageForAreaChange,
  getWeatherForRound,
  resolveAwakenButtonTier,
  resolveComboCancelSkill,
  resolveDirectionalSkillSlot,
  resolveNextComboMove,
  shouldTriggerAreaChange,
  setActiveArenaRadius,
} from './combatRules';
import type {
  AIDifficulty,
  BattleFactionId,
  BenchMemberHudState,
  CharacterId,
  CharacterSpec,
  CinematicCutInState,
  ConditionalSkillId,
  FighterHudState,
  FloatingTextEvent,
  GameMode,
  GamePhase,
  GraphicsQuality,
  HakiClashState,
  HudSnapshot,
  InputHistoryEntry,
  MatchBanner,
  MobaActiveBuffHud,
  MobaBattlefieldVisualSync,
  MobaBushHud,
  MobaHealthRelicHud,
  MobaHeroActorHud,
  MobaJungleMonsterHud,
  MobaJungleMonsterKind,
  MobaMinionDotHud,
  MobaMinionKind,
  MobaRiftHudSnapshot,
  MobaScoreboardStats,
  MobaTowerHud,
  MobaTowerTier,
  ObservationQteHud,
  RelayBattleHudState,
  SkillSlot,
  StageId,
  TacticalBattlefieldHudState,
  TacticalObjectiveNodeHud,
  TacticalStrongholdHud,
  TeamFormat,
  TrainingDummyMode,
  WeatherId,
} from './types';

const TACTICAL_ENDURANCE_HP_MULT = 1.38;

export interface FlagshipHudState {
  shipId: string;
  shipName: string;
  level: number;
  accentHex: string;
  secondaryHex: string;
  navalSupportName: string;
  roleBadgeVi: string;
  cannonName: string;
  shipRage: number;
  maxShipRage: number;
  canManualFire: boolean;
  barrageCount: number;
  triggered: boolean;
  competitiveCapped: boolean;
}

export interface ActiveNavalBarrageBanner {
  id: number;
  side: 'p1' | 'p2';
  shipId: string;
  shipName: string;
  level: number;
  cannonName: string;
  roleBadgeVi: string;
  accentHex: string;
  secondaryHex: string;
  expiresAt: number;
}

export type HudSnapshotWithShip = HudSnapshot & {
  flagshipHud?: FlagshipHudState | null;
  p2FlagshipHud?: FlagshipHudState | null;
  p1ShipStatusPills?: ShipCombatStatusPill[];
  p2ShipStatusPills?: ShipCombatStatusPill[];
  activeNavalBarrageBanner?: ActiveNavalBarrageBanner | null;
};

interface PendingNavalSalvo {
  side: 'p1' | 'p2';
  archetype: ShipCannonArchetype;
  salvoIndex: number;
  salvoCount: number;
  timeRemaining: number;
  perShellDirectPct: number;
  stunSec: number;
  enemyDefShredPct: number;
  dotTotalPct: number;
  dotDurationSec: number;
  effectDurationSec: number;
  accentHex: string;
  accentNum: number;
  secondaryNum: number;
}

const _moveP1 = new THREE.Vector3();
const _moveP2 = new THREE.Vector3();
const _zeroMove = new THREE.Vector3();
const _heroFrustum = new THREE.Frustum();
const _heroViewProj = new THREE.Matrix4();
const _heroSphere = new THREE.Sphere();
const _projVec = new THREE.Vector3();
const _screenFxProj = new THREE.Vector3();
const _screenFxFocus = new THREE.Vector3();
const _screenFxPt = { x: 0.5, y: 0.5 };
const _fwdVec = new THREE.Vector3();
const _rightVec = new THREE.Vector3();
const _defCenterVec = new THREE.Vector3();
const _sepVec = new THREE.Vector3();
const _toDefVec = new THREE.Vector3();
const _hitPosVec = new THREE.Vector3();
const _pullDirVec = new THREE.Vector3();
const _punchDirVec = new THREE.Vector3();
const _pushDirVec = new THREE.Vector3();
const _clashMidVec = new THREE.Vector3();
const _ringSplashVec = new THREE.Vector3();
const _safeDirVec = new THREE.Vector3();
const _dodgeDiffVec = new THREE.Vector3();
const _dodgeOriginVec = new THREE.Vector3();
const _dodgeConeVec = new THREE.Vector3();
const _camLookDirVec = new THREE.Vector3();
const _colossusLookVec = new THREE.Vector3();
const _scratchVecA = new THREE.Vector3();
const _scratchVecB = new THREE.Vector3();
const _scratchVecC = new THREE.Vector3();
const _flagshipBowFlashPos = new THREE.Vector3();
const _tacticalBasePos = new THREE.Vector3();
const _tacticalObjPos = new THREE.Vector3();
const _tacticalAiTargetPos = new THREE.Vector3();
const _mobaStartPos = new THREE.Vector3();
const _mobaEndPos = new THREE.Vector3();
const _mobaEffectPos = new THREE.Vector3();
const _mobaLaneMoveVec = new THREE.Vector3();
const _mobaLaneTargetPos = new THREE.Vector3();
const _spellAim = { x: 0, z: 0 };
const _steerAim = { x: 0, z: 0 };
const _mobaFxPos = new THREE.Vector3();
const _mobaBlowPos = new THREE.Vector3();
const _heroChest = new THREE.Vector3();
/** Per-map cinematic grade for the 3v3 rift (CSS on the canvas: free on the GPU compositor). */
const MOBA_THEME_GRADE: Record<string, { filter: string; vignette: string }> = {
  grandline_classic: { filter: 'saturate(1.16) contrast(1.07) brightness(0.98)', vignette: 'rgba(4,24,48,0.55)' },
  wano_onigashima: { filter: 'saturate(1.12) contrast(1.1) brightness(0.97)', vignette: 'rgba(40,6,28,0.6)' },
  marineford_bay: { filter: 'saturate(1.08) contrast(1.09) brightness(0.98)', vignette: 'rgba(6,18,40,0.55)' },
  dressrosa_colosseum: { filter: 'saturate(1.18) contrast(1.06) sepia(0.06)', vignette: 'rgba(48,20,4,0.55)' },
  egghead_future: { filter: 'saturate(1.2) contrast(1.08) hue-rotate(-4deg)', vignette: 'rgba(30,6,56,0.6)' },
  elbaf_yggdrasil: { filter: 'saturate(1.1) contrast(1.1) brightness(0.97)', vignette: 'rgba(8,30,18,0.58)' },
};
const _mobaCastFxPos = new THREE.Vector3();
const _mobaEnemyTargetVec = new THREE.Vector3();
const _mobaRemoteMoveDir = new THREE.Vector3();
const _mobaTrackPose: TrackPose = { x: 0, y: 0, z: 0, yaw: 0 };
const _mobaBarrierNoticePos = new THREE.Vector3();
const _studioColorTmp = new THREE.Color();
const EMPTY_MOBA_PINGS: Array<{
  id: string;
  senderName: string;
  team: 1 | 2;
  pingType: MobaPingType;
  x: number;
  z: number;
  remainingSec: number;
}> = [];
const EMPTY_MOBA_EVENTS: MobaEventNetPayload[] = [];

interface MobaRiftPlayerEntry {
  poseElapsed?: number;
  /** Which of two frames this hero is posed on when the frame rate needs help. */
  poseTurn: number;
  /** False while the hero is outside the picture; undefined until the first render. */
  inView?: boolean;
  uid: string;
  fighter: Fighter;
  slot: MatchSlot;
  team: 1 | 2;
  username: string;
  prevPos: THREE.Vector3;
  targetPos: THREE.Vector3;
  prevYaw: number;
  targetYaw: number;
  interpTimer: number;
  /** Snapshot history sampled at renderTime (adaptive interpolation, see network/netTiming.ts). */
  track: PoseTrack;
  /** Last rendered remote position, used to derive animation velocity. */
  hpBarSprite: THREE.Sprite;
  hpCanvas: HTMLCanvasElement;
  hpCtx: CanvasRenderingContext2D | null;
  hpTex: THREE.CanvasTexture;
  lastHpDrawn: number;
  lastMaxHpDrawn: number;
  lastLevelDrawn: number;
  lastAliveDrawn: boolean;
  lastTeamRelation: 'self' | 'ally' | 'enemy' | '';
  lastBuffKeyDrawn: string;
  lastRageDrawn: number;
  lastResourceKey?: number;
  lastShieldDrawn: number;
  prevAlive: boolean;
  deathFxUntil: number;
  prevInBush: boolean;
  lastCcKey: string;
  /** Milliseconds left of the flight this hero is in, 0 on the ground. */
  airMs?: number;
  riverStepTimer: number;
  loadedAvatar: LoadedUniversalAvatar | null;
  loadedFormKey: string;
  loadingFormKey: string;
  lastRemoteState: string;
  lastRemoteActionAtMs: number;
  blueBuffGroup: THREE.Group;
  redBuffGroup: THREE.Group;
}

type MobaLaneId = 'top' | 'mid' | 'bot';

interface MobaTowerInternal {
  id: string;
  team: 1 | 2;
  tier: MobaTowerTier;
  label: string;
  x: number;
  z: number;
  hp: number;
  maxHp: number;
  attackRange: number;
  alive: boolean;
  underAttackTimer: number;
  targetingHero: boolean;
  fireCooldown: number;
  fireFlash: number;
  targetPos: { x: number; y: number; z: number } | null;
  heroAggroTimer: number;
  consecutiveHeroHits: number;
}

interface MobaBushInternal {
  id: string;
  x: number;
  z: number;
  radius: number;
  p1Inside: boolean;
  p2Inside: boolean;
}

interface MobaMinionInternal {
  id: number;
  team: 1 | 2;
  faction: BattleFactionId;
  kind: MobaMinionKind;
  lane: MobaLaneId;
  x: number;
  z: number;
  yaw: number;
  hp: number;
  maxHp: number;
  atk: number;
  attackRange: number;
  attackCooldown: number;
  attackAnimTimer: number;
  waypointIndex: number;
  hitCooldownP1: number;
  hitCooldownP2: number;
}

interface MobaMonsterInternal {
  id: string;
  kind: MobaJungleMonsterKind;
  name: string;
  homeX: number;
  homeZ: number;
  x: number;
  z: number;
  yaw: number;
  hp: number;
  maxHp: number;
  atk: number;
  alive: boolean;
  respawnSec: number;
  respawnIntervalSec: number;
  evolved15Min: boolean;
  inCombat: boolean;
  aggroFighter: Fighter | null;
  attackCooldown: number;
  hitCooldownP1: number;
  hitCooldownP2: number;
}

interface MobaHealthRelicInternal {
  id: string;
  x: number;
  z: number;
  available: boolean;
  respawnSec: number;
}

interface MobaVanguardBeastInternal {
  id: number;
  team: 1 | 2;
  x: number;
  z: number;
  yaw: number;
  hp: number;
  maxHp: number;
  atk: number;
  isSupreme: boolean;
  waypointIndex: number;
  attackCooldown: number;
  hitCooldownP1: number;
  hitCooldownP2: number;
}

interface MobaHeroLaneMeta {
  slotKey: string;
  team: 1 | 2;
  lane: MobaLaneId;
  level: number;
  xp: number;
  respawnSec: number;
  aiAttackCooldown: number;
  hitCooldownP1: number;
  hitCooldownP2: number;
  inBush: boolean;
}

interface MobaBattlefieldInternalState {
  active: boolean;
  team1Faction: BattleFactionId;
  team2Faction: BattleFactionId;
  towers: MobaTowerInternal[];
  bushes: MobaBushInternal[];
  minions: MobaMinionInternal[];
  monsters: MobaMonsterInternal[];
  healthRelics: MobaHealthRelicInternal[];
  vanguardBeasts: MobaVanguardBeastInternal[];
  team1Buffs: MobaActiveBuffHud[];
  team2Buffs: MobaActiveBuffHud[];
  kingKongEvolved15Min: boolean;
  nextMinionId: number;
  nextVanguardId: number;
  waveIndex: number;
  waveCountdownSec: number;
  p1InBush: boolean;
  p2InBush: boolean;
  p1AmbushReady: boolean;
  p2AmbushReady: boolean;
  p1AmbushGraceTimer: number;
  p2AmbushGraceTimer: number;
  p1LastAttackedAt: number;
  p2LastAttackedAt: number;
  p1UnderEnemyTowerAggro: boolean;
  p2UnderEnemyTowerAggro: boolean;
  p1MinionKills: number;
  p1TacticalGold: number;
  p1TowerHitCooldown: number;
  p2TowerHitCooldown: number;
  aiLaneChoice: MobaLaneId;
}

interface TacticalStrongholdInternal {
  team: 1 | 2;
  hp: number;
  maxHp: number;
  x: number;
  z: number;
  underAttackTimer: number;
  turretCooldown: number;
  turretFireFlash: number;
  turretActive: boolean;
}

interface TacticalObjectiveInternal {
  id: 'A' | 'B' | 'C';
  label: string;
  buffShort: string;
  x: number;
  z: number;
  ownerTeam: 0 | 1 | 2;
  capturingTeam: 0 | 1 | 2;
  capturePct: number;
  contested: boolean;
}

interface TacticalBattlefieldInternalState {
  active: boolean;
  modeLabel: string;
  arenaRadius: number;
  team1Base: TacticalStrongholdInternal;
  team2Base: TacticalStrongholdInternal;
  objectives: [TacticalObjectiveInternal, TacticalObjectiveInternal, TacticalObjectiveInternal];
  team1Score: number;
  team2Score: number;
  maxScore: number;
  team1InFountain: boolean;
  team2InFountain: boolean;
  dominationTeam: 0 | 1 | 2;
  dominationArtilleryTimer: number;
  p1BaseHitCooldown: number;
  p2BaseHitCooldown: number;
  p1FountainVfxCooldown: number;
  p2FountainVfxCooldown: number;
  p1LastDamagedAt: number;
  p2LastDamagedAt: number;
  p1CounterBuffTimer: number;
  p1DodgeBoostTimer: number;
  aiSiegeAttackCooldown: number;
  skillMetrics: {
    perfectGuards: number;
    observationDodges: number;
    objectiveCaptures: number;
    siegeDamage: number;
    tacticalGrade: 'B' | 'A' | 'S' | 'SS' | 'SSS';
  };
}

function quantize2(v: number): number {
  return Math.round(v * 100) / 100;
}

function wrapAngleDelta(diff: number): number {
  let d = diff;
  while (d > Math.PI) d -= Math.PI * 2;
  while (d < -Math.PI) d += Math.PI * 2;
  return d;
}

function hasSavedUserSettings(): boolean {
  try {
    return typeof window !== 'undefined' && Boolean(window.localStorage?.getItem('gld3d_settings_v1'));
  } catch {
    return false;
  }
}

type FighterLoadoutTarget = Fighter & {
  setEquippedRunes: (
    runeIds?: readonly (string | null)[] | null,
    runeLevels?: Record<string, number>,
    unlockedRings?: number
  ) => void;
  setEquippedScrolls?: (map: Partial<Record<ScrollSlot, string>>) => void;
  setEquippedCustomSkills?: (bindings?: readonly CustomSkillBinding[] | null) => void;
  setEquippedFormSkills?: (map?: Record<string, CustomSkillBinding[]>) => void;
  setEquippedComboTechs?: (techIds?: readonly string[] | null) => void;
};

interface ObservationQteInternal extends ObservationQteHud {
  casterSlot: 1 | 2;
  holdingDragKey: boolean;
  lockedNotice?: boolean;
  createdAtMs?: number;
}

function detectSoftwareGl(): boolean {
  try {
    const canvas = document.createElement('canvas');
    const gl = canvas.getContext('webgl2');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param));
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
}

const STUDIO_FRONT_YAW = 0.18;
const STUDIO_INITIAL_PAUSE_SEC = 3.0;

// Rigged Blender/Bandai GLBs whose bind pose already faces +Z (0 rad), but whose idle arm
// poses trigger a false +90° or -180° posedYaw snap inside UniversalAnimeModelLoader.
const BIND_FRONT_Z_GLB_FILES: ReadonlySet<string> = new Set([
  'luffy_post_ts.glb',
  'luffy_gear2.glb',
  'luffy_gear3.glb',
  'luffy_egghead_astro.glb',
  'luffy_elbaf_viking.glb',
  'luffy_lucy_gladiator.glb',
  'luffy_onigashima_cape.glb',
  'luffy_punk_hazard_coat.glb',
  'luffy_sabaody_return.glb',
  'luffy_wano_yukata.glb',
  'luffy_whole_cake_mafia.glb',
  'aokiji_frost.glb',
  'kizaru_light.glb',
  'whitebeard_quake.glb',
  'loki_golden_jotun.glb',
]);

/** A hero's name for a floating callout: without the "(before the time skip ...)" part. */
const calloutName = (name: string) => name.replace(/\s*\([^)]*\)/g, '').toUpperCase();

export class GameEngine {
  private container: HTMLElement;
  private onHudUpdate: (snapshot: HudSnapshot) => void;
  private isSoftwareGl: boolean;
  private renderer!: THREE.WebGLRenderer;
  private aimView!: UltimateView;
  private readonly spellAim = new SpellAim();
  private aimOwner?: Fighter;
  /** The open aim is for the ground of the joint ultimate, not for the own R. */
  private unionAim = false;
  private unionAimSpec?: ReturnType<typeof unionSpec>;
  private unionAimShown = false;
  private unionLook: { x: number; z: number } | null = null;
  private readonly unionStage = new UnionStage(((engine: GameEngine) => ({
    get vfx() { return engine.vfx; }, get sound() { return engine.sound; }, get camera() { return engine.cameraRig; },
    me: () => engine.p1.position, look: (at) => { engine.unionLook = at; engine.cameraRig.mobaWide = at?.back ?? 0; },
  }))(this));
  private aimForm = '';
  private ultimatePendingUntil = 0;
  private readonly lastUltimateStart = new WeakMap<Fighter,number>();
  private composer: EffectComposer | null = null;
  private bloomEffect: BloomEffect | null = null;
  private chromaticEffect: ChromaticAberrationEffect | null = null;
  private chromaticPass: EffectPass | null = null;
  private chromaticState = { amount: 0 };
  private chromaTween: gsap.core.Tween | null = null;
  private scene!: THREE.Scene;
  private sunLight!: THREE.DirectionalLight;
  private hemiLight!: THREE.HemisphereLight;
  private rimLight!: THREE.DirectionalLight;
  private cameraRig!: CameraRig;
  private assetManager = new AssetManager();
  private sound = new SoundManager();
  private arena!: Arena;
  private rapierWorld = new RapierDestructionWorld(ARENA_RADIUS);
  private rapierInitStarted = false;
  private rapierBootTimer: number | null = null;
  private prewarmTimer: number | null = null;
  private vfx!: VFXManager;
  private combatText3D: CombatText3DEngine | null = null;
  /** The 5v5 entry screen: both teams as soon as they are known, then every hero whose model is in. */
  public onMobaEntry?: ((entry: RiftEntry) => void) | null;
  public onMobaEntryReady?: ((uid: string) => void) | null;
  private mobaEntryWaits = new Set<string>();
  private mobaEntrySkipped = false;
  public skipMobaEntry(): void {
    this.mobaEntrySkipped = true;
  }

  private pointerMovedAt = 0;
  /** R pressed a moment too early for its next part: kept for a while. */
  private stepWanted?: { f: Fighter; until: number };
  /** Further presses of the R where no server plays along. */
  private readonly steps = new DuelStepHost({
    bounds: () => getActiveArenaRadius() - 1.2,
    foes: (f) => this.duelFoes(f),
    burn: (f, foe, share) => this.burnInZone(f, foe, share),
    heal: (f, amount) => {
      const got = Math.min(amount, f.maxHp - f.hp);
      if (got <= 0 || f.hp <= 0) return;
      f.hp += got;
      this.spawnFloatingText(f.position, '+' + got, '#76ffb6', 0.9);
    },
    cut: (f) => this.cutBeam(f),
  });
  private readonly stepMarked: StepBody[] = [];
  private steerSentAt = 0;
  private recentWords: { text: string; x: number; z: number; at: number }[] = [];
  /** Damage and gold numbers, drawn over the finished picture. */
  private hitNumbers: HitNumbers | null = null;
  private readonly watched: Seen[] = [];
  /** Until then the player's hits count as wrapped in Haki (the match itself does not know the look of a move). */
  private mobaHakiStrikeUntilMs = 0;
  private projectiles!: ProjectileManager;
  private ai = new YukaFighterAI();
  public readonly network = new LocalLoopbackNetworkAdapter();

  private p1!: Fighter;
  private p2!: Fighter;
  private p1CharId: CharacterId = 'luffy';
  private p2CharId: CharacterId = 'kaido';
  private p1SquadIds: [CharacterId, CharacterId, CharacterId] = buildDefaultSquad('luffy', 1);
  private p2SquadIds: [CharacterId, CharacterId, CharacterId] = buildDefaultSquad('kaido', 2);
  private p1Squad: Fighter[] = [];
  private p2Squad: Fighter[] = [];
  private p1ActiveIdx = 0;
  private p2ActiveIdx = 0;
  private p1SwitchCd = 0;
  private p2SwitchCd = 0;
  private p1AssistCd = 0;
  private p2AssistCd = 0;
  private p1Assist: { fighter: Fighter; timer: number } | null = null;
  private p2Assist: { fighter: Fighter; timer: number } | null = null;
  private tripleTeamUltVisual: {
    teamSlot: 1 | 2;
    lead: Fighter;
    flankers: Fighter[];
    target: Fighter;
    isTriple: boolean;
    elapsed: number;
    duration: number;
    timer: number;
    totalDamage: number;
    stagedTicksDone: number;
    finisherApplied: boolean;
    /** The ground that was chosen, and whether the opponent is held on it. */
    cast: UltimateCast;
    caught: boolean;
    impactPos: THREE.Vector3;
  } | null = null;
  private squadBenchAvatars = new Map<Fighter, LoadedUniversalAvatar>();
  private squadBenchLoadEpoch = 0;
  // Hot GPU-ready LRU cache for HeroShowcase / Wardrobe outfit & form previews (0ms instant switch back!)
  private showcaseAvatarLruCache = new Map<string, LoadedUniversalAvatar>();
  private static readonly MAX_SHOWCASE_AVATAR_LRU = 16;
  private showcaseFighterPool = new Map<string, Fighter>();
  private static readonly MAX_SHOWCASE_FIGHTER_POOL = 16;
  private customP1Vrm: LoadedVrmAvatar | null = null;
  private customP1UniversalAvatar: LoadedUniversalAvatar | null = null;
  private customP1UniversalOwner: Fighter | null = null;
  private customP1UniversalCharId: CharacterId | null = null;
  private customP1ManualUpload = false;
  private customP2UniversalAvatar: LoadedUniversalAvatar | null = null;
  private customP2UniversalOwner: Fighter | null = null;
  private customP2UniversalCharId: CharacterId | null = null;
  private p1ModelReqVersion = 0;
  private p2ModelReqVersion = 0;
  private p1ModelAbort: AbortController | null = null;
  private pendingModelRefreshMask = 0;
  private deferredModelRefreshMask = 0;
  private modelRefreshQueued = false;
  private pendingModelRefreshResolvers: Array<() => void> = [];
  private slotModelInFlight: Record<1 | 2, boolean> = { 1: false, 2: false };
  private slotModelRetryTimers: Record<1 | 2, number | null> = { 1: null, 2: null };
  private slotModelRetryMeta: Record<1 | 2, { key: string; count: number }> = {
    1: { key: '', count: 0 },
    2: { key: '', count: 0 },
  };
  private modelWatchdogAccumSec = 0;
  private p1LoadoutMap = new Map<
    CharacterId,
    {
      skinId: string;
      maxUnlockedFormTier: number;
      skill1VariantId: string;
      skill2VariantId: string;
      equippedRuneIds?: (string | null)[];
      runeLevels?: Record<string, number>;
      unlockedRuneRings?: number;
      equippedScrollIds?: Partial<Record<ScrollSlot, string>>;
      equippedCustomSkills?: CustomSkillBinding[];
      equippedFormSkills?: Record<string, CustomSkillBinding[]>;
      equippedComboTechs?: string[];
      masteryLevel?: number;
    }
  >();
  private p1MasteryLevels = new Map<CharacterId, number>();
  private equippedPetId: string | null = null;
  private equippedPetLevel = 1;
  private activePet3D: LoadedPetCompanion3D | null = null;
  private petLoadSeq = 0;
  private petRegenAccumSec = 0;
  private equippedShipId: string | null = DEFAULT_STARTER_SHIP_ID;
  private equippedShipLevel = 1;
  private p1TeamVotedShip: { shipId: ShipId; level: number } | null = null;
  private p2OverrideShip: { shipId: ShipId; level: number } | null = null;
  private activeFlagship3D: LoadedNavalFlagship3D | null = null;
  private flagshipLoadSeq = 0;
  private requestedFlagshipId: ShipId | null = null;
  private p1ShipRage = 25;
  private p2ShipRage = 25;
  private p1BarrageCount = 0;
  private p2BarrageCount = 0;
  private p1CrisisShipBoosted = false;
  private p2CrisisShipBoosted = false;
  private pendingNavalSalvos: PendingNavalSalvo[] = [];
  private activeNavalBarrageBanner: ActiveNavalBarrageBanner | null = null;
  private nextNavalBannerId = 1;
  private navalSupportTriggeredThisRound = false;
  private smoothedColossusExcess = 0;
  private battleItemState: BattleItemInventoryState = createInitialBattleItemInventoryState();
  private tacticalShopOpen = false;
  private tacticalShopCountdown: number | null = null;

  private onlineMode: OnlineQueueMode | null = null;
  private activeSpecialMode: SpecialModeLaunchDetail | null = null;
  private onlineLocalTeam: 1 | 2 = 1;
  private onlineLocalUid = '';
  private onlineLocalSlot: MatchSlot = 1;
  private isOnlineHumanOpponent = false;
  private lastRemoteUltCastAtMs = 0;
  private p2UltPreCastHp: number | null = null;
  private p2UltCastsThisRound = 0;
  private hasAdvancedObservationHaki = false;
  private suppressOnlineUltEmit = false;
  private bossRaidHud: BossRaidNetState | null = null;
  private treasureRushHud: TreasureRushNetState | null = null;
  public onRelayAction:
    | ((
        pkt: Extract<
          ClientWsPacket,
          {
            type:
              | 'relay_tag_request'
              | 'relay_tag_accept'
              | 'relay_tag_decline'
              | 'relay_solo_switch';
          }
        >
      ) => void)
    | null = null;
  private onlineRelayState: RelayBattleNetState | null = null;
  private onlineRelayLocalIdx: 0 | 1 | 2 = 0;
  private onlineRelayLastSwapNoticeAtMs = 0;
  private onlineRelayWasLocalActive = true;
  private onlineRelayBotMatch = false;
  private localRelayBotMode: 'none' | 'solo_3v3_bot' | 'team_relay_bot' = 'none';
  private rankedWarmupWeakBot = false;
  private localRelayMembers: RelayTeamMemberNetState[] = [];
  private localRelayPendingReqs: RelayPendingTagRequest[] = [];
  private localRelaySwapCooldownSec = 0;
  private localRelayBotAcceptTimer = 0;
  private localRelayBotWantInCooldown = 0;
  private localRelayTeam1ActiveIdx = 0;
  private localRelayTeam2ActiveIdx = 0;
  private remoteAllyNetState = {
    active: false,
    hasSnapshot: false,
    lastReceivedAtMs: 0,
    targetPos: new THREE.Vector3(),
    velocity: new THREE.Vector3(),
    targetYaw: 0,
    state: 'idle',
  };
  private teammateAi = new YukaFighterAI();
  private readonly p1AiTacticalHooks = {
    onTriggerAwakenButton: (): boolean => this.triggerAwakenButton(1),
    onTriggerAerialChase: (): boolean => this.tryHighSpeedChase(1),
    hasIncomingProjectileNearby: (): boolean => false,
  };
  private matchStartedAtMs = 0;
  private matchSettledEmitted = false;
  private mediaRecorder: MediaRecorder | null = null;
  private recordedChunks: Blob[] = [];
  private isRecordingVideo = false;
  public onWebglContextLostChange?: (lost: boolean) => void;
  public onMatchCompleted?: (summary: {
    winnerSlot: 1 | 2;
    p1Damage: number;
    p1MaxCombo: number;
    durationSec: number;
    onlineMode: OnlineQueueMode | null;
  }) => void;
  public onLocalCombatSync?: (payload: {
    x: number;
    y: number;
    z: number;
    facingYaw: number;
    state: string;
    formIndex: number;
    skillEnergy: number;
    rage: number;
    attackEvent?: {
      targetUid?: string;
      skillId?: string;
      damage: number;
      comboCount: number;
      moveName: string;
      ultimateCast?: UltimateCastNetPayload;
      ultimateDodged?: boolean;
    };
    ultimateCast?: UltimateCastNetPayload;
    ultimateDodged?: boolean;
  }) => void;
  private onlineSyncAcc = 0;
  private onlineHeartbeatAcc = 0;
  private lastSentCombatSync: {
    x: number;
    y: number;
    z: number;
    facingYaw: number;
    state: string;
    formIndex: number;
    skillEnergy: number;
    rage: number;
  } | null = null;
  private remoteOppNetState = {
    active: false,
    hasSnapshot: false,
    lastReceivedAtMs: 0,
    targetPos: new THREE.Vector3(),
    velocity: new THREE.Vector3(),
    targetYaw: 0,
    state: 'idle',
  };
  private onlinePrimaryOppUid = '';
  private onlineExtraEpoch = 0;
  private lastRemoteOppActionAtMs = 0;
  private lastRemoteOppActionState = 'idle';
  private onlineExtraFighters = new Map<
    string,
    {
      uid: string;
      team: 1 | 2;
      slot: MatchSlot;
      username: string;
      fighter: Fighter;
      net: {
        active: boolean;
        hasSnapshot: boolean;
        lastReceivedAtMs: number;
        targetPos: THREE.Vector3;
        velocity: THREE.Vector3;
        targetYaw: number;
        state: string;
      };
      lastActionAtMs: number;
      lastActionState: string;
      hpBarSprite: THREE.Sprite;
      hpCanvas: HTMLCanvasElement;
      hpCtx: CanvasRenderingContext2D | null;
      hpTex: THREE.CanvasTexture;
      lastHpDrawn: number;
      lastMaxHpDrawn: number;
      loadedAvatar: LoadedUniversalAvatar | null;
      loadedFormKey: string;
    }
  >();

  private phase: GamePhase = 'title';
  private mode: GameMode = '1p_ai';
  private teamFormat: TeamFormat = '3v3';
  private difficulty: AIDifficulty = 'warlord';
  private stage: StageId = 'onigashima';
  private areaChangeCooldown = 0;
  private weather: WeatherId = 'sunset';
  private weatherManualOverride = false;
  private graphicsQuality: GraphicsQuality = 'medium';
  private useGpuPipeline = false;
  private composerBloomIntensity = 0.30;
  private adaptiveTier: 0 | 1 | 2 | 3 = 0;
  /** Resolution steps taken because the GPU (not the CPU) could not keep up. */
  private pixelTier: 0 | 1 | 2 | 3 = 0;
  private emaFrameMs = 16.67;
  private emaWorkMs = 8.0;
  private governorOverBudgetSec = 0;
  private governorUnderBudgetSec = 0;
  private governorWarmupSec = 2.0;
  private governorRecoverPenaltySec = 0;
  private lastGovernorStepDownAtMs = 0;
  private appliedPixelRatio = 0;
  private appliedShadowSize = 0;
  private appliedShadowsEnabled: boolean | null = null;
  private shadowFrameCounter = 0;
  private forceShadowUpdate = true;
  private backgroundThrottled = false;
  private smoothedFps = 60;
  private statsGl: Stats | null = null;
  private statsGlInitFailed = false;
  private showFpsOverlay = false;
  // F4 perf overlay (default off): ring buffer of frame deltas, DOM text updated at ~4 Hz.
  private perfOverlayEl: HTMLDivElement | null = null;
  private perfFrameMs = new Float32Array(240);
  private perfSortScratch = new Float32Array(240);
  private perfFrameIdx = 0;
  private perfFrameCount = 0;
  private perfOverlayNextMs = 0;
  private perfDrawCalls = 0;
  private perfTriangles = 0;
  private trainingDummyMode: TrainingDummyMode = 'stand';
  private trainingInfiniteCooldowns = true;
  private showcaseFocus: 1 | 2 = 1;

  private roundNumber = 1;
  private roundTimer = 0;
  private roundTransitionTimer = 0;
  private winnerSlot: 1 | 2 | null = null;

  private hitstopTimer = 0;
  private slowMoTimer = 0;
  private impactFrameMode: 'none' | 'invert' | 'bw' = 'none';
  private impactFrameTimer = 0;
  private castSequence = 0;
  private cinematic: CinematicCutInState | null = null;
  private observationQte: ObservationQteInternal | null = null;
  /** Where on the screen (0..1) the last heavy blow landed; the colour split spreads from there. */
  private blowOnScreen: { x: number; y: number } | null = null;
  private blowOnScreenTimer = 0;

  // 3D Hero Inspection Studio state
  private inspectionStudio = false;
  private studioGroup: THREE.Group | null = null;
  private studioBgTexture: THREE.CanvasTexture | null = null;
  private studioRingMat: THREE.MeshBasicMaterial | null = null;
  private studioRimLight: THREE.DirectionalLight | null = null;
  private savedStudioSceneState: {
    background: THREE.Scene['background'];
    fog: THREE.Scene['fog'];
    arenaVisible: boolean;
    sunIntensity: number;
    hemiIntensity: number;
    rimIntensity: number;
  } | null = null;
  private studioYaw = STUDIO_FRONT_YAW;
  private studioAutoSpinPauseTimer = STUDIO_INITIAL_PAUSE_SEC;
  private studioSnapCameraNextFrame = false;
  private studioBoundsCache: ({ key: string } & InspectionStudioBounds) | null = null;
  private showcasePreviewTimers: number[] = [];
  private gear5ShowcaseEmote: Gear5ShowcaseEmote = 'auto';
  private studioWheelCloudTimer = 0;

  private hakiClash: HakiClashState = {
    active: false,
    timeLeft: 0,
    maxTime: 2.5,
    p1Score: 0,
    p2Score: 0,
    balance: 0,
  };
  private hakiClashElapsedSec = 0;
  private tacticalBattlefield: TacticalBattlefieldInternalState =
    this.createEmptyTacticalBattlefield();
  private team1Faction: BattleFactionId = 'pirate';
  private mobaBattlefield: MobaBattlefieldInternalState =
    this.createEmptyMobaBattlefield();
  private mobaStats: MobaScoreboardStats = {
    p1Kills: 0,
    p1Deaths: 0,
    p1Assists: 0,
    p2Kills: 0,
    p2Deaths: 0,
    p2Assists: 0,
    p1Streak: 0,
    p1TowersDestroyed: 0,
    p2TowersDestroyed: 0,
  };
  private p1RespawnTimer = 0;
  private p2RespawnTimer = 0;
  private benchRespawnTimers = new Map<Fighter, number>();
  private mobaHeroMeta = new Map<Fighter, MobaHeroLaneMeta>();
  private mobaCameraPeekTarget: { x: number; z: number } | null = null;
  private autoFaceEnemyInRange = true;
  private p1RecentAssistWindowSec = 0;
  private p2RecentAssistWindowSec = 0;
  private lastP1HitEnemyAt = -99;
  private lastP2HitEnemyAt = -99;

  // Authoritative 3v3 Grand Line Rift MOBA (`RANKED_3V3`) state
  public onMobaAction?: (
    pkt: Extract<
      ClientWsPacket,
      {
        type:
          | 'moba_ping'
          | 'moba_recall'
          | 'moba_shop_buy'
          | 'moba_surrender_vote'
          | 'moba_step'
          | 'moba_cast_ultimate' | 'moba_union'
          | 'moba_steer' | 'moba_breath' | 'moba_sky_rain'
          | 'moba_attack_entity'
          | 'moba_cast_summoner'
          | 'moba_recast'
          | 'moba_select_summoner'
          | 'moba_awaken_unlock'
          | 'moba_form_style';
      }
    >
  ) => void;
  private mobaArena: MobaArena | null = null;
  /** Freezes static 3v3 scenery matrices (auto-unfreezes anything that moves). */
  private readonly mobaMatrixFreezer = new StaticTransformFreezer();
  private mobaFreezeAtMs = 0;
  private mobaFrozen = false;
  private mobaStructures: MobaStructures | null = null;
  private mobaUnits: MobaUnits | null = null;
  private mobaFog: FogOfWar | null = null;
  private mobaStealthVisuals: StealthVisualController | null = null;
  private readonly mobaAllyStealthBuf: Array<{ uid: string; x: number; y: number; z: number; headOffsetY: number; inBush: boolean; revealed: boolean }> = [];
  private mobaFighters: Map<string, Fighter> = new Map();
  private mobaFighterMeta: Map<string, MobaRiftPlayerEntry> = new Map();
  /** Next visual pulse for each hero currently channeling recall. */
  private readonly mobaRecallFxNextAtMs = new Map<string, number>();
  /** Last seen combat state per 3v3 fighter, to fire cast-onset FX on skill / ultimate start. */
  private readonly mobaCastFxState = new WeakMap<Fighter, string>();
  private mobaGradeOverlay: HTMLDivElement | null = null;
  private mobaRiftActive = false;
  private mobaMounting = false;
  private mobaLastRemoteHitSfxMs = 0;
  private mobaLastLocalHeroHitMs = 0;
  private mobaOwnLastSnapMs = 0;
  private mobaOwnLastSnapX = 0;
  private mobaOwnLastSnapZ = 0;
  private readonly mobaOwnReconcile = { dx: 0, dz: 0, snap: false };
  /** Optimistic local hits awaiting server confirmation: targetUid -> time (ms). */
  private mobaLocalHitAtMs = new Map<string, number>();
  private readonly mobaHitFxLastMs = new Map<string, number>();
  private mobaMapTheme: MobaMapThemeId = 'grandline_classic';
  private mobaAllowRemoteShop = false;
  private mobaMatchEpoch = 0;
  private mobaRoomCode = '';
  private mobaLocalUid = '';
  private mobaElapsedSec = 0;
  private mobaTeam1Kills = 0;
  private mobaTeam2Kills = 0;
  private lostEnemies: NonNullable<MobaRiftHudSnapshot['lostEnemies']> = [];
  private mobaHeroes: MobaHeroNetState[] = [];
  private mobaHeroByUid = new Map<string, MobaHeroNetState>();
  private mobaTowers: MobaTowerNetState[] = [];
  private readonly minionWorld: MinionSurroundings = { localTeam: 1, x: 0, z: 0, heroes: [], towers: [] };
  private mobaClientObstaclesKey = '';
  private mobaClientObstacles: MobaSolidObstacle[] = [];
  private lastMobaBarrierNoticeAtMs = 0;
  private mobaMinions: MobaMinionNetState[] = [];
  private mobaMonsters: MobaMonsterNetState[] = [];
  private mobaSurrender: MobaSurrenderVoteState | null = null;
  private mobaPings: Array<{
    id: string;
    senderName: string;
    team: 1 | 2;
    pingType: MobaPingType;
    x: number;
    z: number;
    remainingSec: number;
  }> = [];
  private mobaRecentEvents: MobaEventNetPayload[] = [];
  private mobaNextPingId = 1;
  private mobaLastTowerShieldWarnAtMs = 0;
  private mobaMonsterCcKeys: Map<string, string> = new Map();
  private mobaMinionCcLastFxMs = 0;
  private mobaHeroPositionsBuf: Array<{ x: number; z: number }> = [];
  private mobaMoveJoystick = { dx: 0, dz: 0 };
  /** Last movement direction of the local MOBA hero (world XZ); attacks follow it when standing still. */
  private mobaAimDir = { x: 0, z: 1, valid: false };
  /** When a movement key was last held in the 5v5. */
  private mobaRanAt = -Infinity;
  /** When that run began: a key only tapped (W before Q) is no run. */
  private mobaRunSince = -Infinity;
  private readonly mobaAimPoint = new THREE.Vector3();
  private readonly mobaMeetPoint = new THREE.Vector3();
  private mobaOrbitDragging = false;
  private mobaOrbitDraggedDist = 0;
  private mobaOrbitLastX = 0;
  private mobaOrbitLastY = 0;
  private pendingMobaRightClick: string | null = null;
  private canceledMobaRightDrag = false;
  private readonly mouseChains = new MouseChains();
  private readonly skillChains = new SkillChains();
  private consumedCustomMouseButtons = new Set<'MouseLeft' | 'MouseRight'>();
  private activeMouseGuards = new Set<'MouseLeft' | 'MouseRight'>();
  private mobaPinchLastDist = 0;
  private savedMobaArenaVisible: boolean | null = null;
  private savedMobaSceneBg: THREE.Scene['background'] | null = null;
  private savedMobaSceneFog: THREE.Scene['fog'] | null = null;
  private localMobaDemoSim: MobaMatchSimulation | null = null;
  private localTeamChat: LocalTeamChat | null = null;
  private localMobaDemoBotUids: string[] = [];
  private localMobaDemoSnapAcc = 0;
  private localMobaDemoSimAcc = 0;
  private localMobaDemoSnapCount = 0;
  private localMobaDemoUsername = 'Thuyền Trưởng';

  private floatingTexts: FloatingTextEvent[] = [];
  private castShaders: THREE.Group | null = null;
  private duelEffectsRun = 0;
  /** 5v5 only: joins effect meshes into instanced draws. */
  private effectBatcher: EffectBatcher | null = null;
  private heroGhost: HeroGhost | null = null;
  private nextTextId = 1;
  private banner: MatchBanner | null = null;
  private bannerTimer = 0;
  private nextBannerId = 1;
  private inputHistory: InputHistoryEntry[] = [];
  private nextHistoryId = 1;

  // Input state (continuous held vs buffered edge-triggers)
  private heldKeys = new Set<string>();
  private lastKeyTimeMap = new Map<string, number>();
  private keyRemapper = new KeyRemapper();
  private unsubscribeSettings: (() => void) | null = null;
  private screenFlashesEnabled = true;
  private damageNumbersEnabled = true;
  private kenbunshokuPromptEnabled = true;
  private p1Buffer: InputBufferQueue;
  private p2Buffer: InputBufferQueue;
  private p1HeavyHold = 0;
  private p1LightChargeHold = 0;
  private p1LightChargeReadyAnnounced = false;
  private p1LightChargeFxTimer = 0;
  private p2HeavyHold = 0;
  private p1AwakenHold = 0;
  private p1AwakenDeTransformed = false;

  // Loop management (separate rAF vs timeout handles + zero-GC bound callbacks)
  private rafId = 0;
  private timeoutId = 0;
  private loopWatchdogId = 0;
  private lastTickWallMs = 0;
  private webglContextLost = false;
  private disposed = false;
  private lastTime = 0;
  private lastInputConsumeMs = 0;
  private elapsed = 0;
  private hudEmitAcc = 0;
  private resizeObserver: ResizeObserver | null = null;

  private readonly boundTick = (): void => {
    this.rafId = 0;
    this.timeoutId = 0;
    this.tick();
  };

  private readonly resolveProjectileTarget = (ownerSlot: 1 | 2): THREE.Vector3 =>
    ownerSlot === 1 ? this.p2.position : this.p1.position;

  private readonly resolveStudioProjectileTarget = (): THREE.Vector3 =>
    _projVec.set(Math.sin(this.studioYaw) * 6, 1.2, Math.cos(this.studioYaw) * 6);

  private readonly aiTacticalHooks = {
    onTriggerAwakenButton: (): boolean => this.triggerAwakenButton(2),
    onTriggerAssist: (): boolean => this.tryCallAssist(2),
    onTriggerSwitch: (): boolean => this.tryTagSwitch(2, 1),
    onTriggerAerialChase: (): boolean => this.tryHighSpeedChase(2),
    hasIncomingProjectileNearby: (): boolean => this.hasIncomingP1ProjectileNearP2(),
  };

  private hasIncomingP1ProjectileNearP2(): boolean {
    const list = this.projectiles.projectiles;
    const p2Pos = this.p2.position;
    const maxDistSq = 9.5 * 9.5;
    for (let i = 0; i < list.length; i++) {
      const proj = list[i];
      if (proj.ownerSlot === 1 && proj.position.distanceToSquared(p2Pos) < maxDistSq) {
        return true;
      }
    }
    return false;
  }

  constructor(container: HTMLElement, onHudUpdate: (snapshot: HudSnapshot) => void) {
    installHiddenSubtreeSkip();
    this.container = container;
    this.onHudUpdate = onHudUpdate;
    this.isSoftwareGl = detectSoftwareGl();
    this.p1Buffer = new InputBufferQueue(220);
    this.p2Buffer = new InputBufferQueue(220);
  }

  private ensureRapierInit(): void {
    if (this.disposed || this.rapierInitStarted) return;
    this.rapierInitStarted = true;
    if (this.rapierBootTimer !== null) {
      window.clearTimeout(this.rapierBootTimer);
      this.rapierBootTimer = null;
    }
    void this.rapierWorld.init();
  }

  public async init(initialOpts?: {
    autostart?: boolean;
    mode?: GameMode;
    p1?: CharacterId;
    p2?: CharacterId;
    stage?: StageId;
    forceGpuPipeline?: boolean;
  }): Promise<void> {
    await Promise.all([preloadRuntimeSpecs(), loadModelManifest()]);
    if (this.disposed) return;

    const useGpuPipeline = !this.isSoftwareGl || Boolean(initialOpts?.forceGpuPipeline);
    this.useGpuPipeline = useGpuPipeline;
    const w = Math.max(1, this.container.clientWidth || window.innerWidth || 1280);
    const h = Math.max(1, this.container.clientHeight || window.innerHeight || 720);

    // Smart auto-default to 'medium' on high-res displays / HiDPI / modest CPUs when the user has not saved custom settings yet
    if (!this.isSoftwareGl && !hasSavedUserSettings()) {
      const screenW = Math.max(w, window.innerWidth || 0, window.screen?.width || 0);
      const dpr = window.devicePixelRatio || 1;
      const cores = typeof navigator !== 'undefined' ? navigator.hardwareConcurrency || 8 : 8;
      if (screenW >= 1920 || dpr >= 1.5 || cores <= 6) {
        updateSettings({ graphics: { quality: 'medium' } });
      }
    }
    const initialSettings = getSettings();
    this.graphicsQuality = this.isSoftwareGl ? 'low' : initialSettings.graphics.quality;
    this.composerBloomIntensity = initialSettings.graphics.bloom;

    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      powerPreference: 'high-performance',
      preserveDrawingBuffer: this.isSoftwareGl,
      stencil: false,
    });
    // Reading shader logs blocks until the driver has finished compiling; only useful while developing.
    this.renderer.debug.checkShaderErrors = import.meta.env.DEV;
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 0.84;
    this.renderer.shadowMap.enabled = !this.isSoftwareGl && this.graphicsQuality !== 'low';
    this.renderer.shadowMap.type = THREE.PCFShadowMap;
    this.renderer.shadowMap.autoUpdate = false;
    this.renderer.shadowMap.needsUpdate = true;
    this.container.replaceChildren();
    this.container.appendChild(this.renderer.domElement);

    this.scene = new THREE.Scene();
    this.aimView = new UltimateView(this.renderer.domElement, this.scene);
    this.scene.add(this.spellAim.group);
    this.scene.background = new THREE.Color(0xe8956b);
    this.scene.fog = new THREE.FogExp2(0xd98b6c, 0.0026);

    // Mandatory RoomEnvironment PBR reflections (identical on GPU & software WebGL)
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    pmrem.dispose();
    await this.nextMacrotaskYield();
    if (this.disposed) return;

    // 3-Point Dramatic Warm-Key / Cool-Fill / Rim Lighting Rig
    this.hemiLight = new THREE.HemisphereLight(0x93c5fd, 0x2d1e17, 0.48);
    this.scene.add(this.hemiLight);

    this.sunLight = new THREE.DirectionalLight(0xffd8a8, 1.72);
    this.sunLight.position.set(24, 25, 12);
    this.sunLight.castShadow = !this.isSoftwareGl && this.graphicsQuality !== 'low';
    const initShadowSize = this.graphicsQuality === 'high' ? 1024 : 512;
    this.sunLight.shadow.mapSize.set(initShadowSize, initShadowSize);
    this.appliedShadowSize = initShadowSize;
    this.sunLight.shadow.camera.near = 4;
    this.sunLight.shadow.camera.far = 72;
    this.sunLight.shadow.camera.left = -22;
    this.sunLight.shadow.camera.right = 22;
    this.sunLight.shadow.camera.top = 22;
    this.sunLight.shadow.camera.bottom = -22;
    this.sunLight.shadow.bias = -0.0005;
    this.sunLight.shadow.normalBias = 0.025;
    this.scene.add(this.sunLight);

    this.rimLight = new THREE.DirectionalLight(0x7dd3fc, 1.15);
    this.rimLight.position.set(-22, 16, -24);
    this.scene.add(this.rimLight);

    this.cameraRig = new CameraRig(w / h);

    // Apply pixel ratio, shadow budget, and lazy EffectComposer (High + tier 0 only; Medium/Low use direct WebGL2 render!)
    this.applyEffectiveRenderQuality(true);

    const assets = await this.assetManager.loadAll(this.renderer);
    if (this.disposed) return;
    await this.nextFrameYield();
    if (this.disposed) return;

    this.arena = new Arena(assets, !useGpuPipeline, () => {
      this.sound.playThunder();
      this.cameraRig.addTrauma(0.28);
    });
    this.arena.onPropShattered = (pos, kind) => {
      const debrisColor =
        this.stage === 'marineford' && kind === 'pillar'
          ? 0xbae6fd
          : this.stage === 'shibuya_neo'
            ? 0x64748b
            : this.stage === 'dressrosa'
              ? 0xfef3c7
              : kind === 'crate'
                ? 0xb45309
                : 0x94a3b8;
      const emissiveHex =
        this.stage === 'marineford' && kind === 'pillar'
          ? 0x0284c7
          : this.stage === 'shibuya_neo'
            ? 0x0ea5e9
            : 0x000000;
      this.rapierWorld.spawnPhysicalDebrisBurst(
        pos,
        kind === 'pillar' ? 10 : 7,
        debrisColor,
        emissiveHex,
        13
      );
    };
    this.scene.add(this.arena.group);

    this.scene.add(this.rapierWorld.group);
    this.rapierWorld.lens = this.cameraRig.camera;
    // Perf: Do NOT unconditionally download 4.3 MB Rapier3D WASM while sitting in the lobby!
    // Rapier lazy-loads inside startMatch() only for non-MOBA destructible arena battles.
    if (this.rapierBootTimer !== null) {
      window.clearTimeout(this.rapierBootTimer);
      this.rapierBootTimer = null;
    }
    // Non-blocking local room connect so lobby frame 0 never waits on network init
    void this.network.connect('grandline-local-room').catch(() => {});

    if (initialOpts?.stage) this.stage = initialOpts.stage;
    this.arena.applyQuality(this.graphicsQuality);
    this.arena.setStage(
      this.stage,
      this.scene,
      this.sunLight,
      this.hemiLight,
      this.rimLight
    );
    await this.nextMacrotaskYield();
    if (this.disposed) return;

    this.vfx = new VFXManager(assets);
    this.vfx.lens = this.cameraRig.camera;
    this.vfx.reducedStrikeFx = this.isSoftwareGl || this.graphicsQuality === 'low';
    this.scene.add(this.vfx.group);

    this.combatText3D = new CombatText3DEngine(12);
    this.scene.add(this.combatText3D.group);
    this.hitNumbers = new HitNumbers();
    this.hitNumbers.lite = this.isSoftwareGl || this.graphicsQuality === 'low';
    void this.hitNumbers.prepare();

    this.projectiles = new ProjectileManager(assets, this.vfx);
    this.scene.add(this.projectiles.group);

    await this.nextMacrotaskYield();
    if (this.disposed) return;

    if (initialOpts?.mode) this.mode = initialOpts.mode;
    if (initialOpts?.p1) {
      this.p1CharId = initialOpts.p1;
      this.p1SquadIds = buildDefaultSquad(initialOpts.p1, 1);
    }
    if (initialOpts?.p2) {
      this.p2CharId = initialOpts.p2;
      this.p2SquadIds = buildDefaultSquad(initialOpts.p2, 2);
    }

    this.rebuildFighters();
    if (this.activePet3D && !this.activePet3D.container.parent) {
      this.activePet3D.container.visible = !this.inspectionStudio;
      this.scene.add(this.activePet3D.container);
    }
    this.attachEvents();
    this.syncActiveFlagship3D();
    await this.nextMacrotaskYield();
    if (this.disposed) return;

    // Warm up lazy three.quarks GPU particle pools gently after Lobby paints so first combat hit has 0ms stall
    window.setTimeout(() => {
      if (this.disposed || this.webglContextLost) return;
      try {
        this.vfx?.ensureQuarksInitialized();
      } catch {
        // Non-fatal lazy warm-up skip
      }
      if (this.phase === 'title') void this.prepareDuelEffects();
    }, 1500);

    if (useGpuPipeline) {
      // Defer active-fighter shader warm-up until right after Frame 0 & TitleScreen HUD paint!
      window.setTimeout(() => {
        if (this.disposed || this.webglContextLost) return;
        try {
          if (this.p1) this.warmCompileTarget(this.p1.rig.root);
          if (this.p2 && !this.inspectionStudio) this.warmCompileTarget(this.p2.rig.root);
        } catch {
          // Non-fatal shader warm-up skip
        }
      }, 220);
      if (this.prewarmTimer !== null) {
        window.clearTimeout(this.prewarmTimer);
      }
      this.prewarmTimer = window.setTimeout(() => {
        this.prewarmTimer = null;
        // Skip prewarming 6 fighters while browsing the Lobby/Hero Armory; prewarm happens gently once a match starts.
        if (!this.disposed && this.phase === 'playing' && !this.rankedWarmupWeakBot && !this.mobaRiftActive) {
          const prewarmIds =
            this.teamFormat === '1v1'
              ? [this.p1CharId, this.p2CharId]
              : [...this.p1SquadIds, ...this.p2SquadIds];
          prewarmFighterFormModels(prewarmIds);
        }
      }, 4500);
    }

    this.applySettings(getSettings());
    this.unsubscribeSettings = subscribeSettings((s) => this.applySettings(s));

    if (initialOpts?.autostart) {
      this.startMatch();
    } else {
      this.setPhase('title');
      this.emitHud();
    }

    // Render frame 0 immediately
    if (this.phase === 'title') {
      this.p1.update(0.05, 0, _moveP1.set(0, 0, 0), this.p2, true, 0.38);
      this.p2.update(0.05, 0, _moveP2.set(0, 0, 0), this.p1, true, -0.42);
      const frame0MaxH = Math.max(
        this.p1.getRenderedWorldHeight(),
        this.p2.getRenderedWorldHeight()
      );
      this.cameraRig.updateTitleShowcase(
        1.0,
        0,
        this.p1.position,
        this.p2.position,
        this.showcaseFocus,
        frame0MaxH
      );
      this.applyColossusCameraFraming(1.0, frame0MaxH, 'lobby');
    } else {
      this.p1.update(0.05, 0, _moveP1.set(0, 0, 0), this.p2, this.mode === 'training');
      this.p2.update(0.05, 0, _moveP2.set(0, 0, 0), this.p1, this.mode === 'training');
      const frame0MaxH = Math.max(
        this.p1.getRenderedWorldHeight(),
        this.p2.getRenderedWorldHeight()
      );
      this.cameraRig.updateCombat(
        1.0,
        this.p1.position,
        this.p2.position,
        false,
        undefined,
        undefined,
        frame0MaxH
      );
      this.applyColossusCameraFraming(1.0, frame0MaxH, 'combat');
    }
    this.renderScene(0.016);

    this.lastTime = performance.now();
    this.lastTickWallMs = this.lastTime;
    if (this.loopWatchdogId) {
      window.clearInterval(this.loopWatchdogId);
    }
    this.loopWatchdogId = window.setInterval(() => {
      if (this.disposed || this.isBackgroundRenderPaused() || document.hidden) return;
      if (this.lastTickWallMs > 0 && performance.now() - this.lastTickWallMs > 1800) {
        console.warn('[GameEngine] Loop watchdog restarting stalled tick loop');
        this.lastTime = performance.now();
        this.lastTickWallMs = this.lastTime;
        this.cancelScheduledFrame();
        this.scheduleNextFrame();
      }
    }, 1500);
    this.scheduleNextFrame();
  }

  private triggerChromaticPunch(peak = 0.008, durationSec = 0.25): void {
    this.chromaTween?.kill();
    this.chromaticState.amount = Math.max(this.chromaticState.amount, peak);
    this.chromaTween = gsap.to(this.chromaticState, {
      amount: 0,
      duration: durationSec,
      ease: 'power2.out',
    });
  }

  // ── Screen-space impact feedback: DOM overlay (ScreenImpactFx) + camera feel ─────────────────────
  // Works with and without the EffectComposer (it never touches WebGL). In the MOBA rift it is purely
  // local and visual: overlay + camera only, never simulation time, input or network timing.
  private screenFx: ScreenImpactFx | null = null;
  private screenFxInitFailed = false;
  private screenFxExplicitAtMs = 0;
  private screenFxSeenImpactTimer = 0;
  private hitstopShakeFighter: Fighter | null = null;
  private hitstopShakeAmp = 0;
  private hitstopShakeTotal = 0;
  private hitstopShakeDirX = 0;
  private hitstopShakeDirZ = 0;
  private hitstopShakeFrame = 0;

  private ensureScreenFx(): ScreenImpactFx | null {
    if (this.screenFx || this.screenFxInitFailed || this.disposed || !this.renderer) return this.screenFx;
    try {
      this.screenFx = new ScreenImpactFx(this.container);
      this.screenFx.resize(
        this.container.clientWidth || window.innerWidth || 1280,
        this.container.clientHeight || window.innerHeight || 720
      );
    } catch (err) {
      this.screenFxInitFailed = true;
      console.warn('[GameEngine] screen impact overlay unavailable:', err);
    }
    return this.screenFx;
  }

  /** 0 minimal (low / software GL / adaptive tier 3), 1 reduced (medium / tier 2), 2 full. */
  private resolveScreenFxLevel(): 0 | 1 | 2 {
    if (this.isSoftwareGl || this.graphicsQuality === 'low' || this.adaptiveTier >= 3) return 0;
    if (this.graphicsQuality === 'medium' || this.adaptiveTier >= 2) return 1;
    return 2;
  }

  /** Normalised screen point (0..1, y down). Returns false when behind the camera / off screen. */
  private projectToScreen01(world: THREE.Vector3, out: { x: number; y: number }): boolean {
    if (!this.cameraRig) return false;
    _screenFxProj.copy(world).project(this.cameraRig.camera);
    if (!Number.isFinite(_screenFxProj.x) || !Number.isFinite(_screenFxProj.y) || _screenFxProj.z < -1 || _screenFxProj.z > 1) {
      return false;
    }
    out.x = (_screenFxProj.x + 1) * 0.5;
    out.y = (1 - _screenFxProj.y) * 0.5;
    return out.x > -0.05 && out.x < 1.05 && out.y > -0.05 && out.y < 1.05;
  }

  private defaultImpactCenter(out: { x: number; y: number }): void {
    out.x = 0.5;
    out.y = 0.5;
    if (this.blowOnScreen) {
      out.x = this.blowOnScreen.x;
      out.y = this.blowOnScreen.y;
      return;
    }
    if (this.p1 && this.p2 && !this.mobaRiftActive) {
      _screenFxFocus.lerpVectors(this.p1.position, this.p2.position, 0.5);
      _screenFxFocus.y += 1.6;
      if (!this.projectToScreen01(_screenFxFocus, out)) {
        out.x = 0.5;
        out.y = 0.5;
      }
    }
  }

  /** Anime impact frame (strobe ≤ 1 per 1.5 s; soft tint when "Impact Frame" flashes are off). */
  private fireScreenImpactFrame(
    style: 'invert' | 'bw',
    worldPos: THREE.Vector3 | null,
    accentCss: string | null,
    strength: number
  ): void {
    this.screenFxExplicitAtMs = performance.now();
    const fx = this.ensureScreenFx();
    if (!fx) return;
    if (!worldPos || !this.projectToScreen01(worldPos, _screenFxPt)) this.defaultImpactCenter(_screenFxPt);
    fx.impactFrame(
      style,
      THREE.MathUtils.clamp(_screenFxPt.x, 0.08, 0.92),
      THREE.MathUtils.clamp(_screenFxPt.y, 0.1, 0.9),
      accentCss,
      strength
    );
    if (style === 'invert' && !this.mobaRiftActive) {
      this.cameraRig?.punchFov(0.042 * THREE.MathUtils.clamp(strength, 0, 1), 0.07, 0.32);
    }
  }

  /** Localized, non-strobing glow at a world point (only when it is actually on screen). */
  private flashScreenAt(worldPos: THREE.Vector3, strength: number, sizeFrac = 0.28): void {
    const fx = this.ensureScreenFx();
    if (!fx || !this.projectToScreen01(worldPos, _screenFxPt)) return;
    fx.flashAt(_screenFxPt.x, _screenFxPt.y, strength, sizeFrac);
  }

  private kickCameraAlong(from: THREE.Vector3, to: THREE.Vector3, peakMeters: number, liftY = -0.16): void {
    const dx = to.x - from.x;
    const dz = to.z - from.z;
    const len = Math.hypot(dx, dz);
    if (!(len > 1e-3) || !this.cameraRig) return;
    this.cameraRig.kickDirectional(dx / len, liftY, dz / len, peakMeters);
  }

  /** Duel/offline only: the defender vibrates along the hit axis while the hit-stop freezes the sim. */
  private beginHitstopShake(defender: Fighter, attacker: Fighter, amp: number): void {
    if (this.mobaRiftActive || !(amp > 0)) return;
    if (this.hitstopShakeFighter && this.hitstopShakeFighter !== defender) this.endHitstopShake();
    let dx = defender.position.x - attacker.position.x;
    let dz = defender.position.z - attacker.position.z;
    const len = Math.hypot(dx, dz);
    if (len > 1e-3) {
      dx /= len;
      dz /= len;
    } else {
      dx = Math.sin(attacker.facingYaw);
      dz = Math.cos(attacker.facingYaw);
    }
    const sizeScale = THREE.MathUtils.clamp(defender.getRenderedWorldHeight() / 3.2, 1, 3);
    this.hitstopShakeFighter = defender;
    this.hitstopShakeAmp = amp * sizeScale;
    this.hitstopShakeTotal = Math.max(0.001, this.hitstopTimer);
    this.hitstopShakeDirX = dx;
    this.hitstopShakeDirZ = dz;
    this.hitstopShakeFrame = 0;
  }

  private stepHitstopShake(): void {
    const f = this.hitstopShakeFighter;
    if (!f) return;
    if (this.hitstopTimer <= 0) {
      this.endHitstopShake();
      return;
    }
    const k = THREE.MathUtils.clamp(this.hitstopTimer / this.hitstopShakeTotal, 0, 1);
    const sign = (this.hitstopShakeFrame++ & 1) === 0 ? 1 : -1;
    const off = sign * this.hitstopShakeAmp * (0.35 + 0.65 * k);
    f.applyHitstopShake(this.hitstopShakeDirX * off, this.hitstopShakeDirZ * off);
  }

  private endHitstopShake(): void {
    this.hitstopShakeFighter?.clearHitstopShake();
    this.hitstopShakeFighter = null;
  }

  /** Concentration-line drive for the local hero: dash, ultimate wind-up, transform, big knockbacks. */
  private computeSpeedLineDrive(out: { x: number; y: number }): number {
    const f = this.p1;
    if (this.phase !== 'playing' || !f || !this.cameraRig || this.cameraRig.freeCameraEnabled) return 0;
    if (this.observationQte?.active) return 0;
    // The sakuga cut-in already paints its own speed lines.
    if (this.cinematic?.active && getSettings().gameplay.sakugaCutscenes) return 0;
    const moba = this.mobaRiftActive;
    let drive = 0;
    let focus: Fighter = f;
    if (f.hp > 0) {
      const atk = f.activeAttack;
      if (
        f.state === 'ultimate' &&
        atk?.isUltimate &&
        (atk.targeted ? !atk.targeted.impacted : atk.elapsed < atk.startupSec)
      ) {
        drive = moba ? 0.3 : 0.82;
      } else if (!moba && f.state === 'transform') {
        drive = 0.5;
      } else if (!moba && f.state === 'dash') {
        drive = 0.48;
      } else if (f.state === 'launched' || f.state === 'hitstun' || f.state === 'knockdown') {
        const sp = Math.hypot(f.velocity.x, f.velocity.z);
        if (sp > 9 || (f.state === 'launched' && f.velocity.y > 7)) {
          drive = moba ? 0.24 : THREE.MathUtils.clamp(0.36 + (sp - 9) * 0.03, 0.36, 0.7);
        }
      }
    }
    // Big knockback dealt by the local hero (duel only): focus on the flying opponent.
    if (drive === 0 && !moba && this.p2 && this.p2.hp > 0 && this.p2.state === 'launched') {
      if (Math.hypot(this.p2.velocity.x, this.p2.velocity.z) > 12) {
        drive = 0.4;
        focus = this.p2;
      }
    }
    if (drive <= 0) return 0;
    _screenFxFocus.copy(focus.position);
    _screenFxFocus.y += focus.getRenderedWorldHeight() * 0.55;
    if (!this.projectToScreen01(_screenFxFocus, out)) {
      out.x = 0.5;
      out.y = 0.5;
    }
    return drive;
  }

  private updateScreenFx(dt: number): void {
    const fx = this.screenFx ?? (this.phase === 'playing' ? this.ensureScreenFx() : null);
    if (!fx) return;
    fx.setLevel(this.resolveScreenFxLevel());
    fx.setReduceFlashing(!this.screenFlashesEnabled);
    fx.setSubtle(this.mobaRiftActive);
    // Impact frames raised by legacy paths (KO, haki clash, area change, transformations…) that only
    // set impactFrameMode: fire the overlay on the rising edge unless an explicit call just did.
    if (this.impactFrameMode !== 'none' && this.impactFrameTimer > this.screenFxSeenImpactTimer + 0.004) {
      if (performance.now() - this.screenFxExplicitAtMs > 120) {
        this.defaultImpactCenter(_screenFxPt);
        fx.impactFrame(this.impactFrameMode, _screenFxPt.x, _screenFxPt.y, null, this.impactFrameMode === 'invert' ? 1 : 0.75);
        if (this.impactFrameMode === 'invert' && !this.mobaRiftActive) this.cameraRig?.punchFov(0.04, 0.07, 0.32);
      }
    }
    this.screenFxSeenImpactTimer = this.impactFrameMode !== 'none' ? this.impactFrameTimer : 0;
    const drive = this.computeSpeedLineDrive(_screenFxPt);
    fx.setSpeedLines(drive, _screenFxPt.x, _screenFxPt.y);
    fx.update(dt);
  }

  private computeTargetPixelRatio(quality: GraphicsQuality, pixelTier: 0 | 1 | 2 | 3): number {
    if (this.isSoftwareGl) return 1;
    const dpr = Math.max(1, window.devicePixelRatio || 1);
    const screenW = Math.max(
      this.container?.clientWidth || 0,
      window.innerWidth || 0,
      window.screen?.width || 0
    );
    let base: number;
    if (quality === 'low') {
      base = Math.min(dpr, screenW > 1600 ? 0.85 : 0.9);
    } else if (quality === 'medium') {
      base = Math.min(dpr, screenW >= 1920 ? 1.0 : 1.15);
    } else if (quality === 'high') {
      base = Math.min(dpr, screenW >= 1920 ? 1.25 : 1.35);
    } else {
      base = Math.min(dpr, 2.0);
    }
    if (pixelTier >= 3) return Math.min(base, 0.75);
    if (pixelTier === 2) return Math.min(base, 0.85);
    if (pixelTier === 1) return Math.min(base, 1.0);
    return base;
  }

  private shouldUseComposer(): boolean {
    // Bypass offscreen HalfFloat EffectComposer on 240x240 3v3 MOBA Rift
    // to prevent driver FBO black/single-color screens while keeping crisp rendering!
    // How fast it runs is left to the quality governor: the two ways of drawing need their own shaders,
    // so changing over because of one slow frame made the next frames slower still, and the glow blink.
    if (this.mobaRiftActive) return false;
    return Boolean(
      this.composer &&
        this.useGpuPipeline &&
        !this.isSoftwareGl &&
        (this.graphicsQuality === 'high' || this.graphicsQuality === 'ultra') &&
        this.adaptiveTier === 0
    );
  }

  private ensureComposer(w: number, h: number): void {
    if (this.composer || !this.useGpuPipeline || this.isSoftwareGl || !this.renderer || !this.scene || !this.cameraRig) {
      return;
    }
    try {
      // Lean WebGL2 High/Ultra composer: multisampling: 0, no stencil buffer,
      // SMAAEffect on main pass & ChromaticAberrationEffect isolated on its own EffectPass (both are CONVOLUTION).
      this.composer = new EffectComposer(this.renderer, {
        frameBufferType: THREE.HalfFloatType,
        multisampling: 0,
        stencilBuffer: false,
      });
      this.composer.addPass(new RenderPass(this.scene, this.cameraRig.camera));

      this.chromaticEffect = new ChromaticAberrationEffect({
        offset: new THREE.Vector2(0, 0),
        radialModulation: true,
        modulationOffset: 0.16,
      });
      this.chromaticPass = new EffectPass(
        this.cameraRig.camera,
        this.chromaticEffect
      );
      this.chromaticPass.enabled = false;
      this.composer.addPass(this.chromaticPass);

      this.bloomEffect = new BloomEffect({
        intensity: this.composerBloomIntensity,
        luminanceThreshold: 1.18,
        luminanceSmoothing: 0.22,
        mipmapBlur: true,
        levels: 5,
      });
      const smaaEffect = new SMAAEffect();
      const vignetteEffect = new VignetteEffect({
        offset: 0.38,
        darkness: 0.32,
      });
      const toneMappingEffect = new ToneMappingEffect({
        mode: ToneMappingMode.ACES_FILMIC,
      });
      const mainEffectPass = new EffectPass(
        this.cameraRig.camera,
        this.bloomEffect,
        smaaEffect,
        vignetteEffect,
        toneMappingEffect
      );
      mainEffectPass.renderToScreen = true;
      this.composer.addPass(mainEffectPass);
      this.composer.setSize(w, h);
    } catch (err) {
      console.warn('Postprocessing unavailable, falling back to direct WebGL render:', err);
      this.composer?.dispose();
      this.composer = null;
      this.bloomEffect = null;
      this.chromaticEffect = null;
      this.chromaticPass = null;
    }
  }

  private requestImmediateShadowUpdate(): void {
    this.forceShadowUpdate = true;
    if (this.renderer?.shadowMap.enabled) {
      this.renderer.shadowMap.needsUpdate = true;
    }
  }

  private applyEffectiveRenderQuality(forceResize = false): void {
    if (!this.renderer || !this.sunLight) return;

    const w = Math.max(1, this.container.clientWidth || window.innerWidth || 1280);
    const h = Math.max(1, this.container.clientHeight || window.innerHeight || 720);

    if (this.vfx) this.vfx.reducedStrikeFx = this.isSoftwareGl || this.graphicsQuality === 'low' || this.adaptiveTier >= 2;
    const baseRatio = this.computeTargetPixelRatio(this.graphicsQuality, this.pixelTier);
    const targetRatio = this.mobaRiftActive
      ? Math.min(baseRatio, this.graphicsQuality === 'ultra' ? 1.25 : 1.0)
      : baseRatio;
    const ratioChanged = Math.abs(targetRatio - this.appliedPixelRatio) > 0.005;
    if (ratioChanged) {
      this.appliedPixelRatio = targetRatio;
      this.renderer.setPixelRatio(targetRatio);
    }

    const wantShadows =
      !this.isSoftwareGl &&
      (this.mobaRiftActive
        ? (this.graphicsQuality === 'high' || this.graphicsQuality === 'ultra') &&
          this.adaptiveTier === 0
        : this.graphicsQuality !== 'low' && this.adaptiveTier < 3);
    if (this.appliedShadowsEnabled !== wantShadows) {
      this.appliedShadowsEnabled = wantShadows;
      this.renderer.shadowMap.enabled = wantShadows;
      this.sunLight.castShadow = wantShadows;
    }

    if (wantShadows) {
      const targetShadowSize = this.mobaRiftActive
        ? 512
        : this.graphicsQuality === 'ultra' && this.adaptiveTier === 0
          ? 2048
          : this.graphicsQuality === 'high' && this.adaptiveTier === 0
            ? 1024
            : 512;
      if (this.appliedShadowSize !== targetShadowSize) {
        this.appliedShadowSize = targetShadowSize;
        this.sunLight.shadow.mapSize.set(targetShadowSize, targetShadowSize);
        if (this.sunLight.shadow.map) {
          this.sunLight.shadow.map.dispose();
          this.sunLight.shadow.map = null;
        }
      }
      this.requestImmediateShadowUpdate();
    }

    const wantComposer =
      this.useGpuPipeline &&
      !this.isSoftwareGl &&
      (this.graphicsQuality === 'high' || this.graphicsQuality === 'ultra') &&
      this.adaptiveTier === 0;
    if (wantComposer) {
      this.ensureComposer(w, h);
    }

    if (this.bloomEffect) {
      this.bloomEffect.intensity = this.composerBloomIntensity;
    }

    if (forceResize || ratioChanged) {
      this.renderer.setSize(w, h);
      if (wantComposer && this.composer) {
        this.composer.setSize(w, h);
      }
    }
  }

  public togglePerfOverlay(force?: boolean): void {
    const want = force ?? !this.perfOverlayEl;
    if (!want) {
      this.perfOverlayEl?.remove();
      this.perfOverlayEl = null;
      return;
    }
    if (this.perfOverlayEl || typeof document === 'undefined') return;
    const el = document.createElement('div');
    el.style.cssText =
      'position:fixed;left:8px;bottom:8px;z-index:99999;pointer-events:none;padding:6px 8px;' +
      'background:rgba(0,0,0,.65);color:#7CFC9A;font:11px/1.35 monospace;white-space:pre;border-radius:4px';
    document.body.appendChild(el);
    this.perfOverlayEl = el;
    this.perfOverlayNextMs = 0;
  }

  private samplePerfOverlay(frameDeltaMs: number, nowMs: number): void {
    const el = this.perfOverlayEl;
    if (!el) return;
    this.perfFrameMs[this.perfFrameIdx] = frameDeltaMs;
    this.perfFrameIdx = (this.perfFrameIdx + 1) % this.perfFrameMs.length;
    if (this.perfFrameCount < this.perfFrameMs.length) this.perfFrameCount++;
    const info = this.renderer?.info?.render;
    if (info) {
      this.perfDrawCalls = info.calls;
      this.perfTriangles = info.triangles;
    }
    if (nowMs < this.perfOverlayNextMs) return;
    this.perfOverlayNextMs = nowMs + 250;
    const n = this.perfFrameCount;
    const buf = this.perfSortScratch;
    let sum = 0;
    for (let i = 0; i < n; i++) {
      const v = this.perfFrameMs[i];
      buf[i] = v;
      sum += v;
    }
    const view = buf.subarray(0, n).sort();
    const avg = sum / Math.max(1, n);
    const p95 = view[Math.min(n - 1, Math.floor(n * 0.95))] || 0;
    const mem = (performance as unknown as { memory?: { usedJSHeapSize: number } }).memory;
    el.textContent =
      `FPS ${(1000 / Math.max(0.001, avg)).toFixed(0)}  frame ${avg.toFixed(1)}ms  p95 ${p95.toFixed(1)}ms\n` +
      `draw ${this.perfDrawCalls}  tris ${(this.perfTriangles / 1000).toFixed(1)}k\n` +
      `tier ${this.adaptiveTier}  pr ${this.appliedPixelRatio.toFixed(2)}  q ${this.graphicsQuality}` +
      (mem ? `\nheap ${(mem.usedJSHeapSize / 1048576).toFixed(0)} MB` : '');
  }

  private updatePerformanceGovernor(
    frameDeltaMs: number,
    frameWorkMs: number,
    dt: number,
    nowMs: number
  ): void {
    if (
      this.isSoftwareGl ||
      document.hidden ||
      this.backgroundThrottled ||
      (this.phase !== 'playing' && this.phase !== 'title')
    ) {
      return;
    }
    // Ignore giant stalls (tab restore / devtools pause)
    if (frameDeltaMs > 250) return;

    this.emaFrameMs = this.emaFrameMs * 0.88 + frameDeltaMs * 0.12;
    this.emaWorkMs = this.emaWorkMs * 0.92 + frameWorkMs * 0.08;
    this.mobaRestPoses = this.emaWorkMs > (this.mobaRestPoses ? 7 : 9.5);

    if (this.governorWarmupSec > 0) {
      this.governorWarmupSec = Math.max(0, this.governorWarmupSec - dt);
      return;
    }

    const overBudget = this.emaFrameMs > 20 || this.emaWorkMs > 14;
    const underBudget =
      this.emaFrameMs < 13 || (this.emaFrameMs <= 17.5 && this.emaWorkMs < 8.5);

    if (overBudget) {
      this.governorUnderBudgetSec = 0;
      this.governorOverBudgetSec += dt;
      if (this.governorOverBudgetSec >= 0.9 && this.adaptiveTier < 3) {
        this.adaptiveTier = (this.adaptiveTier + 1) as 0 | 1 | 2 | 3;
        // A smaller picture only helps when the frame waits for the GPU. When our own code fills the
        // frame it would just blur the match and add a hitch for the new canvas size.
        if (this.emaWorkMs < this.emaFrameMs * 0.6) this.pixelTier = this.adaptiveTier;
        this.governorOverBudgetSec = 0;
        this.governorWarmupSec = 1.5;
        // If we stepped back down recently and immediately dropped frames, extend recovery cooldown to prevent oscillation
        if (this.lastGovernorStepDownAtMs > 0 && nowMs - this.lastGovernorStepDownAtMs < 6000) {
          this.governorRecoverPenaltySec = Math.min(18, this.governorRecoverPenaltySec + 6);
        }
        this.applyEffectiveRenderQuality();
      }
    } else if (this.adaptiveTier > 0 && underBudget) {
      this.governorOverBudgetSec = Math.max(0, this.governorOverBudgetSec - dt * 2);
      this.governorUnderBudgetSec += dt;
      if (this.governorUnderBudgetSec >= 6.0 + this.governorRecoverPenaltySec) {
        this.adaptiveTier = (this.adaptiveTier - 1) as 0 | 1 | 2 | 3;
        this.pixelTier = Math.min(this.pixelTier, this.adaptiveTier) as 0 | 1 | 2 | 3;
        this.governorUnderBudgetSec = 0;
        this.governorWarmupSec = 1.5;
        this.lastGovernorStepDownAtMs = nowMs;
        this.applyEffectiveRenderQuality();
      }
    } else {
      this.governorOverBudgetSec = Math.max(0, this.governorOverBudgetSec - dt);
      this.governorUnderBudgetSec = Math.max(0, this.governorUnderBudgetSec - dt * 0.5);
    }
  }

  /**
   * Pauses heavy 3D lobby idle animation & WebGL rendering while opaque menus / modals
   * (Landing Page, Auth, Admin, Shop, Quests, Friends, Settings, Wanted Poster, Model Studio)
   * cover the canvas in `'title'` phase, dropping background GPU usage to 0%.
   */
  public setBackgroundThrottled(throttled: boolean): void {
    const next = Boolean(throttled);
    if (this.backgroundThrottled === next) return;
    this.backgroundThrottled = next;
    if (!next && !this.disposed) {
      this.lastTime = performance.now();
      this.governorWarmupSec = Math.max(this.governorWarmupSec, 1.0);
      if (this.deferredModelRefreshMask !== 0) {
        const m = this.deferredModelRefreshMask;
        this.deferredModelRefreshMask = 0;
        void this.refreshStudioModelOverrides(m === 1 ? 1 : m === 2 ? 2 : undefined);
      }
      this.requestImmediateShadowUpdate();
      this.cancelScheduledFrame();
      this.scheduleNextFrame();
    }
  }

  private isBackgroundRenderPaused(): boolean {
    return (
      (this.backgroundThrottled && this.phase === 'title') ||
      (document.hidden && this.phase !== 'playing')
    );
  }

  private mobaPoseFrame = 0;
  private mobaRestPoses = false;
  private readonly unseenHeroes: THREE.Object3D[] = [];

  /**
   * Skinned heroes are never frustum-culled by three.js (their bounds follow the animation), so allies
   * on the other side of the map cost full draws. Hides them for this one render; the caller shows
   * them again, so game logic never sees the difference.
   */
  private hideHeroesOutside(view: THREE.Camera): THREE.Object3D[] {
    const hidden = this.unseenHeroes;
    hidden.length = 0;
    view.updateMatrixWorld();
    _heroFrustum.setFromProjectionMatrix(
      _heroViewProj.multiplyMatrices(view.projectionMatrix, view.matrixWorldInverse)
    );
    for (const entry of this.mobaFighterMeta.values()) {
      const root = entry.fighter.rig.root;
      if (!root.visible) continue;
      const tall = entry.fighter.getRenderedWorldHeight();
      _heroSphere.center.set(root.position.x, root.position.y + tall * 0.5, root.position.z);
      _heroSphere.radius = tall + 5;
      entry.inView = _heroFrustum.intersectsSphere(_heroSphere);
      if (!entry.inView && entry.uid !== this.mobaLocalUid) {
        root.visible = false;
        hidden.push(root);
      }
    }
    return hidden;
  }

  private readonly foreground = new Foreground();
  private foregroundUntil = 0;

  private renderScene(dt: number): void {
    if (!this.renderer || this.mobaMounting) return;
    const gl = this.renderer.getContext?.();
    if (gl && gl.isContextLost?.()) {
      if (!this.webglContextLost) {
        this.webglContextLost = true;
        this.onWebglContextLostChange?.(true);
      }
      return;
    }
    if (this.webglContextLost) {
      this.handleWebglContextRestored();
    }
    keepPrograms(this.renderer);
    // Shadow map frame throttling: update every 2nd frame in combat/studio, every 4th frame in lobby idle or adaptive tier >= 2,
    // and immediately on discrete fighter/stage/rotation changes (`forceShadowUpdate`).
    if (this.renderer.shadowMap.enabled) {
      this.shadowFrameCounter = (this.shadowFrameCounter + 1) | 0;
      const shadowCadence = this.mobaRiftActive
        ? 6
        : this.adaptiveTier >= 2
          ? 4
          : this.phase === 'title' && !this.inspectionStudio
            ? 4
            : 2;
      if (this.forceShadowUpdate || this.shadowFrameCounter % shadowCadence === 0) {
        this.renderer.shadowMap.needsUpdate = true;
        this.forceShadowUpdate = false;
      } else {
        this.renderer.shadowMap.needsUpdate = false;
      }
    }

    const eye = this.cameraRig.camera.position;
    this.vfx.strikes.away = this.phase === 'playing' && !this.isMobaRiftMode() && this.p1 && this.p2
      ? Math.min(eye.distanceTo(this.p1.position), eye.distanceTo(this.p2.position)) : 0;
    // An awakening or an R in a duel is played around the fighters, never over them.
    const duel = this.phase === 'playing' && !this.mobaRiftActive && this.p1 && this.p2;
    if (duel && (this.cameraRig.awakeningShot || [this.p1, this.p2].some((f) => f.state === 'ultimate' || f.activeAttack?.targeted))) {
      this.foregroundUntil = this.elapsed + 0.45;
    }
    if (duel && this.elapsed < this.foregroundUntil) this.foreground.set(this.cameraRig.camera, [this.p1.rig.root, this.p2.rig.root], 2.6);
    else this.foreground.clear();
    if (this.mobaRiftActive) {
      if (!this.mobaFrozen && this.mobaFreezeAtMs > 0 && performance.now() >= this.mobaFreezeAtMs) {
        this.mobaFrozen = true;
        if (this.mobaArena) this.mobaMatrixFreezer.freeze(this.mobaArena.group);
        if (this.mobaStructures) this.mobaMatrixFreezer.freeze(this.mobaStructures.group);
      }
      this.mobaMatrixFreezer.tick();
    }
    this.stepSpellAim(dt);
    if (this.aimOwner && !this.canAimUltimate(this.aimOwner)) this.cancelUltimateAim();
    if (this.phase!=='playing' || this.p1?.hp<=0 ||
        (this.aimView.holding && !this.p1.holding && performance.now()>=this.ultimatePendingUntil)) this.aimView.stopFollowing();
    if (this.smoothedFps < 20 && this.phase === 'playing' && this.shouldUseComposer()) {
      // Far too slow for the glow passes, and the governor does not count frames this long.
      this.adaptiveTier = 1;
      this.governorWarmupSec = 1.5;
      this.applyEffectiveRenderQuality();
    }
    const glow = !this.aimOwner && !this.aimView.following && this.shouldUseComposer();
    this.watchFighters();
    if (this.unseen.length > 0) this.drawSomeUnseen(glow);
    if (glow) {
      this.renderer.autoClear = false;
      if (this.chromaticEffect && this.chromaticPass) {
        const amt = this.chromaticState.amount;
        const active = amt > 0.0001;
        this.chromaticPass.enabled = active;
        if (active) {
          this.chromaticEffect.offset.set(amt, amt * 0.72);
        }
      }
      try {
        this.composer!.render(dt);
        this.drawHitNumbers(this.cameraRig.camera);
        return;
      } catch {
        this.composer?.dispose();
        this.composer = null;
        this.bloomEffect = null;
        this.chromaticEffect = null;
        this.chromaticPass = null;
      }
    }

    // Direct WebGL2 render path (MOBA Rift, Low/Medium, Software GL, or Adaptive Tier >= 1)
    try {
      const gl = this.renderer.getContext?.();
      if (this.webglContextLost || gl?.isContextLost?.()) return;
      const dom = this.renderer.domElement;
      if (!dom || dom.width === 0 || dom.height === 0) {
        const w = Math.max(1, this.container.clientWidth || window.innerWidth || 1280);
        const h = Math.max(1, this.container.clientHeight || window.innerHeight || 720);
        this.renderer.setSize(w, h, false);
        this.cameraRig.resize(w / h);
      }
      const cam = this.cameraRig.camera;
      const camPos = cam.position;
      const camQuat = cam.quaternion;
      const camInvalid =
        !Number.isFinite(camPos.x) ||
        !Number.isFinite(camPos.y) ||
        !Number.isFinite(camPos.z) ||
        !Number.isFinite(camQuat.x) ||
        !Number.isFinite(camQuat.y) ||
        !Number.isFinite(camQuat.z) ||
        !Number.isFinite(camQuat.w) ||
        !Number.isFinite(cam.fov);
      if (camInvalid) {
        camQuat.identity();
        if (!Number.isFinite(cam.fov)) {
          cam.fov = 48;
          cam.updateProjectionMatrix();
        }
        if (this.mobaRiftActive && this.p1) {
          this.cameraRig.resetMobaCamera(this.p1.position);
          this.cameraRig.updateMobaCamera(1.0, this.p1.position, true, null);
        } else {
          camPos.set(0, 8, 22);
          cam.lookAt(0, 2, 0);
        }
      }
      if (this.mobaRiftActive && this.mobaArena && !this.scene.background) {
        this.scene.background = new THREE.Color(this.mobaArena.getThemeAtmosphere().skyHex);
      }
      this.renderer.autoClear = true;
      this.renderer.setRenderTarget(null);
      const view = this.aimOwner ? this.aimView.frame(this.cameraRig.camera, this.aimOwner.position, dt)
        : this.aimView.holding ? this.aimView.holdFrame(this.cameraRig.camera,this.p1.position,dt)
        : this.aimView.followFrame(this.cameraRig.camera,dt);
      const fog = this.scene.fog;
      if (view!==this.cameraRig.camera && fog) {
        // Keep the same shader variant while looking at the map from high above.
        const scaled = fog.clone();
        if (scaled instanceof THREE.Fog) { scaled.near=700; scaled.far=900; }
        else scaled.density=0;
        this.scene.fog=scaled;
      }
      const unseen = this.mobaRiftActive ? this.hideHeroesOutside(view) : null;
      try { this.renderer.render(this.scene, view); }
      finally {
        this.scene.fog=fog;
        if (unseen) for (let i = 0; i < unseen.length; i++) unseen[i].visible = true;
      }
      this.drawHitNumbers(view);
    } catch (err) {
      console.error('[GameEngine.renderScene] recovered render error:', err);
    }
  }

  private isRelayDuelMode(): boolean {
    return (
      this.onlineMode === 'RANKED_1V1' ||
      this.onlineMode === 'RANKED_1V1_TEAM_RELAY' ||
      this.localRelayBotMode !== 'none'
    );
  }

  private isLocalRelayActive(): boolean {
    if (this.onlineMode === 'RANKED_1V1_TEAM_RELAY' && this.onlineRelayState) {
      const activeSlot =
        this.onlineLocalTeam === 1
          ? this.onlineRelayState.team1ActiveSlot
          : this.onlineRelayState.team2ActiveSlot;
      const localMem = this.onlineRelayState.members.find(
        (m) => m.uid === this.onlineLocalUid
      );
      if (localMem) {
        return localMem.slot === activeSlot && localMem.alive;
      }
      return this.p1ActiveIdx === this.onlineRelayLocalIdx;
    }
    if (this.localRelayBotMode === 'team_relay_bot') {
      return this.p1ActiveIdx === 0;
    }
    return true;
  }

  private normalizeUniqueRelaySquad(
    rawIds: readonly CharacterId[] | undefined,
    leadId: CharacterId,
    slot: 1 | 2
  ): [CharacterId, CharacterId, CharacterId] {
    const fallback = buildDefaultSquad(leadId, slot);
    const result: CharacterId[] = [leadId];
    if (Array.isArray(rawIds)) {
      for (const id of rawIds) {
        if (id && !result.includes(id)) {
          result.push(id);
          if (result.length === 3) break;
        }
      }
    }
    for (const fb of fallback) {
      if (result.length === 3) break;
      if (!result.includes(fb)) {
        result.push(fb);
      }
    }
    return [result[0], result[1] ?? fallback[1], result[2] ?? fallback[2]];
  }

  private isUnionSquadMode(): boolean {
    // Alone against bots with three heroes by turns: nobody else's screen has to follow, so they may strike together.
    const alone = this.localRelayBotMode === 'solo_3v3_bot' && !this.onlineMode;
    if (this.onlineMode === 'RANKED_3V3' || (this.isRelayDuelMode() && !alone)) return false;
    return (
      this.teamFormat === '3v3' ||
      this.onlineMode === 'COOP_BOSS_RAID' ||
      this.onlineMode === 'TREASURE_RUSH_2V2'
    );
  }

  /** Transformation shot: the opponent whose body or blades stand between the camera and the hero, or null. */
  private transformShotBlocker(): THREE.Object3D | null {
    if (this.isMobaRiftMode() || !this.p1 || !this.p2) return null;
    const other = this.p1.isTransformBursting ? this.p2 : this.p2.isTransformBursting ? this.p1 : null;
    if (!other || !other.rig.root.visible) return null;
    const hero = other === this.p2 ? this.p1 : this.p2;
    const cam = this.cameraRig.camera.position;
    const dx = cam.x - other.position.x;
    const dz = cam.z - other.position.z;
    const top = other.position.y + other.getRenderedWorldHeight();
    const dy = cam.y - THREE.MathUtils.clamp(cam.y, other.position.y, top);
    const near = dx * dx + dy * dy + dz * dz;
    return near < 4.2 * 4.2 && near < (cam.x - hero.position.x) ** 2 + (cam.z - hero.position.z) ** 2 ? other.rig.root : null;
  }

  private syncSquadVisibility(): void {
    const unionAllowed = this.isUnionSquadMode();
    const liveMobaSquad =
      this.isMoba3v3Mode(true) && !this.inspectionStudio && this.phase !== 'title';
    this.p1Squad.forEach((f, idx) => {
      const aliveOnMap = liveMobaSquad && f.hp > 0 && f.state !== 'ko';
      f.rig.root.visible =
        idx === this.p1ActiveIdx ||
        aliveOnMap ||
        (!this.inspectionStudio &&
          ((this.teamFormat === '3v3' && this.p1Assist?.fighter === f) ||
            (unionAllowed && Boolean(this.tripleTeamUltVisual?.flankers.includes(f)))));
    });
    this.p2Squad.forEach((f, idx) => {
      if (this.inspectionStudio) {
        f.rig.root.visible = false;
        return;
      }
      const aliveOnMap = liveMobaSquad && f.hp > 0 && f.state !== 'ko';
      f.rig.root.visible =
        idx === this.p2ActiveIdx ||
        aliveOnMap ||
        (this.teamFormat === '3v3' && this.p2Assist?.fighter === f) ||
        (unionAllowed && Boolean(this.tripleTeamUltVisual?.flankers.includes(f)));
    });
  }

  private clearTripleTeamUltVisual(withBurst = false): void {
    const u = this.tripleTeamUltVisual;
    if (!u) return;
    if (
      !u.finisherApplied &&
      u.caught &&
      this.phase === 'playing' &&
      u.target &&
      u.target.hp > 0 &&
      u.target.state !== 'ko'
    ) {
      u.finisherApplied = true;
      const remainingFrac = Math.max(0.25, 1 - u.stagedTicksDone * 0.15);
      const remainingDamage = Math.max(1, Math.round(u.totalDamage * remainingFrac));
      this.applyHit(
        u.lead,
        u.target,
        {
          baseDamage: remainingDamage,
          knockback: u.isTriple ? 36 : 30,
          launchY: u.isTriple ? 23 : 19,
          guardDamage: 999,
          hakiGain: 0,
          unblockable: true,
          guardBreak: true,
          burn: false,
          hakiLightning: true,
          hitstopKey: 'ultimate',
          hitstopFrames: 8,
          hitPos: u.impactPos,
          isUltimate: true,
          disableComboProration: true,
        },
        performance.now(),
        0
      );
      if (withBurst) {
        this.arena?.spawnGroundCrack(u.impactPos, u.isTriple ? 2.4 : 1.9, 0xfacc15);
        this.vfx.spawnFireExplosion(u.impactPos, u.lead.getFormAccentHex(), u.isTriple ? 1.55 : 1.25);
        this.cameraRig?.addTrauma(0.75);
      }
    }
    if (withBurst && u.lead.state === 'ultimate') {
      u.lead.activeAttack = null;
      u.lead.elasticLimbs?.cancelAll();
      u.lead.rig.setLimbStretch('none', 1);
      if (u.lead.hp > 0) {
        u.lead.state = 'idle';
      }
    }
    for (const flanker of u.flankers) {
      if (withBurst) {
        this.vfx.spawnJumpForceTagBurst(flanker.position, flanker.getFormAccentHex());
      }
      flanker.activeAttack = null;
      flanker.elasticLimbs?.cancelAll();
      flanker.rig.setLimbStretch('none', 1);
      flanker.velocity.set(0, 0, 0);
      if (flanker.hp > 0 && flanker.state !== 'ko') {
        flanker.state = 'idle';
      }
    }
    this.tripleTeamUltVisual = null;
    if (u.elapsed < UNION.blow) this.unionStage.clear();
    this.syncSquadVisibility();
  }

  private clearActiveAssists(): void {
    if (this.p1Assist) {
      this.p1Assist.fighter.activeAttack = null;
      this.p1Assist.fighter.elasticLimbs?.cancelAll();
      this.p1Assist = null;
    }
    if (this.p2Assist) {
      this.p2Assist.fighter.activeAttack = null;
      this.p2Assist.fighter.elasticLimbs?.cancelAll();
      this.p2Assist = null;
    }
    this.clearTripleTeamUltVisual();
    this.syncSquadVisibility();
  }

  private createFighterCallbacks() {
    return {
      onFloatingText: (
        worldPos: THREE.Vector3,
        text: string,
        color: string,
        scale = 1,
        subtext?: string
      ) => this.spawnFloatingText(worldPos, text, color, scale, subtext),
      onBanner: (title: string, subtitle: string, accent: string) =>
        this.showBanner(title, subtitle, accent),
      onCameraZoom: (pos: THREE.Vector3, yaw: number, duration: number, dist?: number) => {
        if (!this.isMobaRiftMode()) {
          this.cameraRig.triggerCinematicZoom(pos, yaw, duration, dist);
        }
      },
      onCameraTrauma: (amount: number) => this.cameraRig.addTrauma(amount),
      onImpactFrame: (mode: 'invert' | 'bw', durationMs: number, soft = false) => {
        if (this.isMobaRiftMode()) {
          if (this.screenFlashesEnabled) {
            this.triggerChromaticPunch(0.005, 0.18);
          }
          this.cameraRig.addTrauma(0.28);
          return;
        }
        if (soft) {
          // Transformation: soft veil + speed lines. The black/white scene filter turned the screen pure white.
          this.screenFxExplicitAtMs = performance.now();
          this.defaultImpactCenter(_screenFxPt);
          this.ensureScreenFx()?.transformFlash(_screenFxPt.x, _screenFxPt.y);
        } else {
          this.fireScreenImpactFrame(mode, null, null, mode === 'invert' ? 0.9 : 0.7);
        }
        if (!this.screenFlashesEnabled) return;
        this.impactFrameMode = mode;
        this.impactFrameTimer = durationMs / 1000;
        if (soft) this.screenFxSeenImpactTimer = this.impactFrameTimer;
        this.triggerChromaticPunch(0.007, 0.24);
      },
      onPropImpact: (pos: THREE.Vector3, radius: number, damage: number) => {
        if (!this.isMobaRiftMode() && this.arena.checkPropImpact(pos, radius, damage)) {
          this.sound.playPunchHeavy();
          this.cameraRig.addTrauma(0.25);
        }
      },
      onGroundImpact: (pos: THREE.Vector3, scale: number, glowHex: number, drawn = false) => {
        if (this.isMobaRiftMode()) {
          if (drawn) return;
          const gy = this.mobaArena?.sampleGroundY(pos.x, pos.z) ?? pos.y;
          _mobaFxPos.set(pos.x, gy + 0.16, pos.z);
          this.vfx.spawnShockwave(
            _mobaFxPos,
            glowHex,
            Math.max(0.75, scale * 0.18),
            Math.max(4.6, scale * 1.2),
            0.38
          );
          this.vfx.spawnHitBurst(_mobaFxPos, true, glowHex, scale >= 4.2);
          this.rapierWorld.spawnPhysicalDebrisBurst(_mobaFxPos, 8, 0x94a3b8, glowHex, 12);
          return;
        }
        if (!drawn) {
          this.arena.spawnGroundCrack(pos, scale, glowHex);
          this.rapierWorld.spawnPhysicalDebrisBurst(pos, 8, 0x94a3b8, glowHex, 12);
        }
        const gear5Active =
          this.p1?.currentForm?.id === 'luffy_gear5' ||
          this.p2?.currentForm?.id === 'luffy_gear5';
        if (gear5Active) {
          this.arena.rubberShader.spawnImpulse(pos, Math.max(6.2, scale * 1.45), 1.0);
        }
      },
      onTriggerUltimateCinematic: (
        casterSlot: 1 | 2,
        skillName: string,
        subtitle: string,
        accent: string,
        aimed = false
      ) => {
        if (this.inspectionStudio) return;
        const caster = casterSlot === 1 ? this.p1 : this.p2;
        const victim = casterSlot === 1 ? this.p2 : this.p1;
        const cid = caster.spec.id as string;
        const isCasterGear5 =
          caster.currentForm?.id === 'luffy_gear5' ||
          (caster.spec.id === 'luffy' && caster.formIndex === 4) ||
          (caster.spec.id === 'luffy_post_ts' && caster.formIndex >= 4);
        const isCasterBoundmanKingKong =
          (cid === 'luffy' || cid === 'luffy_post_ts') &&
          caster.formIndex === 3 &&
          caster.subMode === 'boundman';
        const ultDuration = isCasterBoundmanKingKong ? 2.85 : 2.65;
        if (aimed) {
          // Play the original HUD movie only. The targeted cast already owns its
          // camera, timeline and network event. Never start a second attack/QTE.
          if (this.isMobaRiftMode() && casterSlot!==1) return;
          if (casterSlot===2) this.p2UltCastsThisRound++;
          const attack=caster.activeAttack;
          this.cinematic={
            castSequence: ++this.castSequence,
            impactSec: attack?.targeted?.cast.spec.windup,
            active:true, aimed:true, casterSlot, characterId:caster.spec.id,
            casterName:caster.spec.name, formIndex:caster.formIndex, subMode:caster.subMode,
            skillName,subtitle,accent,isGear5:isCasterGear5,elapsed:attack?.elapsed ?? 0,duration:ultDuration,
          };
          this.emitHudImmediate();
          return;
        }
        if (this.isMobaRiftMode()) {
          if (caster) {
            const gy = this.mobaArena?.sampleGroundY(caster.position.x, caster.position.z) ?? 0;
            _mobaFxPos.set(caster.position.x, gy + 0.2, caster.position.z);
            const hex = Number.parseInt(accent.replace('#', ''), 16) || caster.getFormAccentHex();
            this.vfx.spawnEnergyPillar(_mobaFxPos, hex, 2.2, 18.0, 0.56);
            this.vfx.spawnConquerorTransformCataclysm(_mobaFxPos, 9.2, hex, 8);
            this.vfx.spawnHakiLightningBurst(_mobaFxPos, 10, hex);
            this.vfx.spawnShockwave(_mobaFxPos, hex, 1.1, 10.5, 0.45);
            this.cameraRig.addTrauma(0.62);
            this.spawnFloatingText(
              caster.position,
              skillName.toUpperCase(),
              accent,
              1.32,
              subtitle ? subtitle.toUpperCase() : undefined
            );
            if (casterSlot === 1) {
              this.cinematic = {
                active: true,
                casterSlot,
                characterId: caster.spec.id,
                casterName: caster.spec.name,
                formIndex: caster.formIndex,
                subMode: caster.subMode,
                skillName,
                subtitle,
                accent,
                isGear5: isCasterGear5,
                elapsed: 0,
                duration: ultDuration,
              };
              this.emitHudImmediate();
            }
          }
          return;
        }
        if (casterSlot === 2) {
          this.p2UltCastsThisRound += 1;
        }
        this.cinematic = {
          active: true,
          casterSlot,
          characterId: caster.spec.id,
          casterName: caster.spec.name,
          formIndex: caster.formIndex,
          subMode: caster.subMode,
          skillName,
          subtitle,
          accent,
          isGear5: isCasterGear5,
          elapsed: 0,
          duration: ultDuration,
        };
        const ultSpec = caster.activeSkills?.O_ult;
        const ultCamStyle =
          isCasterGear5 ||
          isCasterBoundmanKingKong ||
          (cid === 'loki_elbaf' && caster.formIndex === 2) ||
          (cid === 'fujitora_gravity' && caster.formIndex >= 1) ||
          (cid === 'enel_god' && caster.formIndex >= 1) ||
          (cid === 'ace_flame' && caster.formIndex >= 2) ||
          cid === 'akainu_magma' ||
          cid === 'kizaru_light'
            ? 'sky_colossus'
            : cid === 'bigmom_soul' ||
                (ultSpec?.range ?? 0) >= 44 ||
                (ultSpec?.aoeRadius ?? 0) >= 17.5
              ? 'wide_cataclysm'
              : 'standard';
        this.cameraRig.triggerUltimateSequence(
          caster.position,
          victim.position,
          caster.facingYaw,
          ultDuration,
          ultCamStyle,
          caster.getRenderedWorldHeight()
        );
        this.triggerChromaticPunch(0.0085, 0.32);

        // Broadcast local P1 Ultimate cast immediately in Online PvP so the opponent sees our full Sakuga Cinema & Future Sight QTE!
        if (
          this.onlineMode &&
          casterSlot === 1 &&
          !this.suppressOnlineUltEmit &&
          this.isLocalRelayActive()
        ) {
          this.p2UltPreCastHp = victim.hp;
          const ultPayload: UltimateCastNetPayload = {
            skillName,
            subtitle,
            accent,
            formIndex: caster.formIndex,
            subMode: caster.subMode,
            characterId: caster.spec.id,
          };
          this.emitLocalCombatSyncNow({
            forceState: 'ultimate',
            ultimateCast: ultPayload,
          });
        }

        // Kenbunshoku ("Haki Quan Sát Cấp Cao · Thấu Thị Tương Lai") Ultimate Dodge QTE check
        const defender = victim;
        const eligible =
          this.kenbunshokuPromptEnabled &&
          this.phase === 'playing' &&
          defender.rage >= 150 &&
          defender.state !== 'ko' &&
          defender.state !== 'ultimate' &&
          !this.observationQte;
        if (eligible) {
          const isHumanDefender =
            defender.slot === 1 || (this.mode === '2p_local' && !this.onlineMode);
          if (isHumanDefender) {
            if (this.hasAdvancedObservationHaki) {
              // Case A: Purchased Advanced Observation Haki -> 1.45s bottom-center Future Sight prompt
              this.observationQte = {
                active: true,
                phase: 'prompt',
                lockedNotice: false,
                defenderSlot: defender.slot,
                casterSlot,
                isHumanDefender: true,
                stageTimeLeft: 1.45,
                stageDuration: 1.45,
                sequence: [],
                sequenceIndex: 0,
                dragValue: 0,
                dragZoneStart: 0.5,
                dragZoneEnd: 0.66,
                timingRing: 1.0,
                timingTargetMin: 0.3,
                timingTargetMax: 0.42,
                rageCost: 150,
                holdingDragKey: false,
                createdAtMs: performance.now(),
              };
            } else {
              // Case B: Not yet purchased -> non-intrusive 1.6s locked Future Sight notice pill at bottom letterbox
              this.observationQte = {
                active: true,
                phase: 'prompt',
                lockedNotice: true,
                defenderSlot: defender.slot,
                casterSlot,
                isHumanDefender: true,
                stageTimeLeft: 1.6,
                stageDuration: 1.6,
                sequence: [],
                sequenceIndex: 0,
                dragValue: 0,
                dragZoneStart: 0.5,
                dragZoneEnd: 0.66,
                timingRing: 1.0,
                timingTargetMin: 0.3,
                timingTargetMax: 0.42,
                rageCost: 150,
                holdingDragKey: false,
                createdAtMs: performance.now(),
              };
            }
          } else if (
            !this.onlineMode &&
            (this.mode !== 'training' || this.trainingDummyMode === 'cpu_spar')
          ) {
            const chance =
              this.difficulty === 'yonko'
                ? 0.35
                : this.difficulty === 'warlord'
                  ? 0.18
                  : 0;
            if (Math.random() < chance) {
              defender.rage = Math.max(0, defender.rage - 150);
              defender.haki = (defender.rage / MAX_RAGE) * 100;
              this.executeObservationDodge(defender, caster);
            }
          }
        }
        this.emitHudImmediate();
      },
      onTriggerTsunami: (durationSec: number) => {
        if (!this.isMobaRiftMode()) {
          this.arena.triggerTsunamiFlood(durationSec);
        }
        this.sound.playWaterSplash();
        this.cameraRig.addTrauma(0.75);
      },
      onAwakeningChanged: (slot: 1 | 2, awakened: boolean) => {
        if (slot === 1) {
          this.sound.setAwakenedTempo(awakened);
        }
      },
      onFormChanged: (slot: 1 | 2) => {
        void this.refreshStudioModelOverrides(slot);
        this.emitHudImmediate();
      },
      onLogInput: (slot: 1 | 2, keys: string, label: string) => {
        if (slot === 1 && this.mode === 'training') {
          this.inputHistory.unshift({
            id: this.nextHistoryId++,
            keys,
            label,
            time: performance.now(),
          });
          if (this.inputHistory.length > 8) this.inputHistory.pop();
        }
      },
    };
  }

  private applyP1LoadoutToFighter(fighter: Fighter, charId: CharacterId): void {
    const savedLoadout = this.p1LoadoutMap.get(charId);
    if (!savedLoadout) return;
    const target = fighter as FighterLoadoutTarget;
    target.setEquippedSkin(savedLoadout.skinId);
    target.maxUnlockedFormTier = savedLoadout.maxUnlockedFormTier;
    target.setSkillVariants(savedLoadout.skill1VariantId, savedLoadout.skill2VariantId);
    target.setEquippedRunes(
      savedLoadout.equippedRuneIds,
      savedLoadout.runeLevels,
      savedLoadout.unlockedRuneRings
    );
    target.setEquippedScrolls?.(savedLoadout.equippedScrollIds ?? {});
    target.setEquippedCustomSkills?.(savedLoadout.equippedCustomSkills ?? []);
    target.setEquippedFormSkills?.(savedLoadout.equippedFormSkills ?? {});
    target.setEquippedComboTechs?.(savedLoadout.equippedComboTechs ?? []);
  }

  private parkShowcaseAvatarInLru(
    cacheKey: string | null,
    avatar: LoadedUniversalAvatar
  ): boolean {
    if (!cacheKey) return false;
    const existing = this.showcaseAvatarLruCache.get(cacheKey);
    if (existing && existing !== avatar) {
      existing.dispose();
    }
    this.showcaseAvatarLruCache.delete(cacheKey);
    this.showcaseAvatarLruCache.set(cacheKey, avatar);
    while (this.showcaseAvatarLruCache.size > GameEngine.MAX_SHOWCASE_AVATAR_LRU) {
      const oldestKey = this.showcaseAvatarLruCache.keys().next().value;
      if (oldestKey === undefined) break;
      const oldest = this.showcaseAvatarLruCache.get(oldestKey);
      this.showcaseAvatarLruCache.delete(oldestKey);
      if (oldest && oldest !== avatar) {
        oldest.dispose();
      }
    }
    return true;
  }

  private parkShowcaseFighterInPool(
    teamSlot: 1 | 2,
    fighter: Fighter
  ): boolean {
    if (this.phase === 'playing') return false;
    fighter.attachUniversalAvatar(null);
    fighter.attachCustomVrm(null);
    fighter.rig.root.visible = false;
    this.scene.remove(fighter.rig.root);
    const poolKey = `${teamSlot}:${fighter.spec.id}`;
    const existing = this.showcaseFighterPool.get(poolKey);
    if (existing && existing !== fighter) {
      existing.dispose();
      this.scene.remove(existing.rig.root);
    }
    this.showcaseFighterPool.delete(poolKey);
    this.showcaseFighterPool.set(poolKey, fighter);
    while (this.showcaseFighterPool.size > GameEngine.MAX_SHOWCASE_FIGHTER_POOL) {
      const oldestKey = this.showcaseFighterPool.keys().next().value;
      if (oldestKey === undefined) break;
      const oldest = this.showcaseFighterPool.get(oldestKey);
      this.showcaseFighterPool.delete(oldestKey);
      if (oldest && oldest !== fighter) {
        oldest.dispose();
        this.scene.remove(oldest.rig.root);
      }
    }
    return true;
  }

  private takeShowcaseFighterFromPool(
    teamSlot: 1 | 2,
    charId: CharacterId,
    excluded: Set<Fighter>
  ): Fighter | null {
    const poolKey = `${teamSlot}:${charId}`;
    const pooled = this.showcaseFighterPool.get(poolKey);
    if (!pooled || excluded.has(pooled)) return null;
    this.showcaseFighterPool.delete(poolKey);
    pooled.rig.root.visible = true;
    this.scene.add(pooled.rig.root);
    return pooled;
  }

  private disposeShowcaseAvatarLruCache(): void {
    for (const avatar of this.showcaseAvatarLruCache.values()) {
      if (
        avatar !== this.customP1UniversalAvatar &&
        avatar !== this.customP2UniversalAvatar
      ) {
        avatar.dispose();
      }
    }
    this.showcaseAvatarLruCache.clear();
    for (const f of this.showcaseFighterPool.values()) {
      if (this.p1Squad.includes(f) || this.p2Squad.includes(f)) continue;
      f.dispose();
      this.scene.remove(f.rig.root);
    }
    this.showcaseFighterPool.clear();
  }

  private disposeSquadBenchAvatars(): void {
    this.squadBenchLoadEpoch += 1;
    for (const [fighter, avatar] of this.squadBenchAvatars.entries()) {
      const attached =
        (fighter as unknown as { customUniversal?: LoadedUniversalAvatar | null })
          .customUniversal === avatar;
      if (attached) {
        fighter.attachUniversalAvatar(null);
      }
      avatar.dispose();
    }
    this.squadBenchAvatars.clear();
  }

  private async preloadSquadBenchAvatars(teamSlot?: 1 | 2): Promise<void> {
    if (this.disposed || this.inspectionStudio || !this.isUnionSquadMode()) return;
    const epoch = this.squadBenchLoadEpoch;
    const candidates: Fighter[] = [];
    if (!teamSlot || teamSlot === 1) {
      for (const f of this.p1Squad) {
        if (f !== this.p1) candidates.push(f);
      }
    }
    if (!teamSlot || teamSlot === 2) {
      for (const f of this.p2Squad) {
        if (f !== this.p2) candidates.push(f);
      }
    }
    await Promise.all(
      candidates.map(async (f) => {
        if (
          this.disposed ||
          epoch !== this.squadBenchLoadEpoch ||
          f === this.p1 ||
          f === this.p2 ||
          f.hasExternalAvatar() ||
          this.squadBenchAvatars.has(f) ||
          !hasManifestModel(f.spec.id)
        ) {
          return;
        }
        try {
          const override = await tryLoadFormModelOverride(
            f.spec.id,
            f.currentForm.id,
            f.subMode,
            f.equippedSkinId
          );
          if (!override) return;
          if (
            this.disposed ||
            epoch !== this.squadBenchLoadEpoch ||
            f === this.p1 ||
            f === this.p2 ||
            f.hasExternalAvatar() ||
            this.squadBenchAvatars.has(f)
          ) {
            override.dispose();
            return;
          }
          this.fixBogusPosedModelYaw(override);
          const formKey = resolveCanonicalFormKey(f.currentForm.id, f.subMode);
          const outfitPath = resolveActiveSkinOutfitModelPath(
            f.spec.id,
            formKey,
            f.equippedSkinId
          );
          const skinEntry =
            f.equippedSkinId && f.equippedSkinId !== 'skin_default'
              ? SKIN_CATALOG.find((s) => s.id === f.equippedSkinId)
              : undefined;
          const isGear5Form =
            formKey.toLowerCase() === 'luffy_gear5' || f.currentForm.id === 'luffy_gear5';
          const liveSkinVisual =
            !isGear5Form && !outfitPath && skinEntry?.visualOverride
              ? skinEntry.visualOverride
              : null;
          override.applySkinVisualOverride?.(liveSkinVisual);
          this.squadBenchAvatars.set(f, override);
          f.attachUniversalAvatar(override);
        } catch {
          // Non-fatal bench GLB preload skip
        }
      })
    );
  }

  private replaceSingleSquadFighter(
    teamSlot: 1 | 2,
    _prevIds: [CharacterId, CharacterId, CharacterId],
    nextIds: [CharacterId, CharacterId, CharacterId]
  ): void {
    const oldSquad = teamSlot === 1 ? this.p1Squad : this.p2Squad;
    const oldLead = oldSquad[0] ?? null;
    const reused = new Set<Fighter>();
    const created = new Set<Fighter>();
    const callbacks = this.createFighterCallbacks();
    const isTraining = this.mode === 'training';
    const nextSquad: Fighter[] = [];

    for (let i = 0; i < 3; i++) {
      const targetId = nextIds[i];
      let found: Fighter | null = null;
      for (let j = 0; j < oldSquad.length; j++) {
        const cand = oldSquad[j];
        if (!reused.has(cand) && cand.spec.id === targetId) {
          found = cand;
          reused.add(cand);
          break;
        }
      }
      if (found) {
        if (teamSlot === 1) {
          this.applyP1LoadoutToFighter(found, targetId);
        }
        nextSquad.push(found);
      } else {
        const pooled =
          this.phase !== 'playing'
            ? this.takeShowcaseFighterFromPool(teamSlot, targetId, reused)
            : null;
        if (pooled) {
          if (teamSlot === 1) {
            this.applyP1LoadoutToFighter(pooled, targetId);
          }
          pooled.resetForRound(
            teamSlot === 1 ? -5.2 : 5.2,
            teamSlot === 1 ? Math.PI / 2 : -Math.PI / 2,
            isTraining
          );
          reused.add(pooled);
          created.add(pooled);
          nextSquad.push(pooled);
        } else {
          const fresh = new Fighter(
            teamSlot,
            this.buildEnduranceCombatSpec(getCharacterSpec(targetId)),
            this.assetManager.assets,
            this.vfx,
            this.sound,
            this.projectiles,
            callbacks
          );
          if (teamSlot === 1) {
            this.applyP1LoadoutToFighter(fresh, targetId);
            fresh.setAutoFaceEnemyInRange(this.autoFaceEnemyInRange);
          }
          fresh.resetForRound(
            teamSlot === 1 ? -5.2 : 5.2,
            teamSlot === 1 ? Math.PI / 2 : -Math.PI / 2,
            isTraining
          );
          this.scene.add(fresh.rig.root);
          created.add(fresh);
          nextSquad.push(fresh);
        }
      }
    }

    const newLead = nextSquad[0];
    if (teamSlot === 1) {
      if (oldLead && oldLead !== newLead) {
        if (this.customP1Vrm) {
          oldLead.attachCustomVrm(null);
          if (this.customP1UniversalCharId === newLead.spec.id) {
            newLead.attachCustomVrm(this.customP1Vrm);
          } else if (reused.has(oldLead) === false) {
            this.customP1Vrm.container.rotation.z = 0;
            this.customP1Vrm.dispose();
            this.customP1Vrm = null;
            this.customP1UniversalCharId = null;
            this.customP1ManualUpload = false;
          }
        }
        if (this.customP1UniversalAvatar) {
          if (
            this.customP1UniversalCharId === newLead.spec.id &&
            (this.customP1ManualUpload ||
              this.customP1UniversalAvatar.sourceKey !== LUFFY_BASE_FBX_MODEL_PATH ||
              newLead.equippedSkinId === 'skin_default')
          ) {
            if (this.customP1UniversalOwner && this.customP1UniversalOwner !== newLead) {
              this.customP1UniversalOwner.attachUniversalAvatar(null);
            }
            newLead.attachUniversalAvatar(this.customP1UniversalAvatar);
            this.customP1UniversalOwner = newLead;
          } else {
            this.customP1UniversalOwner?.attachUniversalAvatar(null);
            const parkKey =
              !this.customP1ManualUpload &&
              (this.inspectionStudio || this.phase === 'title') &&
              this.customP1UniversalCharId &&
              this.customP1UniversalAvatar.sourceKey
                ? `${this.customP1UniversalCharId}|${this.customP1UniversalAvatar.formKey}|${this.customP1UniversalAvatar.sourceKey}`
                : null;
            if (!this.parkShowcaseAvatarInLru(parkKey, this.customP1UniversalAvatar)) {
              this.customP1UniversalAvatar.dispose();
            }
            this.customP1UniversalAvatar = null;
            this.customP1UniversalOwner = null;
            this.customP1UniversalCharId = null;
            this.customP1ManualUpload = false;
          }
        }
      }
    } else if (oldLead && oldLead !== newLead && this.customP2UniversalAvatar) {
      if (
        this.customP2UniversalCharId === newLead.spec.id &&
        newLead.formIndex === 0 &&
        (this.customP2UniversalAvatar.sourceKey !== LUFFY_BASE_FBX_MODEL_PATH ||
          newLead.equippedSkinId === 'skin_default')
      ) {
        if (this.customP2UniversalOwner && this.customP2UniversalOwner !== newLead) {
          this.customP2UniversalOwner.attachUniversalAvatar(null);
        }
        newLead.attachUniversalAvatar(this.customP2UniversalAvatar);
        this.customP2UniversalOwner = newLead;
      } else {
        this.customP2UniversalOwner?.attachUniversalAvatar(null);
        this.customP2UniversalAvatar.dispose();
        this.customP2UniversalAvatar = null;
        this.customP2UniversalOwner = null;
        this.customP2UniversalCharId = null;
      }
    }

    for (let i = 0; i < oldSquad.length; i++) {
      const f = oldSquad[i];
      if (reused.has(f)) continue;
      const benchAv = this.squadBenchAvatars.get(f);
      if (benchAv) {
        f.attachUniversalAvatar(null);
        benchAv.dispose();
        this.squadBenchAvatars.delete(f);
      }
      if (this.phase !== 'playing' && this.parkShowcaseFighterInPool(teamSlot, f)) {
        continue;
      }
      f.dispose();
      this.scene.remove(f.rig.root);
    }

    this.clearShowcasePreviewTimers();
    if (teamSlot === 1) {
      this.p1Squad = nextSquad;
      this.p1ActiveIdx = 0;
      this.p1 = newLead;
      this.syncP1ShipModifiers();
    } else {
      this.p2Squad = nextSquad;
      this.p2ActiveIdx = 0;
      this.p2 = newLead;
    }

    if (this.phase !== 'playing') {
      if (teamSlot === 1) {
        if (this.inspectionStudio) {
          if (created.has(newLead) || oldLead !== newLead) {
            newLead.resetForRound(0, this.studioYaw, isTraining);
          }
          newLead.position.set(0, 0, 0);
          newLead.facingYaw = this.studioYaw;
          newLead.rig.root.position.set(0, 0, 0);
          newLead.rig.root.rotation.y = this.studioYaw;
        } else {
          if (created.has(newLead) || oldLead !== newLead) {
            newLead.resetForRound(-2.35, 0.36, isTraining);
          }
          newLead.position.z = 2.2;
          newLead.rig.root.position.copy(newLead.position);
        }
      } else if (!this.inspectionStudio) {
        if (created.has(newLead) || oldLead !== newLead) {
          newLead.resetForRound(2.45, -0.4, isTraining);
        }
        newLead.position.z = 1.0;
        newLead.rig.root.position.copy(newLead.position);
      }
    }

    this.syncSquadVisibility();
    if (!(this.backgroundThrottled && this.phase === 'title' && !this.inspectionStudio)) {
      this.requestImmediateShadowUpdate();
    }
  }

  private rebuildFighters(): void {
    this.disposeSquadBenchAvatars();
    this.p1Squad[0]?.attachCustomVrm(null);
    this.customP1UniversalOwner?.attachUniversalAvatar(null);
    this.customP2UniversalOwner?.attachUniversalAvatar(null);
    this.p1Squad[0]?.attachUniversalAvatar(null);
    this.p2Squad[0]?.attachUniversalAvatar(null);
    this.customP1UniversalOwner = null;
    this.customP2UniversalOwner = null;
    for (const f of this.p1Squad) {
      f.dispose();
      this.scene.remove(f.rig.root);
    }
    for (const f of this.p2Squad) {
      f.dispose();
      this.scene.remove(f.rig.root);
    }
    this.p1Squad = [];
    this.p2Squad = [];
    this.p1Assist = null;
    this.p2Assist = null;
    this.tripleTeamUltVisual = null;
    this.p1ActiveIdx = 0;
    this.p2ActiveIdx = 0;
    this.localRelayTeam1ActiveIdx = 0;
    this.localRelayTeam2ActiveIdx = 0;
    this.localRelayPendingReqs = [];
    this.localRelaySwapCooldownSec = 0;
    this.localRelayBotAcceptTimer = 0;
    this.localRelayBotWantInCooldown = 0;
    this.p1SwitchCd = 0;
    this.p2SwitchCd = 0;
    this.p1AssistCd = 0;
    this.p2AssistCd = 0;

    const callbacks = this.createFighterCallbacks();

    this.clearShowcasePreviewTimers();
    this.p1CharId = this.p1SquadIds[0];
    this.p2CharId = this.p2SquadIds[0];

    const squadCount =
      this.teamFormat === '1v1' && !this.isRelayDuelMode() && !this.isMobaRiftMode()
        ? 1
        : 3;
    for (let i = 0; i < squadCount; i++) {
      const f1 = new Fighter(
        1,
        this.buildEnduranceCombatSpec(getCharacterSpec(this.p1SquadIds[i])),
        this.assetManager.assets,
        this.vfx,
        this.sound,
        this.projectiles,
        callbacks
      );
      this.applyP1LoadoutToFighter(f1, this.p1SquadIds[i]);
      if (
        i === 0 &&
        this.customP1UniversalAvatar &&
        this.customP1UniversalCharId === this.p1SquadIds[0] &&
        (this.customP1ManualUpload ||
          this.customP1UniversalAvatar.sourceKey !== LUFFY_BASE_FBX_MODEL_PATH ||
          f1.equippedSkinId === 'skin_default')
      ) {
        f1.attachUniversalAvatar(this.customP1UniversalAvatar);
        this.customP1UniversalOwner = f1;
      } else if (i === 0 && this.customP1Vrm && this.customP1UniversalCharId === this.p1SquadIds[0]) {
        f1.attachCustomVrm(this.customP1Vrm);
      }
      this.p1Squad.push(f1);
      this.scene.add(f1.rig.root);

      const f2 = new Fighter(
        2,
        this.buildEnduranceCombatSpec(getCharacterSpec(this.p2SquadIds[i])),
        this.assetManager.assets,
        this.vfx,
        this.sound,
        this.projectiles,
        callbacks
      );
      if (
        i === 0 &&
        this.customP2UniversalAvatar &&
        this.customP2UniversalCharId === this.p2SquadIds[0] &&
        f2.formIndex === 0 &&
        (this.customP2UniversalAvatar.sourceKey !== LUFFY_BASE_FBX_MODEL_PATH ||
          f2.equippedSkinId === 'skin_default')
      ) {
        f2.attachUniversalAvatar(this.customP2UniversalAvatar);
        this.customP2UniversalOwner = f2;
      }
      this.p2Squad.push(f2);
      this.scene.add(f2.rig.root);
    }

    this.p1 = this.p1Squad[0];
    this.p2 = this.p2Squad[0];
    this.syncP1ShipModifiers();

    const isTraining = this.mode === 'training';
    for (const f1 of this.p1Squad) f1.resetForRound(-5.2, Math.PI / 2, isTraining);
    for (const f2 of this.p2Squad) f2.resetForRound(5.2, -Math.PI / 2, isTraining);

    if (this.phase !== 'playing') {
      if (this.inspectionStudio) {
        this.p1.resetForRound(0, this.studioYaw, isTraining);
        this.p1.position.set(0, 0, 0);
        this.p1.rig.root.position.set(0, 0, 0);
        this.p1.rig.root.rotation.y = this.studioYaw;
      } else {
        this.p1.resetForRound(-2.35, 0.36, isTraining);
        this.p1.position.z = 2.2;
        this.p1.rig.root.position.copy(this.p1.position);
        this.p2.resetForRound(2.45, -0.4, isTraining);
        this.p2.position.z = 1.0;
        this.p2.rig.root.position.copy(this.p2.position);
      }
    }

    this.syncSquadVisibility();
    this.requestImmediateShadowUpdate();
    void this.refreshStudioModelOverrides();
  }

  public async loadCustomVrmForP1(source: File | string): Promise<void> {
    try {
      this.sound.unlock();
      const fileName = typeof source === 'string' ? source : source.name;
      const lower = fileName.toLowerCase();
      if (
        lower.endsWith('.glb') ||
        lower.endsWith('.gltf') ||
        lower.endsWith('.fbx')
      ) {
        const uniAvatar = await loadUniversalAnimeAvatar({
          source,
          fileName,
          formKey: `${this.p1CharId}_custom`,
          targetHeight: this.p1CharId === 'kaido' ? 3.45 : 2.45,
          rimHex: '#38bdf8',
        });
        if (this.disposed) {
          uniAvatar.dispose();
          return;
        }
        this.clearCustomVrmForP1();
        this.customP1UniversalAvatar = uniAvatar;
        this.customP1UniversalOwner = this.p1 ?? null;
        this.customP1UniversalCharId = this.p1CharId;
        this.customP1ManualUpload = true;
        this.p1?.attachUniversalAvatar(uniAvatar);
        this.sound.playHakiClash();
        if (this.p1) {
          this.vfx.spawnShockwave(this.p1.position, 0x38bdf8, 0.8, 6.2, 0.42);
          this.showBanner('3D ANIME MODEL LOADED!', uniAvatar.name, '#38bdf8');
        }
        this.emitHud();
        return;
      }

      const avatar = await loadVrmAvatar(source);
      if (this.disposed) {
        avatar.dispose();
        return;
      }
      this.clearCustomVrmForP1();
      this.customP1Vrm = avatar;
      this.customP1UniversalCharId = this.p1CharId;
      this.customP1ManualUpload = true;
      this.p1?.attachCustomVrm(avatar);
      this.sound.playHakiClash();
      if (this.p1) {
        this.vfx.spawnShockwave(this.p1.position, 0x38bdf8, 0.8, 6.2, 0.42);
        this.showBanner('CUSTOM VRM LOADED!', avatar.name, '#38bdf8');
      }
      this.emitHud();
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Invalid 3D model file';
      this.showBanner('MODEL LOAD FAILED', msg, '#ef4444');
      this.emitHud();
    }
  }

  public clearCustomVrmForP1(): void {
    let hadAny = false;
    if (this.customP1Vrm) {
      this.p1?.attachCustomVrm(null);
      this.customP1Vrm.dispose();
      this.customP1Vrm = null;
      hadAny = true;
    }
    if (this.customP1UniversalAvatar) {
      this.customP1UniversalOwner?.attachUniversalAvatar(null);
      this.p1?.attachUniversalAvatar(null);
      this.customP1UniversalAvatar.dispose();
      this.customP1UniversalAvatar = null;
      this.customP1UniversalOwner = null;
      hadAny = true;
    }
    this.customP1UniversalCharId = null;
    this.customP1ManualUpload = false;
    if (hadAny) {
      this.sound.playUiClick(0.95);
      this.emitHud();
    }
  }

  private clearSlotModelRetry(slot: 1 | 2): void {
    const existing = this.slotModelRetryTimers[slot];
    if (existing !== null) {
      window.clearTimeout(existing);
      this.slotModelRetryTimers[slot] = null;
    }
  }

  private scheduleSlotModelRetry(slot: 1 | 2, retryKey: string): boolean {
    const meta = this.slotModelRetryMeta[slot];
    if (meta.key !== retryKey) {
      meta.key = retryKey;
      meta.count = 0;
    }
    if (meta.count >= 4) return false;
    meta.count += 1;
    const delayMs = meta.count === 1 ? 800 : meta.count === 2 ? 1600 : meta.count === 3 ? 3000 : 5000;
    this.clearSlotModelRetry(slot);
    this.slotModelRetryTimers[slot] = window.setTimeout(() => {
      this.slotModelRetryTimers[slot] = null;
      if (!this.disposed) {
        void this.refreshStudioModelOverrides(slot);
      }
    }, delayMs);
    return true;
  }

  private async syncSlotModelOverride(
    slot: 1 | 2,
    manifest: ModelManifestFile
  ): Promise<void> {
    if (this.disposed) return;
    const fighter = slot === 1 ? this.p1 : this.p2;
    if (!fighter) return;
    if (slot === 1 && this.customP1Vrm) return;

    if (slot === 1) {
      this.p1ModelAbort?.abort();
      this.p1ModelAbort = null;
    }

    const reqVersion =
      slot === 1 ? ++this.p1ModelReqVersion : ++this.p2ModelReqVersion;
    const currentAvatar =
      slot === 1 ? this.customP1UniversalAvatar : this.customP2UniversalAvatar;
    const currentOwner =
      slot === 1 ? this.customP1UniversalOwner : this.customP2UniversalOwner;
    const currentCharId =
      slot === 1 ? this.customP1UniversalCharId : this.customP2UniversalCharId;
    const isManualUpload = slot === 1 && this.customP1ManualUpload;

    const formKey = resolveCanonicalFormKey(fighter.currentForm.id, fighter.subMode);
    const retryKey = `${fighter.spec.id}:${formKey}:${fighter.equippedSkinId}`;
    const rawManifestPath =
      resolveManifestBaseEntryForForm(manifest, fighter.spec.id, formKey)?.modelPath ??
      manifest.forms[formKey]?.modelPath ??
      null;
    const outfitPath = resolveActiveSkinOutfitModelPath(
      fighter.spec.id,
      formKey,
      fighter.equippedSkinId
    );
    const expectedPath =
      outfitPath ??
      (fighter.equippedSkinId !== 'skin_default' && rawManifestPath === LUFFY_BASE_FBX_MODEL_PATH
        ? null
        : rawManifestPath);
    const expectsExternalModel = expectedPath !== null || hasManifestModel(fighter.spec.id);
    const skinEntry =
      fighter.equippedSkinId && fighter.equippedSkinId !== 'skin_default'
        ? SKIN_CATALOG.find((s) => s.id === fighter.equippedSkinId)
        : undefined;
    const isGear5Form =
      formKey.toLowerCase() === 'luffy_gear5' ||
      fighter.currentForm.id === 'luffy_gear5';
    const liveSkinVisual =
      !isGear5Form && !outfitPath && skinEntry?.visualOverride
        ? skinEntry.visualOverride
        : null;

    const alreadyMatches =
      Boolean(currentAvatar) &&
      currentOwner === fighter &&
      currentCharId === fighter.spec.id &&
      (isManualUpload ||
        (expectedPath !== null && currentAvatar?.sourceKey === expectedPath));

    if (alreadyMatches) {
      this.clearSlotModelRetry(slot);
      this.slotModelRetryMeta[slot] = { key: retryKey, count: 0 };
      currentAvatar?.applySkinVisualOverride?.(liveSkinVisual);
      return;
    }

    const canUseShowcaseLru =
      slot === 1 && !isManualUpload && (this.inspectionStudio || this.phase === 'title');
    const targetShowcaseCacheKey =
      canUseShowcaseLru && expectedPath
        ? `${fighter.spec.id}|${formKey}|${expectedPath}`
        : null;
    const currentShowcaseCacheKey =
      canUseShowcaseLru &&
      currentAvatar &&
      currentCharId &&
      currentAvatar.sourceKey
        ? `${currentCharId}|${currentAvatar.formKey}|${currentAvatar.sourceKey}`
        : null;

    // 0.0ms INSTANT HIT: reuse already-cloned & shader-compiled GPU avatar from Showcase LRU!
    if (targetShowcaseCacheKey && this.showcaseAvatarLruCache.has(targetShowcaseCacheKey)) {
      const cachedAvatar = this.showcaseAvatarLruCache.get(targetShowcaseCacheKey)!;
      this.showcaseAvatarLruCache.delete(targetShowcaseCacheKey);
      this.clearSlotModelRetry(slot);
      this.slotModelRetryMeta[slot] = { key: retryKey, count: 0 };
      cachedAvatar.applySkinVisualOverride?.(liveSkinVisual);

      if (currentAvatar && currentAvatar !== cachedAvatar) {
        if (currentOwner && currentOwner !== fighter) {
          currentOwner.attachUniversalAvatar(null);
        }
        fighter.attachUniversalAvatar(cachedAvatar);
        if (!this.parkShowcaseAvatarInLru(currentShowcaseCacheKey, currentAvatar)) {
          currentAvatar.dispose();
        }
      } else {
        fighter.attachUniversalAvatar(cachedAvatar);
      }
      this.customP1UniversalAvatar = cachedAvatar;
      this.customP1UniversalOwner = fighter;
      this.customP1UniversalCharId = fighter.spec.id;
      this.customP1ManualUpload = false;
      this.studioBoundsCache = null;
      if (this.inspectionStudio) {
        fighter.facingYaw = this.studioYaw;
        fighter.rig.root.rotation.y = this.studioYaw;
      }
      this.requestImmediateShadowUpdate();
      this.emitHudImmediate();
      return;
    }

    const isSameHeroAndOwner =
      Boolean(currentAvatar) &&
      currentOwner === fighter &&
      currentCharId === fighter.spec.id;

    // Only detach upfront when switching to a DIFFERENT hero/owner (never flash blocky box rig on same-hero form/skin swap!)
    if (currentAvatar && !isManualUpload && !isSameHeroAndOwner) {
      if (expectsExternalModel) {
        fighter.setAwaitingExternalModel(true);
      }
      if (currentOwner && hasManifestModel(currentOwner.spec.id)) {
        currentOwner.setAwaitingExternalModel(true);
      }
      currentOwner?.attachUniversalAvatar(null);
      if (!this.parkShowcaseAvatarInLru(currentShowcaseCacheKey, currentAvatar)) {
        currentAvatar.dispose();
      }
      if (slot === 1) {
        this.customP1UniversalAvatar = null;
        this.customP1UniversalOwner = null;
        this.customP1UniversalCharId = null;
        this.emitHud();
      } else {
        this.customP2UniversalAvatar = null;
        this.customP2UniversalOwner = null;
        this.customP2UniversalCharId = null;
      }
    } else if (!currentAvatar && expectsExternalModel) {
      fighter.setAwaitingExternalModel(true);
    }

    let controller: AbortController | null = null;
    if (slot === 1 && typeof AbortController !== 'undefined') {
      controller = new AbortController();
      this.p1ModelAbort = controller;
    }
    this.slotModelInFlight[slot] = true;
    let override: LoadedUniversalAvatar | null = null;
    try {
      override = await tryLoadFormModelOverride(
        fighter.spec.id,
        fighter.currentForm.id,
        fighter.subMode,
        fighter.equippedSkinId,
        controller?.signal
      );
    } catch {
      override = null;
    } finally {
      if (slot === 1 && controller && this.p1ModelAbort === controller) {
        this.p1ModelAbort = null;
      }
      const latestNow = slot === 1 ? this.p1ModelReqVersion : this.p2ModelReqVersion;
      if (reqVersion === latestNow) {
        this.slotModelInFlight[slot] = false;
      }
    }
    const latestVersion =
      slot === 1 ? this.p1ModelReqVersion : this.p2ModelReqVersion;
    const currentLead = slot === 1 ? this.p1 : this.p2;
    if (
      controller?.signal.aborted ||
      this.disposed ||
      currentLead !== fighter ||
      reqVersion !== latestVersion
    ) {
      override?.dispose();
      return;
    }

    if (override) {
      this.clearSlotModelRetry(slot);
      this.slotModelRetryMeta[slot] = { key: retryKey, count: 0 };
      this.fixBogusPosedModelYaw(override);
      override.applySkinVisualOverride?.(liveSkinVisual);

      // Pre-compile WebGL shaders asynchronously BEFORE attaching to eliminate first-frame outfit swap hitch
      let didAsyncCompile = false;
      if (
        !this.isSoftwareGl &&
        slot === 1 &&
        typeof this.renderer.compileAsync === 'function' &&
        !this.disposed
      ) {
        try {
          await this.compileInto(override.container, this.shouldUseComposer());
          didAsyncCompile = true;
        } catch {
          // Non-fatal: fallback to standard first-frame shader compile
        }
        const postCompileLatest = this.p1ModelReqVersion;
        if (
          controller?.signal.aborted ||
          this.disposed ||
          this.p1 !== fighter ||
          reqVersion !== postCompileLatest
        ) {
          override.dispose();
          return;
        }
      }

      const benchAv = this.squadBenchAvatars.get(fighter);
      if (benchAv) {
        fighter.attachUniversalAvatar(null);
        benchAv.dispose();
        this.squadBenchAvatars.delete(fighter);
      }
      const staleAvatar =
        slot === 1 ? this.customP1UniversalAvatar : this.customP2UniversalAvatar;
      const staleOwner =
        slot === 1 ? this.customP1UniversalOwner : this.customP2UniversalOwner;
      const staleCharId =
        slot === 1 ? this.customP1UniversalCharId : this.customP2UniversalCharId;
      const staleCacheKey =
        canUseShowcaseLru && staleAvatar && staleCharId && staleAvatar.sourceKey
          ? `${staleCharId}|${staleAvatar.formKey}|${staleAvatar.sourceKey}`
          : null;
      if (staleAvatar) {
        if (staleOwner && staleOwner !== fighter) {
          staleOwner.attachUniversalAvatar(null);
        }
        fighter.attachUniversalAvatar(override);
        if (!this.parkShowcaseAvatarInLru(staleCacheKey, staleAvatar)) {
          staleAvatar.dispose();
        }
      } else {
        fighter.attachUniversalAvatar(override);
      }
      if (slot === 1) {
        this.customP1UniversalAvatar = override;
        this.customP1UniversalOwner = fighter;
        this.customP1UniversalCharId = fighter.spec.id;
        this.customP1ManualUpload = false;
        this.studioBoundsCache = null;
        if (this.inspectionStudio) {
          fighter.facingYaw = this.studioYaw;
          fighter.rig.root.rotation.y = this.studioYaw;
        }
        if (!didAsyncCompile && !this.isSoftwareGl) {
          this.warmCompileTarget(override.container);
        }
        this.requestImmediateShadowUpdate();
        this.emitHudImmediate();
      } else {
        this.customP2UniversalAvatar = override;
        this.customP2UniversalOwner = fighter;
        this.customP2UniversalCharId = fighter.spec.id;
        this.warmCompileTarget(override.container);
        this.requestImmediateShadowUpdate();
      }
    } else if (expectsExternalModel && !isManualUpload) {
      // Transient GLB load/network miss for a hero that DOES have a real 3D model:
      // Keep any existing same-hero 3D avatar (or keep blocky rig hidden) and auto-retry cleanly!
      if (!isSameHeroAndOwner) {
        fighter.setAwaitingExternalModel(true);
      }
      const scheduled = this.scheduleSlotModelRetry(slot, retryKey);
      if (!scheduled && !isSameHeroAndOwner) {
        // Exhausted all retries — only now allow fallback so character isn't invisible forever offline
        fighter.setAwaitingExternalModel(false);
      }
    } else {
      const staleAvatar =
        slot === 1 ? this.customP1UniversalAvatar : this.customP2UniversalAvatar;
      const staleOwner =
        slot === 1 ? this.customP1UniversalOwner : this.customP2UniversalOwner;
      const staleManual = slot === 1 && this.customP1ManualUpload;
      if (staleAvatar && !staleManual) {
        const benchAv = this.squadBenchAvatars.get(fighter);
        if (benchAv) {
          fighter.attachUniversalAvatar(null);
          benchAv.dispose();
          this.squadBenchAvatars.delete(fighter);
        }
        if (staleOwner && staleOwner !== fighter) {
          staleOwner.attachUniversalAvatar(null);
        }
        fighter.setAwaitingExternalModel(false);
        fighter.attachUniversalAvatar(null);
        staleAvatar.dispose();
        if (slot === 1) {
          this.customP1UniversalAvatar = null;
          this.customP1UniversalOwner = null;
          this.customP1UniversalCharId = null;
          this.studioBoundsCache = null;
          this.emitHudImmediate();
        } else {
          this.customP2UniversalAvatar = null;
          this.customP2UniversalOwner = null;
          this.customP2UniversalCharId = null;
        }
      } else {
        fighter.setAwaitingExternalModel(false);
      }
    }
  }

  public refreshStudioModelOverrides(slot?: 1 | 2): Promise<void> {
    if (this.disposed || !this.p1) return Promise.resolve();
    const bit = slot === 1 ? 1 : slot === 2 ? 2 : 3;
    this.pendingModelRefreshMask |= bit;
    return new Promise<void>((resolve) => {
      this.pendingModelRefreshResolvers.push(resolve);
      if (!this.modelRefreshQueued) {
        this.modelRefreshQueued = true;
        queueMicrotask(() => {
          void this.flushPendingModelOverrides();
        });
      }
    });
  }

  private async flushPendingModelOverrides(): Promise<void> {
    const mask = this.pendingModelRefreshMask;
    this.pendingModelRefreshMask = 0;
    this.modelRefreshQueued = false;
    const resolvers = this.pendingModelRefreshResolvers.splice(
      0,
      this.pendingModelRefreshResolvers.length
    );

    if (this.disposed || !this.p1 || mask === 0) {
      for (const res of resolvers) res();
      return;
    }

    if (this.backgroundThrottled && this.phase === 'title' && !this.inspectionStudio) {
      this.deferredModelRefreshMask |= mask;
      for (const res of resolvers) res();
      return;
    }

    const doSlot1 = (mask & 1) !== 0;
    const doSlot2 = (mask & 2) !== 0;

    try {
      const manifest = await loadModelManifest();
      if (this.disposed) return;
      if (doSlot1 && doSlot2) {
        await Promise.all([
          this.syncSlotModelOverride(1, manifest),
          this.syncSlotModelOverride(2, manifest),
        ]);
      } else if (doSlot1) {
        await this.syncSlotModelOverride(1, manifest);
      } else if (doSlot2) {
        await this.syncSlotModelOverride(2, manifest);
      }
      if (this.phase === 'playing' && !this.inspectionStudio && doSlot2 && !this.mobaRiftActive) {
        prewarmFighterFormModels([this.p1CharId, this.p2CharId]);
      }
      if (this.phase === 'playing' && this.isUnionSquadMode() && !this.inspectionStudio) {
        void this.preloadSquadBenchAvatars();
      }
    } catch {
      // Transient manifest error: schedule self-healing retry instead of exposing blocky procedural rig!
      if (doSlot1) {
        const f1 = this.p1;
        if (f1 && hasManifestModel(f1.spec.id)) {
          this.scheduleSlotModelRetry(1, `${f1.spec.id}:manifest`);
        } else {
          f1?.setAwaitingExternalModel(false);
        }
      }
      if (doSlot2) {
        const f2 = this.p2;
        if (f2 && hasManifestModel(f2.spec.id)) {
          this.scheduleSlotModelRetry(2, `${f2.spec.id}:manifest`);
        } else {
          f2?.setAwaitingExternalModel(false);
        }
      }
    } finally {
      for (const res of resolvers) res();
    }
  }

  public applyPlayerLoadout(
    fighterId: CharacterId,
    loadout: {
      skinId: string;
      maxUnlockedFormTier: number;
      skill1VariantId: string;
      skill2VariantId: string;
      equippedRuneIds?: (string | null)[];
      runeLevels?: Record<string, number>;
      unlockedRuneRings?: number;
      equippedScrollIds?: Partial<Record<ScrollSlot, string>>;
      equippedCustomSkills?: CustomSkillBinding[];
      equippedFormSkills?: Record<string, CustomSkillBinding[]>;
      equippedComboTechs?: string[];
      masteryLevel?: number;
    }
  ): void {
    this.p1LoadoutMap.set(fighterId, loadout);
    if (typeof loadout.masteryLevel === 'number' && Number.isFinite(loadout.masteryLevel)) {
      this.p1MasteryLevels.set(fighterId, Math.max(0, Math.min(10, Math.floor(loadout.masteryLevel))));
    }
    for (const f of this.p1Squad) {
      if (f.spec.id === fighterId) {
        const target = f as FighterLoadoutTarget;
        target.setEquippedSkin(loadout.skinId);
        target.maxUnlockedFormTier = loadout.maxUnlockedFormTier;
        target.setSkillVariants(loadout.skill1VariantId, loadout.skill2VariantId);
        target.setEquippedRunes(
          loadout.equippedRuneIds,
          loadout.runeLevels,
          loadout.unlockedRuneRings
        );
        target.setEquippedScrolls?.(loadout.equippedScrollIds ?? {});
        target.setEquippedCustomSkills?.(loadout.equippedCustomSkills ?? []);
        target.setEquippedFormSkills?.(loadout.equippedFormSkills ?? {});
        target.setEquippedComboTechs?.(loadout.equippedComboTechs ?? []);
      }
    }
    void this.refreshStudioModelOverrides(1);
    this.emitHud();
  }

  public setEquippedPet(petId: string | null, level = 1): void {
    const nextLevel = Math.max(1, Math.floor(Number.isFinite(level) ? level : 1));
    if (this.equippedPetId === petId && this.equippedPetLevel === nextLevel) {
      return;
    }

    const petChanged = this.equippedPetId !== petId;
    this.equippedPetId = petId;
    this.equippedPetLevel = nextLevel;
    this.petRegenAccumSec = 0;

    if (!petChanged) {
      this.activePet3D?.setLevel?.(nextLevel);
      return;
    }

    const reqSeq = ++this.petLoadSeq;
    if (this.activePet3D) {
      this.scene?.remove(this.activePet3D.container);
      this.activePet3D.dispose();
      this.activePet3D = null;
    }

    if (!petId) {
      return;
    }

    const petMeta = getPetById(petId);
    if (!petMeta) {
      return;
    }

    const petPrimaryHex =
      (petMeta.visual as { primaryHex?: string; accentHex: string }).primaryHex ??
      petMeta.visual.accentHex;

    void loadPetCompanion3D(petId, petMeta.modelPath, petPrimaryHex, nextLevel).then((loaded) => {
      if (!loaded) return;
      if (this.disposed || reqSeq !== this.petLoadSeq || this.equippedPetId !== petId) {
        loaded.dispose();
        return;
      }
      if (this.activePet3D) {
        this.scene?.remove(this.activePet3D.container);
        this.activePet3D.dispose();
      }
      this.activePet3D = loaded;
      if (this.p1) {
        const yaw = this.p1.facingYaw;
        loaded.container.position.set(
          this.p1.position.x - Math.sin(yaw) * 0.95 - Math.cos(yaw) * 1.15,
          Math.max(0, this.p1.position.y),
          this.p1.position.z - Math.cos(yaw) * 0.95 + Math.sin(yaw) * 1.15
        );
        loaded.container.rotation.y = yaw;
      }
      loaded.container.visible = !this.inspectionStudio;
      this.scene?.add(loaded.container);
    });
  }

  public setActiveSpecialMode(detail: SpecialModeLaunchDetail | null): void {
    if (!detail || detail.specialMode === 'NONE') {
      this.activeSpecialMode = null;
      return;
    }
    this.activeSpecialMode = detail;
    if (detail.specialMode === 'MYSTERY_ALL_RANDOM_3V3') {
      if (detail.p1ShipId) this.setTeamVotedShip(detail.p1ShipId, detail.p1ShipLevel ?? 8, 'p1');
      if (detail.p2ShipId) this.setTeamVotedShip(detail.p2ShipId, detail.p2ShipLevel ?? 8, 'p2');
    }
  }

  public getActiveSpecialMode(): SpecialModeLaunchDetail | null {
    return this.activeSpecialMode;
  }

  public setEquippedShip(shipId: string | null, level = 1): void {
    const normalizedId: ShipId = isValidShipId(shipId) ? shipId : DEFAULT_STARTER_SHIP_ID;
    const nextLevel = clampShipLevel(level);
    if (
      this.equippedShipId === normalizedId &&
      this.equippedShipLevel === nextLevel &&
      this.p1TeamVotedShip === null
    ) {
      this.syncActiveFlagship3D();
      return;
    }
    this.equippedShipId = normalizedId;
    this.equippedShipLevel = nextLevel;
    if (this.phase === 'title' && !this.onlineMode) {
      this.p1TeamVotedShip = null;
    }
    this.syncTeamShipModifiers(1);
    this.syncTeamShipModifiers(2);
    this.syncActiveFlagship3D();
    this.emitHudImmediate();
  }

  public setTeamVotedShip(
    shipId: string | null | undefined,
    level = 1,
    side: 'p1' | 'p2' = 'p1'
  ): void {
    if (!shipId || !isValidShipId(shipId)) {
      if (side === 'p1') this.p1TeamVotedShip = null;
      else this.p2OverrideShip = null;
      this.syncTeamShipModifiers(side === 'p1' ? 1 : 2);
      if (side === 'p1') this.syncActiveFlagship3D();
      this.emitHudImmediate();
      return;
    }
    const clampedLv = clampShipLevel(level);
    if (side === 'p2') {
      this.p2OverrideShip = { shipId, level: clampedLv };
      this.syncTeamShipModifiers(2);
    } else {
      this.p1TeamVotedShip = { shipId, level: clampedLv };
      this.syncTeamShipModifiers(1);
      this.syncActiveFlagship3D();
    }
    this.emitHudImmediate();
  }

  private syncActiveFlagship3D(): void {
    if (!this.scene) return;
    const { shipId } = this.resolveP1ActiveShipSpec();
    if (this.requestedFlagshipId === shipId) {
      if (this.activeFlagship3D) {
        if (!this.activeFlagship3D.container.parent) {
          this.scene.add(this.activeFlagship3D.container);
        }
        this.activeFlagship3D.container.visible = !this.inspectionStudio;
      }
      return;
    }

    this.requestedFlagshipId = shipId;
    const reqSeq = ++this.flagshipLoadSeq;
    const shipEntry = SHIPS_CATALOG[shipId] ?? SHIPS_CATALOG[DEFAULT_STARTER_SHIP_ID];
    if (!shipEntry) return;

    void loadNavalFlagship3D(shipId, shipEntry.modelPath, shipEntry.accentHex).then((loaded) => {
      if (!loaded) {
        if (reqSeq === this.flagshipLoadSeq) {
          this.requestedFlagshipId = null;
        }
        return;
      }
      if (
        this.disposed ||
        reqSeq !== this.flagshipLoadSeq ||
        this.resolveP1ActiveShipSpec().shipId !== shipId
      ) {
        loaded.dispose();
        return;
      }
      if (this.activeFlagship3D) {
        this.scene?.remove(this.activeFlagship3D.container);
        this.activeFlagship3D.dispose();
      }
      this.activeFlagship3D = loaded;
      // Anchor visibly offshore in the harbor/ocean vista right outside the arena perimeter!
      loaded.container.position.set(-21, -1.35, -39);
      loaded.container.rotation.y = Math.PI * 0.22;
      loaded.container.visible = !this.inspectionStudio;
      this.scene?.add(loaded.container);
    });
  }

  private resolveP1ActiveShipSpec(): { shipId: ShipId; level: number } {
    if (this.p1TeamVotedShip) {
      return this.p1TeamVotedShip;
    }
    const shipId: ShipId = isValidShipId(this.equippedShipId)
      ? this.equippedShipId
      : DEFAULT_STARTER_SHIP_ID;
    return { shipId, level: clampShipLevel(this.equippedShipLevel) };
  }

  private resolveP2ActiveShipSpec(): { shipId: ShipId; level: number } {
    if (this.p2OverrideShip) {
      return this.p2OverrideShip;
    }
    const rivalFighter = this.p2?.spec.id ?? this.p2CharId;
    let matchedShipId: ShipId | null = null;
    for (let i = SHIPS_WEAKEST_TO_STRONGEST.length - 1; i >= 0; i--) {
      const entry = SHIPS_WEAKEST_TO_STRONGEST[i];
      if (entry.synergyFighters.includes(rivalFighter)) {
        matchedShipId = entry.id;
        break;
      }
    }
    if (!matchedShipId) {
      let hash = 0;
      const key = String(rivalFighter);
      for (let i = 0; i < key.length; i++) {
        hash = (hash * 31 + key.charCodeAt(i)) >>> 0;
      }
      matchedShipId = ALL_SHIP_IDS[hash % ALL_SHIP_IDS.length] ?? DEFAULT_STARTER_SHIP_ID;
    }
    const p1Spec = this.resolveP1ActiveShipSpec();
    const rivalLevel =
      this.mode === '2p_local'
        ? p1Spec.level
        : this.difficulty === 'yonko'
          ? Math.max(7, p1Spec.level)
          : this.difficulty === 'warlord'
            ? Math.max(4, p1Spec.level)
            : 1;
    return { shipId: matchedShipId, level: clampShipLevel(rivalLevel) };
  }

  private isCompetitiveOnlinePvP(): boolean {
    return Boolean(this.onlineMode && this.onlineMode !== 'COOP_BOSS_RAID');
  }

  private syncTeamShipModifiers(teamSlot: 1 | 2): ComputedShipCombatBonuses | null {
    const squad = teamSlot === 1 ? this.p1Squad : this.p2Squad;
    const activeLead = teamSlot === 1 ? this.p1 : this.p2;
    const activeShip =
      teamSlot === 1 ? this.resolveP1ActiveShipSpec() : this.resolveP2ActiveShipSpec();
    if (!activeShip.shipId) {
      for (const f of squad) {
        f.setShipCombatModifiers(null);
      }
      return null;
    }
    const isComp = this.isCompetitiveOnlinePvP();
    let leadBonuses: ComputedShipCombatBonuses | null = null;
    for (let i = 0; i < squad.length; i++) {
      const f = squad[i];
      const raw = computeShipCombatBonuses(activeShip.shipId, activeShip.level, f.spec.id);
      const hpMult = isComp ? Math.min(raw.hpMultiplier, 1.12) : raw.hpMultiplier;
      const atkMult = isComp ? Math.min(raw.atkMultiplier, 1.12) : raw.atkMultiplier;
      const defMult = isComp ? Math.min(raw.defMultiplier, 1.12) : raw.defMultiplier;
      const spdMult = isComp ? Math.min(raw.speedMultiplier, 1.08) : raw.speedMultiplier;
      const startRage = isComp ? Math.min(raw.startingRageBonus, 18) : raw.startingRageBonus;
      const ultMult = isComp ? Math.min(raw.ultDmgMultiplier, 1.12) : raw.ultDmgMultiplier;
      f.setShipCombatModifiers({
        hpMult,
        atkMult,
        defMult,
        speedMult: spdMult,
        startingRageBonus: startRage,
        ultDmgMult: ultMult,
      });
      if (f === activeLead || (leadBonuses === null && i === 0)) {
        leadBonuses = {
          ...raw,
          hpMultiplier: hpMult,
          atkMultiplier: atkMult,
          defMultiplier: defMult,
          speedMultiplier: spdMult,
          startingRageBonus: startRage,
          ultDmgMultiplier: ultMult,
        };
      }
    }
    return leadBonuses;
  }

  private syncP1ShipModifiers(): ComputedShipCombatBonuses | null {
    return this.syncTeamShipModifiers(1);
  }

  private nextFrameYield(): Promise<void> {
    return new Promise((resolve) => requestAnimationFrame(() => resolve()));
  }

  private nextMacrotaskYield(): Promise<void> {
    return new Promise((resolve) => window.setTimeout(resolve, 0));
  }

  private warmCompileTarget(target?: THREE.Object3D): void {
    if (!this.renderer || !this.scene || !this.cameraRig || this.isSoftwareGl) {
      return;
    }
    const compileTarget = target ?? this.scene;
    if (typeof this.renderer.compileAsync === 'function') {
      try {
        void this.compileInto(compileTarget, this.shouldUseComposer()).catch(() => {
          // Non-fatal async shader warm-up skip
        });
      } catch {
        // Non-fatal shader warm-up skip
      }
      return;
    }
    requestAnimationFrame(() => {
      if (this.disposed || !this.renderer || !this.scene || !this.cameraRig) {
        return;
      }
      try {
        this.renderer.compile(compileTarget, this.cameraRig.camera, this.scene);
      } catch {
        // Non-fatal shader warm-up skip
      }
    });
  }

  private precompileCombatSceneAndForms(): void {
    if (this.prewarmTimer !== null) {
      window.clearTimeout(this.prewarmTimer);
      this.prewarmTimer = null;
    }
    if (this.mobaRiftActive || this.rankedWarmupWeakBot) return;
    if (!this.isSoftwareGl && this.renderer && this.cameraRig && this.scene) {
      try {
        if (this.p1) this.warmCompileTarget(this.p1.rig.root);
        if (this.p2) this.warmCompileTarget(this.p2.rig.root);
        if (!this.rankedWarmupWeakBot) {
          for (const f of this.p1Squad) {
            if (f !== this.p1 && f.rig.root.visible) this.warmCompileTarget(f.rig.root);
          }
          for (const f of this.p2Squad) {
            if (f !== this.p2 && f.rig.root.visible) this.warmCompileTarget(f.rig.root);
          }
        }
      } catch {
        // Non-fatal shader compile skip
      }
    }
    if (this.rankedWarmupWeakBot || this.mobaRiftActive) return;
    const prewarmIds =
      this.teamFormat === '1v1'
        ? [this.p1CharId, this.p2CharId]
        : [...this.p1SquadIds, ...this.p2SquadIds];
    this.prewarmTimer = window.setTimeout(() => {
      this.prewarmTimer = null;
      if (!this.disposed && this.phase === 'playing' && !this.mobaRiftActive) {
        prewarmFighterFormModels(prewarmIds);
      }
    }, 3500);
  }

  private applyColossusCameraFraming(
    dt: number,
    targetHeight: number,
    mode: 'lobby' | 'combat'
  ): void {
    if (!this.cameraRig) return;
    if (this.cameraRig.freeCameraEnabled || this.cameraRig.isUltimateCinematicActive) {
      this.smoothedColossusExcess = THREE.MathUtils.damp(this.smoothedColossusExcess, 0, 8, dt);
      return;
    }
    const rawExcess = Math.max(0, targetHeight - 3.65);
    this.smoothedColossusExcess = THREE.MathUtils.damp(
      this.smoothedColossusExcess,
      rawExcess,
      5.8,
      dt
    );
    if (this.smoothedColossusExcess <= 0.01) return;

    const cam = this.cameraRig.camera;
    cam.getWorldDirection(_camLookDirVec);
    const refDist = mode === 'lobby' ? 8.0 : 10.5;
    const pullback = this.smoothedColossusExcess * (mode === 'lobby' ? 1.18 : 0.94);
    const liftY = this.smoothedColossusExcess * (mode === 'lobby' ? 0.45 : 0.39);

    _colossusLookVec.copy(cam.position).addScaledVector(_camLookDirVec, refDist);
    _colossusLookVec.y += liftY;
    cam.position.addScaledVector(_camLookDirVec, -pullback);
    cam.position.y += liftY * 0.9;
    cam.lookAt(_colossusLookVec);
  }

  private addShipRage(side: 'p1' | 'p2', amount: number): void {
    if (amount <= 0) return;
    if (side === 'p1') {
      this.p1ShipRage = Math.min(MAX_SHIP_RAGE, this.p1ShipRage + amount);
    } else {
      this.p2ShipRage = Math.min(MAX_SHIP_RAGE, this.p2ShipRage + amount);
    }
  }

  public triggerP1FlagshipBarrageFromUI(): boolean {
    if (
      this.phase !== 'playing' ||
      !this.p1 ||
      !this.p2 ||
      this.p1.hp <= 0 ||
      this.p2.hp <= 0 ||
      this.roundTransitionTimer > 0 ||
      this.tacticalShopOpen ||
      this.hakiClash.active
    ) {
      return false;
    }
    const freeTraining = this.mode === 'training' && this.trainingInfiniteCooldowns;
    if (!freeTraining && this.p1ShipRage < 80) {
      this.spawnFloatingText(
        this.p1.position,
        `NỘ CHIẾN HẠM ${Math.round(this.p1ShipRage)}/100 (TỰ NỔ KHI ĐẠT 100% · BẤM SỚM TỪ 80%)`,
        '#38bdf8',
        0.88
      );
      return false;
    }
    this.sound.unlock();
    return this.fireFlagshipCannonBarrage('p1', false);
  }

  /**
   * Unleashes Team 1 or Team 2's Flagship Naval Cannon Bombardment when `shipRage >= 100`
   * (automatically!) or when manually commanded via `[H]` / HUD widget at `shipRage >= 80`.
   */
  public fireFlagshipCannonBarrage(side: 'p1' | 'p2', isAutoFullRage = true): boolean {
    if (!this.p1 || !this.p2) return false;
    const ally = side === 'p1' ? this.p1 : this.p2;
    const enemy = side === 'p1' ? this.p2 : this.p1;
    if (ally.hp <= 0 || enemy.hp <= 0) return false;

    const allySquad = side === 'p1' ? this.p1Squad : this.p2Squad;
    const shipSpec = side === 'p1' ? this.resolveP1ActiveShipSpec() : this.resolveP2ActiveShipSpec();
    const bonuses = computeShipCombatBonuses(shipSpec.shipId, shipSpec.level, ally.spec.id);
    const cannon = bonuses.activeCannon;

    const currentRage = side === 'p1' ? this.p1ShipRage : this.p2ShipRage;
    const earlyScale =
      isAutoFullRage || currentRage >= MAX_SHIP_RAGE
        ? 1.0
        : 0.85 + 0.15 * THREE.MathUtils.clamp((currentRage - 80) / 20, 0, 1);

    if (side === 'p1') {
      this.p1ShipRage = 0;
      this.p1BarrageCount += 1;
      this.navalSupportTriggeredThisRound = true;
    } else {
      this.p2ShipRage = 0;
      this.p2BarrageCount += 1;
    }

    const isComp = this.isCompetitiveOnlinePvP();
    const potencyScale =
      (isComp ? Math.min(0.76, bonuses.cannonLevelScale * 0.72) : bonuses.cannonLevelScale) *
      earlyScale;
    const buffScale =
      (isComp ? 0.74 : Math.min(1.22, 1 + (bonuses.level - 1) * 0.025)) * earlyScale;

    const accentNum = parseInt(bonuses.accentHex.replace('#', ''), 16) || 0xfbbf24;
    const secondaryNum = parseInt(bonuses.secondaryHex.replace('#', ''), 16) || 0xffffff;

    // 1. Audio + Camera Shake + Multi-Salvo 3D Horizon Artillery VFX (Zero GC, Zero PointLight!)
    this.sound.playFinisherBoom();
    this.sound.playFireWhoosh();
    if (
      cannon.archetype === 'THUNDER_STUN_COLOSSUS' ||
      cannon.archetype === 'TRUE_CRIT_BARRAGE'
    ) {
      this.sound.playThunder();
    }
    this.cameraRig.addTrauma(cannon.archetype === 'HEAVY_GAON_CANNON' ? 0.62 : 0.48);

    this.vfx.spawnFlagshipNavalSurge(ally.position, accentNum);
    if (side === 'p1' && this.activeFlagship3D) {
      this.activeFlagship3D.triggerBroadsideFlash();
      const shipPos = this.activeFlagship3D.container.position;
      const shipYaw = this.activeFlagship3D.container.rotation.y;
      _flagshipBowFlashPos.set(
        shipPos.x + Math.sin(shipYaw) * 6.4,
        shipPos.y + 2.25,
        shipPos.z + Math.cos(shipYaw) * 6.4
      );
      this.vfx.spawnFlagshipNavalSurge(_flagshipBowFlashPos, accentNum);
    }
    this.vfx.spawnFlagshipArtilleryBarrage({
      side: side === 'p1' ? 1 : 2,
      archetype: cannon.archetype,
      ownerPos: ally.position,
      targetPos: enemy.position,
      salvoCount: cannon.salvoCount,
      accentHex: accentNum,
      secondaryHex: secondaryNum,
    });

    if (cannon.archetype === 'POISON_ARMOR_BREAK') {
      this.vfx.spawnOpeSurgicalRoom(enemy.position, ally.facingYaw, 0x10b981, accentNum);
      (['U_neutral', 'W_U', 'S_U', 'I_neutral', 'W_I', 'S_I'] as const).forEach((cdSlot) => {
        ally.cooldowns[cdSlot] = Math.max(0, ally.cooldowns[cdSlot] - 1.5);
      });
    } else if (cannon.archetype === 'ATK_HAKI_BUFF') {
      this.vfx.spawnHakiLightningBurst(ally.position, 10, accentNum);
    } else if (cannon.archetype === 'TRUE_CRIT_BARRAGE') {
      this.vfx.spawnConquerorSkySplit(ally.position, enemy.position, accentNum);
    }

    // 2. Instant Allied Heal + Team Buffs (Armor, ATK, Speed, Bonus Fighter Rage)
    if (cannon.healMaxHpPct > 0) {
      const effHealPct =
        cannon.healMaxHpPct *
        (isComp ? 0.68 : Math.min(1.25, bonuses.cannonLevelScale)) *
        earlyScale;
      const healHp = Math.max(20, Math.round((ally.maxHp * effHealPct) / 100));
      ally.hp = Math.min(ally.maxHp, ally.hp + healHp);
      ally.trailHp = Math.max(ally.trailHp, ally.hp);
      if (cannon.archetype === 'HEAL_SPEED') {
        ally.burnTimer = 0;
        ally.stamina = Math.min(ally.maxStamina, ally.stamina + 40);
      }
      this.vfx.spawnShipHealBurst(ally.position, accentNum);
      this.spawnFloatingText(
        ally.position,
        cannon.archetype === 'BURN_POISON_DRAIN'
          ? `+${healHp} HP HÚT HỒN!`
          : `+${healHp} HP HẠM ĐỘI!`,
        '#4ade80',
        1.14
      );
    }

    const durSec = cannon.effectDurationSec;
    const armorVal = Math.round(cannon.armorBuffPct * buffScale);
    const atkVal = Math.round(cannon.atkBuffPct * buffScale);
    const spdVal = Math.round(cannon.speedBuffPct * buffScale);

    for (const member of allySquad) {
      if (armorVal > 0) {
        member.shipArmorBuffPct = Math.max(member.shipArmorBuffPct, armorVal);
        member.shipArmorBuffTimer = Math.max(member.shipArmorBuffTimer, durSec);
      }
      if (atkVal > 0) {
        member.shipAtkBuffPct = Math.max(member.shipAtkBuffPct, atkVal);
        member.shipAtkBuffTimer = Math.max(member.shipAtkBuffTimer, durSec);
      }
      if (spdVal > 0) {
        member.shipSpeedBuffPct = Math.max(member.shipSpeedBuffPct, spdVal);
        member.shipSpeedBuffTimer = Math.max(member.shipSpeedBuffTimer, durSec);
      }
    }

    if (cannon.bonusFighterRage > 0) {
      const rageBonus = Math.round(cannon.bonusFighterRage * (isComp ? 0.75 : 1) * earlyScale);
      this.grantFighterRage(ally, rageBonus);
    }

    // Floating Allied Buff Summary Callout
    const buffTags: string[] = [];
    const enTags = getAppLanguage() === 'en';
    if (atkVal > 0) buffTags.push(`+${atkVal}% ${enTags ? 'ATTACK' : 'CÔNG'}`);
    if (armorVal > 0) buffTags.push(`+${armorVal}% ${enTags ? 'ARMOR' : 'GIÁP'}`);
    if (spdVal > 0) buffTags.push(`+${spdVal}% ${enTags ? 'SPEED' : 'TỐC'}`);
    if (cannon.bonusFighterRage > 0) {
      buffTags.push(`+${Math.round(cannon.bonusFighterRage * (isComp ? 0.75 : 1))} ${enTags ? 'RAGE' : 'NỘ'}`);
    }
    this.spawnFloatingText(
      ally.position,
      `⚓ ${bonuses.shipName.toUpperCase()} KHAI HỎA!`,
      bonuses.accentHex,
      1.22,
      buffTags.join(' · ')
    );

    // 3. Emit 2.4s Dramatic Naval Broadside HUD Cut-In Banner
    this.activeNavalBarrageBanner = {
      id: this.nextNavalBannerId++,
      side,
      shipId: bonuses.shipId,
      shipName: bonuses.shipName,
      level: bonuses.level,
      cannonName: cannon.cannonName,
      roleBadgeVi: cannon.roleBadgeVi,
      accentHex: bonuses.accentHex,
      secondaryHex: bonuses.secondaryHex,
      expiresAt: performance.now() + 2400,
    };

    // 4. Queue Staggered Multi-Salvo Shell Impacts (`0.0s, 0.12s, 0.24s...` after flight arrival)
    const salvoCount = Math.max(3, Math.min(8, cannon.salvoCount));
    const totalDirectPct = cannon.directDamageMaxHpPct * potencyScale;
    const perShellDirectPct = totalDirectPct / salvoCount;
    const flightBase = cannon.archetype === 'THUNDER_STUN_COLOSSUS' ? 0.28 : 0.36;

    for (let sIdx = 0; sIdx < salvoCount; sIdx++) {
      this.pendingNavalSalvos.push({
        side,
        archetype: cannon.archetype,
        salvoIndex: sIdx,
        salvoCount,
        timeRemaining: flightBase + sIdx * 0.12,
        perShellDirectPct,
        stunSec: isComp ? Math.min(0.8, cannon.stunSec * 0.85) : cannon.stunSec,
        enemyDefShredPct: Math.round(cannon.enemyDefShredPct * (isComp ? 0.76 : 1)),
        dotTotalPct: cannon.dotTotalMaxHpPct * potencyScale,
        dotDurationSec: cannon.dotDurationSec,
        effectDurationSec: cannon.effectDurationSec,
        accentHex: bonuses.accentHex,
        accentNum,
        secondaryNum,
      });
    }

    this.emitHudImmediate();
    return true;
  }

  private updatePendingNavalSalvos(simDt: number): void {
    if (this.pendingNavalSalvos.length === 0) return;
    let writeIdx = 0;
    for (let i = 0; i < this.pendingNavalSalvos.length; i++) {
      const sv = this.pendingNavalSalvos[i];
      sv.timeRemaining -= simDt;
      if (sv.timeRemaining > 0) {
        this.pendingNavalSalvos[writeIdx++] = sv;
        continue;
      }
      this.resolveNavalSalvoImpact(sv);
    }
    this.pendingNavalSalvos.length = writeIdx;
  }

  private resolveNavalSalvoImpact(sv: PendingNavalSalvo): void {
    if (!this.p1 || !this.p2 || this.roundTransitionTimer > 0) return;
    const ally = sv.side === 'p1' ? this.p1 : this.p2;
    const enemy = sv.side === 'p1' ? this.p2 : this.p1;
    if (enemy.hp <= 0 || enemy.state === 'ko') return;

    const isFirst = sv.salvoIndex === 0;
    const isFinal = sv.salvoIndex === sv.salvoCount - 1;

    if (isFinal) {
      this.sound.playFinisherBoom();
      if (sv.archetype === 'THUNDER_STUN_COLOSSUS') {
        this.sound.playThunder();
      }
    } else {
      this.sound.playPunchHeavy();
    }
    this.cameraRig.addTrauma(isFinal ? 0.44 : 0.19);

    // Invulnerability frames (Ultimate / Observation Dodge) evade direct shell damage
    if (enemy.invulnTimer > 0 || enemy.untargetable) {
      return;
    }

    const isGuardCrusher =
      sv.archetype === 'HEAVY_GAON_CANNON' ||
      sv.archetype === 'TRUE_CRIT_BARRAGE' ||
      sv.archetype === 'ARMOR_SHIELD_QUAKE';

    let rawShellDmg = Math.max(8, Math.round((enemy.maxHp * sv.perShellDirectPct) / 100));
    if (enemy.shipArmorBuffTimer > 0 && enemy.shipArmorBuffPct > 0) {
      rawShellDmg = Math.max(
        4,
        Math.round(rawShellDmg * (1 - Math.min(0.55, enemy.shipArmorBuffPct / 100)))
      );
    }

    if (enemy.isBlocking) {
      if (isGuardCrusher && (isFirst || isFinal)) {
        enemy.stamina = 0;
        enemy.stopGuard();
        enemy.state = 'hitstun';
        enemy.stateTimer = Math.max(enemy.stateTimer, 0.65);
        this.spawnFloatingText(enemy.position, 'PHÁ VỠ PHÒNG THỦ!', '#ef4444', 1.18);
      } else {
        rawShellDmg = Math.max(3, Math.round(rawShellDmg * 0.4));
        enemy.stamina = Math.max(0, enemy.stamina - 14);
      }
    }

    // Apply Armor Shred & Poison / Burn-Poison / Shock DoT
    if (sv.enemyDefShredPct > 0 && (isFirst || isFinal)) {
      enemy.shipDefShredPct = Math.max(enemy.shipDefShredPct, sv.enemyDefShredPct);
      enemy.shipDefShredTimer = Math.max(enemy.shipDefShredTimer, sv.effectDurationSec);
      enemy.armorShredTimer = Math.max(enemy.armorShredTimer, sv.effectDurationSec);
      if (isFirst) {
        this.spawnFloatingText(
          enemy.position,
          `PHÁ GIÁP -${sv.enemyDefShredPct}%!`,
          '#fbbf24',
          1.04
        );
      }
    }

    if (sv.dotTotalPct > 0 && sv.dotDurationSec > 0 && (isFirst || isFinal)) {
      const totalDotDamage = (enemy.maxHp * sv.dotTotalPct) / 100;
      const dps = Math.max(6, totalDotDamage / sv.dotDurationSec);
      enemy.shipPoisonDps = Math.max(enemy.shipPoisonDps, dps);
      enemy.shipPoisonTimer = Math.max(enemy.shipPoisonTimer, sv.dotDurationSec);
      enemy.shipPoisonDualBurn = sv.archetype === 'BURN_POISON_DRAIN';
      if (sv.archetype === 'BURN_POISON_DRAIN') {
        enemy.burnTimer = Math.max(enemy.burnTimer, sv.dotDurationSec * 0.75);
      }
      if (isFirst) {
        this.spawnFloatingText(
          enemy.position,
          sv.archetype === 'BURN_POISON_DRAIN'
            ? 'ĐỘC LỬA LINH HỒN!'
            : sv.archetype === 'THUNDER_STUN_COLOSSUS'
              ? 'SỐC ĐIỆN HẮC LÔI!'
              : 'TRÚNG ĐỘC PHÁO HẠM!',
          sv.archetype === 'BURN_POISON_DRAIN' ? '#f472b6' : '#4ade80',
          1.08
        );
      }
    }

    // Apply Seismic Stagger / Paralysis Hitstun on unblocked impact
    if (
      !enemy.isBlocking &&
      enemy.state !== 'ultimate' &&
      enemy.state !== 'transform' &&
      (isFirst || isFinal)
    ) {
      enemy.activeAttack = null;
      enemy.rig.setLimbStretch('none', 1);
      enemy.state = 'hitstun';
      enemy.stateTimer = Math.max(
        enemy.stateTimer,
        isFinal ? sv.stunSec : Math.min(0.42, sv.stunSec * 0.65)
      );
      enemy.triggerHitFlash();
      enemy.syncStun(enemy.stateTimer);

      if (isFinal) {
        if (sv.archetype === 'THUNDER_STUN_COLOSSUS') {
          this.vfx.spawnDizzyStarsBurst(enemy.position);
          this.arena.spawnGroundCrack(enemy.position, 5.2, sv.secondaryNum);
          this.spawnFloatingText(
            enemy.position,
            `⚡ TÊ LIỆT RAGNAROK ${sv.stunSec.toFixed(1)}s!`,
            '#facc15',
            1.2
          );
        } else if (sv.archetype === 'ARMOR_SHIELD_QUAKE') {
          this.arena.spawnGroundCrack(enemy.position, 5.4, sv.accentNum);
          this.spawnFloatingText(enemy.position, '🌊 CHẤN ĐỘNG GURA!', '#60a5fa', 1.16);
        } else if (sv.archetype === 'HEAVY_GAON_CANNON') {
          this.arena.spawnGroundCrack(enemy.position, 5.8, sv.accentNum);
          _pushDirVec.subVectors(enemy.position, ally.position).setY(0);
          if (_pushDirVec.lengthSq() < 0.01) _pushDirVec.set(sv.side === 'p1' ? 1 : -1, 0, 0);
          _pushDirVec.normalize();
          enemy.velocity.set(_pushDirVec.x * 16, 6.2, _pushDirVec.z * 16);
          enemy.state = 'launched';
        } else if (sv.archetype === 'HEAL_SPEED') {
          _pushDirVec.subVectors(enemy.position, ally.position).setY(0);
          if (_pushDirVec.lengthSq() < 0.01) _pushDirVec.set(sv.side === 'p1' ? 1 : -1, 0, 0);
          _pushDirVec.normalize();
          enemy.velocity.x += _pushDirVec.x * 10;
          enemy.velocity.z += _pushDirVec.z * 10;
        }
      }
    }

    const minFloor = this.mode === 'training' ? 1 : 0;
    enemy.hp = Math.max(minFloor, enemy.hp - rawShellDmg);
    enemy.timeSinceDamaged = 0;
    ally.totalDamageDealt += rawShellDmg;
    if (this.tacticalBattlefield.active && rawShellDmg > 0) {
      if (sv.side === 'p1') {
        this.p1RecentAssistWindowSec = Math.max(this.p1RecentAssistWindowSec, 6.0);
        this.lastP1HitEnemyAt = this.elapsed;
      } else {
        this.p2RecentAssistWindowSec = Math.max(this.p2RecentAssistWindowSec, 6.0);
        this.lastP2HitEnemyAt = this.elapsed;
      }
    }
    enemy.checkAndTriggerHpThresholds();

    if (isFinal || sv.salvoIndex % 2 === 0) {
      this.spawnFloatingText(
        enemy.position,
        isFinal ? `💥 PHÁO HẠM -${rawShellDmg}` : `-${rawShellDmg}`,
        sv.accentHex,
        isFinal ? 1.18 : 0.92
      );
    }

    if (enemy.hp <= 0) {
      this.handleRoundKO(ally, enemy);
    } else if (isFinal) {
      this.emitHudImmediate();
    }
  }

  private ensureStudioGroup(): void {
    if (this.studioGroup) return;

    const group = new THREE.Group();
    group.name = 'inspection_studio_group';

    // Deep navy-indigo radial studio backdrop texture (#101a33 center -> #03050b edge)
    const bgCanvas = document.createElement('canvas');
    bgCanvas.width = 512;
    bgCanvas.height = 512;
    const ctx = bgCanvas.getContext('2d');
    if (ctx) {
      const grad = ctx.createRadialGradient(256, 232, 24, 256, 256, 290);
      grad.addColorStop(0, '#101a33');
      grad.addColorStop(0.55, '#070c1a');
      grad.addColorStop(1, '#03050b');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, 512, 512);
    }
    const bgTex = new THREE.CanvasTexture(bgCanvas);
    bgTex.colorSpace = THREE.SRGBColorSpace;
    this.studioBgTexture = bgTex;

    // Dark metallic turntable disc (radius 3)
    const discGeo = new THREE.CylinderGeometry(3.0, 3.16, 0.24, 64);
    const discMat = new THREE.MeshStandardMaterial({
      color: 0x0b1224,
      metalness: 0.72,
      roughness: 0.28,
    });
    const disc = new THREE.Mesh(discGeo, discMat);
    disc.position.y = -0.12;
    disc.receiveShadow = true;
    group.add(disc);

    // Inner subtle concentric guide ring
    const innerGeo = new THREE.RingGeometry(2.12, 2.18, 64);
    const innerMat = new THREE.MeshBasicMaterial({
      color: 0x334155,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.55,
    });
    const innerRing = new THREE.Mesh(innerGeo, innerMat);
    innerRing.rotation.x = -Math.PI / 2;
    innerRing.position.y = 0.006;
    innerRing.castShadow = false;
    innerRing.receiveShadow = false;
    group.add(innerRing);

    // Subtle glowing accent torus ring around turntable edge
    const torusGeo = new THREE.TorusGeometry(3.01, 0.045, 16, 80);
    const torusMat = new THREE.MeshBasicMaterial({
      color: 0x38bdf8,
      transparent: true,
      opacity: 0.85,
    });
    this.studioRingMat = torusMat;
    const torus = new THREE.Mesh(torusGeo, torusMat);
    torus.rotation.x = Math.PI / 2;
    torus.position.y = 0.012;
    torus.castShadow = false;
    torus.receiveShadow = false;
    group.add(torus);

    // Studio 3-point lighting: warm front-left key (1.5), hero-accent rim (1.1), clean hemi fill
    const keyLight = new THREE.DirectionalLight(0xfff1dc, 1.5);
    keyLight.position.set(-6, 7.5, 9);
    group.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0x38bdf8, 1.1);
    rimLight.position.set(5, 5.5, -8.5);
    this.studioRimLight = rimLight;
    group.add(rimLight);

    const fillHemi = new THREE.HemisphereLight(0x93c5fd, 0x090e1c, 0.85);
    group.add(fillHemi);

    group.visible = false;
    this.studioGroup = group;
    this.scene.add(group);
  }

  /**
   * Neutralizes erroneous +90° / -180° idle-posed yawCorrection on known +Z-facing Bandai/Blender
   * GLBs while preserving exact (0, y, 0) horizontal centering inside `sakugaPivot`.
   */
  private fixBogusPosedModelYaw(avatar: LoadedUniversalAvatar): void {
    const rawSrc = avatar.sourceKey ?? '';
    const cleanPath = rawSrc.split('?')[0].split('#')[0].toLowerCase();
    const fileName = cleanPath.slice(cleanPath.lastIndexOf('/') + 1);
    if (!BIND_FRONT_Z_GLB_FILES.has(fileName)) return;

    const sakugaPivot = avatar.container.children[0];
    const modelHolder = sakugaPivot?.children[0];
    if (!modelHolder) return;
    const yaw = modelHolder.rotation.y;
    if (Math.abs(yaw) <= 0.15) return;

    const cosNeg = Math.cos(-yaw);
    const sinNeg = Math.sin(-yaw);
    const px = modelHolder.position.x;
    const pz = modelHolder.position.z;
    modelHolder.rotation.y = 0;
    modelHolder.position.x = px * cosNeg + pz * sinNeg;
    modelHolder.position.z = -px * sinNeg + pz * cosNeg;
    avatar.container.updateMatrixWorld(true);
    avatar.rebindRestRig?.();
  }

  private getStudioFighterBounds(p1WorldH: number): InspectionStudioBounds {
    const activeUniversal =
      this.customP1UniversalOwner === this.p1 ? this.customP1UniversalAvatar : null;
    const activeVrm =
      this.customP1UniversalCharId === this.p1.spec.id ? this.customP1Vrm : null;
    const avatarKey =
      activeUniversal?.sourceKey ??
      activeUniversal?.name ??
      (activeVrm ? 'vrm' : 'proc');
    const cacheKey = `${this.p1.spec.id}|${this.p1.formIndex}|${this.p1.subMode}|${this.p1.equippedSkinId}|${avatarKey}|${Math.round(p1WorldH * 100)}`;
    if (this.studioBoundsCache && this.studioBoundsCache.key === cacheKey) {
      return this.studioBoundsCache;
    }

    const measureRoot =
      activeUniversal?.container ??
      activeVrm?.container ??
      this.p1.rig.bodyPivot;
    const prevYaw = this.p1.rig.root.rotation.y;
    this.p1.rig.root.rotation.y = 0;
    this.p1.rig.root.updateMatrixWorld(true);
    const box = computeSkinnedWorldBox(measureRoot);
    this.p1.rig.root.rotation.y = prevYaw;
    this.p1.rig.root.updateMatrixWorld(true);

    const size = box.getSize(_scratchVecA);
    const center = box.getCenter(_scratchVecB);
    const hasValidBox =
      !box.isEmpty() &&
      Number.isFinite(size.x) &&
      Number.isFinite(size.y) &&
      Number.isFinite(size.z) &&
      size.y > 0.1;

    const height = THREE.MathUtils.clamp(
      hasValidBox ? Math.max(size.y, p1WorldH) : p1WorldH,
      1.4,
      20
    );
    const width = THREE.MathUtils.clamp(
      hasValidBox ? size.x : height * 0.62,
      0.8,
      36
    );
    const depth = THREE.MathUtils.clamp(
      hasValidBox ? size.z : height * 0.48,
      0.6,
      36
    );
    const centerY = THREE.MathUtils.clamp(
      hasValidBox ? center.y - this.p1.position.y : height * 0.5,
      height * 0.35,
      height * 0.68
    );

    const measured: { key: string } & InspectionStudioBounds = {
      key: cacheKey,
      width,
      height,
      depth,
      centerY,
    };
    this.studioBoundsCache = measured;
    return measured;
  }

  private syncStudioAccentColor(): void {
    if (!this.p1) return;
    const hexStr = FIGHTER_CATALOG[this.p1.spec.id]?.accentColor ?? '#38bdf8';
    _studioColorTmp.set(hexStr);
    this.studioRingMat?.color.copy(_studioColorTmp);
    this.studioRimLight?.color.copy(_studioColorTmp);
  }

  public setInspectionStudio(enabled: boolean): void {
    if (!this.scene || !this.cameraRig || !this.arena) return;
    if (this.inspectionStudio === enabled) return;
    this.inspectionStudio = enabled;

    const w = Math.max(1, this.container.clientWidth || window.innerWidth || 1280);
    const h = Math.max(1, this.container.clientHeight || window.innerHeight || 720);

    if (enabled) {
      this.ensureStudioGroup();
      this.savedStudioSceneState = {
        background: this.scene.background,
        fog: this.scene.fog,
        arenaVisible: this.arena.group.visible,
        sunIntensity: this.sunLight.intensity,
        hemiIntensity: this.hemiLight.intensity,
        rimIntensity: this.rimLight.intensity,
      };
      this.scene.background = this.studioBgTexture;
      this.scene.fog = null;
      this.arena.group.visible = false;
      this.rapierWorld.group.visible = false;
      this.sunLight.intensity = 0.25;
      this.hemiLight.intensity = 0.22;
      this.rimLight.intensity = 0.18;
      if (this.studioGroup) this.studioGroup.visible = true;

      this.studioYaw = STUDIO_FRONT_YAW;
      this.studioAutoSpinPauseTimer = STUDIO_INITIAL_PAUSE_SEC;
      this.studioSnapCameraNextFrame = true;
      this.studioBoundsCache = null;
      this.gear5ShowcaseEmote = 'auto';
      this.studioWheelCloudTimer = 0;
      this.cameraRig.resetInspectionZoom();
      if (this.p1) {
        this.p1.position.set(0, 0, 0);
        this.p1.velocity.set(0, 0, 0);
        this.p1.facingYaw = this.studioYaw;
        this.p1.rig.root.position.set(0, 0, 0);
        this.p1.rig.root.rotation.y = this.studioYaw;
        this.p1.setGear5ShowcaseEmote('auto');
        this.syncStudioAccentColor();
      }
      this.syncSquadVisibility();
      if ((this.deferredModelRefreshMask & 1) !== 0) {
        this.deferredModelRefreshMask &= ~1;
        void this.refreshStudioModelOverrides(1);
      }
      this.cameraRig.setInspectionViewOffset(true, w, h);
    } else {
      if (this.studioGroup) this.studioGroup.visible = false;
      this.rapierWorld.group.visible = true;
      if (this.savedStudioSceneState) {
        this.scene.background = this.savedStudioSceneState.background;
        this.scene.fog = this.savedStudioSceneState.fog;
        this.arena.group.visible = this.savedStudioSceneState.arenaVisible;
        this.sunLight.intensity = this.savedStudioSceneState.sunIntensity;
        this.hemiLight.intensity = this.savedStudioSceneState.hemiIntensity;
        this.rimLight.intensity = this.savedStudioSceneState.rimIntensity;
        this.savedStudioSceneState = null;
      } else {
        this.arena.group.visible = true;
        this.arena.setStage(
          this.stage,
          this.scene,
          this.sunLight,
          this.hemiLight,
          this.rimLight
        );
      }
      this.cameraRig.setInspectionViewOffset(false, w, h);
      this.p1?.setGear5ShowcaseEmote(null);
      if (this.phase !== 'playing' && this.p1 && this.p2) {
        const isTraining = this.mode === 'training';
        this.p1.resetForRound(-2.35, 0.36, isTraining);
        this.p1.position.z = 2.2;
        this.p1.rig.root.position.copy(this.p1.position);
        this.p2.resetForRound(2.45, -0.4, isTraining);
        this.p2.position.z = 1.0;
        this.p2.rig.root.position.copy(this.p2.position);
      }
      this.syncSquadVisibility();
    }
    if (this.activePet3D) {
      this.activePet3D.container.visible = !enabled;
    }
    if (this.activeFlagship3D) {
      this.activeFlagship3D.container.visible = !enabled;
    }
    this.requestImmediateShadowUpdate();
    this.emitHud();
  }

  public rotateInspectionModel(deltaYaw: number): void {
    this.studioYaw += deltaYaw;
    this.studioAutoSpinPauseTimer = 3.0;
    if (this.inspectionStudio && this.p1) {
      this.p1.facingYaw = this.studioYaw;
      this.p1.rig.root.rotation.y = this.studioYaw;
      this.requestImmediateShadowUpdate();
    }
  }

  public zoomInspectionModel(delta: number): void {
    this.cameraRig?.adjustInspectionZoom(delta);
  }

  /** Sounds of the captains' rock-paper-scissors before a 5v5. */
  public playDuelCue(cue: 'beat' | 'clash' | 'snip' | 'win' | 'tie'): void {
    if (cue === 'beat') this.sound.playPunchLight();
    else if (cue === 'snip') this.sound.playSwordSlash();
    else if (cue === 'tie') this.sound.playPerfectParry();
    else if (cue === 'win') this.sound.playGold(2);
    else this.sound.playHakiClash();
  }

  /** The part of the screen that the page on top leaves free for the hero; null = the usual framing. */
  public setInspectionArea(area: StageArea | null): void {
    this.cameraRig?.setInspectionArea(area);
  }

  public resetInspectionZoom(): void {
    this.studioYaw = STUDIO_FRONT_YAW;
    this.studioAutoSpinPauseTimer = STUDIO_INITIAL_PAUSE_SEC;
    this.cameraRig?.resetInspectionZoom();
    if (this.inspectionStudio && this.p1) {
      this.p1.facingYaw = this.studioYaw;
      this.p1.rig.root.rotation.y = this.studioYaw;
      this.requestImmediateShadowUpdate();
    }
  }

  public zoomTitleCamera(delta: number): void {
    this.cameraRig?.adjustTitleZoom(delta);
  }

  public setGear5ShowcaseEmote(emote: Gear5ShowcaseEmote): void {
    this.gear5ShowcaseEmote = emote;
    this.studioWheelCloudTimer = 0;
    this.p1?.setGear5ShowcaseEmote(emote);
    this.studioAutoSpinPauseTimer = 4.5;
    if (this.inspectionStudio && this.p1) {
      this.vfx.spawnSteamOrNikaClouds(this.p1.position, 5, 0xffffff, 2.0);
    }
  }

  public previewShowcaseFighterForm(
    fighterId: CharacterId,
    formTier: number,
    subMode: 'boundman' | 'snakeman' = 'boundman',
    skinId?: string
  ): void {
    if (!this.p1) return;
    this.sound.unlock();
    const isFighterSwitch = this.p1CharId !== fighterId;
    if (isFighterSwitch) {
      this.selectSquadMember(1, 0, fighterId);
    }
    const targetFighter = this.p1;
    if (!targetFighter) return;
    const clampedTier = Math.max(0, Math.min(targetFighter.spec.forms.length - 1, formTier));
    const prevTier = targetFighter.formIndex;
    const prevSubMode = targetFighter.subMode;
    const isGear4SubTarget =
      targetFighter.spec.forms[clampedTier]?.id === 'luffy_gear4' ||
      (fighterId === 'luffy' && clampedTier === 3) ||
      (fighterId === 'luffy_post_ts' && clampedTier === 3);
    if (isGear4SubTarget) {
      targetFighter.subMode = subMode;
    }
    if (skinId) {
      targetFighter.setEquippedSkin(skinId);
    }

    const isSubModeSwitch =
      isGear4SubTarget && prevTier === clampedTier && prevSubMode !== subMode;

    if (this.inspectionStudio) {
      // Studio turntable: ALWAYS reset to heroic front-facing angle with 3s pause before gentle spin
      this.studioYaw = STUDIO_FRONT_YAW;
      this.studioAutoSpinPauseTimer = STUDIO_INITIAL_PAUSE_SEC;
      this.studioBoundsCache = null;
      if (isFighterSwitch || prevTier !== clampedTier || isSubModeSwitch) {
        this.cameraRig.resetInspectionZoom();
      }
      targetFighter.setFormIndex(clampedTier, subMode);
      targetFighter.updateFamiliars(0, this.elapsed);
      targetFighter.position.set(0, 0, 0);
      targetFighter.facingYaw = this.studioYaw;
      targetFighter.rig.root.position.set(0, 0, 0);
      targetFighter.rig.root.rotation.y = this.studioYaw;
      this.syncStudioAccentColor();
      if (clampedTier > 0) {
        this.sound.playTransformBurst(clampedTier);
      }
    } else if (isSubModeSwitch) {
      targetFighter.elasticLimbs?.cancelAll();
      targetFighter.setFormIndex(clampedTier, subMode);
      targetFighter.updateFamiliars(0, this.elapsed);
      this.sound.playGear2Steam();
      this.vfx.spawnConquerorTransformCataclysm(targetFighter.position, 9, 0xff002b, 10);
      this.cameraRig.triggerGsapAwakeningOrbit(
        targetFighter.position,
        targetFighter.facingYaw,
        0.85,
        targetFighter.getRenderedWorldHeight()
      );
    } else {
      const ok = targetFighter.tryTransform(clampedTier, this.p2, true, true);
      if (!ok) {
        targetFighter.setFormIndex(clampedTier, subMode);
      }
      targetFighter.updateFamiliars(0, this.elapsed);
      this.cameraRig.triggerGsapAwakeningOrbit(
        targetFighter.position,
        targetFighter.facingYaw,
        0.9,
        targetFighter.getRenderedWorldHeight()
      );
    }
    this.p1?.setGear5ShowcaseEmote(this.inspectionStudio ? this.gear5ShowcaseEmote : null);

    // Distinct showcase VFX between Gear 4 Boundman vs Snakeman, and Big Mom Prometheus + Hera Soul Awakening!
    if (isGear4SubTarget) {
      if (subMode === 'snakeman') {
        this.vfx.spawnShockwave(targetFighter.position, 0xf43f5e, 0.65, 5.2, 0.34);
        this.vfx.spawnHakiLightningBurst(targetFighter.position, 10, 0xc026d3);
        this.vfx.spawnSteamOrNikaClouds(targetFighter.position, 6, 0x1e0510, 2.8);
      } else {
        this.vfx.spawnShockwave(targetFighter.position, 0xdc2626, 1.05, 6.4, 0.42);
        this.vfx.spawnEnergyPillar(targetFighter.position, 0xdc2626, 2.5, 16, 0.48);
        this.vfx.spawnSteamOrNikaClouds(targetFighter.position, 12, 0xf8fafc, 4.2);
      }
    } else if (fighterId === 'bigmom_soul' && clampedTier >= 1) {
      this.vfx.spawnShockwave(targetFighter.position, 0xf97316, 0.95, 6.0, 0.4);
      this.vfx.spawnHakiLightningBurst(targetFighter.position, 10, 0xe879f9);
    } else {
      this.vfx.spawnShockwave(targetFighter.position, targetFighter.getFormAccentHex(), 0.85, 5.6, 0.36);
    }
    void this.refreshStudioModelOverrides(1);
    this.requestImmediateShadowUpdate();
    this.emitHud();
  }

  private buildEnduranceCombatSpec(rawSpec: CharacterSpec): CharacterSpec {
    const isTeamRankedOnline =
      this.onlineMode === 'TREASURE_RUSH_2V2' ||
      this.onlineMode === 'RANKED_3V3';
    const isRanked1v1Online =
      this.onlineMode === 'RANKED_1V1' ||
      this.onlineMode === 'RANKED_1V1_TEAM_RELAY';
    const isTeamTwinBase =
      !this.isRelayDuelMode() &&
      (isTeamRankedOnline ||
        (this.teamFormat === '3v3' &&
          this.mode !== 'training' &&
          this.onlineMode !== 'COOP_BOSS_RAID'));
    const boostedHp = Math.round(rawSpec.baseStats.hp * TACTICAL_ENDURANCE_HP_MULT);
    const teamBaseHp = RANKED_FAIR_PLAY_CAPS.teamModeNormalizedBaseHp;
    const combatBaseHp = isTeamRankedOnline
      ? teamBaseHp
      : isRanked1v1Online
        ? RANKED_FAIR_PLAY_CAPS.normalizedBaseHp
        : isTeamTwinBase
          ? Math.max(teamBaseHp, boostedHp)
          : Math.max(1_500, boostedHp);
    return {
      ...rawSpec,
      baseStats: {
        ...rawSpec.baseStats,
        hp: combatBaseHp,
      },
    };
  }

  private clearShowcasePreviewTimers(): void {
    if (this.showcasePreviewTimers.length === 0) return;
    for (const tid of this.showcasePreviewTimers) {
      window.clearTimeout(tid);
    }
    this.showcasePreviewTimers = [];
  }

  public previewShowcaseFighterSkill(skillIdOrSlot: string, beat?: SkillBeat): void {
    if (!this.p1) return;
    this.sound.unlock();
    this.clearShowcasePreviewTimers();

    const trimmed = String(skillIdOrSlot || '').trim();
    if (!trimmed) return;

    // 1. Try custom/buyable skill preview first if matching catalog ID
    if (this.p1.previewCustomSkill(trimmed, this.vfx, this.projectiles, this.sound)) {
      this.studioAutoSpinPauseTimer = 3.2;
      this.emitHud();
      return;
    }

    const activeSkills = beat ? this.p1.activeSkills : getActiveFormSkills(this.p1.currentForm, this.p1.subMode);
    const condSkills = this.p1.currentForm.conditionalSkills;
    const lower = trimmed.toLowerCase();

    const isUltRequest =
      trimmed === 'O_ult' ||
      lower === 'o_ult' ||
      lower === 'ult' ||
      lower === 'ultimate' ||
      trimmed === 'P_desperation' ||
      trimmed === 'F_finisher' ||
      lower === activeSkills.O_ult.name.toLowerCase() ||
      lower.includes('_ult');

    const yaw = this.inspectionStudio ? this.studioYaw : this.p1.facingYaw;
    const origin = _scratchVecA.copy(this.p1.position);
    const fwd = _scratchVecB.set(Math.sin(yaw), 0, Math.cos(yaw));
    const impactPos = _scratchVecC.copy(origin).addScaledVector(fwd, 2.4);
    const accentHex = this.p1.getFormAccentHex();

    if (isUltRequest) {
      // Dynamic 3-Stage Multi-Hit Ultimate Attack Combo + Anime VFX Burst on the 3D Pedestal!
      const ultSkill =
        trimmed === 'P_desperation' && condSkills?.P_desperation
          ? condSkills.P_desperation
          : trimmed === 'F_finisher' && condSkills?.F_finisher
            ? condSkills.F_finisher
            : activeSkills.O_ult;

      this.studioAutoSpinPauseTimer = 3.8;
      this.p1.velocity.set(0, 0, 0);
      this.p1.state = 'ultimate';
      this.p1.lastMoveLabel = ultSkill.name;

      // Stage 1 (t = 0ms): Conqueror Haki Ignition & Rapid Multi-Hit Gatling Flurry
      this.p1.activeAttack = {
        label: ultSkill.name,
        isSkill: false,
        isUltimate: true,
        skillSlot: 'O_ult',
        skillSpec: activeSkills.O_ult,
        motionStyle: 'gatling_storm',
        blinkExecuted: true,
        diveExecuted: true,
        damage: 0,
        range: activeSkills.O_ult.range ?? 10,
        knockback: 0,
        launchY: 0,
        guardDamage: 0,
        hakiGain: 0,
        unblockable: true,
        guardBreak: true,
        superArmor: true,
        burn: Boolean(activeSkills.O_ult.burn),
        hakiLightning: true,
        groundSlam: false,
        groundSlamTriggered: true,
        hitstopKey: 'light',
        startupSec: 0.06,
        activeSec: 0.56,
        recoverySec: 0.14,
        elapsed: 0,
        hitsRemaining: 0,
        hitInterval: 0.08,
        nextHitTime: 99,
        didHitEnemy: false,
        projectileFired: true,
        reflectsProjectiles: false,
        limbStretch: 'none',
        isGatlingStorm: true,
        gatlingHitIndex: 0,
        gatlingTotalHits: Math.max(16, activeSkills.O_ult.hits ?? 24),
      };

      if (this.p1.elasticLimbs) {
        const gTier = Math.min(4, Math.max(0, this.p1.formIndex));
        this.p1.elasticLimbs.gatlingPool.startStorm({
          durationSec: 0.54,
          reach: 6.8,
          formTier: gTier,
          isAwakened: gTier >= 2,
          fistScaleMultiplier: gTier === 2 ? 6.2 : 1.35,
          pattern:
            this.p1.subMode === 'snakeman' && gTier === 3 ? 'mamba_zigzag' : 'forward',
          targetDistance: 5.2,
        });
      }

      this.sound.playUltimateCharge();
      this.sound.playGatlingHit(0);
      this.vfx.spawnDeluxeSkillBurst(origin, yaw, accentHex, 0xffffff, 3);
      this.vfx.spawnHakiLightningBurst(origin, 14, accentHex);
      this.vfx.spawnShockwave(origin, accentHex, 0.85, 6.2, 0.38);
      this.vfx.spawnSteamOrNikaClouds(origin, 8, accentHex, 3.2);

      // Stage 2 (t = 540ms): Cyclone Cross-Slash & Sonic Blitz
      const t2 = window.setTimeout(() => {
        if (this.disposed || !this.p1) return;
        const curYaw = this.inspectionStudio ? this.studioYaw : this.p1.facingYaw;
        const curOrigin = _scratchVecA.copy(this.p1.position);
        const curFwd = _scratchVecB.set(Math.sin(curYaw), 0, Math.cos(curYaw));
        const midTarget = _scratchVecC.copy(curOrigin).addScaledVector(curFwd, 2.2);

        this.p1.state = 'ultimate';
        this.p1.activeAttack = {
          label: ultSkill.name,
          isSkill: false,
          isUltimate: true,
          skillSlot: 'O_ult',
          skillSpec: activeSkills.O_ult,
          motionStyle: 'spin_tornado',
          blinkExecuted: true,
          diveExecuted: true,
          damage: 0,
          range: activeSkills.O_ult.range ?? 10,
          knockback: 0,
          launchY: 0,
          guardDamage: 0,
          hakiGain: 0,
          unblockable: true,
          guardBreak: true,
          superArmor: true,
          burn: Boolean(activeSkills.O_ult.burn),
          hakiLightning: true,
          groundSlam: false,
          groundSlamTriggered: true,
          hitstopKey: 'skill',
          startupSec: 0.04,
          activeSec: 0.46,
          recoverySec: 0.12,
          elapsed: 0,
          hitsRemaining: 0,
          hitInterval: 0.1,
          nextHitTime: 99,
          didHitEnemy: false,
          projectileFired: true,
          reflectsProjectiles: false,
          limbStretch: 'none',
        };
        this.sound.playSwordSlash();
        this.sound.playGatlingHit(4);
        this.vfx.spawnCrossSlashScar(midTarget, curYaw, accentHex, 1.55);
        _dodgeConeVec.set(curOrigin.x, curOrigin.y + 1.25, curOrigin.z);
        this.vfx.spawnSonicCone(
          _dodgeConeVec,
          curYaw,
          accentHex,
          1.45,
          14
        );
        this.vfx.spawn3DLightningArcs(curOrigin, 10, accentHex, 1.45);
      }, 540);
      this.showcasePreviewTimers.push(t2);

      // Stage 3 (t = 1040ms): Apex Ultimate Finisher Cleave + Sky-Split Energy Pillar!
      const t3 = window.setTimeout(() => {
        if (this.disposed || !this.p1) return;
        const curYaw = this.inspectionStudio ? this.studioYaw : this.p1.facingYaw;
        const curOrigin = _scratchVecA.copy(this.p1.position);
        const curFwd = _scratchVecB.set(Math.sin(curYaw), 0, Math.cos(curYaw));
        const slamTarget = _scratchVecC.copy(curOrigin).addScaledVector(curFwd, 2.0);

        this.p1.state = 'ultimate';
        this.p1.activeAttack = {
          label: ultSkill.name,
          isSkill: false,
          isUltimate: true,
          skillSlot: 'O_ult',
          skillSpec: activeSkills.O_ult,
          motionStyle: 'overhead_cleave',
          blinkExecuted: true,
          diveExecuted: true,
          damage: 0,
          range: activeSkills.O_ult.range ?? 12,
          knockback: 0,
          launchY: 0,
          guardDamage: 0,
          hakiGain: 0,
          unblockable: true,
          guardBreak: true,
          superArmor: true,
          burn: Boolean(activeSkills.O_ult.burn),
          hakiLightning: true,
          groundSlam: false,
          groundSlamTriggered: true,
          hitstopKey: 'ultimate',
          startupSec: 0.06,
          activeSec: 0.5,
          recoverySec: 0.36,
          elapsed: 0,
          hitsRemaining: 0,
          hitInterval: 0.1,
          nextHitTime: 99,
          didHitEnemy: false,
          projectileFired: true,
          reflectsProjectiles: false,
          limbStretch: 'none',
        };
        this.sound.playFinisherBoom();
        this.sound.playThunder();
        this.vfx.spawnConquerorSkySplit(curOrigin, slamTarget, accentHex);
        this.vfx.spawnGalaxyImpactDome(curOrigin, accentHex, 0xfbbf24);
        this.vfx.spawnRockDebris(curOrigin, 12, accentHex, 1.25);
        this.triggerChromaticPunch(0.0075, 0.28);
        this.emitHud();
      }, 1040);
      this.showcasePreviewTimers.push(t3);

      this.emitHud();
      return;
    }

    // 3. Core Form Skill Slot Preview ('U_neutral' | 'W_U' | 'S_U' | 'I_neutral' | 'W_I' | 'S_I' | 'Y_awakened')
    const validSlots: SkillSlot[] = ['U_neutral', 'W_U', 'S_U', 'I_neutral', 'W_I', 'S_I', 'O_ult'];
    const matchedSlot =
      validSlots.find((s) => s === trimmed || s.toLowerCase() === lower) ??
      validSlots.find((s) => activeSkills[s]?.name.toLowerCase() === lower) ??
      'U_neutral';
    const slotSkill =
      trimmed === 'Y_awakened' && condSkills?.Y_awakened
        ? {
            name: condSkills.Y_awakened.name,
            type: condSkills.Y_awakened.type,
            damage: condSkills.Y_awakened.damage,
            cooldown: 8,
            range: 7,
            hits: condSkills.Y_awakened.hits,
            burn: condSkills.Y_awakened.burn,
            hakiLightning: true,
          }
        : activeSkills[matchedSlot];

    if (!slotSkill) return;

    this.studioAutoSpinPauseTimer = 3.0;
    const isMultiHit = (slotSkill.hits ?? 1) >= 4 || slotSkill.type.includes('flurry');
    const previewMotion = beat ? classifySkillMotionStyle(this.p1.spec.id, this.p1.formIndex,
      this.p1.subMode, matchedSlot, undefined, activeSkills[matchedSlot], this.p1.currentForm.id) : isMultiHit
      ? 'gatling_storm'
      : slotSkill.type.includes('spin') || slotSkill.type.includes('aoe')
        ? 'spin_tornado'
        : 'overhead_cleave';

    this.p1.velocity.set(0, 0, 0);
    this.p1.state = 'skill';
    this.p1.lastMoveLabel = slotSkill.name;
    this.p1.activeAttack = {
      label: slotSkill.name,
      isSkill: true,
      isUltimate: false,
      skillSlot: matchedSlot,
      skillBeat: beat,
      skillSpec: activeSkills[matchedSlot],
      motionStyle: previewMotion,
      blinkExecuted: true,
      diveExecuted: true,
      damage: 0,
      range: slotSkill.range ?? 7,
      knockback: 0,
      launchY: 0,
      guardDamage: 0,
      hakiGain: 0,
      unblockable: false,
      guardBreak: false,
      superArmor: true,
      burn: Boolean(slotSkill.burn),
      hakiLightning: Boolean(slotSkill.hakiLightning),
      groundSlam: false,
      groundSlamTriggered: true,
      hitstopKey: 'skill',
      startupSec: 0.08,
      activeSec: 0.48,
      recoverySec: 0.24,
      elapsed: 0,
      hitsRemaining: 0,
      hitInterval: 0.1,
      nextHitTime: 99,
      didHitEnemy: false,
      projectileFired: true,
      reflectsProjectiles: false,
      limbStretch: 'none',
      isGatlingStorm: isMultiHit,
      gatlingHitIndex: 0,
      gatlingTotalHits: slotSkill.hits ?? 12,
    };

    this.sound.playHakiClash();
    this.vfx.spawnDeluxeSkillBurst(origin, yaw, accentHex, 0xffffff, 2);
    this.vfx.spawnShockwave(impactPos, accentHex, 0.75, 5.4, 0.34);
    if (!beat || slotSkill.hakiLightning) this.vfx.spawnHakiLightningBurst(origin, 10, accentHex);
    this.emitHud();
  }

  public previewShowcaseCustomSkill(skillId: string): void {
    this.previewShowcaseFighterSkill(skillId);
  }

  public setShowcaseSkin(slot: 1 | 2, skinId: string): void {
    const f = slot === 1 ? this.p1 : this.p2;
    if (!f) return;
    f.setEquippedSkin(skinId);
    this.vfx.spawnShockwave(f.position, f.getFormAccentHex(), 0.75, 4.6, 0.3);
    void this.refreshStudioModelOverrides(slot);
    this.emitHud();
  }

  public triggerShowcaseTestAwaken(): void {
    if (!this.p1) return;
    this.sound.unlock();
    const maxTier = Math.max(0, this.p1.spec.forms.length - 1);
    const nextTier = this.p1.formIndex >= maxTier ? 0 : this.p1.formIndex + 1;
    this.p1.tryTransform(nextTier, this.p2, true, true);
    this.cameraRig.triggerGsapAwakeningOrbit(
      this.p1.position,
      this.p1.facingYaw,
      0.95,
      this.p1.getRenderedWorldHeight()
    );
    this.vfx.spawnShockwave(this.p1.position, this.p1.getFormAccentHex(), 0.85, 5.8, 0.38);
    void this.refreshStudioModelOverrides();
    this.requestImmediateShadowUpdate();
    this.emitHud();
  }

  public toggleVideoRecording(): boolean {
    if (!this.renderer) return false;
    if (this.isRecordingVideo && this.mediaRecorder) {
      this.mediaRecorder.stop();
      this.isRecordingVideo = false;
      this.showBanner('ĐÃ LƯU VIDEO WEBM!', 'TỰ ĐỘNG TẢI VỀ MÁY', '#22c55e');
      this.emitHud();
      return false;
    }

    try {
      const canvas = this.renderer.domElement;
      const stream = canvas.captureStream(60);
      const mimeCandidates = [
        'video/webm;codecs=vp9',
        'video/webm;codecs=vp8',
        'video/webm',
      ];
      const mimeType =
        mimeCandidates.find((m) =>
          typeof MediaRecorder !== 'undefined' && MediaRecorder.isTypeSupported(m)
        ) ?? '';
      const recorder = mimeType
        ? new MediaRecorder(stream, { mimeType, videoBitsPerSecond: 8_000_000 })
        : new MediaRecorder(stream);

      this.recordedChunks = [];
      recorder.ondataavailable = (ev) => {
        if (ev.data && ev.data.size > 0) {
          this.recordedChunks.push(ev.data);
        }
      };
      recorder.onstop = () => {
        if (this.recordedChunks.length === 0) return;
        const blob = new Blob(this.recordedChunks, { type: mimeType || 'video/webm' });
        const url = URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.href = url;
        link.download = `grand-line-duel-${Date.now()}.webm`;
        document.body.appendChild(link);
        link.click();
        link.remove();
        window.setTimeout(() => URL.revokeObjectURL(url), 5000);
      };

      recorder.start(250);
      this.mediaRecorder = recorder;
      this.isRecordingVideo = true;
      this.showBanner('ĐANG QUAY CINEMATIC [F9]', 'NHẤN [F9] LẦN NỮA ĐỂ LƯU WEBM', '#ef4444');
      this.emitHud();
      return true;
    } catch {
      this.showBanner('TRÌNH DUYỆT KHÔNG HỖ TRỢ QUAY VIDEO', 'HÃY DÙNG CHROME / EDGE', '#f59e0b');
      this.emitHud();
      return false;
    }
  }

  private isMobaRiftMode(): boolean {
    return this.onlineMode === 'RANKED_3V3';
  }

  private static mobaBlueRingGeo: THREE.TorusGeometry | null = null;
  private static mobaRedRingGeo: THREE.TorusGeometry | null = null;
  private static mobaBuffCrystalGeo: THREE.OctahedronGeometry | null = null;

  private formatCleanHeroDisplayName(fighterId: CharacterId): string {
    const shortMap: Partial<Record<CharacterId, string>> = {
      luffy: 'Luffy',
      luffy_post_ts: 'Luffy',
      zoro: 'Zoro',
      zoro_pre_ts: 'Zoro',
      sanji: 'Sanji',
      sanji_pre_ts: 'Sanji',
      nami_storm: 'Nami',
      nami_pre_ts: 'Nami',
      usopp_snipe: 'Usopp',
      usopp_sogeking: 'Sogeking',
      chopper_monster: 'Chopper',
      chopper_pre_ts: 'Chopper',
      robin_bloom: 'Robin',
      robin_pre_ts: 'Robin',
      franky_cyborg: 'Franky',
      franky_pre_ts: 'Franky',
      brook_soul: 'Brook',
      brook_pre_ts: 'Brook',
      jinbe_tide: 'Jinbe',
      boa_empress: 'Hancock',
      law_surgeon: 'Law',
      ace_flame: 'Ace',
      kaido: 'Kaido',
      akainu_magma: 'Akainu',
      kizaru_light: 'Kizaru',
      aokiji_frost: 'Aokiji',
      doflamingo_string: 'Doflamingo',
      blackbeard_dark: 'Blackbeard',
      shanks_crimson: 'Shanks',
      whitebeard_quake: 'Whitebeard',
      bigmom_soul: 'Big Mom',
      katakuri_mochi: 'Katakuri',
      fujitora_gravity: 'Fujitora',
      marco_phoenix: 'Marco',
      enel_god: 'Enel',
      smoker_white: 'Smoker',
      magellan_venom: 'Magellan',
      sengoku_buddha: 'Sengoku',
      garp_fist: 'Garp',
      roger_king: 'Roger',
      rayleigh_dark: 'Rayleigh',
      loki_elbaf: 'Loki',
    };
    if (shortMap[fighterId]) return shortMap[fighterId]!;
    const raw = getCharacterSpec(fighterId).name || String(fighterId);
    return raw.split(/[·(—]/)[0].trim() || raw.trim();
  }

  private createMobaRemoteFighterCallbacks(): FighterCallbacks {
    const base = this.createFighterCallbacks();
    return {
      ...base,
      onFloatingText: (
        worldPos: THREE.Vector3,
        text: string,
        color: string,
        scale = 1,
        subtext?: string
      ) => {
        if (/^([+-]?)(\d[\d,]*)(!?)$/.test(text.trim())) {
          this.spawnFloatingText(worldPos, text, color, scale, subtext);
        }
      },
      onBanner: () => {},
      onCameraZoom: () => {},
      onCameraTrauma: () => {},
      onImpactFrame: () => {},
      onPropImpact: () => {},
      onGroundImpact: (pos: THREE.Vector3, _scale: number, glowHex: number, drawn = false) => {
        if (!drawn) this.rapierWorld.spawnPhysicalDebrisBurst(pos, 4, 0x94a3b8, glowHex, 9);
      },
      onTriggerUltimateCinematic: () => {},
      onTriggerTsunami: undefined,
      onAwakeningChanged: undefined,
      onFormChanged: undefined,
      onLogInput: undefined,
    };
  }

  private createMobaBuffAuraRings(): {
    blueBuffGroup: THREE.Group;
    redBuffGroup: THREE.Group;
  } {
    if (!GameEngine.mobaBlueRingGeo) {
      GameEngine.mobaBlueRingGeo = new THREE.TorusGeometry(0.95, 0.055, 8, 28);
    }
    if (!GameEngine.mobaRedRingGeo) {
      GameEngine.mobaRedRingGeo = new THREE.TorusGeometry(1.12, 0.06, 8, 28);
    }
    if (!GameEngine.mobaBuffCrystalGeo) {
      GameEngine.mobaBuffCrystalGeo = new THREE.OctahedronGeometry(0.16, 0);
    }

    const buildRingGroup = (
      ringGeo: THREE.TorusGeometry,
      ringHex: number,
      crystalHex: number,
      orbitRadius: number,
      phaseOffset: number,
      baseY: number
    ): THREE.Group => {
      const grp = new THREE.Group();
      grp.position.y = baseY;
      grp.visible = false;

      const ringMat = new THREE.MeshBasicMaterial({
        color: ringHex,
        transparent: true,
        opacity: 0.78,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      const ringMesh = new THREE.Mesh(ringGeo, ringMat);
      ringMesh.rotation.x = Math.PI * 0.5;
      grp.add(ringMesh);

      const crystalMat = new THREE.MeshBasicMaterial({
        color: crystalHex,
        transparent: true,
        opacity: 0.9,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      for (let k = 0; k < 3; k++) {
        const ang = phaseOffset + (k * Math.PI * 2) / 3;
        const crystal = new THREE.Mesh(GameEngine.mobaBuffCrystalGeo!, crystalMat);
        crystal.position.set(
          Math.cos(ang) * orbitRadius,
          0.26,
          Math.sin(ang) * orbitRadius
        );
        crystal.scale.set(0.85, 1.35, 0.85);
        grp.add(crystal);
      }
      return grp;
    };

    return {
      blueBuffGroup: buildRingGroup(GameEngine.mobaBlueRingGeo, 0x38bdf8, 0x93c5fd, 1.05, 0, 0.35),
      redBuffGroup: buildRingGroup(GameEngine.mobaRedRingGeo, 0xef4444, 0xfb923c, 1.22, Math.PI / 3, 0.42),
    };
  }

  /** One bone palette and as few draw calls as possible for a hero model used in the 5v5 map. */
  private slimHeroAvatar(avatar: LoadedUniversalAvatar, skinId: string): void {
    try {
      // Recoloured skins tint every garment on its own, so their pieces have to stay separate.
      if (skinId !== 'skin_default' || avatar.vrm) {
        shareSkeletons(avatar.container);
        return;
      }
      const geometries = mergeSkinnedParts(avatar.container, { keyOf: heroMaterialKey });
      const dispose = avatar.dispose;
      avatar.dispose = () => {
        for (const g of geometries) g.dispose();
        dispose();
      };
    } catch (err) {
      console.warn('[MobaRift] hero model kept as it was:', err);
    }
  }

  /**
   * Starts building the shaders of `root`. A picture that goes through the glow passes needs other ones
   * than a picture drawn straight to the screen, and three.js picks them by where it would draw right now.
   */
  private compileInto(root: THREE.Object3D, glow: boolean): Promise<unknown> {
    const before = this.renderer.getRenderTarget();
    this.renderer.setRenderTarget(glow && this.composer ? this.composer.inputBuffer : null);
    try {
      return this.renderer.compileAsync(root, this.cameraRig.camera, this.scene);
    } finally {
      this.renderer.setRenderTarget(before);
    }
  }

  /** Lets the GPU driver build the shaders of `root` in the background, so showing it does not stall. */
  private async compileBeforeShown(root: THREE.Object3D, maxMs = 2500, glow = this.shouldUseComposer()): Promise<void> {
    if (this.isSoftwareGl || !this.renderer || !this.scene || !this.cameraRig) return;
    try {
      await Promise.race([
        this.compileInto(root, glow),
        new Promise<void>((resolve) => window.setTimeout(resolve, maxMs)),
      ]);
      keepPrograms(this.renderer);
    } catch {
      // Not fatal: the shaders are then built on first use.
    }
  }

  /** Shaders and textures of a model that loads in mid-match go to the GPU before it is first drawn. */
  private async warmUpModel(model: THREE.Object3D): Promise<void> {
    await this.compileBeforeShown(model, 1500);
    await this.uploadTextures(model);
  }

  private async uploadTextures(model: THREE.Object3D): Promise<void> {
    if (this.disposed || !this.renderer || this.isSoftwareGl) return;
    const maps = new Set<THREE.Texture>();
    model.traverse((o) => {
      const mat = (o as THREE.Mesh).material;
      for (const m of Array.isArray(mat) ? mat : mat ? [mat] : []) {
        const { map, emissiveMap } = m as THREE.MeshToonMaterial;
        if (map) maps.add(map);
        if (emissiveMap) maps.add(emissiveMap);
      }
    });
    for (const map of maps) {
      if (this.disposed) return;
      this.renderer.initTexture(map);
      await this.nextMacrotaskYield();
    }
  }

  /** The awakening layer used to be made at the first awakening, which held the picture for seconds. */
  private readyAwakening(): void {
    if (this.isSoftwareGl || !this.vfx) return;
    this.renderer.initTexture(this.vfx.readyAwakening());
  }

  /**
   * Builds the shaders of everything that first shows up in a fight (slashes, sparks, damage numbers,
   * summons) one group at a time while the players are still walking out of the base.
   */
  private async compileFightEffects(epoch: number, done: ReadonlySet<THREE.Object3D>): Promise<void> {
    this.readyAwakening();
    const groups = this.scene.children.filter(
      (o) => !done.has(o) && o !== this.arena?.group && !(o as THREE.Light).isLight
    );
    if (this.effectBatcher && !this.isSoftwareGl) {
      // Effects whose materials only exist while they are being cast. One of each stays for good:
      // three.js forgets a custom shader once no material holds it, however long its program is kept.
      this.castShaders ??= new THREE.Group().add(projectileShaderSample(), new StrikeSurface().mesh);
      await this.compileBeforeShown(this.castShaders, 2500);
      const batched = this.effectBatcher.samples(this.castShaders);
      await this.compileBeforeShown(batched, 2500);
      if (this.disposed || this.mobaMatchEpoch !== epoch || !this.mobaRiftActive) return;
      this.lineUpUnseen([this.castShaders, batched]);
    }
    for (const group of groups) {
      if (this.disposed || this.mobaMatchEpoch !== epoch || !this.mobaRiftActive) return;
      await this.compileBeforeShown(group, 900);
      // Plain materials are drawn in batches here, and those had their turn above.
      if (group.parent) this.lineUpUnseen([group], true);
      await this.nextMacrotaskYield();
    }
  }

  /** Hidden effects still to be drawn once, and the looks that are done or waiting. See `drawUnseen`. */
  private readonly unseen: THREE.Object3D[] = [];
  /** Samples that are not part of the scene. */
  private readonly looseSamples = new WeakSet<THREE.Object3D>();
  private readonly drawnLooks = new Set<string>();

  /**
   * The same for duels and training. Every first slash, spark and damage number used to stop the picture
   * while its shader was built, which is what made the start of a match stutter.
   */
  private async prepareDuelEffects(): Promise<void> {
    if (this.isSoftwareGl || !this.renderer || this.isMobaRiftMode()) return;
    const run = ++this.duelEffectsRun;
    const stale = () => this.disposed || run !== this.duelEffectsRun || this.mobaRiftActive || this.isMobaRiftMode();
    this.castShaders ??= new THREE.Group().add(projectileShaderSample(), new StrikeSurface().mesh);
    this.readyAwakening();
    const groups = [this.castShaders, ...this.scene.children.filter((o) => !(o as THREE.Light).isLight)];
    const glow = this.shouldUseComposer();
    for (const group of groups) {
      await this.compileBeforeShown(group, 1500, glow);
      if (stale()) return;
      await this.uploadTextures(group);
      if (stale()) return;
    }
    this.lineUpUnseen(groups);
    // Aiming an ultimate, or a machine that turns out too slow, draws without the glow: have those ready too.
    if (!glow) return;
    for (const group of groups) {
      await this.compileBeforeShown(group, 1500, false);
      if (stale()) return;
      await this.nextMacrotaskYield();
    }
  }

  /** Lets the graphics driver finish the shaders of one effect nobody has seen yet, before a picture is drawn. */
  private drawSomeUnseen(glow: boolean): void {
    const one = this.unseen.shift()!;
    let top = one;
    while (top.parent) top = top.parent;
    const loose = top !== this.scene;
    if (loose && !this.looseSamples.has(top)) return;
    const buffer = glow ? this.composer?.inputBuffer : null;
    const target = buffer ? new THREE.WebGLRenderTarget(8, 8, {
      type: buffer.texture.type,
      samples: buffer.samples,
      depthBuffer: buffer.depthBuffer,
      stencilBuffer: buffer.stencilBuffer,
    }) : null;
    if (loose) this.scene.add(top);
    try {
      drawUnseen(this.renderer, this.scene, this.cameraRig.camera, target, [one]);
    } catch (err) {
      console.warn('[Effects] first drawing skipped:', err);
      this.unseen.length = 0;
    } finally {
      if (loose) this.scene.remove(top);
      target?.dispose();
    }
  }

  /** Lines up what is hidden in `groups` to be drawn once. Their shaders are ready by now. */
  private lineUpUnseen(groups: readonly THREE.Object3D[], ownShaders = false): void {
    for (const g of groups) if (!g.parent) this.looseSamples.add(g);
    this.unseen.push(...unseenSamples(this.renderer, groups, this.drawnLooks, ownShaders));
  }

  private async loadMobaHeroAvatarWithRetry(
    entry: MobaRiftPlayerEntry,
    epoch: number
  ): Promise<void> {
    const f = entry.fighter;
    const targetFormKey = `${f.spec.id}|${f.currentForm.id}|${f.subMode}|${f.equippedSkinId}`;
    if (entry.loadingFormKey === targetFormKey) return;
    if (entry.loadedFormKey === targetFormKey) {
      // Switched back before the other form finished loading: drop that load so it cannot
      // overwrite the form the hero is actually in.
      if (entry.loadingFormKey) {
        entry.loadingFormKey = '';
        f.setAwaitingExternalModel(false);
      }
      return;
    }
    entry.loadingFormKey = targetFormKey;
    if (!this.mobaRiftActive && hasManifestModel(f.spec.id)) {
      f.setAwaitingExternalModel(true);
    }

    try {
      await loadModelManifest();
      let override: LoadedUniversalAvatar | null = null;
      for (let attempt = 0; attempt < 3; attempt++) {
        if (this.disposed || this.mobaMatchEpoch !== epoch || !this.mobaRiftActive) {
          return;
        }
        try {
          override = await tryLoadFormModelOverride(
            f.spec.id,
            f.currentForm.id,
            f.subMode,
            f.equippedSkinId
          );
        } catch {
          override = null;
        }
        if (override) break;
        if (attempt < 2) {
          await new Promise<void>((resolve) => window.setTimeout(resolve, 250));
        }
      }

      if (this.disposed || this.mobaMatchEpoch !== epoch || !this.mobaRiftActive) {
        override?.dispose();
        return;
      }
      if (entry.loadingFormKey !== targetFormKey) {
        override?.dispose();
        return;
      }

      if (override) {
        this.fixBogusPosedModelYaw(override);
        this.slimHeroAvatar(override, f.equippedSkinId);
        await this.warmUpModel(override.container);
        if (
          this.disposed || this.mobaMatchEpoch !== epoch || !this.mobaRiftActive ||
          entry.loadingFormKey !== targetFormKey
        ) {
          override.dispose();
          return;
        }
        if (entry.loadedAvatar && entry.loadedAvatar !== override) {
          f.attachUniversalAvatar(null);
          entry.loadedAvatar.dispose();
        }
        entry.loadedAvatar = override;
        entry.loadedFormKey = targetFormKey;
        f.setAwaitingExternalModel(false);
        f.attachUniversalAvatar(override);
      } else {
        f.setAwaitingExternalModel(false);
      }
    } catch {
      f.setAwaitingExternalModel(false);
    } finally {
      if (entry.loadingFormKey === targetFormKey) {
        entry.loadingFormKey = '';
      }
    }
  }

  private createMobaOverheadBar(
    username: string,
    teamRelation: 'self' | 'ally' | 'enemy'
  ): {
    sprite: THREE.Sprite;
    canvas: HTMLCanvasElement;
    ctx: CanvasRenderingContext2D | null;
    tex: THREE.CanvasTexture;
  } {
    const { canvas, ctx, tex } = liveCanvas(320, 80);
    tex.colorSpace = THREE.SRGBColorSpace;
    const mat = new THREE.SpriteMaterial({
      map: tex,
      transparent: true,
      depthTest: false,
      depthWrite: false,
    });
    const sprite = new THREE.Sprite(mat);
    sprite.scale.set(4.15, 4.15 / 4, 1);
    sprite.center.y = 46 / 80;
    sprite.renderOrder = 22;
    sprite.frustumCulled = false;
    this.drawMobaOverheadBarCanvas(ctx, tex, username, 100, 100, 1, teamRelation, undefined, 0, 300, 0);
    return { sprite, canvas, ctx, tex };
  }

  private drawMobaOverheadBarCanvas(
    ctx: CanvasRenderingContext2D | null,
    tex: THREE.CanvasTexture,
    username: string,
    hp: number,
    maxHp: number,
    level: number,
    teamRelation: 'self' | 'ally' | 'enemy',
    buffs?: ReadonlyArray<MobaHeroBuffState>,
    rage = 0,
    maxRage = 300,
    shieldHp = 0,
    energyPct = 0, stacks = 0, capacity = 0, charged = false, fuse = 0
  ): void {
    if (!ctx) return;
    const w = 320;
    const h = ctx.canvas.height;
    ctx.clearRect(0, 0, w, h);

    const tag = splitBotName((username || 'Hero').trim());
    const displayName = tag.name;

    // Username pill (full clean username, auto-shrinking 14px -> 11px, never truncated)
    const namePillX = 46;
    const namePillW = w - 52;
    ctx.fillStyle = 'rgba(2, 6, 23, 0.78)';
    ctx.fillRect(namePillX, 2, namePillW, 20);
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.25)';
    ctx.lineWidth = 1;
    ctx.strokeRect(namePillX, 2, namePillW, 20);

    let fontSize = 14;
    ctx.font = `bold ${fontSize}px sans-serif`;
    const chipW = tag.bot ? 34 : 0;
    while (fontSize > 11 && ctx.measureText(displayName).width > namePillW - 10 - chipW) {
      fontSize -= 1;
      ctx.font = `bold ${fontSize}px sans-serif`;
    }
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    if (tag.bot) {
      const left = namePillX + (namePillW - ctx.measureText(displayName).width - chipW) * 0.5;
      ctx.fillStyle = '#0e7490';
      ctx.fillRect(left, 4, chipW - 5, 16);
      ctx.fillStyle = '#ecfeff';
      ctx.font = 'bold 11px sans-serif';
      ctx.fillText('BOT', left + (chipW - 5) * 0.5, 12.5);
      ctx.font = `bold ${fontSize}px sans-serif`;
    }
    ctx.fillStyle =
      teamRelation === 'self'
        ? '#bbf7d0'
        : teamRelation === 'ally'
          ? '#bae6fd'
          : '#fecaca';
    ctx.fillText(displayName, namePillX + (namePillW + chipW) * 0.5, 12);

    // Golden Lv badge on left
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(4, 14, 38, 41);
    ctx.strokeStyle = '#facc15';
    ctx.lineWidth = 2;
    ctx.strokeRect(4, 14, 38, 41);
    ctx.fillStyle = '#facc15';
    ctx.font = 'bold 9px sans-serif';
    ctx.fillText('LV', 23, 24);
    ctx.fillStyle = '#fef08a';
    ctx.font = 'bold 15px sans-serif';
    ctx.fillText(`${Math.max(1, Math.floor(level))}`, 23, 41);

    // Active mini buff badges on right (❄️ / 🔥 / 🐙)
    const activeIcons: Array<{ icon: string; border: string }> = [];
    if (buffs && buffs.length > 0) {
      const seen = new Set<string>();
      for (let i = 0; i < buffs.length; i++) {
        const b = buffs[i];
        if (b.remainingSec <= 0 || seen.has(b.id)) continue;
        seen.add(b.id);
        if (b.id === 'blue_buff') activeIcons.push({ icon: '❄️', border: '#38bdf8' });
        else if (b.id === 'red_buff') activeIcons.push({ icon: '🔥', border: '#f97316' });
        else if (b.id === 'kraken_buff') activeIcons.push({ icon: '🐙', border: '#a855f7' });
        else if (b.id === 'kraken_emperor') activeIcons.push({ icon: '👑', border: '#ffb52e' });
      }
    }

    const badgesWidth = activeIcons.length > 0 ? activeIcons.length * 24 + 2 : 0;
    const barX = 46;
    const barY = 25;
    const barW = Math.max(120, w - 52 - badgesWidth);
    const barH = 18;

    // HP bar background
    ctx.fillStyle = 'rgba(15, 23, 42, 0.94)';
    ctx.fillRect(barX, barY, barW, barH);

    const safeMaxHp = Math.max(1, maxHp);
    const ratio = Math.max(0, Math.min(1, hp / safeMaxHp));
    const innerW = barW - 4;
    const hpFillW = Math.round(innerW * ratio);
    const fillColor =
      teamRelation === 'self'
        ? '#22c55e'
        : teamRelation === 'ally'
          ? '#38bdf8'
          : '#ef4444';
    ctx.fillStyle = fillColor;
    ctx.fillRect(barX + 2, barY + 2, hpFillW, barH - 4);

    // Crisp cyan-white shield cap/overlay proportional to shieldHp / maxHp
    if (shieldHp > 0) {
      const shieldRatio = Math.max(0, Math.min(1, shieldHp / safeMaxHp));
      const shieldW = Math.max(2, Math.round(innerW * shieldRatio));
      const shieldStart = Math.max(0, Math.min(innerW - shieldW, hpFillW));
      const sx = barX + 2 + shieldStart;
      ctx.fillStyle = 'rgba(224, 242, 254, 0.92)';
      ctx.fillRect(sx, barY + 2, shieldW, barH - 4);
      ctx.fillStyle = '#22d3ee';
      ctx.fillRect(sx, barY + 2, shieldW, 3);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(sx, barY + 2, 2, barH - 4);
    }

    // Segment dividers
    ctx.fillStyle = 'rgba(2, 6, 23, 0.5)';
    for (let s = 1; s < 5; s++) {
      const sx = barX + Math.round((barW * s) / 5);
      ctx.fillRect(sx, barY + 2, 1, barH - 4);
    }

    ctx.strokeStyle = 'rgba(248, 250, 252, 0.72)';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(barX, barY, barW, barH);

    // Render mini buff badges to the right of HP bar
    for (let i = 0; i < activeIcons.length; i++) {
      const bx = barX + barW + 4 + i * 24;
      const by = barY;
      ctx.fillStyle = 'rgba(15, 23, 42, 0.95)';
      ctx.fillRect(bx, by, 21, barH);
      ctx.strokeStyle = activeIcons[i].border;
      ctx.lineWidth = 1.5;
      ctx.strokeRect(bx, by, 21, barH);
      ctx.font = '12px sans-serif';
      ctx.fillStyle = '#ffffff';
      ctx.fillText(activeIcons[i].icon, bx + 10.5, by + barH * 0.5 + 0.5);
    }

    // Per-hero RAGE BAR directly underneath HP bar (for every hero: self, ally, enemy)
    const rageY = 45;
    const rageH = 10;
    ctx.fillStyle = 'rgba(15, 23, 42, 0.94)';
    ctx.fillRect(barX, rageY, barW, rageH);

    const safeMaxRage = Math.max(1, maxRage);
    const rageRatio = Math.max(0, Math.min(1, rage / safeMaxRage));
    const rageFillW = Math.round((barW - 2) * rageRatio);
    if (rageFillW > 0) {
      const rageGrad = ctx.createLinearGradient(barX + 1, rageY, barX + barW - 1, rageY);
      if (rage >= 200) {
        rageGrad.addColorStop(0, '#fb923c');
        rageGrad.addColorStop(1, '#fef08a');
      } else {
        rageGrad.addColorStop(0, '#f59e0b');
        rageGrad.addColorStop(1, '#facc15');
      }
      ctx.fillStyle = rageGrad;
      ctx.fillRect(barX + 1, rageY + 1, rageFillW, rageH - 2);
    }

    // 3 segment notches (100, 200, 300)
    ctx.fillStyle = 'rgba(2, 6, 23, 0.65)';
    for (const mark of [100, 200, 300]) {
      if (mark >= safeMaxRage) continue;
      const nx = barX + Math.round((barW * mark) / safeMaxRage);
      ctx.fillRect(nx, rageY + 1, 1, rageH - 2);
    }

    ctx.strokeStyle = 'rgba(250, 204, 21, 0.58)';
    ctx.lineWidth = 1;
    ctx.strokeRect(barX, rageY, barW, rageH);
    ctx.fillStyle = '#11172e';
    ctx.fillRect(barX, 56, barW, 5);
    ctx.fillStyle = '#ad92ff';
    ctx.fillRect(barX + 1, 57, (barW - 2) * energyPct / 100, 3);
    if (capacity > 0) {
      const step = barW / capacity;
      const fill = ctx.createLinearGradient(0, 64, 0, 74);
      fill.addColorStop(0, '#ffffff');
      fill.addColorStop(.26, charged ? '#ffed8c' : '#95ffff');
      fill.addColorStop(.72, charged ? '#ed8307' : '#168de0');
      fill.addColorStop(1, charged ? '#ffca42' : '#50eaff');
      ctx.save();
      ctx.translate(barX + 4, 0);
      for (let i = 0; i < capacity; i++) {
        const x = i * step;
        ctx.beginPath();
        ctx.moveTo(x, 63);
        ctx.lineTo(x + step - 6, 63);
        ctx.lineTo(x + step - 10, 74);
        ctx.lineTo(x - 4, 74);
        ctx.closePath();
        ctx.fillStyle = i < stacks ? fill : '#273653';
        ctx.fill();
        ctx.strokeStyle = '#050d21';
        ctx.lineWidth = 2;
        ctx.stroke();
        if (i < stacks) {
          ctx.fillStyle = '#ffffffbb';
          ctx.fillRect(x + 1, 65, step - 11, 1.5);
        }
      }
      ctx.restore();
      if (fuse > 0) {
        ctx.fillStyle = '#081125';
        ctx.fillRect(barX, 75, barW, 4);
        ctx.fillStyle = fuse <= 6 ? '#ff7954' : charged ? '#ffe786' : '#71edff';
        ctx.fillRect(barX, 76, barW * fuse / 24, 2);
      }
    }

    tex.needsUpdate = true;
  }

  private disposeOnlineExtraFighters(): void {
    this.onlineExtraEpoch += 1;
    this.onlinePrimaryOppUid = '';
    for (const entry of this.onlineExtraFighters.values()) {
      if (entry.loadedAvatar) {
        entry.fighter.attachUniversalAvatar(null);
        entry.loadedAvatar.dispose();
        entry.loadedAvatar = null;
      }
      this.scene?.remove(entry.fighter.rig.root);
      entry.fighter.dispose();
      this.scene?.remove(entry.hpBarSprite);
      entry.hpBarSprite.material.dispose();
      entry.hpTex.dispose();
    }
    this.onlineExtraFighters.clear();
  }

  private drawOnlineExtraOverheadBar(
    entry: {
      username: string;
      team: 1 | 2;
      hpCanvas: HTMLCanvasElement;
      hpCtx: CanvasRenderingContext2D | null;
      hpTex: THREE.CanvasTexture;
      lastHpDrawn: number;
      lastMaxHpDrawn: number;
    },
    hp: number,
    maxHp: number
  ): void {
    const rHp = Math.max(0, Math.round(hp));
    const rMax = Math.max(1, Math.round(maxHp));
    if (entry.lastHpDrawn === rHp && entry.lastMaxHpDrawn === rMax) return;
    entry.lastHpDrawn = rHp;
    entry.lastMaxHpDrawn = rMax;
    const ctx = entry.hpCtx;
    if (!ctx) return;
    const w = entry.hpCanvas.width;
    const h = entry.hpCanvas.height;
    ctx.clearRect(0, 0, w, h);
    const isAlly = entry.team === this.onlineLocalTeam;
    ctx.font = '700 22px system-ui, -apple-system, sans-serif';
    ctx.textAlign = 'center';
    ctx.lineWidth = 5;
    ctx.strokeStyle = 'rgba(2,6,23,0.92)';
    const label = `${isAlly ? '★ ' : ''}${entry.username.slice(0, 16)}`;
    ctx.strokeText(label, w / 2, 28);
    ctx.fillStyle = isAlly ? '#7dd3fc' : '#fca5a5';
    ctx.fillText(label, w / 2, 28);
    const bx = 30;
    const by = 40;
    const bw = w - 60;
    const bh = 18;
    ctx.fillStyle = 'rgba(15,23,42,0.88)';
    ctx.fillRect(bx - 2, by - 2, bw + 4, bh + 4);
    const pct = Math.max(0, Math.min(1, rHp / rMax));
    ctx.fillStyle = isAlly ? '#22c55e' : '#ef4444';
    ctx.fillRect(bx, by, bw * pct, bh);
    ctx.strokeStyle = isAlly ? 'rgba(125,211,252,0.85)' : 'rgba(248,113,113,0.85)';
    ctx.lineWidth = 2;
    ctx.strokeRect(bx, by, bw, bh);
    entry.hpTex.needsUpdate = true;
  }

  private async loadOnlineExtraAvatar(
    uid: string,
    epoch: number
  ): Promise<void> {
    const entry = this.onlineExtraFighters.get(uid);
    if (!entry) return;
    const f = entry.fighter;
    const targetKey = `${f.spec.id}|${f.currentForm.id}|${f.subMode}|${f.equippedSkinId}`;
    if (entry.loadedFormKey === targetKey) return;
    try {
      await loadModelManifest();
      const override = await tryLoadFormModelOverride(
        f.spec.id,
        f.currentForm.id,
        f.subMode,
        f.equippedSkinId
      );
      if (this.disposed || this.onlineExtraEpoch !== epoch || !this.onlineExtraFighters.has(uid)) {
        override?.dispose();
        return;
      }
      if (override) {
        this.fixBogusPosedModelYaw(override);
        if (entry.loadedAvatar && entry.loadedAvatar !== override) {
          f.attachUniversalAvatar(null);
          entry.loadedAvatar.dispose();
        }
        entry.loadedAvatar = override;
        entry.loadedFormKey = targetKey;
        f.setAwaitingExternalModel(false);
        f.attachUniversalAvatar(override);
      }
    } catch {
      f.setAwaitingExternalModel(false);
    }
  }

  private spawnOnlineExtraFighters(
    pkt: Extract<ServerWsPacket, { type: 'match_start' }>,
    localUid: string,
    primaryOppUid: string
  ): void {
    this.disposeOnlineExtraFighters();
    this.onlinePrimaryOppUid = primaryOppUid;
    if (
      pkt.mode === 'RANKED_3V3' ||
      pkt.mode === 'RANKED_1V1' ||
      pkt.mode === 'RANKED_1V1_TEAM_RELAY'
    ) {
      return;
    }
    const epoch = this.onlineExtraEpoch;
    const remoteCallbacks = this.createMobaRemoteFighterCallbacks();
    const isTwinBase = pkt.mode === 'TREASURE_RUSH_2V2';
    const baseSpawnOffset = isTwinBase ? 11.0 : 8.4;

    for (let i = 0; i < pkt.players.length; i++) {
      const p = pkt.players[i];
      if (p.profile.uid === localUid) continue;
      if (primaryOppUid && p.profile.uid === primaryOppUid && pkt.mode !== 'COOP_BOSS_RAID') {
        continue;
      }
      const isAlly = p.team === this.onlineLocalTeam;
      const spec = this.buildEnduranceCombatSpec(getCharacterSpec(p.fighterId));
      const f = new Fighter(
        isAlly ? 1 : 2,
        spec,
        this.assetManager.assets,
        this.vfx,
        this.sound,
        this.projectiles,
        remoteCallbacks
      );
      f.isRemoteControlled = true;
      if (p.skinId) {
        f.setEquippedSkin(p.skinId);
      }
      const spreadZ = ((p.slot % 3) - 1) * 2.8;
      const sx = p.team === 1 ? -baseSpawnOffset : baseSpawnOffset;
      const yaw = p.team === 1 ? Math.PI / 2 : -Math.PI / 2;
      f.resetForRound(sx, yaw, false);
      f.position.set(sx, 0, spreadZ);
      f.rig.root.position.copy(f.position);
      f.rig.root.rotation.y = yaw;
      f.rig.root.visible = true;
      this.scene.add(f.rig.root);

      const bar = this.createMobaOverheadBar(p.profile.username, isAlly ? 'ally' : 'enemy');
      bar.sprite.position.set(sx, f.getRenderedWorldHeight() + 0.9, spreadZ);
      bar.sprite.visible = true;
      this.scene.add(bar.sprite);

      const entry = {
        uid: p.profile.uid,
        team: p.team,
        slot: p.slot as MatchSlot,
        username: p.profile.username,
        fighter: f,
        net: {
          active: true,
          hasSnapshot: false,
          lastReceivedAtMs: performance.now(),
          targetPos: new THREE.Vector3(sx, 0, spreadZ),
          velocity: new THREE.Vector3(),
          targetYaw: yaw,
          state: 'idle',
        },
        lastActionAtMs: 0,
        lastActionState: 'idle',
        hpBarSprite: bar.sprite,
        hpCanvas: bar.canvas,
        hpCtx: bar.ctx,
        hpTex: bar.tex,
        lastHpDrawn: -1,
        lastMaxHpDrawn: -1,
        loadedAvatar: null as LoadedUniversalAvatar | null,
        loadedFormKey: '',
      };
      this.drawOnlineExtraOverheadBar(entry, f.hp, f.maxHp);
      this.onlineExtraFighters.set(p.profile.uid, entry);
      void this.loadOnlineExtraAvatar(p.profile.uid, epoch);
    }
  }

  private applyRemoteFighterActionVisual(
    fighter: Fighter,
    targetPos: THREE.Vector3,
    remoteState: string | undefined,
    nowMs: number,
    prevStateRef: { state: string; atMs: number },
    attackEvent?: { damage?: number; comboCount?: number; moveName?: string }
  ): void {
    if (!fighter || fighter.hp <= 0 || fighter.state === 'ko') return;
    if (fighter.activeAttack?.targeted) return;
    const st = remoteState || 'idle';
    if (st === 'guard' || st === 'perfect_guard') {
      if (fighter.state !== 'guard' && fighter.state !== 'perfect_guard') {
        fighter.startGuard(nowMs);
      }
      prevStateRef.state = st;
      return;
    }
    if (fighter.state === 'guard' || fighter.state === 'perfect_guard') {
      fighter.stopGuard();
    }

    if (st === 'dash' && prevStateRef.state !== 'dash' && nowMs - prevStateRef.atMs > 220) {
      prevStateRef.state = 'dash';
      prevStateRef.atMs = nowMs;
      this.vfx.spawnJumpForceTagBurst(fighter.position, fighter.getFormAccentHex());
      return;
    }

    const mouseSkill = mouseVisuals.get(st);
    if (mouseSkill) {
      // A single cast can relay several damage packets. Only start the visual once.
      if (st !== prevStateRef.state && fighter.rig.root.visible) {
        prevStateRef.state = st;
        prevStateRef.atMs = nowMs;
        fighter.faceTarget(targetPos);
        this.sound.withEmitter(fighter.position.x, fighter.position.z, () =>
          fighter.previewCustomSkill(mouseSkill.id, this.vfx, this.projectiles, this.sound, targetPos)
        );
      }
      return;
    }
    const isAttackish =
      Boolean(attackEvent) ||
      st === 'attack' ||
      st === 'skill' ||
      st === 'skill_U' ||
      st === 'skill_I';

    if (isAttackish) {
      // One cast is one performance, however long it runs and however many hits it reports.
      const newState = st !== prevStateRef.state;
      const shouldFire = st === 'attack'
        ? Boolean(attackEvent) || newState || nowMs - prevStateRef.atMs > 420
        : newState || (Boolean(attackEvent) && !fighter.activeAttack && nowMs - prevStateRef.atMs > 600);
      if (shouldFire) {
        prevStateRef.state = st;
        prevStateRef.atMs = nowMs;
        fighter.faceTarget(targetPos);
        if (st === 'skill' || st === 'skill_U' || st === 'skill_I') {
          const slot: SkillSlot = st === 'skill_I' ? 'I_neutral' : 'U_neutral';
          if (!fighter.startSkill(slot, targetPos, true, true)) {
            fighter.activeAttack = null;
            fighter.state = fighter.isGrounded ? 'idle' : 'jump';
            fighter.startSkill(slot, targetPos, true, true);
          }
        } else {
          const nextMove = resolveNextComboMove(
            fighter.comboChain,
            'J',
            !fighter.isGrounded,
            false,
            false,
            false,
            fighter.equippedComboTechs
          );
          if (!fighter.startComboMove(nextMove, 'J', targetPos)) {
            fighter.activeAttack = null;
            fighter.state = fighter.isGrounded ? 'idle' : 'jump';
            fighter.startComboMove('light_1', 'J', targetPos);
          }
        }
      }
      return;
    }

    if ((st === 'hit' || st === 'hitstun') && prevStateRef.state !== 'hit') {
      prevStateRef.state = 'hit';
      prevStateRef.atMs = nowMs;
      fighter.triggerHitFlash();
      return;
    }

    prevStateRef.state = st;
  }

  /**
   * Cast-onset FX for every 3v3 hero: a ground sigil ring, an energy pillar and a light flash in the
   * hero's form colour; ultimates add a Haki burst, a second ring and camera shake when close.
   * Fired on the state edge into 'skill' / 'ultimate' (one frame late at most).
   */
  private applyMobaGrade(on: boolean): void {
    const canvas = this.renderer?.domElement;
    if (!canvas) return;
    if (!on) {
      canvas.style.filter = '';
      this.mobaGradeOverlay?.remove();
      this.mobaGradeOverlay = null;
      return;
    }
    const g = MOBA_THEME_GRADE[this.mobaMapTheme] ?? MOBA_THEME_GRADE.grandline_classic;
    canvas.style.filter = this.graphicsQuality === 'low' ? '' : g.filter;
    if (!this.mobaGradeOverlay) {
      const div = document.createElement('div');
      div.setAttribute('aria-hidden', 'true');
      div.style.cssText = 'position:absolute;inset:0;pointer-events:none;z-index:1;';
      this.container.appendChild(div);
      this.mobaGradeOverlay = div;
    }
    this.mobaGradeOverlay.style.background = `radial-gradient(ellipse 75% 70% at 50% 48%, transparent 58%, ${g.vignette} 100%)`;
  }

  private detectMobaCastFx(): void {
    const seen = new Set<Fighter>();
    const fighters: Fighter[] = [];
    if (this.p1) fighters.push(this.p1);
    for (const e of this.mobaFighterMeta.values()) fighters.push(e.fighter);
    for (const f of fighters) {
      if (!f || seen.has(f)) continue;
      seen.add(f);
      const st = f.state;
      const prev = this.mobaCastFxState.get(f);
      this.mobaCastFxState.set(f, st);
      if (prev === undefined || st === prev || (st !== 'skill' && st !== 'ultimate')) continue;
      if (!f.rig.root.visible || f.hp <= 0) continue;
      const isUlt = st === 'ultimate';
      const accent = f.getFormAccentHex();
      const p = f.position;
      const drawn = !!f.activeAttack?.drawn || f.activeAttack?.targeted?.heldMs !== undefined;
      if (drawn && !isUlt) continue;
      if (this.p1 && f !== this.p1) {
        const dx = p.x - this.p1.position.x;
        const dz = p.z - this.p1.position.z;
        if (dx * dx + dz * dz > 60 * 60) continue;
      }
      _mobaCastFxPos.set(p.x, Math.max(0.05, p.y) + 0.08, p.z);
      if (!drawn) this.vfx.spawnShockwave(_mobaCastFxPos, accent, 0.4, isUlt ? 7.5 : 3.4, isUlt ? 0.5 : 0.32, 0, 0.85);
      if (isUlt && !drawn) {
        _mobaCastFxPos.y += 1.1;
        this.vfx.spawnSkillLight(_mobaCastFxPos, accent, 6.5, 22, 0.5);
        _mobaCastFxPos.y = Math.max(0.05, p.y);
        this.vfx.spawnEnergyPillar(_mobaCastFxPos, accent, 2.2, 20, 0.75);
        this.vfx.spawnShockwave(_mobaCastFxPos, 0xffffff, 0.3, 5.2, 0.42, 0, 0.6);
        _mobaCastFxPos.y += 1.2;
        this.vfx.spawnHakiLightningBurst(_mobaCastFxPos, 6, accent);
      }
      if (isUlt && this.p1) {
        const d = Math.hypot(p.x - this.p1.position.x, p.z - this.p1.position.z);
        if (d < 22) this.cameraRig.addTrauma(f === this.p1 ? 0.35 : 0.22 * (1 - d / 22));
      }
    }
  }

  /**
   * Brings the 1v1 "sakuga" hit pipeline (archetype audio, 3D slash arcs, shockwaves, Haki lightning,
   * hit-flash, weight-calibrated hitstop & camera shake) into the 3v3 MOBA rift.
   */
  private triggerMobaSakugaHitFx(opts: {
    attacker: Fighter;
    hitPos: THREE.Vector3;
    yaw: number;
    damage: number;
    tier: 'light' | 'heavy' | 'skill' | 'ultimate';
    targetKind: 'hero' | 'minion' | 'tower' | 'monster';
    isEpicMonster?: boolean;
    defenderFighter?: Fighter | null;
    skillType?: string;
    hakiLightning?: boolean;
    accentHexOverride?: number;
    isLocalAttacker: boolean;
    isLocalDefender?: boolean;
    playAudio?: boolean;
    steadyCamera?: boolean;
  }): void {
    const nowMs = performance.now();
    const attacker = opts.attacker;
    const profile = attacker.getFormSyncProfile();
    const accentHex = opts.accentHexOverride ?? attacker.getFormAccentHex();
    const accentCss = '#' + accentHex.toString(16).padStart(6, '0');
    const isHeroTarget = opts.targetKind === 'hero';
    const isHeroOrEpic = isHeroTarget || Boolean(opts.isEpicMonster);
    const isHeavyOrSkill = opts.tier === 'heavy' || opts.tier === 'skill';
    const isUlt = opts.tier === 'ultimate';
    const isCritFeel = opts.damage >= 240 || isUlt;
    const pos = opts.hitPos;

    if (opts.targetKind === 'hero' && opts.isLocalAttacker) {
      this.mobaLastLocalHeroHitMs = nowMs;
    }
    if (opts.isLocalAttacker && opts.hakiLightning) this.mobaHakiStrikeUntilMs = nowMs + 700;

    // 1) Layered archetype audio (throttled + distance gated for remote clashes)
    let audible = opts.isLocalAttacker || Boolean(opts.isLocalDefender);
    if (!audible && this.p1) {
      const dx = pos.x - this.p1.position.x;
      const dz = pos.z - this.p1.position.z;
      if (dx * dx + dz * dz < 28 * 28 && nowMs - this.mobaLastRemoteHitSfxMs >= 115) {
        audible = true;
        this.mobaLastRemoteHitSfxMs = nowMs;
      }
    }
    if (audible && opts.playAudio !== false) {
      const archetype = resolveHeroAudioArchetype(attacker.spec.id, opts.skillType);
      const local = opts.isLocalAttacker || Boolean(opts.isLocalDefender);
      this.sound.withEmitter(pos.x, pos.z, () => {
        this.sound.playHeroAttackHit(
          archetype,
          Math.max(1, attacker.comboHitCount || 1),
          isHeavyOrSkill || isUlt,
          isCritFeel
        );
        if (isUlt || (isHeroOrEpic && isCritFeel && opts.damage >= 300)) {
          this.sound.playFinisherBoom();
        }
      }, local || isUlt);
    }

    // 2) The blow, in what the attacker commands
    attacker.drawBlow(pos, opts.yaw, isUlt ? 3 : opts.tier === 'skill' ? 2 : isHeavyOrSkill ? 1 : 0,
      Boolean(opts.hakiLightning || isUlt || (profile.conquerorLightning && isHeavyOrSkill)));

    // 3) Defender flash + local feel
    opts.defenderFighter?.triggerHitFlash(
      Math.sin(opts.yaw), Math.cos(opts.yaw),
      isUlt ? 1 : opts.tier === 'skill' ? 0.68 : opts.tier === 'heavy' ? 0.52 : 0.28
    );
    if (opts.steadyCamera) return;
    if (opts.isLocalAttacker) {
      // Bosses take a steady stream of hits while players farm them. Treating each
      // one like a hero hit stacks camera trauma and makes the whole view wobble.
      // Keep the strong hitstop and screen punch for PvP; boss impact VFX still play above.
      if (isHeroTarget) {
        // Server-authoritative rift: no simulation hit-stop (it froze input/interpolation and swapped in
        // the duel camera for a few frames). Weight comes from a local camera kick + overlay glow instead.
        this.cameraRig.addTrauma(
          isUlt ? 0.56 : isHeavyOrSkill ? 0.34 : 0.14
        );
        if (isHeavyOrSkill || isUlt) this.kickCameraAlong(attacker.position, pos, isUlt ? 0.2 : 0.1, -0.12);
        if (isUlt) {
          this.cameraRig.punchFov(0.02, 0.05, 0.24);
          this.flashScreenAt(pos, 0.34, 0.26);
        }
        if (this.screenFlashesEnabled && (isHeavyOrSkill || isUlt)) {
          this.markBlowOnScreen(pos, isUlt ? 0.07 : 0.045);
          this.triggerChromaticPunch(isUlt ? 0.007 : 0.004, 0.18);
        }
      } else if (opts.targetKind === 'minion' || opts.targetKind === 'tower') {
        this.cameraRig.addTrauma(isUlt ? 0.2 : isHeavyOrSkill ? 0.12 : 0.06);
      }
    } else if (opts.isLocalDefender) {
      this.cameraRig.addTrauma(isUlt ? 0.44 : isHeavyOrSkill ? 0.24 : 0.12);
      if (isHeavyOrSkill || isUlt) this.kickCameraAlong(attacker.position, pos, isUlt ? 0.16 : 0.08, -0.1);
      if (isUlt) this.screenFx?.tintPulse(accentCss, 0.2, 0.42);
      if (this.screenFlashesEnabled && isUlt) {
        this.markBlowOnScreen(pos, 0.055);
      }
    } else if (isUlt && isHeroOrEpic && this.p1) {
      // Someone else's ultimate landing on screen near the local hero: a faint glow only.
      const ddx = pos.x - this.p1.position.x;
      const ddz = pos.z - this.p1.position.z;
      if (ddx * ddx + ddz * ddz < 26 * 26) this.flashScreenAt(pos, 0.15, 0.22);
    }
    // The number is not guessed here: `applyMobaFeed` shows what the match really counted.
  }

  private disposeMobaRift(): void {
    this.unionStage.clear();
    this.unionAim = this.unionAimShown = false;
    this.disposeOnlineExtraFighters();
    this.mobaMatchEpoch += 1;
    const wasActive = this.mobaRiftActive || Boolean(this.mobaArena);
    this.mobaRiftActive = false;
    this.mobaMounting = false;
    this.mobaMapTheme = 'grandline_classic';
    this.mobaAllowRemoteShop = false;
    this.localMobaDemoSim = null;
    this.localTeamChat = null;
    teamChat.clear();
    this.localMobaDemoBotUids = [];
    this.localMobaDemoSnapAcc = 0;
    this.localMobaDemoSimAcc = 0;
    this.mobaLastTowerShieldWarnAtMs = 0;
    this.mobaMonsterCcKeys.clear();
    this.mobaHitFxLastMs.clear();
    this.mobaLastRemoteHitSfxMs = 0;
    this.mobaLastLocalHeroHitMs = 0;
    this.mobaMinionCcLastFxMs = 0;
    this.localMobaDemoSnapCount = 0;

    this.applyMobaGrade(false);
    this.sound.clearListener();
    this.mobaMatrixFreezer.clear();
    this.mobaFrozen = false;
    this.mobaFreezeAtMs = 0;
    this.effectBatcher?.dispose();
    this.effectBatcher = null;
    this.heroGhost?.dispose();
    this.heroGhost = null;
    this.hitNumbers?.clear();
    if (this.vfx) this.vfx.floorAt = null;
    if (this.mobaArena) {
      this.scene?.remove(this.mobaArena.group);
      this.mobaArena.dispose();
      this.mobaArena = null;
    }
    if (this.mobaStructures) {
      this.scene?.remove(this.mobaStructures.group);
      this.mobaStructures.dispose();
      this.mobaStructures = null;
    }
    if (this.mobaUnits) {
      this.scene?.remove(this.mobaUnits.group);
      this.mobaUnits.dispose();
      this.mobaUnits = null;
    }
    if (this.mobaFog) {
      this.scene?.remove(this.mobaFog.mesh);
      this.mobaFog.dispose();
      this.mobaFog = null;
    }
    if (this.mobaStealthVisuals) {
      this.mobaStealthVisuals.dispose();
      this.mobaStealthVisuals = null;
    }
    this.mobaAllyStealthBuf.length = 0;

    const disposedFighters = new Set<Fighter>();
    for (const entry of this.mobaFighterMeta.values()) {
      this.scene?.remove(entry.hpBarSprite);
      (entry.hpBarSprite.material as THREE.SpriteMaterial).dispose();
      entry.hpTex.dispose();
      for (const grp of [entry.blueBuffGroup, entry.redBuffGroup]) {
        entry.fighter.rig.root.remove(grp);
        grp.traverse((child) => {
          const m = child as THREE.Mesh;
          if (m.isMesh && m.material) {
            if (Array.isArray(m.material)) {
              for (const sub of m.material) sub.dispose();
            } else {
              m.material.dispose();
            }
          }
        });
      }
      if (entry.loadedAvatar) {
        entry.fighter.attachUniversalAvatar(null);
        entry.loadedAvatar.dispose();
        entry.loadedAvatar = null;
      }
      if (!this.p1Squad.includes(entry.fighter) && !this.p2Squad.includes(entry.fighter)) {
        entry.fighter.dispose();
        this.scene?.remove(entry.fighter.rig.root);
        disposedFighters.add(entry.fighter);
      }
    }
    for (const f of this.mobaFighters.values()) {
      if (!disposedFighters.has(f) && !this.p1Squad.includes(f) && !this.p2Squad.includes(f)) {
        f.dispose();
        this.scene?.remove(f.rig.root);
      }
    }
    this.mobaFighters.clear();
    this.mobaFighterMeta.clear();
    this.mobaRecallFxNextAtMs.clear();
    this.vfx?.mobaMoments.reset();
    this.mobaHeroByUid.clear();

    this.lostEnemies = [];
    this.mobaHeroes = [];
    this.mobaTowers = [];
    this.mobaMinions = [];
    this.mobaMonsters = [];
    mobaNet.resetMatch();
    this.mobaSurrender = null;
    this.mobaPings = [];
    this.mobaRecentEvents = [];
    this.mobaLastTowerShieldWarnAtMs = 0;
    this.mobaHeroPositionsBuf.length = 0;
    this.mobaMoveJoystick.dx = 0;
    this.mobaMoveJoystick.dz = 0;
    this.mobaAimDir.valid = false;
    this.mobaOrbitDragging = false;
    this.mobaRoomCode = '';
    if (this.p1) {
      this.p1.mobaUnlockedTier = null;
      this.p1.isMobaHero = false;
    }
    this.mobaLocalUid = '';
    this.mobaElapsedSec = 0;
    this.mobaTeam1Kills = 0;
    this.mobaTeam2Kills = 0;

    if (this.arena) {
      this.arena.group.visible = wasActive ? true : (this.savedMobaArenaVisible ?? this.arena.group.visible);
      this.savedMobaArenaVisible = null;
    }
    if (this.scene && this.savedMobaSceneBg !== null) {
      this.scene.background = this.savedMobaSceneBg;
      this.savedMobaSceneBg = null;
    }
    if (this.scene && this.savedMobaSceneFog !== null) {
      this.scene.fog = this.savedMobaSceneFog;
      this.savedMobaSceneFog = null;
    }
    if (this.sunLight && wasActive) {
      this.sunLight.position.set(24, 25, 12);
      this.sunLight.target.position.set(0, 0, 0);
      this.sunLight.target.updateMatrixWorld();
      this.sunLight.shadow.camera.left = -22;
      this.sunLight.shadow.camera.right = 22;
      this.sunLight.shadow.camera.top = 22;
      this.sunLight.shadow.camera.bottom = -22;
      this.sunLight.shadow.camera.updateProjectionMatrix();
    }
    this.cameraRig?.setMobaCameraMode(false);
    if (wasActive) {
      this.applyEffectiveRenderQuality(true);
    }
    if (wasActive && this.p1Squad.length < 3 && !this.disposed) {
      this.rebuildFighters();
    }
  }

  private async mountMobaRift(
    pkt: Extract<ServerWsPacket, { type: 'match_start' }>,
    localUid: string,
    opts?: { mapTheme?: MobaMapThemeId; allowRemoteShop?: boolean }
  ): Promise<boolean> {
    this.disposeMobaRift();
    this.mobaMapTheme = opts?.mapTheme ?? 'grandline_classic';
    this.mobaAllowRemoteShop = opts?.allowRemoteShop ?? true;
    const epoch = this.mobaMatchEpoch;
    const entryShownAt = performance.now();
    this.mobaEntrySkipped = false;
    this.mobaEntryWaits.clear();
    this.onMobaEntry?.({
      players: pkt.players, localUid, mapTheme: this.mobaMapTheme, botMatch: pkt.isBotMatch, ranked: !pkt.isBotMatch,
    });
    if (this.onMobaEntry) {
      this.sound.playFireWhoosh();
      window.setTimeout(() => { if (this.mobaMatchEpoch === epoch && !this.disposed) this.sound.playFinisherBoom(); }, 820);
    }

    let MobaArenaCtor: typeof import('./MobaArena').MobaArena;
    let MobaStructuresCtor: typeof import('./MobaStructures').MobaStructures;
    let MobaUnitsCtor: typeof import('./MobaUnits').MobaUnits;
    let FogOfWarCtor: typeof import('./FogOfWar').FogOfWar;
    let StealthVisualCtor: typeof import('./StealthVisualController').StealthVisualController;
    try {
      const [arenaMod, structuresMod, unitsMod, fogMod, stealthMod] = await Promise.all([
        import('./MobaArena'),
        import('./MobaStructures'),
        import('./MobaUnits'),
        import('./FogOfWar'),
        import('./StealthVisualController'),
      ]);
      MobaArenaCtor = arenaMod.MobaArena;
      MobaStructuresCtor = structuresMod.MobaStructures;
      MobaUnitsCtor = unitsMod.MobaUnits;
      FogOfWarCtor = fogMod.FogOfWar;
      StealthVisualCtor = stealthMod.StealthVisualController;
    } catch (err) {
      console.error('[GameEngine.mountMobaRift] failed to lazy-load MOBA modules:', err);
      return false;
    }
    if (this.disposed || this.mobaMatchEpoch !== epoch) {
      return false;
    }

    this.mobaMounting = true;
    try {
      // Clear legacy 3v3 fighters cleanly before spawning the 10 Rift players
      this.disposeSquadBenchAvatars();
      this.p1Squad[0]?.attachCustomVrm(null);
      this.customP1UniversalOwner?.attachUniversalAvatar(null);
      this.customP2UniversalOwner?.attachUniversalAvatar(null);
      this.p1Squad[0]?.attachUniversalAvatar(null);
      this.p2Squad[0]?.attachUniversalAvatar(null);
      this.customP1UniversalOwner = null;
      this.customP2UniversalOwner = null;
      for (const f of this.p1Squad) {
        f.dispose();
        this.scene.remove(f.rig.root);
      }
      for (const f of this.p2Squad) {
        f.dispose();
        this.scene.remove(f.rig.root);
      }
      this.p1Squad = [];
      this.p2Squad = [];
      this.p1Assist = null;
      this.p2Assist = null;
      this.tripleTeamUltVisual = null;
      this.p1ActiveIdx = 0;
      this.p2ActiveIdx = 0;

      if (this.arena) {
        this.savedMobaArenaVisible = this.arena.group.visible;
        this.arena.group.visible = false;
      }
      if (this.activeFlagship3D) {
        this.activeFlagship3D.container.visible = false;
      }

      await this.nextMacrotaskYield();
      if (this.disposed || this.mobaMatchEpoch !== epoch) {
        return false;
      }

      this.mobaArena = new MobaArenaCtor(this.graphicsQuality, this.mobaMapTheme, true);
      this.vfx.floorAt = (x, z) => this.mobaArena?.sampleGroundY(x, z) ?? 0;
      this.mobaClientObstaclesKey = '';
      this.scene.add(this.mobaArena.group);

      await this.nextMacrotaskYield();
      if (this.disposed || this.mobaMatchEpoch !== epoch) {
        this.disposeMobaRift();
        return false;
      }
      await this.mobaArena.completeCoreBuild(() => this.nextMacrotaskYield());
      this.localMobaDemoSim?.setStaticPropObstacles(this.mobaArena.getSolidPropObstacles());

      await this.nextMacrotaskYield();
      if (this.disposed || this.mobaMatchEpoch !== epoch) {
        this.disposeMobaRift();
        return false;
      }
      const atmo = this.mobaArena.getThemeAtmosphere();
      if (this.scene) {
        this.savedMobaSceneBg = this.scene.background;
        this.savedMobaSceneFog = this.scene.fog;
        this.scene.background = new THREE.Color(atmo.skyHex);
        this.scene.fog = new THREE.FogExp2(atmo.fogHex, atmo.fogDensity);
      }
      this.mobaStructures = new MobaStructuresCtor(this.mobaMapTheme);
      this.scene.add(this.mobaStructures.group);

      await this.nextMacrotaskYield();
      if (this.disposed || this.mobaMatchEpoch !== epoch) {
        this.disposeMobaRift();
        return false;
      }

      this.mobaUnits = new MobaUnitsCtor(this.mobaMapTheme);
      this.mobaUnits.bossFx.onCue = (cue, net, spec) => this.playBossCue(cue, net, spec);
      this.mobaUnits.onModelLoaded = (model) => void this.warmUpModel(model);
      this.mobaUnits.onBossRoar = (kind, x, z) => this.sound.playBossRoar(kind === 'kraken', x, z);
      this.mobaUnits.onBossEvolve = (kind, stage, x, z) => this.showBossEvolve(kind, stage, x, z);
      this.mobaUnits.groundAt = (x, z) => this.mobaArena?.sampleGroundY(x, z) ?? 0;
      this.scene.add(this.mobaUnits.group);
      this.mobaFog = new FogOfWarCtor();
      this.scene.add(this.mobaFog.mesh);
      this.mobaStealthVisuals = new StealthVisualCtor(this.scene);
      singlePassEffects(this.scene);
      this.effectBatcher?.dispose();
      this.effectBatcher = new EffectBatcher(this.scene, [
        this.mobaArena?.group, this.mobaStructures.group, this.mobaUnits.group, this.mobaFog.mesh, this.arena?.group,
      ]);

    this.mobaRiftActive = true;
    this.applyEffectiveRenderQuality(true);
    this.mobaFrozen = false;
    this.mobaFreezeAtMs = performance.now() + 4000;
    this.applyMobaGrade(true);
    this.mobaRoomCode = pkt.roomCode;
    this.mobaLocalUid = localUid;
    this.heroWasDown = true;
    this.heroMood = null;
    this.mobaElapsedSec = 0;
    this.mobaTeam1Kills = 0;
    this.mobaTeam2Kills = 0;
    this.lostEnemies = [];
    this.mobaHeroes = [];
    this.mobaHeroByUid.clear();
    this.mobaTowers = [];
    this.mobaMinions = [];
    this.mobaMonsters = [];
    mobaNet.resetMatch();
    this.mobaSurrender = null;
    this.mobaPings = [];
    this.mobaRecentEvents = [];
    this.mobaLastTowerShieldWarnAtMs = 0;

    // Configure directional lighting & shadow frustum for 240x240 themed Rift
    if (this.sunLight && this.hemiLight && this.rimLight) {
      this.sunLight.color.setHex(atmo.sunHex);
      this.sunLight.intensity = atmo.sunIntensity;
      this.hemiLight.color.setHex(atmo.hemiSkyHex);
      this.hemiLight.groundColor.setHex(atmo.hemiGroundHex);
      this.hemiLight.intensity = 0.62;
      this.rimLight.color.setHex(atmo.rimHex);
      this.rimLight.intensity = 0.9;
      this.sunLight.shadow.camera.left = -36;
      this.sunLight.shadow.camera.right = 36;
      this.sunLight.shadow.camera.top = 36;
      this.sunLight.shadow.camera.bottom = -36;
      this.sunLight.shadow.camera.updateProjectionMatrix();
    }

    const callbacks = this.createFighterCallbacks();
    const remoteCallbacks = this.createMobaRemoteFighterCallbacks();
    let localFighter: Fighter | null = null;
    let firstEnemyFighter: Fighter | null = null;
    const remoteEntriesToLoad: MobaRiftPlayerEntry[] = [];
    prefetchMatchModels(
      pkt.players.map((p) => ({ id: p.fighterId, formId: getCharacterSpec(p.fighterId).forms[0].id, skinId: p.skinId }))
    );

    for (let i = 0; i < pkt.players.length; i++) {
      const p = pkt.players[i];
      const isLocal = p.profile.uid === localUid;
      const isAlly = p.team === this.onlineLocalTeam;
      const fighterSlot: 1 | 2 = isLocal ? 1 : 2;
      const spec = this.buildEnduranceCombatSpec(getCharacterSpec(p.fighterId));
      const f = new Fighter(
        fighterSlot,
        spec,
        this.assetManager.assets,
        this.vfx,
        this.sound,
        this.projectiles,
        isLocal ? callbacks : remoteCallbacks
      );
      f.isRemoteControlled = !isLocal;
      if (isLocal) {
        this.applyP1LoadoutToFighter(f, p.fighterId);
        if (
          this.customP1UniversalAvatar &&
          this.customP1UniversalCharId === p.fighterId &&
          (this.customP1ManualUpload ||
            this.customP1UniversalAvatar.sourceKey !== LUFFY_BASE_FBX_MODEL_PATH ||
            f.equippedSkinId === 'skin_default')
        ) {
          f.attachUniversalAvatar(this.customP1UniversalAvatar);
          this.customP1UniversalOwner = f;
        } else if (this.customP1Vrm && this.customP1UniversalCharId === p.fighterId) {
          f.attachCustomVrm(this.customP1Vrm);
        }
      }
      if (p.skinId) {
        f.setEquippedSkin(p.skinId);
      }

      const { x: sx, z: sz } = mobaStartPoint(p.team, p.slot);
      const yaw = p.team === 1 ? Math.PI * 0.25 : -Math.PI * 0.75;
      f.resetForRound(sx, yaw, false);
      f.isMobaHero = true;
      f.dropGroundHeight=(x,z)=>this.mobaArena?.sampleGroundY(x,z)??0;
      f.position.set(sx, 0, sz);
      const gy = this.mobaArena.sampleGroundY(sx, sz);
      f.rig.root.position.set(sx, gy, sz);
      f.rig.root.rotation.y = yaw;
      f.rig.root.visible = isAlly;
      this.scene.add(f.rig.root);

      const { blueBuffGroup, redBuffGroup } = this.createMobaBuffAuraRings();
      f.rig.root.add(blueBuffGroup);
      f.rig.root.add(redBuffGroup);

      const rel: 'self' | 'ally' | 'enemy' = isLocal ? 'self' : isAlly ? 'ally' : 'enemy';
      const bar = this.createMobaOverheadBar(p.profile.username, rel);
      bar.sprite.position.set(sx, gy + f.getRenderedWorldHeight() + 0.9, sz);
      bar.sprite.visible = isAlly;
      this.scene.add(bar.sprite);

      const entry: MobaRiftPlayerEntry = {
        uid: p.profile.uid,
        fighter: f,
        slot: p.slot as MatchSlot,
        team: p.team,
        username: p.profile.username,
        prevPos: new THREE.Vector3(sx, gy, sz),
        targetPos: new THREE.Vector3(sx, gy, sz),
        prevYaw: yaw,
        targetYaw: yaw,
        interpTimer: 0.1,
        track: new PoseTrack(),
        hpBarSprite: bar.sprite,
        hpCanvas: bar.canvas,
        hpCtx: bar.ctx,
        hpTex: bar.tex,
        poseTurn: this.mobaFighterMeta.size,
        lastHpDrawn: -1,
        lastMaxHpDrawn: -1,
        lastLevelDrawn: -1,
        lastAliveDrawn: true,
        lastTeamRelation: rel,
        lastBuffKeyDrawn: '',
        lastRageDrawn: -1,
        lastShieldDrawn: 0,
        prevAlive: true,
        deathFxUntil: 0,
        prevInBush: false,
        lastCcKey: '',
        riverStepTimer: 0,
        loadedAvatar: null,
        loadedFormKey: '',
        loadingFormKey: '',
        lastRemoteState: 'idle',
        lastRemoteActionAtMs: 0,
        blueBuffGroup,
        redBuffGroup,
      };

      this.mobaFighters.set(p.profile.uid, f);
      this.mobaFighterMeta.set(p.profile.uid, entry);

      if (isLocal) {
        localFighter = f;
      } else if (!isAlly && !firstEnemyFighter) {
        firstEnemyFighter = f;
      }

      if (!isLocal) {
        remoteEntriesToLoad.push(entry);
      }
      if (i < pkt.players.length - 1) {
        await this.nextMacrotaskYield();
        if (this.disposed || this.mobaMatchEpoch !== epoch) {
          this.disposeMobaRift();
          return false;
        }
      }
    }

    if (remoteEntriesToLoad.length > 0) {
      // Stagger the 5 bot GLBs gradually (allies or visible bots first) so launch stays smooth
      const pending = [...remoteEntriesToLoad].sort(
        (a, b) =>
          Number(a.team !== this.onlineLocalTeam) - Number(b.team !== this.onlineLocalTeam)
      );
      const startedAt = Date.now();
      // Behind the entry screen a hitch does not show, so all heroes come in at once.
      const hidden = Boolean(this.onMobaEntry);
      if (hidden) for (const e of pending) this.mobaEntryWaits.add(e.uid);
      void (async () => {
        if (!hidden) await new Promise<void>((resolve) => window.setTimeout(resolve, 2600));
        while (pending.length > 0) {
          if (this.disposed || this.mobaMatchEpoch !== epoch || !this.mobaRiftActive) return;
          let nextIdx = pending.findIndex(
            (e) => e.team === this.onlineLocalTeam || e.fighter.rig.root.visible
          );
          if (nextIdx < 0) {
            if (!hidden && Date.now() - startedAt < 10000) {
              await new Promise<void>((resolve) => window.setTimeout(resolve, 1200));
            }
            if (this.disposed || this.mobaMatchEpoch !== epoch || !this.mobaRiftActive) return;
            nextIdx = 0;
          }
          const [nextEntry] = pending.splice(nextIdx, 1);
          await this.loadMobaHeroAvatarWithRetry(nextEntry, epoch);
          if (this.mobaMatchEpoch !== epoch) return;
          if (this.mobaEntryWaits.delete(nextEntry.uid)) this.onMobaEntryReady?.(nextEntry.uid);
          if (pending.length > 0) {
            await new Promise<void>((resolve) => window.setTimeout(resolve, this.mobaMounting ? 40 : 550));
          }
        }
      })();
    }

    if (localFighter) {
      localFighter.mobaUnlockedTier = 0;
      this.p1 = localFighter;
      this.p1CharId = localFighter.spec.id;
      this.p1Squad = [localFighter];
      this.p1SquadIds = [localFighter.spec.id, localFighter.spec.id, localFighter.spec.id];
    }
    if (firstEnemyFighter) {
      this.p2 = firstEnemyFighter;
      this.p2CharId = firstEnemyFighter.spec.id;
      this.p2Squad = [firstEnemyFighter];
      this.p2SquadIds = [
        firstEnemyFighter.spec.id,
        firstEnemyFighter.spec.id,
        firstEnemyFighter.spec.id,
      ];
    }
    this.cameraRig.setMobaCameraMode(true);
    if (this.p1) {
      this.cameraRig.updateMobaCamera(1.0, this.p1.position, true, null);
    }
    this.requestImmediateShadowUpdate();
    if (this.scene && localFighter) {
      this.heroGhost = new HeroGhost();
      this.heroGhost.update(localFighter.rig.root, localFighter.getRenderedWorldHeight(), 0);
      this.scene.add(this.heroGhost.group);
    }

    // Pre-compile only the newly mounted Rift subtrees one group at a time with yields between them
    // (avoids a single monolithic 1.3s compileAsync over hidden Lobby arena + VFX pools).
    if (this.renderer && this.scene && this.cameraRig && !this.isSoftwareGl) {
      const compileTargets: THREE.Object3D[] = [];
      if (this.mobaArena?.group) compileTargets.push(this.mobaArena.group);
      if (this.mobaStructures?.group) compileTargets.push(this.mobaStructures.group);
      if (this.mobaUnits?.group) compileTargets.push(this.mobaUnits.group);
      if (this.mobaFog?.mesh) compileTargets.push(this.mobaFog.mesh);
      if (localFighter?.rig.root) compileTargets.push(localFighter.rig.root);
      if (this.heroGhost) compileTargets.push(this.heroGhost.group);
      const compileDeadlineMs = performance.now() + 2600;
      for (let ci = 0; ci < compileTargets.length; ci++) {
        if (this.disposed || this.mobaMatchEpoch !== epoch) {
          this.disposeMobaRift();
          return false;
        }
        const remainingMs = compileDeadlineMs - performance.now();
        if (remainingMs <= 40) break;
        try {
          await Promise.race([
            this.renderer.compileAsync(compileTargets[ci], this.cameraRig.camera, this.scene),
            new Promise<void>((resolve) => window.setTimeout(resolve, Math.min(900, remainingMs))),
          ]);
        } catch {
          // Non-fatal: shaders compile lazily on first draw
        }
        await this.nextMacrotaskYield();
      }
      if (this.disposed || this.mobaMatchEpoch !== epoch) {
        this.disposeMobaRift();
        return false;
      }
      // The player's own hero and its outline hold things that first show up in a fight, so they have their turn there too.
      void this.compileFightEffects(epoch, new Set(compileTargets.filter((g) => g !== localFighter?.rig.root && g !== this.heroGhost?.group)));
    }
    this.sound.prepareVoices(this.p1.spec.id, this.p1.formIndex, this.p1.subMode === 'snakeman');
    this.sound.prepareOtherVoices(
      [...this.mobaFighterMeta.values()]
        .filter((m) => m.fighter !== this.p1)
        .map((m) => ({ id: m.fighter.spec.id, form: m.fighter.formIndex }))
    );
    if (this.onMobaEntry) {
      this.onMobaEntryReady?.(localUid);
      while (!this.disposed && this.mobaMatchEpoch === epoch) {
        const shown = performance.now() - entryShownAt;
        if (shown >= RIFT_ENTRY_MS.cap || (this.mobaEntrySkipped && shown >= RIFT_ENTRY_MS.skip)) break;
        if (shown >= RIFT_ENTRY_MS.min && this.mobaEntryWaits.size === 0) break;
        await new Promise<void>((resolve) => window.setTimeout(resolve, 60));
      }
      if (this.disposed || this.mobaMatchEpoch !== epoch) {
        this.disposeMobaRift();
        return false;
      }
    }
    return true;
    } catch (err) {
      console.error('[GameEngine.mountMobaRift] failed, restoring lobby:', err);
      this.disposeMobaRift();
      this.mobaMounting = false;
      try {
        this.setPhase('title');
        this.showBanner(
          getAppLanguage() === 'en' ? 'COULD NOT LOAD 5V5 MAP' : 'KHÔNG TẢI ĐƯỢC BẢN ĐỒ 5VS5',
          getAppLanguage() === 'en' ? 'Please try again in a moment.' : 'Vui lòng thử lại sau giây lát.',
          '#ef4444'
        );
      } catch {
        // ignore
      }
      return false;
    } finally {
      this.mobaMounting = false;
    }
  }

  public async startOnlineMatch(
    pkt: Extract<ServerWsPacket, { type: 'match_start' }>,
    localUid: string,
    opts?: { mapTheme?: MobaMapThemeId }
  ): Promise<void> {
    this.resetOnlineSyncState();
    this.disposeMobaRift();
    this.onlineMode = pkt.mode;
    this.onlineLocalUid = localUid;
    this.onlineRelayBotMatch = Boolean(pkt.isBotMatch);
    this.localRelayBotMode = 'none';
    this.localRelayMembers = [];
    this.localRelayTeam1ActiveIdx = 0;
    this.localRelayTeam2ActiveIdx = 0;
    this.onlineRelayState = null;
    this.onlineRelayLocalIdx = 0;
    this.onlineRelayLastSwapNoticeAtMs = 0;
    this.onlineRelayWasLocalActive = true;
    this.bossRaidHud = null;
    this.treasureRushHud = null;
    this.arena?.syncBossTelegraphs(null);
    this.arena?.syncTreasureZones(null);

    if (pkt.mode !== 'RANKED_3V3' && pkt.stageId in STAGE_LABELS) {
      this.stage = pkt.stageId as StageId;
      this.arena?.setStage(
        this.stage,
        this.scene,
        this.sunLight,
        this.hemiLight,
        this.rimLight
      );
    }

    const me =
      pkt.players.find((p) => p.profile.uid === localUid) ?? pkt.players[0];
    const opp =
      pkt.players.find((p) => p.team !== (me?.team ?? 1)) ??
      pkt.players.find((p) => p.profile.uid !== localUid);

    this.onlineLocalTeam = me?.team ?? 1;
    this.onlineLocalSlot = (me?.slot ?? 1) as MatchSlot;
    this.isOnlineHumanOpponent = Boolean(
      opp &&
        !pkt.isBotMatch &&
        !opp.profile.isBot &&
        !opp.profile.uid.startsWith('bot_') &&
        pkt.mode !== 'COOP_BOSS_RAID'
    );
    this.p2UltPreCastHp = null;
    this.lastRemoteUltCastAtMs = 0;

    this.mode = '1p_ai';
    this.teamFormat =
      pkt.mode === 'RANKED_1V1' || pkt.mode === 'RANKED_1V1_TEAM_RELAY'
        ? '3v3'
        : '1v1';
    this.difficulty =
      pkt.mode === 'COOP_BOSS_RAID' ? 'yonko' : 'warlord';

    const extPkt = pkt as typeof pkt & {
      team1VotedShip?: { shipId?: string; level?: number } | null;
      team2VotedShip?: { shipId?: string; level?: number } | null;
      teamVotedShip?: { shipId?: string; level?: number } | null;
    };

    const myTeamPlayers = pkt.players
      .filter((p) => p.team === this.onlineLocalTeam)
      .sort((a, b) => a.slot - b.slot);
    const oppTeamPlayers = pkt.players
      .filter((p) => p.team !== this.onlineLocalTeam)
      .sort((a, b) => a.slot - b.slot);

    if (me) {
      if (pkt.mode === 'RANKED_1V1') {
        this.p1SquadIds = this.normalizeUniqueRelaySquad(
          me.squadIds,
          me.fighterId,
          1
        );
        this.p1CharId = this.p1SquadIds[0];
      } else if (pkt.mode === 'RANKED_1V1_TEAM_RELAY') {
        const pickedIds = myTeamPlayers.map((p) => p.fighterId);
        this.p1SquadIds = this.normalizeUniqueRelaySquad(
          pickedIds,
          pickedIds[0] ?? me.fighterId,
          1
        );
        this.p1CharId = this.p1SquadIds[0];
        const foundLocalIdx = myTeamPlayers.findIndex(
          (p) => p.profile.uid === localUid
        );
        this.onlineRelayLocalIdx = (
          foundLocalIdx >= 0 && foundLocalIdx <= 2 ? foundLocalIdx : 0
        ) as 0 | 1 | 2;
      } else {
        this.p1SquadIds = me.squadIds ?? buildDefaultSquad(me.fighterId, 1);
        this.p1SquadIds[0] = me.fighterId;
        this.p1CharId = me.fighterId;
      }
      const myTeamIs2 = me.team === 2;
      const votedForMe = myTeamIs2
        ? extPkt.team2VotedShip
        : extPkt.team1VotedShip ?? extPkt.teamVotedShip;
      if (votedForMe?.shipId && isValidShipId(votedForMe.shipId)) {
        this.p1TeamVotedShip = {
          shipId: votedForMe.shipId,
          level: clampShipLevel(votedForMe.level ?? 1),
        };
      } else if (me.profile.equippedShipId && isValidShipId(me.profile.equippedShipId)) {
        this.p1TeamVotedShip = {
          shipId: me.profile.equippedShipId,
          level: clampShipLevel(me.profile.equippedShipLevel ?? 1),
        };
      }
    }

    if (pkt.mode === 'COOP_BOSS_RAID') {
      this.p2SquadIds = buildDefaultSquad('kaido', 2);
      this.p2CharId = 'kaido';
      this.p2OverrideShip = { shipId: 'ship_naglfar_elbaf', level: 10 };
    } else if (opp) {
      if (pkt.mode === 'RANKED_1V1') {
        this.p2SquadIds = this.normalizeUniqueRelaySquad(
          opp.squadIds,
          opp.fighterId,
          2
        );
        this.p2CharId = this.p2SquadIds[0];
      } else if (pkt.mode === 'RANKED_1V1_TEAM_RELAY') {
        const oppPickedIds = oppTeamPlayers.map((p) => p.fighterId);
        this.p2SquadIds = this.normalizeUniqueRelaySquad(
          oppPickedIds,
          oppPickedIds[0] ?? opp.fighterId,
          2
        );
        this.p2CharId = this.p2SquadIds[0];
      } else {
        this.p2SquadIds = opp.squadIds ?? buildDefaultSquad(opp.fighterId, 2);
        this.p2SquadIds[0] = opp.fighterId;
        this.p2CharId = opp.fighterId;
      }
      const oppTeamIs2 = opp.team === 2;
      const votedForOpp = oppTeamIs2 ? extPkt.team2VotedShip : extPkt.team1VotedShip;
      if (votedForOpp?.shipId && isValidShipId(votedForOpp.shipId)) {
        this.p2OverrideShip = {
          shipId: votedForOpp.shipId,
          level: clampShipLevel(votedForOpp.level ?? 1),
        };
      } else if (opp.profile.equippedShipId && isValidShipId(opp.profile.equippedShipId)) {
        this.p2OverrideShip = {
          shipId: opp.profile.equippedShipId,
          level: clampShipLevel(opp.profile.equippedShipLevel ?? 1),
        };
      } else {
        this.p2OverrideShip = null;
      }
    }

    if (pkt.mode === 'RANKED_1V1') {
      const relayMembers: RelayTeamMemberNetState[] = [];
      const team1Player = pkt.players.find((p) => p.team === 1) ?? me;
      const team2Player = pkt.players.find((p) => p.team === 2) ?? opp;
      const t1Squad =
        this.onlineLocalTeam === 1 ? this.p1SquadIds : this.p2SquadIds;
      const t2Squad =
        this.onlineLocalTeam === 2 ? this.p1SquadIds : this.p2SquadIds;
      for (let i = 0; i < 3; i++) {
        if (team1Player) {
          relayMembers.push({
            uid: team1Player.profile.uid,
            slot: (1 + i) as MatchSlot,
            team: 1,
            username: team1Player.profile.username,
            fighterId: t1Squad[i],
            skinId: team1Player.skinId ?? 'skin_default',
            hp: RANKED_FAIR_PLAY_CAPS.normalizedBaseHp,
            maxHp: RANKED_FAIR_PLAY_CAPS.normalizedBaseHp,
            rage: 0,
            alive: true,
            isBot: Boolean(team1Player.profile.isBot),
          });
        }
        if (team2Player) {
          relayMembers.push({
            uid: team2Player.profile.uid,
            slot: (4 + i) as MatchSlot,
            team: 2,
            username: team2Player.profile.username,
            fighterId: t2Squad[i],
            skinId: team2Player.skinId ?? 'skin_default',
            hp: RANKED_FAIR_PLAY_CAPS.normalizedBaseHp,
            maxHp: RANKED_FAIR_PLAY_CAPS.normalizedBaseHp,
            rage: 0,
            alive: true,
            isBot: Boolean(team2Player.profile.isBot),
          });
        }
      }
      this.onlineRelayState = {
        mode: 'RANKED_1V1',
        team1ActiveSlot: 1,
        team2ActiveSlot: 4,
        members: relayMembers,
        pendingTagByTeam: { 1: null, 2: null },
        swapCooldownSecByTeam: { 1: 0, 2: 0 },
        lastSwapNotice: null,
      };
    } else if (pkt.mode === 'RANKED_1V1_TEAM_RELAY') {
      const relayMembers: RelayTeamMemberNetState[] = pkt.players.map((p) => ({
        uid: p.profile.uid,
        slot: p.slot as MatchSlot,
        team: p.team,
        username: p.profile.username,
        fighterId: p.fighterId,
        skinId: p.skinId ?? 'skin_default',
        hp: RANKED_FAIR_PLAY_CAPS.normalizedBaseHp,
        maxHp: RANKED_FAIR_PLAY_CAPS.normalizedBaseHp,
        rage: 0,
        alive: true,
        isBot: Boolean(p.profile.isBot || p.profile.uid.startsWith('bot_')),
      }));
      const t1First = relayMembers
        .filter((m) => m.team === 1)
        .sort((a, b) => a.slot - b.slot)[0]?.slot ?? 1;
      const t2First = relayMembers
        .filter((m) => m.team === 2)
        .sort((a, b) => a.slot - b.slot)[0]?.slot ?? 4;
      this.onlineRelayState = {
        mode: 'RANKED_1V1_TEAM_RELAY',
        team1ActiveSlot: t1First,
        team2ActiveSlot: t2First,
        members: relayMembers,
        pendingTagByTeam: { 1: null, 2: null },
        swapCooldownSecByTeam: { 1: 0, 2: 0 },
        lastSwapNotice: null,
      };
      const enemyTeam: 1 | 2 = this.onlineLocalTeam === 1 ? 2 : 1;
      const enemyFirstSlot = enemyTeam === 1 ? t1First : t2First;
      const enemyFirst = relayMembers.find(
        (m) => m.team === enemyTeam && m.slot === enemyFirstSlot
      );
      if (enemyFirst) {
        this.isOnlineHumanOpponent =
          !pkt.isBotMatch && !enemyFirst.isBot && !enemyFirst.uid.startsWith('bot_');
      }
      this.onlineRelayWasLocalActive = this.isLocalRelayActive();
    }

    if (pkt.mode === 'RANKED_3V3') {
      const mounted = await this.mountMobaRift(
        pkt,
        localUid,
        opts?.mapTheme ? { mapTheme: opts.mapTheme } : undefined
      );
      if (!mounted || this.disposed) return;
      this.syncActiveFlagship3D();
      if (this.activeFlagship3D) {
        this.activeFlagship3D.container.visible = false;
      }
      void this.refreshStudioModelOverrides(1);
    } else {
      this.rebuildFighters();
      this.syncActiveFlagship3D();
      if (pkt.mode === 'RANKED_1V1') {
        if (me?.skinId) {
          for (const f of this.p1Squad) f.setEquippedSkin(me.skinId);
        }
        if (opp?.skinId) {
          for (const f of this.p2Squad) f.setEquippedSkin(opp.skinId);
        }
      } else if (pkt.mode === 'RANKED_1V1_TEAM_RELAY') {
        for (let i = 0; i < this.p1Squad.length; i++) {
          const sk = myTeamPlayers[i]?.skinId;
          if (sk) this.p1Squad[i].setEquippedSkin(sk);
        }
        for (let i = 0; i < this.p2Squad.length; i++) {
          const sk = oppTeamPlayers[i]?.skinId;
          if (sk) this.p2Squad[i].setEquippedSkin(sk);
        }
      } else {
        if (me?.skinId) {
          this.p1.setEquippedSkin(me.skinId);
        }
        if (opp?.skinId && pkt.mode !== 'COOP_BOSS_RAID') {
          this.p2.setEquippedSkin(opp.skinId);
        }
      }
      void this.refreshStudioModelOverrides();
    }

    if (pkt.mode !== 'RANKED_3V3') {
      const primaryOppUid = pkt.mode === 'COOP_BOSS_RAID' ? '' : opp?.profile.uid ?? '';
      this.spawnOnlineExtraFighters(pkt, localUid, primaryOppUid);
    }

    this.rankedWarmupWeakBot = false;
    this.startMatch();
    this.roundTimer = 0;

    // Align client PvP maxHp with server fair-play HP pool so both clients & server KO at the exact same HP!
    if (pkt.mode !== 'RANKED_3V3' && pkt.mode !== 'COOP_BOSS_RAID') {
      const targetBaseHp =
        pkt.mode === 'TREASURE_RUSH_2V2'
          ? RANKED_FAIR_PLAY_CAPS.teamModeNormalizedBaseHp
          : RANKED_FAIR_PLAY_CAPS.normalizedBaseHp;
      for (const f of this.p1Squad) {
        f.maxHp = targetBaseHp;
        f.hp = targetBaseHp;
        f.trailHp = targetBaseHp;
      }
      for (const f of this.p2Squad) {
        f.maxHp = targetBaseHp;
        f.hp = targetBaseHp;
        f.trailHp = targetBaseHp;
      }
      for (const extra of this.onlineExtraFighters.values()) {
        extra.fighter.maxHp = targetBaseHp;
        extra.fighter.hp = targetBaseHp;
        extra.fighter.trailHp = targetBaseHp;
        this.drawOnlineExtraOverheadBar(extra, targetBaseHp, targetBaseHp);
      }
    }
    this.emitLocalCombatSyncNow();
    if (pkt.mode === 'RANKED_1V1_TEAM_RELAY' && this.onlineRelayState) {
      this.applyRelayState(this.onlineRelayState);
    }
    if (pkt.mode === 'RANKED_3V3') {
      const activeThemeSpec =
        MOBA_MAP_THEMES.find((t) => t.id === this.mobaMapTheme) ?? MOBA_MAP_THEMES[0];
      const themeHeadline =
        getAppLanguage() === 'en'
          ? `${activeThemeSpec.nameEn.toUpperCase()} · 5V5 MOBA`
          : `${activeThemeSpec.nameVi.toUpperCase()} · 5VS5 MOBA`;
      this.showBanner(
        themeHeadline,
        this.mobaOpeningHint(),
        activeThemeSpec.accentHex || '#38bdf8'
      );
    } else if (pkt.mode === 'COOP_BOSS_RAID') {
      this.p2.maxHp = 22_000;
      this.p2.hp = 22_000;
      this.p2.trailHp = 22_000;
      this.p2.tryTransform(1, this.p1, true);
      this.showBanner('SĂN BOSS TỨ HOÀNG!', 'NÉ VÒNG ĐỎ AOE · HẠ BOSS NHẬN +25% VÀNG MVP', '#ef4444');
    } else if (pkt.mode === 'TREASURE_RUSH_2V2') {
      this.showBanner(
        'PHÁO ĐÀI ĐÔI 2V2!',
        'PHÁ HỦY PHÁO ĐÀI ĐỊCH ĐỂ CHIẾN THẮNG! · CHIẾM ĐÀI A · B · C NHẬN BUFF',
        '#facc15'
      );
    } else if (pkt.mode === 'RANKED_1V1') {
      this.showBanner(
        '⚔️ RANKED 1V1 · 3 TƯỚNG LUÂN PHIÊN (∞)',
        fillKeys('NHẤN [{tag}] HOẶC [{tag_alt}] ĐỂ ĐỔI TƯỚNG BẤT KỲ LÚC NÀO · HẠ 3/3 TƯỚNG ĐỊCH!', getAppLanguage() === 'en'),
        '#facc15'
      );
    } else if (pkt.mode === 'RANKED_1V1_TEAM_RELAY') {
      if (this.isLocalRelayActive()) {
        this.showBanner(
          '⚡ ĐẤU ĐỘI 3 NGƯỜI LUÂN PHIÊN!',
          fillKeys('ĐỒNG ĐỘI XIN VÀO SÂN THÌ NHẤN [{tag}] ĐỂ ĐỔI NGƯỜI!', getAppLanguage() === 'en'),
          '#38bdf8'
        );
      } else {
        this.showBanner(
          '⏳ ĐANG CHỜ LƯỢT LÊN SÂN!',
          fillKeys('NHẤN [{tag}] ĐỂ GỬI YÊU CẦU VÀO ĐÁNH THAY ĐỒNG ĐỘI!', getAppLanguage() === 'en'),
          '#facc15'
        );
      }
    }
    this.emitHud();
  }

  private resetOnlineSyncState(): void {
    this.onlineSyncAcc = 0;
    this.onlineHeartbeatAcc = 0;
    this.lastSentCombatSync = null;
    this.remoteOppNetState.active = false;
    this.remoteOppNetState.hasSnapshot = false;
    this.remoteOppNetState.lastReceivedAtMs = 0;
    this.remoteOppNetState.velocity.set(0, 0, 0);
    this.remoteOppNetState.state = 'idle';
    this.remoteAllyNetState.active = false;
    this.remoteAllyNetState.hasSnapshot = false;
    this.remoteAllyNetState.lastReceivedAtMs = 0;
    this.remoteAllyNetState.velocity.set(0, 0, 0);
    this.remoteAllyNetState.state = 'idle';
    this.localRelayPendingReqs = [];
    this.localRelaySwapCooldownSec = 0;
    this.localRelayBotAcceptTimer = 0;
    this.localRelayBotWantInCooldown = 0;
    this.localRelayTeam1ActiveIdx = this.p1ActiveIdx;
    this.localRelayTeam2ActiveIdx = this.p2ActiveIdx;
    this.teammateAi.reset();
  }

  private localVisualState(): string {
    const atk = this.p1.activeAttack;
    if (atk?.mouseRoute && this.p1.state === 'skill') return mouseVisualState(atk.mouseRoute);
    if (this.isMobaRiftMode() && atk?.targeted) return 'idle';
    if (this.isMobaRiftMode() && atk?.skillSlot && this.p1.kitPhaseSec > 0) return `phase_${atk.skillSlot}`;
    return this.isMobaRiftMode() && atk?.skillSlot ? `skill_${atk.skillSlot}` : this.p1.state;
  }

  private emitLocalCombatSyncNow(opts?: {
    forceState?: string;
    attackEvent?: {
      targetUid?: string;
      skillId?: string;
      damage: number;
      comboCount: number;
      moveName: string;
      ultimateCast?: UltimateCastNetPayload;
      ultimateDodged?: boolean;
    };
    ultimateCast?: UltimateCastNetPayload;
    ultimateDodged?: boolean;
  }): void {
    if (
      !this.onlineMode ||
      !this.onLocalCombatSync ||
      !this.p1 ||
      this.isMobaBotDemoActive() ||
      !this.isLocalRelayActive()
    ) {
      return;
    }
    const x = quantize2(this.p1.position.x);
    const y = quantize2(this.p1.position.y);
    const z = quantize2(this.p1.position.z);
    const facingYaw = quantize2(this.p1.facingYaw);
    const state = opts?.forceState ?? this.localVisualState();
    const formIndex = this.p1.formIndex;
    const skillEnergy = quantize2(this.p1.skillEnergy);
    const rage = quantize2(this.p1.rage);

    this.onlineSyncAcc = 0;
    this.onlineHeartbeatAcc = 0;
    if (!this.lastSentCombatSync) {
      this.lastSentCombatSync = { x, y, z, facingYaw, state, formIndex, skillEnergy, rage };
    } else {
      this.lastSentCombatSync.x = x;
      this.lastSentCombatSync.y = y;
      this.lastSentCombatSync.z = z;
      this.lastSentCombatSync.facingYaw = facingYaw;
      this.lastSentCombatSync.state = state;
      this.lastSentCombatSync.formIndex = formIndex;
      this.lastSentCombatSync.skillEnergy = skillEnergy;
      this.lastSentCombatSync.rage = rage;
    }

    this.onLocalCombatSync({
      x,
      y,
      z,
      facingYaw,
      state,
      formIndex,
      skillEnergy,
      rage,
      ...(opts?.attackEvent ? { attackEvent: opts.attackEvent } : {}),
      ...(opts?.ultimateCast ? { ultimateCast: opts.ultimateCast } : {}),
      ...(opts?.ultimateDodged !== undefined ? { ultimateDodged: opts.ultimateDodged } : {}),
    });
  }

  private ingestRemoteNetTransform(
    net: typeof this.remoteOppNetState,
    fighter: Fighter | undefined,
    x: number,
    y: number,
    z: number,
    facingYaw: number,
    nowMs: number,
    state?: string
  ): void {
    if (net.hasSnapshot) {
      const dtSec = (nowMs - net.lastReceivedAtMs) / 1000;
      if (dtSec >= 0.008 && dtSec <= 0.35) {
        const vx = (x - net.targetPos.x) / dtSec;
        const vy = (y - net.targetPos.y) / dtSec;
        const vz = (z - net.targetPos.z) / dtSec;
        // Clamp velocity estimate so Soru teleports / blinks don't cause extrapolation overshoot
        if (vx * vx + vz * vz <= 32 * 32) {
          net.velocity.x = net.velocity.x * 0.35 + vx * 0.65;
          net.velocity.y = net.velocity.y * 0.35 + THREE.MathUtils.clamp(vy, -24, 24) * 0.65;
          net.velocity.z = net.velocity.z * 0.35 + vz * 0.65;
        } else {
          net.velocity.set(0, 0, 0);
        }
      } else if (dtSec > 0.35) {
        net.velocity.set(0, 0, 0);
      }
    } else {
      net.velocity.set(0, 0, 0);
      if (fighter) {
        fighter.position.set(x, y, z);
        fighter.facingYaw = facingYaw;
        fighter.rig.root.position.copy(fighter.position);
        fighter.rig.root.rotation.y = facingYaw;
      }
    }
    net.targetPos.set(x, y, z);
    net.targetYaw = facingYaw;
    if (state) net.state = state;
    net.lastReceivedAtMs = nowMs;
    net.hasSnapshot = true;
    net.active = true;
  }

  private ingestRemoteOpponentTransform(
    x: number,
    y: number,
    z: number,
    facingYaw: number,
    nowMs: number,
    state?: string
  ): void {
    this.ingestRemoteNetTransform(
      this.remoteOppNetState,
      this.p2,
      x,
      y,
      z,
      facingYaw,
      nowMs,
      state
    );
  }

  private applyNetStateSmoothing(
    net: typeof this.remoteOppNetState,
    fighter: Fighter,
    dt: number,
    nowMs: number
  ): void {
    // Cap velocity extrapolation at 45ms so 30ms PvP feels silky 60 FPS with zero overshoot or rubber-banding
    const extrapSec = Math.min(0.045, Math.max(0, (nowMs - net.lastReceivedAtMs) / 1000));
    const goalX = net.targetPos.x + net.velocity.x * extrapSec;
    const goalY = Math.max(0, net.targetPos.y + net.velocity.y * extrapSec);
    const goalZ = net.targetPos.z + net.velocity.z * extrapSec;

    const alpha = 1 - Math.exp(-18 * dt);
    const dx = goalX - fighter.position.x;
    const dy = goalY - fighter.position.y;
    const dz = goalZ - fighter.position.z;

    if (dx * dx + dy * dy + dz * dz > 100) {
      // Snap cleanly across intentional blinks / round resets (>10m jump)
      fighter.position.set(goalX, goalY, goalZ);
    } else {
      fighter.position.x += dx * alpha;
      fighter.position.y += dy * alpha;
      fighter.position.z += dz * alpha;
    }

    const yawDelta = wrapAngleDelta(net.targetYaw - fighter.facingYaw);
    fighter.facingYaw += yawDelta * alpha;

    fighter.rig.root.position.copy(fighter.position);
    fighter.rig.root.rotation.y = fighter.facingYaw;
  }

  private updateRemoteOpponentSmoothing(dt: number, nowMs: number): void {
    if (!this.onlineMode) return;
    if (this.isOnlineHumanOpponent && this.remoteOppNetState.active && this.p2) {
      this.applyNetStateSmoothing(this.remoteOppNetState, this.p2, dt, nowMs);
    }
    if (
      this.onlineMode === 'RANKED_1V1_TEAM_RELAY' &&
      !this.isLocalRelayActive() &&
      this.remoteAllyNetState.active &&
      this.p1
    ) {
      const allyMem = this.getActiveRelayTeamMember(this.onlineLocalTeam);
      if (allyMem && !allyMem.isBot && !allyMem.uid.startsWith('bot_')) {
        this.applyNetStateSmoothing(this.remoteAllyNetState, this.p1, dt, nowMs);
      }
    }
    if (this.onlineExtraFighters.size > 0 && this.p1 && this.p2) {
      for (const extra of this.onlineExtraFighters.values()) {
        const target = extra.team === this.onlineLocalTeam ? this.p2 : this.p1;
        const speed = Math.hypot(extra.net.velocity.x, extra.net.velocity.z);
        if (speed > 0.5 && nowMs - extra.net.lastReceivedAtMs < 240) {
          _zeroMove.set(extra.net.velocity.x / speed, 0, extra.net.velocity.z / speed);
        } else {
          _zeroMove.set(0, 0, 0);
        }
        extra.fighter.update(dt, this.elapsed, _zeroMove, target, false);
        if (extra.net.active) {
          this.applyNetStateSmoothing(extra.net, extra.fighter, dt, nowMs);
        }
        extra.hpBarSprite.position.set(
          extra.fighter.position.x,
          extra.fighter.position.y + extra.fighter.getRenderedWorldHeight() + 0.9,
          extra.fighter.position.z
        );
        extra.hpBarSprite.visible = extra.fighter.hp > 0;
        extra.fighter.rig.root.visible = extra.fighter.hp > 0;
      }
    }
  }

  public applyOnlineRoomSnapshot(
    pkt: Extract<ServerWsPacket, { type: 'room_snapshot' }>,
    localUid: string
  ): void {
    if (this.phase !== 'playing' || !this.onlineMode) return;

    if (pkt.bossRaid) {
      this.bossRaidHud = pkt.bossRaid;
      this.arena?.syncBossTelegraphs(pkt.bossRaid.telegraphs);
      if (this.p2) {
        this.p2.maxHp = pkt.bossRaid.maxHp;
        this.p2.hp = Math.max(0, pkt.bossRaid.hp);
        if (pkt.bossRaid.phase >= 3 && this.p2.formIndex < 3) {
          this.p2.tryTransform(3, this.p1, true);
        } else if (pkt.bossRaid.phase === 2 && this.p2.formIndex < 2) {
          this.p2.tryTransform(2, this.p1, true);
        }
        if (pkt.bossRaid.hp <= 0 && this.roundTransitionTimer <= 0) {
          this.p2.roundsWon = 0;
          this.p1.roundsWon = 1;
          this.handleRoundKO(this.p1, this.p2);
        }
      }
    }

    if (pkt.treasureRush) {
      this.treasureRushHud = pkt.treasureRush;
      this.roundTimer = Math.max(0, pkt.treasureRush.timeRemainingSec);
      this.arena?.syncTreasureZones(pkt.treasureRush.zones);
      // Unlimited match time: NEVER end the match on timeRemainingSec <= 0!
      if (
        !this.tacticalBattlefield.active &&
        (pkt.treasureRush.team1Points >= 100 || pkt.treasureRush.team2Points >= 100) &&
        this.roundTransitionTimer <= 0
      ) {
        const team1Won = pkt.treasureRush.team1Points >= pkt.treasureRush.team2Points;
        const winF = team1Won ? this.p1 : this.p2;
        const loseF = team1Won ? this.p2 : this.p1;
        winF.roundsWon = 1;
        this.handleRoundKO(winF, loseF);
      }
    }

    // Reconcile non-bot remote human opponent smoothly via 60Hz extrapolated exponential damping (works for both Team 1 & Team 2!)
    const activeEnemyMember =
      this.onlineMode === 'RANKED_1V1_TEAM_RELAY'
        ? this.getActiveRelayTeamMember(this.onlineLocalTeam === 1 ? 2 : 1)
        : null;
    const remoteOpp = pkt.actors.find(
      (a) =>
        a.uid !== localUid &&
        a.team !== this.onlineLocalTeam &&
        !a.uid.startsWith('bot_') &&
        (!activeEnemyMember || a.uid === activeEnemyMember.uid)
    );
    const snapNowMs = performance.now();
    if(this.isOnlineHumanOpponent && this.p1 && this.p2 && !pkt.bossRaid){
      const own=pkt.actors.find(a=>a.uid===localUid);
      if(own){
        this.p1.serverPassive=own.passive??null;
        if(own.ultimateCooldownSec!==undefined && (own.ultimateCooldownSec>0 || !this.p1.activeAttack?.targeted))
          this.p1.cooldowns.O_ult=own.ultimateCooldownSec;
      }
      if(remoteOpp)this.p2.serverPassive=remoteOpp.passive??null;
    }
    if(this.p1 && this.p2 && this.serverPlaysSteps()){
      const own=pkt.actors.find(a=>a.uid===localUid);
      if(own && this.isLocalRelayActive())this.p1.serverStep=own.step??null;
      if(remoteOpp && !pkt.bossRaid)this.p2.serverStep=remoteOpp.step??null;
    }
    // Reconcile local human HP from authoritative server snapshot in human PvP modes
    if (this.isOnlineHumanOpponent && this.p1 && !pkt.bossRaid) {
      const localActor = pkt.actors.find((a) => a.uid === localUid);
      if (localActor && Number.isFinite(localActor.hp) && Number.isFinite(localActor.maxHp)) {
        if (localActor.maxHp > 0 && Math.abs(this.p1.maxHp - localActor.maxHp) > 10) {
          this.p1.maxHp = localActor.maxHp;
        }
        if((localActor.step || localActor.passive?.signature?.triggered || localActor.passive?.drops) && localActor.hp>this.p1.hp && this.p1.hp>0)
          this.p1.hp=Math.min(this.p1.maxHp,localActor.hp);
        if (localActor.hp < this.p1.hp - 1) {
          this.p1.hp = Math.max(0, localActor.hp);
          this.p1.trailHp = Math.max(this.p1.hp, this.p1.trailHp);
          if (this.p1.hp <= 0 && this.p1.state !== 'ko' && this.roundTransitionTimer <= 0) {
            this.handleRoundKO(this.p2, this.p1);
          }
        }
      }
    }

    if (remoteOpp && this.p2 && !pkt.bossRaid) {
      this.ingestRemoteOpponentTransform(
        remoteOpp.x,
        Number.isFinite(remoteOpp.y) ? remoteOpp.y : this.p2.position.y,
        remoteOpp.z,
        remoteOpp.facingYaw,
        snapNowMs,
        remoteOpp.state
      );
      if (Number.isFinite(remoteOpp.maxHp) && remoteOpp.maxHp > 0 && Math.abs(this.p2.maxHp - remoteOpp.maxHp) > 10) {
        this.p2.maxHp = remoteOpp.maxHp;
      }
      if (Number.isFinite(remoteOpp.hp) && this.isOnlineHumanOpponent) {
        const srvHp = Math.max(0, Math.min(this.p2.maxHp, remoteOpp.hp));
        if (Math.abs(this.p2.hp - srvHp) > 2) {
          this.p2.hp = srvHp;
          this.p2.trailHp = Math.max(this.p2.hp, this.p2.trailHp);
        }
        if (srvHp <= 0 && this.p2.state !== 'ko' && this.roundTransitionTimer <= 0) {
          this.handleRoundKO(this.p1, this.p2);
        }
      }
      this.p2.rage = Math.max(0, Math.min(MAX_RAGE, remoteOpp.rage));
      this.p2.haki = (this.p2.rage / MAX_RAGE) * 100;
      const clampedForm = Math.max(
        0,
        Math.min(this.p2.spec.forms.length - 1, Math.trunc(remoteOpp.formIndex || 0))
      );
      if (clampedForm !== this.p2.formIndex && this.p2.state !== 'ultimate') {
        this.p2.setFormIndex(clampedForm, this.p2.subMode);
        this.requestImmediateShadowUpdate();
      }
    }

    // Sync extra human/bot teammates & secondary opponents in 2v2 & Co-op Boss Raid
    if (this.onlineExtraFighters.size > 0) {
      for (let i = 0; i < pkt.actors.length; i++) {
        const a = pkt.actors[i];
        const extra = this.onlineExtraFighters.get(a.uid);
        if (!extra) continue;
        this.ingestRemoteNetTransform(
          extra.net,
          extra.fighter,
          a.x,
          Number.isFinite(a.y) ? a.y : extra.fighter.position.y,
          a.z,
          a.facingYaw,
          snapNowMs,
          a.state
        );
        extra.fighter.maxHp = Math.max(1, a.maxHp || extra.fighter.maxHp);
        extra.fighter.hp = Math.max(0, Math.min(extra.fighter.maxHp, a.hp));
        extra.fighter.rage = Math.max(0, Math.min(MAX_RAGE, a.rage));
        extra.fighter.haki = (extra.fighter.rage / MAX_RAGE) * 100;
        const clampedForm = Math.max(
          0,
          Math.min(extra.fighter.spec.forms.length - 1, Math.trunc(a.formIndex || 0))
        );
        if (clampedForm !== extra.fighter.formIndex) {
          extra.fighter.setFormIndex(clampedForm, extra.fighter.subMode);
          void this.loadOnlineExtraAvatar(extra.uid, this.onlineExtraEpoch);
        }
        this.drawOnlineExtraOverheadBar(extra, extra.fighter.hp, extra.fighter.maxHp);
      }
    }

    // Spectator sync for active human teammate when local player is benched in RANKED_1V1_TEAM_RELAY
    if (
      this.onlineMode === 'RANKED_1V1_TEAM_RELAY' &&
      !this.isLocalRelayActive() &&
      this.p1
    ) {
      const activeAlly = this.getActiveRelayTeamMember(this.onlineLocalTeam);
      if (activeAlly && !activeAlly.isBot && !activeAlly.uid.startsWith('bot_')) {
        const remoteAlly = pkt.actors.find((a) => a.uid === activeAlly.uid);
        if (remoteAlly) {
          this.ingestRemoteNetTransform(
            this.remoteAllyNetState,
            this.p1,
            remoteAlly.x,
            Number.isFinite(remoteAlly.y) ? remoteAlly.y : this.p1.position.y,
            remoteAlly.z,
            remoteAlly.facingYaw,
            performance.now(),
            remoteAlly.state
          );
          this.p1.hp = Math.max(0, remoteAlly.hp);
          this.p1.trailHp = Math.max(this.p1.hp, this.p1.trailHp);
          this.p1.rage = Math.max(0, Math.min(MAX_RAGE, remoteAlly.rage));
          this.p1.haki = (this.p1.rage / MAX_RAGE) * 100;
          const allyForm = Math.max(
            0,
            Math.min(this.p1.spec.forms.length - 1, Math.trunc(remoteAlly.formIndex || 0))
          );
          if (allyForm !== this.p1.formIndex && this.p1.state !== 'ultimate') {
            this.p1.setFormIndex(allyForm, this.p1.subMode);
            this.requestImmediateShadowUpdate();
          }
        }
      }
    }
  }

  /** Is it a server that decides what a further press of the R does? Against a computer the browser does. */
  private serverPlaysSteps():boolean {
    return !!this.onlineMode && !this.isMobaRiftMode() && (this.isOnlineHumanOpponent || !!this.bossRaidHud || this.onlineMode==='TREASURE_RUSH_2V2');
  }

  /** A further press, a released charge or a stance in an online duel. Everybody plays it from the server's word. */
  private playHeardStep(f:Fighter,foe:Fighter,e:UltimateCastNetPayload,own:boolean):boolean {
    if (this.phase!=='playing' || (!e.stage && !e.power && !e.guard && !e.blink)) return false;
    const snake=e.subMode==='snakeman',base=ultimateSpec(f.spec.id,e.formIndex,snake);
    if (e.power) {
      if (e.origin && e.target) {
        const plan=ultimatePlan(f.spec.id,e.formIndex,snake),spec=chargedSpec(base,e.power/100);
        f.startAimedUltimate({spec,origin:{...e.origin},target:{...e.target},share:plan.first+plan.share*e.power/100},true,0,!own,0,!own);
      }
      return true;
    }
    const plan=viewPlan(f.spec.id,f.serverStep??{f:e.formIndex});
    const press=heardPress(e,e.stage?strikeOf(plan,e.stage,f.lastUltimate?.spec??base):undefined);
    if(press.cast)press.cast.share=plan.share;
    // Whoever is moved on another screen is moved there; here only what this screen decides.
    const moved=foe===this.p1 || !press.shove?foe:undefined;
    this.steps.play(f,moved,press,plan,!own,!own);
    for(const [who,to] of [[f,press.blink],[foe,press.swap]] as const){
      if(!to || who!==this.p2)continue;
      const net=this.remoteOppNetState;
      net.targetPos.set(to.x,0,to.z);
      net.velocity.set(0,0,0);
      net.lastReceivedAtMs=performance.now();
    }
    this.emitHudImmediate();
    return true;
  }

  public triggerOpponentOnlineUltimate(ultCast: UltimateCastNetPayload): void {
    if (this.phase !== 'playing' || !this.p1 || !this.p2) return;
    if (this.playHeardStep(this.p2, this.p1, ultCast, false)) return;
    const nowMs = performance.now();
    if (nowMs - this.lastRemoteUltCastAtMs < 600) return;
    this.lastRemoteUltCastAtMs = nowMs;

    const targetForm = Math.max(
      0,
      Math.min(
        this.p2.spec.forms.length - 1,
        Math.trunc(Number.isFinite(ultCast.formIndex) ? ultCast.formIndex : this.p2.formIndex)
      )
    );
    const targetSubMode = ultCast.subMode === 'snakeman' ? 'snakeman' : 'boundman';
    if (this.p2.formIndex !== targetForm || this.p2.subMode !== targetSubMode) {
      this.p2.setFormIndex(targetForm, targetSubMode);
    }

    this.p2.activeAttack = null;
    this.p2.stopGuard();
    this.p2.state = 'idle';
    this.p2.stateTimer = 0;
    this.p2.cooldowns.O_ult = 0;
    if (ultCast.target) {
      const spec=ultimateSpec(this.p2.spec.id,targetForm,targetSubMode==='snakeman');
      const cast=aimUltimate(spec,ultCast.origin??this.p2.position,ultCast.target,getActiveArenaRadius(),false);
      if (cast) {
        cast.share=ultimatePlan(this.p2.spec.id,targetForm,targetSubMode==='snakeman').first;
        if (ultCast.power===0) this.p2.holdUltimate(cast,true,0,true,0,true);
        else this.p2.startAimedUltimate(cast,true,0,true,0,true);
      }
      return;
    }
    this.suppressOnlineUltEmit = true;
    const started = this.p2.startSkill('O_ult', this.p1.position, true, true);
    this.suppressOnlineUltEmit = false;
    this.p2.rage = 0;
    this.p2.haki = 0;

    if (this.cinematic && this.cinematic.casterSlot === 2) {
      if (ultCast.skillName) this.cinematic.skillName = ultCast.skillName;
      if (ultCast.subtitle) this.cinematic.subtitle = ultCast.subtitle;
      if (ultCast.accent) this.cinematic.accent = ultCast.accent;
    } else if (!started) {
      this.p2.state = 'ultimate';
      this.p2.invulnTimer = 2.25;
      const isP2Gear5 =
        this.p2.currentForm?.id === 'luffy_gear5' ||
        (this.p2.spec.id === 'luffy' && this.p2.formIndex === 4) ||
        (this.p2.spec.id === 'luffy_post_ts' && this.p2.formIndex >= 4);
      this.cinematic = {
        active: true,
        casterSlot: 2,
        characterId: this.p2.spec.id,
        casterName: this.p2.spec.name,
        formIndex: this.p2.formIndex,
        subMode: this.p2.subMode,
        skillName: ultCast.skillName || 'ULTIMATE ART',
        subtitle: ultCast.subtitle || `${this.p2.spec.name} · CHIÊU CUỐI`,
        accent: ultCast.accent || '#ef4444',
        isGear5: isP2Gear5,
        elapsed: 0,
        duration: 2.65,
      };
      this.cameraRig.triggerUltimateSequence(
        this.p2.position,
        this.p1.position,
        this.p2.facingYaw,
        2.65,
        'standard',
        this.p2.getRenderedWorldHeight()
      );
    }
    this.emitHudImmediate();
  }

  public applyOnlineCombatSync(
    pkt: Extract<ServerWsPacket, { type: 'combat_sync' }>,
    localUid: string
  ): void {
    if (this.phase !== 'playing' || !this.onlineMode) return;
    if (pkt.senderUid === localUid) {
      // The own further presses come back as the server settled them.
      if (pkt.ultimateCast && this.p1 && this.p2 && this.serverPlaysSteps()) this.playHeardStep(this.p1,this.p2,pkt.ultimateCast,true);
      return;
    }

    const nowMs = performance.now();
    const ext = pkt as typeof pkt & {
      x?: number;
      y?: number;
      z?: number;
      facingYaw?: number;
      state?: string;
      formIndex?: number;
      hp?: number;
      rage?: number;
    };

    // 1. 3vs3 MOBA: feed 30Hz combat_sync directly into mobaFighterMeta for both allies and visible enemies!
    if (this.mobaRiftActive && this.isMobaRiftMode()) {
      const entry = this.mobaFighterMeta.get(pkt.senderUid);
      if (!entry) return;
      const f = entry.fighter;
      if (
        typeof ext.x === 'number' &&
        typeof ext.z === 'number' &&
        Number.isFinite(ext.x) &&
        Number.isFinite(ext.z)
      ) {
        const gy = this.mobaArena?.sampleGroundY(ext.x, ext.z) ?? 0;
        const yaw =
          typeof ext.facingYaw === 'number' && Number.isFinite(ext.facingYaw)
            ? ext.facingYaw
            : f.facingYaw;
        const distSq = (ext.x - f.position.x) ** 2 + (ext.z - f.position.z) ** 2;
        if (distSq > 144) {
          f.position.set(ext.x, 0, ext.z);
          f.facingYaw = yaw;
          entry.prevPos.set(ext.x, gy, ext.z);
          entry.targetPos.set(ext.x, gy, ext.z);
          entry.prevYaw = yaw;
          entry.targetYaw = yaw;
          entry.interpTimer = 0.1;
          entry.track.reset();
          entry.track.push(nowMs, ext.x, ext.z, yaw, gy);
        } else {
          entry.prevPos.copy(f.rig.root.position);
          entry.targetPos.set(ext.x, gy, ext.z);
          entry.prevYaw = f.facingYaw;
          entry.targetYaw = yaw;
          entry.interpTimer = 0;
          // With a server clock the snapshot stream (30 Hz) owns position history; mixing relayed
          // inputs stamped with arrival time would zig-zag against server-clock samples.
          if (!mobaNet.hasServerClock) {
            entry.track.push(nowMs, ext.x, ext.z, yaw, gy, mobaNet.renderTimeMs(nowMs));
          }
        }
        if (typeof ext.formIndex === 'number' && Number.isFinite(ext.formIndex)) {
          const clampedForm = Math.max(
            0,
            Math.min(f.spec.forms.length - 1, Math.trunc(ext.formIndex))
          );
          if (clampedForm !== f.formIndex) {
            if (clampedForm > 0) f.haki = f.maxHaki;
            f.setFormIndex(clampedForm, f.subMode);
            void this.loadMobaHeroAvatarWithRetry(entry, this.mobaMatchEpoch);
          }
        }
        if (ext.state || pkt.attackEvent) {
          const targetVec = _mobaEnemyTargetVec.set(
            ext.x + Math.sin(yaw) * 6,
            0,
            ext.z + Math.cos(yaw) * 6
          );
          const stateBox = { state: entry.lastRemoteState, atMs: entry.lastRemoteActionAtMs };
          this.applyRemoteFighterActionVisual(
            f,
            targetVec,
            ext.state,
            nowMs,
            stateBox,
            pkt.attackEvent
          );
          entry.lastRemoteState = stateBox.state;
          entry.lastRemoteActionAtMs = stateBox.atMs;
        }
      }
      return;
    }

    // 2. Extra multi-human fighters in 2v2 Treasure Rush & Co-op Boss Raid (both teammates & 2nd opponent!)
    const extra = this.onlineExtraFighters.get(pkt.senderUid);
    if (extra) {
      if (
        typeof ext.x === 'number' &&
        typeof ext.z === 'number' &&
        Number.isFinite(ext.x) &&
        Number.isFinite(ext.z)
      ) {
        this.ingestRemoteNetTransform(
          extra.net,
          extra.fighter,
          ext.x,
          typeof ext.y === 'number' && Number.isFinite(ext.y) ? ext.y : extra.fighter.position.y,
          ext.z,
          typeof ext.facingYaw === 'number' && Number.isFinite(ext.facingYaw)
            ? ext.facingYaw
            : extra.fighter.facingYaw,
          nowMs,
          ext.state
        );
      }
      if (typeof ext.hp === 'number' && Number.isFinite(ext.hp)) {
        extra.fighter.hp = Math.max(0, Math.min(extra.fighter.maxHp, ext.hp));
        this.drawOnlineExtraOverheadBar(extra, extra.fighter.hp, extra.fighter.maxHp);
      }
      if (typeof ext.rage === 'number' && Number.isFinite(ext.rage)) {
        extra.fighter.rage = Math.max(0, Math.min(MAX_RAGE, ext.rage));
        extra.fighter.haki = (extra.fighter.rage / MAX_RAGE) * 100;
      }
      if (typeof ext.formIndex === 'number' && Number.isFinite(ext.formIndex)) {
        const clampedForm = Math.max(
          0,
          Math.min(extra.fighter.spec.forms.length - 1, Math.trunc(ext.formIndex))
        );
        if (clampedForm !== extra.fighter.formIndex) {
          extra.fighter.setFormIndex(clampedForm, extra.fighter.subMode);
          void this.loadOnlineExtraAvatar(extra.uid, this.onlineExtraEpoch);
        }
      }
      const targetPos = extra.team === this.onlineLocalTeam ? this.p2.position : this.p1.position;
      const stateBox = { state: extra.lastActionState, atMs: extra.lastActionAtMs };
      this.applyRemoteFighterActionVisual(
        extra.fighter,
        targetPos,
        ext.state,
        nowMs,
        stateBox,
        pkt.attackEvent
      );
      extra.lastActionState = stateBox.state;
      extra.lastActionAtMs = stateBox.atMs;
      return;
    }

    if (pkt.senderTeam === this.onlineLocalTeam) {
      if (
        this.onlineMode === 'RANKED_1V1_TEAM_RELAY' &&
        !this.isLocalRelayActive() &&
        this.p1
      ) {
        const activeAlly = this.getActiveRelayTeamMember(this.onlineLocalTeam);
        if (
          activeAlly &&
          activeAlly.uid === pkt.senderUid &&
          typeof ext.x === 'number' &&
          typeof ext.z === 'number' &&
          Number.isFinite(ext.x) &&
          Number.isFinite(ext.z)
        ) {
          this.ingestRemoteNetTransform(
            this.remoteAllyNetState,
            this.p1,
            ext.x,
            typeof ext.y === 'number' && Number.isFinite(ext.y) ? ext.y : this.p1.position.y,
            ext.z,
            typeof ext.facingYaw === 'number' && Number.isFinite(ext.facingYaw)
              ? ext.facingYaw
              : this.p1.facingYaw,
            nowMs,
            ext.state
          );
          if (typeof ext.hp === 'number' && Number.isFinite(ext.hp)) {
            this.p1.hp = Math.max(0, Math.min(this.p1.maxHp, ext.hp));
            this.p1.trailHp = Math.max(this.p1.hp, this.p1.trailHp);
          }
          if (typeof ext.rage === 'number' && Number.isFinite(ext.rage)) {
            this.p1.rage = Math.max(0, Math.min(MAX_RAGE, ext.rage));
            this.p1.haki = (this.p1.rage / MAX_RAGE) * 100;
          }
          if (typeof ext.formIndex === 'number' && Number.isFinite(ext.formIndex)) {
            const clampedForm = Math.max(
              0,
              Math.min(this.p1.spec.forms.length - 1, Math.trunc(ext.formIndex))
            );
            if (clampedForm !== this.p1.formIndex && this.p1.state !== 'ultimate') {
              this.p1.setFormIndex(clampedForm, this.p1.subMode);
              this.requestImmediateShadowUpdate();
            }
          }
          if (this.p2) {
            const allyStateBox = { state: this.remoteAllyNetState.state, atMs: 0 };
            this.applyRemoteFighterActionVisual(
              this.p1,
              this.p2.position,
              ext.state,
              nowMs,
              allyStateBox,
              pkt.attackEvent
            );
          }
        }
      }
      return;
    }

    if (this.onlineMode === 'RANKED_1V1_TEAM_RELAY' && this.onlineRelayState) {
      const activeEnemy = this.getActiveRelayTeamMember(
        this.onlineLocalTeam === 1 ? 2 : 1
      );
      if (activeEnemy && activeEnemy.uid !== pkt.senderUid) {
        return;
      }
    }

    // 3. Support direct transform, state, HP & attackEvent payloads on combat_sync for primary opponent (this.p2)
    if (
      this.p2 &&
      typeof ext.x === 'number' &&
      typeof ext.z === 'number' &&
      Number.isFinite(ext.x) &&
      Number.isFinite(ext.z)
    ) {
      this.ingestRemoteOpponentTransform(
        ext.x,
        typeof ext.y === 'number' && Number.isFinite(ext.y) ? ext.y : this.p2.position.y,
        ext.z,
        typeof ext.facingYaw === 'number' && Number.isFinite(ext.facingYaw)
          ? ext.facingYaw
          : this.p2.facingYaw,
        nowMs,
        ext.state
      );
      if (typeof ext.hp === 'number' && Number.isFinite(ext.hp) && this.isOnlineHumanOpponent) {
        const srvHp = Math.max(0, Math.min(this.p2.maxHp, ext.hp));
        if (Math.abs(this.p2.hp - srvHp) > 2) {
          this.p2.hp = srvHp;
          this.p2.trailHp = Math.max(this.p2.hp, this.p2.trailHp);
        }
      }
      if (typeof ext.rage === 'number' && Number.isFinite(ext.rage)) {
        this.p2.rage = Math.max(0, Math.min(MAX_RAGE, ext.rage));
        this.p2.haki = (this.p2.rage / MAX_RAGE) * 100;
      }
      if (typeof ext.formIndex === 'number' && Number.isFinite(ext.formIndex)) {
        const clampedForm = Math.max(
          0,
          Math.min(this.p2.spec.forms.length - 1, Math.trunc(ext.formIndex))
        );
        if (clampedForm !== this.p2.formIndex && this.p2.state !== 'ultimate') {
          this.p2.setFormIndex(clampedForm, this.p2.subMode);
          this.requestImmediateShadowUpdate();
        }
      }
      if (this.p1) {
        const oppBox = { state: this.lastRemoteOppActionState, atMs: this.lastRemoteOppActionAtMs };
        this.applyRemoteFighterActionVisual(
          this.p2,
          this.p1.position,
          ext.state,
          nowMs,
          oppBox,
          pkt.attackEvent
        );
        this.lastRemoteOppActionState = oppBox.state;
        this.lastRemoteOppActionAtMs = oppBox.atMs;
      }
    }

    // Apply visible remote opponent attackEvent impact on local hero (p1) so both players feel & see hits live!
    if (
      pkt.attackEvent &&
      pkt.attackEvent.damage > 0 &&
      this.p1 &&
      this.p2 &&
      this.isOnlineHumanOpponent &&
      this.p1.hp > 0
    ) {
      const dmg = Math.max(1, Math.round(pkt.attackEvent.damage));
      const isGuarding = !this.p2.activeAttack?.targeted &&
        (this.p1.state === 'guard' || this.p1.state === 'perfect_guard');
      const applied = isGuarding ? Math.max(1, Math.round(dmg * 0.25)) : dmg;
      this.p1.hp = Math.max(0, this.p1.hp - applied);
      this.p1.trailHp = Math.max(this.p1.hp, this.p1.trailHp);
      // Subtle visible knockback impulse away from opponent
      const kbDx = this.p1.position.x - this.p2.position.x;
      const kbDz = this.p1.position.z - this.p2.position.z;
      this.p1.triggerHitFlash(kbDx, kbDz, dmg >= 140 ? 0.7 : 0.38);
      const kbLen = Math.hypot(kbDx, kbDz) || 1;
      const aimed=this.p2.activeAttack?.targeted;
      const kbForce = aimed?.cast.spec.channel ? 0 : isGuarding ? 2.2 : dmg >= 140 ? 7.5 : 4.2;
      this.p1.velocity.x += (kbDx / kbLen) * kbForce;
      this.p1.velocity.z += (kbDz / kbLen) * kbForce;
      if (!isGuarding && this.p1.state !== 'ultimate' && this.p1.state !== 'ko' &&
          !(aimed?.cast.spec.channel && aimed.controlled.has(this.p1))) {
        this.p1.state = 'hitstun';
        this.p1.stateTimer = dmg >= 140 ? 0.34 : 0.18;
        if (aimed && this.p1.hp>0 && !aimed.controlled.has(this.p1)) {
          aimed.controlled.add(this.p1);
          this.applyDuelUltimateControl(this.p1,aimed.cast,Math.max(0,aimed.damageBeat));
        }
      }
      _hitPosVec.copy(this.p1.position);
      _hitPosVec.y += this.p1.getRenderedWorldHeight() * 0.52;
      this.vfx.spawnStrikeAccent(this.p2.spec.id, this.p2.getFormSyncProfile(), _hitPosVec,
        this.p2.facingYaw, dmg >= 130 ? 3 : 1, 1, undefined, this.p2.rig.root);
      this.p2.drawBlow(_mobaBlowPos.copy(this.p1.position).setY(this.p1.position.y + 1.5), this.p2.facingYaw, dmg >= 130 ? 1 : 0, dmg >= 160);
      if (dmg >= 130) this.sound.playPunchHeavy(); else this.sound.playDash();
      this.spawnFloatingText(
        this.p1.position,
        isGuarding ? `BLOCK -${applied}` : `-${applied}`,
        isGuarding ? '#38bdf8' : '#f87171',
        dmg >= 140 ? 1.18 : 0.96
      );
      if (dmg >= 130) {
        this.cameraRig.addTrauma(0.22);
      }
      if (this.p1.hp <= 0 && this.roundTransitionTimer <= 0) {
        this.handleRoundKO(this.p2, this.p1);
      }
      this.emitHud();
    }

    if (pkt.ultimateCast) {
      this.triggerOpponentOnlineUltimate(pkt.ultimateCast);
    }

    if (pkt.ultimateDodged === true && this.p2 && this.p1) {
      // Remote defender evaded our Ultimate via Future Sight — restore optimistic local HP & play 3D Future Sight dodge!
      if (this.p2UltPreCastHp !== null && this.p2.hp < this.p2UltPreCastHp) {
        this.p2.hp = this.p2UltPreCastHp;
        this.p2.trailHp = Math.max(this.p2.trailHp, this.p2.hp);
      }
      this.p2UltPreCastHp = null;
      if (this.p1.activeAttack?.isUltimate) {
        this.p1.activeAttack.hitsRemaining = 0;
      }
      this.executeObservationDodge(this.p2, this.p1, false);
      if (this.remoteOppNetState.active) {
        this.remoteOppNetState.targetPos.copy(this.p2.position);
        this.remoteOppNetState.targetYaw = this.p2.facingYaw;
        this.remoteOppNetState.velocity.set(0, 0, 0);
        this.remoteOppNetState.lastReceivedAtMs = performance.now();
      }
      this.emitHudImmediate();
    }
  }

  private getActiveRelayTeamMember(team: 1 | 2): RelayTeamMemberNetState | null {
    const relay = this.onlineRelayState;
    if (!relay) return null;
    const activeSlot = team === 1 ? relay.team1ActiveSlot : relay.team2ActiveSlot;
    return (
      relay.members.find((m) => m.team === team && m.slot === activeSlot) ?? null
    );
  }

  public applyRemoteRelaySoloSwitch(benchIndex: 0 | 1 | 2): void {
    if (this.phase !== 'playing' || !this.p2Squad.length) return;
    const clampedIdx = Math.max(
      0,
      Math.min(this.p2Squad.length - 1, Math.trunc(benchIndex))
    ) as 0 | 1 | 2;
    if (clampedIdx === this.p2ActiveIdx) return;

    const out = this.p2;
    const inc = this.p2Squad[clampedIdx];
    if (!inc || inc.hp <= 0 || inc.state === 'ko') return;

    this.clearTripleTeamUltVisual();
    if (out) {
      this.vfx.spawnJumpForceTagBurst(out.position, out.getFormAccentHex());
      out.activeAttack = null;
      out.elasticLimbs?.cancelAll();
      out.stopGuard();
      out.rig.setLimbStretch('none', 1);
      out.velocity.set(0, 0, 0);
      if (out.hp > 0 && out.state !== 'ko') {
        out.state = 'idle';
      }
      inc.roundsWon = out.roundsWon;
      inc.totalDamageDealt = out.totalDamageDealt;
      inc.maxCombo = out.maxCombo;
      inc.position.set(
        out.position.x,
        Math.max(0, out.position.y),
        out.position.z
      );
    }

    inc.velocity.set(0, 0, 0);
    inc.activeAttack = null;
    inc.elasticLimbs?.cancelAll();
    inc.stopGuard();
    inc.rig.setLimbStretch('none', 1);
    inc.state = inc.position.y > 0.2 ? 'jump' : 'idle';
    inc.stateTimer = 0;
    inc.invulnTimer = Math.max(inc.invulnTimer, 0.38);
    if (this.p1) {
      inc.faceTarget(this.p1.position);
    }
    inc.rig.applyFormVisual(inc.formIndex, inc.subMode);
    inc.syncScale();
    inc.rig.root.position.copy(inc.position);
    inc.rig.root.rotation.y = inc.facingYaw;

    this.p2ActiveIdx = clampedIdx;
    this.p2 = inc;
    this.p2CharId = inc.spec.id;
    this.p2Buffer.clear();

    if (this.remoteOppNetState.active) {
      this.remoteOppNetState.targetPos.copy(inc.position);
      this.remoteOppNetState.targetYaw = inc.facingYaw;
      this.remoteOppNetState.velocity.set(0, 0, 0);
      this.remoteOppNetState.lastReceivedAtMs = performance.now();
    }

    this.syncSquadVisibility();
    void this.refreshStudioModelOverrides(2);
    this.requestImmediateShadowUpdate();
    this.vfx.spawnJumpForceTagBurst(inc.position, inc.getFormAccentHex());
    this.vfx.spawnHakiLightningBurst(inc.position, 10, 0xf97316);
    this.sound.playDash();
    this.cameraRig.addTrauma(0.28);
    this.spawnFloatingText(
      inc.position,
      `SWITCH! · ${calloutName(inc.spec.name)}`,
      '#f97316',
      1.16
    );
    this.emitHudImmediate();
  }

  public applyRelayState(relay: RelayBattleNetState | null): void {
    this.onlineRelayState = relay;
    if (!relay) {
      this.emitHudImmediate();
      return;
    }
    if (this.phase !== 'playing') {
      this.emitHudImmediate();
      return;
    }

    const myTeam = this.onlineLocalTeam;
    const enemyTeam: 1 | 2 = myTeam === 1 ? 2 : 1;
    const myActiveSlot =
      myTeam === 1 ? relay.team1ActiveSlot : relay.team2ActiveSlot;
    const enemyActiveSlot =
      enemyTeam === 1 ? relay.team1ActiveSlot : relay.team2ActiveSlot;

    const myMembers = relay.members
      .filter((m) => m.team === myTeam)
      .sort((a, b) => a.slot - b.slot);
    const enemyMembers = relay.members
      .filter((m) => m.team === enemyTeam)
      .sort((a, b) => a.slot - b.slot);

    if (relay.mode === 'RANKED_1V1_TEAM_RELAY') {
      const foundLocalIdx = myMembers.findIndex(
        (m) => m.uid === this.onlineLocalUid
      );
      if (foundLocalIdx >= 0 && foundLocalIdx <= 2) {
        this.onlineRelayLocalIdx = foundLocalIdx as 0 | 1 | 2;
      }
    }

    const rawMyIdx = myMembers.findIndex((m) => m.slot === myActiveSlot);
    const newMyActiveIdx =
      rawMyIdx >= 0 && rawMyIdx < this.p1Squad.length ? rawMyIdx : this.p1ActiveIdx;
    const rawEnemyIdx = enemyMembers.findIndex(
      (m) => m.slot === enemyActiveSlot
    );
    const newEnemyActiveIdx =
      rawEnemyIdx >= 0 && rawEnemyIdx < this.p2Squad.length
        ? rawEnemyIdx
        : this.p2ActiveIdx;

    const localMem = myMembers[this.onlineRelayLocalIdx];
    const willLocalBeActive =
      relay.mode === 'RANKED_1V1'
        ? true
        : localMem
          ? localMem.slot === myActiveSlot && localMem.alive
          : newMyActiveIdx === this.onlineRelayLocalIdx;

    const activeEnemyMember = enemyMembers[newEnemyActiveIdx];
    if (activeEnemyMember && !this.onlineRelayBotMatch) {
      this.isOnlineHumanOpponent =
        !activeEnemyMember.isBot && !activeEnemyMember.uid.startsWith('bot_');
    }

    const mySwapped = newMyActiveIdx !== this.p1ActiveIdx;
    const enemySwapped = newEnemyActiveIdx !== this.p2ActiveIdx;

    // Reconcile bench + newly active HP/Rage cleanly from authoritative server state
    for (let i = 0; i < Math.min(this.p1Squad.length, myMembers.length); i++) {
      const f = this.p1Squad[i];
      const m = myMembers[i];
      f.maxHp = Math.max(1, m.maxHp);
      if (!m.alive) {
        f.hp = 0;
        f.state = 'ko';
      } else if (i !== newMyActiveIdx || mySwapped || !willLocalBeActive) {
        f.hp = Math.max(1, Math.min(f.maxHp, m.hp));
        f.trailHp = Math.max(f.hp, f.trailHp);
        f.rage = Math.max(0, Math.min(MAX_RAGE, m.rage));
        f.haki = (f.rage / MAX_RAGE) * 100;
      }
    }
    for (let i = 0; i < Math.min(this.p2Squad.length, enemyMembers.length); i++) {
      const f = this.p2Squad[i];
      const m = enemyMembers[i];
      f.maxHp = Math.max(1, m.maxHp);
      if (!m.alive) {
        f.hp = 0;
        f.state = 'ko';
      } else if (i !== newEnemyActiveIdx || enemySwapped || !willLocalBeActive) {
        f.hp = Math.max(1, Math.min(f.maxHp, m.hp));
        f.trailHp = Math.max(f.hp, f.trailHp);
        f.rage = Math.max(0, Math.min(MAX_RAGE, m.rage));
        f.haki = (f.rage / MAX_RAGE) * 100;
      }
    }

    if (mySwapped && this.p1Squad[newMyActiveIdx]) {
      const out = this.p1;
      const inc = this.p1Squad[newMyActiveIdx];
      if (out) {
        this.vfx.spawnJumpForceTagBurst(out.position, out.getFormAccentHex());
        out.activeAttack = null;
        out.elasticLimbs?.cancelAll();
        out.stopGuard();
        out.rig.setLimbStretch('none', 1);
        out.velocity.set(0, 0, 0);
        if (out.hp > 0 && out.state !== 'ko') out.state = 'idle';
        inc.roundsWon = out.roundsWon;
        inc.totalDamageDealt = out.totalDamageDealt;
        inc.maxCombo = out.maxCombo;
        inc.position.set(out.position.x, 0, out.position.z);
      }
      inc.velocity.set(0, 0, 0);
      inc.activeAttack = null;
      inc.elasticLimbs?.cancelAll();
      inc.stopGuard();
      inc.rig.setLimbStretch('none', 1);
      inc.state = 'idle';
      inc.stateTimer = 0;
      inc.invulnTimer = Math.max(inc.invulnTimer, 0.5);
      inc.stamina = Math.max(inc.stamina, inc.maxStamina * 0.65);
      if (this.p2) inc.faceTarget(this.p2.position);
      inc.rig.applyFormVisual(inc.formIndex, inc.subMode);
      inc.syncScale();
      inc.rig.root.position.copy(inc.position);
      inc.rig.root.rotation.y = inc.facingYaw;

      this.p1ActiveIdx = newMyActiveIdx;
      this.p1 = inc;
      this.p1CharId = inc.spec.id;
      this.p1Buffer.clear();
      this.teammateAi.reset();
      this.remoteAllyNetState.active = false;
      this.remoteAllyNetState.hasSnapshot = false;
      this.remoteAllyNetState.velocity.set(0, 0, 0);
      this.sound.prepareVoices(inc.spec.id, inc.formIndex, inc.subMode === 'snakeman');
      this.sound.setLowHpHeartbeat(
        inc.hp > 0 && inc.hp / Math.max(1, inc.maxHp) <= 0.15
      );
      if (inc.currentForm?.id === 'luffy_gear5') {
        this.sound.startGear5Drums();
      } else {
        this.sound.stopGear5Drums();
      }
      this.vfx.spawnJumpForceTagBurst(inc.position, inc.getFormAccentHex());
      this.vfx.spawnHakiLightningBurst(inc.position, 12, 0x38bdf8);
      this.sound.playDash();
    }

    if (enemySwapped && this.p2Squad[newEnemyActiveIdx]) {
      const out = this.p2;
      const inc = this.p2Squad[newEnemyActiveIdx];
      if (out) {
        this.vfx.spawnJumpForceTagBurst(out.position, out.getFormAccentHex());
        out.activeAttack = null;
        out.elasticLimbs?.cancelAll();
        out.stopGuard();
        out.rig.setLimbStretch('none', 1);
        out.velocity.set(0, 0, 0);
        if (out.hp > 0 && out.state !== 'ko') out.state = 'idle';
        inc.roundsWon = out.roundsWon;
        inc.totalDamageDealt = out.totalDamageDealt;
        inc.maxCombo = out.maxCombo;
        inc.position.set(out.position.x, 0, out.position.z);
      }
      inc.velocity.set(0, 0, 0);
      inc.activeAttack = null;
      inc.elasticLimbs?.cancelAll();
      inc.stopGuard();
      inc.rig.setLimbStretch('none', 1);
      inc.state = 'idle';
      inc.stateTimer = 0;
      inc.invulnTimer = Math.max(inc.invulnTimer, 0.5);
      if (this.p1) inc.faceTarget(this.p1.position);
      inc.rig.applyFormVisual(inc.formIndex, inc.subMode);
      inc.syncScale();
      inc.rig.root.position.copy(inc.position);
      inc.rig.root.rotation.y = inc.facingYaw;

      this.p2ActiveIdx = newEnemyActiveIdx;
      this.p2 = inc;
      this.p2CharId = inc.spec.id;
      this.p2Buffer.clear();
      this.ai.reset();
      this.remoteOppNetState.active = false;
      this.remoteOppNetState.hasSnapshot = false;
      this.remoteOppNetState.velocity.set(0, 0, 0);
      this.remoteOppNetState.targetPos.copy(inc.position);
      this.remoteOppNetState.targetYaw = inc.facingYaw;
      this.vfx.spawnJumpForceTagBurst(inc.position, inc.getFormAccentHex());
      this.vfx.spawnHakiLightningBurst(inc.position, 12, 0xf97316);
      this.sound.playDash();
    }

    if (mySwapped || enemySwapped) {
      this.syncSquadVisibility();
      this.requestImmediateShadowUpdate();
      if (mySwapped) void this.refreshStudioModelOverrides(1);
      if (enemySwapped) void this.refreshStudioModelOverrides(2);
    }

    if (
      relay.lastSwapNotice &&
      relay.lastSwapNotice.atMs > this.onlineRelayLastSwapNoticeAtMs
    ) {
      this.onlineRelayLastSwapNoticeAtMs = relay.lastSwapNotice.atMs;
      const targetFighter =
        relay.lastSwapNotice.team === myTeam ? this.p1 : this.p2;
      if (targetFighter) {
        const accentHex =
          relay.lastSwapNotice.reason === 'ko_auto' ? 0xfacc15 : 0x38bdf8;
        this.vfx.spawnHakiLightningBurst(targetFighter.position, 14, accentHex);
        this.vfx.spawnShockwave(targetFighter.position, accentHex, 0.85, 6.2, 0.36);
        this.cameraRig.addTrauma(0.35);
        this.spawnFloatingText(
          targetFighter.position,
          `⚡ ${relay.lastSwapNotice.inName.toUpperCase()} VÀO TRẬN!`,
          relay.lastSwapNotice.team === myTeam ? '#38bdf8' : '#f97316',
          1.2
        );
      }
    }

    if (relay.mode === 'RANKED_1V1_TEAM_RELAY') {
      if (willLocalBeActive && !this.onlineRelayWasLocalActive) {
        this.p1Buffer.clear();
        this.heldKeys.clear();
        this.showBanner(
          '⚡ ĐẾN LƯỢT BẠN CHIẾN ĐẤU!',
          'TOÀN QUYỀN ĐIỀU KHIỂN · HẠ GỤC ĐỐI THỦ!',
          '#38bdf8'
        );
        if (this.p1) {
          this.vfx.spawnHakiLightningBurst(this.p1.position, 12, 0x38bdf8);
        }
      } else if (!willLocalBeActive && this.onlineRelayWasLocalActive) {
        this.p1Buffer.clear();
        this.heldKeys.clear();
        this.showBanner(
          '🔄 ĐÃ ĐỔI SANG ĐỒNG ĐỘI',
          fillKeys('BẠN ĐANG DỰ BỊ · NHẤN [{tag}] KHI MUỐN XIN VÀO SÂN LẠI!', getAppLanguage() === 'en'),
          '#94a3b8'
        );
      }
      this.onlineRelayWasLocalActive = willLocalBeActive;
    }

    if (this.winnerSlot === null && this.roundTransitionTimer <= 0) {
      const allMyDead =
        myMembers.length > 0 && myMembers.every((m) => !m.alive);
      const allEnemyDead =
        enemyMembers.length > 0 && enemyMembers.every((m) => !m.alive);
      if (allEnemyDead && this.p1 && this.p2) {
        this.handleRoundKO(this.p1, this.p2);
      } else if (allMyDead && this.p1 && this.p2) {
        this.handleRoundKO(this.p2, this.p1);
      }
    }

    this.emitHudImmediate();
  }

  private initLocalRelayMembers(isTeamRelayBot: boolean): void {
    const members: RelayTeamMemberNetState[] = [];
    for (let i = 0; i < this.p1Squad.length; i++) {
      const f = this.p1Squad[i];
      const isBotMate = isTeamRelayBot && i > 0;
      members.push({
        uid: i === 0 ? 'local_player' : `ally_bot_${i}`,
        slot: (1 + i) as MatchSlot,
        team: 1,
        username: isBotMate ? `${f.spec.name} (Bot)` : 'Bạn',
        fighterId: f.spec.id,
        skinId: f.equippedSkinId || 'skin_default',
        hp: Math.round(f.hp),
        maxHp: Math.round(f.maxHp),
        rage: Math.round(f.rage),
        alive: f.hp > 0 && f.state !== 'ko',
        isBot: isBotMate,
      });
    }
    for (let i = 0; i < this.p2Squad.length; i++) {
      const f = this.p2Squad[i];
      members.push({
        uid: `enemy_bot_${i + 1}`,
        slot: (4 + i) as MatchSlot,
        team: 2,
        username: `${f.spec.name} (Bot)`,
        fighterId: f.spec.id,
        skinId: f.equippedSkinId || 'skin_default',
        hp: Math.round(f.hp),
        maxHp: Math.round(f.maxHp),
        rage: Math.round(f.rage),
        alive: f.hp > 0 && f.state !== 'ko',
        isBot: true,
      });
    }
    this.localRelayMembers = members;
  }

  public startGuidedRankedWarmup1v1(p1CharId?: CharacterId): void {
    this.clearOnlineMode(false);
    this.disposeMobaRift();
    this.setInspectionStudio(false);
    this.setBackgroundThrottled(false);
    this.setActiveSpecialMode(null);
    this.mode = '1p_ai';
    this.teamFormat = '1v1';
    this.difficulty = 'rookie';
    this.onlineMode = null;
    this.localRelayBotMode = 'none';
    this.rankedWarmupWeakBot = true;

    const p1Hero: CharacterId = p1CharId ?? this.p1CharId ?? 'luffy';
    const p2Hero: CharacterId = p1Hero === 'zoro' ? 'sanji' : 'zoro';
    this.p1CharId = p1Hero;
    this.p2CharId = p2Hero;
    this.p1SquadIds = [p1Hero, this.p1SquadIds[1] ?? 'zoro', this.p1SquadIds[2] ?? 'sanji'];
    this.p2SquadIds = [p2Hero, 'zoro_pre_ts', 'sanji_pre_ts'];

    this.rebuildFighters();
    this.syncArenaScaleForCurrentMode();
    this.syncActiveFlagship3D();
    this.startMatch();
    this.roundTimer = 0;

    this.showBanner(
      '⚔️ KHỞI ĐỘNG 1VS1 · BOT TẬP CHƠI (1.000 HP)',
      fillKeys('CHIÊU THỨC [{skill1}] [{skill2}] [{ult}] · PHÒNG THỦ [{guard}] · THẮNG 1 TRẬN ĐỂ MỞ ĐẤU HẠNG!', getAppLanguage() === 'en'),
      '#38bdf8'
    );
    this.emitHudImmediate();
  }

  public startSoloRelay3v3Mode(opts?: {
    p1SquadIds?: [CharacterId, CharacterId, CharacterId];
    stage?: StageId;
  }): void {
    this.rankedWarmupWeakBot = false;
    this.clearOnlineMode(false);
    this.setActiveSpecialMode(null);
    this.mode = '1p_ai';
    this.teamFormat = '3v3';
    this.difficulty = 'yonko';
    this.onlineMode = null;
    this.localRelayBotMode = 'solo_3v3_bot';

    if (opts?.stage && opts.stage in STAGE_LABELS) {
      this.stage = opts.stage;
      this.arena?.setStage(
        this.stage,
        this.scene,
        this.sunLight,
        this.hemiLight,
        this.rimLight
      );
    }

    const rawP1 = opts?.p1SquadIds ?? this.p1SquadIds;
    this.p1SquadIds = this.normalizeUniqueRelaySquad(
      rawP1,
      rawP1[0] ?? this.p1CharId ?? 'luffy',
      1
    );
    this.p1CharId = this.p1SquadIds[0];

    const p2Lead: CharacterId =
      this.p2SquadIds[0] && this.p2SquadIds[0] !== this.p1SquadIds[0]
        ? this.p2SquadIds[0]
        : this.p1SquadIds[0] === 'kaido'
          ? 'shanks_crimson'
          : 'kaido';
    this.p2SquadIds = this.normalizeUniqueRelaySquad(this.p2SquadIds, p2Lead, 2);
    this.p2CharId = this.p2SquadIds[0];

    this.rebuildFighters();
    this.syncActiveFlagship3D();
    this.initLocalRelayMembers(false);
    this.startMatch();
    this.roundTimer = 0;

    this.showBanner(
      '⚔️ SOLO 1V1 · 3 TƯỚNG LUÂN PHIÊN (∞)',
      fillKeys('NHẤN [{tag}] HOẶC [{tag_alt}] ĐỂ ĐỔI TƯỚNG BẤT KỲ LÚC NÀO · HẠ 3/3 TƯỚNG ĐỐI THỦ!', getAppLanguage() === 'en'),
      '#facc15'
    );
    this.emitHudImmediate();
  }

  public startTeamRelay3v3WithBots(opts?: {
    p1SquadIds?: [CharacterId, CharacterId, CharacterId];
    stage?: StageId;
  }): void {
    this.rankedWarmupWeakBot = false;
    this.clearOnlineMode(false);
    this.setActiveSpecialMode(null);
    this.mode = '1p_ai';
    this.teamFormat = '3v3';
    this.difficulty = 'yonko';
    this.onlineMode = null;
    this.localRelayBotMode = 'team_relay_bot';

    if (opts?.stage && opts.stage in STAGE_LABELS) {
      this.stage = opts.stage;
      this.arena?.setStage(
        this.stage,
        this.scene,
        this.sunLight,
        this.hemiLight,
        this.rimLight
      );
    }

    const rawP1 = opts?.p1SquadIds ?? this.p1SquadIds;
    this.p1SquadIds = this.normalizeUniqueRelaySquad(
      rawP1,
      rawP1[0] ?? this.p1CharId ?? 'luffy',
      1
    );
    this.p1CharId = this.p1SquadIds[0];

    const p2Lead: CharacterId =
      this.p2SquadIds[0] && this.p2SquadIds[0] !== this.p1SquadIds[0]
        ? this.p2SquadIds[0]
        : this.p1SquadIds[0] === 'kaido'
          ? 'shanks_crimson'
          : 'kaido';
    this.p2SquadIds = this.normalizeUniqueRelaySquad(this.p2SquadIds, p2Lead, 2);
    this.p2CharId = this.p2SquadIds[0];

    this.rebuildFighters();
    this.syncActiveFlagship3D();
    this.initLocalRelayMembers(true);
    this.startMatch();
    this.roundTimer = 0;

    this.showBanner(
      '⚡ ĐẤU ĐỘI 3 NGƯỜI · ĐỒNG ĐỘI BOT',
      fillKeys('NHẤN [{tag}] ĐỂ CHẤP NHẬN / XIN ĐỔI NGƯỜI VỚI ĐỒNG ĐỘI BOT!', getAppLanguage() === 'en'),
      '#38bdf8'
    );
    this.emitHudImmediate();
  }

  public start2v2BotDemo(opts?: {
    fighterId?: CharacterId;
    stage?: StageId;
  }): void {
    this.rankedWarmupWeakBot = false;
    this.clearOnlineMode(false);
    this.disposeMobaRift();
    this.setActiveSpecialMode(null);
    this.onlineMode = 'TREASURE_RUSH_2V2';
    this.onlineLocalTeam = 1;
    this.isOnlineHumanOpponent = false;
    this.mode = '1p_ai';
    this.teamFormat = '1v1';
    this.difficulty = 'rookie';

    if (opts?.stage && opts.stage in STAGE_LABELS) {
      this.stage = opts.stage;
      this.arena?.setStage(
        this.stage,
        this.scene,
        this.sunLight,
        this.hemiLight,
        this.rimLight
      );
    }

    const leadId: CharacterId = opts?.fighterId ?? this.p1CharId ?? 'luffy';
    this.p1SquadIds = this.normalizeUniqueRelaySquad(this.p1SquadIds, leadId, 1);
    this.p1CharId = this.p1SquadIds[0];
    const oppLead: CharacterId = leadId === 'kaido' ? 'doflamingo_string' : 'akainu_magma';
    this.p2SquadIds = this.normalizeUniqueRelaySquad(this.p2SquadIds, oppLead, 2);
    this.p2CharId = this.p2SquadIds[0];

    this.rebuildFighters();
    this.syncActiveFlagship3D();
    this.startMatch();
    this.roundTimer = 0;

    this.showBanner(
      '💎 2VS2 PHÁO ĐÀI ĐÔI · TẬP HUẤN BOT',
      'CHIẾM 3 ĐIỂM KHO BÁU A·B·C & PHÁ HỦY PHÁO ĐÀI ĐỐI PHƯƠNG!',
      '#22d3ee'
    );
    this.emitHudImmediate();
  }

  private executeLocalTeamRelaySwap(
    targetIdx: number,
    reason: 'tag_v' | 'ko_auto'
  ): void {
    const inc = this.p1Squad[targetIdx];
    const out = this.p1;
    if (!inc || inc.hp <= 0 || inc.state === 'ko') return;

    this.localRelayPendingReqs = [];
    this.localRelayBotAcceptTimer = 0;
    this.localRelaySwapCooldownSec = reason === 'tag_v' ? 4.0 : 0;

    this.clearTripleTeamUltVisual();
    if (out) {
      this.vfx.spawnJumpForceTagBurst(out.position, out.getFormAccentHex());
      out.activeAttack = null;
      out.elasticLimbs?.cancelAll();
      out.stopGuard();
      out.rig.setLimbStretch('none', 1);
      out.velocity.set(0, 0, 0);
      if (out.hp > 0 && out.state !== 'ko') out.state = 'idle';
      inc.roundsWon = out.roundsWon;
      inc.totalDamageDealt = out.totalDamageDealt;
      inc.maxCombo = out.maxCombo;
      inc.position.set(out.position.x, 0, out.position.z);
    }

    inc.velocity.set(0, 0, 0);
    inc.activeAttack = null;
    inc.elasticLimbs?.cancelAll();
    inc.stopGuard();
    inc.rig.setLimbStretch('none', 1);
    inc.state = 'idle';
    inc.stateTimer = 0;
    inc.invulnTimer = Math.max(inc.invulnTimer, 0.55);
    inc.stamina = Math.max(inc.stamina, inc.maxStamina * 0.65);
    if (this.p2) inc.faceTarget(this.p2.position);
    inc.rig.applyFormVisual(inc.formIndex, inc.subMode);
    inc.syncScale();
    inc.rig.root.position.copy(inc.position);
    inc.rig.root.rotation.y = inc.facingYaw;

    this.p1ActiveIdx = targetIdx;
    this.localRelayTeam1ActiveIdx = targetIdx;
    this.p1 = inc;
    this.p1CharId = inc.spec.id;
    this.p1Buffer.clear();
    this.heldKeys.clear();
    this.teammateAi.reset();

    this.sound.prepareVoices(inc.spec.id, inc.formIndex, inc.subMode === 'snakeman');
    this.sound.setLowHpHeartbeat(
      inc.hp > 0 && inc.hp / Math.max(1, inc.maxHp) <= 0.15
    );
    if (inc.currentForm?.id === 'luffy_gear5') {
      this.sound.startGear5Drums();
    } else {
      this.sound.stopGear5Drums();
    }

    this.syncSquadVisibility();
    void this.refreshStudioModelOverrides(1);
    this.requestImmediateShadowUpdate();
    this.vfx.spawnJumpForceTagBurst(inc.position, inc.getFormAccentHex());
    this.vfx.spawnHakiLightningBurst(inc.position, 12, 0x38bdf8);
    this.sound.playDash();
    this.cameraRig.addTrauma(0.32);

    if (targetIdx === 0) {
      this.showBanner(
        '⚡ ĐẾN LƯỢT BẠN CHIẾN ĐẤU!',
        'TOÀN QUYỀN ĐIỀU KHIỂN · HẠ GỤC ĐỐI THỦ!',
        '#38bdf8'
      );
    } else {
      this.showBanner(
        `🤖 ${inc.spec.name.toUpperCase()} BOT VÀO CHIẾN ĐẤU!`,
        fillKeys('BẠN ĐANG DỰ BỊ · NHẤN [{tag}] BẤT KỲ LÚC NÀO ĐỂ VÀO LẠI SÂN!', getAppLanguage() === 'en'),
        '#94a3b8'
      );
    }
    this.emitHudImmediate();
  }

  private updateLocalTeamRelayBots(simDt: number): void {
    if (this.localRelayBotMode !== 'team_relay_bot' || this.phase !== 'playing') {
      return;
    }
    if (this.localRelaySwapCooldownSec > 0) {
      this.localRelaySwapCooldownSec = Math.max(
        0,
        this.localRelaySwapCooldownSec - simDt
      );
    }
    if (this.localRelayBotWantInCooldown > 0) {
      this.localRelayBotWantInCooldown = Math.max(
        0,
        this.localRelayBotWantInCooldown - simDt
      );
    }

    const nowMs = Date.now();
    if (this.localRelayPendingReqs.length > 0) {
      const prevLen = this.localRelayPendingReqs.length;
      this.localRelayPendingReqs = this.localRelayPendingReqs.filter(
        (r) => nowMs < r.expiresAtMs
      );
      if (this.localRelayPendingReqs.length !== prevLen) {
        if (this.localRelayPendingReqs.length === 0) {
          this.localRelayBotAcceptTimer = 0;
        }
        this.emitHudImmediate();
      }
    }

    // If player is benched and requested [V], Bot teammate auto-accepts after 0.4s
    if (this.localRelayBotAcceptTimer > 0) {
      this.localRelayBotAcceptTimer -= simDt;
      if (this.localRelayBotAcceptTimer <= 0) {
        this.localRelayBotAcceptTimer = 0;
        const playerHero = this.p1Squad[0];
        if (
          this.localRelayPendingReqs.some((r) => r.requesterUid === 'local_player') &&
          playerHero &&
          playerHero.hp > 0 &&
          playerHero.state !== 'ko'
        ) {
          this.executeLocalTeamRelaySwap(0, 'tag_v');
        } else {
          this.localRelayPendingReqs = [];
          this.emitHudImmediate();
        }
      }
      return;
    }

    // While player is active (idx 0) and HP < 62%, alive Bot teammates request tag-in (#1 -> p1_tag, #2 -> p1_tag_alt)
    if (
      this.p1ActiveIdx === 0 &&
      this.p1 &&
      this.p1.hp > 0 &&
      this.p1.hp / Math.max(1, this.p1.maxHp) < 0.62 &&
      this.localRelaySwapCooldownSec <= 0 &&
      this.localRelayBotWantInCooldown <= 0 &&
      this.localRelayPendingReqs.length === 0
    ) {
      const aliveBots: Array<{ idx: number; mate: Fighter }> = [];
      for (let i = 1; i < this.p1Squad.length; i++) {
        const mate = this.p1Squad[i];
        if (!mate || mate.hp <= 0 || mate.state === 'ko') continue;
        aliveBots.push({ idx: i, mate });
      }
      if (aliveBots.length > 0) {
        this.localRelayBotWantInCooldown = 14.0;
        this.localRelayPendingReqs = aliveBots.slice(0, 2).map(({ idx, mate }) => ({
          requesterUid: `ally_bot_${idx}`,
          requesterSlot: (1 + idx) as MatchSlot,
          requesterName: `${mate.spec.name} Bot`,
          requesterFighterId: mate.spec.id,
          expiresAtMs: nowMs + 6_000,
        }));
        const firstMate = aliveBots[0].mate;
        this.showBanner(
          aliveBots.length > 1
            ? '⚡ 2 ĐỒNG ĐỘI BOT MUỐN VÀO THAY!'
            : `⚡ ${firstMate.spec.name.toUpperCase()} BOT MUỐN VÀO THAY!`,
          aliveBots.length > 1
            ? fillKeys('NHẤN [{tag}] (NGƯỜI 1) HOẶC [{tag_alt}] (NGƯỜI 2) ĐỂ ĐỔI NGƯỜI!', getAppLanguage() === 'en')
            : fillKeys('NHẤN [{tag}] ĐỂ ĐỔI NGƯỜI!', getAppLanguage() === 'en'),
          '#38bdf8'
        );
        this.emitHudImmediate();
      }
    }
  }

  public triggerRelayTagV(requestIndex: 0 | 1 = 0): void {
    if (this.phase !== 'playing') return;

    if (this.onlineMode === 'RANKED_1V1_TEAM_RELAY') {
      const relay = this.onlineRelayState;
      if (!relay) return;
      if (this.isLocalRelayActive()) {
        const rawList =
          relay.pendingTagRequestsByTeam?.[this.onlineLocalTeam] ??
          (relay.pendingTagByTeam[this.onlineLocalTeam]
            ? [relay.pendingTagByTeam[this.onlineLocalTeam]!]
            : []);
        const validList = rawList.filter((r) => Date.now() < r.expiresAtMs);
        const targetReq = validList[requestIndex] ?? null;
        if (targetReq) {
          this.onRelayAction?.({
            type: 'relay_tag_accept',
            requesterUid: targetReq.requesterUid,
            requestIndex,
          });
        } else if (this.p1 && requestIndex === 0) {
          this.spawnFloatingText(
            this.p1.position,
            '⏳ ĐỢI ĐỒNG ĐỘI XIN VÀO SÂN!',
            '#94a3b8',
            1.0
          );
        }
      } else {
        if (requestIndex === 1) return;
        const myHero = this.p1Squad[this.onlineRelayLocalIdx];
        if (!myHero || myHero.hp <= 0 || myHero.state === 'ko') {
          if (this.p1) {
            this.spawnFloatingText(
              this.p1.position,
              '💀 TƯỚNG CỦA BẠN ĐÃ GỤC!',
              '#ef4444',
              1.05
            );
          }
          return;
        }
        const cd = relay.swapCooldownSecByTeam[this.onlineLocalTeam] ?? 0;
        if (cd > 0) {
          if (this.p1) {
            this.spawnFloatingText(
              this.p1.position,
              `⏳ HỒI CHIÊU LUÂN PHIÊN (${cd}s)`,
              '#f59e0b',
              1.0
            );
          }
          return;
        }
        this.onRelayAction?.({ type: 'relay_tag_request' });
        if (this.p1) {
          this.spawnFloatingText(
            this.p1.position,
            '⚡ ĐÃ GỬI YÊU CẦU VÀO SÂN!',
            '#38bdf8',
            1.1
          );
        }
      }
      return;
    }

    if (this.localRelayBotMode === 'team_relay_bot') {
      if (this.isLocalRelayActive()) {
        const targetReq = this.localRelayPendingReqs[requestIndex] ?? null;
        if (targetReq) {
          const targetIdx = Math.max(
            0,
            Math.min(this.p1Squad.length - 1, targetReq.requesterSlot - 1)
          );
          if (
            targetIdx !== this.p1ActiveIdx &&
            this.p1Squad[targetIdx]?.hp > 0 &&
            this.p1Squad[targetIdx]?.state !== 'ko'
          ) {
            this.executeLocalTeamRelaySwap(targetIdx, 'tag_v');
          } else {
            this.localRelayPendingReqs.splice(requestIndex, 1);
            this.emitHudImmediate();
          }
        } else if (this.p1 && requestIndex === 0) {
          this.spawnFloatingText(
            this.p1.position,
            '⏳ ĐỢI ĐỒNG ĐỘI BOT XIN VÀO SÂN!',
            '#94a3b8',
            1.0
          );
        }
      } else {
        if (requestIndex === 1) return;
        const playerHero = this.p1Squad[0];
        if (!playerHero || playerHero.hp <= 0 || playerHero.state === 'ko') {
          if (this.p1) {
            this.spawnFloatingText(
              this.p1.position,
              '💀 TƯỚNG CỦA BẠN ĐÃ GỤC!',
              '#ef4444',
              1.05
            );
          }
          return;
        }
        if (this.localRelaySwapCooldownSec > 0.05) {
          if (this.p1) {
            this.spawnFloatingText(
              this.p1.position,
              `⏳ HỒI CHIÊU LUÂN PHIÊN (${Math.ceil(this.localRelaySwapCooldownSec)}s)`,
              '#f59e0b',
              1.0
            );
          }
          return;
        }
        this.localRelayPendingReqs = [
          {
            requesterUid: 'local_player',
            requesterSlot: 1,
            requesterName: 'Bạn',
            requesterFighterId: playerHero.spec.id,
            expiresAtMs: Date.now() + 6_000,
          },
        ];
        this.localRelayBotAcceptTimer = 0.4;
        this.showBanner(
          '⚡ ĐÃ GỬI YÊU CẦU VÀO SÂN!',
          `${this.p1.spec.name.toUpperCase()} BOT ĐANG CHẤP NHẬN (0.4s)...`,
          '#38bdf8'
        );
        this.emitHudImmediate();
      }
      return;
    }

    if (
      this.onlineMode === 'RANKED_1V1' ||
      this.localRelayBotMode === 'solo_3v3_bot'
    ) {
      this.tryTagSwitch(1, requestIndex === 1 ? 2 : 1);
    }
  }

  public declineRelayTagRequest(requestIndex?: 0 | 1): void {
    if (this.phase !== 'playing') return;
    if (
      this.onlineMode === 'RANKED_1V1_TEAM_RELAY' &&
      this.isLocalRelayActive()
    ) {
      const rawList =
        this.onlineRelayState?.pendingTagRequestsByTeam?.[this.onlineLocalTeam] ??
        (this.onlineRelayState?.pendingTagByTeam[this.onlineLocalTeam]
          ? [this.onlineRelayState.pendingTagByTeam[this.onlineLocalTeam]!]
          : []);
      const targetReq =
        requestIndex !== undefined ? rawList[requestIndex] : undefined;
      if (rawList.length > 0) {
        this.onRelayAction?.({
          type: 'relay_tag_decline',
          ...(targetReq ? { requesterUid: targetReq.requesterUid } : {}),
          ...(requestIndex !== undefined ? { requestIndex } : {}),
        });
      }
      return;
    }
    if (this.localRelayBotMode === 'team_relay_bot' && this.localRelayPendingReqs.length > 0) {
      if (requestIndex === 0 || requestIndex === 1) {
        this.localRelayPendingReqs.splice(requestIndex, 1);
      } else {
        this.localRelayPendingReqs = [];
      }
      if (this.localRelayPendingReqs.length === 0) {
        this.localRelayBotAcceptTimer = 0;
      }
      this.emitHudImmediate();
    }
  }

  private buildRelayDuelHud(): RelayBattleHudState | null {
    const isOnlineRelay =
      this.onlineMode === 'RANKED_1V1' ||
      this.onlineMode === 'RANKED_1V1_TEAM_RELAY';
    const isOfflineRelay = this.localRelayBotMode !== 'none';
    if (!isOnlineRelay && !isOfflineRelay) return null;

    if (isOnlineRelay) {
      const relay = this.onlineRelayState;
      const myTeam = this.onlineLocalTeam;
      const enemyTeam: 1 | 2 = myTeam === 1 ? 2 : 1;
      const localIsActive = this.isLocalRelayActive();

      if (relay) {
        const myMembers = relay.members
          .filter((m) => m.team === myTeam)
          .sort((a, b) => a.slot - b.slot);
        const enemyMembers = relay.members
          .filter((m) => m.team === enemyTeam)
          .sort((a, b) => a.slot - b.slot);
        const myMap = new Map<MatchSlot, Fighter>();
        const enemyMap = new Map<MatchSlot, Fighter>();
        for (let i = 0; i < Math.min(this.p1Squad.length, myMembers.length); i++) {
          myMap.set(myMembers[i].slot, this.p1Squad[i]);
        }
        for (let i = 0; i < Math.min(this.p2Squad.length, enemyMembers.length); i++) {
          enemyMap.set(enemyMembers[i].slot, this.p2Squad[i]);
        }

        const liveMembers: RelayTeamMemberNetState[] = relay.members.map((m) => {
          const f = m.team === myTeam ? myMap.get(m.slot) : enemyMap.get(m.slot);
          if (!f) return { ...m };
          return {
            ...m,
            hp: Math.max(0, Math.round(f.hp)),
            maxHp: Math.max(1, Math.round(f.maxHp)),
            rage: Math.round(f.rage),
            alive: m.alive && f.hp > 0 && f.state !== 'ko',
          };
        });

        const localSlot: MatchSlot =
          relay.mode === 'RANKED_1V1'
            ? myTeam === 1
              ? relay.team1ActiveSlot
              : relay.team2ActiveSlot
            : this.onlineLocalSlot;
        const localAlive =
          relay.mode === 'RANKED_1V1'
            ? this.p1Squad.some((f) => f.hp > 0 && f.state !== 'ko')
            : (this.p1Squad[this.onlineRelayLocalIdx]?.hp ?? 0) > 0 &&
              this.p1Squad[this.onlineRelayLocalIdx]?.state !== 'ko';

        const hud: RelayBattleHudState & { active: boolean } = {
          active: true,
          mode: relay.mode,
          team1ActiveSlot: relay.team1ActiveSlot,
          team2ActiveSlot: relay.team2ActiveSlot,
          members: liveMembers,
          pendingTagByTeam: {
            1: relay.pendingTagByTeam[1],
            2: relay.pendingTagByTeam[2],
          },
          pendingTagRequestsByTeam: {
            1: [
              ...(relay.pendingTagRequestsByTeam?.[1] ??
                (relay.pendingTagByTeam[1] ? [relay.pendingTagByTeam[1]] : [])),
            ],
            2: [
              ...(relay.pendingTagRequestsByTeam?.[2] ??
                (relay.pendingTagByTeam[2] ? [relay.pendingTagByTeam[2]] : [])),
            ],
          },
          swapCooldownSecByTeam: {
            1: relay.swapCooldownSecByTeam[1],
            2: relay.swapCooldownSecByTeam[2],
          },
          lastSwapNotice: relay.lastSwapNotice ?? null,
          localUid: this.onlineLocalUid,
          localTeam: this.onlineLocalTeam,
          localSlot,
          localIsActive,
          localAlive,
          isBotMatch: this.onlineRelayBotMatch,
        };
        return hud;
      }

      const fallbackMembers: RelayTeamMemberNetState[] = [];
      for (let i = 0; i < this.p1Squad.length; i++) {
        const f = this.p1Squad[i];
        fallbackMembers.push({
          uid: this.onlineLocalUid || 'local',
          slot: ((myTeam === 1 ? 1 : 4) + i) as MatchSlot,
          team: myTeam,
          username: f.spec.name,
          fighterId: f.spec.id,
          skinId: f.equippedSkinId || 'skin_default',
          hp: Math.max(0, Math.round(f.hp)),
          maxHp: Math.max(1, Math.round(f.maxHp)),
          rage: Math.round(f.rage),
          alive: f.hp > 0 && f.state !== 'ko',
          isBot: false,
        });
      }
      for (let i = 0; i < this.p2Squad.length; i++) {
        const f = this.p2Squad[i];
        fallbackMembers.push({
          uid: `opp_${i}`,
          slot: ((enemyTeam === 1 ? 1 : 4) + i) as MatchSlot,
          team: enemyTeam,
          username: f.spec.name,
          fighterId: f.spec.id,
          skinId: f.equippedSkinId || 'skin_default',
          hp: Math.max(0, Math.round(f.hp)),
          maxHp: Math.max(1, Math.round(f.maxHp)),
          rage: Math.round(f.rage),
          alive: f.hp > 0 && f.state !== 'ko',
          isBot: !this.isOnlineHumanOpponent,
        });
      }
      const hud: RelayBattleHudState & { active: boolean } = {
        active: true,
        mode:
          this.onlineMode === 'RANKED_1V1_TEAM_RELAY'
            ? 'RANKED_1V1_TEAM_RELAY'
            : 'RANKED_1V1',
        team1ActiveSlot: ((myTeam === 1 ? this.p1ActiveIdx : this.p2ActiveIdx) + 1) as MatchSlot,
        team2ActiveSlot: ((enemyTeam === 2 ? this.p2ActiveIdx : this.p1ActiveIdx) + 4) as MatchSlot,
        members: fallbackMembers,
        pendingTagByTeam: { 1: null, 2: null },
        swapCooldownSecByTeam: {
          1: Math.ceil(this.p1SwitchCd),
          2: Math.ceil(this.p2SwitchCd),
        },
        lastSwapNotice: null,
        localUid: this.onlineLocalUid,
        localTeam: myTeam,
        localSlot: this.onlineLocalSlot,
        localIsActive,
        localAlive: this.p1Squad.some((f) => f.hp > 0 && f.state !== 'ko'),
        isBotMatch: this.onlineRelayBotMatch,
      };
      return hud;
    }

    // Offline Bot Mode (solo_3v3_bot or team_relay_bot)
    const isTeamRelayBot = this.localRelayBotMode === 'team_relay_bot';
    if (this.localRelayMembers.length !== 6) {
      this.initLocalRelayMembers(isTeamRelayBot);
    }
    const members: RelayTeamMemberNetState[] = this.localRelayMembers.map((m, idx) => {
      const f = m.team === 1 ? this.p1Squad[idx] : this.p2Squad[idx - 3];
      if (!f) return { ...m };
      return {
        ...m,
        hp: Math.max(0, Math.round(f.hp)),
        maxHp: Math.max(1, Math.round(f.maxHp)),
        rage: Math.round(f.rage),
        alive: f.hp > 0 && f.state !== 'ko',
      };
    });
    const localIsActive = this.isLocalRelayActive();
    const localAlive = isTeamRelayBot
      ? (this.p1Squad[0]?.hp ?? 0) > 0 && this.p1Squad[0]?.state !== 'ko'
      : this.p1Squad.some((f) => f.hp > 0 && f.state !== 'ko');

    const hud: RelayBattleHudState & { active: boolean } = {
      active: true,
      mode: isTeamRelayBot ? 'RANKED_1V1_TEAM_RELAY' : 'RANKED_1V1',
      team1ActiveSlot: (1 + this.p1ActiveIdx) as MatchSlot,
      team2ActiveSlot: (4 + this.p2ActiveIdx) as MatchSlot,
      members,
      pendingTagByTeam: {
        1: this.localRelayPendingReqs[0] ?? null,
        2: null,
      },
      pendingTagRequestsByTeam: {
        1: [...this.localRelayPendingReqs],
        2: [],
      },
      swapCooldownSecByTeam: {
        1: Math.ceil(isTeamRelayBot ? this.localRelaySwapCooldownSec : this.p1SwitchCd),
        2: Math.ceil(this.p2SwitchCd),
      },
      lastSwapNotice: null,
      localUid: 'local_player',
      localTeam: 1,
      localSlot: isTeamRelayBot ? 1 : ((1 + this.p1ActiveIdx) as MatchSlot),
      localIsActive,
      localAlive,
      isBotMatch: true,
    };
    return hud;
  }

  public setHasAdvancedObservationHaki(unlocked: boolean): void {
    this.hasAdvancedObservationHaki = Boolean(unlocked);
    this.emitHud();
  }

  /**
   * Instant server confirmation of this player's hit (`moba_hit_ack`). The hit VFX / sound / number were
   * already shown optimistically when the local strike connected; this only reconciles HP and arms the
   * dedupe window so the later snapshot HP drop does not replay the same hit.
   */
  public applyMobaHitAck(pkt: {
    targetKind?: string;
    targetId?: string;
    hpAfter?: number;
    maxHp?: number;
    killed?: boolean;
    feed?: MobaFeedLine[];
  }): void {
    if (pkt.feed) this.applyMobaFeed(pkt.feed);
    if (!this.mobaRiftActive || typeof pkt.targetId !== 'string') return;
    const hpAfter = typeof pkt.hpAfter === 'number' && Number.isFinite(pkt.hpAfter) ? Math.max(0, pkt.hpAfter) : null;
    if (hpAfter === null) return;
    if (pkt.targetKind === 'hero') {
      this.mobaLastLocalHeroHitMs = performance.now();
      const entry = this.mobaFighterMeta.get(pkt.targetId);
      if (entry && entry.fighter.hp > hpAfter) entry.fighter.hp = hpAfter;
      const mh = this.mobaHeroByUid.get(pkt.targetId);
      if (mh && mh.hp > hpAfter) mh.hp = hpAfter;
    } else if (pkt.targetKind === 'minion') {
      const id = Number(pkt.targetId);
      const m = this.mobaMinions.find((x) => x.id === id);
      if (m && m.hp > hpAfter) m.hp = hpAfter;
    } else if (pkt.targetKind === 'monster') {
      const m = this.mobaMonsters.find((x) => x.id === pkt.targetId);
      if (m && m.hp > hpAfter) m.hp = hpAfter;
    }
  }

  /** The player's own damage and gold, exactly as the match counted them. */
  public applyMobaFeed(lines: readonly MobaFeedLine[]): void {
    if (!this.mobaRiftActive || !this.p1 || !this.hitNumbers) return;
    const me = this.p1.rig.root.position;
    const profile = this.p1.getFormSyncProfile();
    const royal = profile.conquerorLightning && ROYAL_HAKI.has(this.p1.spec.id);
    for (const line of lines) {
      if (isGoldLine(line)) {
        this.showMobaGold(line);
        continue;
      }
      let x = line.x, z = line.z, top = 1.9, weight = 1;
      if (line.on === 'hero') {
        const f = this.mobaFighterMeta.get(line.id)?.fighter;
        if (f?.rig.root.visible) {
          x = f.rig.root.position.x;
          z = f.rig.root.position.z;
        }
        top = Math.min(7, (f?.getRenderedWorldHeight() ?? 3) * 0.82);
      } else if (line.on === 'monster') {
        const kind = this.mobaMonsters.find((m) => m.id === line.id)?.kind;
        const boss = kind === 'kraken' || kind === 'sea_king';
        top = boss ? 6 : 3;
        weight = boss ? 1.08 : 0.94;
      } else if (line.on === 'tower') {
        top = 5;
      } else {
        weight = 0.82;
      }
      const attack = this.p1.activeAttack;
      if (attack && (attack.breath || attack.skillSpec?.type === 'black_mamba_sky_rain') && (line.f & HIT.skill)) {
        if (!attack.didHitEnemy && line.on !== 'tower') this.p1.armFollowUp(attack.skillSlot, 'hit');
        attack.didHitEnemy = true;
        if (attack.breath) this.p1.drawBlow(_mobaFxPos.set(x, (this.mobaArena?.sampleGroundY(x, z) ?? 0) + 1.25, z), attack.breath.yaw,
          attack.skillSlot === 'I_neutral' ? 2 : 0, true);
      }
      const side = this.sideOfBlow(me, { x, z });
      this.showHit({
        key: line.on + line.id,
        at: { x, y: (this.mobaArena?.sampleGroundY(x, z) ?? 0) + top, z },
        dmg: line.dmg,
        f: line.f,
        haki: royal && ((line.f & HIT.ult) !== 0 || ((line.f & HIT.skill) !== 0 && performance.now() < this.mobaHakiStrikeUntilMs)),
        accent: line.f & HIT.ult ? this.p1.getFormAccentHex() : undefined,
        side,
        weight,
      });
    }
  }

  /** The way of a blow as seen on the screen, -1 to the left, 1 to the right. */
  private sideOfBlow(from: { x: number; z: number }, to: { x: number; z: number }): number {
    _mobaFxPos.setFromMatrixColumn(this.cameraRig.camera.matrixWorld, 0);
    return THREE.MathUtils.clamp(((to.x - from.x) * _mobaFxPos.x + (to.z - from.z) * _mobaFxPos.z) / 2.5, -1, 1);
  }

  private showMobaGold(line: MobaFeedGold): void {
    const p1 = this.p1;
    const me = p1.rig.root.position;
    // A tower or a boss fell somewhere out of sight: the gold shows over the own hero.
    const away = Math.hypot(line.x - me.x, line.z - me.z) > 22;
    const at = away
      ? { x: me.x, y: me.y + p1.getRenderedWorldHeight() + 0.8, z: me.z }
      : { x: line.x, y: (this.mobaArena?.sampleGroundY(line.x, line.z) ?? 0) + (line.why === 'boss' ? 5 : line.why === 'tower' || line.why === 'nexus' ? 4.5 : line.why === 'hero' ? 3 : 1.7), z: line.z };
    const big = line.why === 'hero' || line.why === 'boss' || line.why === 'nexus';
    this.hitNumbers?.gold({
      at,
      gold: line.gold,
      why: line.why,
      coins: away || line.why === 'share' ? 0 : line.why === 'boss' ? 14 : big ? 11 : line.why === 'tower' ? 9 : line.why === 'minion' ? (line.gold > 60 ? 4 : 2) : 5,
    });
    if (line.why !== 'share') this.sound.playGold(big ? 2 : line.why === 'minion' ? 0 : 1);
  }

  /** Effects thin out in front of these fighters: both in a duel, your own hero and the nearest ones on the big map. */
  private watchFighters(): void {
    const seen = this.watched, me = this.p1?.rig.root.position;
    seen.length = 0;
    this.vfx.moves.fx.seen = seen;
    if (!me || this.phase !== 'playing') return;
    const add = (f: Fighter | null | undefined) => {
      if (!f?.rig.root.visible) return;
      const foot = f.rig.root.position, far = foot.distanceToSquared(me);
      let i = seen.length;
      while (i > 0 && seen[i - 1].foot.distanceToSquared(me) > far) i--;
      if (i >= MOST_SEEN) return;
      seen.splice(i, 0, { foot, height: Math.min(8, f.getRenderedWorldHeight()) });
      if (seen.length > MOST_SEEN) seen.length = MOST_SEEN;
    };
    if (this.mobaRiftActive) for (const { fighter } of this.mobaFighterMeta.values()) add(fighter);
    else { add(this.p1); add(this.p2); }
  }

  /** Damage numbers go over the finished picture, beside the heroes and never on them. */
  private drawHitNumbers(camera: THREE.Camera): void {
    const numbers = this.hitNumbers;
    if (!numbers) return;
    numbers.bodies.length = 0;
    if (numbers.active) {
      const bar = this.mobaRiftActive;
      const add = (f: Fighter | null | undefined) => {
        if (f?.rig.root.visible) numbers.bodies.push({ foot: f.rig.root.position, height: Math.min(8, f.getRenderedWorldHeight()), bar });
      };
      if (bar) for (const { fighter } of this.mobaFighterMeta.values()) add(fighter);
      else { add(this.p1); add(this.p2); }
    }
    numbers.draw(this.renderer, camera);
  }

  /** One damage number, unless the player switched them off. */
  private showHit(spec: HitSpec): void {
    if (this.damageNumbersEnabled && this.phase === 'playing') this.hitNumbers?.hit(spec);
  }

  /** Where coins fly to. */
  private heroChest(): THREE.Vector3 {
    return _heroChest.copy(this.p1.rig.root.position).setY(this.p1.rig.root.position.y + this.p1.getRenderedWorldHeight() * 0.55);
  }

  public applyMobaSnapshot(
    pkt: Extract<ServerWsPacket, { type: 'moba_snapshot' }>,
    localUid: string
  ): void {
    if (!this.mobaRiftActive || !this.isMobaRiftMode()) return;
    if (localUid) {
      this.mobaLocalUid = localUid;
    }
    this.mobaRoomCode = pkt.roomCode;
    const snapRecvMs = performance.now();
    const snapSampleTimeMs = mobaNet.onSnapshot(pkt.serverTimeMs, snapRecvMs);
    const snapRenderTimeMs = mobaNet.renderTimeMs(snapRecvMs);
    if (pkt.elapsedSec < this.mobaElapsedSec) this.lostEnemies = [];
    this.mobaElapsedSec = pkt.elapsedSec;
    this.mobaTeam1Kills = pkt.team1Kills;
    this.mobaTeam2Kills = pkt.team2Kills;
    this.mobaSurrender = pkt.surrender ?? null;
    this.mobaTowers = pkt.towers;
    this.mobaMonsters = pkt.monsters;
    if (pkt.bushes) {
      this.mobaArena?.syncReactiveBushes(pkt.bushes);
    }
    this.mobaStealthVisuals?.syncFromSnapshot(
      pkt.bushEvents,
      pkt.mirages,
      this.mobaLocalUid,
      () => {
        this.hitstopTimer = Math.max(this.hitstopTimer, 0.035);
        this.cameraRig?.addTrauma(0.18);
      }
    );
    const snapFxNowMs = performance.now();
    const ccLang = getAppLanguage() === 'en' ? 'en' : 'vi';
    for (let i = 0; i < pkt.monsters.length; i++) {
      const mon = pkt.monsters[i];
      const primaryMonCc = mon.alive && mon.cc && mon.cc.length > 0 ? mon.cc[0] : null;
      if (!primaryMonCc) {
        this.mobaMonsterCcKeys.delete(mon.id);
        continue;
      }
      if (this.mobaMonsterCcKeys.get(mon.id) !== primaryMonCc.k) {
        this.mobaMonsterCcKeys.set(mon.id, primaryMonCc.k);
        const gyMon = this.mobaArena?.sampleGroundY(mon.x, mon.z) ?? 0;
        const monCcColor =
          primaryMonCc.k === 'stun'
            ? '#fde047'
            : primaryMonCc.k === 'slow'
              ? '#38bdf8'
              : primaryMonCc.k === 'root'
                ? '#4ade80'
                : primaryMonCc.k === 'pull'
                  ? '#818cf8'
                  : primaryMonCc.k === 'airborne'
                    ? '#fb923c'
                    : '#fb7185';
        this.vfx.spawnCcRingBurst(_mobaFxPos.set(mon.x, gyMon + 0.8, mon.z), primaryMonCc.k);
        const headLift =
          mon.kind === 'kraken' || mon.kind === 'sea_king' ? 7.5 : 3.2;
        this.spawnFloatingText(
          _mobaFxPos.set(mon.x, gyMon + (mon.y ?? 0) + headLift, mon.z),
          formatCcLabel(primaryMonCc.k, ccLang),
          monCcColor,
          mon.kind === 'kraken' || mon.kind === 'sea_king' ? 1.25 : 1.02
        );
      }
    }

    if (pkt.fullSync) {
      this.mobaMinions = pkt.minions;
    } else {
      const removed = pkt.removedMinionIds ? new Set(pkt.removedMinionIds) : null;
      const byId = new Map<number, MobaMinionNetState>();
      for (let i = 0; i < this.mobaMinions.length; i++) {
        const m = this.mobaMinions[i];
        if (!removed || !removed.has(m.id)) {
          byId.set(m.id, m);
        }
      }
      for (let i = 0; i < pkt.minions.length; i++) {
        byId.set(pkt.minions[i].id, pkt.minions[i]);
      }
      this.mobaMinions = Array.from(byId.values());
    }
    if (snapFxNowMs - this.mobaMinionCcLastFxMs >= 260) {
      for (let i = 0; i < this.mobaMinions.length; i++) {
        const min = this.mobaMinions[i];
        if (min.team === this.onlineLocalTeam || min.hp <= 0 || !min.cc || min.cc.length === 0) {
          continue;
        }
        const pk = min.cc[0].k;
        if (
          pk === 'stun' ||
          pk === 'knockback' ||
          pk === 'airborne' ||
          pk === 'pull' ||
          pk === 'root'
        ) {
          this.mobaMinionCcLastFxMs = snapFxNowMs;
          const gyMin = this.mobaArena?.sampleGroundY(min.x, min.z) ?? 0;
          this.vfx.spawnCcRingBurst(_mobaFxPos.set(min.x, gyMin + 0.5, min.z), pk);
          this.spawnFloatingText(
            _mobaFxPos.set(min.x, gyMin + (min.y ?? 0) + 2.1, min.z),
            formatCcLabel(pk, ccLang),
            pk === 'stun' ? '#fde047' : pk === 'airborne' ? '#fb923c' : '#fb7185',
            0.88
          );
          break;
        }
      }
    }

    const prevHeroes = this.mobaHeroes;
    // Capture only the last visible sample. Hidden packets carry placeholder coordinates.
    const missing: typeof this.lostEnemies = [];
    for (const h of pkt.heroes) {
      if (!h.alive || h.team === this.onlineLocalTeam || h.visibleToViewer !== false) continue;
      const prev = this.mobaHeroByUid.get(h.uid);
      if (prev?.alive && prev.visibleToViewer === true) {
        missing.push({ uid: h.uid, x: prev.x, z: prev.z, untilSec: pkt.elapsedSec + 4 });
      } else {
        const mark = this.lostEnemies.find(m => m.uid === h.uid);
        if (mark && mark.untilSec > pkt.elapsedSec) missing.push(mark);
      }
    }
    this.lostEnemies = missing;
    this.mobaHeroes = pkt.heroes;
    this.adoptServerFollowUp();
    this.mobaHeroByUid.clear();
    for (let i = 0; i < pkt.heroes.length; i++) {
      this.mobaHeroByUid.set(pkt.heroes[i].uid, pkt.heroes[i]);
    }
    const activeLocalUid = this.mobaLocalUid || localUid;
    const actionNowMs = performance.now();

    for (let i = 0; i < pkt.heroes.length; i++) {
      const mh = pkt.heroes[i];
      const entry = this.mobaFighterMeta.get(mh.uid);
      if (!entry) continue;
      const f = entry.fighter;
      const isLocal = mh.uid === activeLocalUid;
      const isEnemy = mh.team !== this.onlineLocalTeam;

      const jumped=this.syncStep(f,mh);
      if(jumped && isLocal){
        f.standAt(mh.x,mh.z);
        this.cancelUltimateAim();
      }
      if(isLocal && mh.ultimateCooldownSec!==undefined) f.cooldowns.O_ult=mh.ultimateCooldownSec;
      f.maxHp = Math.max(1, mh.maxHp);
      f.hp = mh.alive ? Math.max(0, mh.hp) : 0;
      f.trailHp = Math.max(f.hp, f.trailHp);
      f.skillEnergy = Math.min(f.maxSkillEnergy, mh.energy);

      if (!entry.prevAlive && mh.alive) {
        if (isLocal) this.mobaAimDir.valid = false;
        const gy = this.mobaArena?.sampleGroundY(mh.x, mh.z) ?? mh.y;
        f.position.set(mh.x, 0, mh.z);
        f.facingYaw = mh.facingYaw;
        f.state = 'idle';
        f.stateTimer = 0;
        f.activeAttack = null;
        f.velocity.set(0, 0, 0);
        f.invulnTimer = 0.85;
        f.rig.root.position.set(mh.x, gy, mh.z);
        f.rig.root.rotation.y = mh.facingYaw;
        entry.prevPos.set(mh.x, gy, mh.z);
        entry.targetPos.set(mh.x, gy, mh.z);
        entry.interpTimer = 0.1;
        entry.track.reset();
        entry.lastRemoteState = 'idle';
        this.vfx.spawnMobaRespawnRing(
          _mobaFxPos.set(mh.x, gy, mh.z),
          mh.team === 1 ? 0x38bdf8 : 0xf43f5e
        );
      } else if (entry.prevAlive && !mh.alive) {
        f.state = 'ko';
        f.activeAttack = null;
        f.velocity.set(0, 0, 0);
        entry.lastRemoteState = 'ko';
        // Defeat effect: keep the body on screen in its KO pose for a moment with a burst + banner.
        entry.deathFxUntil = this.elapsed + 1.7;
        const dgy = this.mobaArena?.sampleGroundY(mh.x, mh.z) ?? mh.y;
        const dColor = mh.team === 1 ? 0x38bdf8 : 0xf43f5e;
        _mobaFxPos.set(mh.x, dgy + 0.3, mh.z);
        this.vfx.spawnShockwave(_mobaFxPos, dColor, 0.8, 9.5, 0.55);
        this.vfx.spawnShockwave(_mobaFxPos, 0xffffff, 0.4, 5.5, 0.35);
        this.markBlowOnScreen(_mobaFxPos, 0.07);
        _mobaFxPos.set(mh.x, dgy + 2.6, mh.z);
        this.spawnFloatingText(_mobaFxPos, isLocal ? 'BẠN BỊ HẠ!' : 'ĐÃ HẠ GỤC!', '#fca5a5', 1.35);
      }
      entry.prevAlive = mh.alive;

      // The local player's own hero is NEVER hidden from its owner: while dead it stays on screen
      // in its KO pose (respawn countdown in the HUD) instead of vanishing the instant it dies.
      const visibleToViewer =
        isLocal ||
        ((mh.alive || this.elapsed < entry.deathFxUntil) &&
          (!isEnemy || mh.visibleToViewer !== false));
      this.applyMobaProgression(
        mh,
        prevHeroes.find((h) => h.uid === mh.uid),
        f,
        isLocal,
        visibleToViewer
      );
      if (entry.prevInBush !== mh.inBush && visibleToViewer) {
        this.vfx.spawnBushLeafRustle(_mobaFxPos.set(mh.x, 0.5, mh.z));
      }
      entry.prevInBush = mh.inBush;

      // Visible hero-vs-hero / boss / tower clashes get the full 1v1 sakuga impact treatment
      const prevHeroState = prevHeroes.find((h) => h.uid === mh.uid);
      if(prevHeroState?.alive && mh.alive && visibleToViewer) {
        if(mh.passive?.active && !prevHeroState.passive?.active){
          const talent=passives[mh.fighterId];
          const color=mh.passive.phased?0x55f2ff:talent[0]==='debt'?0xd18bff:0xffbd49;
          _mobaFxPos.set(mh.x,(this.mobaArena?.sampleGroundY(mh.x,mh.z)??0)+.18,mh.z);
          this.vfx.spawnShockwave(_mobaFxPos,color,.5,4,.32);
          this.spawnFloatingText(_mobaFxPos,talent[getAppLanguage()==='en'?4:3],'#'+color.toString(16),1.05);
        }
        const hp=Math.round(mh.hp-prevHeroState.hp);
        const shield=Math.round((mh.shieldHp??0)-(prevHeroState.shieldHp??0));
        if(hp>=35 || shield>=35) {
          _mobaFxPos.set(mh.x,(this.mobaArena?.sampleGroundY(mh.x,mh.z)??0)+(mh.y??0)+.2,mh.z);
          this.vfx.spawnShockwave(_mobaFxPos,shield>=35?0x64dfff:0x52ffa7,.4,3.1,.38);
          // Someone else's small heals only add noise to a fight.
          const gained=shield>=35?shield:hp;
          if(isLocal || gained>=mh.maxHp*.08) this.showHit({key:'hp'+mh.uid,at:{x:mh.x,y:_mobaFxPos.y+2.6,z:mh.z},
            dmg:gained,f:0,kind:shield>=35?'ward':'heal',weight:isLocal?1:.74});
        }
      }
      if (
        prevHeroState &&
        prevHeroState.alive &&
        mh.alive &&
        visibleToViewer &&
        prevHeroState.hp - mh.hp >= 18 &&
        actionNowMs - (this.mobaHitFxLastMs.get(mh.uid) ?? 0) >= 140
      ) {
        this.mobaHitFxLastMs.set(mh.uid, actionNowMs);
        const hpDrop = Math.round(prevHeroState.hp - mh.hp);
        const gyHit = this.mobaArena?.sampleGroundY(mh.x, mh.z) ?? 0;
        _mobaFxPos.set(mh.x, gyHit + Math.max(0, mh.y ?? 0) + 1.4, mh.z);
        let attackerEntry: MobaRiftPlayerEntry | null = null;
        let bestAtkDistSq = 16 * 16;
        for (let j = 0; j < pkt.heroes.length; j++) {
          const cand = pkt.heroes[j];
          if (cand.team === mh.team || !cand.alive) continue;
          const candEntry = this.mobaFighterMeta.get(cand.uid);
          if (!candEntry || !candEntry.fighter.rig.root.visible) continue;
          const dSq = (cand.x - mh.x) ** 2 + (cand.z - mh.z) ** 2;
          if (dSq < bestAtkDistSq) {
            bestAtkDistSq = dSq;
            attackerEntry = candEntry;
          }
        }
        const skipLocalDup =
          attackerEntry?.uid === activeLocalUid &&
          performance.now() - this.mobaLastLocalHeroHitMs < 420;
        if (skipLocalDup) {
          f.triggerHitFlash(0, 0, 0); // the blow itself was already felt when it landed here
        } else if (attackerEntry) {
          this.triggerMobaSakugaHitFx({
            attacker: attackerEntry.fighter,
            hitPos: _mobaFxPos,
            yaw: Math.atan2(mh.x - attackerEntry.fighter.position.x, mh.z - attackerEntry.fighter.position.z),
            damage: hpDrop,
            tier: hpDrop >= 260 ? 'ultimate' : hpDrop >= 120 ? 'skill' : hpDrop >= 65 ? 'heavy' : 'light',
            targetKind: 'hero',
            defenderFighter: f,
            skillType: attackerEntry.lastRemoteState,
            isLocalAttacker: false,
            isLocalDefender: isLocal,
          });
        } else {
          // Hit by a boss / tower / minion: weighty generic impact
          f.triggerHitFlash(0, 0, hpDrop >= 120 ? 0.7 : hpDrop >= 60 ? 0.45 : 0.25);
          this.vfx.spawnHitBurst(_mobaFxPos, hpDrop >= 90, 0xf97316, false);
          this.vfx.spawnShockwave(_mobaFxPos, 0xfb7185, 0.5, 3.4, 0.22, 0);
          if (isLocal) {
            this.sound.playPunchHeavy();
            this.cameraRig.addTrauma(hpDrop >= 120 ? 0.3 : 0.14);
          }
        }
      }

      // Authoritative 3v3 Crowd Control VFX, floating text & airborne lift
      const activeCcs = mh.cc;
      this.syncHeroThrow(f, entry, mh, isLocal, visibleToViewer);
      f.syncStun(mh.alive && visibleToViewer ? (activeCcs?.find(c=>c.k==='stun')?.t??0)/1000 : 0);
      if (isLocal) {
        // Taunted: the server walks the hero and strikes for it.
        const lured=activeCcs?.find(c=>c.k==='taunt')?.t??0;
        f.silenceSec=Math.max(lured,activeCcs?.find(c=>c.k==='silence')?.t??0)/1000;
        f.rootSec=Math.max(lured,activeCcs?.find(c=>c.k==='root')?.t??0)/1000;
        if (lured && mh.alive) {
          this.cancelUltimateAim();
          this.p1Buffer.clear();
          f.facingYaw=mh.facingYaw;
        }
        if (mh.alive) this.syncAimedUltimate(f,mh,true,false);
        const stun=activeCcs?.find(c=>c.k==='stun');
        if (stun && mh.alive && !f.activeAttack?.superArmor) {
          this.cancelUltimateAim();
          this.p1Buffer.clear();
          f.activeAttack=null;
          f.state='knockdown';
          f.stateTimer=stun.t/1000;
          f.position.y=0;
          f.velocity.set(0,0,0);
        } else if(!stun && mh.alive && prevHeroState?.cc?.some(c=>c.k==='stun') &&
          f.state==='knockdown' && !activeCcs?.some(c=>c.k==='airborne'||c.k==='knockback'||c.k==='pull')){
          f.state='idle';
          f.stateTimer=0;
        }
      }
      if (activeCcs && activeCcs.length > 0 && visibleToViewer && mh.alive) {
        const primaryCc = activeCcs.find(c=>c.k==='stun') ?? activeCcs[0];
        const ccKey = `${primaryCc.k}`;
        if (ccKey !== entry.lastCcKey) {
          entry.lastCcKey = ccKey;
          const gyCc = this.mobaArena?.sampleGroundY(mh.x, mh.z) ?? 0;
          _mobaFxPos.set(mh.x, gyCc + 0.5, mh.z);
          this.vfx.spawnCcRingBurst(_mobaFxPos, primaryCc.k);
          const lang = getAppLanguage() === 'en' ? 'en' : 'vi';
          const ccColor =
            primaryCc.k === 'stun'
              ? '#fde047'
              : primaryCc.k === 'slow'
                ? '#38bdf8'
                : primaryCc.k === 'root'
                  ? '#4ade80'
                  : primaryCc.k === 'silence'
                    ? '#d8b4fe'
                    : primaryCc.k === 'taunt'
                      ? '#ff4d4d'
                    : primaryCc.k === 'pull'
                      ? '#818cf8'
                      : primaryCc.k === 'airborne'
                        ? '#fb923c'
                        : '#fb7185';
          this.spawnFloatingText(
            _mobaFxPos.set(mh.x, gyCc + f.getRenderedWorldHeight() + (primaryCc.k==='stun'?3.8:1.5), mh.z),
            formatCcLabel(primaryCc.k, lang),
            ccColor,
            isLocal ? 1.24 : 1.08
          );
          if (isLocal && (primaryCc.k === 'knockback' || primaryCc.k === 'stun' || primaryCc.k === 'airborne')) {
            this.cameraRig.addTrauma(0.26);
          }
        }
      } else {
        entry.lastCcKey = '';
      }

      if (isLocal) {
        this.p1RespawnTimer = mh.alive ? 0 : mh.respawnSec;
        this.watchHeroMood(mh.alive, mh.hp / Math.max(1, mh.maxHp));
        this.mobaArena?.setLocalStealthBush(
          mh.alive && mh.inBush ? mh.bushId : null,
          Boolean(mh.inBush && mh.revealedInBush)
        );
        if (mh.alive) {
          const dx = mh.x - f.position.x;
          const dz = mh.z - f.position.z;
          const hasDispCc = Boolean(
            activeCcs?.some(
              (c) => c.k === 'knockback' || c.k === 'pull' || c.k === 'stun' || c.k === 'root' || c.k === 'airborne' || c.k === 'taunt'
            )
          );
          // Own hero is client-authoritative for movement (applied locally, never waits on the server).
          // Soft reconcile: ignore the RTT-sized lag error, blend larger drift in, hard snap only when far.
          const sinceSnapSec = Math.max(0.016, Math.min(0.25, (snapRecvMs - this.mobaOwnLastSnapMs) / 1000));
          const ownSpeed =
            this.mobaOwnLastSnapMs > 0
              ? Math.hypot(f.position.x - this.mobaOwnLastSnapX, f.position.z - this.mobaOwnLastSnapZ) / sinceSnapSec
              : 0;
          this.mobaOwnLastSnapMs = snapRecvMs;
          this.mobaOwnLastSnapX = f.position.x;
          this.mobaOwnLastSnapZ = f.position.z;
          const rec = reconcileOwnPosition(
            {
              errX: dx,
              errZ: dz,
              localSpeed: ownSpeed,
              rttMs: mobaNet.rttMs ?? 0,
              dtSec: sinceSnapSec,
              displacementCc: hasDispCc,
            },
            this.mobaOwnReconcile
          );
          if (rec.snap) {
            const gy = this.mobaArena?.sampleGroundY(mh.x, mh.z) ?? 0;
            f.position.set(mh.x, Math.max(0, mh.y), mh.z);
            f.rig.root.position.set(mh.x, gy + Math.max(0, mh.y), mh.z);
          } else if (rec.dx !== 0 || rec.dz !== 0) {
            f.position.x += rec.dx;
            f.position.z += rec.dz;
            f.rig.root.position.x += rec.dx;
            f.rig.root.position.z += rec.dz;
          }
          if (!rec.snap && mh.y > 0.08 && hasDispCc && !f.inToss) {
            const gy = this.mobaArena?.sampleGroundY(f.position.x, f.position.z) ?? 0;
            f.position.y = mh.y;
            f.rig.root.position.y = gy + mh.y;
          }
        }
      } else if (visibleToViewer && mh.alive) {
        const gy = (this.mobaArena?.sampleGroundY(mh.x, mh.z) ?? 0) + Math.max(0, mh.y);
        const distSq =
          (mh.x - f.position.x) * (mh.x - f.position.x) +
          (mh.z - f.position.z) * (mh.z - f.position.z);
        if (distSq > 144 || jumped) {
          f.position.set(mh.x, 0, mh.z);
          f.facingYaw = mh.facingYaw;
          entry.prevPos.set(mh.x, gy, mh.z);
          entry.targetPos.set(mh.x, gy, mh.z);
          entry.prevYaw = mh.facingYaw;
          entry.targetYaw = mh.facingYaw;
          entry.interpTimer = 0.1;
          entry.track.reset(); // teleport / recall: never smear across the map
          entry.track.push(snapSampleTimeMs, mh.x, mh.z, mh.facingYaw, gy);
        } else {
          entry.prevPos.copy(f.rig.root.position);
          entry.targetPos.set(mh.x, gy, mh.z);
          entry.prevYaw = f.facingYaw;
          entry.targetYaw = mh.facingYaw;
          entry.interpTimer = 0;
          // A running hero's position only changes on ticks where one of its inputs (~28/s, not
          // in step with the 30 Hz tick) arrived; 10-25% of ticks repeat the old pose. Hold up to
          // 3 such repeats (pushSnapshot) so the hero doesn't stop-go; an idle hero's repeats
          // are real and pushed at once. Also restarts the history when coming out of fog.
          entry.track.pushSnapshot(
            snapSampleTimeMs,
            mh.x,
            mh.z,
            mh.facingYaw,
            gy,
            snapRenderTimeMs,
            mh.state === 'move' ? 3 : 0
          );
        }

        const clampedForm = Math.max(
          0,
          Math.min(f.spec.forms.length - 1, Math.trunc(mh.formIndex || 0))
        );
        const remoteSubMode = mh.subMode ?? f.subMode;
        if (clampedForm !== f.formIndex || remoteSubMode !== f.subMode) {
          if (clampedForm > 0) {
            f.haki = f.maxHaki;
          }
          f.setFormIndex(clampedForm, remoteSubMode);
          void this.loadMobaHeroAvatarWithRetry(entry, this.mobaMatchEpoch);
        }

        if (mh.ultimateAim) this.syncAimedUltimate(f,mh,false,isEnemy);
        if (mh.areaAim && f.activeAttack?.skillSpec?.type === 'black_mamba_sky_rain') {
          const { x, z } = mh.areaAim;
          f.activeAttack.remoteImpactPos?.set(x, this.mobaArena?.sampleGroundY(x, z) ?? 0, z);
        }
        const remoteState = mh.state || 'idle';
        const mouseSkill = mouseVisuals.get(remoteState);
        const isActionState =
          !!mouseSkill ||
          remoteState === 'attack' ||
          remoteState === 'skill' ||
          remoteState === 'ultimate' ||
          remoteState === 'ultimate_O' ||
          remoteState.startsWith('skill_');

        if (mh.ultimateAim || (f.activeAttack?.targeted && (remoteState==='skill_O_ult'||remoteState==='ultimate'))) {
          entry.lastRemoteState=remoteState;
          entry.lastRemoteActionAtMs=actionNowMs;
        } else if (isActionState) {
          // A skill keeps its state for as long as it runs: play it once. Only basic attacks repeat within one state.
          const shouldTriggerAction =
            remoteState !== entry.lastRemoteState ||
            (remoteState === 'attack' && actionNowMs - entry.lastRemoteActionAtMs > 550);
          if (shouldTriggerAction) {
            entry.lastRemoteState = remoteState;
            entry.lastRemoteActionAtMs = actionNowMs;
            f.facingYaw = mh.facingYaw;

            // Find nearest alive opponent/unit/monster for accurate bot skill targeting
            const inRemoteCone = (t: { x: number; z: number }) =>
              isInMobaCone(
                mh.x,
                mh.z,
                Math.sin(mh.facingYaw),
                Math.cos(mh.facingYaw),
                t.x,
                t.z,
                MOBA_AIM_ASSIST_HALF_ANGLE
              );
            let bestDistSq = 20 * 20;
            let foundTarget = false;
            for (let j = 0; j < pkt.heroes.length; j++) {
              const oppH = pkt.heroes[j];
              if (oppH.team === entry.team || !oppH.alive) continue;
              const dSq = (oppH.x - mh.x) ** 2 + (oppH.z - mh.z) ** 2;
              if (dSq < bestDistSq && inRemoteCone(oppH)) {
                bestDistSq = dSq;
                _mobaEnemyTargetVec.set(oppH.x, 0, oppH.z);
                foundTarget = true;
              }
            }
            if (!foundTarget) {
              bestDistSq = 14 * 14;
              for (let j = 0; j < this.mobaMinions.length; j++) {
                const min = this.mobaMinions[j];
                if (min.team === entry.team || min.hp <= 0) continue;
                const dSq = (min.x - mh.x) ** 2 + (min.z - mh.z) ** 2;
                if (dSq < bestDistSq && inRemoteCone(min)) {
                  bestDistSq = dSq;
                  _mobaEnemyTargetVec.set(min.x, 0, min.z);
                  foundTarget = true;
                }
              }
            }
            if (!foundTarget) {
              bestDistSq = 14 * 14;
              for (let j = 0; j < this.mobaMonsters.length; j++) {
                const mon = this.mobaMonsters[j];
                if (!mon.alive) continue;
                const dSq = (mon.x - mh.x) ** 2 + (mon.z - mh.z) ** 2;
                if (dSq < bestDistSq && inRemoteCone(mon)) {
                  bestDistSq = dSq;
                  _mobaEnemyTargetVec.set(mon.x, 0, mon.z);
                  foundTarget = true;
                }
              }
            }
            if (!foundTarget) {
              bestDistSq = 16 * 16;
              for (let j = 0; j < this.mobaTowers.length; j++) {
                const tw = this.mobaTowers[j];
                if (tw.team === entry.team || !tw.alive || !tw.vulnerable) continue;
                const dSq = (tw.x - mh.x) ** 2 + (tw.z - mh.z) ** 2;
                if (dSq < bestDistSq && inRemoteCone(tw)) {
                  bestDistSq = dSq;
                  _mobaEnemyTargetVec.set(tw.x, 0, tw.z);
                  foundTarget = true;
                }
              }
            }
            if (!foundTarget) {
              _mobaEnemyTargetVec.set(
                mh.x + Math.sin(mh.facingYaw) * 6,
                0,
                mh.z + Math.cos(mh.facingYaw) * 6
              );
            }

            const remoteAim = _mobaEnemyTargetVec.clone();
            // A piercing attack never swings toward the nearest lane minion on another client.
            if (breathSlot(mh.fighterId, clampedForm, remoteState.replace(/^skill_/, ''))) {
              remoteAim.set(mh.x + Math.sin(mh.facingYaw) * 10, 0, mh.z + Math.cos(mh.facingYaw) * 10);
            }
            if (mh.areaAim) remoteAim.set(mh.areaAim.x, 0, mh.areaAim.z);
            // A Q or an E goes where that hero looks. Drawn onto whoever stands nearby it would seem to hit those it misses.
            const fixed = !!mh.areaAim || !/^skill/.test(remoteState) || remoteState === 'skill_O_ult', look = { x: Math.sin(mh.facingYaw), z: Math.cos(mh.facingYaw) };
            f.reachCap = remoteState === 'skill_U' || remoteState === 'skill_I' ? BOT_REACH[remoteState] : Infinity;
            f.aimDirector = fixed ? () => remoteAim : (reach) => remoteAim.set(f.position.x + look.x * reach, 0, f.position.z + look.z * reach);

            if (mouseSkill) {
              if (visibleToViewer) {
                this.sound.withEmitter(f.position.x, f.position.z, () =>
                  f.previewCustomSkill(mouseSkill.id, this.vfx, this.projectiles, this.sound, remoteAim)
                );
              }
            } else if (remoteState === 'attack') {
              const nextMove = resolveNextComboMove(
                f.comboChain,
                'J',
                !f.isGrounded,
                false,
                false,
                false,
                f.equippedComboTechs
              );
              if (!f.startComboMove(nextMove, 'J', _mobaEnemyTargetVec)) {
                f.activeAttack = null;
                f.state = f.isGrounded ? 'idle' : 'jump';
                f.startComboMove('light_1', 'J', _mobaEnemyTargetVec);
              }
            } else {
              const validSlots: ReadonlyArray<SkillSlot> = [
                'U_neutral',
                'W_U',
                'S_U',
                'I_neutral',
                'W_I',
                'S_I',
                'O_ult',
              ];
              const suffix = remoteState.startsWith('skill_') ? remoteState.slice(6) : '';
              let skillSlot: SkillSlot;
              if ((validSlots as ReadonlyArray<string>).includes(suffix)) {
                skillSlot = suffix as SkillSlot;
              } else if (remoteState === 'skill_U' || remoteState === 'skill') {
                const cycle: readonly SkillSlot[] = ['U_neutral', 'W_U', 'S_U'];
                skillSlot = cycle[Math.abs(Math.trunc(actionNowMs / 500)) % cycle.length];
              } else if (remoteState === 'skill_I') {
                const cycle: readonly SkillSlot[] = ['I_neutral', 'W_I', 'S_I'];
                skillSlot = cycle[Math.abs(Math.trunc(actionNowMs / 500)) % cycle.length];
              } else {
                skillSlot = 'O_ult';
              }
              this.sound.withEmitter(f.position.x, f.position.z, () => {
                if (!f.startSkill(skillSlot, _mobaEnemyTargetVec, true, true)) {
                  f.activeAttack = null;
                  f.state = f.isGrounded ? 'idle' : 'jump';
                  f.startSkill(skillSlot, _mobaEnemyTargetVec, true, true);
                }
              }, skillSlot === 'O_ult');
            }
          }
        } else {
          entry.lastRemoteState = remoteState;
          if (
            !f.activeAttack &&
            f.state !== remoteState &&
            (remoteState === 'idle' ||
              remoteState === 'move' ||
              remoteState === 'dash' ||
              remoteState === 'attack' ||
              remoteState === 'skill' ||
              remoteState === 'ultimate' ||
              remoteState === 'guard')
          ) {
            f.state = remoteState;
          }
        }
      }

      f.setMobaVisibility(visibleToViewer);
      entry.hpBarSprite.visible = visibleToViewer;
      if (f.stealthTimer <= 0) {
        const revealed = Boolean(mh.revealedInBush);
        if (!isEnemy && mh.inBush) {
          f.setStealthOpacity(revealed ? 0.76 : 0.32, revealed ? 0xfbbf24 : 0x6ee7b7);
          (entry.hpBarSprite.material as THREE.SpriteMaterial).opacity = revealed ? 0.92 : 0.58;
        } else {
          f.setStealthOpacity(1.0);
          (entry.hpBarSprite.material as THREE.SpriteMaterial).opacity = 1.0;
        }
      }

      if (isLocal && this.localMobaDemoSim && this.p1) {
        this.localMobaDemoSim.syncHeroRage(this.mobaLocalUid, this.p1.rage);
      }

      const rel: 'self' | 'ally' | 'enemy' = isLocal ? 'self' : isEnemy ? 'enemy' : 'ally';
      const buffKey = (mh.buffs ?? [])
        .filter((b) => b.remainingSec > 0)
        .map((b) => b.id)
        .sort()
        .join(',');
      const rageVal =
        isLocal && this.p1
          ? Math.round(Math.max(mh.rage ?? 0, this.p1.rage))
          : Math.round(mh.rage ?? 0);
      const shieldVal = Math.round(mh.shieldHp ?? 0);
      const energyPct = Math.round(100 * THREE.MathUtils.clamp(mh.energy / Math.max(1, mh.maxEnergy), 0, 1));
      const stacks = mh.alive ? mh.passive?.stacks ?? 0 : 0;
      const capacity = stacks ? passives[mh.fighterId][1] : mh.alive
        ? ultimateSpec(mh.fighterId, mh.formIndex, f.subMode === 'snakeman').requiredPassiveStacks ?? 0 : 0;
      const charged = capacity > 0 && stacks >= capacity && !mh.passive?.cooldown;
      // Quantize the expiry line to four texture updates per second.
      const fuse = stacks ? Math.min(24, Math.ceil((mh.passive?.remaining ?? 0) * 4)) : 0;
      const resourceKey = (fuse << 16) | energyPct | (stacks << 7) | (capacity << 11) | (Number(charged) << 15);
      // The bar is 264 pixels wide and shows no number: healing a few points changes nothing to see.
      const hpDrawn = Math.round((mh.hp / Math.max(1, mh.maxHp)) * 264);
      if (
        entry.lastHpDrawn !== hpDrawn ||
        entry.lastMaxHpDrawn !== Math.round(mh.maxHp) ||
        entry.lastLevelDrawn !== mh.level ||
        entry.lastAliveDrawn !== mh.alive ||
        entry.lastTeamRelation !== rel ||
        entry.lastBuffKeyDrawn !== buffKey ||
        entry.lastResourceKey !== resourceKey ||
        entry.lastRageDrawn !== rageVal ||
        entry.lastShieldDrawn !== shieldVal
      ) {
        entry.lastHpDrawn = hpDrawn;
        entry.lastMaxHpDrawn = Math.round(mh.maxHp);
        entry.lastLevelDrawn = mh.level;
        entry.lastAliveDrawn = mh.alive;
        entry.lastTeamRelation = rel;
        entry.lastBuffKeyDrawn = buffKey;
        entry.lastResourceKey = resourceKey;
        entry.lastRageDrawn = rageVal;
        entry.lastShieldDrawn = shieldVal;
        this.drawMobaOverheadBarCanvas(
          entry.hpCtx,
          entry.hpTex,
          mh.username || entry.username,
          mh.hp,
          mh.maxHp,
          mh.level,
          rel,
          mh.buffs,
          rageVal,
          mh.maxRage ?? 300,
          shieldVal, energyPct, stacks, capacity, charged, fuse
        );
      }
    }

    // Check if Nexus destroyed -> transition cleanly to match end banner
    const deadNexus = pkt.towers.find((t) => t.tier === 'nexus' && !t.alive);
    if (deadNexus && this.roundTransitionTimer <= 0 && this.phase === 'playing') {
      const localWon = deadNexus.team !== this.onlineLocalTeam;
      this.winnerSlot = localWon ? 1 : 2;
      this.showBanner(
        localWon ? 'CHIẾN THẮNG GRAND LINE RIFT!' : 'NHÀ CHÍNH ĐÃ SỤP ĐỔ!',
        localWon ? 'ĐỘI BẠN ĐÃ PHÁ HỦY NHÀ CHÍNH ĐỊCH!' : 'CHIẾN THẮNG THUỘC VỀ ĐỐI THỦ',
        localWon ? '#22c55e' : '#ef4444'
      );
      this.roundTransitionTimer = 2.5;
    }
  }

  private isFightingRiverBoss(): boolean {
    const me = this.p1?.position;
    if (!me) return false;
    for (const m of this.mobaMonsters) {
      if ((m.kind === 'kraken' || m.kind === 'sea_king') && m.alive && m.inCombat && Math.hypot(m.x - me.x, m.z - me.z) < 17) return true;
    }
    return false;
  }

  /** "Airborne" from the server: the hero is thrown up, turns over and lands; a boss throw lifts it on a column of water. */
  private syncHeroThrow(f: Fighter, entry: { airMs?: number }, mh: MobaHeroNetState, isLocal: boolean, seen: boolean): void {
    const air = mh.alive && seen ? mh.cc?.find((c) => c.k === 'airborne') : undefined;
    const before = entry.airMs ?? 0;
    entry.airMs = air?.t ?? 0;
    // A second throw before the first one has ended shows as more time left than before.
    if (!air || air.t < 90 || (before > 0 && air.t < before + 120)) return;
    const sec = air.t / 1000;
    const lift = (air.m ?? 23) / 10;
    f.throwUp(sec, lift);
    if (isLocal) {
      this.cancelUltimateAim();
      this.p1Buffer.clear();
      f.activeAttack = null;
      f.state = 'hitstun';
      f.stateTimer = sec;
    }
    this.mobaUnits?.carryHero(mh.x, this.mobaArena?.sampleGroundY(mh.x, mh.z) ?? 0, mh.z, lift, sec);
  }

  /** Jungle camps attack often: a grunt and a thud, no words. */
  private playCampCue(cue: 'warn' | 'land', net: BossMoveNet, spec: BossMoveSpec, me: THREE.Vector3): void {
    const [x, z] = net.zones[0];
    const away = Math.hypot(x - me.x, z - me.z);
    if (away > 22) return;
    if (cue === 'warn') {
      this.sound.playBossRoar(spec.boss === 'red_buff' || spec.boss === 'giant_crab', x, z, true);
      return;
    }
    this.sound.playCampSlam(x, z);
    const y = this.mobaArena?.sampleGroundY(x, z) ?? 0;
    this.vfx.spawnShockwave(_mobaFxPos.set(x, y + 0.14, z), spec.color, spec.radius * 0.5, spec.radius * 2.2, 0.36);
    _mobaFxPos.y += 0.7;
    this.vfx.spawnDirectionalSparks(_mobaFxPos, 10, spec.color, 0.9);
    this.cameraRig.addTrauma(away < spec.radius + 0.3 ? 0.3 : THREE.MathUtils.clamp(0.2 - away * 0.01, 0, 0.14));
  }

  /** Lightning around an evolved boss: blue bolts out of the sky for the storm dragon, dark red haki for the last kraken. */
  private strikeAroundBoss(kraken: boolean, stage: number, x: number, z: number, reach: number, bolts: number): void {
    if (stage < 2) return;
    const y = this.mobaArena?.sampleGroundY(x, z) ?? 0;
    if (kraken) {
      if (stage === 3) this.vfx.spawnHakiLightningBurst(_mobaFxPos.set(x, y + 2.4, z), 5, 0xef4444);
      return;
    }
    for (let i = 0; i < bolts; i++) {
      const a = (i / bolts) * Math.PI * 2 + Math.random();
      const r = reach * (0.45 + 0.5 * Math.random());
      const to = new THREE.Vector3(x + Math.sin(a) * r, y + 0.1, z + Math.cos(a) * r);
      const from = to.clone().add(new THREE.Vector3((Math.random() - 0.5) * 5, 13, (Math.random() - 0.5) * 5));
      this.vfx.spawnSimplexLightningBolt(from, to, { colorHex: 0x6f9dff, coreHex: 0xf2f7ff, width: 0.24, displacement: 1.1, duration: 0.3, segments: 14, branches: 2 });
    }
  }

  /** A river boss rises in its next form. */
  private showBossEvolve(kind: BossKind, stage: number, x: number, z: number): void {
    const me = this.p1?.position;
    const away = me ? Math.hypot(x - me.x, z - me.z) : 99;
    if (away > 40) return;
    this.sound.playBossWave(x, z);
    const y = this.mobaArena?.sampleGroundY(x, z) ?? 0;
    const color = kind === 'sea_king' ? 0x6f9dff : stage === 3 ? 0xff7a2e : 0x2dffd0;
    this.vfx.spawnShockwave(_mobaFxPos.set(x, y + 0.2, z), color, 3, 24, 0.8);
    this.strikeAroundBoss(kind === 'kraken', stage, x, z, 9, 5);
    this.cameraRig.addTrauma(THREE.MathUtils.clamp(0.6 - away * 0.014, 0.1, 0.55));
  }

  /** Sound, words and shake for an announced attack of a river boss. */
  private playBossCue(cue: 'warn' | 'land', net: BossMoveNet, spec: BossMoveSpec): void {
    const boss = this.mobaMonsters.find((m) => m.id === net.monsterId);
    const me = this.p1?.position;
    if (!boss || !me) return;
    if (spec.camp) {
      this.playCampCue(cue, net, spec, me);
      return;
    }
    const away = Math.hypot(boss.x - me.x, boss.z - me.z);
    if (away > 34) return;
    const zones = net.zones.map(([x, z]) => ({ x, z }));
    const inside = insideBossMove(spec, zones, net.yaw, me.x, me.z, 0.3);
    const en = getAppLanguage() === 'en';
    if (cue === 'warn') {
      this.sound.playBossRoar(spec.boss === 'kraken', boss.x, boss.z);
      if (inside) {
        _mobaFxPos.set(me.x, (this.mobaArena?.sampleGroundY(me.x, me.z) ?? 0) + 3.1, me.z);
        this.spawnFloatingText(_mobaFxPos, spec.jumpable ? (en ? 'GET OUT OR JUMP!' : 'NÉ RA HOẶC NHẢY!') : en ? 'GET OUT!' : 'NÉ RA!', '#ffd84a', 1.2);
      }
      return;
    }
    this.sound.playBossWave(boss.x, boss.z);
    for (const { x, z } of zones) {
      const y = this.mobaArena?.sampleGroundY(x, z) ?? 0;
      const wide = spec.shape === 'line' ? 2.6 : spec.radius;
      this.vfx.spawnShockwave(_mobaFxPos.set(x, y + 0.12, z), spec.color, wide * 0.5, wide * 2.3, 0.42);
      _mobaFxPos.y += 0.8;
      this.vfx.spawnDirectionalSparks(_mobaFxPos, 14, 0xdff8ff, 1.1);
    }
    if (spec.thrower) {
      const y = this.mobaArena?.sampleGroundY(boss.x, boss.z) ?? 0;
      this.vfx.spawnShockwave(_mobaFxPos.set(boss.x, y + 0.2, boss.z), 0xffffff, 2, spec.radius * 2.5, 0.55);
      this.sound.playPunchHeavy();
    }
    this.strikeAroundBoss(spec.boss === 'kraken', net.stage ?? 1, boss.x, boss.z, spec.shape === 'line' ? 5 : spec.radius, spec.thrower ? 4 : 2);
    const kick = (spec.thrower ? 1.3 : 1) * (net.stage === 3 ? 1.15 : 1);
    this.cameraRig.addTrauma(kick * (inside ? 0.5 : THREE.MathUtils.clamp(0.42 - away * 0.012, 0.08, 0.36)));
  }

  public applyMobaEvent(
    pkt: Extract<ServerWsPacket, { type: 'moba_event' }>
  ): void {
    const ev = pkt.event;
    const isBossMonsterSlain =
      ev.kind === 'monster_slain' &&
      (ev.detailKey === 'sea_king' || ev.detailKey === 'kraken');
    if (
      ev.kind === 'tower_destroyed' ||
      ev.kind === 'hero_kill' ||
      ev.kind === 'kraken_vanguard_spawn' ||
      ev.kind === 'boss_evolved' ||
      ev.kind === 'surrender_result' ||
      isBossMonsterSlain
    ) {
      // HUD lifetime uses the receiving clock, including in local simulations.
      this.mobaRecentEvents.push({ ...ev, createdAtMs: Date.now() });
      if (this.mobaRecentEvents.length > 8) {
        this.mobaRecentEvents.shift();
      }
    }

    if (ev.kind === 'tower_destroyed') {
      if (typeof ev.x === 'number' && typeof ev.z === 'number') {
        const destroyer = ev.actorUid ? this.mobaFighters.get(ev.actorUid) : undefined;
        this.vfx.spawnMobaTowerDestroyBurst(
          _mobaFxPos.set(ev.x, (this.mobaArena?.sampleGroundY(ev.x, ev.z) ?? 0) + 0.5, ev.z),
          {
            heroId: destroyer?.spec.id ?? ev.actorFighterId,
            formTier: destroyer?.formIndex ?? 0,
            nexus: ev.detailKey === 'nexus',
            allyDestroyed: ev.team !== this.onlineLocalTeam,
          }
        );
      }
      this.sound.playFinisherBoom();
      this.cameraRig.addTrauma(0.55);
    } else if (ev.kind === 'hero_kill') {
      if (ev.actorUid && ev.actorUid === this.mobaLocalUid) this.p1?.rechargeRecast();
      this.sound.playFinisherBoom();
      const victim = ev.targetUid ? this.mobaFighters.get(ev.targetUid) : undefined;
      const killer = ev.actorUid ? this.mobaFighters.get(ev.actorUid) : undefined;
      const victimAlly = ev.targetUid ? this.mobaFighterMeta.get(ev.targetUid)?.team === this.onlineLocalTeam : false;
      const seen =
        victimAlly || ev.team === this.onlineLocalTeam || !!victim?.rig.root.visible || !!killer?.rig.root.visible;
      const vx = victim ? victim.rig.root.position.x : ev.x;
      const vz = victim ? victim.rig.root.position.z : ev.z;
      if (seen && typeof vx === 'number' && typeof vz === 'number') {
        _mobaFxPos.set(vx, this.mobaArena?.sampleGroundY(vx, vz) ?? 0, vz);
        this.vfx.spawnMobaHeroKill(_mobaFxPos, killer?.spec.id ?? ev.actorFighterId, killer?.formIndex ?? 0, {
          multiKill: ev.multiKill,
          firstBlood: ev.isFirstBlood,
          shutdown: ev.isShutdown,
          profile: killer?.getFormSyncProfile(),
        });
        if (ev.actorUid && ev.actorUid === this.mobaLocalUid) {
          this.planHeroMood('win', 1700);
          const big = (ev.multiKill ?? 1) > 1 || ev.isFirstBlood || ev.isShutdown;
          this.cameraRig.addTrauma(big ? 0.26 : 0.16);
          this.cameraRig.punchFov(big ? 0.018 : 0.012, 0.05, 0.28);
        }
      }
    } else if (ev.kind === 'boss_move') {
      if (ev.bossMove) this.mobaUnits?.startBossMove(ev.bossMove);
      else if (ev.targetUid) this.mobaUnits?.cancelBossMove(ev.targetUid);
    } else if (ev.kind === 'monster_slain') {
      if (isBossMonsterSlain) {
        this.sound.playTransformBurst(1);
        const killer = ev.actorUid ? this.mobaFighters.get(ev.actorUid) : undefined;
        if (typeof ev.x === 'number' && typeof ev.z === 'number') {
          const allyTeam = ev.team === this.onlineLocalTeam;
          // Streams follow the killer first, then visible living teammates (positions read live).
          const targets: THREE.Vector3[] = [];
          if (killer?.rig.root.visible) targets.push(killer.rig.root.position);
          for (const [uid, entry] of this.mobaFighterMeta) {
            if (targets.length >= 5) break;
            if (uid === ev.actorUid || entry.team !== ev.team) continue;
            if (!entry.fighter.rig.root.visible || this.mobaHeroByUid.get(uid)?.alive === false) continue;
            targets.push(entry.fighter.rig.root.position);
          }
          _mobaFxPos.set(ev.x, this.mobaArena?.sampleGroundY(ev.x, ev.z) ?? 0, ev.z);
          this.vfx.spawnMobaBossCapture(
            _mobaFxPos,
            ev.detailKey,
            killer?.spec.id ?? ev.actorFighterId,
            killer?.formIndex ?? 0,
            allyTeam,
            targets
          );
          if (ev.actorUid === this.mobaLocalUid) this.cameraRig.addTrauma(0.22);
        }
      }
    } else if (ev.kind === 'kraken_vanguard_spawn' || ev.kind === 'boss_evolved') {
      this.sound.playTransformBurst(1);
      this.cameraRig.addTrauma(0.35);
    } else if (ev.kind === 'r_moment') {
      this.showUltimateMoment(ev);
    } else if (ev.kind === 'union_strike') {
      this.playUnion(ev);
    } else if (ev.kind === 'follow_up') {
      if (this.showChainEvent(ev)) return;
      const band = ev.detailKey === 'Q' || ev.detailKey === 'E' || ev.detailKey === 'R' ? ev.detailKey : null;
      const spec = band && ev.actorFighterId ? followUpFor(ev.actorFighterId, band) : undefined;
      const actor = ev.actorUid && ev.actorUid !== this.mobaLocalUid ? this.mobaFighters.get(ev.actorUid) : undefined;
      if (spec && actor) {
        const p = actor.position;
        _mobaFxPos.set(p.x, (this.mobaArena?.sampleGroundY(p.x, p.z) ?? 0) + 0.1, p.z);
        _mobaFxPos.y += 3;
        this.spawnFloatingText(_mobaFxPos, getAppLanguage() === 'en' ? spec.en : spec.vi, '#' + spec.color.toString(16).padStart(6, '0'), 0.85);
        if (actor.rig.root.visible) {
          // The server sends only the start point: the strike goes where the hero looks.
          const dirX = Math.sin(actor.facingYaw), dirZ = Math.cos(actor.facingYaw), reach = followAroundSelf(spec.kind) ? 0 : Math.max(2, spec.range * 0.85);
          actor.drawFollow({ band: band!, spec, dirX, dirZ, fromX: p.x, fromZ: p.z, impactX: p.x + dirX * reach, impactZ: p.z + dirZ * reach, fxHits: 0 }, 0.06, spec.hits, 0.17);
        }
      }
    } else if (ev.kind === 'support_pulse') {
      // Tank/support team-play pulse: ring sized to the area, colored by the kit, named above it.
      const band = ev.detailKey === 'Q' || ev.detailKey === 'E' || ev.detailKey === 'R' ? ev.detailKey : null;
      const pulse = band && ev.actorFighterId ? supportPulse(ev.actorFighterId, band) : undefined;
      if (pulse && typeof ev.x === 'number' && typeof ev.z === 'number') {
        const gy = this.mobaArena?.sampleGroundY(ev.x, ev.z) ?? 0;
        _mobaFxPos.set(ev.x, gy + 0.08, ev.z);
        if (pulse.radius > 0) {
          // An R shows its own ground; a ring belongs only to one that strikes a circle, as wide as that circle.
          const caster = ev.actorUid ? this.mobaFighters.get(ev.actorUid) : undefined;
          const ult = band === 'R' && caster ? ultimateSpec(caster.spec.id, caster.formIndex) : undefined;
          const reach = ult ? (ult.shape === 'circle' ? ult.radius : 3) : pulse.radius;
          this.vfx.spawnShockwave(_mobaFxPos, pulse.color, 0.6, reach * 2, band === 'R' ? 0.6 : 0.42);
          if (pulse.pool) this.vfx.spawnGroundPool(_mobaFxPos, pulse.pool.radius, pulse.pool.sec);
          this.vfx.spawnMobaRespawnRing(_mobaFxPos, pulse.color);
        }
        if (pulse.ally) {
          const actor = ev.actorUid ? this.mobaFighters.get(ev.actorUid) : undefined;
          const p = actor ? actor.position : _mobaFxPos;
          const reach = pulse.allyRadius ?? 10;
          _mobaFxPos.set(p.x, (this.mobaArena?.sampleGroundY(p.x, p.z) ?? 0) + 0.1, p.z);
          if (reach > 0) this.vfx.spawnShockwave(_mobaFxPos, pulse.color, 0.8, reach * 2, 0.5, 0, 0.35);
        }
        _mobaFxPos.y += 3.2;
        const en = getAppLanguage() === 'en';
        this.spawnFloatingText(_mobaFxPos, (pulse.enemyCc ? '💥 ' : '💚 ') + (en ? pulse.en : pulse.vi), '#' + pulse.color.toString(16).padStart(6, '0'), band === 'R' ? 1.3 : 1.05);
        if (band === 'R') this.cameraRig.addTrauma(0.25);
      }
    } else if (ev.kind === 'summoner_cast') {
      if (
        ev.detailKey === 'flash' &&
        ev.actorUid === this.mobaLocalUid &&
        typeof ev.x === 'number' &&
        typeof ev.z === 'number' &&
        this.p1
      ) {
        const oldGy = this.mobaArena?.sampleGroundY(this.p1.position.x, this.p1.position.z) ?? 0;
        this.vfx.spawnMobaRespawnRing(
          _mobaFxPos.set(this.p1.position.x, oldGy, this.p1.position.z),
          0xfacc15
        );
        const newGy = this.mobaArena?.sampleGroundY(ev.x, ev.z) ?? 0;
        const atk=this.p1.activeAttack;
        if(atk && !atk.targeted && (!atk.projectileFired || atk.mouseRoute)) {
          const dx=ev.x-this.p1.position.x,dz=ev.z-this.p1.position.z;
          for(const p of [this.p1.castAimPos,this.p1.castAimOrigin,atk.remoteImpactPos]){
            if(p){p.x+=dx;p.z+=dz;}
          }
        }
        this.p1.position.set(ev.x, this.p1.activeAttack?.targeted?this.p1.position.y:0, ev.z);
        this.p1.rig.root.position.set(ev.x, newGy + this.p1.position.y, ev.z);
      }
      const actorFighter = ev.actorUid ? this.mobaFighters.get(ev.actorUid) : undefined;
      const fxX = typeof ev.x === 'number' ? ev.x : actorFighter?.position.x;
      const fxZ = typeof ev.z === 'number' ? ev.z : actorFighter?.position.z;
      if (typeof fxX === 'number' && typeof fxZ === 'number') {
        const gy = this.mobaArena?.sampleGroundY(fxX, fxZ) ?? 0;
        _mobaFxPos.set(fxX, gy, fxZ);
        switch (ev.detailKey) {
          case 'flash':
            this.vfx.spawnMobaRespawnRing(_mobaFxPos, 0xfacc15);
            this.vfx.spawnShockwave(_mobaFxPos, 0xfacc15, 0.7, 5.5, 0.35);
            this.spawnFloatingText(_mobaFxPos, '💨 TỐC BIẾN!', '#facc15', 1.15);
            this.sound.playTransformBurst(0);
            break;
          case 'heal':
            this.vfx.spawnMobaRespawnRing(_mobaFxPos, 0x22c55e);
            this.vfx.spawnShockwave(_mobaFxPos, 0x22c55e, 0.8, 6.5, 0.42);
            this.spawnFloatingText(_mobaFxPos, '💚 +CẤP CỨU!', '#22c55e', 1.15);
            this.sound.playUiClick(1.25);
            break;
          case 'sprint':
            this.vfx.spawnMobaRespawnRing(_mobaFxPos, 0x38bdf8);
            this.vfx.spawnShockwave(_mobaFxPos, 0x38bdf8, 0.7, 5.5, 0.36);
            this.spawnFloatingText(_mobaFxPos, '⚡ TỐC HÀNH!', '#38bdf8', 1.1);
            this.sound.playUiClick(1.22);
            break;
          case 'execute':
            this.vfx.spawnMobaRespawnRing(_mobaFxPos, 0xef4444);
            this.vfx.spawnHitBurst(_mobaFxPos, true, 0xef4444, true);
            this.spawnFloatingText(_mobaFxPos, '💀 BỘC PHÁ!', '#ef4444', 1.2);
            this.sound.playPunchHeavy();
            break;
          case 'barrier':
            this.vfx.spawnMobaRespawnRing(_mobaFxPos, 0x22d3ee);
            this.vfx.spawnShockwave(_mobaFxPos, 0x22d3ee, 0.8, 5.8, 0.4);
            this.spawnFloatingText(_mobaFxPos, '🛡️ BỌC KHIÊN!', '#22d3ee', 1.15);
            this.sound.playUiClick(1.16);
            break;
          case 'smite':
            this.vfx.spawnMobaRespawnRing(_mobaFxPos, 0xf59e0b);
            this.vfx.spawnHakiLightningBurst(_mobaFxPos, 10, 0xf59e0b);
            if ((ev.actorUid ? this.mobaHeroByUid.get(ev.actorUid)?.level ?? 1 : 1) >= MOBA_PARALYSIS_LEVEL) {
              this.vfx.spawnHakiLightningBurst(_mobaFxPos, 14, 0xc084fc);
              this.spawnFloatingText(_mobaFxPos, getAppLanguage() === 'en' ? '⚡ PARALYSIS!' : '⚡ TÊ LIỆT!', '#c084fc', 1.25);
            } else {
              this.spawnFloatingText(_mobaFxPos, getAppLanguage() === 'en' ? '⚡ SMITE!' : '⚡ TRỪNG TRỊ!', '#f59e0b', 1.2);
            }
            this.sound.playPunchHeavy();
            break;
          default:
            this.vfx.spawnMobaRespawnRing(_mobaFxPos, 0xfacc15);
            break;
        }
      }
    } else if (ev.kind === 'revive_triggered') {
      const actorFighter = ev.actorUid ? this.mobaFighters.get(ev.actorUid) : undefined;
      const fxX = typeof ev.x === 'number' ? ev.x : actorFighter?.position.x;
      const fxZ = typeof ev.z === 'number' ? ev.z : actorFighter?.position.z;
      if (typeof fxX === 'number' && typeof fxZ === 'number') {
        const gy = this.mobaArena?.sampleGroundY(fxX, fxZ) ?? 0;
        _mobaFxPos.set(fxX, gy, fxZ);
        this.vfx.spawnMobaRespawnRing(_mobaFxPos, 0x22d3ee);
        this.vfx.spawnShockwave(_mobaFxPos, 0xfacc15, 0.9, 6.8, 0.45);
        this.spawnFloatingText(_mobaFxPos, '✨ HỒI SINH YOMI!', '#22d3ee', 1.25);
        this.sound.playTransformBurst(1);
      }
    } else if (ev.kind === 'recall_complete') {
      const actor = ev.actorUid ? this.mobaFighters.get(ev.actorUid) : undefined;
      if (typeof ev.x === 'number' && typeof ev.z === 'number') {
        const gy = this.mobaArena?.sampleGroundY(ev.x, ev.z) ?? 0;
        _mobaFxPos.set(ev.x, gy, ev.z);
        if (actor && ev.actorUid) {
          // Departure plays only where the channel was shown; arrival at base for allies or when seen.
          const allyRecall = ev.team === this.onlineLocalTeam;
          if (allyRecall || actor.rig.root.visible) {
            this.vfx.completeMobaRecall(
              ev.actorUid,
              _mobaFxPos,
              actor.spec.id,
              actor.formIndex,
              true,
              !allyRecall,
              actor.getFormSyncProfile()
            );
          }
        }
        if (ev.actorUid === this.mobaLocalUid && this.p1) {
          this.p1.position.set(ev.x, 0, ev.z);
          this.p1.rig.root.position.set(ev.x, gy, ev.z);
          this.sound.playTransformBurst(0);
        }
      }
    } else if (ev.kind === 'surrender_result') {
      const accepted = ev.detailKey === 'ACCEPTED';
      if (accepted) {
        const localSurrendered = ev.team === this.onlineLocalTeam;
        this.winnerSlot = localSurrendered ? 2 : 1;
        this.showBanner(
          localSurrendered ? 'ĐẦU HÀNG THÀNH CÔNG' : 'ĐỐI THỦ ĐÃ ĐẦU HÀNG!',
          localSurrendered ? 'TRẬN ĐẤU KẾT THÚC' : 'CHIẾN THẮNG!',
          localSurrendered ? '#ef4444' : '#22c55e'
        );
        this.roundTransitionTimer = 2.0;
      } else {
        this.showBanner('PHIẾU ĐẦU HÀNG BỊ TỪ CHỐI', 'TIẾP TỤC CHIẾN ĐẤU!', '#38bdf8');
      }
    }
    this.emitHudImmediate();
  }

  public applyMobaPing(
    pkt: Extract<ServerWsPacket, { type: 'moba_ping' }>
  ): void {
    const gy = this.mobaArena?.sampleGroundY(pkt.x, pkt.z) ?? 0;
    this.vfx.spawnMobaPingBeam(_mobaFxPos.set(pkt.x, gy, pkt.z), pkt.pingType);
    this.sound.playUiClick(pkt.pingType === 'danger' || pkt.pingType === 'attack' ? 1.28 : 1.08);
    this.mobaPings.push({
      id: `ping_${this.mobaNextPingId++}`,
      senderName: pkt.senderName,
      team: pkt.team,
      pingType: pkt.pingType,
      x: pkt.x,
      z: pkt.z,
      remainingSec: 3.5,
    });
    if (this.mobaPings.length > 8) {
      this.mobaPings.shift();
    }
    this.emitHudImmediate();
  }

  public setMobaMinimapPeek(target: { x: number; z: number } | null): void {
    this.setMobaCameraPeek(target);
  }

  /** Held WASD + virtual joystick as a camera-relative world vector (not normalised). */
  private readMobaMoveInput(): { x: number; z: number } {
    const rawDx =
      (this.heldKeys.has('KeyD') ? 1 : 0) -
      (this.heldKeys.has('KeyA') ? 1 : 0) +
      this.mobaMoveJoystick.dx;
    const rawDz =
      (this.heldKeys.has('KeyS') ? 1 : 0) -
      (this.heldKeys.has('KeyW') ? 1 : 0) +
      this.mobaMoveJoystick.dz;
    // While an R is aimed or followed another camera draws the picture: the keys belong to what the player sees.
    return mobaCameraMove(rawDx, rawDz, this.aimOwner || this.aimView.following ? this.aimView.right : this.cameraRig.camera.matrixWorld.elements);
  }

  /** Unit direction of the held movement input, else the last movement direction. */
  private resolveMobaAimDir(): { x: number; z: number } {
    const move = this.readMobaMoveInput();
    const len = Math.hypot(move.x, move.z);
    if (len > 0.05) {
      this.mobaAimDir.x = move.x / len;
      this.mobaAimDir.z = move.z / len;
      this.mobaAimDir.valid = true;
      const now = performance.now();
      if (now - this.mobaRanAt > 120) this.mobaRunSince = now;
      this.mobaRanAt = now;
    } else if (!this.mobaAimDir.valid) {
      this.mobaAimDir.x = Math.sin(this.p1.facingYaw);
      this.mobaAimDir.z = Math.cos(this.p1.facingYaw);
      this.mobaAimDir.valid = true;
    }
    return this.mobaAimDir;
  }

  private collectMobaAimTargets(): MobaAimCandidate[] {
    const team = this.onlineLocalTeam;
    const out: MobaAimCandidate[] = [];
    for (const h of this.mobaHeroes) {
      if (h.team !== team && h.alive && !h.passive?.phased && h.visibleToViewer !== false) {
        out.push({ x: h.x, z: h.z, priority: 2 });
      }
    }
    for (const m of this.mobaMinions) {
      if (m.team !== team && m.hp > 0) out.push({ x: m.x, z: m.z, priority: 1 });
    }
    for (const t of this.mobaTowers) {
      if (t.team !== team && t.alive && t.vulnerable) {
        out.push({ x: t.x, z: t.z, radius: 2.2, priority: 1 });
      }
    }
    for (const mo of this.mobaMonsters) {
      if (mo.alive) out.push({ x: mo.x, z: mo.z, radius: 1.4, priority: 1 });
    }
    return out;
  }

  /** `Fighter.onTheWay` of the local MOBA hero. */
  private readonly mobaOnTheWay = (to: THREE.Vector3): THREE.Vector3 | null => {
    const { x, z } = this.p1.position, body = firstOnTheWay(x, z, to.x, to.z, this.collectMobaAimTargets());
    if (!body) return null;
    const d = Math.max(0.01, Math.hypot(body.x - x, body.z - z)), near = Math.max(0, d - 0.7 * (body.radius ?? 0)) / d;
    return this.mobaMeetPoint.set(x + (body.x - x) * near, 0, z + (body.z - z) * near);
  };

  /** `Fighter.aimDirector` of the local MOBA hero. */
  private readonly mobaAimDirector = (reach: number, preferEnemy: boolean | 'any' = false, ground=false, strike=false): THREE.Vector3 => {
    const now = performance.now(), way = this.resolveMobaAimDir();
    const running = this.mobaRanAt >= now || (now - this.mobaRanAt < 160 && this.mobaRanAt - this.mobaRunSince > 140);
    // Skills go the way he runs. Standing still he throws them the way he looks, or turns to the nearest foe.
    const dir = running || strike || reach <= 0 ? way : { x: Math.sin(this.p1.facingYaw), z: Math.cos(this.p1.facingYaw) };
    const { x, z } = this.p1.position;
    // A recent ground point can target empty ground or fog without tracking a hidden unit.
    if (ground && this.pointerMovedAt > 0 && performance.now() - this.pointerMovedAt < 1800) {
      const p = this.recastPointer();
      if (p) {
        const d = Math.hypot(p.x - x, p.z - z);
        if (d > .1 && (!running || isAheadOf(way.x, way.z, p.x - x, p.z - z, Math.PI * .42))) {
          const k = Math.min(1, reach / d);
          return this.mobaAimPoint.set(x + (p.x - x) * k, 0, z + (p.z - z) * k);
        }
      }
    }
    const foes = (preferEnemy || this.autoFaceEnemyInRange) && reach > 0 ? this.collectMobaAimTargets() : null;
    const target = foes && (strike
      ? pickMobaAutoFaceTarget(x, z, dir.x, dir.z, reach, foes)
      : pickMobaSkillTarget(x, z, dir.x, dir.z, reach, foes, running && preferEnemy !== 'any'));
    if (target) return this.mobaAimPoint.set(target.x, 0, target.z);
    const dist = reach > 0 ? reach : 6;
    return this.mobaAimPoint.set(x + dir.x * dist, 0, z + dir.z * dist);
  };

  public setVirtualJoystickInput(dx: number, dz: number): void {
    this.mobaMoveJoystick.dx = Number.isFinite(dx) ? THREE.MathUtils.clamp(dx, -1, 1) : 0;
    this.mobaMoveJoystick.dz = Number.isFinite(dz) ? THREE.MathUtils.clamp(dz, -1, 1) : 0;
  }

  /** A well played R paid off: thrown into a wall, or an assassin's cooldown given back. */
  private showUltimateMoment(ev: MobaEventNetPayload): void {
    if (typeof ev.x !== 'number' || typeof ev.z !== 'number') return;
    const en = getAppLanguage() === 'en';
    const mine = ev.actorUid === this.mobaLocalUid || ev.targetUid === this.mobaLocalUid;
    const at = _mobaFxPos.set(ev.x, (this.mobaArena?.sampleGroundY(ev.x, ev.z) ?? 0) + 0.12, ev.z);
    if (ev.detailKey === 'wall') {
      this.vfx.spawnGroundCrater(at, 2.6, 0xd8c7a6, 1.4);
      this.vfx.spawnShockwave(at, 0xffd28a, 0.5, 6.5, 0.34);
      at.y += 1.3;
      this.vfx.spawnRockDebris(at, this.isSoftwareGl || this.graphicsQuality === 'low' ? 5 : 11, 0xb9a88c, 1.5);
      this.vfx.spawnCrossFlare(at, 0xfff0c4, 3.4, 0.24);
      if (mine) {
        this.cameraRig.addTrauma(0.34);
        this.hitstopTimer = Math.max(this.hitstopTimer, 0.05);
      }
      this.sound.playPunchHeavy();
      at.y += 1.6;
      this.spawnFloatingText(at, momentName('wall', en), '#ffd27a', mine ? 1.3 : 1);
    } else if (ev.detailKey === 'reset' || ev.detailKey === 'again') {
      const f = ev.actorUid ? this.mobaFighterMeta.get(ev.actorUid)?.fighter : undefined;
      const color = f?.getFormAccentHex() ?? 0xffe27a;
      this.vfx.spawnMobaRespawnRing(at, color);
      this.vfx.spawnShockwave(at, color, 0.4, 5.2, 0.4);
      if (ev.actorUid !== this.mobaLocalUid) return;
      this.sound.playTransformBurst(0);
      at.y += 3;
      this.spawnFloatingText(at, momentName(ev.detailKey, en), '#fff0a8', 1.35);
    }
  }

  /** Steps of somebody else's Q/E chain, and stances that have met a blow. True when the event was one of those. */
  private showChainEvent(ev: MobaEventNetPayload): boolean {
    const mine = !!ev.actorUid && ev.actorUid === this.mobaLocalUid, en = getAppLanguage() === 'en';
    const actor = mine ? this.p1 : ev.actorUid ? this.mobaFighters.get(ev.actorUid) : undefined;
    const say = (text: string, color: string, size: number) => {
      if (!actor) return;
      _mobaFxPos.set(actor.position.x, (this.mobaArena?.sampleGroundY(actor.position.x, actor.position.z) ?? 0) + 3.1, actor.position.z);
      this.spawnFloatingText(_mobaFxPos, text, color, size);
    };
    if (ev.detailKey === 'parry') {
      if (!actor?.rig.root.visible) return true;
      this.chains.struck(actor.stepHero(this.mobaArena?.sampleGroundY(actor.position.x, actor.position.z) ?? 0, this.mobaEnemy(actor), mine));
      say(en ? 'BLOCKED!' : 'ĐỠ ĐƯỢC!', '#fff0a8', mine ? 1.15 : 0.85);
      this.sound.withEmitter(actor.position.x, actor.position.z, () => this.sound.playPerfectParry(), mine);
      if (mine) this.cameraRig.addTrauma(0.2);
      return true;
    }
    const m = /^([QE])(\d)$/.exec(ev.detailKey ?? '');
    if (!m) return false;
    const band = m[1] as FollowBand, step = Number(m[2]) - 1, first = ev.actorFighterId ? followUpFor(ev.actorFighterId, band) : undefined;
    if (mine || !first || !actor?.rig.root.visible || ev.x === undefined || ev.z === undefined || ev.tx === undefined || ev.tz === undefined) return true;
    if (step < 0) {
      this.chains.plant(actor, band as 'Q' | 'E', first, ev.tx, ev.tz, this.mobaEnemy(actor));
      return true;
    }
    const spec = chainStep(first, step);
    if (!spec) return true;
    this.chains.begin(actor, strikeSeen(band, step, spec, { x: ev.x, z: ev.z }, { x: ev.tx, z: ev.tz }, actor.facingYaw), false);
    say(en ? spec.en : spec.vi, '#' + spec.color.toString(16).padStart(6, '0'), 0.82);
    return true;
  }

  private emitMobaAction(
    pkt: Extract<
      ClientWsPacket,
      {
        type:
          | 'moba_ping'
          | 'moba_recall'
          | 'moba_shop_buy'
          | 'moba_surrender_vote'
          | 'moba_step'
          | 'moba_cast_ultimate' | 'moba_union'
          | 'moba_steer' | 'moba_breath' | 'moba_sky_rain'
          | 'moba_attack_entity'
          | 'moba_cast_summoner'
          | 'moba_recast'
          | 'moba_select_summoner'
          | 'moba_awaken_unlock'
          | 'moba_form_style';
      }
    >
  ): void {
    if (!this.handleLocalMobaDemoAction(pkt)) {
      this.onMobaAction?.(pkt);
    }
  }

  public isMobaBotDemoActive(): boolean {
    return Boolean(this.localMobaDemoSim && this.mobaRiftActive);
  }

  /** Sounds of the scenes after a match. */
  public playResultCue(cue: Parameters<SoundManager['playResultCue']>[0]): void {
    this.sound.playResultCue(cue);
  }

  /** The table of a bot 5v5 that ran in this page; an online match brings its own from the server. */
  public getLocalMatchReport(): MatchReport | null {
    const sim = this.localMobaDemoSim;
    if (!sim?.winningTeam) return null;
    return {
      winner: sim.winningTeam,
      seconds: Math.round(sim.elapsedSec),
      mvpUid: selectMatchMvpUid(sim.heroes, sim.winningTeam),
      lines: sim.heroes.map((h) => riftLine(h)),
    };
  }

  public async startMobaRiftBotDemo(opts?: {
    fighterId?: CharacterId;
    skinId?: string;
    username?: string;
    mapTheme?: MobaMapThemeId;
    allyFighterIds?: [CharacterId, CharacterId];
    enemyFighterIds?: [CharacterId, CharacterId, CharacterId];
    summonerSpellId?: MobaSummonerSpellId;
    difficulty?: AIDifficulty;
  }): Promise<void> {
    this.resetOnlineSyncState();
    this.disposeMobaRift();
    this.onlineMode = 'RANKED_3V3';
    this.onlineLocalTeam = 1;
    this.isOnlineHumanOpponent = false;
    this.bossRaidHud = null;
    this.treasureRushHud = null;
    this.arena?.syncBossTelegraphs(null);
    this.arena?.syncTreasureZones(null);
    this.mode = '1p_ai';
    this.teamFormat = '1v1';
    this.difficulty = opts?.difficulty ?? 'warlord';

    const mapTheme: MobaMapThemeId = opts?.mapTheme ?? 'grandline_classic';
    const localFighterId: CharacterId = opts?.fighterId ?? this.p1CharId ?? 'luffy';
    const localSkinId =
      opts?.skinId ?? this.p1LoadoutMap.get(localFighterId)?.skinId ?? 'skin_default';
    const localUsername = (opts?.username?.trim() || 'Thuyền Trưởng').slice(0, 24);
    this.localMobaDemoUsername = localUsername;

    const allies: CharacterId[] = ['zoro','sanji','law_surgeon','ace_flame','nami_storm','usopp_snipe'];
    const enemies: CharacterId[] = ['kaido','akainu_magma','kizaru_light','doflamingo_string','blackbeard_dark', ...allies];
    const allyBots = [...new Set([...(opts?.allyFighterIds ?? []), ...allies])]
      .filter(id => id !== localFighterId && !opts?.enemyFighterIds?.includes(id)).slice(0,4);
    for (const id of enemies) {
      if (allyBots.length === 4) break;
      if (id !== localFighterId && !allyBots.includes(id) && !opts?.enemyFighterIds?.includes(id)) allyBots.push(id);
    }
    const enemyBots = [...new Set([...(opts?.enemyFighterIds ?? []), ...enemies])]
      .filter(id => id !== localFighterId && !allyBots.includes(id)).slice(0,5);

    const localUid = 'local_demo_p1';
    const botNames = generateUniqueBotNames(Date.now() >>> 0, allyBots.length + enemyBots.length);
    const roster: Array<{
      uid: string;
      slot: MatchSlot;
      team: 1 | 2;
      username: string;
      fighterId: CharacterId;
      skinId: string;
      isBot: boolean;
    }> = [
      {
        uid: localUid,
        slot: 1,
        team: 1,
        username: localUsername,
        fighterId: localFighterId,
        skinId: localSkinId,
        isBot: false,
      },
      ...[...allyBots,...enemyBots].map((fighterId,i) => ({
        uid: 'bot_demo_' + (i+2),
        slot: (i+2) as MatchSlot,
        team: i < 4 ? 1 as const : 2 as const,
        username: botNames[i],
        fighterId,
        skinId: 'skin_default',
        isBot: true,
      })),
    ];

    const nowMs = Date.now();
    const heroInits: MobaSimHeroInit[] = roster.map((r) => ({
      uid: r.uid,
      slot: r.slot,
      team: r.team,
      isBot: r.isBot,
      username: r.username,
      fighterId: r.fighterId,
      skinId: r.skinId,
      maxHp: RANKED_FAIR_PLAY_CAPS.teamModeNormalizedBaseHp,
      variants: !r.isBot ? this.p1LoadoutMap.get(r.fighterId) : undefined,
    }));
    const sim = new MobaMatchSimulation('DEMO-5V5', heroInits, nowMs, {
      fastJungleSpawn: true,
      allowRemoteShop: true,
    });
    // Not all bots play alike; both sides add up to the same strength.
    const strength = [8, 6, 9, 5, 9, 5, 8, 6, 7];
    registerMobaBotTiers(sim, roster.filter((r) => r.isBot).map((r, i) => ({ uid: r.uid, level: strength[i] ?? 7 })), nowMs >>> 0);
    if (opts?.summonerSpellId) {
      sim.selectSummonerSpell(localUid, opts.summonerSpellId);
    }

    const botCard = (r: { uid: string; username: string }) => {
      const { rankRp, masteryPoints } = botStanding(`${r.uid}:${r.username}`, getMobaBotInfo(sim, r.uid)?.level ?? 0);
      return { botRankRp: rankRp, masteryPoints };
    };
    const matchStartPkt: Extract<ServerWsPacket, { type: 'match_start' }> = {
      type: 'match_start',
      roomCode: 'DEMO-5V5',
      mode: 'RANKED_3V3',
      stageId: 'onigashima',
      isBotMatch: true,
      players: roster.map((r) => ({
        slot: r.slot,
        team: r.team,
        fighterId: r.fighterId,
        squadIds: buildDefaultSquad(r.fighterId, r.team),
        skinId: r.skinId,
        profile: {
          uid: r.uid,
          username: r.username,
          bountyElo: r.isBot ? 100_000_000 : 300_000_000,
          rankTier: 'ROOKIE',
          wins: 0,
          matchesPlayed: 0,
          winStreak: 0,
          showcaseFighterId: r.fighterId,
          showcaseSkinId: r.skinId,
          posterFrameId: 'frame_default',
          isVip: false,
          isBot: r.isBot,
        },
        ...(r.isBot ? botCard(r) : {}),
      })),
    };

    this.p1CharId = localFighterId;
    this.p1SquadIds = [localFighterId, allyBots[0], allyBots[1]];
    this.p2CharId = enemyBots[0];
    this.p2SquadIds = [enemyBots[0], enemyBots[1], enemyBots[2]];

    const mounted = await this.mountMobaRift(matchStartPkt, localUid, {
      mapTheme,
      allowRemoteShop: true,
    });
    if (!mounted || this.disposed) return;
    this.localMobaDemoSim = sim;
    if (this.mobaArena) {
      sim.setStaticPropObstacles(this.mobaArena.getSolidPropObstacles());
      this.mobaClientObstaclesKey = '';
    }
    this.localMobaDemoBotUids = roster.filter((r) => r.isBot).map((r) => r.uid);
    this.localTeamChat = new LocalTeamChat(
      { uid: localUid, username: localUsername },
      1,
      roster.filter((r) => r.isBot && r.team === 1).map((r) => ({ uid: r.uid, username: r.username, role: getMobaBotInfo(sim, r.uid)?.role }))
    );
    this.localMobaDemoSnapAcc = 0;
    this.localMobaDemoSimAcc = 0;
    this.mobaLastTowerShieldWarnAtMs = 0;
    this.localMobaDemoSnapCount = 0;

    this.syncActiveFlagship3D();
    if (this.activeFlagship3D) {
      this.activeFlagship3D.container.visible = false;
    }
    if (
      !this.p1 ||
      this.customP1UniversalOwner !== this.p1 ||
      this.customP1UniversalCharId !== localFighterId
    ) {
      void this.refreshStudioModelOverrides(1);
    }

    this.rankedWarmupWeakBot = false;
    this.startMatch();
    this.roundTimer = 0;

    const initialSnap = sim.buildTeamSnapshot(1, true, nowMs);
    sim.clearRemovedMinionBuffer();
    this.applyMobaSnapshot(initialSnap, localUid);

    const activeThemeSpec =
      MOBA_MAP_THEMES.find((t) => t.id === this.mobaMapTheme) ?? MOBA_MAP_THEMES[0];
    const demoHeadline =
      getAppLanguage() === 'en'
        ? `${activeThemeSpec.nameEn.toUpperCase()} · 5V5 VS BOTS`
        : `${activeThemeSpec.nameVi.toUpperCase()} · 5VS5 ĐẤU BOT`;
    this.showBanner(
      demoHeadline,
      this.mobaOpeningHint(),
      activeThemeSpec.accentHex || '#38bdf8'
    );
    this.emitHudImmediate();
  }

  private readLocalMobaFeed(sim: MobaMatchSimulation): void {
    const lines = sim.takeFeed(this.mobaLocalUid);
    if (lines) this.applyMobaFeed(lines);
  }

  public handleLocalMobaDemoAction(pkt: ClientWsPacket): boolean {
    if (!this.localMobaDemoSim || !this.mobaRiftActive) return false;
    const sim = this.localMobaDemoSim;
    const uid = this.mobaLocalUid;
    const nowMs = Date.now();

    if (pkt.type === 'moba_chat') {
      this.localTeamChat?.say(pkt.text);
      return true;
    }
    if(pkt.type==='moba_step'){
      if(sim.castStep(uid,pkt.x,pkt.z,nowMs))this.applyMobaSnapshot(sim.buildTeamSnapshot(this.onlineLocalTeam,false,nowMs),uid);
      return true;
    }
    if (pkt.type === 'moba_cast_ultimate') {
      sim.syncHeroRage(uid,this.p1.rage);
      if (!sim.castUltimate(uid,pkt.x,pkt.z,nowMs)) {
        this.ultimatePendingUntil=0;
        this.aimView.stopFollowing();
        this.spawnFloatingText(this.p1.position,'R · Ngoài tầm hoặc đã bị khóa','#ffb674',.9);
      }
      return true;
    }
    if (pkt.type === 'moba_union') {
      sim.syncHeroRage(uid, this.p1.rage);
      if (pkt.x !== undefined && pkt.z !== undefined ? sim.aimUnion(uid, pkt.x, pkt.z, nowMs) : sim.callUnion(uid, nowMs)) this.applyMobaSnapshot(sim.buildTeamSnapshot(this.onlineLocalTeam, false, nowMs), uid);
      return true;
    }
    if (pkt.type === 'moba_sky_rain' || pkt.type === 'moba_breath') {
      if (pkt.type === 'moba_sky_rain') sim.castRain(uid, pkt.x, pkt.z, pkt.light, nowMs);
      else sim.castBreath(uid, pkt.slot, pkt.yaw, nowMs);
      this.readLocalMobaFeed(sim);
      return true;
    }
    if (pkt.type === 'moba_steer') {
      sim.steerUltimate(uid, pkt.x, pkt.z);
      return true;
    }
    if (pkt.type === 'moba_attack_entity') {
      sim.handleAttackEntity(
        uid,
        pkt.targetKind,
        pkt.targetId,
        pkt.damage,
        pkt.moveName,
        nowMs,
        pkt.skillSlot
      );
      this.readLocalMobaFeed(sim);
      return true;
    }
    if (pkt.type === 'moba_recall') {
      sim.requestRecall(uid, Boolean(pkt.cancel));
      return true;
    }
    if (pkt.type === 'moba_form_style') {
      sim.setFormStyle(uid, pkt.subMode);
      return true;
    }
    if (pkt.type === 'moba_awaken_unlock') {
      sim.tryEarlyAwakenUnlock(uid);
      return true;
    }
    if (pkt.type === 'moba_ping') {
      this.applyMobaPing({
        type: 'moba_ping',
        senderUid: uid,
        senderName: this.localMobaDemoUsername,
        team: this.onlineLocalTeam,
        pingType: pkt.pingType,
        x: pkt.x,
        z: pkt.z,
        createdAtMs: nowMs,
      });
      this.localTeamChat?.ping(pkt.pingType);
      return true;
    }
    if (pkt.type === 'moba_shop_buy') {
      const res = sim.handleShopBuy(uid, pkt.itemId, pkt.sellSlotIndex);
      if (!res.ok && res.error) {
        this.showBanner('CỬA HÀNG RIFT', res.error, '#f59e0b');
        this.emitHudImmediate();
      } else {
        const snap = sim.buildTeamSnapshot(this.onlineLocalTeam, false, nowMs);
        sim.clearRemovedMinionBuffer();
        this.applyMobaSnapshot(snap, uid);
      }
      return true;
    }
    if (pkt.type === 'moba_surrender_vote') {
      const res = sim.handleSurrenderVote(uid, pkt.vote, nowMs);
      if (!res.ok && res.error) {
        this.showBanner('ĐẦU HÀNG', res.error, '#f59e0b');
      } else {
        const events = sim.drainEvents();
        for (let i = 0; i < events.length; i++) {
          this.applyMobaEvent({ type: 'moba_event', event: events[i] });
        }
        this.mobaSurrender = sim.surrenderByTeam[this.onlineLocalTeam];
      }
      this.emitHudImmediate();
      return true;
    }
    if (pkt.type === 'moba_select_summoner') {
      const res = sim.selectSummonerSpell(uid, pkt.spellId);
      if (!res.ok && res.error) {
        this.showBanner('PHÉP BỔ TRỢ', res.error, '#f59e0b');
      } else {
        const snap = sim.buildTeamSnapshot(this.onlineLocalTeam, false, nowMs);
        sim.clearRemovedMinionBuffer();
        this.applyMobaSnapshot(snap, uid);
      }
      this.emitHudImmediate();
      return true;
    }
    if (pkt.type === 'moba_recast') {
      sim.useRecast(uid, pkt.band, pkt.step, pkt.x, pkt.z, nowMs);
      for (const event of sim.drainEvents()) this.applyMobaEvent({ type: 'moba_event', event });
      return true;
    }
    if (pkt.type === 'moba_cast_summoner') {
      const aim = pkt.aimX !== undefined && pkt.aimZ !== undefined ? { x: pkt.aimX, z: pkt.aimZ } : undefined;
      const res = sim.castSummonerSpell(uid, pkt.dirX, pkt.dirZ, nowMs, aim);
      if (!res.ok && res.error) {
        this.showBanner('PHÉP BỔ TRỢ', res.error, '#f59e0b');
      } else {
        const events = sim.drainEvents();
        for (let i = 0; i < events.length; i++) {
          this.applyMobaEvent({ type: 'moba_event', event: events[i] });
        }
        const hero = sim.getHero(uid);
        if (
          hero?.summonerSpellId === 'flash' &&
          this.p1 &&
          typeof res.x === 'number' &&
          typeof res.z === 'number'
        ) {
          const gy = this.mobaArena?.sampleGroundY(res.x, res.z) ?? 0;
          this.p1.position.set(res.x, 0, res.z);
          this.p1.rig.root.position.set(res.x, gy + this.p1.position.y, res.z);
        }
        const snap = sim.buildTeamSnapshot(this.onlineLocalTeam, false, nowMs);
        sim.clearRemovedMinionBuffer();
        this.applyMobaSnapshot(snap, uid);
      }
      this.emitHudImmediate();
      return true;
    }
    if (pkt.type === 'combat_input') {
      sim.validateHeroMove(
        uid,
        pkt.x,
        pkt.y,
        pkt.z,
        pkt.facingYaw,
        pkt.state,
        pkt.formIndex,
        nowMs
      );
      return true;
    }
    const rawAny = pkt as unknown as {
      type?: string;
      x?: number;
      y?: number;
      z?: number;
      facingYaw?: number;
      state?: string;
      formIndex?: number;
    };
    if (rawAny.type === 'moba_move') {
      sim.validateHeroMove(
        uid,
        Number(rawAny.x) || 0,
        Number(rawAny.y) || 0,
        Number(rawAny.z) || 0,
        Number(rawAny.facingYaw) || 0,
        String(rawAny.state || 'idle'),
        Number(rawAny.formIndex) || 0,
        nowMs
      );
      return true;
    }
    return false;
  }

  public triggerMobaRecall(): void {
    if (!this.isMobaRiftMode() || this.phase !== 'playing' || !this.p1) return;
    if (this.p1.hp <= 0 || this.p1.state === 'ko') return;
    this.emitMobaAction({ type: 'moba_recall' });
    this.vfx.spawnMobaRespawnRing(this.p1.position, 0x38bdf8);
    this.spawnFloatingText(this.p1.position, 'BIẾN VỀ NHÀ CHÍNH (6s)', '#38bdf8', 1.05);
    this.emitHudImmediate();
  }

  public selectMobaSummonerSpell(spellId: MobaSummonerSpellId): void {
    if (!this.isMobaRiftMode()) return;
    this.emitMobaAction({ type: 'moba_select_summoner', spellId });
    this.sound.playUiClick(1.12);
    this.emitHudImmediate();
  }

  /** The own support spell if it can be cast and has to be pointed somewhere. */
  private aimedSpell(): MobaSummonerSpellId | null {
    if (!this.mobaRiftActive || this.phase !== 'playing' || !this.p1 || this.p1RespawnTimer > 0 || this.p1.hp <= 0) return null;
    const me = this.mobaHeroes.find((h) => h.uid === this.mobaLocalUid);
    const spell = me?.summonerSpellId;
    return me?.alive && spell && (me.summonerCooldownSec ?? 0) <= 0 && SPELL_REACH[spell] ? spell : null;
  }

  /**
   * F goes down: Flash, Execute and Smite show where they would go, following the pointer, and are cast
   * when the key comes up. With the button on the screen (`sticky`) the next click on the ground casts.
   */
  private beginSpellAim(sticky: boolean): void {
    if (this.spellAim.spell) {
      if (sticky) this.spellAim.stop();
      return;
    }
    const spell = this.aimedSpell();
    // In the middle of an ultimate every moment counts, and fingers have no pointer to aim with.
    if (!spell || this.aimOwner || this.touchControls || (spell === 'flash' && this.p1.activeAttack)) {
      this.triggerMobaSummonerSpell();
      return;
    }
    this.spellAim.start(spell, sticky, performance.now());
  }

  private spellPointer(): { x: number; z: number } | null {
    const { x, z } = this.p1.position;
    return this.aimView.underPointer(this.cameraRig.camera, this.mobaArena?.sampleGroundY(x, z) ?? 0, _spellAim) ? _spellAim : null;
  }

  /** Lets the aimed support spell go. */
  private castAimedSpell(): void {
    const { spell, sticky, since } = this.spellAim;
    this.spellAim.stop();
    if (!spell || !this.aimedSpell()) return;
    const tap = !sticky && performance.now() - since < SPELL_TAP_MS;
    const aim = this.spellPointer();
    const move = this.readMobaMoveInput();
    // A tap keeps its quick meaning: Flash the way the hero runs, Execute and Smite on the best target.
    if (!aim || (tap && (spell !== 'flash' || Math.hypot(move.x, move.z) > 0.05))) {
      this.triggerMobaSummonerSpell();
      return;
    }
    const dir = spellDirection(this.p1.position, aim);
    if (!dir) {
      this.triggerMobaSummonerSpell();
      return;
    }
    this.emitMobaAction({
      type: 'moba_cast_summoner', dirX: dir.x, dirZ: dir.z,
      ...(spell === 'flash' ? {} : { aimX: aim.x, aimZ: aim.z }),
    });
    this.sound.playUiClick(1.18);
    this.emitHudImmediate();
  }

  /** Every frame while a support spell is being aimed. */
  private stepSpellAim(dt: number): void {
    const { spell, sticky, since } = this.spellAim;
    if (!spell) return;
    if (this.aimedSpell() !== spell || this.aimOwner || this.tacticalShopOpen) {
      this.spellAim.stop();
      return;
    }
    // A tap shows nothing, so quick casts do not flicker.
    if (!sticky && performance.now() - since < SPELL_TAP_MS * 0.6) return;
    const me = this.p1.position, aim = this.spellPointer();
    let target: SpellFoe | null = null;
    if (aim && spell !== 'flash') {
      const team = this.onlineLocalTeam, foes: SpellFoe[] = [];
      for (const h of this.mobaHeroes) {
        if (h.team !== team && h.alive && !h.passive?.phased && h.visibleToViewer !== false) foes.push({ x: h.x, z: h.z, what: 'hero' });
      }
      for (const m of this.mobaMinions) if (m.team !== team && m.hp > 0) foes.push({ x: m.x, z: m.z, what: 'minion' });
      for (const m of this.mobaMonsters) if (m.alive) foes.push({ x: m.x, z: m.z, what: 'monster' });
      target = spellTarget(spell, this.mobaHeroes.find((h) => h.uid === this.mobaLocalUid)?.level ?? 1, me, aim, foes);
    }
    this.spellAim.show(me, aim, target, this.mobaArena?.sampleGroundY(me.x, me.z) ?? 0, dt);
  }

  /** The button on the screen. */
  public pressMobaSummonerSpell(): void {
    this.beginSpellAim(true);
  }

  public triggerMobaSummonerSpell(): void {
    if (!this.isMobaRiftMode() || !this.mobaRiftActive || this.phase !== 'playing' || !this.p1) {
      return;
    }
    if (this.p1RespawnTimer > 0 || this.p1.hp <= 0 || this.p1.state === 'ko') return;

    const move=this.readMobaMoveInput();
    const { x: dirX, z: dirZ } = this.p1.activeAttack && Math.hypot(move.x,move.z)<.05
      ? {x:Math.sin(this.p1.castAimYaw),z:Math.cos(this.p1.castAimYaw)} : this.resolveMobaAimDir();

    this.emitMobaAction({ type: 'moba_cast_summoner', dirX, dirZ });
    this.sound.playUiClick(1.18);
    this.emitHudImmediate();
  }

  public toggleMobaCameraLock(): void {
    if (!this.isMobaRiftMode()) return;
    if (this.mobaCameraPeekTarget !== null) {
      this.mobaCameraPeekTarget = null;
      this.cameraRig?.setTacticalPeekTarget(null);
      this.cameraRig.setMobaCameraLocked(true, this.p1?.position);
      this.sound.playUiClick(1.15);
      this.emitHudImmediate();
      return;
    }
    const nextLocked = !this.cameraRig.isMobaCameraLocked();
    this.cameraRig.setMobaCameraLocked(nextLocked, nextLocked ? this.p1?.position : undefined);
    this.sound.playUiClick(nextLocked ? 1.15 : 0.95);
    this.emitHudImmediate();
  }

  public rotateMobaCameraStep(yawDeg: number, pitchDeg = 0): void {
    if (!this.isMobaRiftMode()) return;
    this.cameraRig.rotateMobaCamera(yawDeg, pitchDeg);
    this.emitHudImmediate();
  }

  public resetMobaCameraView(): void {
    if (!this.isMobaRiftMode()) return;
    this.mobaCameraPeekTarget = null;
    this.cameraRig?.setTacticalPeekTarget(null);
    this.cameraRig.resetMobaCamera(this.p1?.position);
    this.sound.playUiClick(1.1);
    this.emitHudImmediate();
  }

  public adjustMobaCameraZoom(delta: number): void {
    if (!this.isMobaRiftMode()) return;
    this.cameraRig.adjustMobaZoom(delta);
    this.emitHudImmediate();
  }

  public setMobaCameraZoom(dist: number): void {
    if (!this.isMobaRiftMode()) return;
    this.cameraRig.setMobaZoom(dist);
    this.emitHudImmediate();
  }

  public setMobaCameraFollowHeading(enabled: boolean): void {
    this.cameraRig.setMobaFollowHeading(enabled);
    this.emitHudImmediate();
  }

  public toggleMobaCameraFollowHeading(): boolean {
    const next = !this.cameraRig.isMobaFollowHeading();
    this.cameraRig.setMobaFollowHeading(next);
    this.sound.playUiClick(next ? 1.15 : 0.95);
    this.emitHudImmediate();
    return next;
  }

  /** 5v5: where the own hero stands with the joint ultimate: partners, votes, and who was drawn to aim. */
  private unionState(): MobaRiftHudSnapshot['allyUnion'] {
    const me = this.mobaHeroByUid.get(this.mobaLocalUid), currentRage = Math.round(this.p1?.rage ?? 0);
    const up = !!(me?.alive && this.p1 && this.p1RespawnTimer <= 0 && this.p1.hp > 0 && this.p1.state !== 'ko');
    const nearbyAllies: MobaRiftHudSnapshot['allyUnion']['nearbyAllies'] = [];
    let chooser = '', ms = 0;
    for (const h of up ? this.mobaHeroes : []) {
      if (h.team !== this.onlineLocalTeam || !h.alive) continue;
      if (h.unionPact) { ms = h.unionPact.ms; if (h.unionPact.chooser) chooser = h.username; }
      if (h.uid === this.mobaLocalUid) continue;
      const at = this.mobaFighters.get(h.uid)?.position ?? h, dist = Math.hypot(at.x - this.p1.position.x, at.z - this.p1.position.z);
      if (dist > UNION.gather) continue;
      nearbyAllies.push({ uid: h.uid, fighterId: h.fighterId, username: h.username, dist: Number(dist.toFixed(1)), rage: Math.round(h.rage ?? 0),
        ready: (h.rage ?? 0) >= UNION.rage && h.level >= UNION.level, voted: !!h.unionCall || !!h.unionPact, close: dist <= UNION.near });
    }
    nearbyAllies.sort((a, b) => Number(b.voted) - Number(a.voted) || Number(b.ready) - Number(a.ready) || a.dist - b.dist);
    const coolSec = me?.unionWait ?? 0, ready = up && !coolSec && currentRage >= UNION.rage && (me?.level ?? 1) >= UNION.level && nearbyAllies.filter((a) => a.ready).length >= UNION.size - 1;
    const art = this.unionTrio(me?.unionPact ? [] : [this.mobaLocalUid, ...nearbyAllies.slice(0, 2).map((a) => a.uid)]), way = art && UNION_GROUND[art.finale];
    return { ready, art: art && way ? { vi: art.vi, en: art.en, wayVi: way.vi, wayEn: way.en } : null, requiredRage: UNION.rage, currentRage, coolSec, voted: !!me?.unionCall, pact: me?.unionPact ? { ms, mine: me.unionPact.chooser, chooser } : null, nearbyAllies: nearbyAllies.slice(0, UNION.size - 1) };
  }

  /** T in the 5v5: agrees to the joint ultimate, or takes the aim up again. False: nothing to agree to, the key does what it always does. */
  public triggerMobaAllyUnionUltimate(): boolean {
    if (!this.isMobaRiftMode() || !this.mobaRiftActive || this.phase !== 'playing' || !this.p1) return false;
    const u = this.unionState();
    if (u.pact) {
      if (u.pact.mine) this.beginUnionAim();
      return true;
    }
    if (u.voted) return true;
    if (!u.ready) return false;
    this.sound.unlock();
    this.sound.playUiClick(1.3);
    this.emitLocalCombatSyncNow();
    this.emitMobaAction({ type: 'moba_union' });
    this.emitHudImmediate();
    return true;
  }

  /** The joint art of the three who have agreed, or of the three who could. */
  private unionTrio(ready: readonly string[] = []) {
    const who = this.mobaHeroes.filter((h) => h.team === this.onlineLocalTeam && (ready.length ? ready.includes(h.uid) : h.unionPact));
    return who.length === UNION.size ? unionArt(who.map((h) => ({ id: h.fighterId, form: h.formIndex, snake: h.subMode === 'snakeman' }))) : null;
  }

  private beginUnionAim(): void {
    if (this.unionAim || !this.canAimUltimate(this.p1)) return;
    this.cancelUltimateAim();
    this.spellAim.stop();
    this.p1Buffer.clear();
    this.pendingMobaRightClick = null;
    this.mobaOrbitDragging = false;
    this.aimOwner = this.p1;
    this.aimForm = this.p1.currentForm.id + this.p1.subMode;
    this.unionAim = true;
    this.unionAimSpec = unionSpec(0, this.unionTrio()?.finale ?? 'nova');
    this.aimView.start(this.unionAimSpec, true, MOBA_MAP_CONFIG.halfSize - 2, (x, z) => this.mobaArena?.sampleGroundY(x, z) ?? 0);
    this.aimView.frame(this.cameraRig.camera, this.p1.position, 0);
    this.sound.playTransformBurst(0);
  }

  /** The aim opens by itself for the one who was drawn, once; closed by hand, T opens it again. */
  private syncUnionAim(): void {
    const mine = !!this.mobaHeroByUid.get(this.mobaLocalUid)?.unionPact?.chooser;
    if (!mine) {
      if (this.unionAim) this.cancelUltimateAim();
      this.unionAimShown = false;
    } else if (!this.unionAimShown) {
      this.beginUnionAim();
      this.unionAimShown = this.unionAim;
    }
  }

  private playUnion(ev: MobaEventNetPayload): void {
    const net = ev.union;
    if (!net || typeof ev.x !== 'number' || typeof ev.z !== 'number') return;
    const uids = net.members.map((m) => m.uid), late = Math.max(0, ...uids.map((uid) => this.mobaHeroByUid.get(uid)?.ultimateAim?.elapsed ?? 0));
    if (late > UNION.blow) return;
    const own = uids.includes(this.mobaLocalUid), to = { x: ev.x, y: this.mobaArena?.sampleGroundY(ev.x, ev.z) ?? 0, z: ev.z };
    this.unionStage.start(String(net.started), net, (ev.detailKey ?? 'nova') as UnionFinale, to, uids.map((uid) => this.mobaFighterMeta.get(uid)?.fighter), own, ev.team !== this.onlineLocalTeam, late);
    if (own) this.cancelUltimateAim();
    this.emitHudImmediate();
  }

  public clearOnlineMode(emit = true): void {
    this.disposeMobaRift();
    this.onlineMode = null;
    this.onlineLocalTeam = 1;
    this.onlineLocalUid = '';
    this.onlineLocalSlot = 1;
    this.isOnlineHumanOpponent = false;
    this.onlineRelayState = null;
    this.onlineRelayLocalIdx = 0;
    this.onlineRelayLastSwapNoticeAtMs = 0;
    this.onlineRelayWasLocalActive = true;
    this.onlineRelayBotMatch = false;
    this.localRelayBotMode = 'none';
    this.localRelayMembers = [];
    this.localRelayTeam1ActiveIdx = 0;
    this.localRelayTeam2ActiveIdx = 0;
    this.resetOnlineSyncState();
    this.p2UltPreCastHp = null;
    this.lastRemoteUltCastAtMs = 0;
    this.bossRaidHud = null;
    this.treasureRushHud = null;
    this.p2OverrideShip = null;
    this.pendingNavalSalvos.length = 0;
    this.activeNavalBarrageBanner = null;
    this.arena?.syncBossTelegraphs(null);
    this.arena?.syncTreasureZones(null);
    this.tacticalBattlefield.active = false;
    this.mobaBattlefield.active = false;
    this.mobaCameraPeekTarget = null;
    this.cameraRig?.setTacticalPeekTarget(null);
    this.syncArenaTwinStrongholds(null);
    this.syncArenaMobaBattlefield(null);
    this.syncArenaScaleForCurrentMode();
    if (emit) this.emitHud();
  }

  private syncArenaScaleForCurrentMode(): void {
    if (this.isMobaRiftMode() && this.phase !== 'title') {
      setActiveArenaRadius(180);
      this.rapierWorld.setArenaRadius(56);
      this.cameraRig?.setWideArenaMode(false);
      return;
    }
    const scale =
      this.phase === 'title' || this.isRelayDuelMode()
        ? 1.0
        : computeArenaScaleForMode(this.teamFormat, this.onlineMode);
    if (this.arena) {
      this.arena.setArenaScale(scale);
    }
    this.rapierWorld.setArenaRadius(getActiveArenaRadius());
    this.cameraRig?.setWideArenaMode(scale > 1.15);
    this.cameraRig?.setSharedScreen(this.mode === '2p_local' && !this.onlineMode);
  }

  public selectSquadMember(
    teamSlot: 1 | 2,
    roleIdx: 0 | 1 | 2,
    id: CharacterId
  ): void {
    this.sound.unlock();
    const prevIds = teamSlot === 1 ? this.p1SquadIds : this.p2SquadIds;
    if (prevIds[roleIdx] === id) {
      this.showcaseFocus = teamSlot;
      return;
    }
    this.sound.playUiClick(teamSlot === 1 ? 1.0 : 1.15);
    const nextIds = assignSquadSlot(prevIds, roleIdx, id);
    if (teamSlot === 1) {
      this.p1SquadIds = nextIds;
      this.p1CharId = nextIds[0];
    } else {
      this.p2SquadIds = nextIds;
      this.p2CharId = nextIds[0];
    }
    this.showcaseFocus = teamSlot;
    if (this.p1Squad.length === 3 && this.p2Squad.length === 3) {
      this.replaceSingleSquadFighter(teamSlot, prevIds, nextIds);
    } else {
      this.rebuildFighters();
    }
    if (roleIdx === 0) {
      void this.refreshStudioModelOverrides(teamSlot);
    }
    if (!(this.backgroundThrottled && this.phase === 'title' && !this.inspectionStudio)) {
      const f = teamSlot === 1 ? this.p1 : this.p2;
      this.vfx.spawnShockwave(f.position, f.getFormAccentHex(), 0.8, 5.2, 0.35);
    }
    this.emitHud();
  }

  public selectCharacter(slot: 1 | 2, id: CharacterId): void {
    this.selectSquadMember(slot, 0, id);
  }

  public setStage(stage: StageId): void {
    this.sound.unlock();
    this.sound.playUiClick(1.09);
    this.stage = stage;
    if(!this.isMobaRiftMode())this.sound.changeBattleStage(this.stage);
    this.rapierWorld.resetStageBodies();
    if (this.arena) {
      this.arena.setStage(
        stage,
        this.scene,
        this.sunLight,
        this.hemiLight,
        this.rimLight
      );
      this.arena.spawnProps();
      this.arena.clearGroundCracks();
    }
    this.requestImmediateShadowUpdate();
    this.emitHud();
  }

  public setTeamFormat(fmt: TeamFormat): void {
    this.sound.unlock();
    this.sound.playUiClick(1.07);
    this.teamFormat = fmt;
    if (fmt === '1v1') {
      this.clearActiveAssists();
    }
    this.syncSquadVisibility();
    this.syncArenaScaleForCurrentMode();
    this.emitHud();
  }

  public setMode(mode: GameMode): void {
    this.sound.unlock();
    this.sound.playUiClick(1.05);
    this.mode = mode;
    this.emitHud();
  }

  public setDifficulty(diff: AIDifficulty): void {
    this.sound.unlock();
    this.sound.playUiClick(1.1);
    this.difficulty = diff;
    this.emitHud();
  }

  public setWeather(weather: WeatherId): void {
    this.sound.unlock();
    this.sound.playUiClick(1.08);
    this.weather = weather;
    this.weatherManualOverride = true;
    if (this.arena) {
      this.arena.applyWeather(
        weather,
        this.scene,
        this.sunLight,
        this.hemiLight,
        this.rimLight
      );
    }
    this.requestImmediateShadowUpdate();
    this.emitHud();
  }

  public setGraphicsQuality(quality: GraphicsQuality): void {
    this.sound.unlock();
    this.sound.playUiClick(1.12);
    this.graphicsQuality = quality;
    // Reset adaptive governor cleanly when the user selects a quality tier manually
    this.adaptiveTier = 0;
    this.pixelTier = 0;
    this.governorOverBudgetSec = 0;
    this.governorUnderBudgetSec = 0;
    this.governorWarmupSec = 1.5;
    this.governorRecoverPenaltySec = 0;
    this.composerBloomIntensity =
      quality === 'ultra' ? 0.36 : quality === 'high' ? 0.30 : 0.18;
    this.applyEffectiveRenderQuality(true);
    this.arena?.applyQuality(quality);
    this.mobaArena?.applyQuality(quality);
    this.emitHud();
  }

  public setTrainingDummyMode(mode: TrainingDummyMode): void {
    this.sound.unlock();
    this.sound.playUiClick(1.06);
    this.trainingDummyMode = mode;
    if (this.p2) this.p2.stopGuard();
    this.emitHud();
  }

  public setTrainingInfiniteCooldowns(enabled: boolean): void {
    this.sound.unlock();
    this.sound.playUiClick(1.04);
    this.trainingInfiniteCooldowns = enabled;
    if (enabled && this.p1) {
      this.p1.refillAll();
    }
    this.emitHud();
  }

  public toggleFreeCamera(): void {
    if (!this.cameraRig || !this.renderer) return;
    this.sound.unlock();
    this.sound.playUiClick(1.1);
    const next = !this.cameraRig.freeCameraEnabled;
    this.cameraRig.setFreeCamera(next, this.renderer.domElement);
    this.emitHud();
  }

  public setDummyFormTier(tier: number): void {
    if (!this.p2 || this.phase !== 'playing') return;
    this.sound.unlock();
    this.p2.tryTransform(tier, this.p1, true);
    this.emitHud();
  }

  /**
   * Training Lab 1-click scenario presets to test 3-Bar Rage, Crisis Awakening (<=35% HP),
   * Desperation Art (<=15% HP), and 20-Hit Combo Finisher immediately!
   */
  public applyTrainingPreset(
    preset:
      | 'max_rage'
      | 'awaken_35'
      | 'desperation_15'
      | 'combo_20'
      | 'area_change'
      | 'observation_test'
  ): void {
    if (!this.p1 || !this.p2 || this.phase !== 'playing') return;
    this.sound.unlock();
    this.sound.playUiClick(1.15);

    if (preset === 'max_rage') {
      for (const f of this.p1Squad) {
        if (f.hp <= 0) continue;
        f.rage = MAX_RAGE;
        f.haki = 100;
      }
      this.p1ShipRage = 96;
      this.vfx.spawnShockwave(this.p1.position, 0xfbbf24, 0.8, 5.2, 0.35);
      this.spawnFloatingText(
        this.p1.position,
        this.teamFormat === '3v3'
          ? 'MAX 300 NỘ TOÀN ĐỘI · SẴN SÀNG HỢP KÍCH!'
          : 'MAX 300 NỘ · NỘ THUYỀN 96%!',
        '#fde047',
        1.2
      );
    } else if (preset === 'awaken_35') {
      this.p1.isAwakened = false;
      this.p1.desperationReady = false;
      this.p1.desperationUsed = false;
      this.p1.hp = Math.round(this.p1.maxHp * 0.3);
      this.p1.trailHp = this.p1.hp;
      this.p1.rage = Math.max(this.p1.rage, 200);
      this.p1.checkAndTriggerHpThresholds();
      this.sound.setLowHpHeartbeat(false);
    } else if (preset === 'desperation_15') {
      this.p1.desperationReady = false;
      this.p1.desperationUsed = false;
      this.p1.hp = Math.round(this.p1.maxHp * 0.12);
      this.p1.trailHp = this.p1.hp;
      this.p1.checkAndTriggerHpThresholds();
      this.sound.setLowHpHeartbeat(true);
    } else if (preset === 'combo_20') {
      this.p1.comboHitCount = Math.max(20, this.p1.comboHitCount);
      this.p1.comboHitTimer = 4.5;
      this.p1.maxCombo = Math.max(this.p1.maxCombo, this.p1.comboHitCount);
      this.spawnFloatingText(
        this.p1.position,
        '20 HITS! · MỞ KẾT LIỄU [F]',
        '#facc15',
        1.22
      );
    } else if (preset === 'area_change') {
      this.areaChangeCooldown = 0;
      this.triggerAreaChange(this.p1, this.p2);
    } else if (preset === 'observation_test') {
      this.observationQte = null;
      this.cinematic = null;
      this.hakiClash.active = false;
      this.p1.activeAttack = null;
      this.p2.activeAttack = null;
      this.p1.state = 'idle';
      this.p2.state = 'idle';
      this.p1.stateTimer = 0;
      this.p2.stateTimer = 0;
      this.p1.invulnTimer = 0;
      this.p2.invulnTimer = 0;
      this.p1.position.set(-3.0, 0, 0);
      this.p2.position.set(3.0, 0, 0);
      this.p1.velocity.set(0, 0, 0);
      this.p2.velocity.set(0, 0, 0);
      this.p1.faceTarget(this.p2.position);
      this.p2.faceTarget(this.p1.position);
      this.p1.rig.root.position.copy(this.p1.position);
      this.p2.rig.root.position.copy(this.p2.position);
      this.p1.rig.root.rotation.y = this.p1.facingYaw;
      this.p2.rig.root.rotation.y = this.p2.facingYaw;
      this.p1.refillAll();
      this.p2.refillAll();
      this.p1.rage = MAX_RAGE;
      this.p2.rage = MAX_RAGE;
      this.p1.haki = 100;
      this.p2.haki = 100;
      this.p2.startSkill('O_ult', this.p1.position, true, true);
    }
    this.emitHud();
  }

  private isInteractiveObservationQtePaused(): boolean {
    const qte = this.observationQte;
    if (!qte?.active || qte.lockedNotice) return false;
    return (
      qte.phase === 'prompt' ||
      qte.phase === 'sequence' ||
      qte.phase === 'drag' ||
      qte.phase === 'timing'
    );
  }

  /** `touch`: a thumb needs longer than fingers that already rest on the keys. */
  public observationQteCommit(touch = false): void {
    const qte = this.observationQte;
    if (!qte?.active || qte.lockedNotice || qte.phase !== 'prompt') return;
    if (!this.hasAdvancedObservationHaki) {
      return;
    }
    const defender = qte.defenderSlot === 1 ? this.p1 : this.p2;
    if (!defender || defender.rage < 150) {
      this.observationQte = null;
      this.emitHud();
      return;
    }
    defender.rage = Math.max(0, defender.rage - 150);
    defender.haki = (defender.rage / MAX_RAGE) * 100;

    const pool = ['W', 'A', 'S', 'D'] as const;
    const seq: ('W' | 'A' | 'S' | 'D')[] = Array.from(
      { length: 4 },
      () => pool[Math.floor(Math.random() * pool.length)]
    );
    qte.phase = 'sequence';
    qte.stageDuration = touch ? 2.4 : 1.75;
    qte.stageTimeLeft = qte.stageDuration;
    qte.sequence = seq;
    qte.sequenceIndex = 0;
    this.sound.playHakiClash();
    this.emitHud();
  }

  /** One step of the direction sequence, from the keyboard or the on-screen arrows. */
  public observationQteDirection(dir: 'W' | 'A' | 'S' | 'D'): void {
    const qte = this.observationQte;
    if (!qte?.active || qte.phase !== 'sequence') return;
    if (dir !== qte.sequence[qte.sequenceIndex]) {
      this.failObservationQte();
      return;
    }
    qte.sequenceIndex += 1;
    this.sound.playUiClick(1.1 + qte.sequenceIndex * 0.12);
    if (qte.sequenceIndex >= qte.sequence.length) this.enterObservationDragPhase();
    this.emitHud();
  }

  private enterObservationDragPhase(): void {
    const qte = this.observationQte;
    if (!qte) return;
    qte.phase = 'drag';
    qte.stageDuration = 1.3;
    qte.stageTimeLeft = 1.3;
    qte.dragZoneStart = 0.45 + Math.random() * 0.33;
    qte.dragZoneEnd = qte.dragZoneStart + 0.16;
    qte.dragValue = 0;
    qte.holdingDragKey = false;
  }

  public observationQteDragStart(): void {
    const qte = this.observationQte;
    if (!qte?.active || qte.phase !== 'drag') return;
    this.sound.unlock();
  }

  public observationQteDragMove(v: number): void {
    const qte = this.observationQte;
    if (!qte?.active || qte.phase !== 'drag') return;
    qte.dragValue = THREE.MathUtils.clamp(v, 0, 1);
    this.emitHud();
  }

  public observationQteDragEnd(): void {
    const qte = this.observationQte;
    if (!qte?.active || qte.phase !== 'drag') return;
    qte.holdingDragKey = false;
    if (qte.dragValue >= qte.dragZoneStart && qte.dragValue <= qte.dragZoneEnd) {
      qte.phase = 'timing';
      qte.stageDuration = 1.1;
      qte.stageTimeLeft = 1.1;
      qte.timingRing = 1.0;
      qte.timingTargetMin = 0.3;
      qte.timingTargetMax = 0.42;
      this.sound.playUiClick(1.25);
      this.emitHud();
    } else {
      this.failObservationQte();
    }
  }

  public observationQteTimingTap(): void {
    const qte = this.observationQte;
    if (!qte?.active || qte.phase !== 'timing') return;
    if (
      qte.timingRing >= qte.timingTargetMin &&
      qte.timingRing <= qte.timingTargetMax
    ) {
      this.succeedObservationQte();
    } else {
      this.failObservationQte();
    }
  }

  private succeedObservationQte(): void {
    const qte = this.observationQte;
    if (!qte) return;
    const defender = qte.defenderSlot === 1 ? this.p1 : this.p2;
    const caster = qte.defenderSlot === 1 ? this.p2 : this.p1;
    qte.phase = 'success';
    qte.stageDuration = 0.75;
    qte.stageTimeLeft = 0.75;
    if (this.cinematic?.active) {
      this.cinematic.elapsed = Math.max(this.cinematic.elapsed, 1.56);
    }
    this.executeObservationDodge(defender, caster, true);
    this.emitHudImmediate();
  }

  private failObservationQte(): void {
    const qte = this.observationQte;
    if (!qte) return;
    const defenderSlot = qte.defenderSlot;
    qte.phase = 'fail';
    qte.stageDuration = 0.6;
    qte.stageTimeLeft = 0.6;
    if (this.cinematic?.active) {
      this.cinematic.elapsed = Math.max(this.cinematic.elapsed, 1.56);
    }
    if (this.onlineMode && defenderSlot === 1 && this.p1) {
      this.emitLocalCombatSyncNow({ ultimateDodged: false });
    }
    this.showBanner('THẤU THỊ TƯƠNG LAI THẤT BẠI!', 'CHIÊU CUỐI ĐỐI THỦ ĐANG ẬP TỚI!', '#ef4444');
    this.sound.playUiClick(0.68);
    this.emitHudImmediate();
  }

  private executeObservationDodge(
    defender: Fighter,
    caster: Fighter,
    emitOnlineSync = true
  ): void {
    defender.invulnTimer = Math.max(defender.invulnTimer, 2.8);
    defender.activeAttack = null;
    defender.state = 'dash';
    defender.stateTimer = 0.28;
    if (caster.activeAttack?.isUltimate) {
      caster.activeAttack.hitsRemaining = 0;
    }

    _dodgeDiffVec.copy(defender.position).sub(caster.position).setY(0);
    if (_dodgeDiffVec.lengthSq() < 0.01) _dodgeDiffVec.set(1, 0, 0);
    _dodgeDiffVec.normalize();
    const sideSign = Math.random() < 0.5 ? 1 : -1;
    const perpX = -_dodgeDiffVec.z * sideSign;
    const perpZ = _dodgeDiffVec.x * sideSign;

    _dodgeOriginVec.copy(defender.position);
    const blinkYaw = Math.atan2(perpX, perpZ);
    // Crimson Katakuri Future Sight flash + Cyan Soru afterimage vanish!
    this.vfx.spawnShockwave(_dodgeOriginVec, 0xe11d48, 0.78, 5.8, 0.44);
    this.vfx.spawnHakiLightningBurst(_dodgeOriginVec, 8, 0xe11d48);
    _dodgeConeVec.set(_dodgeOriginVec.x, _dodgeOriginVec.y + 1.2, _dodgeOriginVec.z);
    this.vfx.spawnSonicCone(_dodgeConeVec, blinkYaw, 0x22d3ee, 1.65, 18);
    this.vfx.spawnSoruVanishBurst(_dodgeOriginVec, 0x22d3ee);

    const actR = getActiveArenaRadius();
    defender.position.x = THREE.MathUtils.clamp(
      _dodgeOriginVec.x + perpX * 4.8,
      -actR + 2,
      actR - 2
    );
    defender.position.z = THREE.MathUtils.clamp(
      _dodgeOriginVec.z + perpZ * 4.8,
      -actR + 2,
      actR - 2
    );
    defender.velocity.set(0, 0, 0);
    defender.faceTarget(caster.position);
    defender.rig.root.position.copy(defender.position);
    defender.rig.root.rotation.y = defender.facingYaw;

    this.vfx.spawnShockwave(defender.position, 0x22d3ee, 0.92, 7.0, 0.48);
    this.vfx.spawnHakiLightningBurst(defender.position, 6, 0x22d3ee);
    this.vfx.spawnSoruVanishBurst(defender.position, 0xe11d48);
    this.sound.playPerfectParry();
    this.triggerChromaticPunch(0.0075, 0.26);
    this.slowMoTimer = 0.52;
    if (defender.slot === 1) {
      defender.stamina = Math.min(defender.maxStamina, defender.stamina + 25);
      this.tacticalBattlefield.p1DodgeBoostTimer = Math.max(
        this.tacticalBattlefield.p1DodgeBoostTimer,
        3.2
      );
      this.tacticalBattlefield.skillMetrics.observationDodges += 1;
      this.recomputeTacticalGrade();
    }
    this.spawnFloatingText(
      defender.position,
      '⚡ THẤU THỊ TƯƠNG LAI · NÉ HOÀN HẢO!',
      '#22d3ee',
      1.34,
      defender.slot === 1 ? '+25 TL · TĂNG TỐC & CÔNG!' : 'FUTURE SIGHT EVADE'
    );
    this.showBanner(
      'THẤU THỊ TƯƠNG LAI · NÉ HOÀN HẢO!',
      `${defender.spec.name.toUpperCase()} NÉ CHIÊU CUỐI (-150 NỘ)`,
      '#e11d48'
    );

    if (emitOnlineSync && this.onlineMode && defender.slot === 1) {
      this.emitLocalCombatSyncNow({ ultimateDodged: true });
    }
  }

  private updateObservationQte(dt: number): void {
    const qte = this.observationQte;
    if (!qte?.active) return;

    if (
      !Number.isFinite(qte.stageTimeLeft) ||
      (typeof qte.createdAtMs === 'number' && performance.now() - qte.createdAtMs > 7500)
    ) {
      this.observationQte = null;
      this.emitHudImmediate();
      return;
    }

    qte.stageTimeLeft = Math.max(0, qte.stageTimeLeft - dt);

    if (qte.phase === 'drag' && qte.holdingDragKey) {
      qte.dragValue = Math.min(1, qte.dragValue + 1.1 * dt);
    } else if (qte.phase === 'timing') {
      qte.timingRing = Math.max(
        0,
        qte.stageTimeLeft / Math.max(0.01, qte.stageDuration)
      );
    }

    if (qte.stageTimeLeft <= 0) {
      if (qte.phase === 'prompt') {
        const wasInteractivePrompt = !qte.lockedNotice;
        const defenderSlot = qte.defenderSlot;
        this.observationQte = null;
        if (wasInteractivePrompt) {
          if (this.cinematic?.active) {
            this.cinematic.elapsed = Math.max(this.cinematic.elapsed, 1.45);
          }
          if (this.onlineMode && defenderSlot === 1 && this.p1) {
            this.emitLocalCombatSyncNow({ ultimateDodged: false });
          }
        }
        this.emitHudImmediate();
      } else if (
        qte.phase === 'sequence' ||
        qte.phase === 'drag' ||
        qte.phase === 'timing'
      ) {
        this.failObservationQte();
      } else {
        this.observationQte = null;
        this.emitHudImmediate();
      }
    }
  }

  /**
   * Dedicated Jump Force Awakening Button (`[E]` for P1 / `NumpadEnter` for P2):
   * - At 50% Ready (`rage >= 150` or `haki >= 50`): steps up into Awakened Form!
   * - At 100% MAX AWAKENING (`rage >= 295` or `haki >= 98`): leaps straight to Apex Form (Gear 5 / King of Hell / Ifrit / Flame Dragon)!
   * - Plays `1.1s` dramatic slow-mo, `0.8s` I-frames, GSAP 150° low-angle orbit camera, Chromatic punch, and Rapier3D shockwave!
   */
  /** 3v3 [E]: spend a full Awaken bar on the next locked form, else step up an unlocked one. */
  private triggerMobaAwaken(): boolean {
    const me = this.mobaHeroes.find((h) => h.uid === this.mobaLocalUid);
    if (!me || !me.alive || !this.p1) return false;
    if (getMobaEarlyUnlockStatus(me).ready) {
      this.emitMobaAction({ type: 'moba_awaken_unlock' });
      return true;
    }
    const next = this.p1.formIndex + 1;
    if (next >= this.p1.spec.forms.length) return false;
    const ok = this.p1.tryTransform(next, this.p2, false);
    if (ok) {
      this.emitLocalCombatSyncNow();
      this.emitHud();
    }
    return ok;
  }

  /** Level-up / form-unlock feedback and the local form lock, driven by server snapshots. */
  private applyMobaProgression(
    mh: MobaHeroNetState,
    prev: MobaHeroNetState | undefined,
    f: Fighter,
    isLocal: boolean,
    visible: boolean
  ): void {
    // Fallback keeps forms usable against a server that does not send the field yet.
    const tier =
      mh.unlockedFormTier ??
      getMobaUnlockedFormTier(mh.fighterId, mh.level, mh.awakenUnlockTier ?? 0);
    if (isLocal) {
      f.riftSpeed = mh.walkSpeed ?? RIFT_WALK_SPEED;
      f.riftHaste = mh.hastePct ?? 0;
      f.riftAttackSpeed = mh.basicSpeedPct ?? 0;
      f.mobaUnlockedTier = tier;
      if (f.formIndex > tier) f.setFormIndex(tier, f.subMode);
    }
    if (!prev || !visible) return;
    const lang = getAppLanguage();
    if (mh.level > prev.level) {
      this.vfx.spawnMobaRespawnRing(f.position, 0xfacc15);
      this.vfx.spawnShockwave(f.position, 0xfacc15, 0.9, 6.2, 0.45);
      this.spawnFloatingText(
        f.position,
        translate(lang, 'moba.levelUp', { level: mh.level }),
        '#fde047',
        isLocal ? 1.35 : 0.95
      );
    }
    if (isLocal && tier > (prev.unlockedFormTier ?? tier)) {
      const form = f.spec.forms[tier];
      if (form) {
        this.sound.prepareVoices(f.spec.id, tier, false);
        this.vfx.spawnHakiLightningBurst(f.position, 10, 0xc026d3);
        this.spawnFloatingText(
          f.position,
          translate(lang, 'moba.formUnlocked', {
            form: getLocalizedFormName(form.id, form.name, lang),
          }),
          '#e879f9',
          1.2
        );
      }
    }
  }

  public triggerAwakenButton(teamSlot: 1 | 2): boolean {
    if (
      this.phase !== 'playing' ||
      this.hakiClash.active ||
      this.cinematic?.active ||
      this.roundTransitionTimer > 0
    ) {
      return false;
    }
    if (teamSlot === 1 && this.isMobaRiftMode()) return this.triggerMobaAwaken();

    const fighter = teamSlot === 1 ? this.p1 : this.p2;
    const opp = teamSlot === 1 ? this.p2 : this.p1;
    const infHaki = this.mode === 'training' && this.trainingInfiniteCooldowns && teamSlot === 1;

    const res = resolveAwakenButtonTier(
      fighter.spec,
      fighter.formIndex,
      fighter.rage,
      fighter.haki,
      infHaki,
      fighter.maxUnlockedFormTier
    );

    if (!res.canAwaken) {
      if (fighter.formIndex >= fighter.spec.forms.length - 1) {
        this.spawnFloatingText(
          fighter.position,
          getAppLanguage() === 'en'
            ? fillKeys('ALREADY IN THE FINAL FORM! (HOLD [{awaken}] TO STEP DOWN)', true)
            : fillKeys('ĐÃ ĐẠT DẠNG TỐI THƯỢNG! (GIỮ [{awaken}] HẠ CẤP)', false),
          '#fde047',
          0.95
        );
      } else {
        this.spawnFloatingText(
          fighter.position,
          getAppLanguage() === 'en'
            ? fillKeys('AWAKENING [{awaken}] NEEDS 50% RAGE!', true)
            : fillKeys('THỨC TỈNH [{awaken}] CẦN ÍT NHẤT 50% NỘ!', false),
          '#f59e0b',
          0.96
        );
      }
      return false;
    }

    if (res.isMaxAwakening && !infHaki) {
      fighter.haki = Math.max(fighter.haki, 100);
    }

    const ok = fighter.tryTransform(res.targetTier, opp, infHaki || res.isMaxAwakening);
    if (!ok) return false;

    fighter.invulnTimer = Math.max(fighter.invulnTimer, 0.85);
    this.slowMoTimer = Math.max(this.slowMoTimer, 0.52);
    this.triggerChromaticPunch(0.008, 0.28);
    this.cameraRig.triggerGsapAwakeningOrbit(
      fighter.position,
      fighter.facingYaw,
      1.1,
      fighter.getRenderedWorldHeight()
    );
    this.rapierWorld.spawnPhysicalDebrisBurst(
      fighter.position,
      10,
      0x94a3b8,
      fighter.getFormAccentHex(),
      14
    );
    this.rapierWorld.applyRadialShockwave(fighter.position, 14, 18);
    this.requestImmediateShadowUpdate();
    if (this.onlineMode && teamSlot === 1) {
      this.emitLocalCombatSyncNow();
    }
    this.emitHudImmediate();
    return true;
  }

  /**
   * Jump Force 3v3 Mid-Combo Tag Switch (`[V]` or `[Q]`):
   * Shares Team HP% & 3-Bar Rage Gauge while preserving each squad member's own Transformation & Moveset!
   */
  public tryTagSwitch(teamSlot: 1 | 2, benchOrder: 1 | 2 = 1): boolean {
    if (this.isMobaRiftMode()) return false;
    if (
      this.teamFormat !== '3v3' ||
      this.phase !== 'playing' ||
      this.hakiClash.active ||
      this.cinematic?.active ||
      this.roundTransitionTimer > 0
    ) {
      return false;
    }

    const freeCd = this.mode === 'training' && this.trainingInfiniteCooldowns;
    const cd = teamSlot === 1 ? this.p1SwitchCd : this.p2SwitchCd;
    if (!freeCd && cd > 0.05) return false;

    const squad = teamSlot === 1 ? this.p1Squad : this.p2Squad;
    if (squad.length < 2) return false;

    const activeIdx = teamSlot === 1 ? this.p1ActiveIdx : this.p2ActiveIdx;
    const out = squad[activeIdx];
    const opp = teamSlot === 1 ? this.p2 : this.p1;
    if (!out || out.state === 'ko' || out.state === 'ultimate') return false;

    const benchIndices = [0, 1, 2].filter(
      (idx) =>
        idx !== activeIdx &&
        idx < squad.length &&
        squad[idx].hp > 0 &&
        squad[idx].state !== 'ko'
    );
    const targetIdx = benchOrder === 2 && benchIndices[1] !== undefined ? benchIndices[1] : benchIndices[0];
    if (targetIdx === undefined) return false;

    const inc = squad[targetIdx];
    if (!inc || inc.hp <= 0 || inc.state === 'ko') return false;

    // If the incoming partner is currently performing an Assist, recall the assist cleanly
    if (teamSlot === 1 && this.p1Assist?.fighter === inc) {
      this.p1Assist = null;
    } else if (teamSlot === 2 && this.p2Assist?.fighter === inc) {
      this.p2Assist = null;
    }
    this.clearTripleTeamUltVisual();

    // Preserve each squad member's individual HP & 3-Bar Rage while carrying match stats & active combo/ship buffs!
    inc.roundsWon = out.roundsWon;
    inc.totalDamageDealt = out.totalDamageDealt;
    inc.maxCombo = out.maxCombo;
    inc.comboHitCount = out.comboHitCount;
    inc.comboDamage = out.comboDamage;
    inc.comboHitTimer = Math.max(out.comboHitTimer, out.comboHitCount > 0 ? 2.4 : 0);
    // Preserve active Ship buffs & debuffs across 3v3 Tag Switch
    inc.shipArmorBuffPct = Math.max(inc.shipArmorBuffPct, out.shipArmorBuffPct);
    inc.shipArmorBuffTimer = Math.max(inc.shipArmorBuffTimer, out.shipArmorBuffTimer);
    inc.shipAtkBuffPct = Math.max(inc.shipAtkBuffPct, out.shipAtkBuffPct);
    inc.shipAtkBuffTimer = Math.max(inc.shipAtkBuffTimer, out.shipAtkBuffTimer);
    inc.shipSpeedBuffPct = Math.max(inc.shipSpeedBuffPct, out.shipSpeedBuffPct);
    inc.shipSpeedBuffTimer = Math.max(inc.shipSpeedBuffTimer, out.shipSpeedBuffTimer);
    inc.shipPoisonDps = out.shipPoisonDps;
    inc.shipPoisonTimer = out.shipPoisonTimer;
    inc.shipPoisonDualBurn = out.shipPoisonDualBurn;
    inc.shipDefShredPct = out.shipDefShredPct;
    inc.shipDefShredTimer = out.shipDefShredTimer;

    // Portal burst on outgoing fighter
    this.vfx.spawnJumpForceTagBurst(out.position, out.getFormAccentHex());
    out.activeAttack = null;
    out.elasticLimbs?.cancelAll();
    out.stopGuard();
    out.rig.setLimbStretch('none', 1);
    out.velocity.set(0, 0, 0);
    out.state = 'idle';
    if (teamSlot === 1) {
      this.sound.prepareVoices(inc.spec.id, inc.formIndex, inc.subMode === 'snakeman');
      this.sound.setLowHpHeartbeat(inc.hp > 0 && inc.hp / Math.max(1, inc.maxHp) <= 0.15);
      if (inc.currentForm?.id === 'luffy_gear5') {
        this.sound.startGear5Drums();
      } else {
        this.sound.stopGear5Drums();
      }
    }

    // In 3v3 MOBA, switching swaps live camera & control straight to that teammate's 3D lane position!
    if (this.mobaBattlefield.active) {
      inc.position.y = Math.max(0, inc.position.y);
      inc.velocity.set(0, 0, 0);
      inc.activeAttack = null;
      inc.state = inc.position.y > 0.2 ? 'jump' : 'idle';
      inc.invulnTimer = Math.max(inc.invulnTimer, 0.45);
      inc.stamina = Math.max(inc.stamina, inc.maxStamina * 0.65);
      inc.rig.applyFormVisual(inc.formIndex, inc.subMode);
      inc.syncScale();
      inc.rig.root.position.copy(inc.position);
      inc.rig.root.rotation.y = inc.facingYaw;
    } else {
      // Warp incoming fighter onto opponent's flank for seamless mid-combo continuation!
      const distToOpp = out.position.distanceTo(opp.position);
      if (distToOpp < 12.5) {
        const flankDir = _scratchVecA.copy(out.position).sub(opp.position).setY(0);
        if (flankDir.lengthSq() < 0.01) flankDir.set(teamSlot === 1 ? -1 : 1, 0, 0);
        flankDir.normalize();
        const actR = getActiveArenaRadius();
        inc.position.set(
          THREE.MathUtils.clamp(opp.position.x + flankDir.x * 2.7, -actR + 2, actR - 2),
          Math.max(0, opp.position.y * 0.65),
          THREE.MathUtils.clamp(opp.position.z + flankDir.z * 2.7, -actR + 2, actR - 2)
        );
      } else {
        inc.position.copy(out.position);
        inc.position.y = Math.max(0, out.position.y);
      }

      inc.velocity.set(0, 0, 0);
      inc.activeAttack = null;
      inc.state = inc.position.y > 0.2 ? 'jump' : 'idle';
      inc.invulnTimer = 0.45;
      inc.stamina = Math.max(inc.stamina, inc.maxStamina * 0.65);
      inc.faceTarget(opp.position);
      inc.rig.applyFormVisual(inc.formIndex, inc.subMode);
      inc.syncScale();
      inc.rig.root.position.copy(inc.position);
      inc.rig.root.rotation.y = inc.facingYaw;
    }

    if (teamSlot === 1) {
      this.p1ActiveIdx = targetIdx;
      this.p1 = inc;
      this.p1CharId = inc.spec.id;
      this.p1SwitchCd = freeCd ? 0.35 : TAG_SWITCH_COOLDOWN_SEC;
      if (this.tacticalBattlefield.active) {
        this.p1RecentAssistWindowSec = Math.max(this.p1RecentAssistWindowSec, 6.0);
      }
    } else {
      this.p2ActiveIdx = targetIdx;
      this.p2 = inc;
      this.p2CharId = inc.spec.id;
      this.p2SwitchCd = TAG_SWITCH_COOLDOWN_SEC;
      if (this.tacticalBattlefield.active) {
        this.p2RecentAssistWindowSec = Math.max(this.p2RecentAssistWindowSec, 6.0);
      }
    }

    this.syncSquadVisibility();
    void this.refreshStudioModelOverrides(teamSlot);
    this.requestImmediateShadowUpdate();
    this.vfx.spawnJumpForceTagBurst(inc.position, inc.getFormAccentHex());
    this.sound.playDash();
    this.cameraRig.addTrauma(0.32);

    // Immediately chain into a Soru Dash Strike toward the opponent!
    inc.startComboMove('soru_dash_strike', null, opp.position);
    this.spawnFloatingText(
      inc.position,
      `SWITCH! · ${calloutName(inc.spec.name)}`,
      '#38bdf8',
      1.18
    );
    if (this.onlineMode && teamSlot === 1) {
      this.emitLocalCombatSyncNow();
    }
    this.emitHudImmediate();
    return true;
  }

  /**
   * Jump Force 3v3 Partner Assist (`[L]` by default):
   * Summons bench partner #1 in their remembered Form to unleash their signature Assist Skill alongside you!
   */
  public tryCallAssist(teamSlot: 1 | 2): boolean {
    if (this.isMobaRiftMode()) return false;
    if (
      this.teamFormat !== '3v3' ||
      this.phase !== 'playing' ||
      this.hakiClash.active ||
      this.cinematic?.active ||
      this.roundTransitionTimer > 0
    ) {
      return false;
    }

    const freeCd = this.mode === 'training' && this.trainingInfiniteCooldowns;
    if (teamSlot === 1) {
      if (this.p1Assist || (!freeCd && this.p1AssistCd > 0.05)) return false;
    } else {
      if (this.p2Assist || this.p2AssistCd > 0.05) return false;
    }

    const squad = teamSlot === 1 ? this.p1Squad : this.p2Squad;
    const activeIdx = teamSlot === 1 ? this.p1ActiveIdx : this.p2ActiveIdx;
    const partnerIdx = [0, 1, 2].find(
      (idx) =>
        idx !== activeIdx &&
        idx < squad.length &&
        squad[idx].hp > 0 &&
        squad[idx].state !== 'ko'
    );
    if (partnerIdx === undefined) return false;

    const lead = teamSlot === 1 ? this.p1 : this.p2;
    const opp = teamSlot === 1 ? this.p2 : this.p1;
    const partner = squad[partnerIdx];
    if (!partner || partner.hp <= 0 || lead.state === 'ko') return false;
    this.clearTripleTeamUltVisual();

    // Spawn partner slightly beside the active fighter facing the opponent
    const sideAngle = lead.facingYaw + (teamSlot === 1 ? 0.72 : -0.72);
    const actR = getActiveArenaRadius();
    const sx = THREE.MathUtils.clamp(
      lead.position.x + Math.sin(sideAngle) * 2.35,
      -actR + 2.2,
      actR - 2.2
    );
    const sz = THREE.MathUtils.clamp(
      lead.position.z + Math.cos(sideAngle) * 2.35,
      -actR + 2.2,
      actR - 2.2
    );

    partner.position.set(sx, 0, sz);
    partner.velocity.set(0, 0, 0);
    partner.activeAttack = null;
    partner.state = 'idle';
    partner.invulnTimer = 1.35;
    partner.isAwakened = lead.isAwakened;
    partner.faceTarget(opp.position);
    partner.rig.applyFormVisual(partner.formIndex, partner.subMode);
    partner.syncScale();
    partner.rig.root.position.copy(partner.position);
    partner.rig.root.rotation.y = partner.facingYaw;

    if (teamSlot === 1) {
      this.p1Assist = { fighter: partner, timer: 1.15 };
      this.p1AssistCd = freeCd ? 0.5 : PARTNER_ASSIST_COOLDOWN_SEC;
      if (this.tacticalBattlefield.active) {
        this.p1RecentAssistWindowSec = Math.max(this.p1RecentAssistWindowSec, 6.0);
      }
    } else {
      this.p2Assist = { fighter: partner, timer: 1.15 };
      this.p2AssistCd = PARTNER_ASSIST_COOLDOWN_SEC;
      if (this.tacticalBattlefield.active) {
        this.p2RecentAssistWindowSec = Math.max(this.p2RecentAssistWindowSec, 6.0);
      }
    }

    this.syncSquadVisibility();
    partner.startSkill('W_U', opp.position, true, true);
    this.vfx.spawnJumpForceTagBurst(partner.position, partner.getFormAccentHex());
    this.sound.playDash();
    this.spawnFloatingText(
      partner.position,
      `ASSIST! · ${calloutName(partner.spec.name)}`,
      '#fbbf24',
      1.12
    );
    this.emitHud();
    return true;
  }

  private grantFighterRage(fighter: Fighter, amount: number, mirrorBench = true): void {
    if (amount <= 0) return;
    const ownsObjA =
      this.tacticalBattlefield.active &&
      this.tacticalBattlefield.objectives[0].ownerTeam === fighter.slot;
    const boostedAmount = ownsObjA ? amount * 1.35 : amount;
    fighter.addRage(boostedAmount);
    if (!mirrorBench || !this.isUnionSquadMode()) return;
    const squad = fighter.slot === 1 ? this.p1Squad : this.p2Squad;
    const lead = fighter.slot === 1 ? this.p1 : this.p2;
    if (fighter !== lead) return;
    for (const mate of squad) {
      if (mate !== lead && mate.hp > 0 && mate.state !== 'ko') {
        mate.addRage(boostedAmount * 0.55);
      }
    }
  }

  private resolveUnionSquad(teamSlot: 1 | 2): Fighter[] {
    if (!this.isUnionSquadMode()) return [];
    if (this.onlineMode === 'COOP_BOSS_RAID' && teamSlot === 2) return [];
    const squad = teamSlot === 1 ? this.p1Squad : this.p2Squad;
    const lead = teamSlot === 1 ? this.p1 : this.p2;
    if (!lead || lead.hp <= 0 || lead.state === 'ko') return [];
    const livingPartners = squad.filter((f) => f !== lead && f.hp > 0 && f.state !== 'ko');
    if (this.onlineMode === 'TREASURE_RUSH_2V2') {
      return livingPartners.length >= 1 ? [lead, livingPartners[0]] : [];
    }
    if (livingPartners.length >= 2) {
      return [lead, livingPartners[0], livingPartners[1]];
    }
    if (livingPartners.length === 1) {
      return [lead, livingPartners[0]];
    }
    return [];
  }

  private getTeamUltimateStatus(teamSlot: 1 | 2): {
    canTeamUltimate: boolean;
    teamUltChargePct: number;
  } {
    const unionSquad = this.resolveUnionSquad(teamSlot);
    if (unionSquad.length < 2) {
      return { canTeamUltimate: false, teamUltChargePct: 0 };
    }
    const freeCost =
      teamSlot === 1 && this.mode === 'training' && this.trainingInfiniteCooldowns;
    const minRage = Math.min(...unionSquad.map((f) => Math.min(MAX_RAGE, Math.max(0, f.rage))));
    const teamUltChargePct = freeCost ? 100 : Math.round(minRage / 3);
    const lead = unionSquad[0];
    const opp = teamSlot === 1 ? this.p2 : this.p1;
    const canTeamUltimate =
      this.phase === 'playing' &&
      !this.hakiClash.active &&
      !this.cinematic?.active &&
      !this.observationQte?.active &&
      this.roundTransitionTimer <= 0 &&
      Boolean(lead && opp && opp.hp > 0 && lead.canAct()) &&
      (freeCost || unionSquad.every((f) => f.rage >= MAX_RAGE));
    return { canTeamUltimate, teamUltChargePct };
  }

  /**
   * Joint ultimate of the duel team (T, Q+E+R together, or the button): three heroes, or two when one has fallen.
   * First its ground is chosen, a line, a fan or a disc, whatever the trio's art asks for; then `strikeTeamUnion`.
   */
  public triggerTripleTeamUltimate(teamSlot: 1 | 2): boolean {
    if (this.unionAim) {
      this.cancelUltimateAim();
      return true;
    }
    const squad = this.readyUnionSquad(teamSlot);
    if (!squad) return false;
    const { finale } = this.duelUnionArt(squad), ground = duelGround(finale), spec = unionSpec(0, finale, ground);
    const lead = squad[0], opp = teamSlot === 1 ? this.p2 : this.p1, edge = getActiveArenaRadius() - 1.2;
    if (teamSlot === 1 && !this.touchControls && this.canAimUltimate(lead)) {
      this.cancelUltimateAim();
      this.spellAim.stop();
      this.p1Buffer.clear();
      this.skillChains.reset();
      this.mouseChains.reset();
      this.aimOwner = lead;
      this.aimForm = lead.currentForm.id + lead.subMode;
      this.unionAim = true;
      this.unionAimSpec = spec;
      this.aimView.start(spec, false, edge, () => 0);
      this.aimView.frame(this.cameraRig.camera, lead.position, 0);
      this.sound.playTransformBurst(0);
      this.spawnFloatingText(lead.position, getAppLanguage() === 'en' ? `${ground.en} · click to strike` : `${ground.vi} · bấm chuột để đánh`, '#fde047', 1);
      this.emitHudImmediate();
      return true;
    }
    // Nobody aims: at the opponent, as far as it reaches.
    const dx = opp.position.x - lead.position.x, dz = opp.position.z - lead.position.z, far = Math.hypot(dx, dz) || 1, k = Math.min(1, (spec.range - 0.1) / far);
    const cast = aimUltimate(spec, lead.position, { x: lead.position.x + dx * k, z: lead.position.z + dz * k }, getActiveArenaRadius() + 1, false);
    return !!cast && this.strikeTeamUnion(teamSlot, cast);
  }

  private duelUnionArt(squad: readonly Fighter[]) {
    return unionArt(squad.map((f) => ({ id: f.spec.id, form: f.formIndex, snake: f.subMode === 'snakeman' })));
  }

  /** The heroes who could strike together at this moment, or null. */
  private readyUnionSquad(teamSlot: 1 | 2): Fighter[] | null {
    if (
      !this.isUnionSquadMode() ||
      this.phase !== 'playing' ||
      this.hakiClash.active ||
      this.cinematic?.active ||
      this.tripleTeamUltVisual ||
      this.observationQte?.active ||
      this.roundTransitionTimer > 0
    ) {
      return null;
    }
    const squad = this.resolveUnionSquad(teamSlot), opp = teamSlot === 1 ? this.p2 : this.p1;
    if (squad.length < 2 || !opp || opp.hp <= 0 || !squad[0].canAct()) return null;
    const freeCost = teamSlot === 1 && this.mode === 'training' && this.trainingInfiniteCooldowns;
    return freeCost || squad.every((f) => f.rage >= MAX_RAGE) ? squad : null;
  }

  /** All of them step up side by side, send out their strengths in three colours, and strike the chosen ground as one. */
  private strikeTeamUnion(teamSlot: 1 | 2, cast: UltimateCast): boolean {
    const unionSquad = this.readyUnionSquad(teamSlot);
    if (!unionSquad) return false;
    const lead = unionSquad[0];
    const partners = unionSquad.slice(1);
    const isTriple = unionSquad.length >= 3;
    const opp = teamSlot === 1 ? this.p2 : this.p1;
    const freeCost = teamSlot === 1 && this.mode === 'training' && this.trainingInfiniteCooldowns;

    if (!freeCost) {
      for (const f of unionSquad) {
        f.rage = Math.max(0, f.rage - MAX_RAGE);
        f.haki = Math.max(0, (f.rage / MAX_RAGE) * 100);
      }
    }

    // Recall active assist & any prior union visual cleanly
    if (teamSlot === 1 && this.p1Assist) {
      this.p1Assist.fighter.activeAttack = null;
      this.p1Assist.fighter.elasticLimbs?.cancelAll();
      this.p1Assist = null;
    } else if (teamSlot === 2 && this.p2Assist) {
      this.p2Assist.fighter.activeAttack = null;
      this.p2Assist.fighter.elasticLimbs?.cancelAll();
      this.p2Assist = null;
    }
    this.clearTripleTeamUltVisual();

    // The partners appear beside the one who fights, who stays where they are.
    const actR = getActiveArenaRadius() - 1.6, groundY = Math.max(0, lead.position.y), { x: ox, z: oz } = cast.origin;
    const way = Math.hypot(cast.target.x - ox, cast.target.z - oz);
    if (way > 0.4) _fwdVec.set((cast.target.x - ox) / way, 0, (cast.target.z - oz) / way);
    else _fwdVec.set(Math.sin(lead.facingYaw), 0, Math.cos(lead.facingYaw));
    _rightVec.set(_fwdVec.z, 0, -_fwdVec.x);
    _hitPosVec.set(ox + _fwdVec.x * Math.max(3, way), 0, oz + _fwdVec.z * Math.max(3, way));
    const maxUnionHeight = Math.max(...unionSquad.map((h) => h.getRenderedWorldHeight()));
    const beside = Math.max(2.9, 0.75 * maxUnionHeight);
    const unionPoses: ReadonlyArray<'beam_cast_ult' | 'overhead_cleave' | 'sky_summon_ult'> = isTriple
      ? ['beam_cast_ult', 'overhead_cleave', 'sky_summon_ult']
      : ['beam_cast_ult', 'sky_summon_ult'];
    const unionDuration = UNION.blow + 1.1;
    const unionLabelPlain = isTriple ? 'Hợp Kích Tam Tướng' : 'Hợp Kích Song Tướng';

    for (let i = 0; i < unionSquad.length; i++) {
      const hero = unionSquad[i];
      const poseStyle = unionPoses[i % unionPoses.length];
      if (i) {
        const side = i === 1 ? -beside : beside;
        const x = ox + _rightVec.x * side - _fwdVec.x * 0.6, z = oz + _rightVec.z * side - _fwdVec.z * 0.6, out = Math.max(1, Math.hypot(x, z) / actR);
        hero.position.set(x / out, groundY, z / out);
      }
      hero.velocity.set(0, 0, 0);
      hero.faceTarget(_hitPosVec);
      hero.rig.applyFormVisual(hero.formIndex, hero.subMode);
      hero.syncScale();
      hero.rig.root.position.copy(hero.position);
      hero.rig.root.rotation.y = hero.facingYaw;

      this.vfx.spawnJumpForceTagBurst(hero.position, hero.getFormAccentHex());
      this.vfx.spawnShockwave(hero.position, hero.getFormAccentHex(), 0.7, 4.8, 0.42);
      if (!hero.hasExternalAvatar() && hasManifestModel(hero.spec.id)) {
        void this.preloadSquadBenchAvatars(teamSlot);
      }

      hero.stopGuard();
      hero.invulnTimer = unionDuration + 0.15;
      hero.state = 'ultimate';
      hero.lastMoveLabel = unionLabelPlain;
      hero.activeAttack = {
        label: unionLabelPlain,
        isSkill: true,
        isUltimate: true,
        motionStyle: poseStyle,
        damage: 0,
        range: 0,
        knockback: 0,
        launchY: 0,
        guardDamage: 0,
        hakiGain: 0,
        unblockable: true,
        guardBreak: true,
        superArmor: true,
        burn: false,
        hakiLightning: true,
        groundSlam: false,
        groundSlamTriggered: true,
        hitstopKey: 'ultimate',
        startupSec: 1.75,
        activeSec: UNION.blow - 1.75,
        recoverySec: 0.95,
        elapsed: 0,
        hitsRemaining: 0,
        hitInterval: 0.1,
        nextHitTime: 99,
        didHitEnemy: true,
        projectileFired: true,
        reflectsProjectiles: false,
        limbStretch: 'none',
        strikeApexVfxFired: true,
      };

      const heroUniversal =
        (hero as unknown as { customUniversal?: LoadedUniversalAvatar | null }).customUniversal ??
        this.squadBenchAvatars.get(hero) ??
        (teamSlot === 1 && hero === this.p1
          ? this.customP1UniversalAvatar
          : teamSlot === 2 && hero === this.p2
            ? this.customP2UniversalAvatar
            : null);
      heroUniversal?.playClip('ultimate', {
        durationSec: UNION.blow + 0.5,
        retrigger: true,
        motionStyle: poseStyle,
      });
    }

    const teamAvgDamage =
      unionSquad.reduce((sum, h) => sum + h.currentForm.multipliers.damage, 0) / unionSquad.length;
    const leadMult = Math.max(0.1, lead.currentForm.multipliers.damage);
    const baseUnionDamage = isTriple ? 820 : 640;
    const totalDamage = Math.round(baseUnionDamage * (teamAvgDamage / leadMult));

    this.tripleTeamUltVisual = {
      teamSlot,
      lead,
      flankers: partners,
      target: opp,
      isTriple,
      elapsed: 0,
      duration: unionDuration,
      timer: unionDuration,
      totalDamage,
      stagedTicksDone: 0,
      finisherApplied: false,
      cast,
      caught: ultimateHits(cast, opp.position),
      impactPos: new THREE.Vector3(opp.position.x, Math.max(0.95, opp.position.y + 1.55), opp.position.z),
    };
    this.syncSquadVisibility();
    if (this.tripleTeamUltVisual.caught) {
      opp.stopGuard();
      opp.activeAttack = null;
      opp.velocity.set(0, 0, 0);
      opp.state = 'hitstun';
      opp.stateTimer = UNION.blow;
    }

    const { finale, vi, en } = this.duelUnionArt(unionSquad);
    const names = unionSquad.map((h) => calloutName(h.spec.name));
    const net: UnionNet = {
      members: unionSquad.map((h, i) => ({ uid: `duel-${teamSlot}-${i}`, id: h.spec.id, form: h.formIndex, ...(h.subMode === 'snakeman' ? { snake: true } : {}), name: h.spec.name })),
      started: Math.round(performance.now()),
      fromX: ox,
      fromZ: oz,
    };
    this.unionStage.start(String(net.started), net, finale, { x: cast.target.x, y: 0, z: cast.target.z }, unionSquad, teamSlot === 1, teamSlot !== 1, 0, duelGround(finale));

    // The picture and the controls belong to the strike; `union` keeps the film of a single R away.
    this.cinematic = {
      active: true,
      union: true,
      casterSlot: teamSlot,
      characterId: lead.spec.id,
      formIndex: lead.formIndex,
      subMode: lead.subMode,
      casterName: names.join(' × '),
      skillName: getAppLanguage() === 'en' ? en : vi,
      subtitle: '',
      accent: '#' + lead.getFormAccentHex().toString(16).padStart(6, '0'),
      isGear5: lead.currentForm?.id === 'luffy_gear5',
      elapsed: 0,
      duration: unionDuration,
    };
    const { shape } = cast.spec, u = shape === 'circle' ? 1 : 0.6;
    _scratchVecA.set(ox, groundY, oz);
    _scratchVecB.set(ox + (cast.target.x - ox) * u, 0, oz + (cast.target.z - oz) * u);
    this.cameraRig.triggerUltimateSequence(_scratchVecA, _scratchVecB, Math.atan2(_fwdVec.x, _fwdVec.z), unionDuration, 'triple_union_showcase', maxUnionHeight);
    this.emitHudImmediate();
    return true;
  }

  /**
   * Jump Force High-Speed Aerial Chase [G] (or [Shift] while opponent is Launched):
   * Warps straight to an airborne/launched opponent for mid-air follow-up combos!
   */
  public tryHighSpeedChase(teamSlot: 1 | 2): boolean {
    if (
      this.phase !== 'playing' ||
      this.hakiClash.active ||
      this.cinematic?.active ||
      this.roundTransitionTimer > 0
    ) {
      return false;
    }

    const fighter = teamSlot === 1 ? this.p1 : this.p2;
    const opp = teamSlot === 1 ? this.p2 : this.p1;
    const oppChaseable =
      opp.state === 'launched' ||
      (!opp.isGrounded && opp.position.y > 1.75 && opp.state === 'hitstun');
    if (!oppChaseable) return false;
    if (this.isMobaRiftMode()) {
      const dir = this.resolveMobaAimDir();
      const { x, z } = fighter.position;
      const { x: ox, z: oz } = opp.position;
      if (!isInMobaCone(x, z, dir.x, dir.z, ox, oz, MOBA_AIM_ASSIST_HALF_ANGLE)) return false;
    }
    if (
      fighter.state === 'ko' ||
      fighter.state === 'hitstun' ||
      fighter.state === 'launched' ||
      fighter.state === 'ultimate'
    ) {
      return false;
    }

    const freeStam = this.mode === 'training' && this.trainingInfiniteCooldowns && teamSlot === 1;
    if (!freeStam && fighter.stamina < 18) return false;
    if (!freeStam) fighter.stamina = Math.max(0, fighter.stamina - 18);

    this.vfx.spawnJumpForceTagBurst(fighter.position, 0x38bdf8);

    const approach = _scratchVecA.copy(fighter.position).sub(opp.position).setY(0);
    if (approach.lengthSq() < 0.01) approach.set(teamSlot === 1 ? -1 : 1, 0, 0);
    approach.normalize();

    fighter.activeAttack = null;
    fighter.elasticLimbs?.cancelAll();
    const actR = getActiveArenaRadius();
    fighter.position.set(
      THREE.MathUtils.clamp(opp.position.x + approach.x * 1.75, -actR + 1.5, actR - 1.5),
      Math.max(0.8, opp.position.y),
      THREE.MathUtils.clamp(opp.position.z + approach.z * 1.75, -actR + 1.5, actR - 1.5)
    );
    fighter.velocity.set(0, Math.max(2.6, opp.velocity.y * 0.45), 0);
    fighter.state = 'jump';
    fighter.comboChain = [];
    fighter.invulnTimer = 0.25;
    fighter.faceTarget(opp.position);

    _scratchVecB.set(fighter.position.x, fighter.position.y + 1.3, fighter.position.z);
    this.vfx.spawnSonicCone(
      _scratchVecB,
      fighter.facingYaw,
      0x38bdf8,
      1.6,
      20
    );
    this.sound.playDash();
    this.cameraRig.addTrauma(0.28);
    this.spawnFloatingText(fighter.position, 'HIGH-SPEED CHASE!', '#38bdf8', 1.14);
    if (this.onlineMode && teamSlot === 1) {
      this.emitLocalCombatSyncNow();
    }
    this.emitHud();
    return true;
  }

  /**
   * Jump Force Signature Wall-Break Stage Transition ("AREA CHANGE!"):
   * Shatters the arena barrier and blasts both fighters into the next 3D Crossover World!
   */
  public triggerAreaChange(attacker: Fighter, defender: Fighter): void {
    const nextStage = getNextStageForAreaChange(this.stage);
    this.areaChangeCooldown = AREA_CHANGE_COOLDOWN_SEC;

    _scratchVecA.copy(defender.position);
    this.vfx.spawnAreaChangeShatter(
      _scratchVecA,
      attacker.facingYaw,
      attacker.getFormAccentHex()
    );
    this.clearActiveAssists();
    this.projectiles.clearAll();
    this.rapierWorld.resetStageBodies();

    this.stage = nextStage;
    if(!this.isMobaRiftMode())this.sound.changeBattleStage(this.stage);
    this.arena.setStage(
      nextStage,
      this.scene,
      this.sunLight,
      this.hemiLight,
      this.rimLight
    );
    this.arena.spawnProps();
    this.arena.clearGroundCracks();
    this.requestImmediateShadowUpdate();

    // Reposition fighters crashing dramatically into the new stage center
    attacker.activeAttack = null;
    attacker.elasticLimbs?.cancelAll();
    attacker.position.set(-5.4, 0, 0);
    attacker.velocity.set(0, 0, 0);
    attacker.facingYaw = Math.PI / 2;
    attacker.state = 'idle';

    defender.activeAttack = null;
    defender.elasticLimbs?.cancelAll();
    defender.position.set(4.8, 2.4, 0);
    defender.velocity.set(3.5, 5.2, 0);
    defender.facingYaw = -Math.PI / 2;
    defender.state = 'knockdown';
    defender.stateTimer = 0.68;

    if (this.mode !== 'training' && defender.hp > 1) {
      const crashDmg = Math.min(defender.hp - 1, AREA_CHANGE_CRASH_DAMAGE);
      defender.hp -= crashDmg;
      attacker.totalDamageDealt += crashDmg;
      defender.checkAndTriggerHpThresholds();
    }

    _scratchVecA.set(4.8, 0, 0);
    this.arena.spawnGroundCrack(_scratchVecA, 5.4, 0x38bdf8);
    _scratchVecB.set(4.8, 0.8, 0);
    this.rapierWorld.spawnPhysicalDebrisBurst(
      _scratchVecB,
      14,
      0xbae6fd,
      0x38bdf8,
      16
    );
    _scratchVecC.set(4.8, 0.5, 0);
    this.vfx.spawnAreaChangeShatter(_scratchVecC, attacker.facingYaw, 0x38bdf8);
    this.sound.playFinisherBoom();
    this.impactFrameMode = 'invert';
    this.impactFrameTimer = 0.1;
    this.triggerChromaticPunch(0.0085, 0.3);
    this.slowMoTimer = 0.48;
    this.cameraRig.addTrauma(0.95);
    this.cameraRig.triggerRoundIntroVista();

    const stageTitle = this.stageTitle(nextStage);
    this.showBanner('AREA CHANGE!', `ĐÁNH VĂNG XUYÊN TƯỜNG → ${stageTitle}`, '#38bdf8');
    this.spawnFloatingText(
      defender.position,
      'AREA CHANGE!',
      '#38bdf8',
      1.36,
      this.mode !== 'training' ? `-${AREA_CHANGE_CRASH_DAMAGE} STAGE CRASH` : stageTitle
    );
  }

  public skipCinematicUltimate(): void {
    if (!this.cinematic?.active) return;
    this.cinematic = null;
    this.cameraRig.skipUltimateSequence();
    if (this.tripleTeamUltVisual) {
      this.clearTripleTeamUltVisual(true);
    }
    this.emitHud();
  }

  public resetTrainingState(): void {
    if (!this.p1 || !this.p2) return;
    this.sound.unlock();
    this.sound.playUiClick(1.0);
    this.projectiles.clearAll();
    this.rapierWorld.resetStageBodies();
    this.arena.spawnProps();
    this.arena.clearGroundCracks();
    this.cinematic = null;
    this.observationQte = null;
    this.blowOnScreen = null;
    this.p2UltCastsThisRound = 0;
    this.p2UltPreCastHp = null;
    this.sound.setLowHpHeartbeat(false);
    this.sound.setAwakenedTempo(false);

    if (this.tripleTeamUltVisual) {
      this.tripleTeamUltVisual.finisherApplied = true;
    }
    this.clearActiveAssists();
    this.p1SwitchCd = 0;
    this.p2SwitchCd = 0;
    this.p1AssistCd = 0;
    this.p2AssistCd = 0;
    this.areaChangeCooldown = 0;

    const p1FormKeep = this.p1.formIndex;
    const p1SubKeep = this.p1.subMode;
    const p2FormKeep = this.p2.formIndex;

    this.p1.resetForRound(-5.0, Math.PI / 2, true);
    this.p2.resetForRound(5.0, -Math.PI / 2, true);

    if (p1FormKeep > 0) {
      this.p1.formIndex = p1FormKeep;
      this.p1.subMode = p1SubKeep;
      this.p1.rig.applyFormVisual(p1FormKeep, p1SubKeep);
      this.p1.syncScale();
    }
    if (p2FormKeep > 0) {
      this.p2.formIndex = p2FormKeep;
      this.p2.rig.applyFormVisual(p2FormKeep, this.p2.subMode);
      this.p2.syncScale();
    }
    for (const f of this.p1Squad) f.refillAll();
    for (const f of this.p2Squad) f.refillAll();
    this.pendingNavalSalvos.length = 0;
    this.activeNavalBarrageBanner = null;
    this.p1ShipRage = 80;
    this.p2ShipRage = 25;
    this.cameraRig.resetToArena();
    this.showBanner('TRAINING RESET', fillKeys('AWAKEN [{awaken}] · ASSIST [{assist}] · SWITCH [{tag}]', true), '#38bdf8');
    this.emitHud();
  }

  public playUiSound(pitch = 1.05): void {
    this.sound.unlock();
    this.sound.playUiClick(pitch);
  }

  public applySettings(s: GameSettings): void {
    this.keyRemapper.updateBindings(s.bindings);
    this.sound.setVolumes(s.audio);
    this.sound.setMuted(s.audio.muted);
    if (this.renderer) {
      this.renderer.toneMappingExposure = s.graphics.brightness;
    }
    this.cameraRig?.setTraumaScale(s.graphics.cameraShake);
    this.screenFlashesEnabled = s.graphics.screenFlashes;
    if (!this.screenFlashesEnabled) {
      this.impactFrameMode = 'none';
      this.impactFrameTimer = 0;
    }
    this.damageNumbersEnabled = s.gameplay.damageNumbers;
    this.kenbunshokuPromptEnabled = s.gameplay.kenbunshokuPrompt;
    this.autoFaceEnemyInRange = s.gameplay.autoFaceEnemyInRange;
    for (const f of this.p1Squad) f.setAutoFaceEnemyInRange(s.gameplay.autoFaceEnemyInRange);
    this.p1?.setAutoFaceEnemyInRange(s.gameplay.autoFaceEnemyInRange);
    this.cameraRig?.setMobaFollowHeading(s.gameplay.mobaCameraFollowHeading);
    if (!this.isSoftwareGl && s.graphics.quality !== this.graphicsQuality) {
      this.setGraphicsQuality(s.graphics.quality);
    }
    this.composerBloomIntensity = s.graphics.bloom;
    if (this.bloomEffect) {
      this.bloomEffect.intensity = s.graphics.bloom;
    }
    this.syncStatsGlVisibility(s.graphics.showFps);
    this.emitHud();
  }

  private syncStatsGlVisibility(showFps: boolean): void {
    this.showFpsOverlay = showFps;
    if (!showFps) {
      if (this.statsGl) {
        this.statsGl.dom.style.display = 'none';
      }
      return;
    }

    if (!this.statsGl && !this.statsGlInitFailed && this.renderer && !this.disposed) {
      if (typeof document === 'undefined' || !document.body) return;
      try {
        const stats = new Stats({
          trackGPU: true,
          trackHz: false,
          trackCPT: false,
          horizontal: true,
        });
        const panelCount = Math.max(1, stats.dom.children.length);
        stats.dom.style.cssText =
          `position: fixed; top: 56px; left: 12px; width: ${panelCount * 90}px; height: 48px; z-index: 45; pointer-events: none; opacity: 0.92; border-radius: 8px; overflow: hidden; display: block;`;

        // Initialize GPU timer queries via stats.init(renderer), then restore renderer.render
        // so EffectComposer multi-pass renders do not collide with our explicit showFps-gated
        // stats.begin() / stats.end() bracket and disabling showFps incurs zero overhead.
        const hadOwnRender = Object.prototype.hasOwnProperty.call(this.renderer, 'render');
        const originalRender = this.renderer.render;
        Promise.resolve(stats.init(this.renderer)).catch(() => {
          // Non-fatal on headless/fallback WebGL contexts
        });
        if (this.renderer.render !== originalRender) {
          if (hadOwnRender) {
            this.renderer.render = originalRender;
          } else {
            delete (this.renderer as unknown as { render?: unknown }).render;
          }
        }

        document.body.appendChild(stats.dom);
        this.statsGl = stats;
      } catch {
        this.statsGlInitFailed = true;
        this.statsGl = null;
      }
    }

    if (this.statsGl) {
      this.statsGl.dom.style.display = 'block';
    }
  }

  public toggleMute(): void {
    const nextMuted = !this.sound.muted;
    this.sound.setMuted(nextMuted);
    updateSettings({ audio: { muted: nextMuted } });
    this.emitHud();
  }

  public setPhase(phase: GamePhase): void {
    if (this.phase !== phase) this.handleWindowBlur();
    this.phase = phase;
    document.body.dataset.state = phase;
    if (phase === 'paused' || phase === 'title' || phase === 'gameover') {
      this.sound.stopGear5Drums();
      this.sound.stopBattleBgm();
      this.sound.setLowHpHeartbeat(false);
      this.heldKeys.clear();
      this.lastKeyTimeMap.clear();
      if (phase === 'title' || phase === 'gameover') {
        this.clearTripleTeamUltVisual();
      }
    } else if (phase === 'playing' && !this.isMobaRiftMode() && !document.hidden) {
      this.sound.startBattleBgm(this.stage);
    }
    if (phase === 'gameover' && !this.matchSettledEmitted && this.p1) {
      this.matchSettledEmitted = true;
      const durationSec = Math.max(
        4,
        Math.round((performance.now() - this.matchStartedAtMs) / 1000)
      );
      this.onMatchCompleted?.({
        winnerSlot: this.winnerSlot ?? 1,
        p1Damage: Math.round(this.p1.totalDamageDealt),
        p1MaxCombo: this.p1.maxCombo,
        durationSec,
        onlineMode: this.onlineMode,
      });
    }
    if (phase === 'title' && this.p1 && this.p2) {
      this.rankedWarmupWeakBot = false;
      this.disposeMobaRift();
      this.clearOnlineMode(false);
      // A hero page opened while the game was still loading keeps its empty stage.
      if (this.arena) this.arena.group.visible = !this.inspectionStudio;
      this.tacticalBattlefield.active = false;
      this.mobaBattlefield.active = false;
      this.mobaCameraPeekTarget = null;
      this.cameraRig?.setTacticalPeekTarget(null);
      this.syncArenaTwinStrongholds(null);
      this.syncArenaMobaBattlefield(null);
      this.clearActiveAssists();
      this.cinematic = null;
      this.observationQte = null;
      this.cameraRig.resetToArena();
      this.p1ActiveIdx = 0;
      this.p2ActiveIdx = 0;
      this.p1 = this.p1Squad[0] ?? this.p1;
      this.p2 = this.p2Squad[0] ?? this.p2;
      this.p1.resetForRound(-2.35, 0.36, this.mode === 'training');
      this.p1.position.z = 2.2;
      this.p1.rig.root.position.copy(this.p1.position);
      this.p2.resetForRound(2.45, -0.4, this.mode === 'training');
      this.p2.position.z = 1.0;
      this.p2.rig.root.position.copy(this.p2.position);
      if (this.inspectionStudio) {
        this.p1.position.set(0, 0, 0);
        this.p1.facingYaw = this.studioYaw;
        this.p1.rig.root.position.set(0, 0, 0);
        this.p1.rig.root.rotation.y = this.studioYaw;
      }
      this.syncSquadVisibility();
      this.requestImmediateShadowUpdate();
    }
    // Entering active combat/gameover while previously background-throttled wakes the rAF loop immediately
    if (phase !== 'title' && this.timeoutId && !this.disposed) {
      this.lastTime = performance.now();
      this.governorWarmupSec = Math.max(this.governorWarmupSec, 1.0);
      this.requestImmediateShadowUpdate();
      this.cancelScheduledFrame();
      this.scheduleNextFrame();
    }
    this.emitHudImmediate();
  }

  public startMatch(): void {
    this.cancelUltimateAim();
    this.ultimatePendingUntil=0;
    this.aimView?.stopFollowing();
    this.vfx?.ultimateWarnings.clear();
    this.vfx?.ultimateArt.clear();
    this.vfx?.combos.art.clear();
    this.vfx?.stepArt.clear();
    this.chains.clear();
    this.steps.clear();
    this.stepWanted=undefined;
    // Free showcase LRU VRAM before live combat begins
    this.disposeShowcaseAvatarLruCache();
    this.sound.unlock();
    this.sound.prepareVoices(this.p1.spec.id,this.p1.formIndex,this.p1.subMode==='snakeman');
    if (this.vfx) this.vfx.strikes.localHero = this.p1.spec.id;
    this.sound.playHakiClash();
    if (!this.isMobaRiftMode()) {
      this.sound.startBattleBgm(this.stage);
    }
    this.matchStartedAtMs = performance.now();
    this.matchSettledEmitted = false;
    this.heldKeys.clear();
    this.lastKeyTimeMap.clear();
    this.p1Buffer.clear();
    this.p2Buffer.clear();
    this.inputHistory = [];
    this.floatingTexts = [];
    this.cinematic = null;
    this.observationQte = null;
    this.blowOnScreen = null;
    this.p2UltCastsThisRound = 0;
    this.p2UltPreCastHp = null;
    if (this.tripleTeamUltVisual) {
      this.tripleTeamUltVisual.finisherApplied = true;
    }
    this.clearActiveAssists();
    this.projectiles.clearAll();
    if (!this.isMobaRiftMode()) {
      this.ensureRapierInit();
      this.arena.spawnProps();
      this.arena.clearGroundCracks();
    }
    this.roundNumber = 1;
    this.winnerSlot = null;
    this.p1BarrageCount = 0;
    this.p2BarrageCount = 0;
    this.pendingNavalSalvos.length = 0;
    this.activeNavalBarrageBanner = null;
    this.battleItemState = createInitialBattleItemInventoryState();
    this.tacticalShopOpen = false;
    this.tacticalShopCountdown = null;
    this.p1ActiveIdx = 0;
    this.p2ActiveIdx = 0;
    this.p1 = this.p1Squad[0] ?? this.p1;
    this.p2 = this.p2Squad[0] ?? this.p2;
    for (const f of this.p1Squad) {
      f.roundsWon = 0;
      f.totalDamageDealt = 0;
      f.maxCombo = 0;
      f.peakFormIndex = 0;
    }
    for (const f of this.p2Squad) {
      f.roundsWon = 0;
      f.totalDamageDealt = 0;
      f.maxCombo = 0;
      f.peakFormIndex = 0;
    }
    this.syncSquadVisibility();
    this.setPhase('playing');
    if (this.deferredModelRefreshMask !== 0) {
      const m = this.deferredModelRefreshMask;
      this.deferredModelRefreshMask = 0;
      void this.refreshStudioModelOverrides(m === 1 ? 1 : m === 2 ? 2 : undefined);
    }
    this.syncArenaScaleForCurrentMode();
    this.startRound();
    this.precompileCombatSceneAndForms();
    // What the first seconds cost says nothing about how fast the match will run.
    this.governorWarmupSec = Math.max(this.governorWarmupSec, 3);
    void this.prepareDuelEffects();
    this.cameraRig.resetToArena();
    if (!this.isMobaRiftMode()) {
      this.cameraRig.triggerRoundIntroVista();
    } else if (this.p1) {
      this.cameraRig.setMobaCameraMode(true);
      this.cameraRig.updateMobaCamera(1.0, this.p1.position, true, null);
    }
    this.emitHudImmediate();
  }

  private resolveRoundDurationSeconds(): number {
    if (this.mode === 'training') return 999;
    if (this.onlineMode === 'TREASURE_RUSH_2V2') {
      return MATCH_ROUND_DURATION_BY_MODE.TREASURE_RUSH_2V2;
    }
    if (this.onlineMode === 'RANKED_3V3' || this.onlineMode === 'COOP_BOSS_RAID') {
      return MATCH_ROUND_DURATION_BY_MODE.RANKED_3V3;
    }
    if (this.onlineMode === 'RANKED_1V1') {
      return MATCH_ROUND_DURATION_BY_MODE.RANKED_1V1;
    }
    return this.teamFormat === '3v3'
      ? MATCH_ROUND_DURATION_BY_MODE.RANKED_3V3
      : MATCH_ROUND_DURATION_BY_MODE.STANDARD_1V1;
  }

  private startRound(): void {
    this.heroWasDown = true;
    this.heroMood = null;
    this.roundTimer = 0;
    this.roundTransitionTimer = 0;
    this.p1RespawnTimer = 0;
    this.p2RespawnTimer = 0;
    this.benchRespawnTimers.clear();
    this.p1RecentAssistWindowSec = 0;
    this.p2RecentAssistWindowSec = 0;
    this.lastP1HitEnemyAt = -99;
    this.lastP2HitEnemyAt = -99;
    this.hakiClash.active = false;
    this.hakiClashElapsedSec = 0;
    this.cinematic = null;
    this.observationQte = null;
    this.blowOnScreen = null;
    this.p2UltCastsThisRound = 0;
    this.p2UltPreCastHp = null;
    if (this.tripleTeamUltVisual) {
      this.tripleTeamUltVisual.finisherApplied = true;
    }
    this.clearActiveAssists();
    this.p1SwitchCd = 0;
    this.p2SwitchCd = 0;
    this.p1AssistCd = 0;
    this.p2AssistCd = 0;
    this.areaChangeCooldown = 0;
    this.projectiles.clearAll();
    this.rapierWorld.resetStageBodies();
    if (!this.isMobaRiftMode()) {
      this.arena.spawnProps();
      this.arena.clearGroundCracks();
    }
    this.sound.stopGear5Drums();
    this.sound.setLowHpHeartbeat(false);
    this.sound.setAwakenedTempo(false);
    this.ai.reset();

    if (!this.weatherManualOverride && this.mode !== 'training' && !this.isMobaRiftMode()) {
      this.weather = getWeatherForRound(this.roundNumber);
      this.arena.applyWeather(
        this.weather,
        this.scene,
        this.sunLight,
        this.hemiLight,
        this.rimLight
      );
    }

    const isTraining = this.mode === 'training';
    this.navalSupportTriggeredThisRound = false;
    this.p1CrisisShipBoosted = false;
    this.p2CrisisShipBoosted = false;
    this.pendingNavalSalvos.length = 0;
    this.activeNavalBarrageBanner = null;
    if (isTraining) {
      this.p1ShipRage = 80;
      this.p2ShipRage = 25;
    } else if (this.roundNumber <= 1) {
      this.p1ShipRage = 25;
      this.p2ShipRage = 25;
    } else {
      this.p1ShipRage = Math.max(25, Math.min(65, this.p1ShipRage));
      this.p2ShipRage = Math.max(25, Math.min(65, this.p2ShipRage));
    }
    const leadShip = this.syncTeamShipModifiers(1);
    this.syncTeamShipModifiers(2);
    const isWideMatch = computeArenaScaleForMode(this.teamFormat, this.onlineMode) > 1.15;
    const isTwinBase = this.isTacticalTwinBaseMode();
    const isMoba3v3Start = this.isMoba3v3Mode();
    if (!this.isMobaRiftMode()) {
      const spawnOffset = isTwinBase ? 11.0 : isWideMatch && !isTraining ? 8.4 : 5.2;
      const p1SpawnX = this.onlineMode && this.onlineLocalTeam === 2 ? spawnOffset : -spawnOffset;
      const p2SpawnX = -p1SpawnX;
      const p1Facing = p1SpawnX < 0 ? Math.PI / 2 : -Math.PI / 2;
      const p2Facing = -p1Facing;
      for (const f of this.p1Squad) f.resetForRound(p1SpawnX, p1Facing, isTraining);
      for (const f of this.p2Squad) f.resetForRound(p2SpawnX, p2Facing, isTraining);
      if (this.rankedWarmupWeakBot) {
        for (const f of this.p2Squad) {
          f.maxHp = 1000;
          f.hp = 1000;
          f.trailHp = 1000;
        }
        if (this.p2) {
          this.p2.maxHp = 1000;
          this.p2.hp = 1000;
          this.p2.trailHp = 1000;
        }
      }
      this.syncSquadVisibility();
    }
    this.resetOnlineSyncState();
    this.resetTacticalBattlefield();
    if (isMoba3v3Start) {
      const rMoba = getActiveArenaRadius();
      const sMoba = rMoba / 42.24;
      const p1Spawns: Array<[number, number, number]> = [
        [-13 * sMoba, 13 * sMoba, Math.atan2(1, -1)],
        [-25.5 * sMoba, -2.0 * sMoba, Math.PI],
        [2.0 * sMoba, 25.5 * sMoba, Math.PI * 0.5],
      ];
      const p2Spawns: Array<[number, number, number]> = [
        [13 * sMoba, -13 * sMoba, Math.atan2(-1, 1)],
        [-2.0 * sMoba, -25.5 * sMoba, -Math.PI * 0.5],
        [25.5 * sMoba, 2.0 * sMoba, 0],
      ];
      this.p1Squad.forEach((f, idx) => {
        const sp = p1Spawns[idx] ?? p1Spawns[0];
        f.position.set(sp[0], 0, sp[1]);
        f.facingYaw = sp[2];
        f.rig.root.position.copy(f.position);
        f.rig.root.rotation.y = f.facingYaw;
      });
      this.p2Squad.forEach((f, idx) => {
        const sp = p2Spawns[idx] ?? p2Spawns[0];
        f.position.set(sp[0], 0, sp[1]);
        f.facingYaw = sp[2];
        f.rig.root.position.copy(f.position);
        f.rig.root.rotation.y = f.facingYaw;
      });
      this.syncSquadVisibility();
    }
    this.requestImmediateShadowUpdate();
    if (!this.isMobaRiftMode()) {
      this.cameraRig.triggerRoundIntroVista();
    }

    if (leadShip && !isTraining && this.p1) {
      const shipHex = parseInt(leadShip.accentHex.replace('#', ''), 16) || 0x38bdf8;
      this.vfx.spawnFlagshipNavalSurge(this.p1.position, shipHex);
      if (leadShip.startingRageBonus > 0) {
        this.spawnFloatingText(
          this.p1.position,
          `⚓ ${leadShip.shipName.toUpperCase()} Lv.${leadShip.level}`,
          leadShip.accentHex,
          1.08,
          `+${leadShip.startingRageBonus} NỘ KHỞI ĐẦU`
        );
      }
    }

    const isMoba3v3 = this.isMoba3v3Mode();
    const en = getAppLanguage() === 'en';
    const marines = en ? '⚓ MARINES' : '⚓ HẢI QUÂN';
    const pirates = en ? '🏴‍☠️ PIRATES' : '🏴‍☠️ HẢI TẶC';
    const t1FactionLabel = this.team1Faction === 'marine' ? marines : pirates;
    const t2FactionLabel = this.team1Faction === 'marine' ? pirates : marines;
    const stageTitle = this.stageTitle();
    this.showBanner(
      isTraining
        ? 'TRAINING LAB'
        : isMoba3v3
          ? `3V3 · ${t1FactionLabel} VS ${t2FactionLabel}`
          : isTwinBase
            ? `CHIẾN TRƯỜNG PHÁO ĐÀI ĐÔI · ROUND ${this.roundNumber}`
            : `ROUND ${this.roundNumber}`,
      isTraining
        ? fillKeys('THỨC TỈNH [{awaken}] · ASSIST [{assist}] · ĐỔI NGƯỜI [{tag}] · AREA CHANGE', getAppLanguage() === 'en')
        : isMoba3v3
          ? en
            ? `14 TOWERS · 3 LANES · OARS & THE LORD OF THE COAST · ${stageTitle}`
            : `14 TRỤ · 3 ĐƯỜNG · MA NHÂN OARS & HẢI VƯƠNG TẬP 1 · ${stageTitle}`
          : isTwinBase
            ? `CHIẾM ĐÀI A · B · C HOẶC PHÁ NHÀ ĐỊCH! · ${stageTitle}`
            : `FIGHT! · ${stageTitle}`,
      '#f59e0b'
    );

    if (!isTraining && !this.onlineMode && this.activeSpecialMode) {
      const sm = this.activeSpecialMode;
      if (sm.specialMode === 'URF_HYPER_HAKI') {
        for (const f of [...this.p1Squad, ...this.p2Squad]) {
          f.rage = MAX_RAGE;
          f.haki = 100;
          f.skillEnergy = f.maxSkillEnergy;
          const topTier = Math.max(0, f.spec.forms.length - 1);
          if (topTier > 0) {
            f.formIndex = topTier;
            f.isAwakened = true;
          }
        }
        this.p1ShipRage = 85;
        this.p2ShipRage = 85;
        void this.refreshStudioModelOverrides(1);
        void this.refreshStudioModelOverrides(2);
        this.showBanner(
          sm.bannerTitleVi ?? '⚡ ĐẠI CHIẾN VÔ CỰC · URF HAKI',
          sm.bannerSubtitleVi ?? '300 NỘ · THỨC TỈNH TỐI ĐA · HỒI CHIÊU SIÊU TỐC!',
          sm.bannerAccentHex ?? '#facc15'
        );
      } else if (sm.specialMode === 'BOSS_RAID_SOLO' && this.p2) {
        const startTier = Math.min(
          Math.max(0, this.p2.spec.forms.length - 1),
          sm.bossModifiers?.bossStartFormTier ?? 1
        );
        if (startTier > 0) {
          this.p2.formIndex = startTier;
          this.p2.isAwakened = true;
          void this.refreshStudioModelOverrides(2);
        }
        const raidMaxHp = Math.max(8500, Math.round(this.p2.maxHp * 3.25));
        this.p2.maxHp = raidMaxHp;
        this.p2.hp = raidMaxHp;
        this.p2.trailHp = raidMaxHp;
        this.p2.rage = 180;
        this.p2.haki = 60;
        this.showBanner(
          sm.bannerTitleVi ?? `🐉 SĂN BOSS TỨ HOÀNG: ${this.p2.spec.name.toUpperCase()}`,
          sm.bannerSubtitleVi ?? 'BOSS CƯỜNG HÓA KHỔNG LỒ · HẠ GỤC NHẬN THƯỞNG LỚN!',
          sm.bannerAccentHex ?? '#ef4444'
        );
      } else if (sm.specialMode === 'GRAND_LINE_SAGA' && this.p2) {
        const hpMult = sm.storyModifiers?.bossHpMultiplier ?? 1.1;
        const sagaHp = Math.max(1800, Math.round(this.p2.maxHp * hpMult));
        this.p2.maxHp = sagaHp;
        this.p2.hp = sagaHp;
        this.p2.trailHp = sagaHp;
        const startTier = Math.min(
          Math.max(0, this.p2.spec.forms.length - 1),
          sm.storyModifiers?.bossStartFormTier ?? 0
        );
        if (startTier > 0) {
          this.p2.formIndex = startTier;
          this.p2.isAwakened = true;
          void this.refreshStudioModelOverrides(2);
        }
        if (sm.bannerTitleVi) {
          this.showBanner(
            sm.bannerTitleVi,
            sm.bannerSubtitleVi ?? `FIGHT! · ${stageTitle}`,
            sm.bannerAccentHex ?? '#fbbf24'
          );
        }
      } else if (sm.bannerTitleVi) {
        this.showBanner(
          sm.bannerTitleVi,
          sm.bannerSubtitleVi ?? `FIGHT! · ${stageTitle}`,
          sm.bannerAccentHex ?? '#38bdf8'
        );
      }
    }

    // Reset per-round temporary buffs while keeping purchased battle items across Best-of-3 rounds!
    this.petRegenAccumSec = 0;
    this.battleItemState.activeBuffs = {
      defenseBoostPct: 0,
      defenseRemainingSec: 0,
      attackBoostPct: 0,
      speedBoostPct: 0,
      overdriveRemainingSec: 0,
      superArmorRemainingSec: 0,
    };
    if (this.roundNumber > 1 && this.isTacticalShopEligible()) {
      this.tacticalShopOpen = true;
      this.tacticalShopCountdown = 15;
    } else {
      this.tacticalShopOpen = false;
      this.tacticalShopCountdown = null;
    }
    this.emitHudImmediate();
  }

  public isTacticalShopEligible(): boolean {
    if (this.mode === 'training') return false;
    if (this.onlineMode) {
      return this.onlineMode === 'RANKED_1V1';
    }
    return this.teamFormat === '1v1';
  }

  public openTacticalShop(): void {
    if (this.phase !== 'playing' || !this.isTacticalShopEligible()) return;
    this.tacticalShopOpen = true;
    this.tacticalShopCountdown = null;
    this.emitHud();
  }

  public closeTacticalShop(): void {
    if (!this.tacticalShopOpen) return;
    this.tacticalShopOpen = false;
    this.tacticalShopCountdown = null;
    this.emitHud();
  }

  public grantPurchasedBattleItem(itemId: BattleItemId): boolean {
    const spec = getBattleItemById(itemId);
    if (!spec) return false;
    const prevPurchases = this.battleItemState.purchaseCounts[itemId] ?? 0;
    if (prevPurchases >= spec.maxPerMatch) return false;
    this.battleItemState.purchaseCounts[itemId] = prevPurchases + 1;
    this.battleItemState.inventory[itemId] = (this.battleItemState.inventory[itemId] ?? 0) + 1;
    this.sound.playUiClick(1.18);
    if (this.p1) {
      this.vfx.spawnShockwave(this.p1.position, 0xfacc15, 0.55, 4.0, 0.28);
    }
    this.emitHud();
    return true;
  }

  public useBattleItem(itemId: BattleItemId): boolean {
    if (this.phase !== 'playing' || !this.p1 || this.p1.state === 'ko') return false;
    const spec = getBattleItemById(itemId);
    if (!spec || spec.isPassive) return false;
    const count = this.battleItemState.inventory[itemId] ?? 0;
    const cd = this.battleItemState.cooldowns[itemId] ?? 0;
    if (count <= 0 || cd > 0) return false;

    this.battleItemState.inventory[itemId] = count - 1;
    this.battleItemState.cooldowns[itemId] = spec.cooldownSec;
    this.sound.unlock();
    this.sound.playTransformBurst(1);

    const eff = spec.effect;
    if (eff.healPct) {
      const heal = Math.round(this.p1.maxHp * eff.healPct);
      this.p1.hp = Math.min(this.p1.maxHp, this.p1.hp + heal);
      this.p1.trailHp = Math.max(this.p1.trailHp, this.p1.hp);
    }
    if (eff.healFlat) {
      this.p1.hp = Math.min(this.p1.maxHp + eff.healFlat, this.p1.hp + eff.healFlat);
      this.p1.trailHp = Math.max(this.p1.trailHp, this.p1.hp);
    }
    if (eff.staminaRestore) {
      this.p1.stamina = Math.min(this.p1.maxStamina, this.p1.stamina + eff.staminaRestore);
    }
    if (eff.cleanseBurn) {
      this.p1.burnTimer = 0;
    }
    if (eff.rageGain) {
      this.grantFighterRage(this.p1, eff.rageGain);
    }
    if (eff.hakiGain) {
      this.p1.haki = Math.min(100, this.p1.haki + eff.hakiGain);
    }
    if (eff.defenseBoostPct && eff.durationSec) {
      this.battleItemState.activeBuffs.defenseBoostPct = eff.defenseBoostPct;
      this.battleItemState.activeBuffs.defenseRemainingSec = eff.durationSec;
    }
    if (eff.attackBoostPct && eff.durationSec) {
      this.battleItemState.activeBuffs.attackBoostPct = eff.attackBoostPct;
      this.battleItemState.activeBuffs.speedBoostPct = eff.speedBoostPct ?? 0;
      this.battleItemState.activeBuffs.overdriveRemainingSec = eff.durationSec;
    }
    if (eff.superArmorSec) {
      this.battleItemState.activeBuffs.superArmorRemainingSec = eff.superArmorSec;
      this.p1.invulnTimer = Math.max(this.p1.invulnTimer, 0.85);
    }

    const colNum = parseInt(spec.accentHex.replace('#', ''), 16) || 0x38bdf8;
    this.vfx.spawnShockwave(this.p1.position, colNum, 0.7, 5.4, 0.36);
    this.vfx.spawnHakiLightningBurst(this.p1.position, 8, colNum);
    this.spawnFloatingText(this.p1.position, spec.combatBannerVi, spec.accentHex, 1.24);
    this.emitHud();
    return true;
  }

  private getBattleItemActiveBuffLabels(): string[] {
    const labels: string[] = [];
    const en = getAppLanguage() === 'en';
    const b = this.battleItemState.activeBuffs;
    if (b.overdriveRemainingSec > 0) {
      labels.push(`🔥 +${Math.round(b.attackBoostPct * 100)}% ${en ? 'attack' : 'Công'} (${Math.ceil(b.overdriveRemainingSec)}s)`);
    }
    if (b.defenseRemainingSec > 0) {
      labels.push(`🧪 +${Math.round(b.defenseBoostPct * 100)}% ${en ? 'armor' : 'Giáp'} (${Math.ceil(b.defenseRemainingSec)}s)`);
    }
    if (b.superArmorRemainingSec > 0) {
      labels.push(`🛡️ ${en ? 'Seastone armor' : 'Giáp Hải Lâu'} (${Math.ceil(b.superArmorRemainingSec)}s)`);
    }
    if ((this.battleItemState.inventory['item_marco_phoenix'] ?? 0) > 0) {
      labels.push(en ? '🦅 Phoenix feather ready' : '🦅 Hộ Mệnh Phượng Hoàng Sẵn Sàng');
    }
    return labels;
  }

  public triggerP1TransformFromUI(tier: number): void {
    if (this.phase !== 'playing') return;
    this.sound.unlock();
    this.p1.tryTransform(tier, this.p2, this.mode === 'training');
    this.emitHud();
  }

  private toggleGear4SubModeForSlot(slot: 1 | 2): boolean {
    const fighter = slot === 1 ? this.p1 : this.p2;
    if (!fighter) return false;
    const nextMode = fighter.subMode === 'snakeman' ? 'boundman' : 'snakeman';
    return this.setGear4SubModeForSlot(slot, nextMode);
  }

  private setGear4SubModeForSlot(slot: 1 | 2, nextMode: 'boundman' | 'snakeman'): boolean {
    const fighter = slot === 1 ? this.p1 : this.p2;
    if (!fighter) return false;
    const switched = fighter.trySetGear4SubMode(nextMode);
    if (!switched) return false;
    fighter.elasticLimbs?.cancelAll();
    void this.refreshStudioModelOverrides(slot);
    this.vfx.spawnConquerorTransformCataclysm(fighter.position, 9, 0xff002b, 10);
    const isSnakeman = fighter.subMode === 'snakeman';
    this.showBanner(
      isSnakeman ? '🐍 GEAR 4: SNAKEMAN!' : '🦍 GEAR 4: BOUNDMAN!',
      isSnakeman
        ? 'PYTHON · BLACK MAMBA · KING COBRA'
        : 'KONG GUN · LEO BAZOOKA · KING KONG GUN',
      '#ff002b'
    );
    if (this.onlineMode && slot === 1) {
      this.emitLocalCombatSyncNow();
    }
    this.emitHudImmediate();
    return true;
  }

  private activateP1SnakemanFromGear4Key(): boolean {
    if (this.p1.spec.id !== 'luffy_post_ts') return false;
    const inGear4 = this.p1.formIndex === 3 || this.p1.tryTransform(3, this.p2, this.mode === 'training');
    if (!inGear4) {
      this.emitHud();
      return false;
    }
    if (this.p1.subMode !== 'snakeman') this.setGear4SubModeForSlot(1, 'snakeman');
    if (this.onlineMode) this.emitLocalCombatSyncNow();
    this.emitHudImmediate();
    return true;
  }

  public triggerP1SubModeFromUI(): void {
    if (this.phase !== 'playing') return;
    this.sound.unlock();
    this.activateP1SnakemanFromGear4Key();
    this.emitHud();
  }

  private cancelUltimateAim() {
    this.aimOwner=undefined;
    this.unionAim=false;
    this.aimView?.cancel();
  }

  private canAimUltimate(f:Fighter) {
    if (this.phase!=='playing' || !this.isLocalRelayActive() || this.tacticalShopOpen || this.cinematic?.active || this.hakiClash.active ||
        this.roundTransitionTimer>0 || this.isInteractiveObservationQtePaused() || f.hp<=0 ||
        f.state==='ko' || f.silenceSec>0 || (!f.canAct() && !f.canHitCancel()) ||
        (this.aimOwner && (this.aimForm!==f.currentForm.id+f.subMode || (f!==this.p1 && f!==this.p2)))) return false;
    if (f.rootSec>0 && ultimateSpec(f.spec.id,f.formIndex,f.subMode==='snakeman').motion!=='cast') return false;
    if (this.isMobaRiftMode()) {
      if ((this.mobaHeroByUid.get(this.mobaLocalUid)?.level ?? 1) < 4) return false;
      const cc=this.mobaHeroByUid.get(this.mobaLocalUid)?.cc;
      if (cc?.some(c=>c.k!=='slow' && (c.k!=='root' || ultimateSpec(f.spec.id,f.formIndex,f.subMode==='snakeman').motion!=='cast'))) return false;
    }
    return true;
  }

  /** 5v5: what the server says about a hero's passive and its R. True when a press has put the hero somewhere else. */
  private syncStep(f:Fighter,h:MobaHeroNetState):boolean{
    const before=f.serverStep?.p??0,v=h.step??null;
    f.serverPassive=h.passive??null;
    f.serverStep=v;
    if(!v || v.p<=before || !h.alive)return false;
    const {kind}=viewPlan(f.spec.id,v),jump=kind==='decoy' || (kind==='swap' && v.p===1);
    if(kind==='guard' || (jump && kind==='swap')){
      if(h.visibleToViewer!==false)f.playGesture();
      this.sound.withEmitter(h.x,h.z,()=>kind==='guard'?this.sound.playTransformBurst(1):this.sound.playTeleportBlink());
    }
    return jump;
  }

  /** Living enemies of a duellist that are on the field right now. */
  private duelFoes(f:Fighter):Fighter[]{
    const main=f.slot===1?this.p2:this.p1,out=[main];
    if(this.mobaBattlefield.active)for(const e of f.slot===1?this.p2Squad:this.p1Squad)if(e!==main)out.push(e);
    return out.filter(e=>e && e!==f && e.hp>0 && e.state!=='ko' && e.rig.root.visible && !e.untargetable);
  }

  private burnInZone(f:Fighter,foe:Fighter,share:number){
    const skill=f.activeSkills.O_ult;
    if(!skill || this.roundTransitionTimer>0 || foe.invulnTimer>0)return;
    const gear=Math.min(1,Math.max(0,f.runeTotals?.attackPct??0)/90);
    const whole=Math.min(skill.damage*f.currentForm.multipliers.damage*(.44+.56*gear),foe.maxHp*(.22+.5*gear));
    const lost=Math.min(foe.hp,foe.incomingDamage(Math.max(1,Math.round(whole*share))));
    if(lost<=0)return;
    foe.hp-=lost;
    foe.timeSinceDamaged=0;
    foe.triggerHitFlash(0,0,.12);
    (f.slot===1?this.p1:this.p2).totalDamageDealt+=lost;
    this.spawnFloatingText(foe.position,'-'+lost,'#'+f.getFormAccentHex().toString(16).padStart(6,'0'),.86);
    if(foe.hp>0)return;
    if(foe===this.p1 || foe===this.p2)this.handleRoundKO(f.slot===1?this.p1:this.p2,foe);
    else this.koMobaLaneHero(foe,f);
  }

  /** The rest of a breath goes out at once, so the beam itself ends. */
  private cutBeam(f:Fighter){
    const list=this.projectiles.projectiles;
    for(let i=list.length-1;i>=0;i--)
      if(list[i].kind==='bolo_breath_beam' && list[i].beamOrigin.distanceToSquared(f.position)<225)this.projectiles.removeAt(i);
  }

  /** Where a further press points: the ground under the mouse, on a touch screen the best target ahead. */
  private stepPointer(f:Fighter):AimPoint{
    const moba=this.isMobaRiftMode(),{x,z}=f.position;
    if(f===this.p1 && !this.touchControls &&
       this.aimView.underPointer(this.cameraRig.camera,moba?this.mobaArena?.sampleGroundY(x,z)??0:0,_steerAim))
      return {x:_steerAim.x,z:_steerAim.z};
    if(!moba){
      const foe=f===this.p1?this.p2:this.p1;
      return {x:foe.position.x,z:foe.position.z};
    }
    const marked=(f.stepStatus?.m??[]).map(uid=>this.mobaHeroByUid.get(uid)).find(h=>h?.alive);
    if(marked && viewPlan(f.spec.id,f.stepStatus!).kind!=='throw')return {x:marked.x,z:marked.z};
    const face=this.resolveMobaAimDir(),n=Math.hypot(face.x,face.z)||1;
    const foe=pickMobaAutoFaceTarget(x,z,face.x,face.z,24,this.collectMobaAimTargets());
    return foe?{x:foe.x,z:foe.z}:{x:x+face.x/n*9,z:z+face.z/n*9};
  }

  /** R while its own R still has something to do. True when the button was meant for that. */
  private pressStep(f:Fighter):boolean{
    const v=f.stepStatus;
    if(f.holding || (v && v.n>0 && v.s>0)){
      this.sendStep(f);
      return true;
    }
    if(!f.activeAttack?.targeted && !(v && v.n>0 && v.w!==undefined && v.w<.7))return false;
    this.stepWanted={f,until:performance.now()+700};
    return true;
  }
  /** A press that cannot go off yet, a stagger for example, is kept for half a second. */
  private sendStep(f:Fighter,until=performance.now()+500){
    this.stepWanted=undefined;
    if(this.phase!=='playing' || f.hp<=0 || this.tacticalShopOpen || this.hakiClash.active || (this.roundTransitionTimer>0 && !this.isMobaRiftMode()))return;
    this.sound.unlock();
    const at=this.stepPointer(f);
    if(f.serverStep!==undefined)this.emitMobaAction({type:'moba_step',x:Math.round(at.x*100)/100,z:Math.round(at.z*100)/100});
    else if(!this.steps.press(f,at)){this.stepWanted={f,until};return;}
    this.emitHudImmediate();
  }
  private retryStep(){
    const w=this.stepWanted;
    if(!w)return;
    if(performance.now()>w.until || w.f.hp<=0)this.stepWanted=undefined;
    else if((w.f.stepStatus?.s??0)>0)this.sendStep(w.f,w.until);
  }

  /** Duels, every frame: the hero drawing back looks where the pointer is, zones and throws take hold, computers press. */
  private updateDuelSteps(dt:number){
    const server=this.serverPlaysSteps();
    for(const f of [this.p1,this.p2]){
      if(server!==(f.serverStep!==undefined))f.serverStep=server?null:undefined;
      const hold=f.activeAttack?.targeted;
      if(hold?.heldMs!==undefined && f===this.p1 && this.isLocalRelayActive()){
        const at=this.stepPointer(f);
        hold.cast.target.x=at.x;
        hold.cast.target.z=at.z;
      }
      if(!server)this.steps.tick(f,dt,f===this.p2);
    }
    if(!server && (this.mode==='1p_ai' || (this.mode==='training' && this.trainingDummyMode==='cpu_spar')))
      this.steps.think(this.p2,this.difficulty==='yonko'?.95:this.difficulty==='warlord'?.65:.25);
    // Online everybody is moved on his own screen only.
    this.steps.sway(this.p2,this.p2.stepStatus,this.p1,server?this.onlineLocalUid:this.steps.idOf(this.p1),dt);
    if(!server)this.steps.sway(this.p1,this.p1.stepStatus,this.p2,this.steps.idOf(this.p2),dt);
    this.steps.fly(dt);
    this.retryStep();
  }

  /** Draws where the next press of the player's own R would land. */
  private aimNextStep(f:Fighter,v:NonNullable<Fighter['stepStatus']>,hero:StepHero,marked:StepBody[]){
    const moba=this.isMobaRiftMode(),unit=(uid:string,p:{x:number;z:number})=>({uid,x:p.x,z:p.z});
    const units:StepUnit[]=[];
    if(viewPlan(f.spec.id,v).kind==='swap'){
      if(moba){
        for(const h of this.mobaHeroes)if(h.alive && h.uid!==this.mobaLocalUid && !h.passive?.phased && h.visibleToViewer!==false)units.push(unit(h.uid,h));
      }else units.push(unit('foe',(f===this.p1?this.p2:this.p1).position));
    }
    const next=previewStep(f.spec.id,v,{...unit('me',f.position),yaw:f.facingYaw},this.stepPointer(f),marked.map(m=>unit(m.uid,m.position)),units,
      moba?MOBA_MAP_CONFIG.halfSize-2:getActiveArenaRadius()-1.2,moba);
    if(next)this.vfx.stepArt.aim(next,hero,(x,z)=>moba?this.mobaArena?.sampleGroundY(x,z)??0:0);
  }

  /** Zones, seals, stances and waiting weapons of one hero, every frame it is seen. */
  private showSteps(f:Fighter,ground:number,enemy:boolean,own:boolean,dt:number){
    const v=f.rig.root.visible && f.hp>0?f.stepStatus:null,out=this.stepMarked;
    out.length=0;
    if(v?.m)for(const uid of v.m){
      const moba=this.isMobaRiftMode();
      const e=moba?this.mobaFighterMeta.get(uid)?.fighter:f.serverStep!==undefined?(f===this.p1?this.p2:this.p1):
        [this.p1,this.p2,...this.p1Squad,...this.p2Squad].find(x=>this.steps.idOf(x)===uid);
      if(!e || e.hp<=0 || !e.rig.root.visible)continue;
      out.push({key:e,uid,position:e.position,ground:moba?this.mobaArena?.sampleGroundY(e.position.x,e.position.z)??0:0,
        height:e.getRenderedWorldHeight(),own:e===this.p1});
    }
    const hero=f.stepHero(ground,enemy,own);
    this.vfx.stepArt.hero(f,hero,v,out,dt);
    if(own && v && v.n>0 && v.s>0 && this.phase==='playing' && !this.tacticalShopOpen)this.aimNextStep(f,v,hero,out);
  }

  private beginUltimateAim(f:Fighter) {
    if(this.pressStep(f))return;
    if (this.isMobaRiftMode()) {
      const level = this.mobaHeroByUid.get(this.mobaLocalUid)?.level ?? 1;
      if (level < 4) {
        const en = getAppLanguage() === 'en';
        this.spawnFloatingText(f.position, en ? `R unlocks at level 4 · Lv ${level}` : `Chiêu R mở ở cấp 4 · Cấp ${level}`, '#ffd293', 0.95);
        return;
      }
    }
    if (this.aimOwner) { this.cancelUltimateAim(); return; }
    if (!this.canAimUltimate(f) || performance.now()<this.ultimatePendingUntil) return;
    const skill=f.activeSkills.O_ult;
    if (!skill) return;
    const free=this.mode==='training' && this.trainingInfiniteCooldowns;
    const en=getAppLanguage()==='en';
    const spec=ultimateSpec(f.spec.id,f.formIndex,f.subMode==='snakeman');
    if (!free && (f.cooldowns.O_ult>0 || f.rage<(skill.rageCost??300))) {
      this.spawnFloatingText(f.position,f.cooldowns.O_ult>0?'R · '+f.cooldowns.O_ult.toFixed(1)+' s':
        en?'Not enough rage':'Chưa đủ nộ','#ffd293',1);
      return;
    }
    if (!free && !f.hasUltimateCharge(spec)) {
      const stacks=f.passiveStatus?.stacks ?? 0;
      this.spawnFloatingText(f.position,
        f.passiveStatus?.cooldown ? (en?'Passive cooldown ':'Hồi nội tại ')+f.passiveStatus.cooldown.toFixed(1)+'s' :
        chargeHint(f.spec.id,en)+' · '+stacks+'/'+spec.requiredPassiveStacks,'#ffd293',1);
      return;
    }
    this.skillChains.reset();
    this.mouseChains.reset();
    (f===this.p1 ? this.p1Buffer : this.p2Buffer).clear();
    this.pendingMobaRightClick=null;
    this.mobaOrbitDragging=false;
    if (spec.self) {
      // No aim step: the R rises from where the hero stands.
      const moba=this.isMobaRiftMode();
      const cast=aimUltimate(spec,f.position,f.position,moba?MOBA_MAP_CONFIG.halfSize-2:getActiveArenaRadius()-1.2,moba);
      if (cast) this.launchUltimate(f,cast);
      return;
    }
    this.aimOwner=f;
    this.aimForm=f.currentForm.id+f.subMode;
    const moba=this.isMobaRiftMode();
    this.aimView.start(spec,moba,moba?MOBA_MAP_CONFIG.halfSize-2:getActiveArenaRadius()-1.2,
      (x,z)=>this.mobaArena?.sampleGroundY(x,z)??0);
    this.aimView.frame(this.cameraRig.camera,f.position,0);
  }

  private confirmUltimate(x:number,y:number) {
    const f=this.aimOwner;
    if (!f || !this.canAimUltimate(f)) {this.cancelUltimateAim();return;}
    this.aimView.move(x,y);
    const cast=this.aimView.pick(f.position);
    if (!cast) return;
    this.cancelUltimateAim();
    this.launchUltimate(f,cast);
  }

  private launchUltimate(f:Fighter,cast:UltimateCast) {
    this.sound.unlock();
    if (cast.spec===this.unionAimSpec) {
      if (!this.isMobaRiftMode()) {
        this.strikeTeamUnion(1,cast);
        return;
      }
      this.emitMobaAction({type:'moba_union',x:cast.target.x,z:cast.target.z});
      return;
    }
    if (this.isMobaRiftMode()) {
      // Only the target travels over the wire. Resources are spent on acceptance.
      this.ultimatePendingUntil=performance.now()+1400;
      if (ultimatePlan(f.spec.id,f.formIndex,f.subMode==='snakeman').kind==='charge') this.aimView.hold(cast,this.cameraRig.camera);
      else this.aimView.follow(cast,this.cameraRig.camera);
      this.emitLocalCombatSyncNow();
      this.emitMobaAction({type:'moba_cast_ultimate',x:cast.target.x,z:cast.target.z});
      return;
    }
    if (this.serverPlaysSteps()) f.serverStep??=null;
    if (!f.castUltimate(cast,this.mode==='training' && this.trainingInfiniteCooldowns)) return;
    if (f.holding) this.aimView.hold(cast,this.cameraRig.camera);
    else this.aimView.follow(cast,this.cameraRig.camera);
    if (this.onlineMode && f===this.p1) this.emitLocalCombatSyncNow({forceState:'ultimate',ultimateCast:{
      target:cast.target,skillName:f.activeSkills.O_ult.name,characterId:f.spec.id,formIndex:f.formIndex,
      subMode:f.subMode,subtitle:f.currentForm.name,accent:'#'+f.getFormAccentHex().toString(16).padStart(6,'0'),
    }});
    this.emitHudImmediate();
  }

  /** Running beams and volleys turn: the own one after the mouse or the movement keys, others after the server. */
  private steerUltimates(dt:number) {
    for(const [uid,entry] of this.mobaFighterMeta){
      const f=entry.fighter,atk=f.activeAttack,a=atk?.targeted;
      if(!atk || !a)continue;
      const own=uid===this.mobaLocalUid;
      if(own && a.heldMs!==undefined){
        // Held back: it always points where the mouse is.
        const at=this.stepPointer(f),now=performance.now();
        a.cast.target.x=at.x;
        a.cast.target.z=at.z;
        if(now-this.steerSentAt>=80){
          this.steerSentAt=now;
          this.emitMobaAction({type:'moba_steer',x:Math.round(at.x*10)/10,z:Math.round(at.z*10)/10});
        }
        continue;
      }
      if(a.plan || atk.elapsed<=a.cast.spec.windup || !steerRate(a.cast.spec))continue;
      if(own){
        const {origin,target,spec}=a.cast,now=performance.now();
        const keys=this.readMobaMoveInput();
        if(Math.hypot(keys.x,keys.z)>.3)a.aim={x:origin.x+keys.x*10,z:origin.z+keys.z*10};
        else if(now-this.pointerMovedAt<140 && this.pointerMovedAt>now-(atk.elapsed-spec.windup)*1000 &&
          this.aimView.underPointer(this.cameraRig.camera,a.ground,_steerAim))a.aim={x:_steerAim.x,z:_steerAim.z};
        if(a.aim && now-this.steerSentAt>=80){
          this.steerSentAt=now;
          this.emitMobaAction({type:'moba_steer',x:Math.round(a.aim.x*10)/10,z:Math.round(a.aim.z*10)/10});
        }
        if(!a.aim || !steerCast(a.cast,a.aim,dt))continue;
        this.aimView.steer(target);
      }else if(!a.aim || !steerCast(a.cast,a.aim,dt))continue;
      const {origin,target}=a.cast;
      a.ground=this.mobaArena?.sampleGroundY(target.x,target.z)??0;
      f.castAimPos.set(target.x,a.ground,target.z);
      f.castAimYaw=f.facingYaw=Math.atan2(target.x-origin.x,target.z-origin.z);
      atk.remoteImpactPos?.copy(f.castAimPos);
      this.vfx.ultimateWarnings.move(a.cast,a.ground);
      if(a.beamSpawned)for(const p of this.projectiles.projectiles)
        if(p.kind==='bolo_breath_beam' && p.beamOrigin.distanceToSquared(f.position)<225)
          p.beamTurn={x:Math.sin(f.castAimYaw),z:Math.cos(f.castAimYaw)};
    }
  }

  private syncAimedUltimate(f:Fighter,h:MobaHeroNetState,local:boolean,enemy:boolean) {
    const event=h.ultimateAim;
    if(!event)return;
    if(this.lastUltimateStart.get(f)===event.started){
      // A Flash can move an existing cast. Preserve its clock, cinematic and hit ledger.
      const a=f.activeAttack?.targeted;
      if(a?.heldMs!==undefined){
        a.cast.origin.x=event.fromX;
        a.cast.origin.z=event.fromZ;
        if(!local){a.cast.target.x=event.x;a.cast.target.z=event.z;}
        return;
      }
      if(a && !local && a.cast.origin.x===event.fromX && a.cast.origin.z===event.fromZ && steerRate(a.cast.spec))
        a.aim={x:event.x,z:event.z};
      if(a && (a.cast.origin.x!==event.fromX || a.cast.origin.z!==event.fromZ)){
        a.cast.origin.x=event.fromX;
        a.cast.origin.z=event.fromZ;
        a.cast.target.x=event.x;
        a.cast.target.z=event.z;
        a.ground=this.mobaArena?.sampleGroundY(event.x,event.z)??0;
        f.castAimOrigin.set(event.fromX,0,event.fromZ);
        f.castAimPos.set(event.x,a.ground,event.z);
        f.activeAttack?.remoteImpactPos?.copy(f.castAimPos);
        this.vfx.ultimateWarnings.move(a.cast,a.ground);
      }
      return;
    }
    if((event.stage??0)>=UNION_STAGE){
      // One of three in a joint ultimate: the hero moves as for the own R, the drawing belongs to the three together.
      this.lastUltimateStart.set(f,event.started);
      if(local){
        this.ultimatePendingUntil=0;
        f.rage=h.rage??0;
        this.p1Buffer.clear();
        this.skillChains.reset();
        this.mouseChains.reset();
        this.cancelUltimateAim();
      }
      f.startAimedUltimate({spec:unionOfStage(event.stage!),origin:{x:event.fromX,z:event.fromZ},target:{x:event.x,z:event.z},stage:event.stage},
        true,this.mobaArena?.sampleGroundY(event.x,event.z)??0,true,event.elapsed,enemy,local);
      return;
    }
    const snake=h.subMode==='snakeman',plan=event.stage && h.step?viewPlan(h.fighterId,h.step):ultimatePlan(h.fighterId,h.formIndex,snake);
    const base=ultimateSpec(h.fighterId,h.formIndex,snake);
    const spec=event.stage?strikeOf(plan,event.stage,f.lastUltimate?.spec??base):event.power!==undefined?chargedSpec(base,event.power/100):base;
    const from={x:event.fromX,z:event.fromZ},to={x:event.x,z:event.z};
    const cast:UltimateCast|null=event.stage||event.power!==undefined||event.hold!==undefined?
      {spec,origin:from,target:to,...(event.stage?{stage:event.stage}:{}),...(event.also?{also:event.also}:{})}:
      aimUltimate(spec,from,to,MOBA_MAP_CONFIG.halfSize-2,true);
    if(!cast) return;
    this.lastUltimateStart.set(f,event.started);
    const ground=this.mobaArena?.sampleGroundY(event.x,event.z)??0;
    if (local) {
      this.ultimatePendingUntil=0;
      f.rage=h.rage??0;
      this.p1Buffer.clear();
      this.skillChains.reset();
      this.mouseChains.reset();
    }
    if(event.hold!==undefined){
      f.holdUltimate(cast,true,ground,true,event.hold*CHARGE.fullMs/100,enemy);
      return;
    }
    if(event.stage){
      if(plan.kind==='burst')this.cutBeam(f);
      f.startStepCast(cast,plan,ground,true,event.elapsed,enemy,local);
      return;
    }
    if(local && event.power!==undefined)this.aimView.follow(cast,this.cameraRig.camera);
    f.startAimedUltimate(cast,true,ground,true,event.elapsed,enemy,local);
  }

  public triggerP1SkillFromUI(slot: SkillSlot): void {
    if (this.phase !== 'playing' || !this.p1 || !this.p2) return;
    this.sound.unlock();
    const isTraining = this.mode === 'training';
    const free = isTraining && this.trainingInfiniteCooldowns;
    const fwdHeld = this.heldKeys.has(DEFAULT_SETTINGS.bindings.p1_up);
    const backHeld = this.heldKeys.has(DEFAULT_SETTINGS.bindings.p1_down);
    if (slot==='O_ult') {
      this.beginUltimateAim(this.p1);
      return;
    }
    if (slot === 'U_neutral' || slot === 'I_neutral') {
      if (!this.canReadCombatChain()) return;
      if (this.mixMouseSkill(slot === 'U_neutral' ? 'Q' : 'E')) return;
      if (this.pressRecast(slot === 'U_neutral' ? 'Q' : 'E')) return;
      this.mouseChains.reset();
      this.skillChains.press(this.p1, slot === 'U_neutral' ? 'Q' : 'E',
        fwdHeld ? 'W' : backHeld ? 'S' : undefined, performance.now());
    } else {
      this.skillChains.reset();
      this.p1.startSkill(slot, this.p2.position, free, free);
    }
    this.emitHud();
  }

  public triggerP1HeavyFromUI(): void {
    if (
      this.phase !== 'playing' ||
      this.tacticalShopOpen ||
      this.isInteractiveObservationQtePaused() ||
      this.hakiClash.active ||
      !this.p1 ||
      !this.p2 ||
      this.p1RespawnTimer > 0 ||
      this.p1.hp <= 0 ||
      this.p1.state === 'ko'
    ) {
      return;
    }
    this.sound.unlock();
    const fwdHeld = this.heldKeys.has(DEFAULT_SETTINGS.bindings.p1_up);
    const backHeld = this.heldKeys.has(DEFAULT_SETTINGS.bindings.p1_down);
    this.p1Buffer.push({
      action: 'heavy',
      timestampMs: performance.now(),
      forwardHeld: fwdHeld,
      backHeld: backHeld,
      airborne: !this.p1.isGrounded,
    });
    this.emitHud();
  }

  public triggerP1ConditionalFromUI(id: ConditionalSkillId): void {
    if (this.phase !== 'playing') return;
    this.sound.unlock();
    const isTraining = this.mode === 'training';
    this.p1.startConditionalSkill(
      id,
      this.p2.position,
      isTraining && this.trainingInfiniteCooldowns
    );
    this.emitHud();
  }

  public triggerP1CustomSkillFromUI(skillId: string): void {
    if (this.phase !== 'playing' || !this.p1 || !this.p2) return;
    this.sound.unlock();
    const isTraining = this.mode === 'training';
    const free = isTraining && this.trainingInfiniteCooldowns;
    this.p1.startCustomSkill(skillId, this.p2.position, free, free);
    this.emitHud();
  }

  /** The arena's name for a banner, in the player's language. */
  private stageTitle(stage: StageId = this.stage): string {
    return (STAGE_LABELS_I18N[getAppLanguage()][stage] ?? STAGE_LABELS[stage]).toUpperCase();
  }

  /** What a 5v5 is about, with the player's own keys; a phone has its buttons on the screen. */
  private mobaOpeningHint(): string {
    const en = getAppLanguage() === 'en';
    if (isTouchScreen()) {
      return en
        ? 'WALK WITH YOUR MINIONS · BREAK THE TOWERS · DESTROY THE ENEMY NEXUS'
        : 'ĐI CÙNG LÍNH · PHÁ TRỤ · PHÁ HỦY NHÀ CHÍNH ĐỊCH';
    }
    return fillKeys(
      en
        ? 'DESTROY THE ENEMY NEXUS · [P] SHOP · [B] RECALL · [{transform_next}] TEAM ULTIMATE · [Y] CAMERA LOCK'
        : 'PHÁ HỦY NHÀ CHÍNH ĐỊCH · [P] SHOP · [B] VỀ NHÀ · [{transform_next}] HỢP KÍCH · [Y] KHÓA CAM',
      en
    );
  }

  private showBanner(title: string, subtitle: string, accent: string): void {
    const lang = getAppLanguage();
    this.banner = {
      id: this.nextBannerId++,
      title: getLocalizedFightText(title, lang),
      subtitle: getLocalizedFightText(subtitle, lang),
      accent,
    };
    this.bannerTimer = 1.45;
  }

  /** True when the same words were just shown close by, e.g. one stun that caught four heroes. */
  private isWordRepeated(text: string, at: THREE.Vector3): boolean {
    const now = this.elapsed;
    this.recentWords = this.recentWords.filter((w) => now - w.at < 0.7 && w.at <= now);
    if (this.recentWords.some((w) => w.text === text && Math.hypot(w.x - at.x, w.z - at.z) < 9)) return true;
    this.recentWords.push({ text, x: at.x, z: at.z, at: now });
    return false;
  }

  /** Height over `at` for a word: over the head of a duellist and over the damage number there. */
  private aboveHeads(at: THREE.Vector3, offset: number): number {
    if (this.isMobaRiftMode()) return offset;
    for (const f of [this.p1, this.p2]) {
      if (!f?.rig.root.visible || Math.hypot(f.position.x - at.x, f.position.z - at.z) > 1.8) continue;
      offset = Math.max(offset, f.position.y + Math.min(8, f.getRenderedWorldHeight()) + 1.5 - at.y);
    }
    return offset;
  }

  private spawnFloatingText(
    worldPos: THREE.Vector3,
    rawText: string,
    color: string,
    scale = 1,
    rawSubtext?: string,
    yOffset?: number
  ): void {
    if (!this.damageNumbersEnabled) return;
    if (this.isMobaRiftMode()) {
      // Ten heroes in one picture: words are small labels, the damage numbers stay the loudest thing.
      const own = Math.hypot(worldPos.x - this.p1.position.x, worldPos.z - this.p1.position.z) < 2.5;
      if (this.isWordRepeated(rawText, worldPos)) return;
      scale = own ? Math.min(0.78, scale * 0.6) : Math.min(0.7, scale * 0.52);
    }
    const lang = getAppLanguage();
    const text = getLocalizedFightText(rawText, lang);
    const subtext = rawSubtext && getLocalizedFightText(rawSubtext, lang);
    if (this.combatText3D) {
      if (this.phase === 'playing') {
        const hexParsed = Number.parseInt(color.replace('#', ''), 16);
        const colorHex = Number.isFinite(hexParsed) ? hexParsed : 0xffffff;
        const cleaned = text.trim();
        const numMatch = cleaned.match(/^([+-]?)(\d[\d,]*)(!?)$/);
        if (numMatch) {
          const numericVal = Number.parseInt(numMatch[2].replace(/,/g, ''), 10);
          const isHeal = numMatch[1] === '+';
          const isCrit =
            scale >= 1.25 ||
            cleaned.includes('!') ||
            Boolean(rawSubtext && /CRIT|CHÍ MẠNG|BÁ VƯƠNG/i.test(rawSubtext));
          const isGuardBreak = Boolean(rawSubtext && /GUARD BREAK|PHÁ GIÁP|PHÁ KHIÊN/i.test(rawSubtext));
          this.showHit({
            key: `${Math.round(worldPos.x / 3)}:${Math.round(worldPos.z / 3)}:${isHeal}`,
            at: { x: worldPos.x, y: worldPos.y + (isHeal ? 2.6 : 1.3), z: worldPos.z },
            dmg: numericVal,
            f: 0,
            kind: isHeal ? (colorHex === 0x81eaff ? 'ward' : 'heal') : isGuardBreak ? 'shatter' : isCrit ? 'crit' : colorHex === 0xffffff ? 'plain' : colorHex === 0xf87171 ? 'hurt' : 'skill',
            quiet: isGuardBreak,
          });
          if (subtext) this.combatText3D.spawnCombatCallout(worldPos, subtext, { colorHex, scale: 0.65, duration: 0.6, yOffset: this.aboveHeads(worldPos, 2.45) });
        } else {
          this.combatText3D.spawnCombatCallout(worldPos, cleaned, {
            colorHex,
            scale: this.isMobaRiftMode() ? scale : THREE.MathUtils.clamp(scale * 0.68, 0.6, 0.85),
            duration: 0.6,
            subtext,
            yOffset: this.aboveHeads(worldPos, yOffset ?? 2.45),
          });
        }
      }
      return;
    }
    _projVec.copy(worldPos);
    _projVec.y += 2.8;
    _projVec.project(this.cameraRig.camera);
    if (_projVec.z < -1 || _projVec.z > 1) return;

    const screenX = ((_projVec.x + 1) / 2) * 100;
    const screenY = ((1 - _projVec.y) / 2) * 100;
    this.floatingTexts.push({
      id: this.nextTextId++,
      text,
      subtext,
      screenX: THREE.MathUtils.clamp(screenX, 12, 88),
      screenY: THREE.MathUtils.clamp(screenY, 16, 78),
      color,
      scale,
      createdAt: performance.now(),
    });
    if (this.floatingTexts.length > 10) {
      this.floatingTexts.shift();
    }
  }

  private markBlowOnScreen(worldPos: THREE.Vector3, seconds: number): void {
    _projVec.copy(worldPos).project(this.cameraRig.camera);
    if (_projVec.z < -1 || _projVec.z > 1) return;
    this.blowOnScreen = { x: THREE.MathUtils.clamp((_projVec.x + 1) / 2, 0.12, 0.88), y: THREE.MathUtils.clamp((1 - _projVec.y) / 2, 0.16, 0.8) };
    this.blowOnScreenTimer = seconds;
  }

  private attachEvents(): void {
    window.addEventListener('keydown', this.handleKeyDown);
    window.addEventListener('keyup', this.handleKeyUp);
    window.addEventListener('wheel', this.handleWheel, { passive: false });
    window.addEventListener('blur', this.handleWindowBlur);
    window.addEventListener('gld3d:player-jump', this.handlePlayerJumpEvent as EventListener);
    window.addEventListener('gld:pet-equipped', this.handlePetEquippedEvent as EventListener);
    window.addEventListener('gld:ship-equipped', this.handleShipEquippedEvent as EventListener);
    window.addEventListener(
      'gld:team-ship-selected',
      this.handleTeamShipSelectedEvent as EventListener
    );
    const initialPetSync = (
      window as Window & { __gldEquippedPetSync?: { petId: string | null; level: number } }
    ).__gldEquippedPetSync;
    if (initialPetSync && this.equippedPetId === null && initialPetSync.petId) {
      this.setEquippedPet(initialPetSync.petId, initialPetSync.level);
    }
    const initialShipSync = (
      window as Window & {
        __gldEquippedShipSync?: { shipId: string | null; level: number };
        __gldTeamVotedShipSync?: { shipId: string | null; level: number };
      }
    ).__gldEquippedShipSync;
    if (initialShipSync && initialShipSync.shipId) {
      this.setEquippedShip(initialShipSync.shipId, initialShipSync.level);
    }
    const initialTeamShip = (
      window as Window & {
        __gldTeamVotedShipSync?: { shipId: string | null; level: number };
      }
    ).__gldTeamVotedShipSync;
    if (initialTeamShip && initialTeamShip.shipId) {
      this.setTeamVotedShip(initialTeamShip.shipId, initialTeamShip.level, 'p1');
    }
    document.addEventListener('visibilitychange', this.handleVisibilityChange);
    this.renderer?.domElement?.addEventListener(
      'webglcontextlost',
      this.handleWebglContextLost
    );
    this.renderer?.domElement?.addEventListener(
      'webglcontextrestored',
      this.handleWebglContextRestored
    );
    this.renderer?.domElement?.addEventListener(
      'pointerdown',
      this.handleMobaCanvasPointerDown
    );
    this.renderer?.domElement?.addEventListener(
      'contextmenu',
      this.handleMobaCanvasContextMenu
    );
    this.renderer?.domElement?.addEventListener(
      'touchstart',
      this.handleMobaTouchStart,
      { passive: true }
    );
    this.renderer?.domElement?.addEventListener(
      'touchmove',
      this.handleMobaTouchMove,
      { passive: false }
    );
    this.renderer?.domElement?.addEventListener(
      'touchend',
      this.handleMobaTouchEnd,
      { passive: true }
    );
    window.addEventListener('pointermove', this.handleMobaWindowPointerMove);
    window.addEventListener('pointerup', this.handleMobaWindowPointerUp);
    window.addEventListener('pointercancel', this.handleWindowBlur);

    this.resizeObserver = new ResizeObserver(() => {
      if (this.disposed) return;
      const w = Math.max(1, this.container.clientWidth || window.innerWidth || 1280);
      const h = Math.max(1, this.container.clientHeight || window.innerHeight || 720);
      this.cameraRig.resize(w / h);
      this.screenFx?.resize(w, h);
      if (this.inspectionStudio) {
        this.cameraRig.setInspectionViewOffset(true, w, h);
      }
      this.governorWarmupSec = Math.max(this.governorWarmupSec, 1.0);
      this.applyEffectiveRenderQuality(true);
      if (!this.isBackgroundRenderPaused() && !document.hidden) {
        this.renderScene(0.016);
      }
    });
    this.resizeObserver.observe(this.container);
  }

  private handleWheel = (e: WheelEvent): void => {
    if (this.disposed || this.phase !== 'playing' || !this.isMobaRiftMode()) return;
    if (this.tacticalShopOpen) return;
    const target = e.target as HTMLElement | null;
    if (target && target.closest('[data-moba-shop], .overflow-y-auto, .overflow-auto')) return;
    e.preventDefault();
    this.cameraRig?.adjustMobaZoom(e.deltaY * 0.028);
  };

  // `targetTouches`: a thumb on the joystick and a finger on the map are not a pinch.
  private handleMobaTouchStart = (e: TouchEvent): void => {
    if (e.targetTouches.length === 2 && this.isMobaRiftMode() && this.phase === 'playing') {
      const dx = e.targetTouches[0].clientX - e.targetTouches[1].clientX;
      const dy = e.targetTouches[0].clientY - e.targetTouches[1].clientY;
      this.mobaPinchLastDist = Math.hypot(dx, dy);
    }
  };

  private handleMobaTouchMove = (e: TouchEvent): void => {
    if (
      e.targetTouches.length === 2 &&
      this.isMobaRiftMode() &&
      this.phase === 'playing' &&
      !this.tacticalShopOpen
    ) {
      const dx = e.targetTouches[0].clientX - e.targetTouches[1].clientX;
      const dy = e.targetTouches[0].clientY - e.targetTouches[1].clientY;
      const dist = Math.hypot(dx, dy);
      if (this.mobaPinchLastDist > 0) {
        const delta = this.mobaPinchLastDist - dist;
        if (Math.abs(delta) > 0.5) {
          e.preventDefault();
          this.cameraRig?.adjustMobaZoom(delta * 0.14);
        }
      }
      this.mobaPinchLastDist = dist;
    }
  };

  private handleMobaTouchEnd = (e: TouchEvent): void => {
    if (e.targetTouches.length < 2) {
      this.mobaPinchLastDist = 0;
    }
  };

  private readonly handleWebglContextLost = (e: Event): void => {
    e.preventDefault();
    this.webglContextLost = true;
    this.onWebglContextLostChange?.(true);
    console.warn('[GameEngine] WebGL context lost; pausing renders until restored.');
  };

  private readonly handleWebglContextRestored = (): void => {
    this.webglContextLost = false;
    this.onWebglContextLostChange?.(false);
    // Dispose stale FBO handles inside postprocessing composer so restored WebGL context never renders black!
    if (this.composer) {
      try {
        this.composer.dispose();
      } catch {
        // ignore stale dispose
      }
      this.composer = null;
      this.bloomEffect = null;
      this.chromaticEffect = null;
      this.chromaticPass = null;
    }
    this.renderer?.resetState?.();
    const w = Math.max(1, this.container.clientWidth || window.innerWidth || 1280);
    const h = Math.max(1, this.container.clientHeight || window.innerHeight || 720);
    this.renderer?.setSize(w, h, false);
    this.cameraRig?.resize(w / h);
    if (this.mobaRiftActive && this.mobaArena) {
      this.scene.background = new THREE.Color(this.mobaArena.getThemeAtmosphere().skyHex);
    }
    this.forceShadowUpdate = true;
    this.lastTime = performance.now();
    this.lastTickWallMs = this.lastTime;
    this.applyEffectiveRenderQuality(true);
    this.cancelScheduledFrame();
    this.scheduleNextFrame();
  };

  private handleMobaCanvasPointerDown = (e: PointerEvent): void => {
    if (this.disposed || isKeyCaptureActive()) return;
    if (this.phase !== 'playing' || this.tacticalShopOpen) return;
    if (e.target !== this.renderer?.domElement) return;
    if (this.touchControls && e.pointerType === 'touch') return;
    if (e.button===0 && !this.aimOwner && this.p1?.holding) {
      // A held R is let go with a click as well.
      e.preventDefault();
      this.consumedCustomMouseButtons.add('MouseLeft');
      this.sendStep(this.p1);
      return;
    }
    if (this.spellAim.spell && (e.button === 0 || e.button === 2)) {
      e.preventDefault();
      this.consumedCustomMouseButtons.add(e.button === 0 ? 'MouseLeft' : 'MouseRight');
      this.aimView.move(e.clientX, e.clientY);
      if (e.button === 2) this.spellAim.stop();
      else {
        this.spellAim.sticky = true;
        this.castAimedSpell();
      }
      return;
    }
    if (this.aimOwner && (e.button===0 || e.button===2)) {
      e.preventDefault();
      this.consumedCustomMouseButtons.add(e.button===0?'MouseLeft':'MouseRight');
      if (e.button===2) this.cancelUltimateAim();
      else this.confirmUltimate(e.clientX,e.clientY);
      return;
    }
    if (
      typeof document !== 'undefined' &&
      document.activeElement instanceof HTMLElement &&
      document.activeElement.tagName === 'BUTTON'
    ) {
      document.activeElement.blur();
    }
    this.sound.unlock();
    if (this.isMobaRiftMode() && (e.button === 2 || e.button === 1)) {
      this.mobaOrbitDragging = true;
      this.mobaOrbitDraggedDist = 0;
      this.mobaOrbitLastX = e.clientX;
      this.mobaOrbitLastY = e.clientY;
      e.preventDefault();
    }
    const mouseCode: 'MouseLeft' | 'MouseRight' | null =
      e.button === 0 ? 'MouseLeft' : e.button === 2 ? 'MouseRight' : null;
    if (!mouseCode) return;
    if (e.button === 2) e.preventDefault();
    // An armed Q/E follow-up takes the click: left at once, right once it is a click and not a camera drag.
    if (this.followUpArmed()) {
      this.consumedCustomMouseButtons.add(mouseCode);
      if (mouseCode === 'MouseLeft') this.tryFollowUp();
      else this.pendingFollowRightClick = true;
      return;
    }
    const canonical = this.keyRemapper.toCanonical(mouseCode);
    // In the Rift a right drag is a camera gesture. Count only a confirmed click.
    if (this.isMobaRiftMode() && mouseCode === 'MouseRight' &&
        (canonical === DEFAULT_SETTINGS.bindings.p1_heavy || canonical === DEFAULT_SETTINGS.bindings.p1_light) && this.canReadCombatChain()) {
      this.pendingMobaRightClick = canonical;
      this.canceledMobaRightDrag = false;
      return;
    }
    if (this.tryMouseChain(mouseCode)) {
      e.preventDefault();
      this.consumedCustomMouseButtons.add(mouseCode);
      return;
    }
    if (canonical) this.handleP1CanonicalDown(canonical, performance.now(), e.shiftKey, null, mouseCode);
  };

  public setMouseSkills(ids: readonly string[]): void {
    this.mouseChains.setOwned(ids);
  }

  /** The on-screen joystick and buttons are showing: they attack, taps on the map do not. */
  private touchControls = false;

  public setTouchControls(on: boolean): void {
    if (this.touchControls === on) return;
    this.touchControls = on;
    this.setVirtualJoystickInput(0, 0);
    if (!on) this.cancelUltimateAim();
  }

  /** One press in a Haki clash: whoever presses the attack more often wins it. */
  private mashHakiClash(): void {
    this.hakiClash.p1Score += 1;
    this.sound.playPunchLight();
    this.cameraRig.addTrauma(0.15);
  }

  /** Attack button. `first` is the press itself; while it is held the same call repeats plain hits. */
  public touchAttack(first: boolean): void {
    if (this.touchControls && first && this.hakiClash.active) {
      this.mashHakiClash();
      return;
    }
    if (!this.touchControls || !this.canReadCombatChain()) return;
    if (first) {
      this.sound.unlock();
      if (this.followUpArmed()) {
        this.tryFollowUp();
        return;
      }
      if (this.tryMouseChain('MouseLeft')) return;
    } else if (this.p1Buffer.length > 0 || this.skillChains.pending) return;
    this.p1Buffer.push({
      action: 'light',
      timestampMs: performance.now(),
      forwardHeld: false,
      backHeld: false,
      airborne: !this.p1.isGrounded,
    });
  }

  /** Guard-break button: a tap is the heavy hit, holding it charges like the key does. */
  public touchHeavy(down: boolean): void {
    if (!this.touchControls) return;
    const code = DEFAULT_SETTINGS.bindings.p1_heavy;
    if (!down) {
      if (this.heldKeys.has(code)) this.handleP1CanonicalUp(code);
      return;
    }
    if (!this.canReadCombatChain()) return;
    this.sound.unlock();
    if (this.tryMouseChain('MouseRight')) return;
    this.handleP1CanonicalDown(code, performance.now(), false, null);
  }

  /** What the player's hero says next, and when. Late enough for the announcer to finish first. */
  private heroMood: { mood: Mood; at: number } | null = null;
  private heroWasDown = true;
  private heroWasHurt = false;

  private planHeroMood(mood: Mood, delayMs: number): void {
    this.heroMood = { mood, at: performance.now() + delayMs };
  }

  /** Every frame of a match: the hero speaks when walking out, when badly hurt and after a takedown. */
  private watchHeroMood(alive: boolean, hpShare: number): void {
    if (!alive) {
      this.heroWasDown = true;
      this.heroWasHurt = false;
      this.heroMood = null;
      return;
    }
    if (this.heroWasDown) {
      this.heroWasDown = false;
      this.planHeroMood('go', this.isMobaRiftMode() ? (this.mobaElapsedSec < 6 ? 3400 : 1300) : 500);
    } else if (hpShare < 0.22 && !this.heroWasHurt) {
      this.heroWasHurt = true;
      this.planHeroMood('low', this.isMobaRiftMode() ? 900 : 150);
    } else if (hpShare > 0.45) this.heroWasHurt = false;
    const next = this.heroMood;
    const late = next ? performance.now() - next.at : -1;
    if (!next || late < 0) return;
    // Another voice may be sounding: wait for a gap, but not so long that the moment is over.
    if (this.sound.playHeroMood(this.p1.spec.id, next.mood) || late > 1600) this.heroMood = null;
  }

  /** WASD plus the on-screen joystick, as every mode except the 5v5 reads them. */
  private readDuelMove(out: THREE.Vector3): THREE.Vector3 {
    const axis = (plus: string, minus: string, stick: number) =>
      THREE.MathUtils.clamp((this.heldKeys.has(plus) ? 1 : 0) - (this.heldKeys.has(minus) ? 1 : 0) + stick, -1, 1);
    return out.set(axis('KeyD', 'KeyA', this.mobaMoveJoystick.dx), 0, axis('KeyS', 'KeyW', this.mobaMoveJoystick.dz));
  }

  /** Dash button (every mode except the 5v5): the same press as the key, in the joystick's direction. */
  public touchDash(): void {
    if (!this.touchControls || this.isMobaRiftMode() || !this.canReadCombatChain()) return;
    const code = DEFAULT_SETTINGS.bindings.p1_dash;
    this.sound.unlock();
    this.handleP1CanonicalDown(code, performance.now(), false, null);
    this.handleP1CanonicalUp(code);
  }

  /** Guard button: guards while it is held. */
  public touchGuard(down: boolean): void {
    const code = DEFAULT_SETTINGS.bindings.p1_guard;
    if (!down) {
      if (this.heldKeys.has(code)) this.handleP1CanonicalUp(code);
      return;
    }
    if (!this.touchControls || !this.canReadCombatChain()) return;
    this.sound.unlock();
    this.handleP1CanonicalDown(code, performance.now(), false, null);
  }

  /** Skill buttons go through the same Q/E chains as the keys, so combos work the same. */
  public touchSkill(slot: SkillSlot): void {
    if (slot === 'O_ult' || !this.canReadCombatChain()) return;
    this.sound.unlock();
    this.cancelUltimateAim();
    if ((slot === 'U_neutral' || slot === 'I_neutral') && this.mixMouseSkill(slot === 'U_neutral' ? 'Q' : 'E')) return;
    if (this.pressRecast(slot.endsWith('U') || slot === 'U_neutral' ? 'Q' : 'E')) return;
    this.mouseChains.reset();
    const dir = slot === 'W_U' || slot === 'W_I' ? 'W' : slot === 'S_U' || slot === 'S_I' ? 'S' : undefined;
    this.skillChains.press(this.p1, slot.endsWith('U') || slot === 'U_neutral' ? 'Q' : 'E', dir, performance.now());
    this.emitHud();
  }

  /** A tap on R in the middle of another move is kept this long (ms timestamp, 0 = none). */
  private touchUltUntil = 0;

  /**
   * Finger held on R: opens the aim view, pointed at the best target.
   * 'wait' = the hero is still busy with another move, 'no' = nothing to aim (cooldown, rage, cast at once).
   */
  public beginTouchUltimate(): 'open' | 'wait' | 'no' {
    const f = this.p1;
    if (!this.touchControls || this.phase !== 'playing' || !f) return 'no';
    this.sound.unlock();
    this.cancelUltimateAim();
    if (this.pressStep(f)) return 'no';
    const level = this.mobaHeroByUid.get(this.mobaLocalUid)?.level ?? 1;
    const busy = f.hp > 0 && f.state !== 'ko' && !f.canAct() && !f.canHitCancel();
    if (busy && (level >= 4 || !this.isMobaRiftMode()) && f.cooldowns.O_ult <= 0) return 'wait';
    this.beginUltimateAim(f);
    if (this.aimOwner !== f) return 'no';
    this.aimTouchUltimate(0, 0);
    return 'open';
  }

  /** Drag from the R button, -1..1 per axis; a full drag reaches the edge of the range. */
  public aimTouchUltimate(dx: number, dy: number): void {
    const f = this.aimOwner;
    if (!f) return;
    const spec = this.unionAim && this.unionAimSpec ? this.unionAimSpec : ultimateSpec(f.spec.id, f.formIndex, f.subMode === 'snakeman');
    const { x, z } = f.position;
    const len = Math.min(1, Math.hypot(dx, dy));
    let toX = 0;
    let toZ = 0;
    if (len > 0.12) {
      const dir = mobaCameraMove(dx, dy, this.aimView.right);
      const n = Math.hypot(dir.x, dir.z) || 1;
      const reach = Math.max(1, spec.range * len) * 0.995;
      toX = (dir.x / n) * reach;
      toZ = (dir.z / n) * reach;
    } else {
      const face = this.isMobaRiftMode()
        ? this.resolveMobaAimDir()
        : { x: this.p2.position.x - x, z: this.p2.position.z - z };
      const foe = this.isMobaRiftMode()
        ? pickMobaAutoFaceTarget(x, z, face.x, face.z, spec.range, this.collectMobaAimTargets())
        : null;
      const n = Math.hypot(face.x, face.z) || 1;
      toX = foe ? foe.x - x : (face.x / n) * spec.range * 0.6;
      toZ = foe ? foe.z - z : (face.z / n) * spec.range * 0.6;
      const far = Math.hypot(toX, toZ);
      const fit = far > spec.range * 0.995 ? (spec.range * 0.995) / far : far < 0.5 ? 0 : 1;
      toX = fit ? toX * fit : face.x / n;
      toZ = fit ? toZ * fit : face.z / n;
    }
    const edge = this.isMobaRiftMode() ? MOBA_MAP_CONFIG.halfSize - 2.1 : Infinity;
    this.aimView.aimAt(
      THREE.MathUtils.clamp(x + toX, -edge, edge),
      THREE.MathUtils.clamp(z + toZ, -edge, edge)
    );
  }

  /** Finger lifted: cast at the aimed spot. `quick` (a tap) needs no open aim and takes the best target. */
  public castTouchUltimate(quick: boolean): void {
    this.touchUltUntil = 0;
    if (!this.aimOwner) {
      const state = quick ? this.beginTouchUltimate() : 'no';
      if (state === 'wait') this.touchUltUntil = performance.now() + 1100;
      if (state !== 'open') return;
    }
    const f = this.aimOwner;
    if (!f || !this.canAimUltimate(f)) {
      this.cancelUltimateAim();
      return;
    }
    const cast = this.aimView.pick(f.position);
    this.cancelUltimateAim();
    if (cast) this.launchUltimate(f, cast);
  }

  private retryTouchUltimate(): void {
    const until = this.touchUltUntil;
    if (!until) return;
    this.touchUltUntil = 0;
    if (performance.now() > until || !this.p1 || (!this.p1.canAct() && !this.p1.canHitCancel())) {
      if (performance.now() <= until) this.touchUltUntil = until;
      return;
    }
    this.castTouchUltimate(true);
  }

  public cancelTouchUltimate(): void {
    this.touchUltUntil = 0;
    this.cancelUltimateAim();
  }

  private canReadCombatChain(): boolean {
    return this.phase === 'playing' && !this.disposed && !this.tacticalShopOpen &&
      !this.isInteractiveObservationQtePaused() && !this.hakiClash.active &&
      (!this.cinematic?.active || this.cinematic.aimed===true) && this.roundTransitionTimer <= 0 && !isKeyCaptureActive() &&
      !!this.p1 && !!this.p2 && this.p1RespawnTimer <= 0 && this.p1.hp > 0 &&
      this.p1.state !== 'ko' && !this.heldKeys.has(DEFAULT_SETTINGS.bindings.p1_guard);
  }

  private castMouseChain(binding?: CustomSkillBinding): boolean {
    if (!binding) return false;
    const free = this.mode === 'training' && this.trainingInfiniteCooldowns;
    if (!this.p1.startCustomSkill(binding.skillId, this.p2.position, free, free, binding)) return false;
    this.p1Buffer.clear();
    this.p1HeavyHold = 0;
    this.p1LightChargeHold = 0;
    if (this.onlineMode) this.emitLocalCombatSyncNow();
    this.emitHud();
    return true;
  }

  private pendingFollowRightClick = false;
  private adoptedStanceUntil = 0;

  /** A follow-up the server armed (e.g. a projectile Q that hit) and the client missed. */
  private adoptServerFollowUp(): void {
    const me = this.mobaLocalUid ? this.mobaHeroes.find((h) => h.uid === this.mobaLocalUid) : undefined;
    const fv = me?.follow;
    if (!fv || !this.p1 || (this.p1.followReady && !(fv.b === 'R' && this.p1.follow?.band !== 'R'))) return;
    const spec = followUpFor(this.p1.spec.id, fv.b);
    if (!spec) return;
    // R stances add the ultimate's own duration on top of the window, so only Q/E can be dated.
    const armedAt = performance.now() + fv.ms - spec.windowSec * 1000 - 500;
    if (fv.b !== 'R' && armedAt <= this.p1.followUsedAtMs + 150) return;
    if (fv.b === 'R') {
      // Adopt each server-armed stance once; its end time identifies the cast.
      const until = performance.now() + fv.ms;
      if (Math.abs(until - this.adoptedStanceUntil) < 1500) return;
      this.adoptedStanceUntil = until;
    }
    this.p1.armFollowUp(fv.b, spec.on, fv.n, Math.max(0, fv.ms - 500));
  }

  /**
   * Where a repeated Q/E goes: the way the hero runs, and to the mouse only while it points to that side.
   * A hero who stands sends it to the mouse.
   */
  private readonly recastPointer = (): { x: number; z: number } | null => {
    if (this.touchControls || this.aimOwner) return null;
    const move = this.readMobaMoveInput(), run = Math.hypot(move.x, move.z), to = this.spellPointer();
    if (run <= 0.05 || !to) return to;
    const { x, z } = this.p1.position;
    return performance.now() - this.pointerMovedAt <= 6000 && isAheadOf(move.x / run, move.z / run, to.x - x, to.z - z) ? to : null;
  };
  /** Q or E pressed again a moment too early is kept until the hero is free. */
  private recastWant: { band: 'Q' | 'E'; until: number } | null = null;

  /** Q/E pressed while that key still holds a strike: uses it instead of starting the skill anew. */
  private pressRecast(band: 'Q' | 'E'): boolean {
    if (!this.isMobaRiftMode() || !this.p1?.recastReady(band) || !this.canReadCombatChain()) return false;
    this.recastWant = { band, until: performance.now() + 340 };
    this.stepRecast();
    return true;
  }

  private stepRecast(): void {
    const want = this.recastWant;
    if (!want) return;
    if (performance.now() > want.until || !this.p1?.recastReady(want.band) || !this.canReadCombatChain()) {
      this.recastWant = null;
      return;
    }
    this.p1.pointerAim = this.recastPointer;
    const p = this.p1.position, strike = this.p1.startChainStep(want.band, this.p2.position, this.chainFoes(p.x, p.z, 26, 14));
    if (!strike) return;
    this.recastWant = null;
    // The server opens the step first; everything it hits is reported after that.
    const cm = (v: number) => Math.round(v * 100) / 100, last = strike.hops?.[strike.hops.length - 1];
    this.emitMobaAction({ type: 'moba_recast', band: want.band, step: strike.step!, x: cm(last?.x ?? strike.impactX), z: cm(last?.z ?? strike.impactZ) });
    this.chains.begin(this.p1, strike, true);
    // Both change places at once, so the foe has to be taken before the hero leaves.
    if (strike.spec.kind === 'swap' && strike.hops && this.p1.activeAttack) {
      this.landChain(strike, strike.hops, { x: p.x, z: p.z });
      this.p1.activeAttack.hitsRemaining = 0;
    }
    this.p1Buffer.clear();
    this.mouseChains.reset();
    this.skillChains.reset();
    if (this.onlineMode) this.emitLocalCombatSyncNow();
    this.emitHud();
  }

  private readonly chains = new ChainStrikes(this.chainHost());

  private chainHost(): ConstructorParameters<typeof ChainStrikes>[0] {
    const engine = this;
    return {
      get vfx() { return engine.vfx; },
      hero: (f) => f.stepHero(engine.mobaArena?.sampleGroundY(f.position.x, f.position.z) ?? 0, engine.mobaEnemy(f), f === engine.p1),
      foes: (x, z, r, max) => engine.chainFoes(x, z, r, max),
      land: (s, foes, from) => engine.landChain(s, foes, from),
      prey: (f, x, z, r) => {
        const foe = engine.mobaEnemy(f);
        let best: Fighter | null = null, least = r;
        for (const e of engine.mobaFighterMeta.values()) {
          const g = e.fighter, d = Math.hypot(g.position.x - x, g.position.z - z);
          if (g === f || g.hp <= 0 || !g.rig.root.visible || engine.mobaEnemy(g) === foe || d > least) continue;
          best = g;
          least = d;
        }
        return best && { x: best.position.x, z: best.position.z };
      },
      planted: (band, at) => engine.emitMobaAction({ type: 'moba_recast', band, step: -1, x: Math.round(at.x * 100) / 100, z: Math.round(at.z * 100) / 100 }),
      shake: (amount) => engine.cameraRig.addTrauma(amount),
    };
  }

  private mobaEnemy(f: Fighter): boolean {
    if (f === this.p1) return false;
    for (const e of this.mobaFighterMeta.values()) if (e.fighter === f) return e.team !== this.onlineLocalTeam;
    return true;
  }

  /** Enemies of the player around a place, nearest first. */
  private chainFoes(x: number, z: number, r: number, max: number, test: (tx: number, tz: number, body: number) => boolean = () => true): ChainFoe[] {
    return this.findMobaTargetsInArea(x, z, r, Math.max(2, max), test).slice(0, max)
      .map((t) => ({ kind: t.targetKind, id: t.targetId, x: t.tx, z: t.tz }));
  }

  /** Where somebody is now, as long as it can be struck. */
  private chainFoeNow(t: ChainFoe): ChainFoe | null {
    const at = t.kind === 'hero' ? this.mobaHeroes.find((h) => h.uid === t.id && h.alive && !h.passive?.phased && h.visibleToViewer !== false)
      : t.kind === 'minion' ? this.mobaMinions.find((m) => String(m.id) === t.id && m.hp > 0)
      : t.kind === 'monster' ? this.mobaMonsters.find((m) => m.id === t.id && m.alive) : undefined;
    return at ? { ...t, x: at.x, z: at.z } : null;
  }

  /** Reports a blow of a chain step for everybody it met, and shows it. */
  private landChain(s: FollowStrike, foes: ChainFoe[], from: FollowPoint): void {
    const me = this.p1, { spec } = s, heavy = !!spec.cc && spec.cc !== 'slow' && spec.cc !== 'burn', dmg = Math.max(20, Math.round(FOLLOW_BASE_DAMAGE * spec.dmg));
    if (!foes.length || s.band === 'R') return;
    if (!s.paid) {
      s.paid = true;
      me.rage = Math.min(300, me.rage + (heavy ? 22 : 14));
      me.skillEnergy = Math.min(me.maxSkillEnergy, me.skillEnergy + 10);
    }
    foes.forEach((t, i) => {
      if (t.kind === 'tower') this.maybeWarnMobaTowerBackdoorShield(t.id);
      me.refundRecast(s.band, spec, t.kind);
      this.emitMobaAction({ type: 'moba_attack_entity', targetKind: t.kind, targetId: t.id, damage: dmg, moveName: spec.vi, skillSlot: recastSlot(s.band, s.step ?? 0) });
      const kind = t.kind === 'monster' ? this.mobaMonsters.find((m) => m.id === t.id)?.kind : undefined;
      this.triggerMobaSakugaHitFx({
        attacker: me, hitPos: _mobaEnemyTargetVec.set(t.x, 1.4, t.z), yaw: Math.atan2(t.x - from.x, t.z - from.z), damage: dmg,
        tier: heavy ? 'heavy' : 'light', targetKind: t.kind, isEpicMonster: kind === 'kraken' || kind === 'sea_king',
        defenderFighter: t.kind === 'hero' ? this.mobaFighterMeta.get(t.id)?.fighter ?? null : null,
        skillType: me.activeAttack?.motionStyle ?? '', isLocalAttacker: true, playAudio: i === 0,
      });
    });
  }

  /** Blows that the hero's own body deals during a chain step: along a dash, around a landing, on each foe of a ricochet. */
  private strikeChain(atk: NonNullable<Fighter['activeAttack']>, s: FollowStrike): void {
    if (atk.elapsed > atk.startupSec + atk.activeSec + 0.05) return;
    const p = this.p1.position, { spec } = s, me = { x: p.x, z: p.z }, from = { x: s.fromX, z: s.fromZ }, dir = { x: s.dirX, z: s.dirZ };
    const total = atk.totalHits ?? 1;
    let foes: ChainFoe[];
    if (s.hops) {
      const hop = s.hops[s.hopped ?? 0], now = hop ? this.chainFoeNow(hop) : null;
      s.hopped = (s.hopped ?? 0) + 1;
      foes = now ? [now] : [];
    } else if (spec.kind === 'echo') {
      const path = s.path ?? [me], mid = path[Math.floor(path.length / 2)];
      foes = this.chainFoes(mid.x, mid.z, 26, FOLLOW_MAX_TARGETS, (x, z, body) => offPath(path, x, z) <= spec.radius + body);
    } else {
      const line = spec.kind === 'dash' || spec.kind === 'return', len = line ? Math.hypot(s.impactX - s.fromX, s.impactZ - s.fromZ) : 0;
      const shape = line ? { ...spec, range: len } : spec, o = line ? from : me, impact = { x: s.impactX, z: s.impactZ };
      const at = followAtPoint(spec.kind) ? impact : o;
      foes = this.chainFoes(at.x, at.z, line ? len + spec.radius + 1 : followSearchRange(spec), FOLLOW_MAX_TARGETS,
        (x, z, body) => bladeTouches(atk.contact?.blades, x, z, body) && followHitTest(shape, o, dir, impact, { x, z }, body));
      // A single blow that has met nobody yet may still do so while it lasts.
      if (!foes.length && total === 1) return;
    }
    atk.hitsRemaining -= 1;
    atk.nextHitTime = atk.startupSec + (total - atk.hitsRemaining) * atk.hitInterval;
    if (foes.length) {
      atk.didHitEnemy = true;
      this.landChain(s, foes, spec.kind === 'dash' || spec.kind === 'return' ? from : me);
    }
  }

  private followUpArmed(): boolean {
    return this.isMobaRiftMode() && !!this.p1?.followReady && this.canReadCombatChain();
  }

  /** Spends one follow-up charge on the hero's empowered strike. */
  private tryFollowUp(): boolean {
    const spec = this.p1?.followReady;
    if (!spec || !this.canReadCombatChain()) return false;
    const p = this.p1.position;
    const foe = spec.kind === 'shadow'
      ? this.findNearestMobaTarget(p.x, p.z, spec.range + 1.5, () => true)
      : null;
    if (!this.p1.startFollowUp(this.p2.position, foe ? new THREE.Vector3(foe.tx, 0, foe.tz) : null)) return false;
    this.p1Buffer.clear();
    this.mouseChains.reset();
    this.skillChains.reset();
    if (this.onlineMode) this.emitLocalCombatSyncNow();
    this.emitHud();
    return true;
  }

  private tryMouseChain(button: 'MouseLeft' | 'MouseRight'): boolean {
    if (!this.canReadCombatChain()) { this.mouseChains.reset(); return false; }
    this.skillChains.reset();
    const now = performance.now();
    this.castMouseChain(this.mouseChains.expire(this.p1, now));
    const free = this.mode === 'training' && this.trainingInfiniteCooldowns;
    for (const dir of ['W','S'] as const) {
      if (this.heldKeys.has('Key' + dir) &&
          this.p1.tryTriggerCustomSkillByKey(dir + '+' + button, this.p2.position, free, free)) {
        this.mouseChains.reset();
        this.p1Buffer.clear();
        if (this.onlineMode) this.emitLocalCombatSyncNow();
        this.emitHud();
        return true;
      }
    }
    return this.pressMouseChain(button, now);
  }

  private mixMouseSkill(key: 'Q' | 'E' | 'U', now = performance.now()): boolean {
    if (!this.canReadCombatChain() || !this.mouseChains.acceptsKey(this.p1, key, now)) return false;
    this.skillChains.reset();
    this.pressMouseChain(key, now);
    return true;
  }

  private pressMouseChain(input: 'MouseLeft' | 'MouseRight' | 'U' | 'Q' | 'E', now: number) {
    const binding = this.mouseChains.press(this.p1, input, now);
    const route = this.mouseChains.pendingRoute;
    if (route && this.p1.rig.root.visible) {
      this.vfx.combos.charge(this.p1.spec.id, this.p1.position, this.p1.facingYaw,
        this.p1.getFormAccentHex(), route, this.p1.getFormSyncProfile());
    }
    return this.castMouseChain(binding);
  }

  private handleMobaWindowPointerMove = (e: PointerEvent): void => {
    this.aimView?.move(e.clientX,e.clientY);
    this.pointerMovedAt = performance.now();
    // Pointer Events report a second button changing while the first is down as a move.
    if (e.pointerType === 'mouse' && (e.button === 0 || e.button === 2)) {
      if (e.buttons & (e.button === 0 ? 1 : 2)) this.handleMobaCanvasPointerDown(e);
      else this.handleMobaWindowPointerUp(e);
      return;
    }
    if (!this.mobaOrbitDragging) return;
    if (!this.isMobaRiftMode() || this.phase !== 'playing' || this.disposed) {
      this.mobaOrbitDragging = false;
      this.mobaOrbitDraggedDist = 0;
      return;
    }
    const dx = e.clientX - this.mobaOrbitLastX;
    const dy = e.clientY - this.mobaOrbitLastY;
    this.mobaOrbitLastX = e.clientX;
    this.mobaOrbitLastY = e.clientY;
    this.mobaOrbitDraggedDist += Math.hypot(dx, dy);
    if (this.mobaOrbitDraggedDist > 7 && this.pendingMobaRightClick) {
      this.pendingMobaRightClick = null;
      this.canceledMobaRightDrag = true;
      this.mouseChains.reset();
    }
    if (this.mobaOrbitDraggedDist > 7 && this.activeMouseGuards.has('MouseRight')) {
      this.activeMouseGuards.delete('MouseRight');
      this.heldKeys.delete(DEFAULT_SETTINGS.bindings.p1_guard);
      this.p1?.stopGuard();
      if (this.onlineMode) this.emitLocalCombatSyncNow();
    }
    this.cameraRig.rotateMobaCamera(-dx * 0.34, dy * 0.24);
  };

  private handleMobaWindowPointerUp = (e: PointerEvent): void => {
    const wasOrbitDragged = this.mobaOrbitDraggedDist > 7;
    if (e.button !== 0 || !(e.buttons & 6)) {
      this.mobaOrbitDragging = false;
      this.mobaOrbitDraggedDist = 0;
    }
    const mouseCode: 'MouseLeft' | 'MouseRight' | null =
      e.button === 0 ? 'MouseLeft' : e.button === 2 ? 'MouseRight' : null;
    if (!mouseCode) return;

    if (mouseCode === 'MouseRight' && this.pendingFollowRightClick) {
      this.pendingFollowRightClick = false;
      this.consumedCustomMouseButtons.delete(mouseCode);
      if (!wasOrbitDragged) this.tryFollowUp();
      return;
    }
    if (this.consumedCustomMouseButtons.delete(mouseCode)) return;
    const canonical = this.keyRemapper.toCanonical(mouseCode);
    if (mouseCode === 'MouseRight' && (this.pendingMobaRightClick || this.canceledMobaRightDrag)) {
      const pendingClick = this.pendingMobaRightClick;
      this.pendingMobaRightClick = null;
      this.canceledMobaRightDrag = false;
      if (pendingClick && !wasOrbitDragged && canonical && this.phase === 'playing' && !this.tacticalShopOpen) {
        if (this.tryMouseChain(mouseCode)) return;
        this.handleP1CanonicalDown(pendingClick, performance.now(), false, null, mouseCode);
        this.handleP1CanonicalUp(pendingClick, mouseCode);
      }
      return;
    }
    if (canonical) {
      this.handleP1CanonicalUp(canonical, mouseCode);
    }
  };

  private handleMobaCanvasContextMenu = (e: MouseEvent): void => {
    if (this.phase === 'playing' || this.phase === 'paused') {
      e.preventDefault();
    }
  };

  private handleWindowBlur = (): void => {
    this.spellAim.stop();
    this.cancelUltimateAim();
    this.heldKeys.clear();
    this.skillChains.reset();
    this.mouseChains.reset();
    this.consumedCustomMouseButtons.clear();
    this.pendingMobaRightClick = null;
    this.canceledMobaRightDrag = false;
    this.mobaOrbitDragging = false;
    this.mobaOrbitDraggedDist = 0;
    if (this.activeMouseGuards.size > 0) {
      this.activeMouseGuards.clear();
      this.p1?.stopGuard();
    }
    this.p1HeavyHold = 0;
    this.p1LightChargeHold = 0;
    this.p1LightChargeReadyAnnounced = false;
    this.p1LightChargeFxTimer = 0;
    this.p2HeavyHold = 0;
    this.p1AwakenHold = 0;
    if (this.observationQte) {
      this.observationQte.holdingDragKey = false;
    }
  };

  private handlePlayerJumpEvent = (ev?: CustomEvent<{ slot?: 1 | 2 }>): void => {
    const slot = ev?.detail?.slot === 2 ? 2 : 1;
    this.triggerPlayerJump(slot);
  };

  /**
   * Triggers a crisp, responsive Jump for Player 1 (or Player 2 in 2P Local) from keyboard `[SPACE]`
   * or HUD `[SPACE] Nhảy` button / `'gld3d:player-jump'` window event.
   */
  public triggerPlayerJump(slot: 1 | 2 = 1): boolean {
    if (
      this.disposed ||
      this.phase !== 'playing' ||
      this.tacticalShopOpen ||
      this.isInteractiveObservationQtePaused() ||
      this.hakiClash.active
    ) {
      return false;
    }
    if (
      typeof document !== 'undefined' &&
      document.activeElement instanceof HTMLElement &&
      document.activeElement.tagName === 'BUTTON'
    ) {
      document.activeElement.blur();
    }
    const fighter = slot === 2 ? this.p2 : this.p1;
    if (!fighter) return false;
    this.sound.unlock();

    if (slot === 2) {
      _moveP2.set(
        (this.heldKeys.has('ArrowRight') ? 1 : 0) - (this.heldKeys.has('ArrowLeft') ? 1 : 0),
        0,
        (this.heldKeys.has('ArrowDown') ? 1 : 0) - (this.heldKeys.has('ArrowUp') ? 1 : 0)
      );
      const jumped = fighter.tryJump(_moveP2);
      if (!jumped) {
        this.p2Buffer.push({
          action: 'jump',
          timestampMs: performance.now(),
          forwardHeld: this.heldKeys.has('ArrowUp'),
          backHeld: this.heldKeys.has('ArrowDown'),
          airborne: !fighter.isGrounded,
        });
      }
      this.emitHud();
      return jumped;
    }

    if (this.isMobaRiftMode()) {
      const move = this.readMobaMoveInput();
      _moveP1.set(move.x, 0, move.z);
    } else {
      this.readDuelMove(_moveP1);
    }
    const jumped = fighter.tryJump(_moveP1);
    if (!jumped) {
      this.p1Buffer.push({
        action: 'jump',
        timestampMs: performance.now(),
        forwardHeld: this.heldKeys.has('KeyW'),
        backHeld: this.heldKeys.has('KeyS'),
        airborne: !fighter.isGrounded,
      });
    } else if (this.onlineMode) {
      this.emitLocalCombatSyncNow();
    }
    this.emitHud();
    return jumped;
  }

  private handlePetEquippedEvent = (ev: CustomEvent<{ petId?: string | null; level?: number }>): void => {
    const detail = ev.detail;
    if (!detail) return;
    this.setEquippedPet(detail.petId ?? null, detail.level ?? 1);
  };

  private handleShipEquippedEvent = (
    ev: CustomEvent<{ shipId?: string | null; level?: number; shipLevel?: number }>
  ): void => {
    const detail = ev.detail;
    if (!detail) return;
    this.setEquippedShip(
      detail.shipId ?? DEFAULT_STARTER_SHIP_ID,
      detail.level ?? detail.shipLevel ?? 1
    );
  };

  private handleTeamShipSelectedEvent = (
    ev: CustomEvent<{
      shipId?: string | null;
      level?: number;
      shipLevel?: number;
      side?: 'p1' | 'p2';
      teamVotedShip?: { shipId?: string | null; level?: number; shipLevel?: number } | null;
      team2VotedShip?: { shipId?: string | null; level?: number; shipLevel?: number } | null;
    }>
  ): void => {
    const detail = ev.detail;
    if (!detail) return;
    if (detail.team2VotedShip?.shipId) {
      this.setTeamVotedShip(
        detail.team2VotedShip.shipId,
        detail.team2VotedShip.level ?? detail.team2VotedShip.shipLevel ?? 1,
        'p2'
      );
    }
    const primary = detail.teamVotedShip ?? detail;
    if (primary.shipId !== undefined) {
      const targetSide = detail.side === 'p2' ? 'p2' : 'p1';
      this.setTeamVotedShip(
        primary.shipId,
        primary.level ?? primary.shipLevel ?? 1,
        targetSide
      );
    }
  };

  private handleVisibilityChange = (): void => {
    if (document.hidden) {
      this.handleWindowBlur();
      this.sound.stopBattleBgm();
    } else if (!this.disposed) {
      this.lastTime = performance.now();
      this.governorWarmupSec = Math.max(this.governorWarmupSec, 1.0);
      if (this.phase === 'playing' && !this.isMobaRiftMode()) {
        this.sound.startBattleBgm(this.stage);
      }
      if (!this.isBackgroundRenderPaused()) {
        this.requestImmediateShadowUpdate();
        this.cancelScheduledFrame();
        this.scheduleNextFrame();
      }
    }
  };

  private handleKeyDown = (e: KeyboardEvent): void => {
    if (e.code === 'Escape' && this.spellAim.spell) {
      e.preventDefault();
      e.stopPropagation();
      this.spellAim.stop();
      return;
    }
    if (e.code==='Escape' && this.aimOwner) {
      e.preventDefault();
      e.stopPropagation();
      this.cancelUltimateAim();
      return;
    }
    if (e.code === 'F4' && !e.repeat) {
      e.preventDefault();
      this.togglePerfOverlay();
      return;
    }
    if (isKeyCaptureActive()) return;
    const target = e.target as HTMLElement | null;
    if (
      target &&
      (target.tagName === 'INPUT' ||
        target.tagName === 'TEXTAREA' ||
        target.tagName === 'SELECT' ||
        target.isContentEditable)
    ) {
      return;
    }
    const isRawSpace = e.code === 'Space' || e.key === ' ';
    if (isRawSpace && this.phase === 'playing' && !this.tacticalShopOpen) {
      if (
        typeof document !== 'undefined' &&
        document.activeElement instanceof HTMLElement &&
        document.activeElement.tagName === 'BUTTON'
      ) {
        document.activeElement.blur();
      }
      e.preventDefault();
    }
    if (e.repeat) return;
    this.sound.unlock();

    if (this.isMobaRiftMode() && this.phase === 'playing') {
      if (e.code === 'ShiftLeft' || e.code === 'ShiftRight') {
        this.heldKeys.add(e.code);
        return;
      }
      if (
        e.code === 'ArrowLeft' ||
        e.code === 'ArrowRight' ||
        e.code === 'ArrowUp' ||
        e.code === 'ArrowDown'
      ) {
        e.preventDefault();
        this.heldKeys.add(e.code);
        return;
      }
      if (e.code === 'Home') {
        e.preventDefault();
        this.resetMobaCameraView();
        return;
      }
      if (e.code === 'KeyY') {
        e.preventDefault();
        if (e.shiftKey || this.heldKeys.has('ShiftLeft') || this.heldKeys.has('ShiftRight')) {
          this.resetMobaCameraView();
        } else {
          this.toggleMobaCameraLock();
        }
        return;
      }
      if (
        e.code === 'KeyP' &&
        !(
          this.keyRemapper.toCanonical('KeyP') === DEFAULT_SETTINGS.bindings.p1_desperation &&
          this.p1 &&
          this.p1RespawnTimer <= 0 &&
          this.p1.hp > 0 &&
          this.p1.state !== 'ko' &&
          this.p1.desperationReady &&
          !this.p1.desperationUsed
        )
      ) {
        e.preventDefault();
        window.dispatchEvent(new CustomEvent('gld3d:moba-toggle-shop'));
        return;
      }
      if (e.code === 'KeyF' && this.mobaRiftActive) {
        e.preventDefault();
        if (!e.repeat) this.beginSpellAim(false);
        return;
      }
    }

    // Unlimited Per-Form & Character Custom-Bound Skills (supports both chord keys W+KeyZ / S+KeyZ / Shift+KeyZ and single keys)
    if (
      this.phase === 'playing' &&
      !this.isInteractiveObservationQtePaused() &&
      !this.hakiClash.active &&
      this.p1 &&
      this.p2
    ) {
      const isTraining = this.mode === 'training';
      const free = isTraining && this.trainingInfiniteCooldowns;
      const chordCandidates: string[] = [];
      if (this.heldKeys.has('KeyW')) chordCandidates.push(`W+${e.code}`);
      if (this.heldKeys.has('KeyS')) chordCandidates.push(`S+${e.code}`);
      if (this.heldKeys.has('KeyA')) chordCandidates.push(`A+${e.code}`);
      if (this.heldKeys.has('KeyD')) chordCandidates.push(`D+${e.code}`);
      if (e.shiftKey || this.heldKeys.has('ShiftLeft') || this.heldKeys.has('ShiftRight')) {
        chordCandidates.push(`Shift+${e.code}`);
      }
      chordCandidates.push(e.code);

      // The Gear 4 key is a form command, so a custom skill bound to that
      // same key (or chord) must not swallow the input before combat handling.
      const isGear4ToggleInput =
        this.keyRemapper.toCanonical(e.code) === DEFAULT_SETTINGS.bindings.p1_gear4_toggle;
      if (!isGear4ToggleInput) {
        for (const candidateKey of chordCandidates) {
          if (this.p1.tryTriggerCustomSkillByKey(candidateKey, this.p2.position, free, free)) {
            this.skillChains.reset();
            this.mouseChains.reset();
            e.preventDefault();
            this.emitHud();
            return;
          }
        }
      }

      // Optional Tactical Early Command [H] for P1 Flagship Naval Cannon (when Nộ Chiến Hạm >= 80% or Training No-CD)
      if (e.code === 'KeyH' && !this.tacticalShopOpen) {
        if (this.triggerP1FlagshipBarrageFromUI()) {
          e.preventDefault();
          return;
        }
      }

      if (this.isMobaRiftMode() && e.code === 'KeyB') {
        e.preventDefault();
        this.triggerMobaRecall();
        return;
      }

      if (this.isTacticalShopEligible()) {
        if (e.code === 'KeyB') {
          e.preventDefault();
          if (this.tacticalShopOpen) this.closeTacticalShop();
          else this.openTacticalShop();
          return;
        }
        if (!this.tacticalShopOpen) {
          const hotItem = getBattleItemByHotkey(e.code);
          if (hotItem && this.useBattleItem(hotItem.id)) {
            e.preventDefault();
            return;
          }
        }
      }
    }

    if (this.tacticalShopOpen && (isRawSpace || e.code === 'Escape')) {
      e.preventDefault();
      this.closeTacticalShop();
      return;
    }

    const code = this.keyRemapper.toCanonical(e.code) || (isRawSpace ? 'Space' : '');
    if (!code) return;

    if (code === DEFAULT_SETTINGS.bindings.sys_mute) {
      this.toggleMute();
      return;
    }
    if (code === DEFAULT_SETTINGS.bindings.sys_record) {
      e.preventDefault();
      this.toggleVideoRecording();
      return;
    }

    if (this.phase === 'title') {
      if (e.code === 'Enter' || code === 'Space') {
        e.preventDefault();
        this.startMatch();
      }
      return;
    }

    // Pause bound to Escape / Backquote so Combat keys remain unobstructed!
    if (code === DEFAULT_SETTINGS.bindings.sys_pause || code === 'Backquote') {
      if (this.phase === 'playing') {
        this.setPhase('paused');
      } else if (this.phase === 'paused') {
        this.setPhase('playing');
      }
      return;
    }

    if (this.phase !== 'playing') return;

    if (this.mode === 'training') {
      if (code === DEFAULT_SETTINGS.bindings.sys_reset_training) {
        e.preventDefault();
        this.resetTrainingState();
        return;
      }
      if (code === DEFAULT_SETTINGS.bindings.sys_freecam) {
        this.toggleFreeCamera();
        return;
      }
    } else if (this.isMobaRiftMode() && code === DEFAULT_SETTINGS.bindings.sys_freecam) {
      e.preventDefault();
      this.triggerMobaRecall();
      return;
    }

    if (
      this.handleP1CanonicalDown(
        code,
        performance.now(),
        Boolean(e.shiftKey || this.heldKeys.has('ShiftLeft') || this.heldKeys.has('ShiftRight')),
        e
      )
    ) {
      return;
    }

    // --- P2 LOCAL INPUT HANDLING ---
    const nowMs = performance.now();
    if (
      this.mode === '2p_local' &&
      this.p2RespawnTimer <= 0 &&
      this.p2.hp > 0 &&
      this.p2.state !== 'ko'
    ) {
      const p2Fwd = this.heldKeys.has('ArrowUp');
      const p2Back = this.heldKeys.has('ArrowDown');
      const p2Direct = ['Numpad7', 'Numpad8', 'Numpad9', 'NumpadDivide', 'NumpadMultiply'];
      const directIdx = p2Direct.indexOf(code);
      if (directIdx !== -1) {
        this.p2.tryTransform(directIdx, this.p1, false);
        return;
      }
      if (code === 'NumpadAdd') {
        const nextTier = Math.min(this.p2.spec.forms.length - 1, this.p2.formIndex + 1);
        this.p2.tryTransform(nextTier, this.p1, false);
        return;
      }
      if (code === 'NumpadSubtract') {
        this.toggleGear4SubModeForSlot(2);
        return;
      }
      if (code === 'NumpadEnter') {
        this.triggerAwakenButton(2);
        return;
      }
      if (code === 'Slash') {
        this.tryCallAssist(2);
        return;
      }
      if (code === 'Backslash') {
        this.tryTagSwitch(2, 1);
        return;
      }
      if (code === 'ControlRight') {
        this.tryHighSpeedChase(2);
        return;
      }
      if (code === 'Numpad0') {
        this.p2Buffer.push({
          action: 'jump',
          timestampMs: nowMs,
          forwardHeld: p2Fwd,
          backHeld: p2Back,
          airborne: !this.p2.isGrounded,
        });
      } else if (code === 'ShiftRight') {
        this.p2Buffer.push({
          action: 'dash',
          timestampMs: nowMs,
          forwardHeld: p2Fwd,
          backHeld: p2Back,
          airborne: !this.p2.isGrounded,
        });
      } else if (code === 'Numpad1') {
        this.p2Buffer.push({
          action: 'light',
          timestampMs: nowMs,
          forwardHeld: p2Fwd,
          backHeld: p2Back,
          airborne: !this.p2.isGrounded,
        });
      } else if (code === 'Numpad3') {
        this.p2HeavyHold = 0.001;
        this.p2Buffer.push({
          action: 'heavy',
          timestampMs: nowMs,
          forwardHeld: p2Fwd,
          backHeld: p2Back,
          airborne: !this.p2.isGrounded,
        });
      } else if (code === 'Numpad4') {
        this.p2Buffer.push({
          action: 'skill1',
          timestampMs: nowMs,
          forwardHeld: p2Fwd,
          backHeld: p2Back,
          airborne: !this.p2.isGrounded,
        });
      } else if (code === 'Numpad5') {
        this.p2Buffer.push({
          action: 'skill2',
          timestampMs: nowMs,
          forwardHeld: p2Fwd,
          backHeld: p2Back,
          airborne: !this.p2.isGrounded,
        });
      } else if (code === 'Numpad6') {
        this.beginUltimateAim(this.p2);
      } else if (code === 'BracketLeft') {
        this.p2Buffer.push({
          action: 'awakened_super',
          timestampMs: nowMs,
          forwardHeld: p2Fwd,
          backHeld: p2Back,
          airborne: !this.p2.isGrounded,
        });
      } else if (code === 'BracketRight') {
        this.p2Buffer.push({
          action: 'desperation',
          timestampMs: nowMs,
          forwardHeld: p2Fwd,
          backHeld: p2Back,
          airborne: !this.p2.isGrounded,
        });
      } else if (code === 'NumpadDecimal') {
        this.p2Buffer.push({
          action: 'combo_finisher',
          timestampMs: nowMs,
          forwardHeld: p2Fwd,
          backHeld: p2Back,
          airborne: !this.p2.isGrounded,
        });
      } else if (code === 'Numpad2') {
        this.p2.startGuard(nowMs);
      }
    }
  };

  private handleKeyUp = (e: KeyboardEvent): void => {
    const target = e.target as HTMLElement | null;
    const inEditable = Boolean(
      target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable)
    );
    const isRawSpace = e.code === 'Space' || e.key === ' ';
    if (!inEditable && isRawSpace && this.phase === 'playing' && !this.tacticalShopOpen) {
      if (
        typeof document !== 'undefined' &&
        document.activeElement instanceof HTMLElement &&
        document.activeElement.tagName === 'BUTTON'
      ) {
        document.activeElement.blur();
      }
      e.preventDefault();
    }
    if (
      e.code === 'ArrowLeft' ||
      e.code === 'ArrowRight' ||
      e.code === 'ArrowUp' ||
      e.code === 'ArrowDown' ||
      e.code === 'ShiftLeft' ||
      e.code === 'ShiftRight'
    ) {
      this.heldKeys.delete(e.code);
    }
    const code = this.keyRemapper.toCanonical(e.code) || (isRawSpace ? 'Space' : '');
    if (!code) return;
    if (isKeyCaptureActive()) {
      this.heldKeys.delete(code);
      return;
    }
    if (this.spellAim.spell && !this.spellAim.sticky && (e.code === 'KeyF' || code === DEFAULT_SETTINGS.bindings.p1_finisher)) {
      this.castAimedSpell();
    }
    this.handleP1CanonicalUp(code);
    if (this.mode === '2p_local') {
      if (code === 'Numpad2') this.p2.stopGuard();
      if (code === 'Numpad3') {
        if (this.p2HeavyHold >= 0.45 && this.phase === 'playing') {
          this.p2.startComboMove('haki_charged_unblockable', null, this.p1.position);
        }
        this.p2HeavyHold = 0;
      }
    }
  };

  /**
   * Handles both Keyboard and Mouse canonical P1 combat/QTE/HakiClash press events uniformly.
   * Returns true when execution was consumed (QTE/HakiClash) and should not fall through to P2.
   */
  private handleP1CanonicalDown(
    code: string,
    nowMs: number,
    shiftHeld: boolean,
    keyEvent: KeyboardEvent | null,
    mouseSource?: 'MouseLeft' | 'MouseRight'
  ): boolean {
    const def = DEFAULT_SETTINGS.bindings;
    const isP1Light = code === def.p1_light;
    const isP1Kenbun = code === def.p1_kenbunshoku;

    if (this.isInteractiveObservationQtePaused() && this.observationQte) {
      const qte = this.observationQte;
      const isP1Def = qte.defenderSlot === 1;
      if (qte.phase === 'prompt') {
        if ((isP1Def && isP1Kenbun) || (!isP1Def && code === 'Numpad7')) {
          keyEvent?.preventDefault();
          this.observationQteCommit();
        }
      } else if (qte.phase === 'sequence') {
        let mapped: 'W' | 'A' | 'S' | 'D' | null = null;
        if (isP1Def) {
          if (code === def.p1_up) mapped = 'W';
          else if (code === def.p1_left) mapped = 'A';
          else if (code === def.p1_down) mapped = 'S';
          else if (code === def.p1_right) mapped = 'D';
        } else {
          if (code === 'ArrowUp') mapped = 'W';
          else if (code === 'ArrowLeft') mapped = 'A';
          else if (code === 'ArrowDown') mapped = 'S';
          else if (code === 'ArrowRight') mapped = 'D';
        }
        if (mapped) {
          keyEvent?.preventDefault();
          this.observationQteDirection(mapped);
        }
      } else if (qte.phase === 'drag') {
        if ((isP1Def && code === def.p1_jump) || (!isP1Def && code === 'Numpad8')) {
          keyEvent?.preventDefault();
          qte.holdingDragKey = true;
        }
      } else if (qte.phase === 'timing') {
        if ((isP1Def && isP1Light) || (!isP1Def && code === 'Numpad9')) {
          keyEvent?.preventDefault();
          this.observationQteTimingTap();
        }
      }
      return true;
    }

    if (code === def.p1_jump && this.mode === 'training' && this.cinematic?.active) {
      keyEvent?.preventDefault();
      this.skipCinematicUltimate();
      return true;
    }

    const suffix = code === def.p1_awaken ? 'U' : code === def.p1_skill2 ? 'E' : code === def.p1_skill1 ? 'Q' : undefined;
    if (suffix && !mouseSource && this.mixMouseSkill(suffix, nowMs)) {
      keyEvent?.preventDefault();
      return true;
    }
    if (code === def.p1_up || code === def.p1_down) {
      if (this.canReadCombatChain()) this.skillChains.tap(this.p1, code === def.p1_up ? 'W' : 'S', nowMs);
    } else if (code !== def.p1_skill1 && code !== def.p1_skill2 &&
        code !== def.p1_left && code !== def.p1_right) this.skillChains.reset();
    if (!mouseSource && code !== def.p1_up && code !== def.p1_down &&
        code !== def.p1_left && code !== def.p1_right) this.mouseChains.reset();
    this.heldKeys.add(code);
    this.lastKeyTimeMap.set(code, nowMs);

    if (this.hakiClash.active) {
      if (isP1Light) this.mashHakiClash();
      if (code === 'Numpad1' && this.mode === '2p_local') {
        this.hakiClash.p2Score += 1;
        this.sound.playPunchLight();
        this.cameraRig.addTrauma(0.15);
      }
      return true;
    }

    if (this.p1RespawnTimer <= 0 && this.p1.hp > 0 && this.p1.state !== 'ko') {
      if (
        this.isUnionSquadMode() &&
        (code === def.p1_skill1 || code === def.p1_skill2 || code === def.p1_ult)
      ) {
        const t1 = this.lastKeyTimeMap.get(def.p1_skill1);
        const t2 = this.lastKeyTimeMap.get(def.p1_skill2);
        const t3 = this.lastKeyTimeMap.get(def.p1_ult);
        if (t1 !== undefined && t2 !== undefined && t3 !== undefined) {
          const span = Math.max(t1, t2, t3) - Math.min(t1, t2, t3);
          if (span <= 280) {
            this.lastKeyTimeMap.delete(def.p1_skill1);
            this.lastKeyTimeMap.delete(def.p1_skill2);
            this.lastKeyTimeMap.delete(def.p1_ult);
            if (
              (this.p1.state === 'skill' ||
                this.p1.state === 'transform' ||
                this.p1.state === 'attack') &&
              (!this.p1.activeAttack || this.p1.activeAttack.elapsed < 0.28)
            ) {
              this.p1.activeAttack = null;
              this.p1.state = this.p1.isGrounded ? 'idle' : 'jump';
              this.p1.stateTimer = 0;
            }
            this.p1Buffer.clear();
            if (this.triggerTripleTeamUltimate(1)) {
              return true;
            }
          }
        }
      }

      const p1Fwd = this.heldKeys.has(def.p1_up);
      const p1Back = this.heldKeys.has(def.p1_down);

      if (code.startsWith('Digit')) {
        const num = parseInt(code.replace('Digit', ''), 10);
        if (num >= 1 && num <= 5) {
          this.p1.tryTransform(num - 1, this.p2, this.mode === 'training');
          if (this.onlineMode) this.emitLocalCombatSyncNow();
          this.emitHud();
          return true;
        }
      }
      if (code === def.p1_transform_next) {
        if (this.isMobaRiftMode() && this.triggerMobaAllyUnionUltimate()) {
          keyEvent?.preventDefault();
          return true;
        }
        if (this.isUnionSquadMode() && this.triggerTripleTeamUltimate(1)) {
          return true;
        }
        if (shiftHeld) {
          this.p1.tryTransform(0, this.p2, this.mode === 'training');
        } else if (this.p1.spec.id === 'luffy_post_ts' && this.p1.formIndex === 3) {
          this.toggleGear4SubModeForSlot(1);
        } else {
          const nextTier = Math.min(this.p1.spec.forms.length - 1, this.p1.formIndex + 1);
          this.p1.tryTransform(nextTier, this.p2, this.mode === 'training');
        }
        if (this.onlineMode) this.emitLocalCombatSyncNow();
        this.emitHud();
        return true;
      }
      if (code === def.p1_gear4_toggle) {
        this.activateP1SnakemanFromGear4Key();
        return true;
      }

      if (code === def.p1_skill1 || code === def.p1_skill2) {
        if (!this.canReadCombatChain()) return true;
        const other = code === def.p1_skill1 ? def.p1_skill2 : def.p1_skill1;
        // Only a real chord consumes both keys. Overlapping rolls still count as two beats.
        if (this.heldKeys.has(other) && nowMs - (this.lastKeyTimeMap.get(other) ?? -Infinity) <= 85 &&
            this.p1.tryConquerorBurst(this.p2)) {
          this.skillChains.reset();
          if (this.onlineMode) this.emitLocalCombatSyncNow();
          return true;
        }
        if (this.pressRecast(code === def.p1_skill1 ? 'Q' : 'E')) return true;
        this.skillChains.press(this.p1, code === def.p1_skill1 ? 'Q' : 'E',
          p1Fwd ? 'W' : p1Back ? 'S' : undefined, nowMs);
        return true;
      }

      // Guard + Light Attack => Guard Counter!
      if (isP1Light && this.heldKeys.has(def.p1_guard)) {
        if (this.p1.stamina >= 20) {
          this.p1.stamina -= 20;
          this.p1.stopGuard();
          this.p1.startComboMove('guard_counter', null, this.p2.position);
          if (this.onlineMode) this.emitLocalCombatSyncNow();
        }
        return true;
      }

      if (code === def.p1_awaken) {
        this.p1AwakenHold = 0.001;
        this.p1AwakenDeTransformed = false;
        if (this.p1.formIndex === 0) {
          this.triggerAwakenButton(1);
          this.p1AwakenHold = 0;
        }
        return true;
      }
      if (code === def.p1_assist) {
        if (this.isMobaRiftMode()) return true;
        this.tryCallAssist(1);
        return true;
      }
      if (code === def.p1_tag) {
        if (this.isMobaRiftMode()) return true;
        if (
          this.onlineMode === 'RANKED_1V1_TEAM_RELAY' ||
          this.localRelayBotMode === 'team_relay_bot'
        ) {
          this.triggerRelayTagV(0);
          return true;
        }
        this.tryTagSwitch(1, shiftHeld ? 2 : 1);
        return true;
      }
      if (code === def.p1_tag_alt) {
        if (this.isMobaRiftMode()) return true;
        if (
          this.onlineMode === 'RANKED_1V1_TEAM_RELAY' ||
          this.localRelayBotMode === 'team_relay_bot'
        ) {
          this.triggerRelayTagV(1);
          return true;
        }
        this.tryTagSwitch(1, 2);
        return true;
      }
      if (code === def.p1_chase) {
        this.tryHighSpeedChase(1);
        return true;
      }

      if (code === def.p1_jump || code === 'Space') {
        keyEvent?.preventDefault();
        this.p1Buffer.push({
          action: 'jump',
          timestampMs: nowMs,
          forwardHeld: p1Fwd,
          backHeld: p1Back,
          airborne: !this.p1.isGrounded,
        });
      } else if (code === def.p1_dash) {
        if (this.tryHighSpeedChase(1)) {
          return true;
        }
        this.p1Buffer.push({
          action: 'dash',
          timestampMs: nowMs,
          forwardHeld: p1Fwd,
          backHeld: p1Back,
          airborne: !this.p1.isGrounded,
        });
      } else if (isP1Light) {
        this.p1LightChargeHold = 0.001;
        this.p1LightChargeReadyAnnounced = false;
        this.p1LightChargeFxTimer = 0;
        this.p1Buffer.push({
          action: 'light',
          timestampMs: nowMs,
          forwardHeld: p1Fwd,
          backHeld: p1Back,
          airborne: !this.p1.isGrounded,
        });
      } else if (code === def.p1_heavy) {
        this.p1HeavyHold = 0.001;
        this.p1Buffer.push({
          action: 'heavy',
          timestampMs: nowMs,
          forwardHeld: p1Fwd,
          backHeld: p1Back,
          airborne: !this.p1.isGrounded,
        });
      } else if (code === def.p1_ult) {
        this.beginUltimateAim(this.p1);
      } else if (code === def.p1_awakened_super) {
        this.p1Buffer.push({
          action: 'awakened_super',
          timestampMs: nowMs,
          forwardHeld: p1Fwd,
          backHeld: p1Back,
          airborne: !this.p1.isGrounded,
        });
      } else if (code === def.p1_desperation) {
        this.p1Buffer.push({
          action: 'desperation',
          timestampMs: nowMs,
          forwardHeld: p1Fwd,
          backHeld: p1Back,
          airborne: !this.p1.isGrounded,
        });
      } else if (code === def.p1_finisher) {
        if (this.isMobaRiftMode() && this.mobaRiftActive) {
          keyEvent?.preventDefault();
          if (keyEvent && !mouseSource) {
            if (!keyEvent.repeat) this.beginSpellAim(false);
          } else this.triggerMobaSummonerSpell();
          return true;
        }
        this.p1Buffer.push({
          action: 'combo_finisher',
          timestampMs: nowMs,
          forwardHeld: p1Fwd,
          backHeld: p1Back,
          airborne: !this.p1.isGrounded,
        });
      } else if (code === def.p1_guard) {
        if (mouseSource) this.activeMouseGuards.add(mouseSource);
        this.p1.startGuard(nowMs);
        if (this.onlineMode) this.emitLocalCombatSyncNow();
      }
    }
    return false;
  }

  private handleP1CanonicalUp(
    code: string,
    mouseSource?: 'MouseLeft' | 'MouseRight'
  ): void {
    const def = DEFAULT_SETTINGS.bindings;
    this.heldKeys.delete(code);
    if (this.isInteractiveObservationQtePaused() && this.observationQte) {
      if (this.observationQte.phase === 'drag') {
        const isP1Def = this.observationQte.defenderSlot === 1;
        if ((isP1Def && code === def.p1_jump) || (!isP1Def && code === 'Numpad8')) {
          this.observationQteDragEnd();
        }
      }
      return;
    }
    if (code === def.p1_awaken) {
      if (
        this.p1AwakenHold > 0 &&
        this.p1AwakenHold < 0.58 &&
        !this.p1AwakenDeTransformed &&
        this.phase === 'playing'
      ) {
        this.triggerAwakenButton(1);
      }
      this.p1AwakenHold = 0;
      this.p1AwakenDeTransformed = false;
    }
    if (code === def.p1_guard) {
      if (mouseSource) this.activeMouseGuards.delete(mouseSource);
      this.p1.stopGuard();
      if (this.onlineMode) this.emitLocalCombatSyncNow();
    }
    if (code === def.p1_light) {
      const heldSec = this.p1LightChargeHold;
      this.p1LightChargeHold = 0;
      const wasAnnounced = this.p1LightChargeReadyAnnounced;
      this.p1LightChargeReadyAnnounced = false;
      this.p1LightChargeFxTimer = 0;
      if (
        heldSec >= 0.22 &&
        this.phase === 'playing' &&
        this.p1RespawnTimer <= 0 &&
        this.p1.hp > 0 &&
        this.p1.state !== 'ko'
      ) {
        const metrics = this.getGuardBreakChargeMetrics();
        const progress = Math.min(1, (heldSec - 0.22) / Math.max(0.2, metrics.requiredSec));
        if (progress >= 1 || wasAnnounced) {
          this.p1.activeAttack = null;
          this.p1.state = this.p1.isGrounded ? 'idle' : 'jump';
          this.p1.stateTimer = 0;
          this.p1.startComboMove('haki_charged_unblockable', null, metrics.targetPos);
          this.spawnFloatingText(
            this.p1.position,
            '💥 HAKI PHÁ GIÁP!',
            '#fbbf24',
            1.22,
            metrics.attackerArmorPenPct > 0
              ? `Xuyên Giáp ${metrics.attackerArmorPenPct}%`
              : undefined
          );
          if (this.onlineMode) this.emitLocalCombatSyncNow();
        } else if (heldSec >= 0.34) {
          this.spawnFloatingText(
            this.p1.position,
            `Chưa đủ lực (${Math.round(progress * 100)}%)`,
            '#94a3b8',
            0.92,
            metrics.targetArmor > 0 ? `Giáp Địch ${metrics.targetArmor}` : undefined
          );
        }
        this.emitHudImmediate();
      }
    }
    if (code === def.p1_heavy) {
      if (this.p1HeavyHold >= 0.45 && this.phase === 'playing') {
        const metrics = this.getGuardBreakChargeMetrics();
        this.p1.startComboMove('haki_charged_unblockable', null, metrics.targetPos);
        if (this.onlineMode) this.emitLocalCombatSyncNow();
      }
      this.p1HeavyHold = 0;
    }
  }

  private getGuardBreakChargeMetrics(): {
    targetArmor: number;
    attackerArmorPenPct: number;
    requiredSec: number;
    targetPos: THREE.Vector3;
  } {
    let targetArmor = 0;
    let attackerArmorPenPct = 0;
    let targetPos = this.p2?.position ?? this.p1.position;

    if (this.isMobaRiftMode() && this.mobaRiftActive) {
      const localHero = this.mobaHeroByUid.get(this.mobaLocalUid);
      if (localHero) {
        for (const id of localHero.items) {
          attackerArmorPenPct += MOBA_ITEM_MAP[id]?.stats.armorPenPct ?? 0;
        }
        attackerArmorPenPct = Math.min(65, attackerArmorPenPct);
      }
      let bestDist = Infinity;
      let nearestEnemy = null as ReturnType<typeof this.mobaHeroByUid.get> | null;
      for (const h of this.mobaHeroes) {
        if (h.team === this.onlineLocalTeam || !h.alive) continue;
        const d = Math.hypot(h.x - this.p1.position.x, h.z - this.p1.position.z);
        if (d < bestDist) {
          bestDist = d;
          nearestEnemy = h;
        }
      }
      if (nearestEnemy) {
        for (const id of nearestEnemy.items) {
          targetArmor += MOBA_ITEM_MAP[id]?.stats.armor ?? 0;
        }
        const blessed = (id: 'kraken_buff' | 'kraken_emperor') => nearestEnemy!.buffs.some((bf) => bf.id === id && bf.remainingSec > 0);
        const ward = blessed('kraken_emperor') ? KRAKEN_BLESSING[2] : blessed('kraken_buff') ? KRAKEN_BLESSING[1] : null;
        if (ward) targetArmor = Math.round(targetArmor * ward.armorMult) + ward.armorFlat;
        if (bestDist <= 18) {
          targetPos = _mobaEnemyTargetVec.set(nearestEnemy.x, nearestEnemy.y ?? 0, nearestEnemy.z);
        }
      }
      const netArmor = Math.max(0, targetArmor * (1 - Math.min(0.65, attackerArmorPenPct / 100)));
      const requiredSec = Number(Math.max(0.48, Math.min(1.8, 0.52 + netArmor / 300)).toFixed(2));
      return { targetArmor, attackerArmorPenPct, requiredSec, targetPos };
    }

    const atkStats = this.p1.effectiveCombatStats;
    const defStats = this.p2.effectiveCombatStats;
    const petBuffs =
      !this.onlineMode && this.equippedPetId
        ? computePetActiveBonuses(this.equippedPetId, this.equippedPetLevel)
        : null;
    attackerArmorPenPct = Math.min(
      75,
      (atkStats.critPassive.effectId === 'ROOM_PIERCE' ? 35 : 0) +
        (petBuffs ? petBuffs.armorPenPct : 0)
    );
    const defPct =
      (this.p2.armorShredTimer > 0 ? Math.max(0, defStats.defensePct - 25) : defStats.defensePct) +
      Math.round((this.p2.currentForm?.multipliers.armor ?? 0) * 100);
    targetArmor = Math.max(0, Math.round(defPct * 4));
    const netArmor = Math.max(0, targetArmor * (1 - Math.min(0.75, attackerArmorPenPct / 100)));
    const requiredSec = Number(Math.max(0.48, Math.min(1.7, 0.52 + netArmor / 300)).toFixed(2));
    return { targetArmor, attackerArmorPenPct, requiredSec, targetPos };
  }

  private processPlayerBuffer(
    fighter: Fighter,
    opponent: Fighter,
    buffer: InputBufferQueue,
    moveVec: THREE.Vector3,
    nowMs: number
  ): void {
    const isTraining = this.mode === 'training';
    const infCd = isTraining && this.trainingInfiniteCooldowns;
    const shouldImmediateNetSync = Boolean(this.onlineMode && fighter === this.p1);
    if (fighter === this.p1 && this.recastWant) this.stepRecast();
    if (fighter === this.p1 && this.skillChains.pending) {
      const now = performance.now();
      const def = DEFAULT_SETTINGS.bindings;
      // Keep enough time for a simultaneous Haki chord without spending rage on Q first.
      const waitForChord = fighter.haki >= 35 &&
        ((this.heldKeys.has(def.p1_skill1) && now - (this.lastKeyTimeMap.get(def.p1_skill1) ?? -Infinity) <= 85) ||
         (this.heldKeys.has(def.p1_skill2) && now - (this.lastKeyTimeMap.get(def.p1_skill2) ?? -Infinity) <= 85));
      const beat = !waitForChord && this.skillChains.ready(fighter, now);
      if (beat) {
        fighter.pointerAim = this.isMobaRiftMode() ? this.recastPointer : null;
        const cancel = beat.stage === 1 && beat.taps < 2 && resolveComboCancelSkill(
          fighter.comboChain, beat.key === 'Q' ? 'skill1' : 'skill2', fighter.equippedComboTechs,
          beat.direction === 'W', beat.direction === 'S');
        const cast = (cancel && fighter.startComboMove(cancel, null, opponent.position)) ||
          fighter.startSkill(beat.slot, opponent.position, infCd, infCd, beat);
        if (cast && shouldImmediateNetSync) this.emitLocalCombatSyncNow();
        this.emitHudImmediate();
        return;
      }
    }
    const entry = buffer.consume(nowMs);
    if (!entry) return;

    if (entry.action === 'jump') {
      fighter.tryJump(moveVec);
      if (shouldImmediateNetSync) this.emitLocalCombatSyncNow();
    } else if (entry.action === 'dash') {
      if (this.isMobaRiftMode()) return;
      fighter.tryDash(moveVec, opponent.position);
      if (shouldImmediateNetSync) this.emitLocalCombatSyncNow();
    } else if (entry.action === 'light') {
      const moveId = resolveNextComboMove(
        fighter.comboChain,
        'J',
        !fighter.isGrounded,
        fighter.state === 'dash',
        entry.forwardHeld,
        entry.backHeld,
        fighter.equippedComboTechs
      );
      fighter.startComboMove(moveId, 'J', opponent.position);
      if (shouldImmediateNetSync) this.emitLocalCombatSyncNow();
    } else if (entry.action === 'heavy') {
      const moveId = resolveNextComboMove(
        fighter.comboChain,
        'L',
        !fighter.isGrounded,
        false,
        entry.forwardHeld,
        entry.backHeld,
        fighter.equippedComboTechs
      );
      fighter.startComboMove(moveId, 'L', opponent.position);
      if (shouldImmediateNetSync) this.emitLocalCombatSyncNow();
    } else if (entry.action === 'ult') {
      this.beginUltimateAim(fighter);
    } else if (entry.action === 'skill1' || entry.action === 'skill2') {
      if (entry.action === 'skill1' || entry.action === 'skill2') {
        const comboCancelMove = resolveComboCancelSkill(
          fighter.comboChain,
          entry.action,
          fighter.equippedComboTechs,
          entry.forwardHeld,
          entry.backHeld
        );
        if (comboCancelMove && fighter.startComboMove(comboCancelMove, null, opponent.position)) {
          if (shouldImmediateNetSync) this.emitLocalCombatSyncNow();
          return;
        }
      }
      const slot = resolveDirectionalSkillSlot(
        entry.action,
        entry.forwardHeld,
        entry.backHeld
      );
      // In Training Mode, if No-CD is ON, skills are free; if No-CD is OFF, test real 0/100/200/300 Rage spending!
      if (fighter.startSkill(slot, opponent.position, infCd, infCd)) {
        if (shouldImmediateNetSync) this.emitLocalCombatSyncNow();
        this.emitHudImmediate();
      }
    } else if (entry.action === 'awakened_super') {
      if (fighter.startConditionalSkill('Y_awakened', opponent.position, infCd)) {
        if (shouldImmediateNetSync) this.emitLocalCombatSyncNow();
        this.emitHudImmediate();
      }
    } else if (entry.action === 'desperation') {
      if (fighter.startConditionalSkill('P_desperation', opponent.position, infCd)) {
        if (shouldImmediateNetSync) this.emitLocalCombatSyncNow();
        this.emitHudImmediate();
      }
    } else if (entry.action === 'combo_finisher') {
      if (fighter.startConditionalSkill('F_finisher', opponent.position, infCd)) {
        if (shouldImmediateNetSync) this.emitLocalCombatSyncNow();
        this.emitHudImmediate();
      }
    }
  }

  private resolveCombatCollisions(nowMs: number): void {
    const combos = getCombosData();

    if (
      !this.hakiClash.active &&
      this.p1.activeAttack &&
      this.p2.activeAttack &&
      !this.p1.activeAttack.targeted && !this.p2.activeAttack.targeted &&
      (this.p1.activeAttack.isSkill || this.p1.activeAttack.isUltimate) &&
      (this.p2.activeAttack.isSkill || this.p2.activeAttack.isUltimate) &&
      this.p1.position.distanceTo(this.p2.position) < 6.8
    ) {
      this.triggerHakiClash();
      return;
    }

    this.checkMeleeHit(
      this.p1,
      this.p2,
      nowMs,
      combos.perfectGuardWindowMs,
      combos.hitstopFrames
    );
    this.checkMeleeHit(
      this.p2,
      this.p1,
      nowMs,
      combos.perfectGuardWindowMs,
      combos.hitstopFrames
    );
    if (this.p1Assist) {
      this.checkMeleeHit(
        this.p1Assist.fighter,
        this.p2,
        nowMs,
        combos.perfectGuardWindowMs,
        combos.hitstopFrames
      );
    }
    if (this.p2Assist) {
      this.checkMeleeHit(
        this.p2Assist.fighter,
        this.p1,
        nowMs,
        combos.perfectGuardWindowMs,
        combos.hitstopFrames
      );
    }

    for (let i = this.projectiles.projectiles.length - 1; i >= 0; i--) {
      const p = this.projectiles.projectiles[i];
      const attacker = p.ownerSlot === 1 ? this.p1 : this.p2;
      const defender = p.ownerSlot === 1 ? this.p2 : this.p1;

      // Sustained Kamehameha-style Bolo Breath Beam: lock origin to Dragon's roaring jaws & apply multi-tick corridor burn!
      if (p.isSustainedBeam) {
        if (p.kind === 'bolo_breath_beam' && attacker.state !== 'ko') {
          const standH = attacker.getRenderedWorldHeight();
          const jawY = attacker.position.y + Math.min(6.2, standH * 0.65);
          const fwdX = Math.sin(attacker.facingYaw);
          const fwdZ = Math.cos(attacker.facingYaw);
          _defCenterVec.set(
            attacker.position.x + fwdX * 2.8,
            jawY,
            attacker.position.z + fwdZ * 2.8
          );
          this.projectiles.updateBeamAnchor(p, _defCenterVec);
        }
        if (p.visualOnly) continue;
        this.arena.checkPropImpact(p.position, p.radius, p.damage);
        _defCenterVec.set(defender.position.x, defender.position.y + 1.8, defender.position.z);
        if (defender.invulnTimer <= 0 && !defender.untargetable && defender.state !== 'ko') {
          const beamHit = this.projectiles.tryConsumeSustainedBeamHit(p, _defCenterVec, 1.35);
          if (beamHit) {
            this.cameraRig.addTrauma(beamHit.isFinalBurst ? 0.62 : 0.22);
            if (beamHit.isFinalBurst || beamHit.tickIndex % 3 === 1) {
              this.arena.spawnGroundCrack(
                beamHit.hitPos,
                beamHit.isFinalBurst ? 13.5 * (p.beamScale || 1) : 5.6 * (p.beamScale || 1),
                p.lightningColor ?? p.color
              );
            }
            this.applyHit(
              attacker,
              defender,
              {
                sourceSlot: p.sourceSlot,
                baseDamage: beamHit.isFinalBurst
                  ? Math.round(p.damage * 1.45)
                  : p.damage,
                knockback: beamHit.isFinalBurst ? p.knockback * 1.35 : p.knockback * 0.45,
                launchY: beamHit.isFinalBurst ? 9.5 : 2.2,
                guardDamage: 45,
                hakiGain: 0,
                unblockable: p.isUltimateProjectile,
                guardBreak: true,
                burn: true,
                hakiLightning: p.hakiLightning,
                hitstopKey: beamHit.isFinalBurst ? 'ultimate' : 'skill',
                hitstopFrames: beamHit.isFinalBurst
                  ? Math.max(3, Math.round(combos.hitstopFrames.ultimate * 0.45))
                  : 1,
                hitPos: beamHit.hitPos,
                isUltimate: p.isUltimateProjectile,
                disableComboProration: p.isUltimateProjectile,
              },
              nowMs,
              combos.perfectGuardWindowMs
            );
          }
        }
        continue;
      }

      this.arena.checkPropImpact(p.position, p.radius, p.damage);
      _defCenterVec.set(defender.position.x, defender.position.y + 1.8, defender.position.z);

      if (p.groundDetonated) {
        const splashR = Math.max(p.radius + 1.5, p.aoeSplashRadius || 14.0);
        this.arena.spawnGroundCrack(p.position, splashR, p.color);
        this.cameraRig.addTrauma(0.82);
        if (
          defender.invulnTimer <= 0 && !defender.untargetable &&
          defender.state !== 'ko' &&
          p.position.distanceTo(_defCenterVec) <= splashR
        ) {
          const alreadyHitThisUlt =
            p.isUltimateProjectile &&
            p.ultCastId > 0 &&
            attacker.lastUltPrimaryHitCastId === p.ultCastId;
          const effBaseDmg = alreadyHitThisUlt
            ? Math.max(25, Math.round(p.damage * 0.45))
            : p.damage;
          if (p.isUltimateProjectile && p.ultCastId > 0) {
            attacker.lastUltPrimaryHitCastId = p.ultCastId;
          }
          this.applyHit(
            attacker,
            defender,
            {
              sourceSlot: p.sourceSlot,
              baseDamage: effBaseDmg,
              knockback: p.knockback,
              launchY: p.isUltimateProjectile ? 12.2 : 6.5,
              guardDamage: 100,
              hakiGain: 0,
              unblockable: p.isUltimateProjectile,
              guardBreak: true,
              burn: p.burn,
              hakiLightning: p.hakiLightning,
              hitstopKey: p.isUltimateProjectile ? 'ultimate' : 'skill',
              hitstopFrames: p.isUltimateProjectile
                ? combos.hitstopFrames.ultimate
                : combos.hitstopFrames.skill,
              hitPos: _defCenterVec,
              isUltimate: p.isUltimateProjectile,
              disableComboProration: p.isUltimateProjectile,
            },
            nowMs,
            combos.perfectGuardWindowMs
          );
        }
        this.projectiles.removeAt(i);
        continue;
      }

      if (
        defender.invulnTimer <= 0 && !defender.untargetable &&
        defender.state !== 'ko' &&
        p.position.distanceTo(_defCenterVec) <= p.radius + 1.35
      ) {
        if (!claimProjectileHit(p)) {
          this.projectiles.removeAt(i);
          continue;
        }
        if (p.isUltimateProjectile) {
          const alreadyHitThisUlt =
            p.ultCastId > 0 && attacker.lastUltPrimaryHitCastId === p.ultCastId;
          const effBaseDmg = alreadyHitThisUlt
            ? Math.max(25, Math.round(p.damage * 0.45))
            : p.damage;
          if (p.ultCastId > 0) {
            attacker.lastUltPrimaryHitCastId = p.ultCastId;
          }
          this.projectiles.detonateImpact(p);
          this.arena.spawnGroundCrack(
            defender.position,
            p.kind === 'colossal_meteor' ? 14.0 : 9.2,
            p.color
          );
          this.applyHit(
            attacker,
            defender,
            {
              sourceSlot: p.sourceSlot,
              baseDamage: effBaseDmg,
              knockback: p.knockback,
              launchY: 11.8,
              guardDamage: 100,
              hakiGain: 0,
              unblockable: true,
              guardBreak: true,
              burn: p.burn,
              hakiLightning: p.hakiLightning,
              hitstopKey: 'ultimate',
              hitstopFrames: combos.hitstopFrames.ultimate,
              hitPos: p.position,
              isUltimate: true,
              disableComboProration: true,
            },
            nowMs,
            combos.perfectGuardWindowMs
          );
        } else {
          this.applyHit(
            attacker,
            defender,
            {
              sourceSlot: p.sourceSlot,
              baseDamage: p.damage,
              skillType: p.kaminari ? 'gear5_kaminari_throw_lightning' : undefined,
              knockback: p.knockback,
              launchY: 5.5,
              guardDamage: p.guardBreak ? 100 : 28,
              hakiGain: 6,
              unblockable: Boolean(p.kaminari) && p.sourceSlot === 'skill_U',
              guardBreak: p.guardBreak,
              burn: p.burn,
              hakiLightning: p.hakiLightning,
              hitstopKey: 'skill',
              hitstopFrames: combos.hitstopFrames.skill,
              hitPos: p.position,
            },
            nowMs,
            combos.perfectGuardWindowMs
          );
        }
        if (p.kaminari) this.projectiles.detonateImpact(p);
        this.projectiles.removeAt(i);
      }
    }

    _sepVec.subVectors(this.p2.position, this.p1.position);
    _sepVec.y = 0;
    const d = _sepVec.length();
    const minDist = 1.65;
    if (
      this.p1.state !== 'ko' &&
      this.p2.state !== 'ko' &&
      d > 0.001 &&
      d < minDist &&
      Math.abs(this.p1.position.y - this.p2.position.y) < 2.2
    ) {
      const push = (minDist - d) * 0.5;
      _sepVec.divideScalar(d);
      this.p1.position.addScaledVector(_sepVec, -push);
      this.p2.position.addScaledVector(_sepVec, push);
    }
  }

  private rewardUltimateHit(attacker:Fighter,enemy:Fighter,lost:number) {
    const a=attacker.activeAttack?.targeted;
    if(!a || lost<=0 || attacker.hp<=0 || this.bossRaidHud)return;
    const {spec}=a.cast;
    if(!a.healed && !a.plan)attacker.spawnUltimateDrops(a.cast,enemy.position);
    const heal=Math.min(attacker.maxHp-attacker.hp,
      a.plan?.drains?Math.round(lost*.45):drainHeal(spec,lost)+(a.healed?0:supportHeal(spec,attacker)));
    a.healed=true;
    if(heal>0){
      attacker.hp+=heal;
      this.vfx.spawnShockwave(attacker.position,0x4bffa6,.4,3.2,.4);
      this.spawnFloatingText(attacker.position,'+'+heal,'#76ffb6',1.05);
    }
    if(!a.controlled.has(enemy) && precisionHit(a.cast,enemy.position)){
      this.vfx.spawnShockwave(enemy.position,0xffc233,.35,3.9,.28);
      this.spawnFloatingText(enemy.position,'✦ +22%','#ffe481',1.16);
    }
  }

  private applyDuelUltimateControl(victim:Fighter,cast:UltimateCast,beat=0) {
    const cc=remainingControl(cast.spec,beat);
    const duration=cc.durationMs/1000;
    const areaStun=cc.kind==='stun' || cc.secondary?.kind==='stun';
    const slow=cc.kind==='slow'?cc:cc.secondary?.kind==='slow'?cc.secondary:undefined;
    if (slow) {
      victim.slowTimer=slow.durationMs/1000;
      victim.slowPct=slow.slowPct??.3;
    }
    if (cc.kind==='stun') {
      victim.state=cast.spec.channel?'hitstun':'knockdown';
      victim.position.y=0;
      victim.velocity.set(0,0,0);
      victim.stateTimer=duration;
      this.playAreaStunImpact(victim,cast,duration);
    } else if (cc.kind==='silence' || cc.kind==='root') {
      if (cc.kind==='silence') victim.silenceSec=duration;
      else victim.rootSec=duration;
      victim.stateTimer=.16;
    } else if (cast.spec.travel==='spin' && cc.secondary?.kind==='airborne') {
      const dir=spinLaunchDirection(cast,victim.position);
      victim.state='launched';
      victim.stateTimer=duration;
      // Compensate for the fighter's exponential drag while launched.
      const speed=(cc.distanceM??0)*4.5/(1-Math.exp(-4.5*duration));
      victim.velocity.set(dir.x,0,dir.z).normalize().multiplyScalar(speed);
      victim.velocity.y=Math.sqrt(68*(cc.secondary.liftHeightM??3));
      this.vfx.spawn3DLightningArcs(victim.position,4,0xb45bff,1.1);
    } else if (cc.kind==='pull'||cc.kind==='knockback') {
      const anchor=cc.kind==='pull'?cast.target:cast.origin;
      _pushDirVec.set(victim.position.x-anchor.x,0,victim.position.z-anchor.z).normalize();
      const distance=cc.kind==='pull'?Math.min(cc.distanceM??5,Math.hypot(victim.position.x-anchor.x,victim.position.z-anchor.z)):cc.distanceM??5;
      victim.velocity.copy(_pushDirVec).multiplyScalar((cc.kind==='pull'?-1:1)*distance*5);
      if(cc.secondary?.kind==='silence') victim.silenceSec=cc.secondary.durationMs/1000;
      victim.stateTimer=(cc.secondary?.kind==='stun'?cc.secondary.durationMs:cc.durationMs)/1000;
      if(areaStun)this.playAreaStunImpact(victim,cast,cc.secondary!.durationMs/1000);
    } else if (cc.kind==='airborne') {
      victim.stateTimer=duration;
      victim.velocity.y=Math.sqrt(68*(cc.liftHeightM??3));
    }
    // At the feet: the damage of the same blow stands at the head.
    // A stun has already said so, with its seconds.
    if(cc.kind!=='stun')this.spawnFloatingText(victim.position,formatCcLabel(cc.kind,getAppLanguage()==='en'?'en':'vi'),'#ffdf7d',.95,undefined,.45);
  }

  private playAreaStunImpact(victim:Fighter,cast:UltimateCast,duration:number):void {
    victim.triggerCrowdControlImpact(duration,new THREE.Vector3(cast.origin.x,0,cast.origin.z),!cast.spec.channel);
    this.vfx.spawnCrowdControlImpact(victim.position);
    this.spawnFloatingText(victim.position,getAppLanguage()==='en'?'STUNNED!':'CHOÁNG!','#fff2a8',1.05,
      `${Math.max(0.1,duration).toFixed(1)}s`,.45);
  }

  private claimUltimateHit(atk: NonNullable<Fighter['activeAttack']>, victim:object, point:{x:number;z:number}) {
    const a=atk.targeted;
    if (!a || !a.impacted || atk.elapsed>a.cast.spec.windup+a.damageBeat*(a.cast.spec.channel?.interval??0)+.12 ||
        a.victims.has(victim) || !ultimateHits(a.cast,point)) return false;
    a.victims.add(victim);
    return true;
  }

  private checkMeleeHit(
    attacker: Fighter,
    defender: Fighter,
    nowMs: number,
    perfectGuardWindowMs: number,
    hitstopFrames: { light: number; heavy: number; skill: number; ultimate: number }
  ): void {
    const atk = attacker.activeAttack;
    if (!atk || atk.hitsRemaining <= 0) return;
    if (atk.elapsed < atk.startupSec || atk.elapsed > atk.startupSec + atk.activeSec) return;
    if (atk.elapsed < atk.nextHitTime) return;
    if(atk.mouseRoute)atk.hitsRemaining=Math.min(atk.hitsRemaining,
      Math.max(1,(atk.totalHits??1)-Math.floor((atk.elapsed-atk.startupSec)/atk.hitInterval)));
    if (defender.invulnTimer > 0 || defender.untargetable || defender.state === 'ko') return;

    if (!bladeTouches(atk.contact?.blades, defender.position.x, defender.position.z, .8)) return;
    const dist = atk.remoteImpactPos
      ? atk.remoteImpactPos.distanceTo(defender.position)
      : attacker.position.distanceTo(defender.position);
    if (atk.breath) {
      if (!breathHits(atk.breath, atk.breath.yaw, defender.position.x - attacker.position.x,
          defender.position.z - attacker.position.z, 0.8)) return;
    } else if (atk.targeted ? !this.claimUltimateHit(atk,defender,defender.position) : dist>atk.range+attacker.flowerReach+(atk.isSkill?SKILL_BODY:0) &&
      !(atk.lane && skillStrikes(attacker.position.x,attacker.position.z,Math.sin(attacker.facingYaw),Math.cos(attacker.facingYaw),defender.position.x,defender.position.z,SKILL_BODY,atk.range,atk.lane))) return;

    attacker.getForwardVector(_fwdVec);
    _toDefVec.subVectors(defender.position, attacker.position).setY(0);
    if (_toDefVec.lengthSq() > 0.0001) {
      _toDefVec.normalize();
    }
    const dot = _fwdVec.dot(_toDefVec);
    if (
      !atk.isUltimate && !atk.breath &&
      !atk.remoteImpactPos &&
      !atk.skillSpec?.aoeRadius &&
      dot < -0.25 &&
      dist > 2.2
    ) {
      return;
    }

    if (!atk.targeted) {
      atk.hitsRemaining--;
      atk.nextHitTime = atk.mouseRoute?atk.startupSec+((atk.totalHits??1)-atk.hitsRemaining)*atk.hitInterval:
        atk.elapsed + atk.hitInterval;
    }
    atk.didHitEnemy = true;
    if (atk.isUltimate && atk.ultCastId) {
      attacker.lastUltPrimaryHitCastId = atk.ultCastId;
    }

    const isGatling = Boolean(atk.isGatlingStorm && !atk.targeted);
    let gatlingHitIndex = 0;
    let isGatlingFinisher = false;
    if (isGatling) {
      atk.gatlingHitIndex = (atk.gatlingHitIndex ?? 0) + 1;
      gatlingHitIndex = atk.gatlingHitIndex;
      isGatlingFinisher = atk.hitsRemaining === 0;
      if (isGatlingFinisher) {
        attacker.elasticLimbs?.gatlingPool.triggerFinisherPunch(8.4);
      }
    }

    if (atk.targeted || atk.remoteImpactPos) {
      _hitPosVec.set(
        defender.position.x,
        Math.max(1.4, defender.position.y + 1.65),
        defender.position.z
      );
    } else {
      // Between two who stand close; a blow from afar lands on the body it strikes, not halfway there.
      _hitPosVec.lerpVectors(attacker.position, defender.position, Math.max(0.58, 1 - 0.9 / Math.max(1, attacker.position.distanceTo(defender.position))));
      _hitPosVec.y = Math.max(1.4, (attacker.position.y + defender.position.y) * 0.5 + 1.75);
    }

    const linking = atk.mouseRoute && atk.hitsRemaining > 0;
    this.applyHit(
      attacker,
      defender,
      {
        baseDamage: atk.damage,
        knockback: linking ? 1.5 : isGatlingFinisher ? 25 : atk.knockback,
        launchY: linking ? 0 : isGatlingFinisher ? 8.8 : atk.launchY,
        guardDamage: linking ? 6 : atk.guardDamage,
        hakiGain: atk.hakiGain,
        unblockable: atk.unblockable,
        guardBreak: !linking && (atk.guardBreak || isGatlingFinisher),
        burn: atk.burn,
        hakiLightning: atk.hakiLightning || isGatlingFinisher,
        hitstopKey: isGatlingFinisher ? 'ultimate' : atk.hitstopKey,
        hitstopFrames: hitstopFrames[atk.hitstopKey],
        hitPos: _hitPosVec,
        isGatling,
        gatlingHitIndex,
        isGatlingFinisher,
        isUltimate: atk.isUltimate,
        disableComboProration: atk.disableComboProration,
        skillType: atk.skillSpec?.type,
      },
      nowMs,
      perfectGuardWindowMs
    );
  }

  private applyHit(
    attacker: Fighter,
    defender: Fighter,
    hit: {
      baseDamage: number;
      knockback: number;
      launchY: number;
      guardDamage: number;
      hakiGain: number;
      unblockable: boolean;
      guardBreak: boolean;
      burn: boolean;
      hakiLightning: boolean;
      hitstopKey: 'light' | 'heavy' | 'skill' | 'ultimate';
      hitstopFrames: number;
      hitPos: THREE.Vector3;
      isGatling?: boolean;
      gatlingHitIndex?: number;
      isGatlingFinisher?: boolean;
      isUltimate?: boolean;
      disableComboProration?: boolean;
      skillType?: string;
      sourceSlot?: string;
    },
    nowMs: number,
    perfectGuardWindowMs: number
  ): void {
    const isPerfect = defender.isPerfectGuardWindow(nowMs, perfectGuardWindowMs);
    const atkStats = attacker.effectiveCombatStats;
    const defStats = defender.effectiveCombatStats;
    const aimedAttack=hit.isUltimate?attacker.activeAttack?.targeted:undefined;
    const beam=aimedAttack?.cast.spec.channel;
    const beamBeat=aimedAttack?.damageBeat??0;
    const sustain=!!beam && beamBeat<beam.pulses-1;
    const repeat=!!beam && aimedAttack!.controlled.has(defender);
    const isGatlingPreCheck = Boolean(hit.isGatling && !hit.isGatlingFinisher);
    const p1MasteryLv = this.p1MasteryLevels.get(attacker.spec.id) ?? 0;
    const defMasteryLv = this.p1MasteryLevels.get(defender.spec.id) ?? 0;
    const p1PetBuffs =
      !this.onlineMode && this.equippedPetId
        ? computePetActiveBonuses(this.equippedPetId, this.equippedPetLevel)
        : null;
    const attackerItemMult =
      attacker.slot === 1
        ? 1 +
          this.battleItemState.activeBuffs.attackBoostPct +
          p1MasteryLv * 0.025 +
          (p1PetBuffs ? p1PetBuffs.attackPct / 100 : 0)
        : 1;
    const defenderExtraDef =
      defender.slot === 1
        ? this.battleItemState.activeBuffs.defenseBoostPct * 100 +
          defMasteryLv * 1.4 +
          (p1PetBuffs ? p1PetBuffs.defensePct : 0)
        : 0;
    const effectiveDefense = Math.min(
      72,
      (defender.armorShredTimer > 0 ? Math.max(0, defStats.defensePct - 25) : defStats.defensePct) +
        defenderExtraDef
    );
    const isChargedBreaker = attacker.activeAttack?.comboMoveId === 'haki_charged_unblockable';
    if (isChargedBreaker && defender.hp > 0) {
      defender.armorShredTimer = Math.max(defender.armorShredTimer, 4.5);
    }
    const armorPen =
      (atkStats.critPassive.effectId === 'ROOM_PIERCE' ? 35 : 0) +
      (attacker.slot === 1 && p1PetBuffs ? p1PetBuffs.armorPenPct : 0) +
      (isChargedBreaker ? 22 : 0);
    const bonusCritRate = attacker.slot === 1 && p1PetBuffs ? p1PetBuffs.critRatePct : 0;
    const bonusCritMult = attacker.slot === 1 && p1PetBuffs ? p1PetBuffs.critDamagePct / 100 : 0;

    const shipAtkMult =
      attacker.shipAtkBuffTimer > 0 && attacker.shipAtkBuffPct > 0
        ? 1 + attacker.shipAtkBuffPct / 100
        : 1;
    const ultShipMult = hit.isUltimate ? atkStats.ultDmgMult : 1;
    const tacticalObjBMult =
      this.tacticalBattlefield.active &&
      this.tacticalBattlefield.objectives[1].ownerTeam === attacker.slot
        ? 1.15
        : 1;
    const p1SkillOutplayMult =
      attacker.slot === 1
        ? (this.tacticalBattlefield.p1CounterBuffTimer > 0 ? 1.2 : 1) *
          (this.tacticalBattlefield.p1DodgeBoostTimer > 0 ? 1.12 : 1)
        : 1;
    let mobaAmbushMult = 1;
    let mobaJungleDamageMult = 1;
    let mobaJungleArmorPen = 0;
    let mobaJungleLifestealPct = 0;
    let mobaRedBuffBurn = false;
    if (this.mobaBattlefield.active) {
      const jMods = this.getMobaTeamBuffMods(attacker.slot);
      const isSkillHit = Boolean(hit.isUltimate || hit.skillType || hit.hitstopKey === 'skill' || hit.baseDamage >= 95);
      mobaJungleDamageMult = jMods.damageMult * (isSkillHit ? jMods.skillDamageMult : 1);
      mobaJungleArmorPen = jMods.armorPenPct;
      mobaJungleLifestealPct = jMods.lifestealPct;
      mobaRedBuffBurn = jMods.redBurn;

      if (attacker.slot === 1) {
        this.mobaBattlefield.p1LastAttackedAt = this.elapsed;
        if (this.mobaBattlefield.p1AmbushReady) {
          mobaAmbushMult = 1.25;
          this.mobaBattlefield.p1AmbushReady = false;
          this.mobaBattlefield.p1AmbushGraceTimer = 0;
          this.mobaBattlefield.p1InBush = false;
          this.vfx.spawnSlashArc3D(hit.hitPos, attacker.facingYaw, 0x10b981, 1.45, 0.25);
          this.spawnFloatingText(
            hit.hitPos,
            '+25% PHỤC KÍCH BỤI CỎ!',
            '#10b981',
            1.22,
            'ĐÒN ĐỘT KÍCH'
          );
        }
      } else {
        this.mobaBattlefield.p2LastAttackedAt = this.elapsed;
        if (this.mobaBattlefield.p2AmbushReady) {
          mobaAmbushMult = 1.25;
          this.mobaBattlefield.p2AmbushReady = false;
          this.mobaBattlefield.p2AmbushGraceTimer = 0;
          this.mobaBattlefield.p2InBush = false;
          this.vfx.spawnSlashArc3D(hit.hitPos, attacker.facingYaw, 0x10b981, 1.35, 0.25);
          this.spawnFloatingText(
            hit.hitPos,
            '+25% PHỤC KÍCH BỤI CỎ!',
            '#34d399',
            1.14
          );
        }
      }
    }

    const res = calculateHitOutcome({
      baseDamage: hit.baseDamage,
      attackerForm: attacker.currentForm,
      defenderForm: defender.currentForm,
      comboCount: attacker.comboHitCount + 1,
      isBlocking: defender.isBlocking,
      isPerfectGuard: isPerfect,
      unblockable: hit.unblockable,
      guardBreak: hit.guardBreak,
      defenderStamina: defender.stamina,
      guardDamage: hit.guardDamage,
      attackerAwakened: attacker.isAwakened,
      defenderAwakened: defender.isAwakened,
      disableComboProration: hit.disableComboProration,
      attackerPowerMult:
        atkStats.attackMult *
        attackerItemMult *
        shipAtkMult *
        ultShipMult *
        tacticalObjBMult *
        p1SkillOutplayMult *
        mobaAmbushMult *
        mobaJungleDamageMult *
        (this.rankedWarmupWeakBot && attacker.slot === 2 ? 0.35 : 1),
      defenderDefensePct: effectiveDefense,
      critRatePct:
        (isGatlingPreCheck ? atkStats.critRatePct * 0.35 : atkStats.critRatePct) + bonusCritRate,
      critDamageMult: atkStats.critDamageMult + bonusCritMult,
      armorPenetrationPct: armorPen + mobaJungleArmorPen,
    });

    if (res.wasPerfectParried) {
      if (defender.slot === 1) {
        this.onP1PerfectGuardReward(defender, res.defenderRageGain);
      } else {
        this.grantFighterRage(defender, res.defenderRageGain);
        this.spawnFloatingText(
          defender.position,
          'PERFECT GUARD!',
          '#38bdf8',
          1.28,
          `+${res.defenderRageGain} NỘ`
        );
      }
      this.sound.playPerfectParry();
      this.slowMoTimer = 0.28;
      this.hitstopTimer = Math.max(this.hitstopTimer, 0.09);
      this.vfx.spawnShockwave(hit.hitPos, 0x38bdf8, 0.8, 8.5, 0.4);
      this.markBlowOnScreen(hit.hitPos, 0.075);
      attacker.state = 'hitstun';
      attacker.stateTimer = 0.55;
      attacker.activeAttack = null;
      return;
    }

    const teamLead = attacker.slot === 1 ? this.p1 : this.p2;

    const isGatlingMicro = Boolean(hit.isGatling && !hit.isGatlingFinisher);
    const rawOutcomeDmg = hit.isGatlingFinisher
      ? Math.round(res.finalDamage * 2.4)
      : res.finalDamage;
    const shipArmorReduction =
      defender.shipArmorBuffTimer > 0 && defender.shipArmorBuffPct > 0
        ? 1 - Math.min(0.55, defender.shipArmorBuffPct / 100)
        : 1;
    const shipDefShredAmp =
      defender.shipDefShredTimer > 0 && defender.shipDefShredPct > 0
        ? 1 + Math.min(0.45, defender.shipDefShredPct / 100)
        : 1;
    // 1v1 pacing: fights were over in a few skills. Raise effective durability (~2.3x HP)
    // and cap any single hit at 22% of max HP so combos/ultimates trade instead of one-shotting.
    const isDuelPacing = !this.mobaBattlefield.active && !this.bossRaidHud;
    // Un-upgraded heroes hit softly; full gem builds ramp back up to normal (1.0) damage.
    const gearPct = Math.max(0, attacker.runeTotals?.attackPct ?? 0);
    const gearRatio = Math.min(1, gearPct / 90);
    const duelDurability = isDuelPacing ? 0.44 + 0.56 * gearRatio : 1;
    let finalDamage = Math.max(
      1,
      Math.round(rawOutcomeDmg * shipArmorReduction * shipDefShredAmp * duelDurability)
    );
    if(aimedAttack && !this.bossRaidHud)
      finalDamage=ultimateDamage(aimedAttack.cast,defender.position,attacker,defender,finalDamage);
    if (isDuelPacing) {
      finalDamage = Math.max(1, Math.min(finalDamage, Math.round(defender.maxHp * (0.22 + 0.5 * gearRatio))));
    }

    if (beam) finalDamage=pulseDamage(aimedAttack!.cast.spec,finalDamage,beamBeat);
    // Every press of an R carries its own part of the damage.
    if (aimedAttack) finalDamage=Math.max(1,Math.round(finalDamage*(aimedAttack.cast.share??1)));
    if (!repeat) defender.stamina = Math.max(0, defender.stamina - res.staminaDrain);
    const beforeHitHp=defender.hp;
    if(!hit.isUltimate)finalDamage+=attacker.flowerBonus(defender)+(this.bossRaidHud?0:attacker.styleBonus(defender));
    finalDamage=defender.incomingDamage(finalDamage,true);
    if(aimedAttack && !this.bossRaidHud)this.steps.hit(attacker,defender);
    if(!finalDamage && defender.answering){
      // The stance of a second press: the blow stops here and goes back.
      this.sound.playPerfectParry();
      this.hitstopTimer=Math.max(this.hitstopTimer,.07);
      this.vfx.spawnShockwave(hit.hitPos,defender.getFormAccentHex(),.6,6.5,.34);
      this.spawnFloatingText(defender.position,getAppLanguage()==='en'?'STOPPED!':'CHẶN ĐÒN!','#ffd98a',1.2);
      return;
    }
    defender.hp = Math.max(0, defender.hp - finalDamage);
    if(finalDamage>0 && !hit.isUltimate && !this.bossRaidHud)attacker.onFlowerHit(defender);
    if(finalDamage>0)attacker.recordHeroHit(!!hit.isUltimate,defender.hp<=0,beforeHitHp-defender.hp,
      hit.sourceSlot??attacker.activeAttack?.skillSlot,
      Math.hypot(defender.position.x-attacker.position.x,defender.position.z-attacker.position.z));
    if(finalDamage>0 && !this.bossRaidHud && (aimedAttack || !hit.isUltimate)){
      attacker.styleHit(defender,beforeHitHp,hit.sourceSlot??attacker.activeAttack?.skillSlot,aimedAttack?.cast,beamBeat);
    }
    if(aimedAttack)this.rewardUltimateHit(attacker,defender,beforeHitHp-defender.hp);
    defender.timeSinceDamaged = 0;
    if (defender.slot === 1) {
      this.tacticalBattlefield.p1LastDamagedAt = this.elapsed;
    } else {
      this.tacticalBattlefield.p2LastDamagedAt = this.elapsed;
    }
    if (this.tacticalBattlefield.active && finalDamage > 0) {
      if (attacker.slot === 1) {
        this.lastP1HitEnemyAt = this.elapsed;
        if (attacker !== this.p1) {
          this.p1RecentAssistWindowSec = Math.max(this.p1RecentAssistWindowSec, 6.0);
        }
      } else {
        this.lastP2HitEnemyAt = this.elapsed;
        if (attacker !== this.p2) {
          this.p2RecentAssistWindowSec = Math.max(this.p2RecentAssistWindowSec, 6.0);
        }
      }
    }
    // True MOBA Turret Aggro Rule: damaging an allied hero inside their tower circle forces immediate turret aggro!
    if (this.mobaBattlefield.active && finalDamage > 0) {
      for (const tower of this.mobaBattlefield.towers) {
        if (!tower.alive || tower.team !== defender.slot) continue;
        const atkDist = Math.hypot(attacker.position.x - tower.x, attacker.position.z - tower.z);
        if (atkDist <= tower.attackRange) {
          tower.heroAggroTimer = Math.max(tower.heroAggroTimer, 3.2);
        }
      }
    }
    teamLead.totalDamageDealt += finalDamage;

    // Rune + King Kong Lifesteal on unblocked hits
    const totalLifestealPct = atkStats.lifestealPct + mobaJungleLifestealPct;
    if (!res.wasBlocked && totalLifestealPct > 0 && teamLead.hp > 0 && finalDamage > 0) {
      const lifeHeal = Math.max(1, Math.round((finalDamage * totalLifestealPct) / 100));
      teamLead.hp = Math.min(teamLead.maxHp, teamLead.hp + lifeHeal);
    }
    if (mobaRedBuffBurn && !res.wasBlocked && defender.hp > 0) {
      defender.burnTimer = Math.max(defender.burnTimer, 3.5);
    }

    // Trigger Unique Per-Fighter Crit Passive when Critical Hit lands!
    if (!repeat && res.isCrit && !res.wasBlocked && defender.hp > 0) {
      const passive = atkStats.critPassive;
      switch (passive.effectId) {
        case 'RAGE_SURGE':
          this.grantFighterRage(teamLead, 14);
          break;
        case 'ARMOR_SHRED':
          defender.armorShredTimer = Math.max(defender.armorShredTimer, 4.0);
          defender.stamina = Math.max(0, defender.stamina - 18);
          break;
        case 'BLUE_BURN':
          defender.burnTimer = Math.max(defender.burnTimer, 3.0);
          break;
        case 'CONQUEROR_STAGGER':
          defender.stamina = Math.max(0, defender.stamina - 28);
          this.vfx.spawnHakiLightningBurst(hit.hitPos, 6, 0x9333ea);
          break;
        case 'QUAKE_SHOCKWAVE':
          if (!isGatlingMicro) {
            defender.hp = Math.max(0, defender.hp - defender.incomingDamage(28));
            defender.stamina = Math.max(0, defender.stamina - 20);
            teamLead.totalDamageDealt += 28;
            this.vfx.spawnShockwave(hit.hitPos, 0xe2e8f0, 0.75, 5.2, 0.3);
            this.arena.spawnGroundCrack(defender.position, 4.2, 0x38bdf8);
          }
          break;
        case 'PHOENIX_HEAL': {
          const healAmt = Math.max(8, Math.round(teamLead.maxHp * 0.03));
          teamLead.hp = Math.min(teamLead.maxHp, teamLead.hp + healAmt);
          this.grantFighterRage(teamLead, 6);
          if (!isGatlingMicro) {
            this.vfx.spawnHitBurst(teamLead.position, false, 0x22d3ee, false);
          }
          break;
        }
        case 'STRING_BLEED_PULL': {
          defender.bleedTimer = Math.max(defender.bleedTimer, 3.2);
          _pullDirVec.subVectors(attacker.position, defender.position).setY(0);
          if (_pullDirVec.lengthSq() > 0.25) {
            _pullDirVec.normalize();
            defender.velocity.x += _pullDirVec.x * 7.5;
            defender.velocity.z += _pullDirVec.z * 7.5;
          }
          break;
        }
        case 'ROOM_PIERCE':
          defender.armorShredTimer = Math.max(defender.armorShredTimer, 3.5);
          if (!isGatlingMicro) {
            (['U_neutral', 'W_U', 'S_U', 'I_neutral', 'W_I', 'S_I'] as const).forEach((cdSlot) => {
              attacker.cooldowns[cdSlot] = Math.max(0, attacker.cooldowns[cdSlot] - 0.8);
            });
          }
          break;
        case 'FUTURE_LOCK':
          defender.rage = Math.max(0, defender.rage - 18);
          this.grantFighterRage(teamLead, 15);
          break;
        case 'LIGHTNING_CHAIN':
          if (!isGatlingMicro) {
            defender.hp = Math.max(0, defender.hp - defender.incomingDamage(24));
            teamLead.totalDamageDealt += 24;
            this.vfx.spawn3DLightningArcs(hit.hitPos, 4, 0xfacc15, 0.8);
          }
          break;
        case 'FROST_SLOW':
          defender.slowTimer = Math.max(defender.slowTimer, 2.8);
          break;
        case 'SOUL_DRAIN': {
          const drainHeal = Math.max(6, Math.round(teamLead.maxHp * 0.025));
          teamLead.hp = Math.min(teamLead.maxHp, teamLead.hp + drainHeal);
          this.grantFighterRage(teamLead, 8);
          break;
        }
      }
    }

    // 3-Bar Rage Gauge gain (+6 hit, +9 taken, +3 guard, x1.5 when Awakened; mirrors +55% to living bench in 3v3!)
    if (isGatlingMicro) {
      this.grantFighterRage(teamLead, res.wasBlocked ? 0.5 : 1.2);
      this.grantFighterRage(defender, res.wasBlocked ? 1.0 : 3.2);
      this.addShipRage(attacker.slot === 1 ? 'p1' : 'p2', res.wasBlocked ? 0.4 : 1.1);
      this.addShipRage(defender.slot === 1 ? 'p1' : 'p2', res.wasBlocked ? 0.35 : 0.9);
    } else if (!repeat) {
      this.grantFighterRage(teamLead, res.attackerRageGain);
      this.grantFighterRage(defender, res.defenderRageGain);
      this.addShipRage(attacker.slot === 1 ? 'p1' : 'p2', res.wasBlocked ? 2.4 : 7.0);
      this.addShipRage(defender.slot === 1 ? 'p1' : 'p2', res.wasBlocked ? 2.0 : 5.5);
    }

    // Check Crisis Awakening (HP <= 35%) & Desperation Art (HP <= 15%) immediately!
    defender.checkAndTriggerHpThresholds();
    if (defender.slot === 1) {
      this.sound.setLowHpHeartbeat(
        defender.hp > 0 && defender.hp / defender.maxHp <= 0.15
      );
      if (
        !this.p1CrisisShipBoosted &&
        defender.hp > 0 &&
        defender.hp / Math.max(1, defender.maxHp) <= 0.35
      ) {
        this.p1CrisisShipBoosted = true;
        this.addShipRage('p1', 22);
      }
    } else if (
      !this.p2CrisisShipBoosted &&
      defender.hp > 0 &&
      defender.hp / Math.max(1, defender.maxHp) <= 0.35
    ) {
      this.p2CrisisShipBoosted = true;
      this.addShipRage('p2', 22);
    }

    if (res.wasBlocked) {
      if (isGatlingMicro) {
        this.sound.playGatlingHit(hit.gatlingHitIndex ?? 1);
      } else {
        this.sound.playGuardImpact(false, res.causedGuardBreak);
        if (!sustain && !repeat) {
          // Short block-stop + small kick so guarded blows still land with weight.
          this.hitstopTimer = Math.max(this.hitstopTimer, duelBlockstopSec(hit.hitstopKey));
          if (hit.hitstopKey !== 'light') this.kickCameraAlong(attacker.position, defender.position, 0.07, -0.08);
        }
      }
      this.vfx.spawnShockwave(hit.hitPos, 0x94a3b8, 0.45, 2.8, 0.2);
      if (!isGatlingMicro || (hit.gatlingHitIndex ?? 0) % 5 === 0) {
        this.spawnFloatingText(
          hit.hitPos,
          `GUARD -${finalDamage}`,
          '#cbd5e1',
          0.84,
          !isGatlingMicro ? `+${res.defenderRageGain} NỘ` : undefined
        );
      }
      return;
    }

    if (teamLead.comboHitTimer <= 0) {
      teamLead.comboDamage = 0;
    }
    const prevCombo = teamLead.comboHitCount;
    teamLead.comboHitCount++;
    teamLead.comboDamage += finalDamage;
    teamLead.comboHitTimer = 2.4;
    teamLead.maxCombo = Math.max(teamLead.maxCombo, teamLead.comboHitCount);
    teamLead.skillEnergy = Math.min(
      teamLead.maxSkillEnergy,
      teamLead.skillEnergy + (repeat ? 0 : isGatlingMicro ? 2.8 : 14)
    );
    defender.triggerHitFlash(
      defender.position.x - attacker.position.x, defender.position.z - attacker.position.z,
      isGatlingMicro ? 0.16 : hit.hitstopKey === 'ultimate' ? 1 : hit.hitstopKey === 'skill' ? 0.68 : hit.hitstopKey === 'heavy' ? 0.52 : 0.3
    );

    // Online Combat Event Sync (0ms immediate dispatch with quantized coordinates)
    if (this.onlineMode && attacker.slot === 1 && (!isGatlingMicro || hit.skillType === 'black_mamba_sky_rain')) {
      const route = attacker.activeAttack?.mouseRoute;
      const skillId = hit.sourceSlot ?? (route ? route.mixedId ?? ('mouse_chain_' + route.left + '_' + route.right) : attacker.activeAttack?.energyLinkId ?? attacker.activeAttack?.skillSlot);
      this.emitLocalCombatSyncNow({
        attackEvent: {
          ...(this.onlinePrimaryOppUid ? { targetUid: this.onlinePrimaryOppUid } : {}),
          ...(skillId ? { skillId } : {}),
          damage: finalDamage,
          comboCount: teamLead.comboHitCount,
          moveName: teamLead.lastMoveLabel || 'Strike',
        },
      });
    }

    // Luffy Gear 5 White Star Gun Real-Time Face Indent + Dizzy 3D Stars!
    if (hit.skillType === 'white_star_gun_indent') {
      _punchDirVec.subVectors(defender.position, attacker.position).setY(0);
      if (_punchDirVec.lengthSq() < 0.01) attacker.getForwardVector(_punchDirVec);
      _punchDirVec.normalize();
      defender.rig.triggerFaceIndent?.(hit.hitPos, _punchDirVec, 1.38);
      this.vfx.spawnDizzyStarsBurst(defender.position);
      this.spawnFloatingText(defender.position, 'WHITE STAR GUN! ★', '#fef08a', 1.36);
    }

    // Luffy Gear 5 Rubber World Elastic Ground Ripple on impacts!
    const anyGear5Active =
      this.p1.currentForm?.id === 'luffy_gear5' ||
      this.p2.currentForm?.id === 'luffy_gear5';
    if (anyGear5Active && !isGatlingMicro) {
      this.arena.rubberShader.spawnImpulse(
        defender.position,
        hit.isUltimate ? 12.0 : 7.5,
        hit.isUltimate ? 1.3 : 0.85
      );
    }

    if (prevCombo < 20 && teamLead.comboHitCount >= 20) {
      this.spawnFloatingText(
        teamLead.position,
        '20 COMBO! · MỞ KẾT LIỄU [F]',
        '#facc15',
        1.18
      );
    }

    if (aimedAttack?.cast.spec.technique?.trait === 'burn' && defender.hp > 0) {
      defender.burnTimer = Math.max(defender.burnTimer, 4.5);
    } else if (hit.burn) {
      defender.burnTimer = Math.max(defender.burnTimer, 3.0);
    }

    // Weight-calibrated Hitstop: 40ms Light, 90ms Heavy/Skill, 150ms Finisher/Ultimate (0ms on Gatling 1..39!)
    const isFinisherBlow =
      Boolean(hit.isGatlingFinisher) ||
      Boolean(hit.isUltimate) ||
      hit.hitstopKey === 'ultimate';
    const isHeavyOrSkill =
      hit.hitstopKey === 'heavy' || hit.hitstopKey === 'skill' || hit.unblockable;

    const steadyCamera = attacker.activeAttack?.steadyCamera || hit.skillType === 'gear5_kaminari_throw_lightning';
    const attackerProfile = attacker.getFormSyncProfile();
    if (!steadyCamera && !sustain && !isGatlingMicro) {
      // ~42ms light · 85ms heavy · 100ms skill · 165ms finisher/ult (+crit/+guard-break, +form bonus).
      this.hitstopTimer = Math.max(
        this.hitstopTimer,
        duelHitstopSec({
          weight: hit.hitstopKey,
          finisher: isFinisherBlow,
          crit: res.isCrit,
          guardBreak: res.causedGuardBreak,
          unblockable: hit.unblockable,
          bonusSec: attackerProfile.hitstopBonusMs / 1000,
        })
      );
      this.beginHitstopShake(
        defender,
        attacker,
        isFinisherBlow ? 0.085 : isHeavyOrSkill || res.causedGuardBreak ? 0.055 : 0.03
      );
    }

    if (!steadyCamera) this.cameraRig.addTrauma(
      sustain ? .045 : isFinisherBlow ? 0.72 : isGatlingMicro ? 0.09 : isHeavyOrSkill ? 0.48 : 0.2
    );
    if (!steadyCamera && !sustain && !isGatlingMicro && (isFinisherBlow || isHeavyOrSkill || res.causedGuardBreak)) {
      // Directional kick along the blow; launchers lift the view, ground blows thud it down.
      this.kickCameraAlong(
        attacker.position,
        defender.position,
        isFinisherBlow ? 0.36 : res.causedGuardBreak ? 0.26 : hit.hitstopKey === 'skill' ? 0.2 : 0.15,
        hit.launchY > 6 ? 0.22 : -0.16
      );
      if (isFinisherBlow) {
        // Strong-but-short burst (replaces part of the old long trauma) + held FOV punch.
        this.cameraRig.addShakeBurst(0.9, 0.26);
        this.cameraRig.punchFov(0.045, 0.07, 0.32);
      }
    }

    const accentHex = attacker.getFormAccentHex();
    const accentCss = '#' + accentHex.toString(16).padStart(6, '0');

    if (!sustain && (isFinisherBlow || hit.unblockable || res.causedGuardBreak)) {
      if (this.screenFlashesEnabled) {
        this.impactFrameMode = isFinisherBlow ? 'invert' : 'bw';
        this.impactFrameTimer = 0.075;
        this.triggerChromaticPunch(0.008, 0.25);
        this.markBlowOnScreen(hit.hitPos, 0.075);
      }
      this.fireScreenImpactFrame(isFinisherBlow ? 'invert' : 'bw', hit.hitPos, accentCss, isFinisherBlow ? 1 : 0.75);
      this.arena.spawnGroundCrack(defender.position, 4.6, accentHex);
      this.rapierWorld.spawnPhysicalDebrisBurst(defender.position, 8, 0x94a3b8, accentHex, 13);
    } else if (!sustain && isHeavyOrSkill && !isGatlingMicro) {
      if (this.screenFlashesEnabled) {
        this.triggerChromaticPunch(0.005, 0.2);
        this.markBlowOnScreen(hit.hitPos, 0.05);
      }
    }

    // Procedural Combat Audio tailored by hero archetype
    const heroAudioArchetype = resolveHeroAudioArchetype(attacker.spec.id, hit.skillType);
    if (sustain) {
      this.sound.playBeamContact();
    } else if (isGatlingMicro) {
      this.sound.playGatlingHit(hit.gatlingHitIndex ?? 1);
    } else if (isFinisherBlow) {
      this.sound.playHeroAttackHit(heroAudioArchetype, attacker.comboHitCount, true, res.isCrit);
      this.sound.playFinisherBoom();
    } else {
      this.sound.playHeroAttackHit(
        heroAudioArchetype,
        attacker.comboHitCount,
        isHeavyOrSkill,
        res.isCrit
      );
    }

    if (!isGatlingMicro || (hit.gatlingHitIndex ?? 0) % 2 === 1) {
      attacker.drawBlow(hit.hitPos, attacker.facingYaw,
        isGatlingMicro ? 0 : isFinisherBlow ? 3 : hit.hitstopKey === 'skill' ? 2 : isHeavyOrSkill ? 1 : 0,
        !isGatlingMicro && (hit.hakiLightning || (attackerProfile.conquerorLightning && (isHeavyOrSkill || isFinisherBlow))));
    }

    if (res.causedGuardBreak) this.spawnFloatingText(hit.hitPos, 'GUARD BREAK!', '#ef4444', 1.35);
    else if (hit.isGatlingFinisher) this.spawnFloatingText(hit.hitPos, 'GATLING FINISHER!', '#fde047', 1.3);
    const ultimateBlow = sustain || isFinisherBlow || hit.unblockable || hit.isGatlingFinisher;
    this.showHit({
      key: defender === this.p1 ? 'p1' : 'p2',
      at: { x: defender.position.x, y: defender.position.y + Math.min(8, defender.getRenderedWorldHeight()) * 0.72, z: defender.position.z },
      side: this.sideOfBlow(attacker.position, defender.position),
      dmg: finalDamage,
      f: (res.isCrit && !isGatlingMicro ? HIT.crit : 0) |
        (ultimateBlow ? HIT.ult : isHeavyOrSkill || isGatlingMicro ? HIT.skill : 0) |
        (res.causedGuardBreak ? HIT.shieldBreak : 0),
      haki: attackerProfile.conquerorLightning && ROYAL_HAKI.has(attacker.spec.id) &&
        (ultimateBlow || (hit.hakiLightning && isHeavyOrSkill && !isGatlingMicro)),
      accent: ultimateBlow ? accentHex : undefined,
      quiet: res.causedGuardBreak || hit.isGatlingFinisher,
    });

    const hasSuperArmor =
      defender.activeAttack?.superArmor &&
      !hit.unblockable &&
      !res.causedGuardBreak &&
      !isFinisherBlow;

    if (!repeat && !hasSuperArmor && defender.hp > 0) {
      _pushDirVec.subVectors(defender.position, attacker.position).setY(0);
      if (_pushDirVec.lengthSq() < 0.01) attacker.getForwardVector(_pushDirVec);
      _pushDirVec.normalize();

      const weight = defender.spec.baseStats.weight;
      if (isGatlingMicro) {
        // Micro-pushback (~0.04m per punch) keeps defender trapped inside the 25-degree Gatling cone!
        defender.velocity.x = _pushDirVec.x * 1.35;
        defender.velocity.z = _pushDirVec.z * 1.35;
        if (defender.position.y > 0.1) {
          defender.velocity.y = Math.max(defender.velocity.y, 1.8);
        }
        defender.activeAttack = null;
        defender.rig.setLimbStretch('none', 1);
        defender.state = 'hitstun';
        defender.stateTimer = 0.16;
      } else {
        defender.velocity.x = _pushDirVec.x * (hit.knockback / weight);
        defender.velocity.z = _pushDirVec.z * (hit.knockback / weight);
        if (hit.launchY !== 0) {
          defender.velocity.y = hit.launchY;
        }
        defender.activeAttack = null;
        defender.rig.setLimbStretch('none', 1);
        defender.state = hit.launchY > 6 ? 'launched' : 'hitstun';
        defender.stateTimer = res.causedGuardBreak
          ? 0.72
          : isFinisherBlow
            ? 0.65
            : isHeavyOrSkill
              ? 0.42
              : 0.25;
        if(!aimedAttack && defender.state==='hitstun' && (hit.hitstopKey==='skill' || res.causedGuardBreak))
          defender.syncStun(defender.stateTimer);
      }
    }

    if (aimedAttack && !repeat && !hasSuperArmor && defender.hp>0) {
      aimedAttack.controlled.add(defender);
      this.applyDuelUltimateControl(defender,aimedAttack.cast,beamBeat);
    }

    // Jump Force Wall-Break Stage Transition ("AREA CHANGE!") when defender HP <= 50% and Heavy Smash / Charged Heavy / Ult lands near the arena edge!
    const atkMoveId = attacker.activeAttack?.comboMoveId;
    const isWallBreaker =
      isFinisherBlow ||
      hit.unblockable ||
      atkMoveId === 'heavy_2_smash' ||
      atkMoveId === 'haki_charged_unblockable';
    const defDist = Math.hypot(defender.position.x, defender.position.z);
    if (
      defender.hp > 0 &&
      !isGatlingMicro && !attacker.activeAttack?.targeted &&
      shouldTriggerAreaChange({
        distFromCenter: defDist,
        arenaRadius: getActiveArenaRadius(),
        isHeavyFinisherOrUlt: isWallBreaker,
        cooldownRemaining: this.areaChangeCooldown,
        defenderHpRatio: defender.hp / Math.max(1, defender.maxHp),
        forceLab: this.mode === 'training',
      })
    ) {
      this.triggerAreaChange(teamLead, defender);
    }

    if (defender.hp <= 0) {
      this.handleRoundKO(teamLead, defender);
    } else if (!isGatlingMicro || (hit.gatlingHitIndex ?? 0) % 4 === 0) {
      this.emitHudImmediate();
    }
  }

  private triggerHakiClash(): void {
    this.hakiClashElapsedSec = 0;
    this.hakiClash = {
      active: true,
      timeLeft: 2.5,
      maxTime: 2.5,
      p1Score: 0,
      p2Score: 0,
      balance: 0,
    };
    this.p1.activeAttack = null;
    this.p2.activeAttack = null;
    this.p1.velocity.set(0, 0, 0);
    this.p2.velocity.set(0, 0, 0);
    this.p1.faceTarget(this.p2.position);
    this.p2.faceTarget(this.p1.position);

    _clashMidVec.lerpVectors(this.p1.position, this.p2.position, 0.5);
    this.sound.playHakiClash();
    this.vfx.spawnHakiLightningBurst(_clashMidVec, 14, 0xdc2626);
    this.arena.spawnGroundCrack(_clashMidVec, 5.5, 0xdc2626);
    if (this.screenFlashesEnabled) {
      this.impactFrameMode = 'invert';
      this.impactFrameTimer = 0.08;
      this.triggerChromaticPunch(0.0085, 0.28);
    }
    this.cameraRig.addTrauma(0.85);
    this.showBanner(
      'HAKI CLASH!',
      getAppLanguage() === 'en'
        ? fillKeys('MASH [{light}] TO OVERPOWER!', true)
        : fillKeys('BẤM LIÊN TỤC [{light}] ĐỂ ÁP ĐẢO!', false),
      '#ef4444'
    );
    this.emitHudImmediate();
  }

  private updateHakiClash(dt: number): void {
    if (!this.hakiClash.active) return;

    this.hakiClashElapsedSec += dt;
    this.hakiClash.timeLeft -= dt;
    if (this.hakiClashElapsedSec > 5.0 || !Number.isFinite(this.hakiClash.timeLeft)) {
      this.hakiClash.timeLeft = 0;
    }
    if (this.mode !== '2p_local') {
      this.hakiClash.p2Score += this.ai.updateHakiClash(dt, this.difficulty);
    }

    const diff = this.hakiClash.p1Score - this.hakiClash.p2Score;
    this.hakiClash.balance = THREE.MathUtils.clamp(diff / 10, -1, 1);

    if (Math.random() < 0.45) {
      _clashMidVec.lerpVectors(this.p1.position, this.p2.position, 0.5);
      _clashMidVec.y += 1.9;
      this.vfx.spawnHakiLightningBurst(_clashMidVec, 2, 0xdc2626);
    }

    if (this.hakiClash.timeLeft <= 0) {
      this.hakiClash.active = false;
      const winner = evaluateHakiClashWinner(this.hakiClash.p1Score, this.hakiClash.p2Score);
      _clashMidVec.lerpVectors(this.p1.position, this.p2.position, 0.5);
      this.sound.playHakiClash();
      this.vfx.spawnHakiLightningBurst(_clashMidVec, 16, 0xfef08a);
      this.cameraRig.addTrauma(0.95);
      if (this.screenFlashesEnabled) {
        this.impactFrameMode = 'invert';
        this.impactFrameTimer = 0.085;
      }

      if (winner === 1) {
        this.resolveClashBlow(this.p1, this.p2);
      } else if (winner === 2) {
        this.resolveClashBlow(this.p2, this.p1);
      } else {
        this.showBanner('CLASH DRAW!', 'BOTH FIGHTERS BLOWN BACK!', '#f59e0b');
      }
      this.emitHudImmediate();
    }
  }

  private resolveClashBlow(winner: Fighter, loser: Fighter): void {
    const dmg = Math.round(165 * winner.currentForm.multipliers.damage);
    loser.hp = Math.max(0, loser.hp - dmg);
    winner.totalDamageDealt += dmg;
    if (this.tacticalBattlefield.active && dmg > 0) {
      if (winner.slot === 1) this.lastP1HitEnemyAt = this.elapsed;
      else this.lastP2HitEnemyAt = this.elapsed;
    }
    this.grantFighterRage(winner, 45);
    this.grantFighterRage(loser, 30);
    loser.checkAndTriggerHpThresholds();
    _pushDirVec.subVectors(loser.position, winner.position).setY(0);
    if (_pushDirVec.lengthSq() > 0.0001) _pushDirVec.normalize();
    loser.velocity.set(_pushDirVec.x * 26, 9, _pushDirVec.z * 26);
    loser.state = 'launched';
    loser.stateTimer = 0.75;
    this.showBanner(
      `${winner.spec.name.toUpperCase()} WINS CLASH!`,
      `-${dmg} HAKI IMPACT`,
      '#fde047'
    );
    if (loser.hp <= 0) {
      this.handleRoundKO(winner, loser);
    }
  }

  private checkRingOut(fighter: Fighter): void {
    if (fighter.state === 'ko' || fighter.state === 'ringout') return;
    if (this.isMobaRiftMode()) {
      const clampHalf = MOBA_MAP_CONFIG.halfSize - 2;
      fighter.position.x = THREE.MathUtils.clamp(fighter.position.x, -clampHalf, clampHalf);
      fighter.position.z = THREE.MathUtils.clamp(fighter.position.z, -clampHalf, clampHalf);
      if (fighter.position.y < 0) {
        fighter.position.y = 0;
        if (fighter.velocity.y < 0) fighter.velocity.y = 0;
      }
      return;
    }
    const dist = Math.hypot(fighter.position.x, fighter.position.z);
    const actR = getActiveArenaRadius();
    if (this.tacticalBattlefield.active) {
      // Prevent Ring-Out KO in MOBA / Twin-Stronghold: clamp fighters cleanly inside arena boundary
      const clampR = Math.max(8, actR - 1.4);
      if (dist > clampR) {
        const scale = clampR / dist;
        fighter.position.x *= scale;
        fighter.position.z *= scale;
        fighter.velocity.x *= -0.25;
        fighter.velocity.z *= -0.25;
      }
      if (fighter.position.y < 0) {
        fighter.position.y = 0;
        if (fighter.velocity.y < 0) fighter.velocity.y = 0;
      }
      return;
    }
    if (dist > actR && fighter.position.y < -2.0) {
      const penalty = calculateRingOutPenalty(
        fighter.maxHp,
        fighter.spec.devilFruitWeakness
      );
      fighter.hp = Math.max(1, fighter.hp - penalty.damage);
      fighter.checkAndTriggerHpThresholds();
      fighter.wetTimer = penalty.wetDurationSec;
      fighter.state = 'ringout';
      fighter.stateTimer = 0.45;
      fighter.invulnTimer = 1.0;

      this.sound.playWaterSplash();
      _ringSplashVec.set(fighter.position.x, -1.8, fighter.position.z);
      this.vfx.spawnWaterSplash(_ringSplashVec);
      this.cameraRig.addTrauma(0.5);

      const safeDist = Math.min(20, actR * 0.64);
      _safeDirVec.set(-fighter.position.x, 0, -fighter.position.z);
      if (_safeDirVec.lengthSq() > 0.0001) _safeDirVec.normalize();
      fighter.position.set(_safeDirVec.x * -safeDist, 5.5, _safeDirVec.z * -safeDist);
      fighter.velocity.set(_safeDirVec.x * 6, 6, _safeDirVec.z * 6);

      this.spawnFloatingText(
        fighter.position,
        fighter.spec.devilFruitWeakness ? 'DEVIL FRUIT RING-OUT!' : 'RING-OUT!',
        '#38bdf8',
        1.2,
        `-${penalty.damage} HP`
      );
      this.emitHudImmediate();
    }
  }

  private handleRoundKO(winner: Fighter, loser: Fighter): void {
    if (this.mode === 'training') {
      loser.hp = loser.maxHp;
      loser.trailHp = loser.maxHp;
      return;
    }
    if (this.roundTransitionTimer > 0) return;

    // Marco Phoenix Rebirth Plume Passive: auto-revives P1 at 35% HP with cyan-gold flames instead of K.O.!
    if (
      loser.slot === 1 &&
      this.isTacticalShopEligible() &&
      (this.battleItemState.inventory['item_marco_phoenix'] ?? 0) > 0
    ) {
      this.battleItemState.inventory['item_marco_phoenix'] -= 1;
      const reviveHp = Math.max(1, Math.round(loser.maxHp * 0.35));
      loser.hp = reviveHp;
      loser.trailHp = reviveHp;
      loser.state = 'idle';
      loser.stateTimer = 0;
      loser.invulnTimer = 1.65;
      loser.burnTimer = 0;
      this.sound.playTransformBurst(2);
      this.vfx.spawnShockwave(loser.position, 0x22d3ee, 0.9, 8.2, 0.45);
      this.vfx.spawnHakiLightningBurst(loser.position, 14, 0xfacc15);
      _pushDirVec.subVectors(winner.position, loser.position).setY(0);
      if (_pushDirVec.lengthSq() > 0.001) {
        _pushDirVec.normalize();
        winner.velocity.set(_pushDirVec.x * 18, 5, _pushDirVec.z * 18);
      }
      this.showBanner(
        'PHƯỢNG HOÀNG TÁI SINH!',
        `+${reviveHp} HP · LÔNG VŨ BẤT TỬ MARCO KÍCH HOẠT!`,
        '#22d3ee'
      );
      this.emitHudImmediate();
      return;
    }

    if (this.tacticalBattlefield.active) {
      if (loser.state === 'ko') return;
      if (loser.slot === 1 && this.p1RespawnTimer > 0) return;
      if (loser.slot === 2 && this.p2RespawnTimer > 0) return;

      const tb = this.tacticalBattlefield;
      const victimSlot: 1 | 2 = loser.slot;

      // Record MOBA K/D/A, Kill Streaks, Assists, Tactical Gold & Rage — NEVER ends the match on hero KO!
      let killBannerTitle = '⚔️ HẠ GỤC ĐỐI THỦ! (+300G)';
      let assistSuffix = '';
      if (victimSlot === 2) {
        this.mobaStats.p1Kills += 1;
        this.mobaStats.p2Deaths += 1;
        this.mobaStats.p1Streak += 1;
        const p1GotAssist =
          this.p1RecentAssistWindowSec > 0 ||
          (this.teamFormat === '3v3' && this.p1Assist !== null) ||
          (this.elapsed - this.lastP1HitEnemyAt <= 8.0 && this.p1RecentAssistWindowSec > 0);
        if (p1GotAssist) {
          this.mobaStats.p1Assists += 1;
          this.mobaBattlefield.p1TacticalGold += 120;
          this.p1RecentAssistWindowSec = 0;
          assistSuffix = ' · +120G HỖ TRỢ!';
        }
        this.mobaBattlefield.p1TacticalGold += 300;
        if (this.p1) {
          this.grantFighterRage(this.p1, 35);
        }
        tb.team1Score = Math.min(tb.maxScore, tb.team1Score + 18);
        const streak = this.mobaStats.p1Streak;
        killBannerTitle =
          this.mobaStats.p1Kills === 1 && this.mobaStats.p2Kills === 0
            ? '🩸 FIRST BLOOD! (+300G)'
            : streak >= 5
              ? '🔥 GODLIKE! (+300G)'
              : streak === 4
                ? '⚡ UNSTOPPABLE! (+300G)'
                : streak === 3
                  ? '💥 TRIPLE KILL! (+300G)'
                  : streak === 2
                    ? '⚔️ DOUBLE KILL! (+300G)'
                    : '⚔️ HẠ GỤC ĐỐI THỦ! (+300G)';
        this.spawnFloatingText(
          loser.position,
          killBannerTitle,
          '#fde047',
          1.28,
          assistSuffix ? '+35 NỘ · +120G HỖ TRỢ' : '+35 NỘ'
        );
      } else {
        this.mobaStats.p2Kills += 1;
        this.mobaStats.p1Deaths += 1;
        this.mobaStats.p1Streak = 0;
        if (this.p2RecentAssistWindowSec > 0) {
          this.mobaStats.p2Assists += 1;
          this.p2RecentAssistWindowSec = 0;
        }
        tb.team2Score = Math.min(tb.maxScore, tb.team2Score + 18);
      }

      this.recomputeTacticalGrade();

      loser.hp = 0;
      loser.state = 'ko';
      loser.activeAttack = null;
      loser.elasticLimbs?.cancelAll();
      loser.stopGuard();
      loser.rig.setLimbStretch('none', 1);
      loser.velocity.set(0, 0, 0);

      const loserSquad = victimSlot === 1 ? this.p1Squad : this.p2Squad;
      const nextIdx =
        this.teamFormat === '3v3'
          ? loserSquad.findIndex((f) => f !== loser && f.hp > 0 && f.state !== 'ko')
          : -1;

      if (nextIdx !== -1) {
        // 3v3 Living Bench Auto-Tag: fallen hero respawns at Home Nexus Fountain (8s in MOBA, 10s in legacy 3v3)!
        const nextFighter = loserSquad[nextIdx];
        if (this.mobaBattlefield.active) {
          const lMeta = this.mobaHeroMeta.get(loser);
          if (lMeta) lMeta.respawnSec = 8.0;
        } else {
          this.benchRespawnTimers.set(loser, 10.0);
        }
        if (victimSlot === 1 && this.p1Assist?.fighter === nextFighter) {
          this.p1Assist = null;
        } else if (victimSlot === 2 && this.p2Assist?.fighter === nextFighter) {
          this.p2Assist = null;
        }
        this.clearTripleTeamUltVisual();

        if (!this.mobaBattlefield.active) {
          const actR = getActiveArenaRadius();
          _safeDirVec.subVectors(loser.position, winner.position).setY(0);
          if (_safeDirVec.lengthSq() < 0.01) {
            _safeDirVec.set(victimSlot === 1 ? -1 : 1, 0, 0);
          }
          _safeDirVec.normalize();
          const spawnDist = Math.max(3.8, loser.position.distanceTo(winner.position));
          nextFighter.position.set(
            THREE.MathUtils.clamp(winner.position.x + _safeDirVec.x * spawnDist, -actR + 2.5, actR - 2.5),
            0,
            THREE.MathUtils.clamp(winner.position.z + _safeDirVec.z * spawnDist, -actR + 2.5, actR - 2.5)
          );
          nextFighter.faceTarget(winner.position);
        } else {
          nextFighter.position.y = Math.max(0, nextFighter.position.y);
        }
        nextFighter.velocity.set(0, 0, 0);
        nextFighter.activeAttack = null;
        nextFighter.elasticLimbs?.cancelAll();
        nextFighter.stopGuard();
        nextFighter.rig.setLimbStretch('none', 1);
        nextFighter.state = 'idle';
        nextFighter.stateTimer = 0;
        nextFighter.invulnTimer = 1.3;
        nextFighter.stamina = Math.max(nextFighter.stamina, nextFighter.maxStamina * 0.75);
        nextFighter.roundsWon = loser.roundsWon;
        nextFighter.totalDamageDealt = loser.totalDamageDealt;
        nextFighter.maxCombo = loser.maxCombo;
        nextFighter.faceTarget(winner.position);
        nextFighter.rig.applyFormVisual(nextFighter.formIndex, nextFighter.subMode);
        nextFighter.syncScale();
        nextFighter.rig.root.position.copy(nextFighter.position);
        nextFighter.rig.root.rotation.y = nextFighter.facingYaw;

        if (victimSlot === 1) {
          this.p1ActiveIdx = nextIdx;
          this.p1 = nextFighter;
          this.p1CharId = nextFighter.spec.id;
          this.p1Buffer.clear();
          if (nextFighter.currentForm?.id === 'luffy_gear5') {
            this.sound.startGear5Drums();
          } else {
            this.sound.stopGear5Drums();
          }
          this.sound.setLowHpHeartbeat(nextFighter.hp / Math.max(1, nextFighter.maxHp) <= 0.15);
        } else {
          this.p2ActiveIdx = nextIdx;
          this.p2 = nextFighter;
          this.p2CharId = nextFighter.spec.id;
          this.p2Buffer.clear();
        }

        this.vfx.spawnJumpForceTagBurst(loser.position, loser.getFormAccentHex());
        this.syncSquadVisibility();
        this.requestImmediateShadowUpdate();
        void loadModelManifest()
          .then((manifest) => this.syncSlotModelOverride(victimSlot, manifest))
          .catch(() => {
            nextFighter.setAwaitingExternalModel(false);
          });
        this.vfx.spawnJumpForceTagBurst(nextFighter.position, nextFighter.getFormAccentHex());
        this.sound.playFinisherBoom();
        this.slowMoTimer = 0.28;
        this.cameraRig.addTrauma(0.68);
        if (victimSlot === 1) {
          this.showBanner(
            '🔄 ĐỔI TƯỚNG TIẾP CHIẾN! (Tướng gục hồi sinh sau 10s)',
            `${nextFighter.spec.name.toUpperCase()} XUẤT TRẬN · K/D/A ${this.mobaStats.p1Kills}/${this.mobaStats.p1Deaths}/${this.mobaStats.p1Assists}`,
            '#38bdf8'
          );
        } else {
          this.showBanner(
            killBannerTitle,
            `${nextFighter.spec.name.toUpperCase()} TIẾP CHIẾN!${assistSuffix} · ĐẨY TRỤ ĐỊCH!`,
            '#fde047'
          );
        }
        this.emitHudImmediate();
        return;
      }

      // All squadmates KO'd (or single-hero 2v2): MOBA scaling respawn at Home Nexus Fountain (5s -> 12s)!
      for (const f of loserSquad) {
        this.benchRespawnTimers.delete(f);
      }
      const deaths = victimSlot === 1 ? this.mobaStats.p1Deaths : this.mobaStats.p2Deaths;
      const respSec = Math.min(12, 5 + Math.floor(this.roundTimer / 75) + deaths);
      if (victimSlot === 1) {
        this.p1RespawnTimer = respSec;
        this.p1Buffer.clear();
        this.sound.stopGear5Drums();
        this.sound.setLowHpHeartbeat(false);
        this.showBanner(
          `⏳ BỊ HẠ GỤC · HỒI SINH TẠI NHÀ CHÍNH SAU ${respSec}s`,
          `K/D/A: ${this.mobaStats.p1Kills}/${this.mobaStats.p1Deaths}/${this.mobaStats.p1Assists} · BẢO VỆ TRỤ CHÍNH PHE TA!`,
          '#ef4444'
        );
      } else {
        this.p2RespawnTimer = respSec;
        this.p2Buffer.clear();
        this.showBanner(
          `💥 ĐỊCH ĐANG HỒI SINH (${respSec}s) · ĐẨY TRỤ NGAY!`,
          `${killBannerTitle}${assistSuffix}`,
          '#fde047'
        );
      }
      this.sound.playFinisherBoom();
      this.slowMoTimer = 0.32;
      this.cameraRig.addTrauma(0.75);
      this.emitHudImmediate();
      return;
    }

    if (this.teamFormat === '3v3') {
      loser.hp = 0;
      loser.state = 'ko';
      loser.activeAttack = null;
      loser.elasticLimbs?.cancelAll();
      loser.stopGuard();
      loser.rig.setLimbStretch('none', 1);
      loser.velocity.set(0, 0, 0);

      const loserSlot: 1 | 2 = loser.slot;
      const loserSquad = loserSlot === 1 ? this.p1Squad : this.p2Squad;
      const nextIdx = loserSquad.findIndex((f) => f.hp > 0);

      if (nextIdx !== -1) {
        const nextFighter = loserSquad[nextIdx];
        if (loserSlot === 1 && this.p1Assist?.fighter === nextFighter) {
          this.p1Assist = null;
        } else if (loserSlot === 2 && this.p2Assist?.fighter === nextFighter) {
          this.p2Assist = null;
        }
        this.clearTripleTeamUltVisual();

        const actR = getActiveArenaRadius();
        _safeDirVec.subVectors(loser.position, winner.position).setY(0);
        if (_safeDirVec.lengthSq() < 0.01) {
          _safeDirVec.set(loserSlot === 1 ? -1 : 1, 0, 0);
        }
        _safeDirVec.normalize();
        const spawnDist = Math.max(3.8, loser.position.distanceTo(winner.position));
        nextFighter.position.set(
          THREE.MathUtils.clamp(winner.position.x + _safeDirVec.x * spawnDist, -actR + 2.5, actR - 2.5),
          0,
          THREE.MathUtils.clamp(winner.position.z + _safeDirVec.z * spawnDist, -actR + 2.5, actR - 2.5)
        );
        nextFighter.velocity.set(0, 0, 0);
        nextFighter.activeAttack = null;
        nextFighter.elasticLimbs?.cancelAll();
        nextFighter.stopGuard();
        nextFighter.rig.setLimbStretch('none', 1);
        nextFighter.state = 'idle';
        nextFighter.stateTimer = 0;
        nextFighter.invulnTimer = 1.3;
        nextFighter.stamina = Math.max(nextFighter.stamina, nextFighter.maxStamina * 0.75);
        nextFighter.roundsWon = loser.roundsWon;
        nextFighter.totalDamageDealt = loser.totalDamageDealt;
        nextFighter.maxCombo = loser.maxCombo;
        nextFighter.faceTarget(winner.position);
        nextFighter.rig.applyFormVisual(nextFighter.formIndex, nextFighter.subMode);
        nextFighter.syncScale();
        nextFighter.rig.root.position.copy(nextFighter.position);
        nextFighter.rig.root.rotation.y = nextFighter.facingYaw;

        if (loserSlot === 1) {
          this.p1ActiveIdx = nextIdx;
          this.p1 = nextFighter;
          this.p1CharId = nextFighter.spec.id;
          this.p1Buffer.clear();
          if (nextFighter.currentForm?.id === 'luffy_gear5') {
            this.sound.startGear5Drums();
          } else {
            this.sound.stopGear5Drums();
          }
          this.sound.setLowHpHeartbeat(nextFighter.hp / Math.max(1, nextFighter.maxHp) <= 0.15);
        } else {
          this.p2ActiveIdx = nextIdx;
          this.p2 = nextFighter;
          this.p2CharId = nextFighter.spec.id;
          this.p2Buffer.clear();
        }

        this.vfx.spawnJumpForceTagBurst(loser.position, loser.getFormAccentHex());
        this.syncSquadVisibility();
        this.requestImmediateShadowUpdate();
        void loadModelManifest()
          .then((manifest) => this.syncSlotModelOverride(loserSlot, manifest))
          .catch(() => {
            nextFighter.setAwaitingExternalModel(false);
          });
        this.vfx.spawnJumpForceTagBurst(nextFighter.position, nextFighter.getFormAccentHex());
        this.sound.playFinisherBoom();
        this.slowMoTimer = 0.35;
        this.cameraRig.addTrauma(0.75);
        this.showBanner(
          `HẠ GỤC ${loser.spec.name.toUpperCase()}! ĐỐI THỦ TIẾP CHIẾN!`,
          `${nextFighter.spec.name.toUpperCase()} XUẤT TRẬN!`,
          '#f59e0b'
        );
        this.emitHudImmediate();
        return;
      }

      // ALL 3 enemy fighters are at 0 HP -> Immediate full match victory!
      this.pendingNavalSalvos.length = 0;
      this.clearTripleTeamUltVisual();
      this.sound.stopGear5Drums();
      this.sound.setLowHpHeartbeat(false);
      this.sound.playFinisherBoom();
      this.slowMoTimer = 0.65;
      if (this.screenFlashesEnabled) {
        this.impactFrameMode = 'invert';
        this.impactFrameTimer = 0.11;
        this.triggerChromaticPunch(0.009, 0.32);
      }
      this.cameraRig.addTrauma(1.0);
      winner.roundsWon = 2;
      this.winnerSlot = winner.slot;
      this.roundTransitionTimer = 1.65;
      this.showBanner(
        'TOÀN DIỆT 3/3 TƯỚNG ĐỐI THỦ · CHIẾN THẮNG TUYỆT ĐỐI!',
        `${winner.spec.name.toUpperCase()} QUÉT SẠCH ĐỘI HÌNH!`,
        '#fde047'
      );
      this.emitHudImmediate();
      return;
    }

    loser.state = 'ko';
    loser.hp = 0;
    this.pendingNavalSalvos.length = 0;
    this.sound.stopGear5Drums();
    this.sound.setLowHpHeartbeat(false);
    this.sound.playKoFinish();
    this.slowMoTimer = 0.65;
    if (this.screenFlashesEnabled) {
      this.impactFrameMode = 'invert';
      this.impactFrameTimer = 0.11;
      this.triggerChromaticPunch(0.009, 0.32);
    }
    this.cameraRig.addTrauma(1.0);
    winner.roundsWon++;
    if (winner === this.p1) {
      const id = winner.spec.id;
      window.setTimeout(() => {
        if (!this.disposed) this.sound.playHeroMood(id, 'win');
      }, 750);
    }

    this.showBanner(
      'K.O.!',
      `${winner.spec.name.toUpperCase()} TAKES ROUND ${this.roundNumber}`,
      '#fde047'
    );

    const winsNeeded = this.rankedWarmupWeakBot ? 1 : 2;
    if (winner.roundsWon >= winsNeeded) {
      this.winnerSlot = winner.slot;
      this.roundTransitionTimer = 1.65;
    } else {
      this.roundNumber++;
      this.roundTransitionTimer = 2.0;
    }
    this.emitHudImmediate();
  }

  private cancelScheduledFrame(): void {
    if (this.rafId) {
      cancelAnimationFrame(this.rafId);
      this.rafId = 0;
    }
    if (this.timeoutId) {
      window.clearTimeout(this.timeoutId);
      this.timeoutId = 0;
    }
  }

  private scheduleNextFrame(): void {
    if (this.disposed) return;
    if (this.isBackgroundRenderPaused()) {
      this.cancelScheduledFrame();
      this.timeoutId = window.setTimeout(this.boundTick, 250);
      return;
    }
    if (this.isSoftwareGl) {
      this.afterDraw(this.boundTick);
    } else {
      this.rafId = requestAnimationFrame(this.boundTick);
    }
  }

  private afterDraw(cb: () => void): void {
    const gl = this.renderer?.getContext?.() as WebGL2RenderingContext | undefined;
    if (!gl || !gl.fenceSync || gl.isContextLost?.() || this.webglContextLost) {
      this.timeoutId = window.setTimeout(cb, 85);
      return;
    }
    const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    const pollStartMs = performance.now();
    const poll = () => {
      if (this.disposed) {
        if (sync) {
          try {
            gl.deleteSync(sync);
          } catch {
            // Ignore deleteSync on lost context
          }
        }
        return;
      }
      if (this.webglContextLost || gl.isContextLost?.() || performance.now() - pollStartMs >= 240) {
        if (sync) {
          try {
            gl.deleteSync(sync);
          } catch {
            // Ignore deleteSync on lost context
          }
        }
        this.timeoutId = 0;
        cb();
        return;
      }
      const status = sync ? gl.getSyncParameter(sync, gl.SYNC_STATUS) : gl.SIGNALED;
      if (status === gl.UNSIGNALED) {
        this.timeoutId = window.setTimeout(poll, 6);
      } else {
        if (sync) {
          try {
            gl.deleteSync(sync);
          } catch {
            // Ignore deleteSync on lost context
          }
        }
        this.timeoutId = window.setTimeout(cb, 80);
      }
    };
    this.timeoutId = window.setTimeout(poll, 6);
  }

  private tick(): void {
    if (this.disposed) return;

    try {
      const now = performance.now();
      // Background / Modal GPU Pause: 0% GPU/CPU when opaque overlays cover the lobby or tab is hidden outside combat
      if (this.isBackgroundRenderPaused()) {
        this.lastTime = now;
        return;
      }

      if (this.skillChains.pending && (!this.canReadCombatChain() ||
          this.p1.state === 'hitstun' || this.p1.state === 'knockdown' || this.p1.state === 'launched' ||
          this.p1.state === 'ultimate' || this.p1.state === 'transform')) this.skillChains.reset();
      if (this.mouseChains.pending) {
        if (this.canReadCombatChain()) this.castMouseChain(this.mouseChains.expire(this.p1, now));
        else this.mouseChains.reset();
      }
      const frameDeltaMs = Math.max(1, now - this.lastTime);
      const rawDt = Math.max(0.001, frameDeltaMs / 1000);
      this.lastTime = now;
      const instantFps = Math.min(120, 1 / rawDt);
      this.smoothedFps = this.smoothedFps * 0.9 + instantFps * 0.1;
      const dt = Math.min(rawDt, 0.05);
      this.elapsed += dt;

      // Hard safety ceilings + NaN sanitization so combat can NEVER freeze permanently
      if (!Number.isFinite(this.hitstopTimer)) this.hitstopTimer = 0;
      else this.hitstopTimer = THREE.MathUtils.clamp(this.hitstopTimer, 0, 0.38);
      // MOBA rift is server-authoritative: hit-stop there is camera/overlay feedback only. Never freeze the
      // local sim/input/interpolation (the freeze branch also runs the duel camera).
      if (this.mobaRiftActive) this.hitstopTimer = 0;

      if (!Number.isFinite(this.slowMoTimer)) this.slowMoTimer = 0;
      else this.slowMoTimer = THREE.MathUtils.clamp(this.slowMoTimer, 0, 1.5);

      if (!Number.isFinite(this.roundTransitionTimer)) this.roundTransitionTimer = 0;
      else this.roundTransitionTimer = THREE.MathUtils.clamp(this.roundTransitionTimer, 0, 3.5);

      if (this.observationQte?.active) {
        if (
          !Number.isFinite(this.observationQte.stageTimeLeft) ||
          (typeof this.observationQte.createdAtMs === 'number' &&
            now - this.observationQte.createdAtMs > 7500)
        ) {
          this.observationQte = null;
          this.emitHudImmediate();
        }
      }

    // Self-healing 3D GLB avatar watchdog (every 1.5s): guarantees heroes with real `.glb` models
    // NEVER get stuck showing the blocky procedural fallback rig after transient network/swap races!
    this.modelWatchdogAccumSec += dt;
    if (this.modelWatchdogAccumSec >= 1.5) {
      this.modelWatchdogAccumSec = 0;
      for (const slot of [1, 2] as const) {
        const lead = slot === 1 ? this.p1 : this.p2;
        if (
          lead &&
          !lead.hasExternalAvatar() &&
          hasManifestModel(lead.spec.id) &&
          !this.slotModelInFlight[slot] &&
          this.slotModelRetryTimers[slot] === null
        ) {
          const formKey = resolveCanonicalFormKey(lead.currentForm.id, lead.subMode);
          const key = `${lead.spec.id}:${formKey}:${lead.equippedSkinId}`;
          if (this.slotModelRetryMeta[slot].key !== key || this.slotModelRetryMeta[slot].count < 4) {
            void this.refreshStudioModelOverrides(slot);
          }
        }
      }
    }

    if (this.impactFrameTimer > 0) {
      this.impactFrameTimer -= dt;
      if (this.impactFrameTimer <= 0) this.impactFrameMode = 'none';
    }
    if (this.blowOnScreenTimer > 0) {
      this.blowOnScreenTimer -= dt;
      if (this.blowOnScreenTimer <= 0) this.blowOnScreen = null;
    }
    if (this.bannerTimer > 0) {
      this.bannerTimer -= dt;
      if (this.bannerTimer <= 0) this.banner = null;
    }
    if (this.activeNavalBarrageBanner && now >= this.activeNavalBarrageBanner.expiresAt) {
      this.activeNavalBarrageBanner = null;
    }
    const qteSimPaused = this.isInteractiveObservationQtePaused();
    if (this.observationQte?.active && !qteSimPaused) {
      this.updateObservationQte(dt);
    }
    if (this.tripleTeamUltVisual && this.phase === 'playing' && !qteSimPaused) {
      // No hitstop: the drawings, the film, the sounds and the blows keep one clock.
      this.hitstopTimer = 0;
      this.tripleTeamUltVisual.elapsed += dt;
      this.tripleTeamUltVisual.timer -= dt;
    }
    if (this.cinematic?.active && !qteSimPaused) {
      const caster=this.cinematic.casterSlot===1 ? this.p1 : this.p2;
      const attack=caster.activeAttack;
      // A hitstop freezes the wind-up too. Never finish the movie ahead of it.
      if (this.cinematic.aimed && attack?.targeted && !attack.targeted.impacted) {
        this.cinematic.elapsed=attack.elapsed+(this.hitstopTimer>0 ? 0 : dt);
      } else {
        this.cinematic.elapsed += dt;
      }
      const maxCinematicDur = Number.isFinite(this.cinematic.duration)
        ? Math.min(this.cinematic.duration, 5.2)
        : 0;
      if (!Number.isFinite(this.cinematic.elapsed) || this.cinematic.elapsed >= maxCinematicDur) {
        this.cinematic = null;
      }
    }

    if (this.floatingTexts.length > 0) {
      let writeIdx = 0;
      for (let i = 0; i < this.floatingTexts.length; i++) {
        const ft = this.floatingTexts[i];
        if (now - ft.createdAt < 950) {
          this.floatingTexts[writeIdx++] = ft;
        }
      }
      this.floatingTexts.length = writeIdx;
    }

    if (this.phase === 'title') {
      this.updateLobbyIdle(dt);
    } else if (this.phase === 'playing') {
      const casterFighter =
        this.cinematic?.casterSlot === 2 ? this.p2 : this.p1;
      const victimFighter =
        this.cinematic?.casterSlot === 2 ? this.p1 : this.p2;
      const maxCombatFighterHeight = Math.max(
        this.p1.getRenderedWorldHeight(),
        this.p2.getRenderedWorldHeight()
      );

      if (qteSimPaused) {
        this.updateObservationQte(dt);
        this.p1.updateFamiliars(dt, this.elapsed);
        this.p2.updateFamiliars(dt, this.elapsed);
        this.vfx.update(dt);
        this.cameraRig.updateCombat(
          dt,
          this.p1.position,
          this.p2.position,
          this.hakiClash.active,
          casterFighter.position,
          victimFighter.position,
          maxCombatFighterHeight
        );
        this.applyColossusCameraFraming(dt, maxCombatFighterHeight, 'combat');
      } else if (this.hitstopTimer > 0) {
        this.hitstopTimer -= dt;
        this.stepHitstopShake();
        this.cameraRig.updateCombat(
          dt,
          this.p1.position,
          this.p2.position,
          this.hakiClash.active,
          casterFighter.position,
          victimFighter.position,
          maxCombatFighterHeight
        );
        this.applyColossusCameraFraming(dt, maxCombatFighterHeight, 'combat');
      } else {
        if (this.hitstopShakeFighter) this.endHitstopShake();
        // 0.58x dramatic slow-motion during the 1.36s Sakuga Anime Movie Cutscene (never during a joint ultimate)
        const timeScale = this.isMobaRiftMode() || this.cinematic?.aimed
          ? 1.0
          : this.tripleTeamUltVisual
            ? 1.0
            : this.cinematic?.active && this.cinematic.elapsed < 1.36
              ? 0.58
              : this.slowMoTimer > 0
                ? 0.3
                : 1.0;
        if (this.slowMoTimer > 0) this.slowMoTimer = Math.max(0, this.slowMoTimer - dt);
        const simDt = dt * timeScale;

        if (this.p1SwitchCd > 0) this.p1SwitchCd = Math.max(0, this.p1SwitchCd - simDt);
        if (this.p2SwitchCd > 0) this.p2SwitchCd = Math.max(0, this.p2SwitchCd - simDt);
        if (this.p1AssistCd > 0) this.p1AssistCd = Math.max(0, this.p1AssistCd - simDt);
        if (this.p2AssistCd > 0) this.p2AssistCd = Math.max(0, this.p2AssistCd - simDt);
        if (this.areaChangeCooldown > 0) {
          this.areaChangeCooldown = Math.max(0, this.areaChangeCooldown - simDt);
        }

        if (this.tacticalShopOpen) {
          if (this.tacticalShopCountdown !== null) {
            this.tacticalShopCountdown -= dt;
            if (this.tacticalShopCountdown <= 0) {
              this.closeTacticalShop();
            }
          }
          this.p1.updateFamiliars(dt, this.elapsed);
          this.p2.updateFamiliars(dt, this.elapsed);
          this.vfx.update(dt);
          this.cameraRig.updateCombat(
            dt,
            this.p1.position,
            this.p2.position,
            false,
            casterFighter.position,
            victimFighter.position,
            maxCombatFighterHeight
          );
          this.applyColossusCameraFraming(dt, maxCombatFighterHeight, 'combat');
        } else if (this.roundTransitionTimer > 0) {
          this.p1.updateFamiliars(dt, this.elapsed);
          this.p2.updateFamiliars(dt, this.elapsed);
          this.roundTransitionTimer -= dt;
          if (this.roundTransitionTimer <= 0) {
            if (this.winnerSlot !== null) {
              this.setPhase('gameover');
            } else {
              this.startRound();
            }
          }
        } else if (this.hakiClash.active) {
          this.p1.updateFamiliars(dt, this.elapsed);
          this.p2.updateFamiliars(dt, this.elapsed);
          this.updateHakiClash(dt);
        } else {
          // Unlimited elapsed match clock across ALL modes (00:00 ↑ — NEVER TIME OVER!)
          if (this.mode !== 'training') {
            this.roundTimer += simDt;
          }
          if (this.tacticalBattlefield.active) {
            this.updateMobaRespawns(simDt);
          }

          // Tick Tactical Battle Item cooldowns & active round buffs (zero-GC for..in)
          const itemCooldowns = this.battleItemState.cooldowns;
          for (const itemKey in itemCooldowns) {
            if (itemCooldowns[itemKey] > 0) {
              itemCooldowns[itemKey] = Math.max(0, itemCooldowns[itemKey] - simDt);
            }
          }
          const ab = this.battleItemState.activeBuffs;
          if (ab.overdriveRemainingSec > 0) {
            ab.overdriveRemainingSec = Math.max(0, ab.overdriveRemainingSec - simDt);
            if (ab.overdriveRemainingSec <= 0) {
              ab.attackBoostPct = 0;
              ab.speedBoostPct = 0;
            }
          }
          if (ab.defenseRemainingSec > 0) {
            ab.defenseRemainingSec = Math.max(0, ab.defenseRemainingSec - simDt);
            if (ab.defenseRemainingSec <= 0) {
              ab.defenseBoostPct = 0;
            }
          }
          if (ab.superArmorRemainingSec > 0) {
            ab.superArmorRemainingSec = Math.max(0, ab.superArmorRemainingSec - simDt);
            if (this.p1 && this.p1.state === 'hitstun') {
              this.p1.state = 'idle';
              this.p1.stateTimer = 0;
            }
          }

          // Offline/PvE Companion Pet Passive Regeneration (disabled in online modes for fair Ranked play!)
          if (
            this.equippedPetId &&
            !this.onlineMode &&
            this.p1.hp > 0 &&
            this.p1.hp < this.p1.maxHp
          ) {
            this.petRegenAccumSec += simDt;
            if (this.petRegenAccumSec >= 1.5) {
              this.petRegenAccumSec -= 1.5;
              const petBuffs = computePetActiveBonuses(this.equippedPetId, this.equippedPetLevel);
              if (petBuffs.regenHpPerSec > 0) {
                const healHp = Math.round(petBuffs.regenHpPerSec * 1.5);
                if (healHp > 0) {
                  this.p1.hp = Math.min(this.p1.maxHp, this.p1.hp + healHp);
                  this.p1.trailHp = Math.max(this.p1.trailHp, this.p1.hp);
                }
              }
            }
          }

          if (this.p1HeavyHold > 0 && this.heldKeys.has(DEFAULT_SETTINGS.bindings.p1_heavy)) {
            this.p1HeavyHold += simDt;
          }
          if (this.p1LightChargeHold > 0 && this.heldKeys.has(DEFAULT_SETTINGS.bindings.p1_light)) {
            this.p1LightChargeHold += simDt;
            if (this.p1LightChargeHold >= 0.22) {
              const metrics = this.getGuardBreakChargeMetrics();
              const progress = Math.min(
                1,
                (this.p1LightChargeHold - 0.22) / Math.max(0.2, metrics.requiredSec)
              );
              this.p1LightChargeFxTimer += simDt;
              if (this.p1LightChargeFxTimer >= 0.16) {
                this.p1LightChargeFxTimer = 0;
                this.vfx.spawnShockwave(
                  this.p1.position,
                  progress >= 1 ? 0xfacc15 : 0xf43f5e,
                  0.35 + progress * 0.45,
                  2.4 + progress * 2.2,
                  0.22
                );
                this.emitHud();
              }
              if (progress >= 1 && !this.p1LightChargeReadyAnnounced) {
                this.p1LightChargeReadyAnnounced = true;
                this.sound.playPerfectParry();
                this.vfx.spawnHakiLightningBurst(this.p1.position, 6, 0xfbbf24);
                this.spawnFloatingText(
                  this.p1.position,
                  '⚡ ĐỦ LỰC PHÁ GIÁP!',
                  '#fbbf24',
                  1.12,
                  metrics.attackerArmorPenPct > 0
                    ? `Xuyên Giáp ${metrics.attackerArmorPenPct}%`
                    : undefined
                );
                this.emitHudImmediate();
              }
            }
          } else if (this.p1LightChargeHold > 0) {
            this.p1LightChargeHold = 0;
            this.p1LightChargeReadyAnnounced = false;
            this.p1LightChargeFxTimer = 0;
          }
          if (this.p2HeavyHold > 0 && this.heldKeys.has('Numpad3')) {
            this.p2HeavyHold += simDt;
          }
          // Hold Awaken key for 0.6s while transformed -> Revert to Base Form preserving gauge!
          if (this.p1AwakenHold > 0 && this.heldKeys.has(DEFAULT_SETTINGS.bindings.p1_awaken)) {
            this.p1AwakenHold += dt;
            if (
              this.p1AwakenHold >= 0.6 &&
              !this.p1AwakenDeTransformed &&
              this.p1.formIndex > 0
            ) {
              this.p1AwakenDeTransformed = true;
              this.p1.tryTransform(0, this.p2, true);
              this.emitHud();
            }
          }

          const effectiveBufferNow =
            this.lastInputConsumeMs > 0
              ? Math.min(now, this.lastInputConsumeMs + 150)
              : now;

          if (this.isMobaRiftMode() && this.mobaRiftActive) {
            this.updateMobaRift(simDt, dt, now, effectiveBufferNow);
          } else {
            this.p1.aimDirector = this.p1.onTheWay = null;
            if (this.p1RespawnTimer > 0 || this.p1.hp <= 0 || this.p1.state === 'ko') {
              _moveP1.set(0, 0, 0);
              this.p1Buffer.clear();
            } else {
              this.retryTouchUltimate();
              this.watchHeroMood(true, this.p1.hp / Math.max(1, this.p1.maxHp));
              this.readDuelMove(_moveP1);
              if (this.tacticalBattlefield.p1DodgeBoostTimer > 0 && _moveP1.lengthSq() > 0.001) {
                _moveP1.multiplyScalar(1.22);
              }
              this.network.sendLocalInput({
                frame: this.network.currentFrame + 1,
                slot: 1,
                moveX: _moveP1.x,
                moveZ: _moveP1.z,
                actionsMask: this.heldKeys.has(DEFAULT_SETTINGS.bindings.p1_guard)
                  ? NET_ACTION_BITS.GUARD
                  : 0,
                timestampMs: now,
              });
              this.processPlayerBuffer(this.p1, this.p2, this.p1Buffer, _moveP1, effectiveBufferNow);
            }

            if (this.p2RespawnTimer > 0 || this.p2.hp <= 0 || this.p2.state === 'ko') {
              _moveP2.set(0, 0, 0);
              this.p2Buffer.clear();
            } else if (this.onlineMode && this.isOnlineHumanOpponent) {
              // Remote human PvP opponent is driven via realtime network snapshots & combat_sync packets!
              const net = this.remoteOppNetState;
              const netVx = net.velocity.x;
              const netVz = net.velocity.z;
              const netSpeed = Math.hypot(netVx, netVz);
              if (
                net.active &&
                now - net.lastReceivedAtMs < 220 &&
                netSpeed > 0.6 &&
                this.p2.state !== 'attack' &&
                this.p2.state !== 'skill' &&
                this.p2.state !== 'ultimate' &&
                this.p2.state !== 'guard' &&
                this.p2.state !== 'perfect_guard'
              ) {
                _moveP2.set(netVx / netSpeed, 0, netVz / netSpeed);
                this.p2.velocity.x = netVx;
                this.p2.velocity.z = netVz;
              } else {
                _moveP2.set(0, 0, 0);
              }
            } else if (this.mode === '2p_local') {
              _moveP2.set(
                (this.heldKeys.has('ArrowRight') ? 1 : 0) -
                  (this.heldKeys.has('ArrowLeft') ? 1 : 0),
                0,
                (this.heldKeys.has('ArrowDown') ? 1 : 0) -
                  (this.heldKeys.has('ArrowUp') ? 1 : 0)
              );
              this.processPlayerBuffer(this.p2, this.p1, this.p2Buffer, _moveP2, effectiveBufferNow);
            } else if (this.mode === '1p_ai') {
              // Reserve the last bar for an aimed ultimate.
              const aiUltSpec = this.p2.activeSkills.O_ult;
              const aiUltTriggerRange = Math.max(
                15.5,
                Math.min(38, (aiUltSpec?.range ?? 15.5) * 0.76, (aiUltSpec?.aoeRadius ?? 16) * 1.9)
              );
              const p1StealthedInBush =
                this.mobaBattlefield.active && this.mobaBattlefield.p1InBush;
              if (
                !p1StealthedInBush &&
                this.p2.rage >= (aiUltSpec.rageCost ?? 300) &&
                !this.cinematic?.active &&
                !this.isInteractiveObservationQtePaused() &&
                !this.hakiClash.active &&
                this.p2.hp > 0 &&
                this.p1.hp > 0 &&
                this.p2.canAct() &&
                this.p2.position.distanceTo(this.p1.position) <= aiUltTriggerRange
              ) {
                this.p2.startBotUltimate(this.p1.position);
              } else if (
                this.p2UltCastsThisRound === 0 &&
                (aiUltSpec.rageCost ?? 300) >= 240 &&
                this.p2.rage >= 195 &&
                this.p2.rage < (aiUltSpec.rageCost ?? 300)
              ) {
                this.p2.cooldowns.U_neutral = Math.max(this.p2.cooldowns.U_neutral, 0.25);
                this.p2.cooldowns.I_neutral = Math.max(this.p2.cooldowns.I_neutral, 0.25);
                this.p2.cooldowns.W_I = Math.max(this.p2.cooldowns.W_I, 0.25);
              }
              _moveP2.copy(
                this.ai.computeMoveAndAct(
                  simDt,
                  now,
                  this.p2,
                  this.p1,
                  this.difficulty,
                  this.aiTacticalHooks,
                  this.rankedWarmupWeakBot
                )
              );
              if (this.tacticalBattlefield.active) {
                this.applyTacticalAiSteering(_moveP2, simDt);
              }
            } else {
              const sparUltSpec = this.p2.activeSkills.O_ult;
              const sparUltTriggerRange = Math.max(
                15.5,
                Math.min(38, (sparUltSpec?.range ?? 15.5) * 0.76, (sparUltSpec?.aoeRadius ?? 16) * 1.9)
              );
              if (
                this.trainingDummyMode === 'cpu_spar' &&
                this.p2.rage >= (sparUltSpec.rageCost ?? 300) &&
                !this.cinematic?.active &&
                !this.isInteractiveObservationQtePaused() &&
                !this.hakiClash.active &&
                this.p2.hp > 0 &&
                this.p1.hp > 0 &&
                this.p2.canAct() &&
                this.p2.position.distanceTo(this.p1.position) <= sparUltTriggerRange
              ) {
                this.p2.startBotUltimate(this.p1.position);
              }
              _moveP2.copy(
                this.ai.computeTrainingDummy(
                  simDt,
                  now,
                  this.p2,
                  this.p1,
                  this.trainingDummyMode,
                  this.difficulty,
                  this.aiTacticalHooks
                )
              );
            }
            this.lastInputConsumeMs = now;

            const isTraining = this.mode === 'training';
            this.p1.update(simDt, this.elapsed, _moveP1, this.p2, isTraining);
            this.p2.update(simDt, this.elapsed, _moveP2, this.p1, isTraining);
            this.updateDuelSteps(simDt);
            for(const f of [this.p1,this.p2]){
              const paid=f.settleDamage();
              if(!paid)continue;
              this.spawnFloatingText(f.position,'−'+paid,'#d89bff',1.24);
              if(f.hp<=0)this.handleRoundKO(f===this.p1?this.p2:this.p1,f);
            }
            if (this.mobaBattlefield.active) {
              const p1Spd = this.getMobaTeamBuffMods(1).speedBonus;
              if (p1Spd > 0 && this.p1.state === 'move' && _moveP1.lengthSq() > 0.01) {
                const len = Math.hypot(_moveP1.x, _moveP1.z);
                const bonusStep = this.p1.spec.baseStats.speed * p1Spd * simDt;
                this.p1.position.x += (_moveP1.x / len) * bonusStep;
                this.p1.position.z += (_moveP1.z / len) * bonusStep;
                this.p1.rig.root.position.copy(this.p1.position);
              }
              const p2Spd = this.getMobaTeamBuffMods(2).speedBonus;
              if (p2Spd > 0 && this.p2.state === 'move' && _moveP2.lengthSq() > 0.01) {
                const len = Math.hypot(_moveP2.x, _moveP2.z);
                const bonusStep = this.p2.spec.baseStats.speed * p2Spd * simDt;
                this.p2.position.x += (_moveP2.x / len) * bonusStep;
                this.p2.position.z += (_moveP2.z / len) * bonusStep;
                this.p2.rig.root.position.copy(this.p2.position);
              }
            }
            this.updateRemoteOpponentSmoothing(dt, now);
            if (
              !isTraining &&
              !this.onlineMode &&
              this.activeSpecialMode?.specialMode === 'URF_HYPER_HAKI'
            ) {
              this.p1.skillEnergy = Math.min(this.p1.maxSkillEnergy, this.p1.skillEnergy + 95 * simDt);
              this.p1.rage = Math.min(MAX_RAGE, this.p1.rage + 52 * simDt);
              this.p1.haki = (this.p1.rage / MAX_RAGE) * 100;
              this.p2.skillEnergy = Math.min(this.p2.maxSkillEnergy, this.p2.skillEnergy + 95 * simDt);
              this.p2.rage = Math.min(MAX_RAGE, this.p2.rage + 52 * simDt);
              this.p2.haki = (this.p2.rage / MAX_RAGE) * 100;
              this.p1ShipRage = Math.min(100, this.p1ShipRage + 11 * simDt);
              this.p2ShipRage = Math.min(100, this.p2ShipRage + 11 * simDt);
            }

            if (this.p1Assist) {
              this.p1Assist.timer -= simDt;
              this.p1Assist.fighter.update(
                simDt,
                this.elapsed,
                _zeroMove.set(0, 0, 0),
                this.p2,
                true
              );
              if (this.p1Assist.timer <= 0) {
                this.vfx.spawnJumpForceTagBurst(
                  this.p1Assist.fighter.position,
                  this.p1Assist.fighter.getFormAccentHex()
                );
                this.p1Assist.fighter.activeAttack = null;
                this.p1Assist.fighter.elasticLimbs?.cancelAll();
                this.p1Assist = null;
                this.syncSquadVisibility();
              }
            }
            if (this.p2Assist) {
              this.p2Assist.timer -= simDt;
              this.p2Assist.fighter.update(
                simDt,
                this.elapsed,
                _zeroMove.set(0, 0, 0),
                this.p1,
                true
              );
              if (this.p2Assist.timer <= 0) {
                this.vfx.spawnJumpForceTagBurst(
                  this.p2Assist.fighter.position,
                  this.p2Assist.fighter.getFormAccentHex()
                );
                this.p2Assist.fighter.activeAttack = null;
                this.p2Assist.fighter.elasticLimbs?.cancelAll();
                this.p2Assist = null;
                this.syncSquadVisibility();
              }
            }

            this.unionStage.update(dt);
            if (this.tripleTeamUltVisual) {
              const u = this.tripleTeamUltVisual;
              const unionOpp =
                u.target && u.target.hp > 0 ? u.target : u.teamSlot === 1 ? this.p2 : this.p1;

              if (u.lead.hp > 0 && u.lead.state !== 'ko') {
                u.lead.faceTarget(unionOpp.position);
                u.lead.rig.root.rotation.y = u.lead.facingYaw;
              }
              for (const flanker of u.flankers) {
                if (flanker.hp > 0 && flanker.state !== 'ko') {
                  flanker.faceTarget(unionOpp.position);
                  flanker.update(simDt, this.elapsed, _zeroMove.set(0, 0, 0), unionOpp, true);
                }
              }

              // Whoever stands on the ground when it is chosen, or when one of the waves runs over it, is held there.
              if (u.caught && !u.finisherApplied && unionOpp.hp > 0 && unionOpp.state !== 'ko') {
                unionOpp.position.x = u.impactPos.x;
                unionOpp.position.z = u.impactPos.z;
                unionOpp.position.y = u.stagedTicksDone ? 0.65 + Math.sin(this.elapsed * 28) * 0.14 : 0;
                unionOpp.velocity.set(0, 0, 0);
                unionOpp.state = 'hitstun';
                unionOpp.stateTimer = Math.max(unionOpp.stateTimer, 0.35);
                unionOpp.rig.root.position.copy(unionOpp.position);
              }

              // Each of them strikes once on the way (15 %).
              while (
                u.stagedTicksDone < 1 + u.flankers.length &&
                u.elapsed >= UNION.first + UNION.gap * u.stagedTicksDone
              ) {
                u.stagedTicksDone += 1;
                if (!u.caught && unionOpp.hp > 0 && ultimateHits(u.cast, unionOpp.position)) {
                  u.caught = true;
                  unionOpp.stopGuard();
                  unionOpp.activeAttack = null;
                  u.impactPos.set(unionOpp.position.x, Math.max(0.95, unionOpp.position.y + 1.55), unionOpp.position.z);
                }
                if (u.caught && unionOpp.hp > 0 && unionOpp.state !== 'ko') {
                  this.applyHit(
                    [u.lead, ...u.flankers][u.stagedTicksDone - 1] ?? u.lead,
                    unionOpp,
                    {
                      baseDamage: Math.max(1, Math.round(u.totalDamage * 0.15)),
                      knockback: 0,
                      launchY: 0,
                      guardDamage: 250,
                      hakiGain: 0,
                      unblockable: true,
                      guardBreak: true,
                      burn: false,
                      hakiLightning: true,
                      hitstopKey: 'skill',
                      hitstopFrames: 1,
                      hitPos: u.impactPos,
                      isUltimate: true,
                      disableComboProration: true,
                    },
                    now,
                    0
                  );
                }
              }

              // The great blow: the rest of the damage, and the arena breaks.
              if (u.elapsed >= UNION.blow && !u.finisherApplied) {
                u.finisherApplied = true;
                if ((u.caught || ultimateHits(u.cast, unionOpp.position)) && unionOpp.hp > 0 && unionOpp.state !== 'ko') {
                  this.applyHit(
                    u.lead,
                    unionOpp,
                    {
                      baseDamage: Math.max(1, Math.round(u.totalDamage * 0.55)),
                      knockback: u.isTriple ? 36 : 30,
                      launchY: u.isTriple ? 23 : 19,
                      guardDamage: 999,
                      hakiGain: 0,
                      unblockable: true,
                      guardBreak: true,
                      burn: false,
                      hakiLightning: true,
                      hitstopKey: 'ultimate',
                      hitstopFrames: 12,
                      hitPos: u.impactPos,
                      isUltimate: true,
                      disableComboProration: true,
                    },
                    now,
                    0
                  );
                }
                _hitPosVec.set(u.cast.target.x, 0.4, u.cast.target.z);
                if (u.cast.spec.shape !== 'circle') _hitPosVec.lerp(_scratchVecA.set(u.cast.origin.x, 0.4, u.cast.origin.z), 0.4);
                this.arena.spawnGroundCrack(_hitPosVec, u.isTriple ? 2.4 : 1.9, 0xfacc15);
                this.rapierWorld.spawnPhysicalDebrisBurst(
                  _hitPosVec,
                  u.isTriple ? 12 : 8,
                  0x94a3b8,
                  0xfacc15,
                  14
                );
                this.triggerChromaticPunch(0.014, 0.48);
                this.cameraRig.addTrauma(0.92);
              }

              if (u.timer <= 0) {
                this.clearTripleTeamUltVisual(true);
              }
            }

            // 3v3 / Co-op Boss Raid / 2v2 Living Bench Passive Morale Rage (+6/s in playing)
            if (
              this.isUnionSquadMode() &&
              this.roundTransitionTimer <= 0 &&
              !this.cinematic?.active &&
              !this.observationQte?.active &&
              !this.hakiClash.active &&
              this.p1.hp > 0 &&
              this.p2.hp > 0
            ) {
              const moraleDelta = 6 * simDt;
              for (const mate of this.p1Squad) {
                if (mate !== this.p1 && mate.hp > 0 && mate.state !== 'ko') {
                  mate.rage = Math.min(mate.maxRage, mate.rage + moraleDelta);
                  mate.haki = Math.min(mate.maxHaki, mate.haki + moraleDelta * 0.45);
                }
              }
              if (!isTraining || this.trainingDummyMode === 'cpu_spar') {
                for (const mate of this.p2Squad) {
                  if (mate !== this.p2 && mate.hp > 0 && mate.state !== 'ko') {
                    mate.rage = Math.min(mate.maxRage, mate.rage + moraleDelta);
                    mate.haki = Math.min(mate.maxHaki, mate.haki + moraleDelta * 0.45);
                  }
                }
              }
            }

            this.projectiles.update(simDt, this.resolveProjectileTarget);
            this.resolveCombatCollisions(now);
            this.updateTacticalBattlefield(simDt, now);
            this.updatePendingNavalSalvos(simDt);

            // Passive Flagship Rage Charge (+2.6 / sec) & Automatic 100% Full-Rage Naval Bombardment!
            if (
              this.roundTransitionTimer <= 0 &&
              this.p1.hp > 0 &&
              this.p2.hp > 0 &&
              !this.cinematic?.active &&
              !this.observationQte?.active &&
              !this.hakiClash.active
            ) {
              this.addShipRage('p1', 2.6 * simDt);
              if (!isTraining || this.trainingDummyMode === 'cpu_spar') {
                this.addShipRage('p2', 2.6 * simDt);
              }
              if (this.p1ShipRage >= MAX_SHIP_RAGE) {
                this.fireFlagshipCannonBarrage('p1', true);
              }
              if (
                this.p2ShipRage >= MAX_SHIP_RAGE &&
                (!isTraining || this.trainingDummyMode === 'cpu_spar') &&
                this.p1.hp > 0 &&
                this.p2.hp > 0
              ) {
                this.fireFlagshipCannonBarrage('p2', true);
              }
            }

            const sanitizeFighterVec = (f: Fighter, fallbackX: number): void => {
              if (
                !Number.isFinite(f.position.x) ||
                !Number.isFinite(f.position.y) ||
                !Number.isFinite(f.position.z) ||
                Math.abs(f.position.x) > 165 ||
                Math.abs(f.position.z) > 165
              ) {
                f.position.set(fallbackX, 0, 0);
                f.velocity.set(0, 0, 0);
              }
              if (
                !Number.isFinite(f.velocity.x) ||
                !Number.isFinite(f.velocity.y) ||
                !Number.isFinite(f.velocity.z)
              ) {
                f.velocity.set(0, 0, 0);
              }
            };
            sanitizeFighterVec(this.p1, -5);
            sanitizeFighterVec(this.p2, 5);
            if (!this.isMobaRiftMode()) {
              const highIntensity =
                this.p1.isAwakened ||
                this.p2.isAwakened ||
                this.p1.hp / Math.max(1, this.p1.maxHp) < 0.35 ||
                this.p2.hp / Math.max(1, this.p2.maxHp) < 0.35;
              this.sound.setBattleBgmIntensity(highIntensity);
            }

            this.checkRingOut(this.p1);
            this.checkRingOut(this.p2);
          }
        }

        if (this.isMobaRiftMode() && this.mobaRiftActive) {
          this.retryStep();
          for (const [uid, { fighter: f, team }] of this.mobaFighterMeta)
            this.showSteps(f, this.mobaArena?.sampleGroundY(f.position.x, f.position.z) ?? 0, team !== this.onlineLocalTeam, uid === this.mobaLocalUid, simDt);
          this.vfx.update(simDt);
          this.combatText3D?.update(
            simDt,
            this.cameraRig.camera,
            this.damageNumbersEnabled && !this.inspectionStudio
          );
          this.hitNumbers?.update(simDt, this.heroChest());
          if (this.onlineMode && this.onLocalCombatSync) {
            this.onlineSyncAcc += dt;
            this.onlineHeartbeatAcc += dt;
            const qx = quantize2(this.p1.position.x);
            const qy = quantize2(this.p1.position.y);
            const qz = quantize2(this.p1.position.z);
            const qYaw = quantize2(this.p1.facingYaw);
            const qState = this.localVisualState();
            const qForm = this.p1.formIndex;
            const qEnergy = quantize2(this.p1.skillEnergy);
            const qRage = quantize2(this.p1.rage);
            const prev = this.lastSentCombatSync;
            const discreteChanged =
              !prev || prev.state !== qState || prev.formIndex !== qForm;
            const continuousChanged =
              !prev ||
              prev.x !== qx ||
              prev.y !== qy ||
              prev.z !== qz ||
              prev.facingYaw !== qYaw ||
              Math.abs(prev.skillEnergy - qEnergy) >= 0.5 ||
              Math.abs(prev.rage - qRage) >= 0.5;

            if (
              discreteChanged ||
              (this.onlineSyncAcc >= 0.03 && continuousChanged) ||
              this.onlineHeartbeatAcc >= 0.18
            ) {
              this.emitLocalCombatSyncNow();
            }
          }
          this.cameraRig.setMobaBossNear(this.isFightingRiverBoss());
          this.cameraRig.updateMobaCamera(
            dt,
            this.p1.position,
            this.cameraRig.isMobaCameraLocked(),
            this.unionLook ?? this.mobaCameraPeekTarget
          );
          this.heroGhost?.update(this.p1.rig.root, this.p1.getRenderedWorldHeight(), dt, this.p1.hp > 0);
        } else {
          const edgeDanger = Math.max(
            THREE.MathUtils.clamp(
              (Math.hypot(this.p1.position.x, this.p1.position.z) - 15) / 7,
              0,
              1
            ),
            THREE.MathUtils.clamp(
              (Math.hypot(this.p2.position.x, this.p2.position.z) - 15) / 7,
              0,
              1
            )
          );
          const combatGear5 =
            this.p1.currentForm?.id === 'luffy_gear5' ||
            this.p2.currentForm?.id === 'luffy_gear5';
          this.arena.update(simDt, this.elapsed, edgeDanger, this.sunLight, combatGear5);
          this.rapierWorld.update(simDt);
          this.showSteps(this.p1, 0, false, true, simDt);
          this.showSteps(this.p2, 0, true, false, simDt);
          this.vfx.update(simDt);
          this.combatText3D?.update(
            simDt,
            this.cameraRig.camera,
            this.damageNumbersEnabled && !this.inspectionStudio
          );
          this.hitNumbers?.update(simDt, this.heroChest());
          // 30ms (~33Hz) quantized online combat sync with duplicate-idle suppression (180ms heartbeat)
          // and 0ms immediate send on state/form transitions!
          if (this.onlineMode && this.onLocalCombatSync) {
            this.onlineSyncAcc += dt;
            this.onlineHeartbeatAcc += dt;
            const qx = quantize2(this.p1.position.x);
            const qy = quantize2(this.p1.position.y);
            const qz = quantize2(this.p1.position.z);
            const qYaw = quantize2(this.p1.facingYaw);
            const qState = this.localVisualState();
            const qForm = this.p1.formIndex;
            const qEnergy = quantize2(this.p1.skillEnergy);
            const qRage = quantize2(this.p1.rage);
            const prev = this.lastSentCombatSync;
            const discreteChanged =
              !prev || prev.state !== qState || prev.formIndex !== qForm;
            const continuousChanged =
              !prev ||
              prev.x !== qx ||
              prev.y !== qy ||
              prev.z !== qz ||
              prev.facingYaw !== qYaw ||
              Math.abs(prev.skillEnergy - qEnergy) >= 0.5 ||
              Math.abs(prev.rage - qRage) >= 0.5;

            if (
              discreteChanged ||
              (this.onlineSyncAcc >= 0.03 && continuousChanged) ||
              this.onlineHeartbeatAcc >= 0.18
            ) {
              this.emitLocalCombatSyncNow();
            }
          }
          this.network.advanceSimulationFrame(
            this.p1.position,
            this.p2.position,
            this.p1.hp,
            this.p2.hp,
            this.p1.rage,
            this.p2.rage,
            this.stage
          );
          const liveMaxCombatH = Math.max(
            this.p1.getRenderedWorldHeight(),
            this.p2.getRenderedWorldHeight()
          );
          this.cameraRig.updateCombat(
            dt,
            this.p1.position,
            this.p2.position,
            this.hakiClash.active,
            casterFighter.position,
            victimFighter.position,
            liveMaxCombatH
          );
          this.applyColossusCameraFraming(dt, liveMaxCombatH, 'combat');
        }
      }
    } else {
      // Keep awakened familiars (Prometheus, Hera, Zeus, Dharma Halo, etc.) animated on victory/gameover screens
      this.p1?.updateFamiliars(dt, this.elapsed);
      this.p2?.updateFamiliars(dt, this.elapsed);
    }

    // Update 3D Companion Pet Follower smoothly in both Lobby Showcase & Active Combat
    if (this.activePet3D && this.p1) {
      this.activePet3D.container.visible = !this.inspectionStudio;
      if (!this.inspectionStudio) {
        const yaw = this.p1.facingYaw;
        const targetX = this.p1.position.x - Math.sin(yaw) * 0.95 - Math.cos(yaw) * 1.15;
        const targetZ = this.p1.position.z - Math.cos(yaw) * 0.95 + Math.sin(yaw) * 1.15;
        const targetY = Math.max(0, this.p1.position.y);
        const lerpAlpha = Math.min(1, dt * 8.5);
        const petPos = this.activePet3D.container.position;
        if (Math.hypot(targetX - petPos.x, targetZ - petPos.z) > 14) {
          petPos.set(targetX, targetY, targetZ);
        } else {
          petPos.x += (targetX - petPos.x) * lerpAlpha;
          petPos.z += (targetZ - petPos.z) * lerpAlpha;
          petPos.y += (targetY - petPos.y) * Math.min(1, dt * 12);
        }
        this.activePet3D.container.rotation.y = yaw;
        this.activePet3D.update(
          dt,
          this.elapsed,
          this.p1.state === 'move' ||
            this.p1.state === 'dash' ||
            (this.p1.state as string) === 'run'
        );
      }
    }

    // Update Offshore 3D Equipped Pirate Flagship wave bobbing & broadside flash in Lobby & Combat
    if (this.activeFlagship3D) {
      this.activeFlagship3D.container.visible = !this.inspectionStudio && !this.mobaRiftActive;
      if (!this.inspectionStudio && !this.mobaRiftActive) {
        this.activeFlagship3D.update(dt, this.elapsed);
      }
    }

    const stats = this.showFpsOverlay ? this.statsGl : null;
    if (!document.hidden) {
      if (stats) {
        try {
          stats.begin();
        } catch {
          // Non-fatal stats-gl guard on fallback WebGL contexts
        }
      }
      try {
        // Hidden for this draw only, so an aborted transformation can never leave the opponent invisible.
        const shotBlocker = this.transformShotBlocker();
        if (shotBlocker) shotBlocker.visible = false;
        try {
          this.renderScene(dt);
        } finally {
          if (shotBlocker) shotBlocker.visible = true;
        }
        this.updateScreenFx(dt);
      } finally {
        if (stats) {
          try {
            stats.end();
            stats.update();
          } catch {
            // Non-fatal stats-gl guard on fallback WebGL contexts
          }
        }
      }
      const frameWorkMs = Math.max(0, performance.now() - now);
      this.updatePerformanceGovernor(frameDeltaMs, frameWorkMs, dt, now);
      if (this.perfOverlayEl) this.samplePerfOverlay(frameDeltaMs, now);
    }

    // Smart HUD Throttling: 20 Hz (50ms) in combat, 30 Hz during interactive QTE, 2 Hz (500ms) in lobby/paused/gameover
    this.hudEmitAcc += dt;
    const hudInterval =
      this.phase === 'playing'
        ? this.observationQte?.active && !this.observationQte.lockedNotice
          ? 0.033
          : 0.05
        : 0.5;
      if (this.hudEmitAcc >= hudInterval) {
        this.hudEmitAcc = 0;
        this.emitHud();
      }
    } catch (err) {
      console.error('[GameEngine.tick] recovered frame error:', err);
      this.hitstopTimer = 0;
      this.slowMoTimer = 0;
    } finally {
      this.lastTickWallMs = performance.now();
      this.scheduleNextFrame();
    }
  }

  private updateLobbyIdle(dt: number): void {
    if (this.inspectionStudio) {
      if (this.studioAutoSpinPauseTimer > 0) {
        this.studioAutoSpinPauseTimer = Math.max(0, this.studioAutoSpinPauseTimer - dt);
      } else {
        this.studioYaw += 0.25 * dt;
      }
      this.vfx.update(dt);
      this.projectiles?.update(dt, this.resolveStudioProjectileTarget);
      this.p1.position.set(0, 0, 0);
      this.p1.update(dt, this.elapsed, _moveP1.set(0, 0, 0), this.p2, true, this.studioYaw);
      this.p1.position.set(0, 0, 0);
      this.p1.rig.root.position.set(0, 0, 0);
      this.p1.rig.root.rotation.y = this.studioYaw;
      this.p1.updateFamiliars(0, this.elapsed);
      if (
        this.p1.isGear5Active() &&
        (this.gear5ShowcaseEmote === 'wheel_run' ||
          (this.gear5ShowcaseEmote === 'auto' && Math.floor(this.elapsed / 3.6) % 5 === 2))
      ) {
        this.studioWheelCloudTimer -= dt;
        if (this.studioWheelCloudTimer <= 0) {
          this.studioWheelCloudTimer = 0.16;
          _scratchVecB.set(Math.sin(this.studioYaw), 0, Math.cos(this.studioYaw));
          _scratchVecA.set(
            this.p1.position.x - _scratchVecB.x * 0.55,
            0.22,
            this.p1.position.z - _scratchVecB.z * 0.55
          );
          this.vfx.spawnSteamOrNikaClouds(_scratchVecA, 2, 0xffffff, 1.5);
        }
      }
      const p1WorldH = this.p1.getRenderedWorldHeight();
      const studioBounds = this.getStudioFighterBounds(p1WorldH);
      if (this.studioGroup) {
        const span = Math.max(studioBounds.width, studioBounds.depth);
        const discScale = THREE.MathUtils.clamp(Math.max(p1WorldH / 4.2, span / 6.2), 1.0, 3.2);
        this.studioGroup.scale.set(discScale, 1, discScale);
      }
      const vw = Math.max(1, this.container.clientWidth || window.innerWidth || 1280);
      const vh = Math.max(1, this.container.clientHeight || window.innerHeight || 720);
      const camDt = this.studioSnapCameraNextFrame ? 1.0 : dt;
      this.studioSnapCameraNextFrame = false;
      this.cameraRig.updateInspectionStudio(
        camDt,
        this.p1.position,
        Math.max(1, p1WorldH / 2.95),
        vw,
        vh,
        studioBounds
      );
      return;
    }

    const lobbyGear5 =
      this.p1.currentForm.id === 'luffy_gear5' || this.p2.currentForm.id === 'luffy_gear5';
    this.arena.update(dt, this.elapsed, 0, this.sunLight, lobbyGear5);
    this.vfx.update(dt);
    this.combatText3D?.update(dt, this.cameraRig.camera, false);
    this.hitNumbers?.clear();
    this.projectiles?.update(dt, this.resolveProjectileTarget);
    this.p1.update(dt, this.elapsed, _moveP1.set(0, 0, 0), this.p2, true, 0.38);
    this.p2.update(dt, this.elapsed, _moveP2.set(0, 0, 0), this.p1, true, -0.42);
    const focusFighter = this.showcaseFocus === 1 ? this.p1 : this.p2;
    const maxLobbyH = Math.max(
      this.p1.getRenderedWorldHeight(),
      this.p2.getRenderedWorldHeight(),
      focusFighter.getRenderedWorldHeight() * 1.05
    );
    this.cameraRig.updateTitleShowcase(
      dt,
      this.elapsed,
      this.p1.position,
      this.p2.position,
      this.showcaseFocus,
      maxLobbyH
    );
    this.applyColossusCameraFraming(dt, maxLobbyH, 'lobby');
  }

  public setMatchFaction(faction: BattleFactionId): void {
    this.team1Faction = faction === 'marine' ? 'marine' : 'pirate';
    if (this.mobaBattlefield.active) {
      this.mobaBattlefield.team1Faction = this.team1Faction;
      this.mobaBattlefield.team2Faction = this.team1Faction === 'marine' ? 'pirate' : 'marine';
      this.syncArenaMobaBattlefield(this.buildMobaBattlefieldVisualSync());
    }
  }

  public getMatchFaction(): BattleFactionId {
    return this.team1Faction;
  }

  public setMobaCameraPeek(target: { x: number; z: number } | null): void {
    this.mobaCameraPeekTarget = target ? { x: target.x, z: target.z } : null;
    this.cameraRig?.setTacticalPeekTarget(this.mobaCameraPeekTarget);
    if (!this.mobaCameraPeekTarget) {
      this.cameraRig?.setMobaCameraLocked(true, this.p1?.position);
    }
    this.emitHudImmediate();
  }

  private getMobaTeamBuffMods(team: 1 | 2): {
    damageMult: number;
    skillDamageMult: number;
    armorPenPct: number;
    lifestealPct: number;
    cdrBonus: number;
    ragePerSec: number;
    speedBonus: number;
    redBurn: boolean;
  } {
    const buffs = team === 1 ? this.mobaBattlefield.team1Buffs : this.mobaBattlefield.team2Buffs;
    let damageMult = 1;
    let skillDamageMult = 1;
    let armorPenPct = 0;
    let lifestealPct = 0;
    let cdrBonus = 0;
    let ragePerSec = 0;
    let speedBonus = 0;
    let redBurn = false;
    let hasKingKong15m = false;

    for (const b of buffs) {
      if (b.remainingSec <= 0) continue;
      if (b.id === 'king_kong_15m') {
        hasKingKong15m = true;
        damageMult *= 1.45;
        armorPenPct += 25;
        cdrBonus += 0.2;
        lifestealPct += 15;
      } else if (b.id === 'sea_dragon') {
        skillDamageMult *= 1.18;
        speedBonus += 0.12;
      } else if (b.id === 'red_buff') {
        damageMult *= 1.22;
        redBurn = true;
      } else if (b.id === 'blue_buff') {
        cdrBonus += 0.25;
        ragePerSec += 28;
      }
    }
    if (!hasKingKong15m && buffs.some((b) => b.id === 'king_kong' && b.remainingSec > 0)) {
      damageMult *= 1.25;
      lifestealPct += 15;
    }

    return {
      damageMult,
      skillDamageMult,
      armorPenPct,
      lifestealPct,
      cdrBonus,
      ragePerSec,
      speedBonus,
      redBurn,
    };
  }

  private grantMobaTeamBuff(
    team: 1 | 2,
    buff: MobaActiveBuffHud
  ): void {
    const list = team === 1 ? this.mobaBattlefield.team1Buffs : this.mobaBattlefield.team2Buffs;
    const existing = list.find((b) => b.id === buff.id);
    if (existing) {
      existing.remainingSec = Math.max(existing.remainingSec, buff.remainingSec);
      existing.label = buff.label;
      existing.colorHex = buff.colorHex;
    } else {
      list.push({ ...buff });
    }
  }

  private spawnKingKongVanguard(team: 1 | 2, isSupreme: boolean): void {
    const moba = this.mobaBattlefield;
    if (!moba.active) return;
    const r = this.tacticalBattlefield.arenaRadius;
    const midWaypoints = this.getMobaLaneWaypoints(team, 'mid', r);
    const baseWp = midWaypoints[0];
    const nextWp = midWaypoints[1] ?? midWaypoints[0];
    const spawnX = baseWp.x + (team === 1 ? 3.5 : -3.5);
    const spawnZ = baseWp.z + (team === 1 ? -3.5 : 3.5);
    const yaw = Math.atan2(nextWp.x - spawnX, nextWp.z - spawnZ);
    const maxHp = isSupreme ? 6200 : 3400;
    const atk = isSupreme ? 210 : 115;

    moba.vanguardBeasts.push({
      id: moba.nextVanguardId++,
      team,
      x: spawnX,
      z: spawnZ,
      yaw,
      hp: maxHp,
      maxHp,
      atk,
      isSupreme,
      waypointIndex: 1,
      attackCooldown: 0.4,
      hitCooldownP1: 0,
      hitCooldownP2: 0,
    });
    _mobaEffectPos.set(spawnX, 1.5, spawnZ);
    this.vfx.spawnEnergyPillar(_mobaEffectPos, isSupreme ? 0xfacc15 : 0xa855f7, 3.2, 24, 0.9);
    this.vfx.spawnShockwave(_mobaEffectPos, isSupreme ? 0xfacc15 : 0xa855f7, 1.2, 9.5, 0.55);
  }

  private isTacticalTwinBaseMode(allowPreview = false): boolean {
    if (this.mode === 'training') return false;
    if (this.isRelayDuelMode()) return false;
    if (this.onlineMode === 'COOP_BOSS_RAID' || this.onlineMode === 'RANKED_3V3') return false;
    const isTeamMode =
      this.teamFormat === '3v3' ||
      this.onlineMode === 'TREASURE_RUSH_2V2';
    if (!isTeamMode) return false;
    if (allowPreview) {
      return this.phase === 'playing' || this.phase === 'paused' || this.phase === 'gameover';
    }
    return this.phase === 'playing';
  }

  private isMoba3v3Mode(allowPreview = false): boolean {
    return (
      this.isTacticalTwinBaseMode(allowPreview) &&
      this.teamFormat === '3v3'
    );
  }

  private lastSentMobaSubMode = 'boundman';

  private updateMobaRift(
    simDt: number,
    dt: number,
    nowMs: number,
    effectiveBufferNow: number
  ): void {
    if (!this.p1) return;

    this.detectMobaCastFx();

    {
      // 3D audio listener = local hero, panned along the camera's right axis.
      const e = this.cameraRig.camera.matrixWorld.elements;
      this.sound.setListener(this.p1.position.x, this.p1.position.z, e[0], e[2]);
    }

    if (this.p1.subMode !== this.lastSentMobaSubMode) {
      this.lastSentMobaSubMode = this.p1.subMode;
      this.emitMobaAction({ type: 'moba_form_style', subMode: this.p1.subMode });
    }

    // Arrow-key default 360° horizontal & vertical camera orbit; Shift+Arrows = free map pan
    const camRight =
      (this.heldKeys.has('ArrowRight') ? 1 : 0) - (this.heldKeys.has('ArrowLeft') ? 1 : 0);
    const camUp =
      (this.heldKeys.has('ArrowUp') ? 1 : 0) - (this.heldKeys.has('ArrowDown') ? 1 : 0);
    if (camRight !== 0 || camUp !== 0) {
      if (this.heldKeys.has('ShiftLeft') || this.heldKeys.has('ShiftRight')) {
        this.cameraRig.panMobaCamera(camRight, camUp, dt);
      } else {
        this.cameraRig.rotateMobaCamera(camRight * 115 * dt, -camUp * 55 * dt);
      }
    }

    // Decay transient pings
    for (let i = this.mobaPings.length - 1; i >= 0; i--) {
      this.mobaPings[i].remainingSec -= dt;
      if (this.mobaPings[i].remainingSec <= 0) {
        this.mobaPings.splice(i, 1);
      }
    }

    // Nearest alive visible enemy hero for skill facing & targeting
    let nearestEnemy: Fighter = this.p2;
    let nearestDistSq = Number.POSITIVE_INFINITY;
    for (let i = 0; i < this.mobaHeroes.length; i++) {
      const mh = this.mobaHeroes[i];
      if (mh.team === this.onlineLocalTeam || !mh.alive || mh.passive?.phased || mh.visibleToViewer === false) continue;
      const ef = this.mobaFighters.get(mh.uid);
      if (!ef) continue;
      const dx = ef.position.x - this.p1.position.x;
      const dz = ef.position.z - this.p1.position.z;
      const dSq = dx * dx + dz * dz;
      if (dSq < nearestDistSq) {
        nearestDistSq = dSq;
        nearestEnemy = ef;
      }
    }
    if (nearestEnemy && nearestEnemy !== this.p2) {
      this.p2 = nearestEnemy;
    }

    // Local hero movement (camera-relative WASD + virtual joystick + river slow)
    if (this.p1RespawnTimer > 0 || this.p1.hp <= 0 || this.p1.state === 'ko') {
      _moveP1.set(0, 0, 0);
      this.p1Buffer.clear();
    } else {
      this.p1.aimDirector = this.mobaAimDirector;
      this.p1.onTheWay = this.mobaOnTheWay;
      this.retryTouchUltimate();
      const { x: rotDx, z: rotDz } = this.readMobaMoveInput();
      if (Math.hypot(rotDx, rotDz) > 0.05) this.resolveMobaAimDir();
      const len = Math.hypot(rotDx, rotDz);
      if (len > 1) {
        _moveP1.set(rotDx / len, 0, rotDz / len);
      } else {
        _moveP1.set(rotDx, 0, rotDz);
      }
      if (isPointInRiver(this.p1.position.x, this.p1.position.z)) {
        _moveP1.multiplyScalar(1 - MOBA_MAP_CONFIG.riverSlowPct);
      }
      this.processPlayerBuffer(
        this.p1,
        nearestEnemy ?? this.p2,
        this.p1Buffer,
        _moveP1,
        effectiveBufferNow
      );
    }
    this.lastInputConsumeMs = nowMs;

    const prevMobaX = this.p1.position.x;
    const prevMobaZ = this.p1.position.z;
    this.steerUltimates(simDt);
    this.unionStage.update();
    if (this.mobaRiftActive) this.syncUnionAim();
    this.p1.update(simDt, this.elapsed, _moveP1, nearestEnemy ?? this.p2, false);
    // A non-finite / out-of-world local hero (NaN y or velocity from a physics edge case) renders as
    // "the hero vanished" and was never repaired (the reconcile ignored NaN errors). Restore it from
    // the authoritative server pose (or the last good frame) instead.
    {
      const lp = this.p1.position;
      const lv = this.p1.velocity;
      if (
        !Number.isFinite(lp.x) ||
        !Number.isFinite(lp.y) ||
        !Number.isFinite(lp.z) ||
        lp.y < -4 ||
        lp.y > 60 ||
        !Number.isFinite(lv.x) ||
        !Number.isFinite(lv.y) ||
        !Number.isFinite(lv.z)
      ) {
        const srv = this.mobaHeroByUid.get(this.mobaLocalUid);
        const rx = srv && Number.isFinite(srv.x) ? srv.x : Number.isFinite(prevMobaX) ? prevMobaX : 0;
        const rz = srv && Number.isFinite(srv.z) ? srv.z : Number.isFinite(prevMobaZ) ? prevMobaZ : 0;
        lp.set(rx, 0, rz);
        lv.set(0, 0, 0);
        this.p1.rig.root.visible = true;
      }
    }
    const clampHalf = MOBA_MAP_CONFIG.halfSize - 2;
    const clientObstacles = this.getMobaClientObstacles();
    const resolvedLocal = moveWithMobaCollision(
      prevMobaX,
      prevMobaZ,
      this.p1.position.x,
      this.p1.position.z,
      this.p1.position.y,
      MOBA_HERO_BODY_RADIUS,
      clientObstacles,
      clampHalf
    );
    let nx = resolvedLocal.x;
    let nz = resolvedLocal.z;

    const localAliveForCollision =
      this.p1RespawnTimer <= 0 && this.p1.hp > 0 && this.p1.state !== 'ko';
    if (localAliveForCollision) {
      const barrierRes = resolveEnemyLockedTowerBarriers(
        nx,
        nz,
        this.onlineLocalTeam,
        MOBA_HERO_BODY_RADIUS,
        this.mobaTowers,
        clampHalf
      );
      nx = barrierRes.x;
      nz = barrierRes.z;
      if (barrierRes.blocked && nowMs - this.lastMobaBarrierNoticeAtMs > 1800) {
        this.lastMobaBarrierNoticeAtMs = nowMs;
        const noticeGy = this.mobaArena?.sampleGroundY(nx, nz) ?? 0;
        this.spawnFloatingText(
          _mobaBarrierNoticePos.set(nx, noticeGy + 3.4, nz),
          getAppLanguage() === 'en'
            ? '🛡️ BREAK OUTER TOWERS FIRST!'
            : '🛡️ PHÁ TRỤ PHỤ TRƯỚC KHI VÀO TRỤ CHÍNH!',
          '#facc15'
        );
      }

      // Client-side solid unit pushout (Hero<->Hero, Hero<->Monster) so characters never clip through
      for (let i = 0; i < this.mobaHeroes.length; i++) {
        const mh = this.mobaHeroes[i];
        if (mh.uid === this.mobaLocalUid || !mh.alive) continue;
        const entry = this.mobaFighterMeta.get(mh.uid);
        if (entry && !entry.fighter.rig.root.visible) continue;
        const minR = MOBA_HERO_BODY_RADIUS * 2;
        const dx = nx - mh.x;
        const dz = nz - mh.z;
        if (Math.abs(dx) >= minR || Math.abs(dz) >= minR) continue;
        const dSq = dx * dx + dz * dz;
        if (dSq >= minR * minR) continue;
        const d = Math.sqrt(dSq);
        const ux = d > 1e-4 ? dx / d : 1;
        const uz = d > 1e-4 ? dz / d : 0;
        nx = mh.x + ux * minR;
        nz = mh.z + uz * minR;
      }
      for (let i = 0; i < this.mobaMonsters.length; i++) {
        const mon = this.mobaMonsters[i];
        if (!mon.alive) continue;
        const minR = MOBA_HERO_BODY_RADIUS + getMobaMonsterCollisionRadius(mon.kind);
        const dx = nx - mon.x;
        const dz = nz - mon.z;
        if (Math.abs(dx) >= minR || Math.abs(dz) >= minR) continue;
        const dSq = dx * dx + dz * dz;
        if (dSq >= minR * minR) continue;
        const d = Math.sqrt(dSq);
        const ux = d > 1e-4 ? dx / d : 1;
        const uz = d > 1e-4 ? dz / d : 0;
        nx = mon.x + ux * minR;
        nz = mon.z + uz * minR;
      }

      const finalWallClamp = resolveMobaCircleObstacles(
        nx,
        nz,
        this.p1.position.y,
        MOBA_HERO_BODY_RADIUS,
        clientObstacles,
        clampHalf
      );
      const finalBarrier = resolveEnemyLockedTowerBarriers(
        finalWallClamp.x,
        finalWallClamp.z,
        this.onlineLocalTeam,
        MOBA_HERO_BODY_RADIUS,
        this.mobaTowers,
        clampHalf
      );
      nx = finalBarrier.x;
      nz = finalBarrier.z;
    }

    this.p1.position.x = nx;
    this.p1.position.z = nz;
    const localGy = this.mobaArena?.sampleGroundY(this.p1.position.x, this.p1.position.z) ?? 0;
    this.p1.rig.root.position.set(
      this.p1.position.x,
      localGy + this.p1.position.y,
      this.p1.position.z
    );
    const movedDx = this.p1.position.x - prevMobaX;
    const movedDz = this.p1.position.z - prevMobaZ;
    // The hidden camera must not turn on meanwhile, or it comes back at another angle.
    if (!this.aimOwner && !this.aimView.following) this.cameraRig.updateMobaFollowHeading(
      simDt,
      movedDx,
      movedDz,
      localAliveForCollision && Math.hypot(movedDx, movedDz) > 0.015
    );

    // Local 5v5 vs Bot Grand Line Rift Demo Simulation step (fixed 20Hz accumulator for smooth FPS)
    if (this.localMobaDemoSim) {
      const sim = this.localMobaDemoSim;
      const wallNowMs = Date.now();
      const demoSyncState = this.p1.activeAttack?.targeted ? 'idle' : this.p1.activeAttack?.skillSlot
        ? `skill_${this.p1.activeAttack.skillSlot}`
        : this.p1.state;
      this.localMobaDemoSimAcc = Math.min(0.15, this.localMobaDemoSimAcc + simDt);
      let simSteps = 0;
      while (this.localMobaDemoSimAcc >= 0.05 && simSteps < 2) {
        this.localMobaDemoSimAcc -= 0.05;
        simSteps += 1;
        sim.validateHeroMove(
          this.mobaLocalUid,
          this.p1.position.x,
          this.p1.position.y,
          this.p1.position.z,
          this.p1.facingYaw,
          demoSyncState,
          this.p1.formIndex,
          wallNowMs
        );
        driveMobaBots(sim, this.localMobaDemoBotUids, 0.05, wallNowMs);
        sim.tick(0.05, wallNowMs);
      }
      if (simSteps > 0) {
        this.readLocalMobaFeed(sim);
        const demoEvents = sim.drainEvents();
        for (let i = 0; i < demoEvents.length; i++) {
          this.applyMobaEvent({ type: 'moba_event', event: demoEvents[i] });
          this.localTeamChat?.event(demoEvents[i]);
        }
        this.localTeamChat?.update(wallNowMs);
        this.localMobaDemoSnapCount += 1;
        const forceFull = this.localMobaDemoSnapCount % 10 === 1;
        const snap = sim.buildTeamSnapshot(this.onlineLocalTeam, forceFull, wallNowMs);
        sim.clearRemovedMinionBuffer();
        this.applyMobaSnapshot(snap, this.mobaLocalUid);
      }
      if (sim.winningTeam !== null && this.roundTransitionTimer <= 0 && this.phase === 'playing') {
        const localWon = sim.winningTeam === this.onlineLocalTeam;
        this.winnerSlot = localWon ? 1 : 2;
        this.showBanner(
          localWon ? 'CHIẾN THẮNG GRAND LINE RIFT!' : 'NHÀ CHÍNH ĐÃ SỤP ĐỔ!',
          localWon ? 'ĐỘI BẠN ĐÃ PHÁ HỦY NHÀ CHÍNH ĐỊCH!' : 'CHIẾN THẮNG THUỘC VỀ ĐỐI THỦ',
          localWon ? '#22c55e' : '#ef4444'
        );
        this.roundTransitionTimer = 2.5;
      }
    }

    const frameWallMs = performance.now();
    const sampleTime = mobaNet.renderTimeMs(frameWallMs);
    // Update all MOBA fighters (remote 100ms interpolation, bush opacity, Fog of War visibility, overhead bars)
    this.mobaHeroPositionsBuf.length = 0;
    this.mobaAllyStealthBuf.length = 0;
    this.mobaPoseFrame++;
    for (const [uid, entry] of this.mobaFighterMeta.entries()) {
      const f = entry.fighter;
      const isLocal = uid === this.mobaLocalUid;
      const mh = this.mobaHeroByUid.get(uid);

      if (!isLocal) {
        // Adaptive interpolation: sample the snapshot history at renderTime = now - ~1.5 x interval
        let ix: number;
        let iz: number;
        let iyaw: number;
        let remoteVelX = 0;
        let remoteVelZ = 0;
        if (entry.track.count > 0 && entry.track.sample(sampleTime, frameWallMs, _mobaTrackPose)) {
          ix = _mobaTrackPose.x;
          iz = _mobaTrackPose.z;
          iyaw = _mobaTrackPose.yaw;
          if (simDt > 1e-4 && f.rig.root.visible) {
            remoteVelX = (ix - f.position.x) / simDt;
            remoteVelZ = (iz - f.position.z) / simDt;
            if (remoteVelX * remoteVelX + remoteVelZ * remoteVelZ > 1600) {
              remoteVelX = 0; // teleport / respawn frame: not a run
              remoteVelZ = 0;
            }
          }
        } else {
          entry.interpTimer = Math.min(0.1, entry.interpTimer + simDt);
          const alpha = entry.interpTimer / 0.1;
          ix = THREE.MathUtils.lerp(entry.prevPos.x, entry.targetPos.x, alpha);
          iz = THREE.MathUtils.lerp(entry.prevPos.z, entry.targetPos.z, alpha);
          iyaw = entry.prevYaw + wrapAngleDelta(entry.targetYaw - entry.prevYaw) * alpha;
          remoteVelX = (entry.targetPos.x - entry.prevPos.x) / 0.1;
          remoteVelZ = (entry.targetPos.z - entry.prevPos.z) / 0.1;
        }

        // Keep transforms at display rate. Only throttle distant locomotion poses.
        const dx = ix - this.p1.position.x;
        const dz = iz - this.p1.position.z;
        const far = dx * dx + dz * dz > 55 * 55;
        const poseDt = simDt + (entry.poseElapsed ?? 0);
        const offView = entry.inView === false;
        // In heavy fights other heroes are posed on every second frame, half of them on each. They still move
        // at display rate.
        const restFrame = this.mobaRestPoses && poseDt < 1 / 45 && ((this.mobaPoseFrame + entry.poseTurn) & 1) === 1;
        const deferPose = !f.inToss && (restFrame || ((far || offView) && (f.state === 'idle' || f.state === 'move') &&
          !f.activeAttack && poseDt < (offView ? 1 / 10 : 1 / 24)));
        entry.poseElapsed = f.rig.root.visible && deferPose ? poseDt : 0;
        if (f.rig.root.visible && !deferPose) {
          const remoteSpeed = Math.hypot(remoteVelX, remoteVelZ);
          const isMoving =
            remoteSpeed > 0.6 &&
            mh?.alive !== false &&
            f.state !== 'attack' &&
            f.state !== 'skill' &&
            f.state !== 'ultimate' &&
            f.state !== 'ko';
          if (isMoving) {
            _mobaRemoteMoveDir.set(remoteVelX / remoteSpeed, 0, remoteVelZ / remoteSpeed);
            f.velocity.set(remoteVelX, 0, remoteVelZ);
            this.sound.withEmitter(f.position.x, f.position.z, () =>
              f.update(poseDt, this.elapsed, _mobaRemoteMoveDir, this.p1, false)
            );
          } else {
            this.sound.withEmitter(f.position.x, f.position.z, () =>
              f.update(poseDt, this.elapsed, _zeroMove.set(0, 0, 0), this.p1, false)
            );
          }
        }
        // A thrown hero flies on its own clock; the server's height only fills in for everything else.
        const targetRemoteY = entry.airMs ? 0 : Math.max(0, mh?.y ?? 0);
        const iy = f.inToss ? f.position.y : THREE.MathUtils.lerp(f.position.y, targetRemoteY, Math.min(1, simDt * 18));
        f.position.set(ix, iy, iz);
        if (!f.activeAttack) {
          f.facingYaw = iyaw;
          f.rig.root.rotation.y = iyaw;
        } else {
          f.rig.root.rotation.y = f.facingYaw;
        }
        const gy = this.mobaArena?.sampleGroundY(ix, iz) ?? 0;
        f.rig.root.position.set(ix, gy + f.position.y, iz);
      }

      const showHero = f.rig.root.visible && mh?.alive !== false;
      if (showHero && mh?.recalling) {
        // Persistent themed channel; ticked every frame, it times out by itself when recall stops.
        const channelSec = Math.max(1, MOBA_MAP_CONFIG.economy.recallChannelSec);
        const progress = 1 - THREE.MathUtils.clamp((mh.recallRemainingSec ?? channelSec) / channelSec, 0, 1);
        if (!this.mobaRecallFxNextAtMs.has(uid)) this.mobaRecallFxNextAtMs.set(uid, performance.now());
        this.vfx.tickMobaRecall(
          uid,
          f.rig.root.position,
          f.spec.id,
          f.formIndex,
          progress,
          !isLocal && entry.team !== this.onlineLocalTeam,
          f.getFormSyncProfile()
        );
      } else {
        this.mobaRecallFxNextAtMs.delete(uid);
      }
      let hasBlueBuff = false;
      let hasRedBuff = false;
      if (showHero && mh?.buffs && mh.buffs.length > 0) {
        for (let bIdx = 0; bIdx < mh.buffs.length; bIdx++) {
          const b = mh.buffs[bIdx];
          if (b.remainingSec <= 0) continue;
          if (b.id === 'blue_buff') hasBlueBuff = true;
          else if (b.id === 'red_buff') hasRedBuff = true;
        }
      }
      entry.blueBuffGroup.visible = hasBlueBuff;
      entry.redBuffGroup.visible = hasRedBuff;
      if (hasBlueBuff) {
        entry.blueBuffGroup.rotation.y += simDt * 2.2;
        entry.blueBuffGroup.position.y = 0.35 + Math.sin(this.elapsed * 3.5) * 0.08;
        if (isLocal && simDt > 0 && f.hp > 0 && f.state !== 'ko') {
          f.addRage(26 * simDt);
        }
      }
      if (hasRedBuff) {
        entry.redBuffGroup.rotation.y -= simDt * 2.6;
        entry.redBuffGroup.position.y = 0.42 + Math.cos(this.elapsed * 3.8) * 0.08;
      }

      const gy = isLocal ? localGy : this.mobaArena?.sampleGroundY(f.position.x, f.position.z) ?? 0;
      entry.hpBarSprite.position.set(
        f.position.x,
        gy + f.position.y + f.getRenderedWorldHeight() + 0.9 + f.stunBarOffset,
        f.position.z
      );

      const isAlly = entry.team === this.onlineLocalTeam;
      if (f.rig.root.visible && mh?.alive !== false) {
        const instantLocalBush = isLocal
          ? resolveBushIdAtPoint(f.position.x, f.position.z, f.position.y)
          : null;
        const inBushNow = isLocal ? Boolean(instantLocalBush) : Boolean(mh?.inBush);
        const isRevealed = Boolean(mh?.revealedInBush && mh?.inBush);
        if (isLocal) {
          this.mobaArena?.setLocalStealthBush(
            instantLocalBush,
            Boolean(instantLocalBush && isRevealed)
          );
        }
        if (isAlly) {
          this.mobaAllyStealthBuf.push({
            uid: entry.uid,
            x: f.position.x,
            y: gy + f.position.y,
            z: f.position.z,
            headOffsetY: f.getRenderedWorldHeight() + 0.65,
            inBush: inBushNow,
            revealed: isRevealed,
          });
        }
        if (f.stealthTimer <= 0) {
          if (isAlly && inBushNow) {
            f.setStealthOpacity(isRevealed ? 0.76 : 0.32, isRevealed ? 0xfbbf24 : 0x6ee7b7);
            (entry.hpBarSprite.material as THREE.SpriteMaterial).opacity = isRevealed ? 0.92 : 0.58;
          } else {
            f.setStealthOpacity(1.0);
            (entry.hpBarSprite.material as THREE.SpriteMaterial).opacity = 1.0;
          }
        }
        if (isAlly || mh?.visibleToViewer !== false) {
          this.mobaHeroPositionsBuf.push({ x: f.position.x, z: f.position.z });
        }
        if (isPointInRiver(f.position.x, f.position.z)) {
          entry.riverStepTimer -= simDt;
          if (entry.riverStepTimer <= 0 && (f.state === 'move' || f.state === 'dash')) {
            entry.riverStepTimer = 0.28;
            this.vfx.spawnRiverRipple(_mobaFxPos.set(f.position.x, 0.1, f.position.z));
          }
        }
      }
    }

    // Update projectiles & authoritative hit emission
    // Homing shots and beams may only track an enemy that is in front of the last cast.
    const homing = (nearestEnemy ?? this.p2).position;
    const homingOk = isInMobaCone(
      this.p1.castAimOrigin.x,
      this.p1.castAimOrigin.z,
      Math.sin(this.p1.castAimYaw),
      Math.cos(this.p1.castAimYaw),
      homing.x,
      homing.z,
      MOBA_AIM_ASSIST_HALF_ANGLE
    );
    this.projectiles.update(simDt, (ownerSlot) =>
      ownerSlot === 1 ? (homingOk ? homing : this.p1.castAimPos) : this.p1.position
    );
    this.resolveMobaRiftCombat();
    this.chains.update(simDt, this.p1);

    // Update 3D Rift arena, stealth visuals, towers, units, and Fog of War
    const localWorldPos = {
      x: this.p1.position.x,
      y: localGy + this.p1.position.y,
      z: this.p1.position.z,
    };
    this.mobaArena?.update(
      simDt,
      this.elapsed,
      this.mobaHeroPositionsBuf,
      this.cameraRig.camera,
      localWorldPos
    );
    this.mobaStealthVisuals?.update(simDt, this.mobaAllyStealthBuf);
    this.mobaStructures?.syncTowers(
      this.mobaTowers,
      this.onlineLocalTeam,
      simDt,
      this.elapsed,
      (from, to, team) => this.vfx.spawnMobaTowerShot(from, to, team),
      // Fallback only: the tower_destroyed event carries the hero tint/nexus flag and normally lands first;
      // the burst dedupe drops this late copy when it does.
      (pos) => {
        const at = pos.clone();
        window.setTimeout(() => this.vfx?.spawnMobaTowerDestroyBurst(at), 450);
      },
      this.cameraRig.camera.position,
      localWorldPos
    );
    this.mobaUnits?.setViewCamera(this.cameraRig.camera);
    const around = this.minionWorld;
    around.localTeam = this.onlineLocalTeam;
    around.x = this.p1.position.x;
    around.z = this.p1.position.z;
    around.heroes = this.mobaHeroes;
    around.towers = this.mobaTowers;
    this.mobaUnits?.syncState(
      this.mobaMinions,
      this.mobaMonsters,
      this.cameraRig.camera.position,
      simDt,
      this.elapsed,
      (pos, yaw, kind) => {
        const isRed = kind === 'red_buff';
        const isBlue = kind === 'blue_buff';
        const isEpic = kind === 'kraken' || kind === 'sea_king';
        const fxColor = isRed
          ? 0xf97316
          : isBlue
            ? 0x38bdf8
            : kind === 'kraken'
              ? 0xfb7185
              : kind === 'sea_king'
                ? 0x2dd4bf
                : 0xfde047;
        this.vfx.spawnSlashArc3D(pos, yaw, fxColor, isEpic ? 2.1 : isRed || isBlue ? 1.45 : 1.05);
        this.vfx.spawnShockwave(
          pos,
          fxColor,
          isEpic ? 1.4 : 0.75,
          isEpic ? 5.8 : isRed || isBlue ? 3.8 : 2.5,
          isEpic ? 0.34 : 0.24
        );
      },
      around
    );
    this.mobaFog?.update(
      simDt,
      this.onlineLocalTeam,
      this.mobaHeroes,
      this.mobaMinions,
      this.mobaTowers
    );

    // Follow local hero with directional shadow camera so shadows stay crisp across 240x240 Rift
    if (this.sunLight) {
      this.sunLight.position.set(
        this.p1.position.x + 28,
        36,
        this.p1.position.z + 18
      );
      this.sunLight.target.position.set(this.p1.position.x, 0, this.p1.position.z);
      this.sunLight.target.updateMatrixWorld();
    }
  }

  private getMobaClientObstacles(): readonly MobaSolidObstacle[] {
    const propObs = this.mobaArena
      ? this.mobaArena.getSolidPropObstacles()
      : buildDefaultMobaStaticPropObstacles();
    let key = `${this.mobaTowers.length}|${propObs.length}|`;
    for (let i = 0; i < this.mobaTowers.length; i++) {
      key += this.mobaTowers[i].alive ? '1' : '0';
    }
    if (key !== this.mobaClientObstaclesKey || this.mobaClientObstacles.length === 0) {
      this.mobaClientObstaclesKey = key;
      this.mobaClientObstacles = buildMobaObstacles(
        this.mobaTowers,
        MOBA_WALL_SPECS,
        propObs
      );
    }
    return this.mobaClientObstacles;
  }

  private findNearestMobaTarget(
    x: number,
    z: number,
    maxRange: number,
    canHit: (tx: number, tz: number, radius: number) => boolean,
    heroReach=0
  ): {
    targetKind: 'hero' | 'minion' | 'tower' | 'monster';
    targetId: string;
    tx: number;
    tz: number;
    dist: number;
  } | null {
    let best: {
      targetKind: 'hero' | 'minion' | 'tower' | 'monster';
      targetId: string;
      tx: number;
      tz: number;
      dist: number;
    } | null = null;
    let bestDist = maxRange+heroReach;

    for (let i = 0; i < this.mobaHeroes.length; i++) {
      const h = this.mobaHeroes[i];
      if (h.team === this.onlineLocalTeam || !h.alive || h.passive?.phased || h.visibleToViewer === false) continue;
      const d = Math.hypot(h.x - x, h.z - z);
      if (d <= bestDist && canHit(h.x, h.z, 0)) {
        bestDist = d;
        best = { targetKind: 'hero', targetId: h.uid, tx: h.x, tz: h.z, dist: d };
      }
    }

    if(heroReach && best)return best;
    bestDist=Math.min(bestDist,maxRange);
    for (let i = 0; i < this.mobaMinions.length; i++) {
      const m = this.mobaMinions[i];
      if (m.team === this.onlineLocalTeam || m.hp <= 0) continue;
      const d = Math.hypot(m.x - x, m.z - z);
      if (d <= bestDist && canHit(m.x, m.z, 0)) {
        bestDist = d;
        best = { targetKind: 'minion', targetId: String(m.id), tx: m.x, tz: m.z, dist: d };
      }
    }

    for (let i = 0; i < this.mobaTowers.length; i++) {
      const t = this.mobaTowers[i];
      if (t.team === this.onlineLocalTeam || !t.alive || !t.vulnerable) continue;
      const d = Math.max(0, Math.hypot(t.x - x, t.z - z) - 2.2);
      if (d <= bestDist && canHit(t.x, t.z, 2.2)) {
        bestDist = d;
        best = { targetKind: 'tower', targetId: t.id, tx: t.x, tz: t.z, dist: d };
      }
    }

    for (let i = 0; i < this.mobaMonsters.length; i++) {
      const mo = this.mobaMonsters[i];
      if (!mo.alive) continue;
      const d = Math.max(0, Math.hypot(mo.x - x, mo.z - z) - 1.4);
      if (d <= bestDist && canHit(mo.x, mo.z, 1.4)) {
        bestDist = d;
        best = { targetKind: 'monster', targetId: mo.id, tx: mo.x, tz: mo.z, dist: d };
      }
    }

    return best;
  }

  private findMobaTargetsInArea(
    x: number,
    z: number,
    maxRange: number,
    maxCount: number,
    canHit: (tx: number, tz: number, radius: number) => boolean
  ): Array<{
    targetKind: 'hero' | 'minion' | 'tower' | 'monster';
    targetId: string;
    tx: number;
    tz: number;
    dist: number;
  }> {
    if (maxCount <= 1) {
      const single = this.findNearestMobaTarget(x, z, maxRange, canHit);
      return single ? [single] : [];
    }

    const candidates: Array<{
      targetKind: 'hero' | 'minion' | 'tower' | 'monster';
      targetId: string;
      tx: number;
      tz: number;
      dist: number;
      sortDist: number;
    }> = [];

    for (let i = 0; i < this.mobaHeroes.length; i++) {
      const h = this.mobaHeroes[i];
      if (h.team === this.onlineLocalTeam || !h.alive || h.passive?.phased || h.visibleToViewer === false) continue;
      const d = Math.hypot(h.x - x, h.z - z);
      if (d <= maxRange && canHit(h.x, h.z, 0.8)) {
        candidates.push({
          targetKind: 'hero',
          targetId: h.uid,
          tx: h.x,
          tz: h.z,
          dist: d,
          sortDist: Math.max(0, d - 1.25),
        });
      }
    }

    for (let i = 0; i < this.mobaMinions.length; i++) {
      const m = this.mobaMinions[i];
      if (m.team === this.onlineLocalTeam || m.hp <= 0) continue;
      const d = Math.hypot(m.x - x, m.z - z);
      if (d <= maxRange && canHit(m.x, m.z, 0.55)) {
        candidates.push({
          targetKind: 'minion',
          targetId: String(m.id),
          tx: m.x,
          tz: m.z,
          dist: d,
          sortDist: d,
        });
      }
    }

    for (let i = 0; i < this.mobaMonsters.length; i++) {
      const mo = this.mobaMonsters[i];
      if (!mo.alive) continue;
      const radius = mo.kind === 'kraken' || mo.kind === 'sea_king' ? 1.8 : 1.4;
      const d = Math.max(0, Math.hypot(mo.x - x, mo.z - z) - radius);
      if (d <= maxRange && canHit(mo.x, mo.z, radius)) {
        candidates.push({
          targetKind: 'monster',
          targetId: mo.id,
          tx: mo.x,
          tz: mo.z,
          dist: d,
          sortDist: d,
        });
      }
    }

    if (candidates.length > 0) {
      candidates.sort((a, b) => a.sortDist - b.sortDist);
      return candidates.slice(0, maxCount).map(({ sortDist: _unused, ...rest }) => rest);
    }

    const fallbackTower = this.findNearestMobaTarget(x, z, maxRange, canHit);
    return fallbackTower ? [fallbackTower] : [];
  }

  private maybeWarnMobaTowerBackdoorShield(towerId: string): void {
    if (!this.p1) return;
    const tower = this.mobaTowers.find((t) => t.id === towerId);
    if (!tower || !tower.alive || !tower.vulnerable || tower.hasAttackingMinionInRange) return;
    const nowMs = performance.now();
    if (nowMs - this.mobaLastTowerShieldWarnAtMs >= 1200) {
      this.mobaLastTowerShieldWarnAtMs = nowMs;
      this.spawnFloatingText(this.p1.position, '🛡️ CẦN LÍNH VÀO VÒNG TRỤ!', '#facc15', 1.1);
    }
  }

  private resolveMobaRiftCombat(): void {
    if (!this.p1 || this.p1.hp <= 0 || this.p1.state === 'ko') return;

    const atk = this.p1.activeAttack, chained = atk?.follow?.step !== undefined;
    if (atk?.skillSpec?.type === 'black_mamba_sky_rain' && atk.remoteImpactPos && atk.hitsRemaining && atk.elapsed >= atk.startupSec) {
      const { x, z } = atk.remoteImpactPos;
      this.emitMobaAction({ type: 'moba_sky_rain', x, z, light: !!atk.energyLinkId });
      atk.hitsRemaining = 0;
    }
    if (atk?.breath && atk.hitsRemaining && atk.elapsed >= atk.startupSec) {
      // No client target lookup: enemy positions beyond vision are deliberately absent.
      const slot = breathSlot(this.p1.spec.id, this.p1.formIndex, atk.skillSlot);
      if (slot) this.emitMobaAction({ type: 'moba_breath', slot: atk.energyLinkId ? `link_${slot}` : slot, yaw: atk.breath.yaw });
      atk.hitsRemaining = 0;
    }
    if (atk && chained && atk.hitsRemaining > 0 && atk.elapsed >= atk.nextHitTime) this.strikeChain(atk, atk.follow!);
    if (
      atk &&
      !chained &&
      atk.hitsRemaining > 0 &&
      atk.elapsed >= atk.startupSec &&
      atk.elapsed <= atk.startupSec + atk.activeSec &&
      atk.elapsed >= atk.nextHitTime
    ) {
      const fu = atk.follow;
      const hitRange = fu ? followSearchRange(fu.spec) : Math.max(4.5, atk.range + 1.5, atk.lane ?? 0) + (atk.isSkill ? SKILL_BODY : 0), strikeFan = Math.max(4.5, atk.range + 1.5);
      const originX = fu ? (followAtPoint(fu.spec.kind) ? fu.impactX : fu.spec.kind === 'dash' ? fu.fromX : this.p1.position.x) : atk.remoteImpactPos ? atk.remoteImpactPos.x : this.p1.position.x;
      const originZ = fu ? (followAtPoint(fu.spec.kind) ? fu.impactZ : fu.spec.kind === 'dash' ? fu.fromZ : this.p1.position.z) : atk.remoteImpactPos ? atk.remoteImpactPos.z : this.p1.position.z;
      const castX = this.p1.castAimOrigin.x;
      const castZ = this.p1.castAimOrigin.z;
      const castDirX = Math.sin(this.p1.castAimYaw);
      const castDirZ = Math.cos(this.p1.castAimYaw);
      const resolvedSlot = fu ? followSlot(fu.band) :
        atk.energyLinkId ?? atk.skillSlot ??
        (atk.comboMoveId === 'haki_charged_unblockable'
          ? 'charged_guard_break'
          : atk.isUltimate
            ? 'O_ult'
            : atk.isSkill
              ? 'W_U'
              : atk.knockback >= 14 ||
                  atk.launchY >= 8 ||
                  atk.comboMoveId === 'light_4_finisher' ||
                  atk.comboMoveId === 'light_6_apex' ||
                  atk.comboMoveId === 'light_7_gatling' ||
                  atk.comboMoveId === 'combo_jju_burst'
                ? 'combo_finisher'
                : undefined);
      const isAoeStrike = Boolean(fu || atk.isSkill || atk.isUltimate || atk.remoteImpactPos);
      const maxTargets = fu ? (fu.spec.kind === 'chain' ? 3 : FOLLOW_MAX_TARGETS) : isAoeStrike ? 5 : resolvedSlot === 'combo_finisher' ? 2 : 1;
      const allowFullCircle = Boolean(atk.isUltimate || atk.remoteImpactPos);
      const empowered = !resolvedSlot && this.p1.flowerReach
        ? this.findNearestMobaTarget(originX,originZ,hitRange,(tx,tz,r)=>canMobaStrikeHit(castX,castZ,castDirX,castDirZ,tx,tz,r),this.p1.flowerReach)
        : null;
      const p1Pos = this.p1.position;
      // Something flung far strikes all along its way, and everybody round the place where it bursts.
      const flung = !fu && atk.lane && atk.remoteImpactPos, burst = Math.max(4.5, atk.range + 1.5);
      const hitTargets = empowered ? [empowered] : this.findMobaTargetsInArea(
        flung ? p1Pos.x : originX,
        flung ? p1Pos.z : originZ,
        // Some leap back while they strike: the blow still goes as far as from where it was aimed.
        flung ? atk.lane! + burst : hitRange + (atk.lane ? Math.min(6, Math.hypot(p1Pos.x - castX, p1Pos.z - castZ)) : 0),
        maxTargets,
        atk.contact?.blades
          ? (tx, tz, radius) => bladeTouches(atk.contact?.blades, tx, tz, radius)
          : fu
          ? (tx, tz, radius) => followHitTest(fu.spec, fu.spec.kind === 'dash' ? { x: fu.fromX, z: fu.fromZ } : { x: p1Pos.x, z: p1Pos.z }, { x: fu.dirX, z: fu.dirZ },
              { x: fu.impactX, z: fu.impactZ }, { x: tx, z: tz }, radius)
          : (tx, tz, radius) =>
              flung ? Math.hypot(tx - originX, tz - originZ) <= burst + radius || skillStrikes(p1Pos.x, p1Pos.z, castDirX, castDirZ, tx, tz, radius, 0, atk.lane) :
              allowFullCircle || (atk.lane ? skillStrikes(p1Pos.x, p1Pos.z, castDirX, castDirZ, tx, tz, radius, strikeFan, atk.lane) || skillStrikes(castX, castZ, castDirX, castDirZ, tx, tz, radius, strikeFan, atk.lane)
                : canMobaStrikeHit(castX, castZ, castDirX, castDirZ, tx, tz, radius))
      );
      if (hitTargets.length > 0) {
        if(atk.mouseRoute)atk.hitsRemaining=Math.min(atk.hitsRemaining,
          Math.max(1,(atk.totalHits??1)-Math.floor((atk.elapsed-atk.startupSec)/atk.hitInterval)));
        atk.hitsRemaining -= 1;
        atk.nextHitTime = atk.mouseRoute?atk.startupSec+((atk.totalHits??1)-atk.hitsRemaining)*atk.hitInterval:
          atk.elapsed + Math.max(0.08, atk.hitInterval);
        if (!atk.didHitEnemy && !fu && !atk.isUltimate) {
          const slot = atk.skillSlot ?? atk.energyLinkId;
          if (skillBand(slot) && hitTargets.some((t) => t.targetKind !== 'tower')) this.p1.armFollowUp(slot, 'hit');
        }
        atk.didHitEnemy = true;
        this.p1.rage = Math.min(300, this.p1.rage + (atk.hitstopKey === 'light' ? 14 : 22));
        this.p1.skillEnergy = Math.min(this.p1.maxSkillEnergy, this.p1.skillEnergy + 10);
        const dmg = Math.max(20, Math.round(atk.damage));
        for (let hi = 0; hi < hitTargets.length; hi++) {
          const hitTarget = hitTargets[hi];
          if (hitTarget.targetKind === 'tower') {
            this.maybeWarnMobaTowerBackdoorShield(hitTarget.targetId);
          }
          this.emitMobaAction({
            type: 'moba_attack_entity',
            targetKind: hitTarget.targetKind,
            targetId: hitTarget.targetId,
            damage: dmg,
            moveName: atk.label || 'Strike',
            ...(resolvedSlot ? { skillSlot: resolvedSlot } : {}),
          });
          if(empowered && hitTarget.targetKind==='hero')this.p1.showDropStrike(_mobaEnemyTargetVec.set(hitTarget.tx,0,hitTarget.tz));
          if (fu?.spec.kind === 'chain') {
            const prev = hi === 0 ? null : hitTargets[hi - 1];
            _mobaFxPos.set(prev ? prev.tx : p1Pos.x, 1.3, prev ? prev.tz : p1Pos.z);
            this.vfx.spawnSimplexLightningBolt(_mobaFxPos, _mobaEnemyTargetVec.set(hitTarget.tx, 1.3, hitTarget.tz),
              { colorHex: fu.spec.color, width: 0.3, displacement: 0.45, duration: 0.28, branches: 1 });
          }
          _mobaEnemyTargetVec.set(hitTarget.tx, 1.4, hitTarget.tz);
          const hitMonsterKind =
            hitTarget.targetKind === 'monster'
              ? this.mobaMonsters.find((m) => m.id === hitTarget.targetId)?.kind
              : undefined;
          this.triggerMobaSakugaHitFx({
            attacker: this.p1,
            hitPos: _mobaEnemyTargetVec,
            yaw: Math.atan2(hitTarget.tx - this.p1.position.x, hitTarget.tz - this.p1.position.z),
            damage: dmg,
            tier: atk.isUltimate
              ? 'ultimate'
              : atk.isSkill
                ? 'skill'
                : atk.hitstopKey === 'light'
                  ? 'light'
                  : 'heavy',
            targetKind: hitTarget.targetKind,
            isEpicMonster: hitMonsterKind === 'kraken' || hitMonsterKind === 'sea_king',
            defenderFighter:
              hitTarget.targetKind === 'hero'
                ? (this.mobaFighterMeta.get(hitTarget.targetId)?.fighter ?? null)
                : null,
            steadyCamera: atk.steadyCamera,
            skillType: `${(atk as { motionStyle?: string }).motionStyle ?? ''} ${atk.label ?? ''}`,
            hakiLightning: Boolean(atk.hakiLightning),
            isLocalAttacker: true,
            playAudio: hi === 0,
          });
        }
      }
    }

    // Also resolve local player beams/projectiles against MOBA heroes, minions, vulnerable towers & jungle monsters
    // and visually detonate non-beam remote hero projectiles cleanly.
    for (let i = this.projectiles.projectiles.length - 1; i >= 0; i--) {
      const p = this.projectiles.projectiles[i];
      if (p.isSustainedBeam) {
        if (p.ownerSlot === 1 && p.kind === 'bolo_breath_beam') {
          const standH = this.p1.getRenderedWorldHeight();
          const jawY = this.p1.position.y + Math.min(6.2, standH * 0.65);
          const fwdX = Math.sin(this.p1.facingYaw);
          const fwdZ = Math.cos(this.p1.facingYaw);
          _mobaFxPos.set(this.p1.position.x + fwdX * 2.8, jawY, this.p1.position.z + fwdZ * 2.8);
          this.projectiles.updateBeamAnchor(p, _mobaFxPos);
        }
        if (p.ownerSlot !== 1 || p.visualOnly) continue;
        if (p.beamTickCooldown > 0) continue;
        const beamTargets = this.findMobaTargetsInArea(
          p.beamOrigin.x + p.beamDirection.x * (p.beamCurrentLength * 0.5),
          p.beamOrigin.z + p.beamDirection.z * (p.beamCurrentLength * 0.5),
          p.beamCurrentLength * 0.55 + Math.max(4.5, p.beamRadius + 2.5),
          p.isUltimateProjectile ? 12 : 5,
          () => true
        );
        let beamHitCount = 0;
        for (let bi = 0; bi < beamTargets.length; bi++) {
          const bt = beamTargets[bi];
          _mobaEnemyTargetVec.set(bt.tx, 1.35, bt.tz);
          const beamHit = this.projectiles.tryConsumeSustainedBeamHit(p, _mobaEnemyTargetVec, 1.5, {
            commitTick: false,
          });
          if (beamHit) {
            beamHitCount++;
            const dmg = Math.max(20, Math.round(beamHit.isFinalBurst ? p.damage * 1.35 : p.damage));
            if (beamHitCount === 1) {
              this.p1.rage = Math.min(300, this.p1.rage + 10);
              this.p1.skillEnergy = Math.min(this.p1.maxSkillEnergy, this.p1.skillEnergy + 6);
            }
            if (bt.targetKind === 'tower') {
              this.maybeWarnMobaTowerBackdoorShield(bt.targetId);
            }
            this.emitMobaAction({
              type: 'moba_attack_entity',
              targetKind: bt.targetKind,
              targetId: bt.targetId,
              damage: dmg,
              moveName: p.kind || 'Beam',
              skillSlot: p.isUltimateProjectile ? 'O_ult' : p.sourceSlot ?? 'skill_I',
            });
            this.triggerMobaSakugaHitFx({
              attacker: this.p1,
              hitPos: beamHit.hitPos,
              yaw: Math.atan2(beamHit.hitPos.x - this.p1.position.x, beamHit.hitPos.z - this.p1.position.z),
              damage: dmg,
              tier: beamHit.isFinalBurst ? 'ultimate' : 'skill',
              targetKind: bt.targetKind,
              defenderFighter:
                bt.targetKind === 'hero'
                  ? (this.mobaFighterMeta.get(bt.targetId)?.fighter ?? null)
                  : null,
              skillType: p.kind,
              hakiLightning: Boolean(beamHit.isFinalBurst || p.lightningColor),
              accentHexOverride: p.lightningColor ?? p.color,
              isLocalAttacker: true,
              playAudio: beamHitCount === 1,
            });
          }
        }
        if (beamHitCount > 0) {
          this.projectiles.commitSustainedBeamTick(p);
        }
        continue;
      }

      const travel = p.velocity;
      const travelLen = Math.hypot(travel.x, travel.z);
      if (p.ownerSlot !== 1) {
        if (p.aoeSplashRadius < 3.5 && !p.isUltimateProjectile) {
          const oppHit = this.findNearestMobaTarget(
            p.position.x,
            p.position.z,
            p.radius + 1.2,
            () => true
          );
          if (oppHit) {
            this.projectiles.detonateImpact(p);
            this.projectiles.removeAt(i);
          }
        }
        continue;
      }

      if (p.isUltimateProjectile || p.aoeSplashRadius >= 3.5) {
        if (!p.detonated) {
          const areaHits = this.findMobaTargetsInArea(
            p.position.x,
            p.position.z,
            Math.max(p.radius + 2.2, 4.6),
            5,
            (tx, tz, radius) =>
              travelLen < 0.2 ||
              ((tx - p.position.x) * travel.x + (tz - p.position.z) * travel.z) / travelLen >=
                -(1.2 + radius)
          );
          if (areaHits.length > 0) {
            const dmg = Math.max(20, Math.round(p.damage));
            this.p1.rage = Math.min(300, this.p1.rage + 18);
            this.p1.skillEnergy = Math.min(this.p1.maxSkillEnergy, this.p1.skillEnergy + 12);
            for (let ai = 0; ai < areaHits.length; ai++) {
              const ah = areaHits[ai];
              if (ah.targetKind === 'tower') {
                this.maybeWarnMobaTowerBackdoorShield(ah.targetId);
              }
              this.emitMobaAction({
                type: 'moba_attack_entity',
                targetKind: ah.targetKind,
                targetId: ah.targetId,
                damage: dmg,
                moveName: p.kind || 'SkillShot',
                skillSlot: p.isUltimateProjectile ? 'O_ult' : p.sourceSlot ?? 'skill_I',
              });
              _mobaEnemyTargetVec.set(ah.tx, 1.4, ah.tz);
              this.triggerMobaSakugaHitFx({
                attacker: this.p1,
                hitPos: _mobaEnemyTargetVec,
                yaw: Math.atan2(ah.tx - p.position.x, ah.tz - p.position.z),
                damage: dmg,
                tier: p.isUltimateProjectile ? 'ultimate' : 'skill',
                targetKind: ah.targetKind,
                defenderFighter:
                  ah.targetKind === 'hero'
                    ? (this.mobaFighterMeta.get(ah.targetId)?.fighter ?? null)
                    : null,
                skillType: p.kind,
                hakiLightning: p.isUltimateProjectile,
                accentHexOverride: p.color,
                isLocalAttacker: true,
                playAudio: ai === 0,
              });
            }
            this.vfx.spawnShockwave(
              p.position,
              p.color,
              p.isUltimateProjectile ? 1.2 : 0.8,
              p.isUltimateProjectile ? 8.5 : 5.2,
              0.36
            );
            this.projectiles.detonateImpact(p);
          }
        }
        continue;
      }

      if (p.kaminari && Math.abs(p.position.y - ((this.vfx.floorAt?.(p.position.x, p.position.z) ?? 0) + 1.25)) > 1.15) continue;
      const projHit = this.findNearestMobaTarget(
        p.position.x,
        p.position.z,
        p.kaminari ? p.radius + .65 : p.radius + 1.6,
        (tx, tz, radius) =>
          travelLen < 0.2 ||
          ((tx - p.position.x) * travel.x + (tz - p.position.z) * travel.z) / travelLen >=
            -(1 + radius)
      );
      if (projHit) {
        if (!claimProjectileHit(p)) {
          this.projectiles.removeAt(i);
          continue;
        }
        const dmg = Math.max(20, Math.round(p.damage));
        this.p1.rage = Math.min(300, this.p1.rage + 16);
        this.p1.skillEnergy = Math.min(this.p1.maxSkillEnergy, this.p1.skillEnergy + 10);
        if (projHit.targetKind === 'tower') {
          this.maybeWarnMobaTowerBackdoorShield(projHit.targetId);
        }
        this.emitMobaAction({
          type: 'moba_attack_entity',
          targetKind: projHit.targetKind,
          targetId: projHit.targetId,
          damage: dmg,
          moveName: p.kind || 'Projectile',
          skillSlot: p.dragonStrike && !p.reflected ? 'W_I' : p.sourceSlot ?? 'skill_U',
        });
        _mobaEnemyTargetVec.set(projHit.tx, 1.4, projHit.tz);
        this.triggerMobaSakugaHitFx({
          attacker: this.p1,
          hitPos: _mobaEnemyTargetVec,
          yaw: Math.atan2(projHit.tx - p.position.x, projHit.tz - p.position.z),
          damage: dmg,
          tier: 'skill',
          targetKind: projHit.targetKind,
          defenderFighter:
            projHit.targetKind === 'hero'
              ? (this.mobaFighterMeta.get(projHit.targetId)?.fighter ?? null)
              : null,
          skillType: p.kind,
          steadyCamera: p.kaminari,
          accentHexOverride: p.color,
          isLocalAttacker: true,
        });
        this.projectiles.detonateImpact(p);
        this.projectiles.removeAt(i);
      }
    }
  }

  private createEmptyMobaBattlefield(): MobaBattlefieldInternalState {
    return {
      active: false,
      team1Faction: 'pirate',
      team2Faction: 'marine',
      towers: [],
      bushes: [],
      minions: [],
      monsters: [],
      healthRelics: [],
      vanguardBeasts: [],
      team1Buffs: [],
      team2Buffs: [],
      kingKongEvolved15Min: false,
      nextMinionId: 1,
      nextVanguardId: 1,
      waveIndex: 0,
      waveCountdownSec: 2.0,
      p1InBush: false,
      p2InBush: false,
      p1AmbushReady: false,
      p2AmbushReady: false,
      p1AmbushGraceTimer: 0,
      p2AmbushGraceTimer: 0,
      p1LastAttackedAt: -10,
      p2LastAttackedAt: -10,
      p1UnderEnemyTowerAggro: false,
      p2UnderEnemyTowerAggro: false,
      p1MinionKills: 0,
      p1TacticalGold: 0,
      p1TowerHitCooldown: 0,
      p2TowerHitCooldown: 0,
      aiLaneChoice: 'mid',
    };
  }

  private createEmptyTacticalBattlefield(): TacticalBattlefieldInternalState {
    return {
      active: false,
      modeLabel: '3 TƯỚNG · PHÁO ĐÀI ĐÔI',
      arenaRadius: 22,
      team1Base: {
        team: 1,
        hp: 10000,
        maxHp: 10000,
        x: -20,
        z: 0,
        underAttackTimer: 0,
        turretCooldown: 0.4,
        turretFireFlash: 0,
        turretActive: true,
      },
      team2Base: {
        team: 2,
        hp: 10000,
        maxHp: 10000,
        x: 20,
        z: 0,
        underAttackTimer: 0,
        turretCooldown: 0.4,
        turretFireFlash: 0,
        turretActive: true,
      },
      objectives: [
        {
          id: 'A',
          label: 'Đài Bá Khí',
          buffShort: '+35% NỘ',
          x: 0,
          z: -9.68,
          ownerTeam: 0,
          capturingTeam: 0,
          capturePct: 0,
          contested: false,
        },
        {
          id: 'B',
          label: 'Lõi Đại Hải Trình',
          buffShort: '+15% ST · ĐIỂM',
          x: 0,
          z: 0,
          ownerTeam: 0,
          capturingTeam: 0,
          capturePct: 0,
          contested: false,
        },
        {
          id: 'C',
          label: 'Đền Công Thành',
          buffShort: '+45% PHÁ NHÀ',
          x: 0,
          z: 9.68,
          ownerTeam: 0,
          capturingTeam: 0,
          capturePct: 0,
          contested: false,
        },
      ],
      team1Score: 0,
      team2Score: 0,
      maxScore: 200,
      team1InFountain: false,
      team2InFountain: false,
      dominationTeam: 0,
      dominationArtilleryTimer: 5,
      p1BaseHitCooldown: 0,
      p2BaseHitCooldown: 0,
      p1FountainVfxCooldown: 0,
      p2FountainVfxCooldown: 0,
      p1LastDamagedAt: -10,
      p2LastDamagedAt: -10,
      p1CounterBuffTimer: 0,
      p1DodgeBoostTimer: 0,
      aiSiegeAttackCooldown: 0,
      skillMetrics: {
        perfectGuards: 0,
        observationDodges: 0,
        objectiveCaptures: 0,
        siegeDamage: 0,
        tacticalGrade: 'B',
      },
    };
  }

  private resetTacticalBattlefield(): void {
    this.mobaStats = {
      p1Kills: 0,
      p1Deaths: 0,
      p1Assists: 0,
      p2Kills: 0,
      p2Deaths: 0,
      p2Assists: 0,
      p1Streak: 0,
      p1TowersDestroyed: 0,
      p2TowersDestroyed: 0,
    };
    this.p1RespawnTimer = 0;
    this.p2RespawnTimer = 0;
    this.benchRespawnTimers.clear();
    this.mobaHeroMeta.clear();
    this.mobaCameraPeekTarget = null;
    this.cameraRig?.setTacticalPeekTarget(null);
    this.p1RecentAssistWindowSec = 0;
    this.p2RecentAssistWindowSec = 0;
    this.lastP1HitEnemyAt = -99;
    this.lastP2HitEnemyAt = -99;

    if (!this.isTacticalTwinBaseMode()) {
      this.tacticalBattlefield.active = false;
      this.mobaBattlefield.active = false;
      this.mobaBattlefield.towers = [];
      this.mobaBattlefield.bushes = [];
      this.mobaBattlefield.minions = [];
      this.mobaBattlefield.monsters = [];
      this.mobaBattlefield.healthRelics = [];
      this.mobaBattlefield.vanguardBeasts = [];
      this.mobaBattlefield.team1Buffs = [];
      this.mobaBattlefield.team2Buffs = [];
      this.mobaBattlefield.kingKongEvolved15Min = false;
      this.syncArenaTwinStrongholds(null);
      this.syncArenaMobaBattlefield(null);
      return;
    }

    const r = getActiveArenaRadius();
    const isMoba3v3 = this.isMoba3v3Mode();
    const scale = r / 42.24;
    const mapCoord = (bx: number, bz: number): { x: number; z: number } => {
      let x = bx * scale;
      let z = bz * scale;
      const maxR = Math.max(8, r - 2.2);
      const dist = Math.hypot(x, z);
      if (dist > maxR) {
        const s = maxR / dist;
        x *= s;
        z *= s;
      }
      return { x: quantize2(x), z: quantize2(z) };
    };

    const base1Pos = isMoba3v3 ? mapCoord(-27.2, 27.2) : { x: -Math.max(20, r * 0.76), z: 0 };
    const base2Pos = isMoba3v3 ? mapCoord(27.2, -27.2) : { x: Math.max(20, r * 0.76), z: 0 };
    const baseMaxHp = isMoba3v3 ? 12000 : RANKED_FAIR_PLAY_CAPS.strongholdMaxHp;
    const maxScore = RANKED_FAIR_PLAY_CAPS.tacticalScoreToWin;
    const modeLabel = isMoba3v3
      ? this.onlineMode === 'RANKED_3V3'
        ? '5V5 ĐẤU HẠNG · 14 TRỤ'
        : '3V3 ĐẠI CHIẾN · 14 TRỤ & MA NHÂN OARS'
      : this.onlineMode === 'TREASURE_RUSH_2V2'
        ? '2V2 PHÁO ĐÀI ĐÔI'
        : '3 TƯỚNG · PHÁO ĐÀI ĐÔI';

    const objA = isMoba3v3 ? mapCoord(-10.2, -10.2) : { x: 0, z: -r * 0.44 };
    const objB = { x: 0, z: 0 };
    const objC = isMoba3v3 ? mapCoord(10.2, 10.2) : { x: 0, z: r * 0.44 };

    this.tacticalBattlefield = {
      active: true,
      modeLabel,
      arenaRadius: r,
      team1Base: {
        team: 1,
        hp: baseMaxHp,
        maxHp: baseMaxHp,
        x: base1Pos.x,
        z: base1Pos.z,
        underAttackTimer: 0,
        turretCooldown: 0.4,
        turretFireFlash: 0,
        turretActive: true,
      },
      team2Base: {
        team: 2,
        hp: baseMaxHp,
        maxHp: baseMaxHp,
        x: base2Pos.x,
        z: base2Pos.z,
        underAttackTimer: 0,
        turretCooldown: 0.4,
        turretFireFlash: 0,
        turretActive: true,
      },
      objectives: [
        {
          id: 'A',
          label: 'Đài Bá Khí',
          buffShort: '+35% NỘ',
          x: objA.x,
          z: objA.z,
          ownerTeam: 0,
          capturingTeam: 0,
          capturePct: 0,
          contested: false,
        },
        {
          id: 'B',
          label: 'Lõi Đại Hải Trình',
          buffShort: '+15% ST · ĐIỂM',
          x: objB.x,
          z: objB.z,
          ownerTeam: 0,
          capturingTeam: 0,
          capturePct: 0,
          contested: false,
        },
        {
          id: 'C',
          label: 'Đền Công Thành',
          buffShort: '+45% PHÁ NHÀ',
          x: objC.x,
          z: objC.z,
          ownerTeam: 0,
          capturingTeam: 0,
          capturePct: 0,
          contested: false,
        },
      ],
      team1Score: 0,
      team2Score: 0,
      maxScore,
      team1InFountain: false,
      team2InFountain: false,
      dominationTeam: 0,
      dominationArtilleryTimer: 5,
      p1BaseHitCooldown: 0,
      p2BaseHitCooldown: 0,
      p1FountainVfxCooldown: 0,
      p2FountainVfxCooldown: 0,
      p1LastDamagedAt: this.elapsed - 10,
      p2LastDamagedAt: this.elapsed - 10,
      p1CounterBuffTimer: 0,
      p1DodgeBoostTimer: 0,
      aiSiegeAttackCooldown: 0,
      skillMetrics: {
        perfectGuards: 0,
        observationDodges: 0,
        objectiveCaptures: 0,
        siegeDamage: 0,
        tacticalGrade: 'B',
      },
    };

    if (isMoba3v3) {
      const t1Faction: BattleFactionId = this.team1Faction === 'marine' ? 'marine' : 'pirate';
      const t2Faction: BattleFactionId = t1Faction === 'marine' ? 'pirate' : 'marine';
      const mkTower = (
        id: string,
        team: 1 | 2,
        tier: MobaTowerTier,
        label: string,
        bx: number,
        bz: number,
        maxHp: number,
        attackRange: number
      ): MobaTowerInternal => {
        const p = mapCoord(bx, bz);
        return {
          id,
          team,
          tier,
          label,
          x: p.x,
          z: p.z,
          hp: maxHp,
          maxHp,
          attackRange,
          alive: true,
          underAttackTimer: 0,
          targetingHero: false,
          fireCooldown: 0.35,
          fireFlash: 0,
          targetPos: null,
          heroAggroTimer: 0,
          consecutiveHeroHits: 0,
        };
      };
      const mkBush = (id: string, bx: number, bz: number): MobaBushInternal => {
        const p = mapCoord(bx, bz);
        return { id, x: p.x, z: p.z, radius: 3.4, p1Inside: false, p2Inside: false };
      };
      const mkRelic = (id: string, bx: number, bz: number): MobaHealthRelicInternal => {
        const p = mapCoord(bx, bz);
        return { id, x: p.x, z: p.z, available: true, respawnSec: 0 };
      };
      const makeMonster = (
        id: string,
        kind: MobaJungleMonsterKind,
        name: string,
        bx: number,
        bz: number,
        maxHp: number,
        atk: number,
        initialRespawnSec: number,
        respawnIntervalSec: number
      ): MobaMonsterInternal => {
        const p = mapCoord(bx, bz);
        return {
          id,
          kind,
          name,
          homeX: p.x,
          homeZ: p.z,
          x: p.x,
          z: p.z,
          yaw: Math.atan2(-p.x, -p.z),
          hp: initialRespawnSec > 0 ? 0 : maxHp,
          maxHp,
          atk,
          alive: initialRespawnSec <= 0,
          respawnSec: initialRespawnSec,
          respawnIntervalSec,
          evolved15Min: false,
          inCombat: false,
          aggroFighter: null,
          attackCooldown: 0.6,
          hitCooldownP1: 0,
          hitCooldownP2: 0,
        };
      };

      this.mobaBattlefield = {
        active: true,
        team1Faction: t1Faction,
        team2Faction: t2Faction,
        towers: [
          mkTower('t1_outer_top', 1, 'outer_top', 'Trụ Ngoài Đường Trên', -26.5, -6.5, 3800, 8),
          mkTower('t1_inner_top', 1, 'inner_top', 'Trụ Trong Đường Trên', -29.5, 11.5, 4800, 8.4),
          mkTower('t1_outer_mid', 1, 'outer_mid', 'Trụ Ngoài Đường Giữa', -9.5, 9.5, 3800, 8),
          mkTower('t1_inner_mid', 1, 'inner_mid', 'Trụ Trong Đường Giữa', -18.5, 18.5, 4800, 8.4),
          mkTower('t1_outer_bot', 1, 'outer_bot', 'Trụ Ngoài Đường Dưới', 6.5, 26.5, 3800, 8),
          mkTower('t1_inner_bot', 1, 'inner_bot', 'Trụ Trong Đường Dưới', -11.5, 29.5, 4800, 8.4),
          mkTower('t1_nexus', 1, 'nexus', 'TRỤ CHÍNH TA', -27.2, 27.2, 12000, 9.8),
          mkTower('t2_outer_top', 2, 'outer_top', 'Trụ Ngoài Đường Trên', -6.5, -26.5, 3800, 8),
          mkTower('t2_inner_top', 2, 'inner_top', 'Trụ Trong Đường Trên', 11.5, -29.5, 4800, 8.4),
          mkTower('t2_outer_mid', 2, 'outer_mid', 'Trụ Ngoài Đường Giữa', 9.5, -9.5, 3800, 8),
          mkTower('t2_inner_mid', 2, 'inner_mid', 'Trụ Trong Đường Giữa', 18.5, -18.5, 4800, 8.4),
          mkTower('t2_outer_bot', 2, 'outer_bot', 'Trụ Ngoài Đường Dưới', 26.5, 6.5, 3800, 8),
          mkTower('t2_inner_bot', 2, 'inner_bot', 'Trụ Trong Đường Dưới', 29.5, -11.5, 4800, 8.4),
          mkTower('t2_nexus', 2, 'nexus', 'TRỤ CHÍNH ĐỊCH', 27.2, -27.2, 12000, 9.8),
        ],
        bushes: [
          mkBush('bush_top_w', -25.5, -17),
          mkBush('bush_top_e', -15.5, -26),
          mkBush('bush_mid_n', -5.2, -5.2),
          mkBush('bush_mid_s', 5.2, 5.2),
          mkBush('bush_bot_w', 15.5, 26),
          mkBush('bush_bot_e', 25.5, 17),
          mkBush('bush_river_nw', -11.5, -9),
          mkBush('bush_river_se', 11.5, 9),
          mkBush('bush_jungle_sw', -14, 10.5),
          mkBush('bush_jungle_ne', 14, -10.5),
        ],
        minions: [],
        monsters: [
          makeMonster('king_kong', 'king_kong', 'Ma Nhân Oars (Thriller Bark)', -15.5, -15.5, 3600, 85, 20, 90),
          makeMonster('sea_dragon', 'sea_dragon', 'Hải Vương Tập 1 (Chúa Tể Cận Bờ)', 15.5, 15.5, 2800, 72, 15, 75),
          makeMonster('red_buff_1', 'red_buff', '🔥 Khỉ Đột Lửa (Bùa Đỏ)', -2.5, 19.5, 1250, 45, 5, 60),
          makeMonster('red_buff_2', 'red_buff', '🔥 Khỉ Đột Lửa (Bùa Đỏ)', 2.5, -19.5, 1250, 45, 5, 60),
          makeMonster('blue_buff_1', 'blue_buff', '⚡ Hải Thú Bá Khí (Bùa Xanh)', -19.5, 2.5, 1250, 45, 5, 60),
          makeMonster('blue_buff_2', 'blue_buff', '⚡ Hải Thú Bá Khí (Bùa Xanh)', 19.5, -2.5, 1250, 45, 5, 60),
        ],
        healthRelics: [
          mkRelic('relic_t1_top', -28, -2),
          mkRelic('relic_t1_mid', -12.5, 12.5),
          mkRelic('relic_t1_bot', 2, 28),
          mkRelic('relic_t2_top', -2, -28),
          mkRelic('relic_t2_mid', 12.5, -12.5),
          mkRelic('relic_t2_bot', 28, 2),
        ],
        vanguardBeasts: [],
        team1Buffs: [],
        team2Buffs: [],
        kingKongEvolved15Min: false,
        nextMinionId: 1,
        nextVanguardId: 1,
        waveIndex: 0,
        waveCountdownSec: 2,
        p1InBush: false,
        p2InBush: false,
        p1AmbushReady: false,
        p2AmbushReady: false,
        p1AmbushGraceTimer: 0,
        p2AmbushGraceTimer: 0,
        p1LastAttackedAt: this.elapsed - 5,
        p2LastAttackedAt: this.elapsed - 5,
        p1UnderEnemyTowerAggro: false,
        p2UnderEnemyTowerAggro: false,
        p1MinionKills: 0,
        p1TacticalGold: 0,
        p1TowerHitCooldown: 0,
        p2TowerHitCooldown: 0,
        aiLaneChoice: 'mid',
      };

      const defaultLanes: MobaLaneId[] = ['mid', 'top', 'bot'];
      this.p1Squad.forEach((f, idx) => {
        this.mobaHeroMeta.set(f, {
          slotKey: `p1_${idx}`,
          team: 1,
          lane: defaultLanes[idx] ?? 'mid',
          level: 1,
          xp: 0,
          respawnSec: 0,
          aiAttackCooldown: 0.4,
          hitCooldownP1: 0,
          hitCooldownP2: 0,
          inBush: false,
        });
      });
      this.p2Squad.forEach((f, idx) => {
        this.mobaHeroMeta.set(f, {
          slotKey: `p2_${idx}`,
          team: 2,
          lane: defaultLanes[idx] ?? 'mid',
          level: 1,
          xp: 0,
          respawnSec: 0,
          aiAttackCooldown: 0.4,
          hitCooldownP1: 0,
          hitCooldownP2: 0,
          inBush: false,
        });
      });
    } else {
      this.mobaBattlefield = this.createEmptyMobaBattlefield();
    }

    if (this.p1) this.p1.timeSinceDamaged = 5;
    if (this.p2) this.p2.timeSinceDamaged = 5;
    this.syncArenaTwinStrongholds(this.buildTwinStrongholdVisualSync());
    this.syncArenaMobaBattlefield(this.mobaBattlefield.active ? this.buildMobaBattlefieldVisualSync() : null);
  }

  private updateMobaRespawns(dt: number): void {
    if (!this.tacticalBattlefield.active || this.roundTransitionTimer > 0) return;
    if (this.p1RecentAssistWindowSec > 0) {
      this.p1RecentAssistWindowSec = Math.max(0, this.p1RecentAssistWindowSec - dt);
    }
    if (this.p2RecentAssistWindowSec > 0) {
      this.p2RecentAssistWindowSec = Math.max(0, this.p2RecentAssistWindowSec - dt);
    }
    if (this.benchRespawnTimers.size > 0) {
      for (const [fighter, rem] of this.benchRespawnTimers) {
        const next = rem - dt;
        if (next <= 0) {
          this.benchRespawnTimers.delete(fighter);
          if (fighter !== this.p1 && fighter !== this.p2) {
            fighter.hp = fighter.maxHp;
            fighter.trailHp = fighter.maxHp;
            fighter.stamina = fighter.maxStamina;
            fighter.state = 'idle';
            fighter.stateTimer = 0;
            fighter.activeAttack = null;
            fighter.velocity.set(0, 0, 0);
            fighter.burnTimer = 0;
            fighter.wetTimer = 0;
            fighter.shipPoisonTimer = 0;
            if (fighter.slot === 1 && this.p1) {
              this.spawnFloatingText(
                this.p1.position,
                `✨ ${fighter.spec.name.toUpperCase()} ĐÃ HỒI SINH!`,
                '#4ade80',
                1.05,
                fillKeys('SẴN SÀNG ĐỔI TƯỚNG [{tag}]', getAppLanguage() === 'en')
              );
            }
          }
        } else {
          this.benchRespawnTimers.set(fighter, next);
        }
      }
    }

    const tb = this.tacticalBattlefield;
    if (this.p1RespawnTimer > 0) {
      this.p1RespawnTimer = Math.max(0, this.p1RespawnTimer - dt);
      if (this.p1RespawnTimer <= 0 && this.p1) {
        const sx = tb.team1Base.x + (this.mobaBattlefield.active ? 3.4 : 4.2);
        const sz = tb.team1Base.z + (this.mobaBattlefield.active ? -3.4 : 0);
        for (const f of this.p1Squad) {
          this.benchRespawnTimers.delete(f);
          f.hp = f.maxHp;
          f.trailHp = f.maxHp;
          f.stamina = f.maxStamina;
          f.state = 'idle';
          f.stateTimer = 0;
          f.activeAttack = null;
          f.elasticLimbs?.cancelAll();
          f.stopGuard();
          f.rig.setLimbStretch('none', 1);
          f.velocity.set(0, 0, 0);
          f.burnTimer = 0;
          f.wetTimer = 0;
          f.shipPoisonTimer = 0;
          f.invulnTimer = 2.2;
        }
        this.p1.position.set(sx, 0, sz);
        _mobaEffectPos.set(tb.team2Base.x, 0, tb.team2Base.z);
        this.p1.faceTarget(_mobaEffectPos);
        this.p1.rig.root.position.copy(this.p1.position);
        this.p1.rig.root.rotation.y = this.p1.facingYaw;
        this.p1.timeSinceDamaged = 5;
        tb.p1LastDamagedAt = this.elapsed - 5;
        this.syncSquadVisibility();
        this.requestImmediateShadowUpdate();
        this.vfx.spawnEnergyPillar(this.p1.position, 0xfbc024, 2.8, 22, 0.85);
        this.vfx.spawnJumpForceTagBurst(this.p1.position, 0xfbc024);
        this.sound.playTransformBurst(1);
        this.showBanner(
          '⚡ ĐÃ HỒI SINH TẠI NHÀ CHÍNH!',
          '100% HP & THỂ LỰC · BẤT TỬ 2.2s · TIẾP TỤC ĐẨY TRỤ!',
          '#facc15'
        );
        this.emitHudImmediate();
      }
    }

    if (this.p2RespawnTimer > 0) {
      this.p2RespawnTimer = Math.max(0, this.p2RespawnTimer - dt);
      if (this.p2RespawnTimer <= 0 && this.p2) {
        const sx = tb.team2Base.x - (this.mobaBattlefield.active ? 3.4 : 4.2);
        const sz = tb.team2Base.z + (this.mobaBattlefield.active ? 3.4 : 0);
        for (const f of this.p2Squad) {
          this.benchRespawnTimers.delete(f);
          f.hp = f.maxHp;
          f.trailHp = f.maxHp;
          f.stamina = f.maxStamina;
          f.state = 'idle';
          f.stateTimer = 0;
          f.activeAttack = null;
          f.elasticLimbs?.cancelAll();
          f.stopGuard();
          f.rig.setLimbStretch('none', 1);
          f.velocity.set(0, 0, 0);
          f.burnTimer = 0;
          f.wetTimer = 0;
          f.shipPoisonTimer = 0;
          f.invulnTimer = 2.2;
        }
        this.p2.position.set(sx, 0, sz);
        _mobaEffectPos.set(tb.team1Base.x, 0, tb.team1Base.z);
        this.p2.faceTarget(_mobaEffectPos);
        this.p2.rig.root.position.copy(this.p2.position);
        this.p2.rig.root.rotation.y = this.p2.facingYaw;
        this.p2.timeSinceDamaged = 5;
        tb.p2LastDamagedAt = this.elapsed - 5;
        this.syncSquadVisibility();
        this.requestImmediateShadowUpdate();
        this.vfx.spawnEnergyPillar(this.p2.position, 0xef4444, 2.8, 22, 0.85);
        this.vfx.spawnJumpForceTagBurst(this.p2.position, 0xef4444);
        this.sound.playTransformBurst(1);
        this.spawnFloatingText(this.p2.position, '🔴 ĐỐI THỦ ĐÃ HỒI SINH!', '#ef4444', 1.16);
        this.emitHudImmediate();
      }
    }
  }

  private onP1PerfectGuardReward(defender: Fighter, baseRageGain: number): void {
    this.tacticalBattlefield.skillMetrics.perfectGuards += 1;
    defender.stamina = Math.min(defender.maxStamina, defender.stamina + 22);
    const totalRage = baseRageGain > 0 ? baseRageGain + 18 : 18;
    this.grantFighterRage(defender, totalRage);
    this.tacticalBattlefield.p1CounterBuffTimer = 2.5;
    this.recomputeTacticalGrade();
    this.spawnFloatingText(
      defender.position,
      'PERFECT GUARD · PHẢN CÔNG +20%!',
      '#38bdf8',
      1.3,
      `+22 TL · +${Math.round(totalRage)} NỘ`
    );
  }

  private recomputeTacticalGrade(): void {
    const m = this.tacticalBattlefield.skillMetrics;
    const comboScore = Math.min(35, (this.p1?.maxCombo ?? 0) * 1.4);
    const total =
      m.perfectGuards * 18 +
      m.observationDodges * 16 +
      m.objectiveCaptures * 20 +
      this.mobaStats.p1Kills * 16 +
      this.mobaStats.p1Assists * 10 +
      Math.min(45, m.siegeDamage / 120) +
      comboScore;
    m.tacticalGrade = total >= 115 ? 'SSS' : total >= 85 ? 'SS' : total >= 55 ? 'S' : total >= 28 ? 'A' : 'B';
  }

  private applyTacticalAiSteering(moveVec: THREE.Vector3, dt: number): void {
    const tb = this.tacticalBattlefield;
    if (!tb.active || !this.p1 || !this.p2 || this.p2.hp <= 0 || this.p2.state === 'ko' || !this.p2.canAct()) return;
    if (tb.aiSiegeAttackCooldown > 0) {
      tb.aiSiegeAttackCooldown = Math.max(0, tb.aiSiegeAttackCooldown - dt);
    }
    if (this.mobaBattlefield.active) {
      this.applyMobaAiSteering(moveVec, dt);
      return;
    }

    const p2HpRatio = this.p2.hp / Math.max(1, this.p2.maxHp);
    const p1HpRatio = this.p1.hp / Math.max(1, this.p1.maxHp);
    const distP1 = Math.hypot(this.p1.position.x - this.p2.position.x, this.p1.position.z - this.p2.position.z);
    const distOwnBase = Math.hypot(tb.team2Base.x - this.p2.position.x, tb.team2Base.z - this.p2.position.z);
    const distEnemyBase = Math.hypot(tb.team1Base.x - this.p2.position.x, tb.team1Base.z - this.p2.position.z);
    const hasSiegeBuff = tb.objectives[2].ownerTeam === 2;

    if (p2HpRatio < 0.28 && tb.team2Base.hp > 0) {
      if (distOwnBase > 4.2) {
        const dx = tb.team2Base.x - this.p2.position.x;
        const dz = tb.team2Base.z - this.p2.position.z;
        const len = Math.max(0.01, Math.hypot(dx, dz));
        moveVec.set(dx / len, 0, dz / len);
      } else if (distP1 > 9) {
        moveVec.set(0, 0, 0);
      }
      return;
    }

    if (distEnemyBase < 9.6 && p2HpRatio < 0.45 && !hasSiegeBuff) {
      const dx = this.p2.position.x - tb.team1Base.x;
      const dz = this.p2.position.z - tb.team1Base.z;
      const len = Math.max(0.01, Math.hypot(dx, dz));
      moveVec.set(dx / len, 0, dz / len);
      return;
    }

    const p1DistToBase1 = Math.hypot(this.p1.position.x - tb.team1Base.x, this.p1.position.z - tb.team1Base.z);
    if (
      tb.team1Base.hp > 0 &&
      p2HpRatio >= 0.48 &&
      (distEnemyBase <= 14.5 || (hasSiegeBuff && this.p2.position.x < -6 && (p1HpRatio < 0.38 || p1DistToBase1 > 16)))
    ) {
      if (distEnemyBase > 5.8) {
        const dx = tb.team1Base.x - this.p2.position.x;
        const dz = tb.team1Base.z - this.p2.position.z;
        const len = Math.max(0.01, Math.hypot(dx, dz));
        moveVec.set(dx / len, 0, dz / len);
      } else {
        moveVec.set(0, 0, 0);
        if (tb.aiSiegeAttackCooldown <= 0) {
          _tacticalAiTargetPos.set(tb.team1Base.x, 0, tb.team1Base.z);
          this.p2.faceTarget(_tacticalAiTargetPos);
          if (!this.p2.startSkill('W_U', _tacticalAiTargetPos, false)) {
            this.p2.startComboMove('light_1', 'J', _tacticalAiTargetPos);
          }
          tb.aiSiegeAttackCooldown = 0.52;
        }
      }
    } else if (distP1 > 8.2) {
      let bestObj: TacticalObjectiveInternal | null = null;
      let bestScore = -Infinity;
      for (const obj of tb.objectives) {
        if (obj.ownerTeam === 2 && !obj.contested && obj.capturingTeam !== 1) continue;
        const d = Math.hypot(obj.x - this.p2.position.x, obj.z - this.p2.position.z);
        const score = (obj.id === 'B' ? 14 : obj.id === 'C' ? 10 : 8) + (obj.capturingTeam === 1 ? 12 : 0) - d * 0.65;
        if (score > bestScore) {
          bestScore = score;
          bestObj = obj;
        }
      }
      if (bestObj) {
        const d = Math.hypot(bestObj.x - this.p2.position.x, bestObj.z - this.p2.position.z);
        if (d > 2.4 && d <= 28) {
          const dx = bestObj.x - this.p2.position.x;
          const dz = bestObj.z - this.p2.position.z;
          moveVec.set(dx / d, 0, dz / d);
        } else if (d <= 2.4 && bestObj.ownerTeam !== 2) {
          moveVec.set(0, 0, 0);
        }
      }
    }
  }

  private applyMobaAiSteering(moveVec: THREE.Vector3, _dt: number): void {
    const tb = this.tacticalBattlefield;
    const mb = this.mobaBattlefield;
    if (!mb.active || !this.p1 || !this.p2) return;

    const ai = this.p2;
    const player = this.p1;
    const hpRatio = ai.hp / Math.max(1, ai.maxHp);
    const p1Visible = player.hp > 0 && player.state !== 'ko' && !mb.p1InBush;
    const distP1 = p1Visible ? Math.hypot(player.position.x - ai.position.x, player.position.z - ai.position.z) : Infinity;

    const steerTo = (tx: number, tz: number, stopDist = 0): boolean => {
      const dx = tx - ai.position.x;
      const dz = tz - ai.position.z;
      const dist = Math.hypot(dx, dz);
      if (dist <= stopDist) {
        moveVec.set(0, 0, 0);
        return true;
      }
      const inv = 1 / Math.max(0.01, dist);
      moveVec.set(dx * inv, 0, dz * inv);
      return false;
    };

    const attackTarget = (tx: number, tz: number): void => {
      moveVec.set(0, 0, 0);
      if (tb.aiSiegeAttackCooldown <= 0) {
        _tacticalAiTargetPos.set(tx, 0, tz);
        ai.faceTarget(_tacticalAiTargetPos);
        if (!ai.startSkill('W_U', _tacticalAiTargetPos, false)) {
          ai.startComboMove('light_1', 'J', _tacticalAiTargetPos);
        }
        tb.aiSiegeAttackCooldown = 0.5;
      }
    };

    for (const tower of mb.towers) {
      if (tower.alive && tower.team === 1 && Math.hypot(ai.position.x - tower.x, ai.position.z - tower.z) <= tower.attackRange + 0.9) {
        const hasMinionShield = mb.minions.some(
          (m) => m.team === 2 && m.hp > 0 && Math.hypot(m.x - tower.x, m.z - tower.z) <= tower.attackRange - 0.3
        );
        if (tower.targetingHero || !hasMinionShield || hpRatio < 0.38) {
          const dx = ai.position.x - tower.x;
          const dz = ai.position.z - tower.z;
          const len = Math.max(0.01, Math.hypot(dx, dz));
          moveVec.set(dx / len, 0, dz / len);
          return;
        }
      }
    }

    if (hpRatio < 0.28 && tb.team2Base.hp > 0) {
      const distBase = Math.hypot(tb.team2Base.x - ai.position.x, tb.team2Base.z - ai.position.z);
      if (distBase > 18 && distP1 < 11) {
        let bestBush: MobaBushInternal | null = null;
        let bestDist = Infinity;
        for (const bush of mb.bushes) {
          if (bush.p1Inside) continue;
          const d = Math.hypot(bush.x - ai.position.x, bush.z - ai.position.z);
          if (d < bestDist && d < 12) {
            bestDist = d;
            bestBush = bush;
          }
        }
        if (bestBush) {
          steerTo(bestBush.x, bestBush.z, 1);
          return;
        }
      }
      if (distBase > 4.2) {
        steerTo(tb.team2Base.x, tb.team2Base.z, 4.2);
      } else if (distP1 > 9) {
        moveVec.set(0, 0, 0);
      }
      return;
    }

    let underAttackTower: MobaTowerInternal | null = null;
    for (const tower of mb.towers) {
      if (tower.alive && tower.team === 2 && tower.underAttackTimer > 0) {
        underAttackTower = tower;
        break;
      }
    }
    if (underAttackTower) {
      let nearestAttacker: MobaMinionInternal | null = null;
      let nearestDist = Infinity;
      for (const m of mb.minions) {
        if (m.team !== 1 || m.hp <= 0) continue;
        if (Math.hypot(m.x - underAttackTower.x, m.z - underAttackTower.z) <= 11.5) {
          const d = Math.hypot(m.x - ai.position.x, m.z - ai.position.z);
          if (d < nearestDist) {
            nearestDist = d;
            nearestAttacker = m;
          }
        }
      }
      if (nearestAttacker) {
        if (nearestDist <= 3.6) {
          attackTarget(nearestAttacker.x, nearestAttacker.z);
        } else {
          steerTo(nearestAttacker.x, nearestAttacker.z, 2.8);
        }
        return;
      }
      if (Math.hypot(underAttackTower.x - ai.position.x, underAttackTower.z - ai.position.z) > 6.5 && distP1 > 7) {
        steerTo(underAttackTower.x, underAttackTower.z, 5.5);
        return;
      }
    }

    if (p1Visible && distP1 <= 7.8 && !mb.p2UnderEnemyTowerAggro) return;

    let siegeTower: MobaTowerInternal | null = null;
    let siegeDist = Infinity;
    for (const tower of mb.towers) {
      if (
        !tower.alive ||
        tower.team !== 1 ||
        !mb.minions.some((m) => m.team === 2 && m.hp > 0 && Math.hypot(m.x - tower.x, m.z - tower.z) <= tower.attackRange - 0.2)
      ) {
        continue;
      }
      const d = Math.hypot(tower.x - ai.position.x, tower.z - ai.position.z);
      if (d < siegeDist) {
        siegeDist = d;
        siegeTower = tower;
      }
    }
    if (siegeTower && hpRatio >= 0.42) {
      const range = siegeTower.tier === 'nexus' ? 5.8 : 4.6;
      if (siegeDist <= range) {
        attackTarget(siegeTower.x, siegeTower.z);
      } else {
        steerTo(siegeTower.x, siegeTower.z, range);
      }
      return;
    }

    let farmMinion: MobaMinionInternal | null = null;
    let farmDist = Infinity;
    for (const m of mb.minions) {
      if (
        m.team !== 1 ||
        m.hp <= 0 ||
        mb.towers.some((t) => t.alive && t.team === 1 && Math.hypot(m.x - t.x, m.z - t.z) <= t.attackRange + 0.5)
      ) {
        continue;
      }
      const d = Math.hypot(m.x - ai.position.x, m.z - ai.position.z);
      if (d < farmDist) {
        farmDist = d;
        farmMinion = m;
      }
    }
    if (farmMinion && (mb.p1InBush || farmDist <= 16)) {
      if (farmDist <= 3.5) {
        attackTarget(farmMinion.x, farmMinion.z);
      } else {
        steerTo(farmMinion.x, farmMinion.z, 2.8);
      }
      return;
    }

    let leadAllyMinion: MobaMinionInternal | null = null;
    let bestLeadDist = Infinity;
    for (const m of mb.minions) {
      if (m.team !== 2 || m.hp <= 0) continue;
      const d = Math.hypot(m.x - tb.team1Base.x, m.z - tb.team1Base.z);
      if (d < bestLeadDist) {
        bestLeadDist = d;
        leadAllyMinion = m;
      }
    }
    if (leadAllyMinion) {
      steerTo(leadAllyMinion.x + 1.8, leadAllyMinion.z - 1.8, 2);
    } else if (mb.p1InBush) {
      steerTo(0, 0, 2.5);
    }
  }

  private getMobaLaneWaypoints(team: 1 | 2, lane: MobaLaneId, arenaRadius: number): Array<{ x: number; z: number }> {
    const scale = arenaRadius / 42.24;
    const raw: Array<[number, number]> =
      lane === 'top'
        ? [
            [-27.2, 27.2],
            [-29.5, 11.5],
            [-26.5, -6.5],
            [-21, -21],
            [-6.5, -26.5],
            [11.5, -29.5],
            [27.2, -27.2],
          ]
        : lane === 'bot'
          ? [
              [-27.2, 27.2],
              [-11.5, 29.5],
              [6.5, 26.5],
              [21, 21],
              [26.5, 6.5],
              [29.5, -11.5],
              [27.2, -27.2],
            ]
          : [
              [-27.2, 27.2],
              [-18.5, 18.5],
              [-9.5, 9.5],
              [0, 0],
              [9.5, -9.5],
              [18.5, -18.5],
              [27.2, -27.2],
            ];
    const pts = raw.map(([x, z]) => ({ x: x * scale, z: z * scale }));
    return team === 1 ? pts : pts.reverse();
  }

  private spawnMobaMinionWave(): void {
    const mb = this.mobaBattlefield;
    if (!mb.active) return;
    const r = this.tacticalBattlefield.arenaRadius;
    mb.waveIndex += 1;
    const isSiegeWave = mb.waveIndex % 2 === 0;

    const spawnTeamWave = (team: 1 | 2): void => {
      const nexus = mb.towers.find((t) => t.team === team && t.tier === 'nexus');
      if (!nexus || !nexus.alive) return;
      let teamCount = mb.minions.filter((m) => m.team === team && m.hp > 0).length;
      const faction = team === 1 ? mb.team1Faction : mb.team2Faction;
      const lanes: MobaLaneId[] = ['top', 'mid', 'bot'];
      for (const lane of lanes) {
        const waypoints = this.getMobaLaneWaypoints(team, lane, r);
        const p0 = waypoints[0];
        const p1 = waypoints[1] ?? waypoints[0];
        const dx = p1.x - p0.x;
        const dz = p1.z - p0.z;
        const len = Math.max(0.01, Math.hypot(dx, dz));
        const fx = dx / len;
        const fz = dz / len;
        const rx = -fz;
        const rz = fx;
        for (let i = 0; i < 2 && !(teamCount >= 18 || mb.minions.length >= 36); i++) {
          const kind: MobaMinionKind = isSiegeWave && i === 1 ? 'siege' : 'melee';
          const maxHp = kind === 'siege' ? 760 : 420;
          const atk = kind === 'siege' ? 54 : 26;
          const attackRange = kind === 'siege' ? 4.4 : 2.4;
          const lateral = i === 0 ? -1.1 : 1.1;
          const x = nexus.x + fx * (3.2 + i * 1.4) + rx * lateral;
          const z = nexus.z + fz * (3.2 + i * 1.4) + rz * lateral;
          const yaw = Math.atan2(p1.x - x, p1.z - z);
          mb.minions.push({
            id: mb.nextMinionId++,
            team,
            faction,
            kind,
            lane,
            x,
            z,
            yaw,
            hp: maxHp,
            maxHp,
            atk,
            attackRange,
            attackCooldown: 0.4,
            attackAnimTimer: 0,
            waypointIndex: 1,
            hitCooldownP1: 0,
            hitCooldownP2: 0,
          });
          teamCount += 1;
        }
      }
    };

    spawnTeamWave(1);
    spawnTeamWave(2);

    const t1Nexus = mb.towers.find((t) => t.id === 't1_nexus');
    if (t1Nexus && t1Nexus.alive && (mb.waveIndex === 1 || isSiegeWave)) {
      _mobaEffectPos.set(t1Nexus.x + 3, 2.2, t1Nexus.z - 3);
      const factionLabel =
        mb.team1Faction === 'marine' ? '⚓ LÍNH HẢI QUÂN 3 ĐƯỜNG' : '🏴‍☠️ LÍNH HẢI TẶC 3 ĐƯỜNG';
      this.spawnFloatingText(
        _mobaEffectPos,
        isSiegeWave ? `💣 ĐỢT ${mb.waveIndex}: XE PHÁO 3 ĐƯỜNG XUẤT KÍCH!` : `⚔️ ĐỢT ${mb.waveIndex}: ${factionLabel}!`,
        isSiegeWave ? '#facc15' : '#38bdf8',
        1.08
      );
    }
  }

  private handleMobaTowerDestroyed(tower: MobaTowerInternal, killerTeam: 1 | 2): boolean {
    const tb = this.tacticalBattlefield;
    const mb = this.mobaBattlefield;
    tower.hp = 0;
    tower.alive = false;
    tower.targetingHero = false;
    tower.targetPos = null;
    tower.fireFlash = 0;
    tower.heroAggroTimer = 0;
    tower.consecutiveHeroHits = 0;
    if (tower.team === 2) {
      this.mobaStats.p1TowersDestroyed += 1;
    } else {
      this.mobaStats.p2TowersDestroyed += 1;
    }

    if (tower.tier === 'nexus') {
      if (tower.team === 1) {
        tb.team1Base.hp = 0;
        tb.team1Base.turretActive = false;
      } else {
        tb.team2Base.hp = 0;
        tb.team2Base.turretActive = false;
      }
      this.triggerStrongholdVictory(killerTeam);
      return true;
    }

    _mobaEffectPos.set(tower.x, 2.2, tower.z);
    this.vfx.spawnFireExplosion(_mobaEffectPos, 0xf97316, 2);
    this.vfx.spawnRockDebris(_mobaEffectPos, 16, 0xfbc024, 1.4);
    this.vfx.spawnShockwave(_mobaEffectPos, 0xfbc024, 1, 10, 0.55);
    this.sound.playFinisherBoom();
    this.cameraRig.addTrauma(0.72);

    if (killerTeam === 1) {
      mb.p1TacticalGold += 180;
      tb.team1Score = Math.min(tb.maxScore, tb.team1Score + 35);
      if (this.p1) this.grantFighterRage(this.p1, 28);
      this.showBanner(
        '💥 PHÁ HỦY TRỤ ĐỊCH! (+180G)',
        `${tower.label.toUpperCase()} ĐÃ SỤP ĐỔ · +35 ĐIỂM CHIẾN THUẬT · GỠ GIÁP TRỤ CHÍNH!`,
        '#fde047'
      );
      this.spawnFloatingText(_mobaEffectPos, '💥 PHÁ HỦY TRỤ ĐỊCH! (+180G)', '#fde047', 1.32, '+35 ĐIỂM');
    } else {
      tb.team2Score = Math.min(tb.maxScore, tb.team2Score + 35);
      if (this.p2) this.grantFighterRage(this.p2, 28);
      this.showBanner('⚠️ TRỤ PHE TA BỊ PHÁ HỦY!', `${tower.label.toUpperCase()} ĐÃ SỤP ĐỔ!`, '#ef4444');
      this.spawnFloatingText(_mobaEffectPos, '💥 TRỤ PHE TA SỤP ĐỔ!', '#ef4444', 1.24);
    }
    return false;
  }

  private isMobaInnerTowerTier(tier: MobaTowerTier): boolean {
    return tier === 'inner_top' || tier === 'inner_mid' || tier === 'inner_bot';
  }

  private isMobaNexusFortified(team: 1 | 2): boolean {
    return (
      this.mobaBattlefield.towers.filter((t) => t.team === team && this.isMobaInnerTowerTier(t.tier) && t.alive)
        .length >= 3
    );
  }

  private getMobaLaneLabel(lane: MobaLaneId): string {
    return lane === 'top' ? 'ĐƯỜNG TRÊN' : lane === 'bot' ? 'ĐƯỜNG DƯỚI' : 'ĐƯỜNG GIỮA';
  }

  private updateMobaBuffsAndEvolution(dt: number): void {
    const mb = this.mobaBattlefield;
    if (!mb.active) return;

    if (!mb.kingKongEvolved15Min && this.roundTimer >= 900) {
      mb.kingKongEvolved15Min = true;
      const boss = mb.monsters.find((m) => m.id === 'king_kong');
      if (boss) {
        boss.evolved15Min = true;
        boss.name = 'Bạo Chúa Oars Bóng Đêm (15p)';
        const prevMax = Math.max(1, boss.maxHp);
        boss.maxHp = 7800;
        boss.atk = 135;
        if (boss.alive) {
          boss.hp = Math.min(boss.maxHp, Math.max(boss.hp, Math.round((boss.hp / prevMax) * boss.maxHp)));
        }
        _mobaEffectPos.set(boss.x, 1.8, boss.z);
        _mobaStartPos.set(boss.x, 26, boss.z);
        this.vfx.spawnConquerorSkySplit(_mobaStartPos, _mobaEffectPos, 0xfacc15);
        this.vfx.spawnHakiLightningBurst(_mobaEffectPos, 12, 0xa855f7);
        this.vfx.spawnEnergyPillar(_mobaEffectPos, 0xfacc15, 4.2, 34, 1.35);
      }
      this.sound.playThunder();
      this.cameraRig.addTrauma(0.75);
      this.showBanner(
        '👹⚠️ PHÚT 15: BẠO CHÚA OARS BÓNG ĐÊM THỨC TỈNH!',
        'HẠ OARS NHẬN +45% TỔNG DAM · +25% XUYÊN GIÁP · TRIỆU HỒI OARS TIÊN PHONG!',
        '#facc15'
      );
      this.emitHudImmediate();
    }

    const tickBuffs = (list: MobaActiveBuffHud[]): MobaActiveBuffHud[] => {
      for (const b of list) {
        b.remainingSec = Math.max(0, b.remainingSec - dt);
      }
      return list.filter((b) => b.remainingSec > 0);
    };
    mb.team1Buffs = tickBuffs(mb.team1Buffs);
    mb.team2Buffs = tickBuffs(mb.team2Buffs);

    const skillSlots: SkillSlot[] = ['U_neutral', 'W_U', 'S_U', 'I_neutral', 'W_I', 'S_I'];
    const applyTeamBuffRegen = (team: 1 | 2, squad: Fighter[]): void => {
      const mods = this.getMobaTeamBuffMods(team);
      if (mods.ragePerSec <= 0 && mods.cdrBonus <= 0) return;
      for (const f of squad) {
        if (f.hp <= 0 || f.state === 'ko') continue;
        if (mods.ragePerSec > 0) f.addRage(mods.ragePerSec * dt);
        if (mods.cdrBonus > 0) {
          for (const slot of skillSlots) {
            if (f.cooldowns[slot] > 0) {
              f.cooldowns[slot] = Math.max(0, f.cooldowns[slot] - mods.cdrBonus * dt);
            }
          }
        }
      }
    };
    applyTeamBuffRegen(1, this.p1Squad);
    applyTeamBuffRegen(2, this.p2Squad);
  }

  private updateMobaHealthRelics(dt: number): void {
    const mb = this.mobaBattlefield;
    if (!mb.active) return;
    const allHeroes = [...this.p1Squad, ...this.p2Squad];
    for (const relic of mb.healthRelics) {
      if (!relic.available) {
        relic.respawnSec = Math.max(0, relic.respawnSec - dt);
        if (relic.respawnSec <= 0) relic.available = true;
      } else {
        for (const hero of allHeroes) {
          if (hero.hp <= 0 || hero.state === 'ko' || hero.hp >= hero.maxHp * 0.99) continue;
          if (Math.hypot(hero.position.x - relic.x, hero.position.z - relic.z) <= 2.4) {
            const heal = Math.round(hero.maxHp * 0.22);
            hero.hp = Math.min(hero.maxHp, hero.hp + heal);
            hero.trailHp = Math.max(hero.trailHp, hero.hp);
            hero.stamina = Math.min(hero.maxStamina, hero.stamina + hero.maxStamina * 0.25);
            relic.available = false;
            relic.respawnSec = 45;
            _mobaEffectPos.set(relic.x, 1.2, relic.z);
            this.vfx.spawnShipHealBurst(_mobaEffectPos, 0x10b981);
            if (hero === this.p1) {
              this.sound.playTransformBurst(0.6);
              this.spawnFloatingText(_mobaEffectPos, `+${heal} HP HỒI PHỤC!`, '#34d399', 1.12, '+22% MÁU TỐI ĐA');
            }
            break;
          }
        }
      }
    }
  }

  private handleMobaMonsterSlain(monster: MobaMonsterInternal, killer: Fighter): void {
    const tb = this.tacticalBattlefield;
    const mb = this.mobaBattlefield;
    const killerTeam = killer.slot;

    monster.hp = 0;
    monster.alive = false;
    monster.inCombat = false;
    monster.aggroFighter = null;
    monster.respawnSec = monster.respawnIntervalSec;
    monster.x = monster.homeX;
    monster.z = monster.homeZ;

    const meta = this.mobaHeroMeta.get(killer);
    if (meta) {
      meta.xp += monster.kind === 'king_kong' ? 280 : monster.kind === 'sea_dragon' ? 200 : 110;
    }

    _mobaEffectPos.set(monster.homeX, 2, monster.homeZ);
    const fxColor =
      monster.kind === 'king_kong'
        ? monster.evolved15Min
          ? 0xfacc15
          : 0xa855f7
        : monster.kind === 'sea_dragon'
          ? 0xf59e0b
          : monster.kind === 'red_buff'
            ? 0xef4444
            : 0x38bdf8;
    this.vfx.spawnFireExplosion(_mobaEffectPos, fxColor, monster.kind === 'king_kong' ? 2.1 : 1.35);
    this.vfx.spawnShockwave(_mobaEffectPos, fxColor, 1, monster.kind === 'king_kong' ? 11 : 7.5, 0.55);
    this.sound.playFinisherBoom();
    this.cameraRig.addTrauma(monster.kind === 'king_kong' ? 0.65 : 0.32);

    if (monster.kind === 'king_kong') {
      if (monster.evolved15Min) {
        if (killerTeam === 1) {
          mb.p1TacticalGold += 650;
          tb.team1Score = Math.min(tb.maxScore, tb.team1Score + 50);
        } else {
          tb.team2Score = Math.min(tb.maxScore, tb.team2Score + 50);
        }
        this.grantMobaTeamBuff(killerTeam, {
          id: 'king_kong_15m',
          label: '👑 Bạo Chúa Oars +45% DAM',
          remainingSec: 120,
          colorHex: '#facc15',
        });
        this.spawnKingKongVanguard(killerTeam, true);
        this.showBanner(
          killerTeam === 1 ? '👑 ĐÃ HẠ BẠO CHÚA OARS 15P! (+650G)' : '⚠️ ĐỊCH ĐÃ HẠ BẠO CHÚA OARS 15P!',
          '+45% TỔNG DAM · +25% Xuyên Giáp · Oars Khổng Lồ Phá Trụ!',
          killerTeam === 1 ? '#facc15' : '#ef4444'
        );
      } else {
        if (killerTeam === 1) {
          mb.p1TacticalGold += 350;
          tb.team1Score = Math.min(tb.maxScore, tb.team1Score + 25);
        } else {
          tb.team2Score = Math.min(tb.maxScore, tb.team2Score + 25);
        }
        this.grantMobaTeamBuff(killerTeam, {
          id: 'king_kong',
          label: '👹 Ma Lực Oars +25% DAM',
          remainingSec: 90,
          colorHex: '#a855f7',
        });
        this.spawnKingKongVanguard(killerTeam, false);
        this.showBanner(
          killerTeam === 1 ? '👹 ĐÃ HẠ MA NHÂN OARS! (+350G)' : '⚠️ ĐỊCH ĐÃ HẠ MA NHÂN OARS!',
          '+25% DAM · +15% Hút Máu · Triệu hồi Oars Tiên Phong đẩy trụ!',
          killerTeam === 1 ? '#c084fc' : '#ef4444'
        );
      }
      if (killerTeam === 1 && this.p1) this.grantFighterRage(this.p1, 45);
      else if (killerTeam === 2 && this.p2) this.grantFighterRage(this.p2, 45);
    } else if (monster.kind === 'sea_dragon') {
      if (killerTeam === 1) {
        mb.p1TacticalGold += 250;
        tb.team1Score = Math.min(tb.maxScore, tb.team1Score + 18);
      } else {
        tb.team2Score = Math.min(tb.maxScore, tb.team2Score + 18);
      }
      this.grantMobaTeamBuff(killerTeam, {
        id: 'sea_dragon',
        label: '🐍 Hải Vương Tập 1 +18% ST',
        remainingSec: 90,
        colorHex: '#14b8a6',
      });
      this.showBanner(
        killerTeam === 1 ? '🐍 ĐÃ HẠ HẢI VƯƠNG TẬP 1! (+250G)' : '⚠️ ĐỊCH ĐÃ HẠ HẢI VƯƠNG TẬP 1!',
        '+18% ST Kỹ Năng · +12% Tốc Chạy (90s)!',
        killerTeam === 1 ? '#14b8a6' : '#ef4444'
      );
      if (killerTeam === 1 && this.p1) this.grantFighterRage(this.p1, 30);
    } else if (monster.kind === 'red_buff') {
      if (killerTeam === 1) mb.p1TacticalGold += 120;
      this.grantMobaTeamBuff(killerTeam, {
        id: 'red_buff',
        label: '🔥 Bùa Đỏ',
        remainingSec: 70,
        colorHex: '#ef4444',
      });
      this.spawnFloatingText(
        _mobaEffectPos,
        killerTeam === 1 ? '🔥 BÙA ĐỎ! (+120G)' : '🔥 ĐỊCH ĂN BÙA ĐỎ!',
        '#ef4444',
        1.18,
        '+22% CÔNG & ĐỐT CHÁY (70s)'
      );
      if (killerTeam === 1 && this.p1) this.grantFighterRage(this.p1, 18);
    } else if (monster.kind === 'blue_buff') {
      if (killerTeam === 1) mb.p1TacticalGold += 120;
      this.grantMobaTeamBuff(killerTeam, {
        id: 'blue_buff',
        label: '⚡ Bùa Xanh',
        remainingSec: 70,
        colorHex: '#38bdf8',
      });
      this.spawnFloatingText(
        _mobaEffectPos,
        killerTeam === 1 ? '⚡ BÙA XANH! (+120G)' : '⚡ ĐỊCH ĂN BÙA XANH!',
        '#38bdf8',
        1.18,
        '+25% GIẢM HỒI CHIÊU & +28 NỘ/S'
      );
      if (killerTeam === 1 && this.p1) this.grantFighterRage(this.p1, 35);
    }

    this.emitHudImmediate();
  }

  private updateMobaJungleMonsters(dt: number): boolean {
    const mb = this.mobaBattlefield;
    const tb = this.tacticalBattlefield;
    if (!mb.active) return false;
    const allHeroes = [...this.p1Squad, ...this.p2Squad];

    for (const monster of mb.monsters) {
      if (monster.hitCooldownP1 > 0) monster.hitCooldownP1 = Math.max(0, monster.hitCooldownP1 - dt);
      if (monster.hitCooldownP2 > 0) monster.hitCooldownP2 = Math.max(0, monster.hitCooldownP2 - dt);
      if (monster.attackCooldown > 0) monster.attackCooldown = Math.max(0, monster.attackCooldown - dt);

      if (!monster.alive) {
        monster.respawnSec = Math.max(0, monster.respawnSec - dt);
        if (monster.respawnSec <= 0) {
          monster.alive = true;
          if (monster.id === 'king_kong' && mb.kingKongEvolved15Min) {
            monster.evolved15Min = true;
            monster.name = 'Bạo Chúa Oars Bóng Đêm (15p)';
            monster.maxHp = 7800;
            monster.atk = 135;
          }
          monster.hp = monster.maxHp;
          monster.x = monster.homeX;
          monster.z = monster.homeZ;
          monster.inCombat = false;
          monster.aggroFighter = null;
          _mobaEffectPos.set(monster.x, 1.5, monster.z);
          if (monster.kind === 'king_kong' || monster.kind === 'sea_dragon') {
            this.vfx.spawnEnergyPillar(_mobaEffectPos, monster.kind === 'king_kong' ? 0xa855f7 : 0x14b8a6, 3, 22, 0.9);
            this.spawnFloatingText(
              _mobaEffectPos,
              monster.kind === 'king_kong'
                ? monster.evolved15Min
                  ? '👑 BẠO CHÚA OARS 15P ĐÃ XUẤT HIỆN!'
                  : '👹 MA NHÂN OARS ĐÃ XUẤT HIỆN!'
                : '🐍 HẢI VƯƠNG TẬP 1 ĐÃ XUẤT HIỆN!',
              monster.kind === 'king_kong' ? '#c084fc' : '#2dd4bf',
              1.18
            );
          }
        }
        continue;
      }

      for (const hero of allHeroes) {
        const atk = hero.activeAttack;
        if (!atk || hero.hp <= 0 || hero.state === 'ko' || atk.elapsed < atk.startupSec * 0.5) continue;
        const isTeam1 = hero.slot === 1;
        if (!atk.targeted && (isTeam1 ? monster.hitCooldownP1 : monster.hitCooldownP2) > 0) continue;
        const reach = (atk.range ?? 3.5) + (monster.kind === 'king_kong' ? 3.2 : 2.5);
        if (atk.targeted ? !this.claimUltimateHit(atk,monster,monster) : Math.hypot(hero.position.x - monster.x, hero.position.z - monster.z) > reach) continue;
        if (isTeam1) monster.hitCooldownP1 = 0.26;
        else monster.hitCooldownP2 = 0.26;

        const mods = this.getMobaTeamBuffMods(hero.slot);
        let dmg = Math.max(75, Math.round(atk.damage * hero.currentForm.multipliers.damage * mods.damageMult * 1.1));
        if (atk.targeted) dmg=Math.round(pulseDamage(atk.targeted.cast.spec,dmg,atk.targeted.damageBeat)*(atk.targeted.cast.share??1));
        monster.hp = Math.max(0, monster.hp - dmg);
        monster.inCombat = true;
        monster.aggroFighter = hero;
        _mobaEffectPos.set(monster.x, 1.8, monster.z);
        this.vfx.spawnHitBurst(_mobaEffectPos, !!atk.isUltimate, isTeam1 ? 0x38bdf8 : 0xf97316, false);
        if (hero === this.p1) {
          this.sound.playPunchHeavy();
          this.spawnFloatingText(_mobaEffectPos, `-${dmg}`, '#fde047', 1);
        }
        if (monster.hp <= 0) {
          this.handleMobaMonsterSlain(monster, hero);
          break;
        }
      }

      if (!monster.alive) continue;

      const target = monster.aggroFighter;
      if (
        target !== null &&
        target.hp > 0 &&
        target.state !== 'ko' &&
        Math.hypot(target.position.x - monster.homeX, target.position.z - monster.homeZ) <= 10
      ) {
        const dx = target.position.x - monster.x;
        const dz = target.position.z - monster.z;
        const dist = Math.max(0.01, Math.hypot(dx, dz));
        monster.yaw = Math.atan2(dx, dz);
        if (dist <= (monster.kind === 'king_kong' ? 3.6 : 3)) {
          if (monster.attackCooldown <= 0) {
            monster.attackCooldown = 1.35;
            if (target.state !== 'dash' && target.invulnTimer <= 0) {
              const blockMult = target.isBlocking ? 0.5 : 1;
              const dmg = Math.max(15, Math.round(monster.atk * blockMult));
              target.hp = Math.max(0, target.hp - dmg);
              target.timeSinceDamaged = 0;
              if (target === this.p1) tb.p1LastDamagedAt = this.elapsed;
              else if (target === this.p2) tb.p2LastDamagedAt = this.elapsed;
              _mobaEffectPos.set(target.position.x, 1.2, target.position.z);
              this.vfx.spawnShockwave(_mobaEffectPos, monster.kind === 'king_kong' ? 0xa855f7 : 0xf59e0b, 0.6, 4.2, 0.28);
              if (target === this.p1) {
                this.spawnFloatingText(_mobaEffectPos, `-${dmg} QUÁI RỪNG`, '#f97316', 1);
              }
              if (target.hp <= 0) {
                if (target === this.p1 || target === this.p2) {
                  this.handleRoundKO(target === this.p1 ? this.p2 : this.p1, target);
                  return true;
                }
                this.koMobaLaneHero(target, null);
              }
            }
          }
        } else {
          const speed = monster.kind === 'king_kong' ? 4.2 : 4.8;
          monster.x += (dx / dist) * speed * dt;
          monster.z += (dz / dist) * speed * dt;
        }
      } else {
        monster.aggroFighter = null;
        monster.inCombat = false;
        const dx = monster.homeX - monster.x;
        const dz = monster.homeZ - monster.z;
        const dist = Math.hypot(dx, dz);
        if (dist > 0.25) {
          monster.yaw = Math.atan2(dx, dz);
          const step = Math.min(dist, 6.2 * dt);
          monster.x += (dx / dist) * step;
          monster.z += (dz / dist) * step;
        } else {
          monster.x = monster.homeX;
          monster.z = monster.homeZ;
        }
        if (monster.hp < monster.maxHp) {
          monster.hp = Math.min(monster.maxHp, monster.hp + monster.maxHp * 0.18 * dt);
        }
      }
    }
    return false;
  }

  private updateMobaVanguardBeasts(dt: number): boolean {
    const mb = this.mobaBattlefield;
    const tb = this.tacticalBattlefield;
    if (!mb.active || mb.vanguardBeasts.length === 0) return false;
    const r = tb.arenaRadius;
    const allHeroes = [...this.p1Squad, ...this.p2Squad];

    for (const beast of mb.vanguardBeasts) {
      if (beast.hp <= 0) continue;
      if (beast.attackCooldown > 0) beast.attackCooldown = Math.max(0, beast.attackCooldown - dt);
      if (beast.hitCooldownP1 > 0) beast.hitCooldownP1 = Math.max(0, beast.hitCooldownP1 - dt);
      if (beast.hitCooldownP2 > 0) beast.hitCooldownP2 = Math.max(0, beast.hitCooldownP2 - dt);
      const enemyTeam: 1 | 2 = beast.team === 1 ? 2 : 1;

      for (const hero of allHeroes) {
        if (
          hero.slot !== enemyTeam ||
          !hero.activeAttack ||
          hero.hp <= 0 ||
          hero.state === 'ko' ||
          hero.activeAttack.elapsed < hero.activeAttack.startupSec * 0.5 ||
          (hero.slot === 1 ? beast.hitCooldownP1 : beast.hitCooldownP2) > 0
        ) {
          continue;
        }
        const reach = (hero.activeAttack.range ?? 3.5) + 2.8;
        if (Math.hypot(hero.position.x - beast.x, hero.position.z - beast.z) > reach) continue;
        if (hero.slot === 1) beast.hitCooldownP1 = 0.28;
        else beast.hitCooldownP2 = 0.28;
        const dmg = Math.max(80, Math.round(hero.activeAttack.damage * hero.currentForm.multipliers.damage));
        beast.hp = Math.max(0, beast.hp - dmg);
        _mobaEffectPos.set(beast.x, 2, beast.z);
        this.vfx.spawnHitBurst(_mobaEffectPos, false, hero.slot === 1 ? 0x38bdf8 : 0xf97316, false);
        if (beast.hp <= 0) {
          this.vfx.spawnFireExplosion(_mobaEffectPos, 0xa855f7, 1.4);
          if (hero.slot === 1) {
            mb.p1TacticalGold += 160;
            this.spawnFloatingText(_mobaEffectPos, '💥 HẠ OARS TIÊN PHONG! (+160G)', '#fde047', 1.15);
          }
          break;
        }
      }

      if (beast.hp <= 0) continue;

      let targetTower: MobaTowerInternal | null = null;
      let towerDist = 9;
      for (const t of mb.towers) {
        if (!t.alive || t.team !== enemyTeam) continue;
        const d = Math.hypot(t.x - beast.x, t.z - beast.z);
        if (d < towerDist) {
          towerDist = d;
          targetTower = t;
        }
      }

      let targetMinion: MobaMinionInternal | null = null;
      let minionDist = 5.5;
      if (!targetTower) {
        for (const m of mb.minions) {
          if (m.team !== enemyTeam || m.hp <= 0) continue;
          const d = Math.hypot(m.x - beast.x, m.z - beast.z);
          if (d < minionDist) {
            minionDist = d;
            targetMinion = m;
          }
        }
      }

      const speed = beast.isSupreme ? 5.6 : 5;
      if (targetTower) {
        const dx = targetTower.x - beast.x;
        const dz = targetTower.z - beast.z;
        const dist = Math.max(0.01, towerDist);
        beast.yaw = Math.atan2(dx, dz);
        if (dist <= (targetTower.tier === 'nexus' ? 5.4 : 4.2)) {
          if (beast.attackCooldown <= 0) {
            beast.attackCooldown = 1.25;
            let dmg = Math.round(beast.atk * 1.8);
            if (targetTower.tier === 'nexus' && this.isMobaNexusFortified(targetTower.team)) {
              dmg = Math.max(30, Math.round(dmg * 0.35));
            }
            targetTower.hp = Math.max(0, targetTower.hp - dmg);
            targetTower.underAttackTimer = Math.max(targetTower.underAttackTimer, 0.7);
            _mobaEffectPos.set(targetTower.x, 2.2, targetTower.z);
            this.vfx.spawnShockwave(_mobaEffectPos, beast.isSupreme ? 0xfacc15 : 0xa855f7, 0.9, 6.8, 0.36);
            this.vfx.spawnRockDebris(_mobaEffectPos, 8, 0xfbc024, 1.1);
            if (targetTower.hp <= 0 && this.handleMobaTowerDestroyed(targetTower, beast.team)) return true;
          }
        } else {
          beast.x += (dx / dist) * speed * dt;
          beast.z += (dz / dist) * speed * dt;
        }
      } else if (targetMinion) {
        const dx = targetMinion.x - beast.x;
        const dz = targetMinion.z - beast.z;
        const dist = Math.max(0.01, minionDist);
        beast.yaw = Math.atan2(dx, dz);
        if (dist <= 3.2) {
          if (beast.attackCooldown <= 0) {
            beast.attackCooldown = 1.05;
            targetMinion.hp -= beast.atk;
            _mobaEffectPos.set(targetMinion.x, 1.2, targetMinion.z);
            this.vfx.spawnShockwave(_mobaEffectPos, 0xa855f7, 0.5, 3.6, 0.24);
          }
        } else {
          beast.x += (dx / dist) * speed * dt;
          beast.z += (dz / dist) * speed * dt;
        }
      } else {
        const waypoints = this.getMobaLaneWaypoints(beast.team, 'mid', r);
        const wp = waypoints[Math.min(beast.waypointIndex, waypoints.length - 1)];
        const dx = wp.x - beast.x;
        const dz = wp.z - beast.z;
        const dist = Math.hypot(dx, dz);
        if (dist <= 2.8 && beast.waypointIndex < waypoints.length - 1) {
          beast.waypointIndex += 1;
        }
        if (dist > 0.1) {
          beast.yaw = Math.atan2(dx, dz);
          beast.x += (dx / dist) * speed * dt;
          beast.z += (dz / dist) * speed * dt;
        }
      }
    }

    if (mb.vanguardBeasts.some((b) => b.hp <= 0)) {
      mb.vanguardBeasts = mb.vanguardBeasts.filter((b) => b.hp > 0);
    }
    return false;
  }

  private koMobaLaneHero(victim: Fighter, killer: Fighter | null): void {
    const tb = this.tacticalBattlefield;
    const mb = this.mobaBattlefield;
    if (victim.state === 'ko') return;
    victim.hp = 0;
    victim.state = 'ko';
    victim.activeAttack = null;
    victim.elasticLimbs?.cancelAll();
    victim.stopGuard();
    victim.rig.setLimbStretch('none', 1);
    victim.velocity.set(0, 0, 0);

    const meta = this.mobaHeroMeta.get(victim);
    if (meta) meta.respawnSec = 8;

    if (victim.slot === 2) {
      this.mobaStats.p1Kills += 1;
      this.mobaStats.p2Deaths += 1;
      tb.team1Score = Math.min(tb.maxScore, tb.team1Score + 14);
      if (killer === this.p1) {
        this.mobaStats.p1Streak += 1;
        mb.p1TacticalGold += 300;
        if (this.p1) this.grantFighterRage(this.p1, 35);
        this.spawnFloatingText(
          victim.position,
          `⚔️ GANK HẠ GỤC ${victim.spec.name.toUpperCase()}! (+300G)`,
          '#fde047',
          1.22,
          '+35 NỘ'
        );
      } else {
        if (this.p1 && Math.hypot(this.p1.position.x - victim.position.x, this.p1.position.z - victim.position.z) <= 14) {
          this.mobaStats.p1Assists += 1;
          mb.p1TacticalGold += 120;
        }
        this.spawnFloatingText(
          victim.position,
          `⚔️ ĐỒNG ĐỘI HẠ ${victim.spec.name.toUpperCase()}!`,
          '#38bdf8',
          1.08
        );
      }
      if (killer) {
        const kMeta = this.mobaHeroMeta.get(killer);
        if (kMeta) kMeta.xp += 220;
      }
    } else {
      this.mobaStats.p2Kills += 1;
      this.mobaStats.p1Deaths += 1;
      tb.team2Score = Math.min(tb.maxScore, tb.team2Score + 14);
      this.spawnFloatingText(
        victim.position,
        `⚠️ ĐỒNG ĐỘI ${victim.spec.name.toUpperCase()} BỊ HẠ!`,
        '#ef4444',
        1.08,
        'HỒI SINH SAU 8s'
      );
      if (killer) {
        const kMeta = this.mobaHeroMeta.get(killer);
        if (kMeta) kMeta.xp += 220;
      }
    }

    this.vfx.spawnJumpForceTagBurst(victim.position, victim.getFormAccentHex());
    this.syncSquadVisibility();
    this.recomputeTacticalGrade();
  }

  private updateMobaSquadLaneAi(dt: number): boolean {
    const mb = this.mobaBattlefield;
    const tb = this.tacticalBattlefield;
    if (!mb.active || !this.p1 || !this.p2) return false;

    const r = tb.arenaRadius;
    const allHeroes = [...this.p1Squad, ...this.p2Squad];
    const defaultLanes: MobaLaneId[] = ['mid', 'top', 'bot'];

    for (const hero of allHeroes) {
      let meta = this.mobaHeroMeta.get(hero);
      if (!meta) {
        const isTeam1 = hero.slot === 1;
        const squad = isTeam1 ? this.p1Squad : this.p2Squad;
        const idx = Math.max(0, squad.indexOf(hero));
        meta = {
          slotKey: `${isTeam1 ? 'p1' : 'p2'}_${idx}`,
          team: hero.slot,
          lane: defaultLanes[idx] ?? 'mid',
          level: 1,
          xp: 0,
          respawnSec: 0,
          aiAttackCooldown: 0.4,
          hitCooldownP1: 0,
          hitCooldownP2: 0,
          inBush: false,
        };
        this.mobaHeroMeta.set(hero, meta);
      }
      if (meta.hitCooldownP1 > 0) meta.hitCooldownP1 = Math.max(0, meta.hitCooldownP1 - dt);
      if (meta.hitCooldownP2 > 0) meta.hitCooldownP2 = Math.max(0, meta.hitCooldownP2 - dt);
      if (meta.aiAttackCooldown > 0) meta.aiAttackCooldown = Math.max(0, meta.aiAttackCooldown - dt);
      if (hero.hp > 0 && hero.state !== 'ko') {
        meta.xp += 12 * dt;
        meta.level = Math.min(15, 1 + Math.floor(meta.xp / 140));
        meta.inBush = mb.bushes.some((b) => Math.hypot(hero.position.x - b.x, hero.position.z - b.z) <= b.radius);
      } else {
        meta.inBush = false;
      }
    }

    const applyPlayerHitOnBenchHeroes = (attacker: Fighter, enemySquad: Fighter[]): void => {
      const atk = attacker.activeAttack;
      if (!atk || attacker.hp <= 0 || attacker.state === 'ko' || atk.elapsed < atk.startupSec * 0.5) return;
      const isP1 = attacker === this.p1;
      const reach = (atk.range ?? 3.5) + 1.9+attacker.flowerReach;
      const mods = this.getMobaTeamBuffMods(attacker.slot);
      let dmg = Math.max(70, Math.round(atk.damage * attacker.currentForm.multipliers.damage * mods.damageMult));
      if (atk.targeted) dmg=Math.round(pulseDamage(atk.targeted.cast.spec,dmg,atk.targeted.damageBeat)*(atk.targeted.cast.share??1));
      for (const enemy of enemySquad) {
        if (enemy === this.p1 || enemy === this.p2 || enemy.untargetable || enemy.hp <= 0 || enemy.state === 'ko') continue;
        const meta = this.mobaHeroMeta.get(enemy);
        if (!meta) continue;
        if (!atk.targeted && (isP1 ? meta.hitCooldownP1 : meta.hitCooldownP2) > 0) continue;
        if (atk.targeted ? !this.claimUltimateHit(atk,enemy,enemy.position) : Math.hypot(enemy.position.x - attacker.position.x, enemy.position.z - attacker.position.z) > reach) continue;
        if (isP1) meta.hitCooldownP1 = 0.28;
        else meta.hitCooldownP2 = 0.28;
        const dealt=atk.targeted?ultimateDamage(atk.targeted.cast,enemy.position,attacker,enemy,dmg):dmg;
        const hpBefore=enemy.hp;
        enemy.hp = Math.max(0, enemy.hp - enemy.incomingDamage(dealt+attacker.flowerBonus(enemy)+(atk.targeted?0:attacker.styleBonus(enemy)),true));
        if(hpBefore>enemy.hp){
          attacker.onFlowerHit(enemy);
          attacker.styleHit(enemy,hpBefore,atk.skillSlot,atk.targeted?.cast,atk.targeted?.damageBeat);
        }
        if(hpBefore>enemy.hp)attacker.recordHeroHit(!!atk.isUltimate,enemy.hp<=0,hpBefore-enemy.hp,atk.skillSlot,
          Math.hypot(enemy.position.x-attacker.position.x,enemy.position.z-attacker.position.z));
        if(atk.targeted){
          this.steps.hit(attacker,enemy);
          this.rewardUltimateHit(attacker,enemy,hpBefore-enemy.hp);
        }
        if (atk.targeted && enemy.hp>0 && !atk.targeted.controlled.has(enemy)) {
          atk.targeted.controlled.add(enemy);
          this.applyDuelUltimateControl(enemy,atk.targeted.cast,atk.targeted.damageBeat);
        }
        enemy.timeSinceDamaged = 0;
        _mobaEffectPos.set(enemy.position.x, 1.4, enemy.position.z);
        this.vfx.spawnHitBurst(_mobaEffectPos, !!atk.isUltimate, isP1 ? 0x38bdf8 : 0xf97316, false);
        if (isP1) {
          this.sound.playPunchHeavy();
          this.spawnFloatingText(_mobaEffectPos, `-${dealt}`, '#fde047', 1.05);
        }
        if (enemy.hp <= 0) this.koMobaLaneHero(enemy, attacker);
      }
    };
    applyPlayerHitOnBenchHeroes(this.p1, this.p2Squad);
    applyPlayerHitOnBenchHeroes(this.p2, this.p1Squad);

    const stepLaneAiHero = (hero: Fighter): boolean => {
      if (
        hero === this.p1 ||
        hero === this.p2 ||
        this.p1Assist?.fighter === hero ||
        this.p2Assist?.fighter === hero ||
        this.tripleTeamUltVisual?.flankers.includes(hero)
      ) {
        return false;
      }
      const meta = this.mobaHeroMeta.get(hero);
      if (!meta) return false;
      const ownBase = hero.slot === 1 ? tb.team1Base : tb.team2Base;
      const enemyTeam: 1 | 2 = hero.slot === 1 ? 2 : 1;
      const enemySquad = enemyTeam === 1 ? this.p1Squad : this.p2Squad;

      if (hero.hp <= 0 || hero.state === 'ko') {
        if (meta.respawnSec <= 0) meta.respawnSec = 8;
        meta.respawnSec = Math.max(0, meta.respawnSec - dt);
        if (meta.respawnSec <= 0) {
          hero.hp = hero.maxHp;
          hero.trailHp = hero.maxHp;
          hero.stamina = hero.maxStamina;
          hero.state = 'idle';
          hero.stateTimer = 0;
          hero.activeAttack = null;
          hero.velocity.set(0, 0, 0);
          hero.invulnTimer = 1.6;
          const sx = ownBase.x + (hero.slot === 1 ? 3.4 : -3.4);
          const sz = ownBase.z + (hero.slot === 1 ? -3.4 : 3.4);
          hero.position.set(sx, 0, sz);
          hero.rig.root.position.copy(hero.position);
          this.vfx.spawnEnergyPillar(hero.position, hero.slot === 1 ? 0x38bdf8 : 0xef4444, 2.2, 16, 0.7);
          this.syncSquadVisibility();
        }
        return false;
      }

      if (Math.hypot(hero.position.x - ownBase.x, hero.position.z - ownBase.z) <= 7.2 && ownBase.hp > 0) {
        hero.hp = Math.min(hero.maxHp, hero.hp + hero.maxHp * 0.08 * dt);
        hero.trailHp = Math.max(hero.trailHp, hero.hp);
        hero.stamina = Math.min(hero.maxStamina, hero.stamina + 30 * dt);
      }

      _mobaLaneMoveVec.set(0, 0, 0);
      const hpRatio = hero.hp / Math.max(1, hero.maxHp);
      let lookTarget: Fighter = enemyTeam === 1 ? this.p1 : this.p2;

      const steerTo = (tx: number, tz: number, stopDist: number): boolean => {
        const dx = tx - hero.position.x;
        const dz = tz - hero.position.z;
        const dist = Math.hypot(dx, dz);
        if (dist <= stopDist) return true;
        _mobaLaneMoveVec.set(dx / dist, 0, dz / dist);
        return false;
      };

      let retreatingFromTower = false;
      for (const t of mb.towers) {
        if (
          t.alive &&
          t.team === enemyTeam &&
          Math.hypot(hero.position.x - t.x, hero.position.z - t.z) <= t.attackRange + 0.6
        ) {
          const hasAllyShield =
            mb.minions.some((m) => m.team === hero.slot && m.hp > 0 && Math.hypot(m.x - t.x, m.z - t.z) <= t.attackRange - 0.2) ||
            mb.vanguardBeasts.some((b) => b.team === hero.slot && b.hp > 0 && Math.hypot(b.x - t.x, b.z - t.z) <= t.attackRange);
          if (!hasAllyShield || hpRatio < 0.32) {
            const dx = hero.position.x - t.x;
            const dz = hero.position.z - t.z;
            const len = Math.max(0.01, Math.hypot(dx, dz));
            _mobaLaneMoveVec.set(dx / len, 0, dz / len);
            retreatingFromTower = true;
            break;
          }
        }
      }

      if (!retreatingFromTower && hpRatio < 0.25 && ownBase.hp > 0) {
        steerTo(ownBase.x + (hero.slot === 1 ? 3.2 : -3.2), ownBase.z + (hero.slot === 1 ? -3.2 : 3.2), 4);
      } else if (!retreatingFromTower) {
        let targetHero: Fighter | null = null;
        let heroDist = 9.5;
        for (const e of enemySquad) {
          if (e.hp <= 0 || e.state === 'ko') continue;
          const hidden = e === this.p1 ? mb.p1InBush : e === this.p2 ? mb.p2InBush : !!this.mobaHeroMeta.get(e)?.inBush;
          if (hidden) continue;
          const d = Math.hypot(e.position.x - hero.position.x, e.position.z - hero.position.z);
          if (d < heroDist) {
            heroDist = d;
            targetHero = e;
          }
        }

        let targetMinion: MobaMinionInternal | null = null;
        let minionDist = 8.5;
        if (!targetHero) {
          for (const m of mb.minions) {
            if (m.team !== enemyTeam || m.hp <= 0) continue;
            const d = Math.hypot(m.x - hero.position.x, m.z - hero.position.z);
            if (d < minionDist) {
              minionDist = d;
              targetMinion = m;
            }
          }
        }

        let targetTower: MobaTowerInternal | null = null;
        let towerDist = 8.5;
        if (!targetHero && !targetMinion) {
          for (const t of mb.towers) {
            if (!t.alive || t.team !== enemyTeam) continue;
            const hasAllyShield =
              mb.minions.some((m) => m.team === hero.slot && m.hp > 0 && Math.hypot(m.x - t.x, m.z - t.z) <= t.attackRange - 0.2) ||
              mb.vanguardBeasts.some((b) => b.team === hero.slot && b.hp > 0 && Math.hypot(b.x - t.x, b.z - t.z) <= t.attackRange);
            if (!hasAllyShield) continue;
            const d = Math.hypot(t.x - hero.position.x, t.z - hero.position.z);
            if (d < towerDist) {
              towerDist = d;
              targetTower = t;
            }
          }
        }

        if (targetHero) {
          lookTarget = targetHero;
          if (heroDist <= 3.3) {
            if (meta.aiAttackCooldown <= 0 && hero.canAct()) {
              meta.aiAttackCooldown = 0.85;
              _mobaLaneTargetPos.copy(targetHero.position);
              hero.faceTarget(_mobaLaneTargetPos);
              if (!hero.startSkill('W_U', _mobaLaneTargetPos, false)) {
                hero.startComboMove('light_1', 'J', _mobaLaneTargetPos);
              }
              const mods = this.getMobaTeamBuffMods(hero.slot);
              const dmg = Math.round((85 + meta.level * 12) * mods.damageMult * (targetHero.isBlocking ? 0.5 : 1));
              if (targetHero.state !== 'dash' && targetHero.invulnTimer <= 0) {
                targetHero.hp = Math.max(0, targetHero.hp - dmg);
                targetHero.timeSinceDamaged = 0;
                _mobaEffectPos.set(targetHero.position.x, 1.3, targetHero.position.z);
                this.vfx.spawnHitBurst(_mobaEffectPos, false, hero.slot === 1 ? 0x38bdf8 : 0xf97316, false);
                if (targetHero.hp <= 0) {
                  if (targetHero === this.p1 || targetHero === this.p2) {
                    this.handleRoundKO(hero.slot === 1 ? this.p1 : this.p2, targetHero);
                    return true;
                  }
                  this.koMobaLaneHero(targetHero, hero);
                }
              }
            }
          } else {
            steerTo(targetHero.position.x, targetHero.position.z, 2.8);
          }
        } else if (targetMinion) {
          if (minionDist <= 3.1) {
            if (meta.aiAttackCooldown <= 0 && hero.canAct()) {
              meta.aiAttackCooldown = 0.72;
              _mobaLaneTargetPos.set(targetMinion.x, 0, targetMinion.z);
              hero.faceTarget(_mobaLaneTargetPos);
              hero.startComboMove('light_1', 'J', _mobaLaneTargetPos);
              targetMinion.hp -= 125 + meta.level * 14;
              _mobaEffectPos.set(targetMinion.x, 1.1, targetMinion.z);
              this.vfx.spawnHitBurst(_mobaEffectPos, false, hero.slot === 1 ? 0x38bdf8 : 0xf97316, false);
              if (targetMinion.hp <= 0) {
                meta.xp += targetMinion.kind === 'siege' ? 75 : 42;
              }
            }
          } else {
            steerTo(targetMinion.x, targetMinion.z, 2.6);
          }
        } else if (targetTower) {
          const range = targetTower.tier === 'nexus' ? 5.2 : 4.2;
          if (towerDist <= range) {
            if (meta.aiAttackCooldown <= 0 && hero.canAct()) {
              meta.aiAttackCooldown = 0.85;
              _mobaLaneTargetPos.set(targetTower.x, 0, targetTower.z);
              hero.faceTarget(_mobaLaneTargetPos);
              hero.startComboMove('light_1', 'J', _mobaLaneTargetPos);
              let dmg = 95 + meta.level * 10;
              if (targetTower.tier === 'nexus' && this.isMobaNexusFortified(targetTower.team)) {
                dmg = Math.max(15, Math.round(dmg * 0.35));
              }
              targetTower.hp = Math.max(0, targetTower.hp - dmg);
              targetTower.underAttackTimer = Math.max(targetTower.underAttackTimer, 0.55);
              _mobaEffectPos.set(targetTower.x, 1.9, targetTower.z);
              this.vfx.spawnHitBurst(_mobaEffectPos, false, hero.slot === 1 ? 0x38bdf8 : 0xf97316, false);
              if (targetTower.hp <= 0 && this.handleMobaTowerDestroyed(targetTower, hero.slot)) return true;
            }
          } else {
            steerTo(targetTower.x, targetTower.z, range);
          }
        } else {
          const waypoints = this.getMobaLaneWaypoints(hero.slot, meta.lane, r);
          let leadMinion: MobaMinionInternal | null = null;
          let bestDist = Infinity;
          const enemyBase = enemyTeam === 1 ? tb.team1Base : tb.team2Base;
          for (const m of mb.minions) {
            if (m.team !== hero.slot || m.lane !== meta.lane || m.hp <= 0) continue;
            const d = Math.hypot(m.x - enemyBase.x, m.z - enemyBase.z);
            if (d < bestDist) {
              bestDist = d;
              leadMinion = m;
            }
          }
          if (leadMinion) {
            steerTo(leadMinion.x, leadMinion.z, 2.6);
          } else {
            const midWp = waypoints[3] ?? waypoints[Math.floor(waypoints.length / 2)];
            steerTo(midWp.x, midWp.z, 3);
          }
        }
      }

      hero.update(dt, this.elapsed, _mobaLaneMoveVec, lookTarget, false);
      return false;
    };

    for (const hero of allHeroes) {
      if (stepLaneAiHero(hero)) return true;
    }
    return false;
  }

  private updateMoba3v3Systems(dt: number, nowMs: number): boolean {
    const tb = this.tacticalBattlefield;
    const mb = this.mobaBattlefield;
    if (!mb.active || !this.p1 || !this.p2) return false;
    const r = tb.arenaRadius;
    const combos = getCombosData();

    if (mb.p1TowerHitCooldown > 0) mb.p1TowerHitCooldown = Math.max(0, mb.p1TowerHitCooldown - dt);
    if (mb.p2TowerHitCooldown > 0) mb.p2TowerHitCooldown = Math.max(0, mb.p2TowerHitCooldown - dt);

    this.updateMobaBuffsAndEvolution(dt);
    this.updateMobaHealthRelics(dt);
    if (this.updateMobaJungleMonsters(dt) || this.updateMobaVanguardBeasts(dt) || this.updateMobaSquadLaneAi(dt)) {
      return true;
    }

    mb.waveCountdownSec -= dt;
    if (mb.waveCountdownSec <= 0) {
      this.spawnMobaMinionWave();
      mb.waveCountdownSec = 15;
    }
    if (this.p1.activeAttack) mb.p1LastAttackedAt = this.elapsed;
    if (this.p2.activeAttack) mb.p2LastAttackedAt = this.elapsed;

    let p1Bush: MobaBushInternal | null = null;
    let p2Bush: MobaBushInternal | null = null;
    for (const bush of mb.bushes) {
      bush.p1Inside =
        this.p1.hp > 0 &&
        this.p1.state !== 'ko' &&
        Math.hypot(this.p1.position.x - bush.x, this.p1.position.z - bush.z) <= bush.radius;
      bush.p2Inside =
        this.p2.hp > 0 &&
        this.p2.state !== 'ko' &&
        Math.hypot(this.p2.position.x - bush.x, this.p2.position.z - bush.z) <= bush.radius;
      if (bush.p1Inside) p1Bush = bush;
      if (bush.p2Inside) p2Bush = bush;
    }

    const sameBush = p1Bush !== null && p1Bush === p2Bush;
    if (p1Bush !== null && !sameBush && this.elapsed - mb.p1LastAttackedAt >= 0.9) {
      mb.p1InBush = true;
      mb.p1AmbushReady = true;
      mb.p1AmbushGraceTimer = 1.25;
    } else {
      mb.p1InBush = false;
      if (mb.p1AmbushGraceTimer > 0) {
        mb.p1AmbushGraceTimer = Math.max(0, mb.p1AmbushGraceTimer - dt);
        mb.p1AmbushReady = mb.p1AmbushGraceTimer > 0;
      } else {
        mb.p1AmbushReady = false;
      }
    }

    if (p2Bush !== null && !sameBush && this.elapsed - mb.p2LastAttackedAt >= 0.9) {
      mb.p2InBush = true;
      mb.p2AmbushReady = true;
      mb.p2AmbushGraceTimer = 1.25;
    } else {
      mb.p2InBush = false;
      if (mb.p2AmbushGraceTimer > 0) {
        mb.p2AmbushGraceTimer = Math.max(0, mb.p2AmbushGraceTimer - dt);
        mb.p2AmbushReady = mb.p2AmbushGraceTimer > 0;
      } else {
        mb.p2AmbushReady = false;
      }
    }

    const applyHeroHitOnMinions = (attacker: Fighter, isP1: boolean): void => {
      const atk = attacker.activeAttack;
      if (!atk || attacker.hp <= 0 || attacker.state === 'ko' || atk.elapsed < atk.startupSec * 0.5) return;
      const reach = (atk.range ?? 3.4) + 1.8;
      let dmg = Math.max(85, Math.round(atk.damage * attacker.currentForm.multipliers.damage * 1.15));
      if (atk.targeted) dmg=Math.round(pulseDamage(atk.targeted.cast.spec,dmg,atk.targeted.damageBeat)*(atk.targeted.cast.share??1));
      let hitAny = false;
      for (const minion of mb.minions) {
        if (minion.team === attacker.slot || minion.hp <= 0 || (!atk.targeted && (isP1 ? minion.hitCooldownP1 : minion.hitCooldownP2) > 0)) {
          continue;
        }
        const dx = minion.x - attacker.position.x;
        const dz = minion.z - attacker.position.z;
        const dist = Math.hypot(dx, dz);
        if (atk.targeted ? !this.claimUltimateHit(atk,minion,minion) : dist > reach) continue;
        if (isP1) minion.hitCooldownP1 = 0.24;
        else minion.hitCooldownP2 = 0.24;
        minion.hp -= dmg;
        hitAny = true;
        const inv = 1 / Math.max(0.05, dist);
        minion.x += dx * inv * 0.72;
        minion.z += dz * inv * 0.72;
        _mobaEffectPos.set(minion.x, 1.15, minion.z);
        this.vfx.spawnHitBurst(_mobaEffectPos, false, isP1 ? 0x38bdf8 : 0xf97316, false);
        if (minion.hp <= 0) {
          if (isP1) {
            mb.p1MinionKills += 1;
            const gold = minion.kind === 'siege' ? 65 : 35;
            mb.p1TacticalGold += gold;
            this.grantFighterRage(this.p1, 6);
            tb.team1Score = Math.min(tb.maxScore, tb.team1Score + (minion.kind === 'siege' ? 2.5 : 1));
            this.vfx.spawnFireExplosion(_mobaEffectPos, 0xfbc024, minion.kind === 'siege' ? 0.75 : 0.5);
            this.spawnFloatingText(
              _mobaEffectPos,
              minion.kind === 'siege' ? '+65G XE PHÁO!' : '+35G LÍNH!',
              '#facc15',
              minion.kind === 'siege' ? 1.14 : 1.02,
              '+6 NỘ'
            );
          } else {
            this.grantFighterRage(this.p2, 5);
            tb.team2Score = Math.min(tb.maxScore, tb.team2Score + (minion.kind === 'siege' ? 2 : 0.8));
            this.vfx.spawnFireExplosion(_mobaEffectPos, 0xf97316, 0.45);
          }
        }
      }
      if (hitAny) this.sound.playPunchLight();
    };
    applyHeroHitOnMinions(this.p1, true);
    applyHeroHitOnMinions(this.p2, false);

    const minionSpeed = 4.6;
    for (let i = 0; i < mb.minions.length; i++) {
      const m = mb.minions[i];
      if (m.hp <= 0) continue;
      if (m.attackCooldown > 0) m.attackCooldown = Math.max(0, m.attackCooldown - dt);
      if (m.attackAnimTimer > 0) m.attackAnimTimer = Math.max(0, m.attackAnimTimer - dt);
      if (m.hitCooldownP1 > 0) m.hitCooldownP1 = Math.max(0, m.hitCooldownP1 - dt);
      if (m.hitCooldownP2 > 0) m.hitCooldownP2 = Math.max(0, m.hitCooldownP2 - dt);

      const enemyTeam: 1 | 2 = m.team === 1 ? 2 : 1;
      const enemyHero = enemyTeam === 1 ? this.p1 : this.p2;
      const enemyHeroHidden = enemyTeam === 1 ? mb.p1InBush : mb.p2InBush;

      let targetMinion: MobaMinionInternal | null = null;
      let targetMinionDist = 6.5;
      for (let j = 0; j < mb.minions.length; j++) {
        const other = mb.minions[j];
        if (other.team !== enemyTeam || other.hp <= 0) continue;
        const d = Math.hypot(other.x - m.x, other.z - m.z);
        if (d < targetMinionDist) {
          targetMinionDist = d;
          targetMinion = other;
        }
      }

      let targetTower: MobaTowerInternal | null = null;
      let targetTowerDist = 7.5;
      if (!targetMinion) {
        for (const t of mb.towers) {
          if (!t.alive || t.team !== enemyTeam) continue;
          const d = Math.hypot(t.x - m.x, t.z - m.z);
          if (d < targetTowerDist) {
            targetTowerDist = d;
            targetTower = t;
          }
        }
      }

      let chasingHero = false;
      let heroDist = Infinity;
      if (!targetMinion && !targetTower && !enemyHeroHidden && enemyHero.hp > 0 && enemyHero.state !== 'ko') {
        heroDist = Math.hypot(enemyHero.position.x - m.x, enemyHero.position.z - m.z);
        if (heroDist <= 6) chasingHero = true;
      }

      if (targetMinion) {
        const dx = targetMinion.x - m.x;
        const dz = targetMinion.z - m.z;
        const dist = Math.max(0.01, Math.hypot(dx, dz));
        m.yaw = Math.atan2(dx, dz);
        if (dist <= m.attackRange) {
          if (m.attackCooldown <= 0) {
            m.attackCooldown = 1.1;
            m.attackAnimTimer = 0.32;
            targetMinion.hp -= m.atk;
            _mobaEffectPos.set((m.x + targetMinion.x) * 0.5, 1, (m.z + targetMinion.z) * 0.5);
            this.vfx.spawnHitBurst(_mobaEffectPos, false, m.team === 1 ? 0x38bdf8 : 0xf97316, false);
          }
        } else {
          m.x += (dx / dist) * minionSpeed * dt;
          m.z += (dz / dist) * minionSpeed * dt;
        }
      } else if (targetTower) {
        const dx = targetTower.x - m.x;
        const dz = targetTower.z - m.z;
        const dist = Math.max(0.01, Math.hypot(dx, dz));
        m.yaw = Math.atan2(dx, dz);
        if (dist <= m.attackRange + (targetTower.tier === 'nexus' ? 2.4 : 1.5)) {
          if (m.attackCooldown <= 0) {
            m.attackCooldown = 1.1;
            m.attackAnimTimer = 0.32;
            let dmg = m.kind === 'siege' ? Math.round(m.atk * 1.8) : m.atk;
            if (targetTower.tier === 'nexus' && this.isMobaNexusFortified(targetTower.team)) {
              dmg = Math.max(8, Math.round(dmg * 0.35));
            }
            targetTower.hp = Math.max(0, targetTower.hp - dmg);
            targetTower.underAttackTimer = Math.max(targetTower.underAttackTimer, 0.5);
            _mobaEffectPos.set(targetTower.x, 1.6, targetTower.z);
            this.vfx.spawnHitBurst(_mobaEffectPos, m.kind === 'siege', m.kind === 'siege' ? 0xfbc024 : 0x38bdf8, false);
            if (targetTower.hp <= 0 && this.handleMobaTowerDestroyed(targetTower, m.team)) return true;
          }
        } else {
          m.x += (dx / dist) * minionSpeed * dt;
          m.z += (dz / dist) * minionSpeed * dt;
        }
      } else if (chasingHero) {
        const dx = enemyHero.position.x - m.x;
        const dz = enemyHero.position.z - m.z;
        const dist = Math.max(0.01, heroDist);
        m.yaw = Math.atan2(dx, dz);
        if (dist <= m.attackRange + 0.35) {
          if (m.attackCooldown <= 0) {
            m.attackCooldown = 1.1;
            m.attackAnimTimer = 0.32;
            if (enemyHero.state !== 'dash' && enemyHero.invulnTimer <= 0) {
              const blockMult = enemyHero.isBlocking ? 0.5 : 1;
              const dmg = Math.max(6, Math.round(m.atk * 0.65 * blockMult));
              enemyHero.hp = Math.max(0, enemyHero.hp - dmg);
              enemyHero.timeSinceDamaged = 0;
              if (enemyHero.slot === 1) {
                tb.p1LastDamagedAt = this.elapsed;
                this.p2RecentAssistWindowSec = Math.max(this.p2RecentAssistWindowSec, 6);
              } else {
                tb.p2LastDamagedAt = this.elapsed;
                this.p1RecentAssistWindowSec = Math.max(this.p1RecentAssistWindowSec, 6);
              }
              _mobaEffectPos.set(enemyHero.position.x, 1.2, enemyHero.position.z);
              this.vfx.spawnHitBurst(_mobaEffectPos, false, 0xf59e0b, false);
              if (enemyHero.hp <= 0) {
                const winner = m.team === 1 ? this.p1 : this.p2;
                this.handleRoundKO(winner, enemyHero);
                return true;
              }
            }
          }
        } else {
          m.x += (dx / dist) * minionSpeed * dt;
          m.z += (dz / dist) * minionSpeed * dt;
        }
      } else {
        const waypoints = this.getMobaLaneWaypoints(m.team, m.lane, r);
        const wp = waypoints[Math.min(m.waypointIndex, waypoints.length - 1)];
        const dx = wp.x - m.x;
        const dz = wp.z - m.z;
        const dist = Math.hypot(dx, dz);
        if (dist <= 2.6 && m.waypointIndex < waypoints.length - 1) {
          m.waypointIndex += 1;
        }
        if (dist > 0.1) {
          m.yaw = Math.atan2(dx, dz);
          m.x += (dx / dist) * minionSpeed * dt;
          m.z += (dz / dist) * minionSpeed * dt;
        }
      }
    }

    const minSep = 1.35;
    const maxMinionR = Math.max(8, r - 1.8);
    for (let i = 0; i < mb.minions.length; i++) {
      const a = mb.minions[i];
      if (a.hp <= 0) continue;
      for (let j = i + 1; j < mb.minions.length; j++) {
        const b = mb.minions[j];
        if (b.hp <= 0) continue;
        const dx = b.x - a.x;
        const dz = b.z - a.z;
        const distSq = dx * dx + dz * dz;
        if (distSq > 1e-4 && distSq < minSep * minSep) {
          const dist = Math.sqrt(distSq);
          const push = (minSep - dist) * 0.45;
          const nx = dx / dist;
          const nz = dz / dist;
          a.x -= nx * push;
          a.z -= nz * push;
          b.x += nx * push;
          b.z += nz * push;
        }
      }
      const distOrigin = Math.hypot(a.x, a.z);
      if (distOrigin > maxMinionR) {
        const s = maxMinionR / distOrigin;
        a.x *= s;
        a.z *= s;
      }
    }

    if (mb.minions.some((m) => m.hp <= 0)) {
      mb.minions = mb.minions.filter((m) => m.hp > 0);
    }

    mb.p1UnderEnemyTowerAggro = false;
    mb.p2UnderEnemyTowerAggro = false;

    for (const tower of mb.towers) {
      if (!tower.alive || tower.hp <= 0) {
        tower.alive = false;
        tower.targetingHero = false;
        tower.targetPos = null;
        tower.fireFlash = Math.max(0, tower.fireFlash - dt);
        continue;
      }
      tower.underAttackTimer = Math.max(0, tower.underAttackTimer - dt);
      tower.fireFlash = Math.max(0, tower.fireFlash - dt);
      tower.fireCooldown = Math.max(0, tower.fireCooldown - dt);
      tower.heroAggroTimer = Math.max(0, tower.heroAggroTimer - dt);

      const enemyTeam: 1 | 2 = tower.team === 1 ? 2 : 1;
      const enemyHero = enemyTeam === 1 ? this.p1 : this.p2;
      const allyHero = tower.team === 1 ? this.p1 : this.p2;
      const enemyHeroHidden = enemyTeam === 1 ? mb.p1InBush : mb.p2InBush;
      const heroDist = Math.hypot(enemyHero.position.x - tower.x, enemyHero.position.z - tower.z);
      const heroInRange = enemyHero.hp > 0 && enemyHero.state !== 'ko' && !enemyHeroHidden && heroDist <= tower.attackRange;
      if (!heroInRange) {
        tower.consecutiveHeroHits = 0;
        tower.heroAggroTimer = 0;
      }

      let targetVanguard: MobaVanguardBeastInternal | null = null;
      let vanguardDist = tower.attackRange;
      for (const b of mb.vanguardBeasts) {
        if (b.team !== enemyTeam || b.hp <= 0) continue;
        const d = Math.hypot(b.x - tower.x, b.z - tower.z);
        if (d <= vanguardDist) {
          vanguardDist = d;
          targetVanguard = b;
        }
      }

      let targetMinion: MobaMinionInternal | null = null;
      let minionDist = tower.attackRange;
      for (const m of mb.minions) {
        if (m.team !== enemyTeam || m.hp <= 0) continue;
        const d = Math.hypot(m.x - tower.x, m.z - tower.z);
        if (d <= minionDist) {
          minionDist = d;
          targetMinion = m;
        }
      }

      let targetKind: 'none' | 'hero' | 'vanguard' | 'minion' = 'none';
      if (heroInRange && tower.heroAggroTimer > 0) targetKind = 'hero';
      else if (targetVanguard) targetKind = 'vanguard';
      else if (targetMinion) targetKind = 'minion';
      else if (heroInRange) targetKind = 'hero';

      tower.targetingHero = targetKind === 'hero';
      if (tower.targetingHero) {
        if (enemyTeam === 1) mb.p1UnderEnemyTowerAggro = true;
        else mb.p2UnderEnemyTowerAggro = true;
        tower.targetPos = { x: enemyHero.position.x, y: enemyHero.position.y + 1.4, z: enemyHero.position.z };
      } else if (targetKind === 'vanguard' && targetVanguard) {
        tower.targetPos = { x: targetVanguard.x, y: 2, z: targetVanguard.z };
      } else if (targetKind === 'minion' && targetMinion) {
        tower.targetPos = { x: targetMinion.x, y: 1, z: targetMinion.z };
      } else {
        tower.targetPos = null;
      }

      if (targetKind !== 'none' && tower.targetPos && tower.fireCooldown <= 0) {
        tower.fireCooldown = 1.15;
        tower.fireFlash = 0.42;
        _mobaStartPos.set(tower.x, tower.tier === 'nexus' ? 6.8 : 6.2, tower.z);
        _mobaEndPos.set(tower.targetPos.x, tower.targetPos.y, tower.targetPos.z);
        const boltColor = tower.team === 1 ? 0x38bdf8 : 0xef4444;
        this.vfx.spawnSimplexLightningBolt(_mobaStartPos, _mobaEndPos, {
          colorHex: boltColor,
          coreHex: 0xffffff,
          width: tower.targetingHero ? 0.34 : 0.24,
          displacement: 0.22,
          duration: 0.24,
          segments: 10,
          branches: tower.targetingHero ? 1 : 0,
        });
        this.vfx.spawnFireExplosion(_mobaEndPos, boltColor, tower.targetingHero ? 0.95 : 0.58);

        if (targetKind === 'vanguard' && targetVanguard) {
          this.sound.playPunchHeavy();
          targetVanguard.hp = Math.max(0, targetVanguard.hp - 210);
        } else if (targetKind === 'minion' && targetMinion) {
          this.sound.playPunchLight();
          targetMinion.hp -= 175;
        } else if (targetKind === 'hero') {
          this.sound.playThunder();
          if (enemyHero.state === 'dash' || enemyHero.invulnTimer > 0) {
            this.spawnFloatingText(enemyHero.position, 'NÉ ĐẠN TRỤ!', '#38bdf8', 0.96);
          } else if (enemyHero.isPerfectGuardWindow(nowMs, combos.perfectGuardWindowMs)) {
            this.sound.playPerfectParry();
            this.vfx.spawnShockwave(enemyHero.position, 0x38bdf8, 0.75, 6.2, 0.34);
            if (enemyHero.slot === 1) {
              this.onP1PerfectGuardReward(enemyHero, 0);
            } else {
              this.grantFighterRage(enemyHero, 18);
              this.spawnFloatingText(enemyHero.position, 'PERFECT GUARD!', '#38bdf8', 1.15);
            }
          } else {
            const ramp = [165, 220, 285];
            const baseDmg = ramp[Math.min(ramp.length - 1, tower.consecutiveHeroHits)];
            tower.consecutiveHeroHits = Math.min(ramp.length - 1, tower.consecutiveHeroHits + 1);
            const hasObjC = tb.objectives[2].ownerTeam === enemyTeam;
            const objCMult = hasObjC ? 0.65 : 1;
            const blockMult = enemyHero.isBlocking ? 0.5 : 1;
            const dmg = Math.max(20, Math.round(baseDmg * objCMult * blockMult));
            enemyHero.hp = Math.max(0, enemyHero.hp - dmg);
            enemyHero.timeSinceDamaged = 0;
            if (enemyHero.slot === 1) {
              tb.p1LastDamagedAt = this.elapsed;
              this.p2RecentAssistWindowSec = Math.max(this.p2RecentAssistWindowSec, 6);
            } else {
              tb.p2LastDamagedAt = this.elapsed;
              this.p1RecentAssistWindowSec = Math.max(this.p1RecentAssistWindowSec, 6);
            }
            this.spawnFloatingText(
              enemyHero.position,
              `-${dmg} TRỤ BẮN!`,
              '#ef4444',
              1.06,
              hasObjC ? '-35% NHỜ ĐÀI C' : `SÁT THƯƠNG CẤP ${tower.consecutiveHeroHits}`
            );
            if (enemyHero.hp <= 0) {
              this.handleRoundKO(allyHero, enemyHero);
              return true;
            }
          }
        }
      }
    }

    if (mb.minions.some((m) => m.hp <= 0)) {
      mb.minions = mb.minions.filter((m) => m.hp > 0);
    }

    const applyHeroHitOnTowers = (attacker: Fighter, isP1: boolean): boolean => {
      const atk = attacker.activeAttack;
      if (
        !atk || atk.targeted ||
        attacker.hp <= 0 ||
        attacker.state === 'ko' ||
        (isP1 ? mb.p1TowerHitCooldown : mb.p2TowerHitCooldown) > 0 ||
        atk.elapsed < atk.startupSec * 0.6
      ) {
        return false;
      }
      let targetTower: MobaTowerInternal | null = null;
      let bestDist = Infinity;
      for (const t of mb.towers) {
        if (!t.alive || t.team === attacker.slot) continue;
        const reach = (atk.range ?? 3.5) + (t.tier === 'nexus' ? 5.2 : 3.8);
        const d = Math.hypot(attacker.position.x - t.x, attacker.position.z - t.z);
        if (d <= reach && d < bestDist) {
          bestDist = d;
          targetTower = t;
        }
      }
      if (!targetTower) return false;
      if (isP1) mb.p1TowerHitCooldown = 0.28;
      else mb.p2TowerHitCooldown = 0.28;

      const raw = Math.max(55, atk.damage * attacker.currentForm.multipliers.damage);
      const hasObjB = tb.objectives[1].ownerTeam === attacker.slot;
      const hasObjC = tb.objectives[2].ownerTeam === attacker.slot;
      const bMult = hasObjB ? 1.15 : 1;
      const cMult = hasObjC ? 1.45 : 1;
      const counterMult = isP1 && tb.p1CounterBuffTimer > 0 ? 1.2 : 1;
      let ambushMult = 1;
      if (isP1 && mb.p1AmbushReady) {
        ambushMult = 1.25;
        mb.p1AmbushReady = false;
        mb.p1AmbushGraceTimer = 0;
        mb.p1InBush = false;
        _mobaEffectPos.set(targetTower.x, 1.8, targetTower.z);
        this.vfx.spawnSlashArc3D(_mobaEffectPos, attacker.facingYaw, 0x10b981, 1.5, 0.25);
        this.spawnFloatingText(_mobaEffectPos, '+25% PHỤC KÍCH BỤI CỎ!', '#10b981', 1.18);
      } else if (!isP1 && mb.p2AmbushReady) {
        ambushMult = 1.25;
        mb.p2AmbushReady = false;
        mb.p2AmbushGraceTimer = 0;
        mb.p2InBush = false;
      }

      const buffMult = this.getMobaTeamBuffMods(attacker.slot).damageMult;
      const fortified = targetTower.tier === 'nexus' && this.isMobaNexusFortified(targetTower.team);
      const armorMult = fortified ? 0.35 : 1;
      const dmg = Math.max(20, Math.round(raw * bMult * cMult * counterMult * ambushMult * buffMult * armorMult));

      targetTower.hp = Math.max(0, targetTower.hp - dmg);
      targetTower.underAttackTimer = 0.65;
      const scoreGain = Math.min(3.5, Math.max(0.6, dmg / 190));
      if (isP1) {
        tb.skillMetrics.siegeDamage += dmg;
        tb.team1Score = Math.min(tb.maxScore, tb.team1Score + scoreGain);
      } else {
        tb.team2Score = Math.min(tb.maxScore, tb.team2Score + scoreGain);
      }

      _mobaEffectPos.set(targetTower.x, targetTower.tier === 'nexus' ? 2.4 : 2, targetTower.z);
      this.vfx.spawnFireExplosion(_mobaEffectPos, isP1 ? 0x38bdf8 : 0xf97316, atk.isUltimate ? 1.55 : 1.02);
      this.vfx.spawnRockDebris(_mobaEffectPos, atk.isUltimate ? 12 : 6, 0xfbc024, 1.05);
      this.sound.playPunchHeavy();
      this.cameraRig.addTrauma(atk.isUltimate ? 0.52 : 0.2);

      if (fortified) {
        this.spawnFloatingText(
          _mobaEffectPos,
          `-${dmg} 🛡️ GIÁP BẢO VỆ`,
          '#fbbf24',
          1.06,
          'PHÁ TRỤ NGOÀI ĐỂ GỠ 65% GIÁP!'
        );
      } else {
        this.spawnFloatingText(
          _mobaEffectPos,
          `-${dmg} ${targetTower.label.toUpperCase()}`,
          isP1 ? '#fbbf24' : '#f43f5e',
          atk.isUltimate ? 1.26 : 1.05,
          hasObjC ? '+45% CÔNG THÀNH' : undefined
        );
      }

      return targetTower.hp <= 0 && this.handleMobaTowerDestroyed(targetTower, attacker.slot);
    };

    if (applyHeroHitOnTowers(this.p1, true) || applyHeroHitOnTowers(this.p2, false)) {
      return true;
    }

    const t1Nexus = mb.towers.find((t) => t.id === 't1_nexus');
    const t2Nexus = mb.towers.find((t) => t.id === 't2_nexus');
    if (t1Nexus) {
      tb.team1Base.hp = t1Nexus.hp;
      tb.team1Base.maxHp = t1Nexus.maxHp;
      tb.team1Base.x = t1Nexus.x;
      tb.team1Base.z = t1Nexus.z;
      tb.team1Base.underAttackTimer = Math.max(tb.team1Base.underAttackTimer, t1Nexus.underAttackTimer);
      tb.team1Base.turretFireFlash = Math.max(tb.team1Base.turretFireFlash, t1Nexus.fireFlash);
      tb.team1Base.turretActive = t1Nexus.alive;
    }
    if (t2Nexus) {
      tb.team2Base.hp = t2Nexus.hp;
      tb.team2Base.maxHp = t2Nexus.maxHp;
      tb.team2Base.x = t2Nexus.x;
      tb.team2Base.z = t2Nexus.z;
      tb.team2Base.underAttackTimer = Math.max(tb.team2Base.underAttackTimer, t2Nexus.underAttackTimer);
      tb.team2Base.turretFireFlash = Math.max(tb.team2Base.turretFireFlash, t2Nexus.fireFlash);
      tb.team2Base.turretActive = t2Nexus.alive;
    }
    return false;
  }

  private updateTacticalBattlefield(dt: number, nowMs: number): void {
    const tb = this.tacticalBattlefield;
    if (!this.isTacticalTwinBaseMode()) {
      if (tb.active || this.mobaBattlefield.active) {
        tb.active = false;
        this.mobaBattlefield.active = false;
        this.syncArenaTwinStrongholds(null);
        this.syncArenaMobaBattlefield(null);
      }
      return;
    }

    if (!tb.active) this.resetTacticalBattlefield();
    if (this.roundTransitionTimer > 0 || !this.p1 || !this.p2) return;

    if (tb.p1CounterBuffTimer > 0) tb.p1CounterBuffTimer = Math.max(0, tb.p1CounterBuffTimer - dt);
    if (tb.p1DodgeBoostTimer > 0) tb.p1DodgeBoostTimer = Math.max(0, tb.p1DodgeBoostTimer - dt);
    if (tb.p1BaseHitCooldown > 0) tb.p1BaseHitCooldown = Math.max(0, tb.p1BaseHitCooldown - dt);
    if (tb.p2BaseHitCooldown > 0) tb.p2BaseHitCooldown = Math.max(0, tb.p2BaseHitCooldown - dt);
    if (tb.p1FountainVfxCooldown > 0) tb.p1FountainVfxCooldown = Math.max(0, tb.p1FountainVfxCooldown - dt);
    if (tb.p2FountainVfxCooldown > 0) tb.p2FountainVfxCooldown = Math.max(0, tb.p2FountainVfxCooldown - dt);

    const b1 = tb.team1Base;
    const b2 = tb.team2Base;
    b1.underAttackTimer = Math.max(0, b1.underAttackTimer - dt);
    b2.underAttackTimer = Math.max(0, b2.underAttackTimer - dt);
    b1.turretFireFlash = Math.max(0, b1.turretFireFlash - dt);
    b2.turretFireFlash = Math.max(0, b2.turretFireFlash - dt);
    b1.turretCooldown = Math.max(0, b1.turretCooldown - dt);
    b2.turretCooldown = Math.max(0, b2.turretCooldown - dt);
    b1.turretActive = b1.hp > 0;
    b2.turretActive = b2.hp > 0;

    const p1HasB = tb.objectives[1].ownerTeam === 1;
    const p2HasB = tb.objectives[1].ownerTeam === 2;
    const p1HasC = tb.objectives[2].ownerTeam === 1;
    const p2HasC = tb.objectives[2].ownerTeam === 2;

    const distP1Base1 = Math.hypot(this.p1.position.x - b1.x, this.p1.position.z - b1.z);
    tb.team1InFountain = this.p1.hp > 0 && b1.hp > 0 && distP1Base1 <= 6.5;
    if (tb.team1InFountain && this.p1.timeSinceDamaged >= 2.2 && this.elapsed - tb.p1LastDamagedAt >= 2.2) {
      const needsHeal = this.p1.hp < this.p1.maxHp || this.p1.stamina < this.p1.maxStamina;
      this.p1.hp = Math.min(this.p1.maxHp, this.p1.hp + this.p1.maxHp * 0.042 * dt);
      this.p1.trailHp = Math.max(this.p1.trailHp, this.p1.hp);
      this.p1.stamina = Math.min(this.p1.maxStamina, this.p1.stamina + 28 * dt);
      if (needsHeal && tb.p1FountainVfxCooldown <= 0) {
        tb.p1FountainVfxCooldown = 1.15;
        this.vfx.spawnShipHealBurst(this.p1.position, 0x10b981);
      }
    }

    const distP2Base2 = Math.hypot(this.p2.position.x - b2.x, this.p2.position.z - b2.z);
    tb.team2InFountain = this.p2.hp > 0 && b2.hp > 0 && distP2Base2 <= 6.5;
    if (tb.team2InFountain && this.p2.timeSinceDamaged >= 2.2 && this.elapsed - tb.p2LastDamagedAt >= 2.2) {
      const needsHeal = this.p2.hp < this.p2.maxHp || this.p2.stamina < this.p2.maxStamina;
      this.p2.hp = Math.min(this.p2.maxHp, this.p2.hp + this.p2.maxHp * 0.042 * dt);
      this.p2.trailHp = Math.max(this.p2.trailHp, this.p2.hp);
      this.p2.stamina = Math.min(this.p2.maxStamina, this.p2.stamina + 28 * dt);
      if (needsHeal && tb.p2FountainVfxCooldown <= 0) {
        tb.p2FountainVfxCooldown = 1.15;
        this.vfx.spawnShipHealBurst(this.p2.position, 0x10b981);
      }
    }

    if (this.mobaBattlefield.active) {
      if (this.updateMoba3v3Systems(dt, nowMs)) return;
    } else {
      const combos = getCombosData();
      const fireBaseTurret = (
        base: TacticalStrongholdInternal,
        target: Fighter,
        ownerFighter: Fighter,
        targetHasObjC: boolean
      ): void => {
        if (
          base.hp <= 0 ||
          target.hp <= 0 ||
          target.state === 'ko' ||
          Math.hypot(target.position.x - base.x, target.position.z - base.z) > 9.5 ||
          base.turretCooldown > 0
        ) {
          return;
        }
        base.turretCooldown = 1.7;
        base.turretFireFlash = 0.45;
        _tacticalBasePos.set(base.x, 4.2, base.z);
        this.vfx.spawnHakiLightningBurst(_tacticalBasePos, 6, 0xef4444);
        this.vfx.spawn3DLightningArcs(target.position, 5, 0xef4444, 1);
        this.vfx.spawnShockwave(target.position, 0xdc2626, 0.72, 4.8, 0.3);
        this.sound.playThunder();

        if (target.state === 'dash' || target.invulnTimer > 0) {
          this.spawnFloatingText(target.position, 'NÉ PHÁO ĐÀI!', '#38bdf8', 0.96);
          return;
        }
        if (target.isPerfectGuardWindow(nowMs, combos.perfectGuardWindowMs)) {
          this.sound.playPerfectParry();
          this.vfx.spawnShockwave(target.position, 0x38bdf8, 0.75, 6.2, 0.34);
          if (target.slot === 1) {
            this.onP1PerfectGuardReward(target, 0);
          } else {
            this.grantFighterRage(target, 18);
            this.spawnFloatingText(target.position, 'PERFECT GUARD!', '#38bdf8', 1.15);
          }
          return;
        }

        const cMult = targetHasObjC ? 0.65 : 1;
        const blockMult = target.isBlocking ? 0.5 : 1;
        const dmg = Math.max(15, Math.round(145 * cMult * blockMult));
        target.hp = Math.max(0, target.hp - dmg);
        target.timeSinceDamaged = 0;
        if (target.slot === 1) {
          tb.p1LastDamagedAt = this.elapsed;
          this.p2RecentAssistWindowSec = Math.max(this.p2RecentAssistWindowSec, 6);
        } else {
          tb.p2LastDamagedAt = this.elapsed;
          this.p1RecentAssistWindowSec = Math.max(this.p1RecentAssistWindowSec, 6);
        }
        this.spawnFloatingText(
          target.position,
          `-${dmg} THÁP CANH`,
          '#ef4444',
          1.04,
          targetHasObjC ? '-35% ST NHỜ ĐÀI C' : 'PHÁO ĐÀI PHÒNG THỦ'
        );
        if (target.hp <= 0) this.handleRoundKO(ownerFighter, target);
      };

      fireBaseTurret(b2, this.p1, this.p2, p1HasC);
      if (this.roundTransitionTimer > 0) return;
      fireBaseTurret(b1, this.p2, this.p1, p2HasC);
      if (this.roundTransitionTimer > 0) return;

      const applySiegeAttack = (
        attacker: Fighter,
        enemyBase: TacticalStrongholdInternal,
        hasObjB: boolean,
        hasObjC: boolean,
        isP1: boolean
      ): boolean => {
        const atk = attacker.activeAttack;
        if (
          !atk || atk.targeted ||
          enemyBase.hp <= 0 ||
          attacker.hp <= 0 ||
          attacker.state === 'ko' ||
          (isP1 ? tb.p1BaseHitCooldown : tb.p2BaseHitCooldown) > 0 ||
          atk.elapsed < atk.startupSec * 0.65 ||
          Math.hypot(attacker.position.x - enemyBase.x, attacker.position.z - enemyBase.z) > (atk.range ?? 3.5) + 5.2
        ) {
          return false;
        }
        if (isP1) tb.p1BaseHitCooldown = 0.28;
        else tb.p2BaseHitCooldown = 0.28;
        const raw = Math.max(45, atk.damage * attacker.currentForm.multipliers.damage);
        const cMult = hasObjC ? 1.45 : 1;
        const bMult = hasObjB ? 1.15 : 1;
        const counterMult = isP1 && tb.p1CounterBuffTimer > 0 ? 1.2 : 1;
        const dmg = Math.max(25, Math.round(raw * cMult * bMult * counterMult));
        enemyBase.hp = Math.max(0, enemyBase.hp - dmg);
        enemyBase.underAttackTimer = 0.65;
        const scoreGain = Math.min(4, Math.max(0.8, dmg / 180));
        if (isP1) {
          tb.skillMetrics.siegeDamage += dmg;
          tb.team1Score = Math.min(tb.maxScore, tb.team1Score + scoreGain);
        } else {
          tb.team2Score = Math.min(tb.maxScore, tb.team2Score + scoreGain);
        }
        _tacticalBasePos.set(enemyBase.x, 2.2, enemyBase.z);
        this.vfx.spawnFireExplosion(_tacticalBasePos, isP1 ? 0x38bdf8 : 0xf97316, atk.isUltimate ? 1.55 : 1.05);
        this.vfx.spawnRockDebris(_tacticalBasePos, atk.isUltimate ? 12 : 7, 0xfbc024, 1.1);
        this.sound.playPunchHeavy();
        this.cameraRig.addTrauma(atk.isUltimate ? 0.55 : 0.22);
        this.spawnFloatingText(
          _tacticalBasePos,
          `-${dmg} PHÁO ĐÀI`,
          isP1 ? '#fbbf24' : '#f43f5e',
          atk.isUltimate ? 1.28 : 1.06,
          hasObjC ? '+45% CÔNG THÀNH' : undefined
        );
        if (enemyBase.hp <= 0) {
          this.triggerStrongholdVictory(isP1 ? 1 : 2);
          return true;
        }
        return false;
      };

      if (applySiegeAttack(this.p1, b2, p1HasB, p1HasC, true) || applySiegeAttack(this.p2, b1, p2HasB, p2HasC, false)) {
        return;
      }
    }

    const capRate = 100 / 3.5;
    for (const obj of tb.objectives) {
      const p1In =
        this.p1.hp > 0 &&
        this.p1.state !== 'ko' &&
        Math.hypot(this.p1.position.x - obj.x, this.p1.position.z - obj.z) <= 5.8;
      const p2In =
        this.p2.hp > 0 &&
        this.p2.state !== 'ko' &&
        Math.hypot(this.p2.position.x - obj.x, this.p2.position.z - obj.z) <= 5.8;
      if (p1In && p2In) {
        obj.contested = true;
      } else if (p1In) {
        obj.contested = false;
        if (obj.ownerTeam === 1) {
          obj.capturingTeam = 1;
          obj.capturePct = Math.min(100, obj.capturePct + capRate * dt);
        } else if (obj.capturingTeam === 2 && obj.capturePct > 0) {
          obj.capturePct = Math.max(0, obj.capturePct - capRate * 1.15 * dt);
          if (obj.capturePct <= 0) {
            obj.ownerTeam = 0;
            obj.capturingTeam = 1;
          }
        } else {
          obj.capturingTeam = 1;
          obj.capturePct = Math.min(100, obj.capturePct + capRate * dt);
          if (obj.capturePct >= 100) {
            obj.ownerTeam = 1;
            tb.skillMetrics.objectiveCaptures += 1;
            tb.team1Score = Math.min(tb.maxScore, tb.team1Score + 12);
            _tacticalObjPos.set(obj.x, 0.1, obj.z);
            this.vfx.spawnEnergyPillar(_tacticalObjPos, 0x38bdf8, 2.8, 22, 0.72);
            this.vfx.spawnShockwave(_tacticalObjPos, 0x38bdf8, 0.9, 8.2, 0.45);
            this.sound.playTransformBurst(1);
            const title =
              obj.id === 'A'
                ? '⚡ CHIẾM ĐÀI A (+35% NỘ)'
                : obj.id === 'B'
                  ? '⚡ CHIẾM ĐÀI B (+15% ST)'
                  : '⚡ CHIẾM ĐÀI C (+45% PHÁ NHÀ)';
            this.spawnFloatingText(_tacticalObjPos, title, '#38bdf8', 1.24, obj.label);
            this.showBanner(title, `${obj.label.toUpperCase()} · ${obj.buffShort}`, '#38bdf8');
          }
        }
      } else if (p2In) {
        obj.contested = false;
        if (obj.ownerTeam === 2) {
          obj.capturingTeam = 2;
          obj.capturePct = Math.min(100, obj.capturePct + capRate * dt);
        } else if (obj.capturingTeam === 1 && obj.capturePct > 0) {
          obj.capturePct = Math.max(0, obj.capturePct - capRate * 1.15 * dt);
          if (obj.capturePct <= 0) {
            obj.ownerTeam = 0;
            obj.capturingTeam = 2;
          }
        } else {
          obj.capturingTeam = 2;
          obj.capturePct = Math.min(100, obj.capturePct + capRate * dt);
          if (obj.capturePct >= 100) {
            obj.ownerTeam = 2;
            tb.team2Score = Math.min(tb.maxScore, tb.team2Score + 12);
            _tacticalObjPos.set(obj.x, 0.1, obj.z);
            this.vfx.spawnEnergyPillar(_tacticalObjPos, 0xef4444, 2.8, 22, 0.72);
            this.vfx.spawnShockwave(_tacticalObjPos, 0xef4444, 0.9, 8.2, 0.45);
            this.sound.playHakiClash();
            const title = `ĐỊCH CHIẾM ĐÀI ${obj.id}!`;
            this.spawnFloatingText(_tacticalObjPos, title, '#ef4444', 1.18, obj.label);
            this.showBanner(title, `${obj.label.toUpperCase()} RƠI VÀO TAY ĐỐI THỦ!`, '#ef4444');
          }
        }
      } else {
        obj.contested = false;
        if (obj.ownerTeam === 0 && obj.capturePct > 0) {
          obj.capturePct = Math.max(0, obj.capturePct - 8 * dt);
          if (obj.capturePct <= 0) obj.capturingTeam = 0;
        } else if (obj.ownerTeam !== 0) {
          obj.capturingTeam = obj.ownerTeam;
          obj.capturePct = Math.min(100, obj.capturePct + 12 * dt);
        }
      }
    }

    const skillSlots: SkillSlot[] = ['U_neutral', 'W_U', 'S_U', 'I_neutral', 'W_I', 'S_I'];
    if (tb.objectives[0].ownerTeam === 1) {
      this.p1.addRage(10 * dt);
      for (const slot of skillSlots) {
        if (this.p1.cooldowns[slot] > 0) {
          this.p1.cooldowns[slot] = Math.max(0, this.p1.cooldowns[slot] - 0.25 * dt);
        }
      }
      tb.team1Score = Math.min(tb.maxScore, tb.team1Score + 0.65 * dt);
    } else if (tb.objectives[0].ownerTeam === 2) {
      this.p2.addRage(10 * dt);
      for (const slot of skillSlots) {
        if (this.p2.cooldowns[slot] > 0) {
          this.p2.cooldowns[slot] = Math.max(0, this.p2.cooldowns[slot] - 0.25 * dt);
        }
      }
      tb.team2Score = Math.min(tb.maxScore, tb.team2Score + 0.65 * dt);
    }

    if (tb.objectives[1].ownerTeam === 1) {
      tb.team1Score = Math.min(tb.maxScore, tb.team1Score + 2.2 * dt);
    } else if (tb.objectives[1].ownerTeam === 2) {
      tb.team2Score = Math.min(tb.maxScore, tb.team2Score + 2.2 * dt);
    }
    if (tb.objectives[2].ownerTeam === 1) {
      tb.team1Score = Math.min(tb.maxScore, tb.team1Score + 0.65 * dt);
    } else if (tb.objectives[2].ownerTeam === 2) {
      tb.team2Score = Math.min(tb.maxScore, tb.team2Score + 0.65 * dt);
    }

    const dom1 =
      tb.objectives[0].ownerTeam === 1 && tb.objectives[1].ownerTeam === 1 && tb.objectives[2].ownerTeam === 1;
    const dom2 =
      tb.objectives[0].ownerTeam === 2 && tb.objectives[1].ownerTeam === 2 && tb.objectives[2].ownerTeam === 2;
    tb.dominationTeam = dom1 ? 1 : dom2 ? 2 : 0;

    if (tb.dominationTeam !== 0) {
      tb.dominationArtilleryTimer -= dt;
      if (tb.dominationArtilleryTimer <= 0) {
        tb.dominationArtilleryTimer = 5;
        const targetBase = tb.dominationTeam === 1 ? b2 : b1;
        const beamColor = tb.dominationTeam === 1 ? 0x38bdf8 : 0xef4444;
        targetBase.hp = Math.max(0, targetBase.hp - 420);
        targetBase.underAttackTimer = 0.9;
        if (this.mobaBattlefield.active) {
          const nexus = this.mobaBattlefield.towers.find((t) => t.tier === 'nexus' && t.team === targetBase.team);
          if (nexus) {
            nexus.hp = targetBase.hp;
            nexus.underAttackTimer = Math.max(nexus.underAttackTimer, 0.9);
            if (nexus.hp <= 0) nexus.alive = false;
          }
        }
        if (tb.dominationTeam === 1) tb.skillMetrics.siegeDamage += 420;
        _tacticalBasePos.set(targetBase.x, 1.5, targetBase.z);
        _tacticalObjPos.set(0, 0.5, 0);
        this.vfx.spawnEnergyPillar(_tacticalBasePos, beamColor, 3.6, 32, 0.85);
        this.vfx.spawnConquerorSkySplit(_tacticalObjPos, _tacticalBasePos, beamColor);
        this.vfx.spawnGalaxyImpactDome(_tacticalBasePos, beamColor, 0xfbc024);
        this.vfx.spawnFireExplosion(_tacticalBasePos, 0xf97316, 1.6);
        this.vfx.spawnRockDebris(_tacticalBasePos, 12, 0xfbc024, 1.3);
        this.sound.playFinisherBoom();
        this.cameraRig.addTrauma(0.55);
        this.spawnFloatingText(
          _tacticalBasePos,
          '☄️ PHÁO KÍCH THỐNG TRỊ -420!',
          tb.dominationTeam === 1 ? '#38bdf8' : '#ef4444',
          1.28,
          'THỐNG TRỊ 3 ĐÀI A·B·C'
        );
        if (targetBase.hp <= 0) {
          this.triggerStrongholdVictory(tb.dominationTeam);
          return;
        }
      }
    } else {
      tb.dominationArtilleryTimer = 5;
    }

    this.recomputeTacticalGrade();
    this.syncArenaTwinStrongholds(this.buildTwinStrongholdVisualSync());
    if (this.mobaBattlefield.active) {
      this.syncArenaMobaBattlefield(this.buildMobaBattlefieldVisualSync());
    }
  }

  private triggerStrongholdVictory(winnerSlot: 1 | 2): void {
    if (this.roundTransitionTimer > 0) return;
    const tb = this.tacticalBattlefield;
    const loserBase = winnerSlot === 1 ? tb.team2Base : tb.team1Base;
    const winner = winnerSlot === 1 ? this.p1 : this.p2;
    const loser = winnerSlot === 1 ? this.p2 : this.p1;
    loserBase.hp = 0;

    if (this.mobaBattlefield.active) {
      const nexus = this.mobaBattlefield.towers.find((t) => t.tier === 'nexus' && t.team === loserBase.team);
      if (nexus) {
        nexus.hp = 0;
        nexus.alive = false;
        nexus.targetingHero = false;
        nexus.targetPos = null;
      }
    } else if (winnerSlot === 1) {
      this.mobaStats.p1TowersDestroyed += 1;
    } else {
      this.mobaStats.p2TowersDestroyed += 1;
    }

    _tacticalBasePos.set(loserBase.x, 2, loserBase.z);
    this.vfx.spawnGalaxyImpactDome(_tacticalBasePos, 0xfbc024, 0xf97316);
    this.vfx.spawnConquerorSkySplit(winner.position, _tacticalBasePos, winnerSlot === 1 ? 0x38bdf8 : 0xef4444);
    this.vfx.spawnFireExplosion(_tacticalBasePos, 0xf97316, 2.2);
    this.vfx.spawnRockDebris(_tacticalBasePos, 16, 0xfbc024, 1.5);
    this.pendingNavalSalvos.length = 0;
    this.clearTripleTeamUltVisual();
    this.sound.stopGear5Drums();
    this.sound.setLowHpHeartbeat(false);
    this.sound.playFinisherBoom();
    this.slowMoTimer = 0.72;
    if (this.screenFlashesEnabled) {
      this.impactFrameMode = 'invert';
      this.impactFrameTimer = 0.14;
      this.triggerChromaticPunch(0.01, 0.36);
    }
    this.cameraRig.addTrauma(1);
    loser.state = 'ko';
    winner.roundsWon = 2;
    this.winnerSlot = winnerSlot;
    this.roundTransitionTimer = 1.9;
    this.recomputeTacticalGrade();
    this.syncArenaTwinStrongholds(this.buildTwinStrongholdVisualSync());
    if (this.mobaBattlefield.active) {
      this.syncArenaMobaBattlefield(this.buildMobaBattlefieldVisualSync());
    }

    const isMoba = this.mobaBattlefield.active;
    this.showBanner(
      winnerSlot === 1
        ? isMoba
          ? '🏆 PHÁ SẬP TRỤ CHÍNH ĐỊCH! CHIẾN THẮNG TUYỆT ĐỐI!'
          : '💥 PHÁ HỦY PHÁO ĐÀI ĐỊCH! CHIẾN THẮNG TUYỆT ĐỐI!'
        : isMoba
          ? '💥 TRỤ CHÍNH PHE TA ĐÃ SỤP ĐỔ!'
          : 'PHÁO ĐÀI PHE TA THẤT THỦ!',
      winnerSlot === 1
        ? `${winner.spec.name.toUpperCase()} CÔNG PHÁ NHÀ CHÍNH THÀNH CÔNG!`
        : `${winner.spec.name.toUpperCase()} ĐÃ PHÁ SẬP TRỤ CHÍNH PHE TA!`,
      winnerSlot === 1 ? '#fde047' : '#ef4444'
    );
    this.emitHudImmediate();
  }

  private triggerTacticalScoreVictory(winnerSlot: 1 | 2): void {
    if (this.roundTransitionTimer > 0) return;
    const winner = winnerSlot === 1 ? this.p1 : this.p2;
    const tb = this.tacticalBattlefield;
    this.pendingNavalSalvos.length = 0;
    this.clearTripleTeamUltVisual();
    this.sound.stopGear5Drums();
    this.sound.setLowHpHeartbeat(false);
    this.sound.playFinisherBoom();
    this.slowMoTimer = 0.6;
    this.cameraRig.addTrauma(0.85);
    winner.roundsWon = 2;
    this.winnerSlot = winnerSlot;
    this.roundTransitionTimer = 1.8;
    this.recomputeTacticalGrade();
    this.syncArenaTwinStrongholds(this.buildTwinStrongholdVisualSync());
    this.showBanner(
      winnerSlot === 1
        ? `🏆 THỐNG TRỊ CHIẾN THUẬT ${tb.maxScore}/${tb.maxScore}! CHIẾN THẮNG!`
        : `ĐỐI THỦ ĐẠT ${tb.maxScore}/${tb.maxScore} ĐIỂM CHIẾN THUẬT!`,
      `${winner.spec.name.toUpperCase()} LÀM CHỦ HOÀN TOÀN ĐẠI HẢI TRÌNH!`,
      winnerSlot === 1 ? '#fde047' : '#ef4444'
    );
    this.emitHudImmediate();
  }

  private buildTwinStrongholdVisualSync(): TwinStrongholdVisualSync {
    const tb = this.tacticalBattlefield;
    return {
      active: tb.active,
      team1Base: {
        x: tb.team1Base.x,
        z: tb.team1Base.z,
        hpRatio: tb.team1Base.hp / Math.max(1, tb.team1Base.maxHp),
        underAttack: tb.team1Base.underAttackTimer > 0,
        inFountain: tb.team1InFountain,
        turretFireFlash: tb.team1Base.turretFireFlash,
      },
      team2Base: {
        x: tb.team2Base.x,
        z: tb.team2Base.z,
        hpRatio: tb.team2Base.hp / Math.max(1, tb.team2Base.maxHp),
        underAttack: tb.team2Base.underAttackTimer > 0,
        inFountain: tb.team2InFountain,
        turretFireFlash: tb.team2Base.turretFireFlash,
      },
      objectives: tb.objectives.map((o) => ({
        id: o.id,
        x: o.x,
        z: o.z,
        ownerTeam: o.ownerTeam,
        capturingTeam: o.capturingTeam,
        capturePct: o.capturePct,
        contested: o.contested,
      })),
      dominationTeam: tb.dominationTeam,
    };
  }

  private syncArenaTwinStrongholds(sync: TwinStrongholdVisualSync | null): void {
    this.arena?.syncTwinStrongholds(sync);
  }

  private buildMobaBattlefieldVisualSync(): MobaBattlefieldVisualSync {
    const mb = this.mobaBattlefield;
    return {
      active: mb.active,
      team1Faction: mb.team1Faction,
      team2Faction: mb.team2Faction,
      towers: mb.towers.map((t) => ({
        id: t.id,
        team: t.team,
        tier: t.tier,
        x: t.x,
        z: t.z,
        hpRatio: t.hp / Math.max(1, t.maxHp),
        attackRange: t.attackRange,
        alive: t.alive,
        underAttack: t.underAttackTimer > 0,
        targetingHero: t.targetingHero,
        fireFlash: t.fireFlash,
        targetPos: t.targetPos,
      })),
      bushes: mb.bushes.map((b) => ({
        id: b.id,
        x: b.x,
        z: b.z,
        radius: b.radius,
        p1Inside: b.p1Inside,
      })),
      minions: mb.minions.map((m) => ({
        id: m.id,
        team: m.team,
        faction: m.faction,
        kind: m.kind,
        x: m.x,
        z: m.z,
        yaw: m.yaw,
        hpRatio: m.hp / Math.max(1, m.maxHp),
        attacking: m.attackAnimTimer > 0,
      })),
      monsters: mb.monsters.map((m) => ({
        id: m.id,
        kind: m.kind,
        x: m.x,
        z: m.z,
        yaw: m.yaw,
        hpRatio: m.hp / Math.max(1, m.maxHp),
        alive: m.alive,
        evolved15Min: m.evolved15Min,
        inCombat: m.inCombat,
      })),
      healthRelics: mb.healthRelics.map((r) => ({
        id: r.id,
        x: r.x,
        z: r.z,
        available: r.available,
      })),
      vanguardBeasts: mb.vanguardBeasts.map((b) => ({
        id: b.id,
        team: b.team,
        x: b.x,
        z: b.z,
        yaw: b.yaw,
        hpRatio: b.hp / Math.max(1, b.maxHp),
        isSupreme: b.isSupreme,
      })),
    };
  }

  private syncArenaMobaBattlefield(sync: MobaBattlefieldVisualSync | null): void {
    this.arena?.syncMobaBattlefield?.(sync);
  }

  private buildTacticalBattlefieldHud(): TacticalBattlefieldHudState | null {
    const tb = this.tacticalBattlefield;
    if (!tb.active || this.phase === 'title' || !this.p1 || !this.p2) return null;

    const toStrongholdHud = (b: TacticalStrongholdInternal): TacticalStrongholdHud => ({
      team: b.team,
      hp: Math.round(b.hp),
      maxHp: b.maxHp,
      x: b.x,
      z: b.z,
      underAttack: b.underAttackTimer > 0,
      turretActive: b.turretActive,
    });

    const toObjectiveHud = (o: TacticalObjectiveInternal): TacticalObjectiveNodeHud => ({
      id: o.id,
      label: o.label,
      buffShort: o.buffShort,
      x: o.x,
      z: o.z,
      ownerTeam: o.ownerTeam,
      capturingTeam: o.capturingTeam,
      capturePct: Math.round(o.capturePct),
      contested: o.contested,
    });

    const mb = this.mobaBattlefield;
    let mobaExtras: Partial<TacticalBattlefieldHudState> = {};
    if (mb.active) {
      const t1Fortified = this.isMobaNexusFortified(1);
      const t2Fortified = this.isMobaNexusFortified(2);
      const mobaTowers: MobaTowerHud[] = mb.towers.map((t) => ({
        id: t.id,
        team: t.team,
        tier: t.tier,
        label: t.label,
        x: t.x,
        z: t.z,
        hp: Math.round(t.hp),
        maxHp: t.maxHp,
        attackRange: t.attackRange,
        alive: t.alive,
        underAttack: t.underAttackTimer > 0,
        targetingHero: t.targetingHero,
        fortified: t.tier === 'nexus' && (t.team === 1 ? t1Fortified : t2Fortified),
      }));
      const mobaBushes: MobaBushHud[] = mb.bushes.map((b) => ({
        id: b.id,
        x: b.x,
        z: b.z,
        radius: b.radius,
        p1Inside: b.p1Inside,
      }));
      const mobaMinions: MobaMinionDotHud[] = mb.minions.map((m) => ({
        id: m.id,
        team: m.team,
        faction: m.faction,
        kind: m.kind,
        x: m.x,
        z: m.z,
        hpRatio: m.hp / Math.max(1, m.maxHp),
      }));
      const mobaMonsters: MobaJungleMonsterHud[] = mb.monsters.map((m) => ({
        id: m.id,
        kind: m.kind,
        name: m.name,
        x: m.x,
        z: m.z,
        hp: Math.round(m.hp),
        maxHp: m.maxHp,
        alive: m.alive,
        respawnSec: Math.ceil(m.respawnSec),
        evolved15Min: m.evolved15Min,
      }));
      const mobaHealthRelics: MobaHealthRelicHud[] = mb.healthRelics.map((r) => ({
        id: r.id,
        x: r.x,
        z: r.z,
        available: r.available,
      }));
      const defaultLanes: MobaLaneId[] = ['mid', 'top', 'bot'];
      const toHeroActorHud = (f: Fighter, team: 1 | 2, idx: number): MobaHeroActorHud => {
        const meta = this.mobaHeroMeta.get(f);
        const lane = meta?.lane ?? defaultLanes[idx] ?? 'mid';
        const isPlayer = f === this.p1;
        const alive = f.hp > 0 && f.state !== 'ko';
        const respawnSec = alive
          ? 0
          : f === this.p1
            ? Math.ceil(this.p1RespawnTimer)
            : f === this.p2
              ? Math.ceil(this.p2RespawnTimer)
              : Math.ceil(meta?.respawnSec ?? this.benchRespawnTimers.get(f) ?? 0);
        return {
          slotKey: meta?.slotKey ?? `${team === 1 ? 'p1' : 'p2'}_${idx}`,
          team,
          characterId: f.spec.id,
          name: f.spec.name,
          level: meta?.level ?? 1,
          x: f.position.x,
          z: f.position.z,
          yaw: f.facingYaw,
          hpRatio: Math.max(0, Math.min(1, f.hp / Math.max(1, f.maxHp))),
          alive,
          respawnSec,
          isPlayer,
          inBush: f === this.p1 ? mb.p1InBush : f === this.p2 ? mb.p2InBush : !!meta?.inBush,
          laneLabel: this.getMobaLaneLabel(lane),
        };
      };
      const mobaHeroActors: MobaHeroActorHud[] = [
        ...this.p1Squad.map((f, idx) => toHeroActorHud(f, 1, idx)),
        ...this.p2Squad.map((f, idx) => toHeroActorHud(f, 2, idx)),
      ];
      const p1ActiveBuffs: MobaActiveBuffHud[] = mb.team1Buffs.map((b) => ({
        ...b,
        remainingSec: Math.ceil(b.remainingSec),
      }));

      mobaExtras = {
        team1Faction: mb.team1Faction,
        team2Faction: mb.team2Faction,
        mobaTowers,
        mobaBushes,
        mobaMinions,
        mobaMonsters,
        mobaHeroActors,
        mobaHealthRelics,
        p1ActiveBuffs,
        kingKongEvolved15Min: mb.kingKongEvolved15Min,
        cameraPeekActive: !!this.mobaCameraPeekTarget,
        cameraPeekTarget: this.mobaCameraPeekTarget,
        p1InBush: mb.p1InBush,
        p1AmbushReady: mb.p1AmbushReady,
        p1UnderEnemyTowerAggro: mb.p1UnderEnemyTowerAggro,
        p1MinionKills: mb.p1MinionKills,
        p1TacticalGold: mb.p1TacticalGold,
        nextWaveCountdownSec: Math.max(0, Math.ceil(mb.waveCountdownSec)),
      };
    }

    return {
      active: true,
      modeLabel: tb.modeLabel,
      arenaRadius: tb.arenaRadius,
      team1Base: toStrongholdHud(tb.team1Base),
      team2Base: toStrongholdHud(tb.team2Base),
      objectives: tb.objectives.map(toObjectiveHud) as [
        TacticalObjectiveNodeHud,
        TacticalObjectiveNodeHud,
        TacticalObjectiveNodeHud,
      ],
      team1Score: Math.round(tb.team1Score),
      team2Score: Math.round(tb.team2Score),
      maxScore: tb.maxScore,
      team1InFountain: tb.team1InFountain,
      team2InFountain: tb.team2InFountain,
      dominationTeam: tb.dominationTeam,
      p1Pos: { x: this.p1.position.x, z: this.p1.position.z },
      p2Pos: { x: this.p2.position.x, z: this.p2.position.z },
      skillMetrics: {
        perfectGuards: tb.skillMetrics.perfectGuards,
        observationDodges: tb.skillMetrics.observationDodges,
        objectiveCaptures: tb.skillMetrics.objectiveCaptures,
        siegeDamage: Math.round(tb.skillMetrics.siegeDamage),
        tacticalGrade: tb.skillMetrics.tacticalGrade,
      },
      mobaStats: { ...this.mobaStats },
      p1RespawnSec: this.p1RespawnTimer > 0 ? Math.ceil(this.p1RespawnTimer) : 0,
      p2RespawnSec: this.p2RespawnTimer > 0 ? Math.ceil(this.p2RespawnTimer) : 0,
      ...mobaExtras,
    };
  }

  private buildSquadHudState(slot: 1 | 2): FighterHudState {
    const active = slot === 1 ? this.p1 : this.p2;
    const opponent = slot === 1 ? this.p2 : this.p1;
    const squad = slot === 1 ? this.p1Squad : this.p2Squad;
    const activeIdx = slot === 1 ? this.p1ActiveIdx : this.p2ActiveIdx;
    const assist = slot === 1 ? this.p1Assist : this.p2Assist;

    const bench: BenchMemberHudState[] = [];
    if (this.teamFormat === '3v3') {
      let benchOrder = 0;
      const limit = Math.min(3, squad.length);
      for (let i = 0; i < limit; i++) {
        if (i === activeIdx) continue;
        benchOrder += 1;
        const member = squad[i];
        const form = member.currentForm;
        const formName =
          form.id === 'luffy_gear4'
            ? member.subMode === 'boundman'
              ? 'Gear 4: Boundman'
              : 'Gear 4: Snakeman'
            : form.name;
        bench.push({
          benchOrder: benchOrder as 1 | 2,
          characterId: member.spec.id,
          name: member.spec.name,
          formIndex: member.formIndex,
          formName,
          isGear5: form.id === 'luffy_gear5',
          assistActive: assist?.fighter === member,
          rage: Math.round(member.rage),
          maxRage: member.maxRage,
          hp: Math.round(member.hp),
          maxHp: Math.round(member.maxHp),
        });
      }
    }

    const canHighSpeedChase =
      opponent.state === 'launched' || (!opponent.isGrounded && opponent.position.y > 1.75 && opponent.state === 'hitstun');
    const freeTraining = this.mode === 'training' && this.trainingInfiniteCooldowns && slot === 1;
    const awakenReady =
      active.formIndex >= active.spec.forms.length - 1
        ? 'none'
        : freeTraining
          ? 'max'
          : getAwakenReadyState(active.rage, active.haki);

    return {
      ...active.toHudState(),
      bench: this.teamFormat === '3v3' ? bench : [],
      switchCooldown: Number((slot === 1 ? this.p1SwitchCd : this.p2SwitchCd).toFixed(1)),
      maxSwitchCooldown: TAG_SWITCH_COOLDOWN_SEC,
      assistCooldown: Number((slot === 1 ? this.p1AssistCd : this.p2AssistCd).toFixed(1)),
      maxAssistCooldown: PARTNER_ASSIST_COOLDOWN_SEC,
      canHighSpeedChase,
      awakenReady,
    };
  }

  private emitHudImmediate(): void {
    this.hudEmitAcc = 0;
    this.emitHud();
  }

  private buildFlagshipHudEntry(side: 'p1' | 'p2'): FlagshipHudState {
    const spec = side === 'p1' ? this.resolveP1ActiveShipSpec() : this.resolveP2ActiveShipSpec();
    const fighter = side === 'p1' ? this.p1 : this.p2;
    const bonuses = computeShipCombatBonuses(spec.shipId, spec.level, fighter.spec.id);
    const shipRage = side === 'p1' ? this.p1ShipRage : this.p2ShipRage;
    const barrageCount = side === 'p1' ? this.p1BarrageCount : this.p2BarrageCount;
    const freeTraining = side === 'p1' && this.mode === 'training' && this.trainingInfiniteCooldowns;
    return {
      shipId: bonuses.shipId,
      shipName: bonuses.shipName,
      level: bonuses.level,
      accentHex: bonuses.accentHex,
      secondaryHex: bonuses.secondaryHex,
      navalSupportName: bonuses.navalSupportName,
      roleBadgeVi: bonuses.activeCannon.roleBadgeVi,
      cannonName: bonuses.activeCannon.cannonName,
      shipRage: Math.max(0, Math.min(MAX_SHIP_RAGE, Number(shipRage.toFixed(1)))),
      maxShipRage: MAX_SHIP_RAGE,
      canManualFire: freeTraining || shipRage >= 80,
      barrageCount,
      triggered: barrageCount > 0,
      competitiveCapped: this.isCompetitiveOnlinePvP(),
    };
  }

  private buildMobaRiftHudSnapshot(): MobaRiftHudSnapshot | null {
    if (!this.mobaRiftActive) return null;
    const camHud = this.cameraRig.getMobaCameraHudState();

    return {
      active: true,
      roomCode: this.mobaRoomCode,
      localUid: this.mobaLocalUid,
      localTeam: this.onlineLocalTeam,
      elapsedSec: this.mobaElapsedSec,
      team1Kills: this.mobaTeam1Kills,
      team2Kills: this.mobaTeam2Kills,
      inBase: this.p1 ? isPointInsideTeamBase(this.p1.position.x, this.p1.position.z, this.onlineLocalTeam) : false,
      inRiver: this.p1 ? isPointInRiver(this.p1.position.x, this.p1.position.z) : false,
      heroes: this.mobaHeroes,
      lostEnemies: this.lostEnemies,
      towers: this.mobaTowers,
      minions: this.mobaMinions,
      monsters: this.mobaMonsters,
      surrender: this.mobaSurrender,
      pings: this.mobaPings.length > 0 ? this.mobaPings.map((p) => ({ ...p })) : EMPTY_MOBA_PINGS,
      recentEvents: this.mobaRecentEvents.length > 0 ? [...this.mobaRecentEvents] : EMPTY_MOBA_EVENTS,
      mapTheme: this.mobaMapTheme,
      allowRemoteShop: this.mobaAllowRemoteShop || !!this.localMobaDemoSim?.allowRemoteShop,
      bossesEvolved10Min: !!this.mobaMonsters.some((m) => m.evolved10Min),
      cameraLocked: camHud.locked,
      cameraFollowHeading: camHud.followHeading,
      cameraZoomDist: camHud.zoomDist,
      cameraYawDeg: Math.round(camHud.yawDeg),
      ...(() => {
        const localMh = this.mobaHeroByUid.get(this.mobaLocalUid);
        const kit = getHeroMobaCcKit(localMh?.fighterId ?? this.p1?.spec.id ?? 'luffy');
        const topCc = localMh?.cc && localMh.cc.length > 0 ? localMh.cc[0] : null;
        const localInstantBush =
          this.p1 && this.p1.hp > 0 && this.p1RespawnTimer <= 0
            ? resolveBushIdAtPoint(this.p1.position.x, this.p1.position.z)
            : null;
        return {
          localInBush: Boolean(localMh?.alive && localInstantBush),
          localBushRevealed: Boolean(localMh?.alive && localInstantBush && localMh?.revealedInBush),
          localLurking: Boolean(localMh?.alive && localInstantBush && localMh?.ambushEdgeReady && !localMh?.revealedInBush),
          localActiveCc: topCc ? { kind: topCc.k, remainingMs: topCc.t } : null,
          localHeroCcSummaryVi: kit.summaryVi,
          localHeroCcSummaryEn: kit.summaryEn,
        };
      })(),
      allyUnion: this.unionState(),
      unionFilm: this.unionStage.film,
    };
  }

  private emitHud(): void {
    if (!this.p1 || !this.p2) return;
    this.hudEmitAcc = 0;

    const flagshipHud = this.buildFlagshipHudEntry('p1');
    const p2FlagshipHud = this.buildFlagshipHudEntry('p2');
    const teamUlt = this.getTeamUltimateStatus(1);
    const observationQte = this.observationQte
      ? {
          active: this.observationQte.active,
          phase: this.observationQte.phase,
          defenderSlot: this.observationQte.defenderSlot,
          isHumanDefender: this.observationQte.isHumanDefender,
          stageTimeLeft: this.observationQte.stageTimeLeft,
          stageDuration: this.observationQte.stageDuration,
          sequence: [...this.observationQte.sequence],
          sequenceIndex: this.observationQte.sequenceIndex,
          dragValue: this.observationQte.dragValue,
          dragZoneStart: this.observationQte.dragZoneStart,
          dragZoneEnd: this.observationQte.dragZoneEnd,
          timingRing: this.observationQte.timingRing,
          timingTargetMin: this.observationQte.timingTargetMin,
          timingTargetMax: this.observationQte.timingTargetMax,
          rageCost: this.observationQte.rageCost,
          lockedNotice: !!this.observationQte.lockedNotice,
        } as ObservationQteHud & { lockedNotice?: boolean }
      : null;

    const snapshot: HudSnapshotWithShip = {
      phase: this.phase,
      mode: this.mode,
      teamFormat: this.teamFormat,
      difficulty: this.difficulty,
      stage: this.stage,
      weather: this.weather,
      graphicsQuality: this.graphicsQuality,
      fps: Math.round(this.smoothedFps),
      trainingDummyMode: this.trainingDummyMode,
      trainingInfiniteCooldowns: this.trainingInfiniteCooldowns,
      freeCamera: this.cameraRig?.freeCameraEnabled ?? false,
      customVrmLoaded: !!(this.customP1Vrm || this.customP1UniversalAvatar),
      customVrmName: this.customP1UniversalAvatar?.name ?? this.customP1Vrm?.name ?? null,
      roundNumber: this.roundNumber,
      roundTimer: Math.floor(this.roundTimer),
      unlimitedTime: true,
      p1SquadIds: [...this.p1SquadIds],
      p2SquadIds: [...this.p2SquadIds],
      p1: { ...this.buildSquadHudState(1), skillChain: this.skillChains.hud(this.p1), mixedTier: this.mouseChains.mixedTier },
      p2: this.buildSquadHudState(2),
      hakiClash: { ...this.hakiClash },
      cinematic: this.cinematic ? { ...this.cinematic } : null,
      observationQte,
      floatingTexts: [...this.floatingTexts],
      banner: this.banner ? { ...this.banner } : null,
      impactFrameMode: this.impactFrameMode,
      inputHistory: [...this.inputHistory],
      winnerSlot: this.winnerSlot,
      muted: this.sound.muted,
      showcaseFocus: this.showcaseFocus,
      onlineMode: this.onlineMode,
      botPractice: !this.onlineMode || !this.onlineLocalUid || this.isMobaBotDemoActive(),
      bossRaidHud: this.bossRaidHud,
      treasureRushHud: this.treasureRushHud,
      isRecordingVideo: this.isRecordingVideo,
      tacticalShopEligible: this.isTacticalShopEligible(),
      tacticalShopOpen: this.tacticalShopOpen,
      tacticalShopCountdown: this.tacticalShopCountdown === null ? null : Math.ceil(this.tacticalShopCountdown),
      battleItemInventory: { ...this.battleItemState.inventory },
      battleItemPurchaseCounts: { ...this.battleItemState.purchaseCounts },
      battleItemCooldowns: { ...this.battleItemState.cooldowns },
      battleItemActiveBuffLabels: this.getBattleItemActiveBuffLabels(),
      duelUnionFilm: this.isMobaRiftMode() ? null : this.unionStage.film,
      canTeamUltimate: teamUlt.canTeamUltimate,
      teamUltChargePct: teamUlt.teamUltChargePct,
      p1GuardBreakCharge:
        this.p1LightChargeHold >= 0.22
          ? (() => {
              const metrics = this.getGuardBreakChargeMetrics();
              const progress = Math.min(
                1,
                (this.p1LightChargeHold - 0.22) / Math.max(0.2, metrics.requiredSec)
              );
              return {
                active: true,
                progress,
                ready: progress >= 1,
                targetArmor: metrics.targetArmor,
                attackerArmorPenPct: metrics.attackerArmorPenPct,
                requiredSec: metrics.requiredSec,
              };
            })()
          : null,
      tacticalBattlefield: this.buildTacticalBattlefieldHud(),
      mobaRift: this.buildMobaRiftHudSnapshot(),
      relayDuel: this.buildRelayDuelHud(),
      flagshipHud,
      p2FlagshipHud,
      p1ShipStatusPills: this.p1.getShipStatusPills(),
      p2ShipStatusPills: this.p2.getShipStatusPills(),
      activeNavalBarrageBanner:
        this.activeNavalBarrageBanner && performance.now() < this.activeNavalBarrageBanner.expiresAt
          ? { ...this.activeNavalBarrageBanner }
          : null,
    };

    try {
      this.onHudUpdate(snapshot);
    } catch (err) {
      console.error('[GameEngine.emitHud] recovered HUD update error:', err);
    }
  }

  public dispose(): void {
    this.disposed = true;
    this.mouseChains.dispose();
    this.p1ModelAbort?.abort();
    this.p1ModelAbort = null;
    if (this.loopWatchdogId) {
      window.clearInterval(this.loopWatchdogId);
      this.loopWatchdogId = 0;
    }
    this.clearSlotModelRetry(1);
    this.clearSlotModelRetry(2);
    if (this.tripleTeamUltVisual) {
      this.tripleTeamUltVisual.finisherApplied = true;
    }
    this.clearTripleTeamUltVisual();
    this.disposeSquadBenchAvatars();
    this.disposeShowcaseAvatarLruCache();
    this.lastKeyTimeMap.clear();
    this.unsubscribeSettings?.();
    this.unsubscribeSettings = null;
    this.chromaTween?.kill();
    if (this.mediaRecorder && this.isRecordingVideo) {
      try {
        this.mediaRecorder.stop();
      } catch {
        // ignore recorder shutdown errors
      }
      this.isRecordingVideo = false;
    }

    this.clearShowcasePreviewTimers();
    this.cancelScheduledFrame();
    this.renderer?.domElement?.removeEventListener('webglcontextlost', this.handleWebglContextLost);
    this.renderer?.domElement?.removeEventListener('webglcontextrestored', this.handleWebglContextRestored);
    this.renderer?.domElement?.removeEventListener('pointerdown', this.handleMobaCanvasPointerDown);
    this.renderer?.domElement?.removeEventListener('contextmenu', this.handleMobaCanvasContextMenu);
    this.renderer?.domElement?.removeEventListener('touchstart', this.handleMobaTouchStart);
    this.renderer?.domElement?.removeEventListener('touchmove', this.handleMobaTouchMove);
    this.renderer?.domElement?.removeEventListener('touchend', this.handleMobaTouchEnd);
    window.removeEventListener('pointermove', this.handleMobaWindowPointerMove);
    window.removeEventListener('pointerup', this.handleMobaWindowPointerUp);
    window.removeEventListener('pointercancel', this.handleWindowBlur);
    window.removeEventListener('keydown', this.handleKeyDown);
    this.togglePerfOverlay(false);
    window.removeEventListener('keyup', this.handleKeyUp);
    window.removeEventListener('wheel', this.handleWheel);
    window.removeEventListener('blur', this.handleWindowBlur);
    window.removeEventListener('gld3d:player-jump', this.handlePlayerJumpEvent as EventListener);
    window.removeEventListener('gld:pet-equipped', this.handlePetEquippedEvent as EventListener);
    window.removeEventListener('gld:ship-equipped', this.handleShipEquippedEvent as EventListener);
    window.removeEventListener('gld:team-ship-selected', this.handleTeamShipSelectedEvent as EventListener);
    document.removeEventListener('visibilitychange', this.handleVisibilityChange);
    this.resizeObserver?.disconnect();

    if (this.rapierBootTimer !== null) {
      window.clearTimeout(this.rapierBootTimer);
      this.rapierBootTimer = null;
    }
    if (this.prewarmTimer !== null) {
      window.clearTimeout(this.prewarmTimer);
      this.prewarmTimer = null;
    }

    this.projectiles?.clearAll();
    this.disposeMobaRift();
    this.rapierWorld.dispose();
    this.network.disconnect();

    if (this.activePet3D) {
      this.scene?.remove(this.activePet3D.container);
      this.activePet3D.dispose();
      this.activePet3D = null;
    }
    if (this.activeFlagship3D) {
      this.scene?.remove(this.activeFlagship3D.container);
      this.activeFlagship3D.dispose();
      this.activeFlagship3D = null;
    }

    for (const f of this.p1Squad) f.dispose();
    for (const f of this.p2Squad) f.dispose();

    this.customP1Vrm?.dispose();
    this.customP1UniversalAvatar?.dispose();
    this.customP2UniversalAvatar?.dispose();
    this.studioBgTexture?.dispose();
    if (this.studioGroup) {
      this.studioGroup.traverse((obj) => {
        if (obj instanceof THREE.Mesh) {
          obj.geometry?.dispose();
          if (Array.isArray(obj.material)) {
            obj.material.forEach((m) => m.dispose());
          } else {
            obj.material?.dispose();
          }
        }
      });
    }

    if (this.statsGl) {
      try {
        this.statsGl.dispose();
      } catch {
        // ignore stats-gl cleanup errors
      }
      if (this.statsGl.dom.parentNode) {
        this.statsGl.dom.parentNode.removeChild(this.statsGl.dom);
      }
      this.statsGl = null;
    }

    this.endHitstopShake();
    this.screenFx?.dispose();
    this.screenFx = null;
    this.cameraRig?.dispose();
    this.combatText3D?.dispose();
    this.combatText3D = null;
    this.hitNumbers?.dispose();
    this.hitNumbers = null;
    this.aimView?.dispose();
    this.spellAim.dispose();
    this.vfx?.dispose();
    this.arena?.dispose();
    this.composer?.dispose();
    this.assetManager.dispose();
    this.sound.dispose();
    this.renderer?.dispose();
  }
}
