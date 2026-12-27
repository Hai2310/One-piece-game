import { SKY_RAIN, skyRainRadius } from '../../shared/skyRain.ts';
import { breathHits, breathShape, breathSlot, type BreathShape } from '../../shared/dragonBreath.ts';
import { energyLink } from '../../shared/skillLinks.ts';
import { SKILL_VARIANTS, FIGHTER_CATALOG } from '../../shared/economyCatalog.ts';
import { signatureBonus, signatureHit } from '../../shared/heroSignatures.ts';
import { addSignatureStacks, activatePassive, answerBlow, chargePassive, createPassive, passiveDamage, passiveView, phased,
  rewardPassive, settlePassive, canActivatePassive, type PassiveState } from '../../shared/ultimatePassives.ts';
import { createDrops, advanceDrops, dropReach, dropDamage, spendDrop } from '../../shared/ultimateDrops.ts';
import { drainHeal, supportArea, supportHeal, SUPPORT_RADIUS, ultimateDamage } from '../../shared/ultimateTechniques.ts';
import { aimStep, chargedSpec, chargePower, chargeShare, heldTarget, inZone, markRipe, openStep, rewardStep, spendStep, stepHit, stepOver,
  stepReady, stepView, swapPartner, swapSpot, ultimatePlan, type StepState, type StepUnit } from '../../shared/ultimateSteps.ts';
import { channelDuration, steerCast, steerRate, spinLaunchDirection, ultimateBeat, pulseDamage, remainingControl, aimUltimate, ultimateHits, ultimateSpec, ultimateTravel, ultimateCooldownSeconds, type UltimateCast, type UltimateSpec } from '../../shared/ultimateTargeting.ts';
import { KILL_RESET, resetsOnKill, slamsIntoWalls, WALL_SLAM } from '../../shared/ultimateMoments.ts';
import { UNION, UNION_GROUND, UNION_LIFT, unionArt, unionSpec, unionStage, type UnionFinale, type UnionNet } from '../../shared/unions.ts';
import { getCharacterSpec } from '../game/specsLoader.ts';
import { workshop, isPart, RIFT_WALK_SPEED } from '../../shared/mobaWorkshop.ts';
import { mouseVisuals } from '../../shared/mouseCombos.ts';
import { supportPulse, type SupportBand, type SupportPulse } from '../../shared/supportKits.ts';
import { FOLLOW_BASE_DAMAGE, GUARD_ANSWER, GUARD_STEP_MS, armFollow, chainBudget, followSlot, rechargeRecast, spendBudget, spendRecast, chainMoves, chainStep, followUpFor, readyStep, recastSlot, followDashes, stateSkillSlot, createFollowState, followBandOf, followCrowdControl, followReach, followView, useFollow, type FollowState, type FollowUpSpec, type FollowUse } from '../../shared/followUps.ts';
import { HERO_TRAITS, canPhase, skillBand, traitCrowdControl, createTrait, traitHurt, traitMoved, traitStrike, traitTick, traitView, type TraitState } from '../../shared/heroKits.ts';
import {
  MOBA_ITEM_MAP,
  MOBA_PARALYSIS_LEVEL,
  MOBA_JUNGLE_MAX_STACKS,
  MOBA_JUNGLE_STACKS_PER_KILL,
  MOBA_JUNGLE_STACK_BONUS,
  MOBA_MAP_CONFIG,
  MOBA_MONSTER_CAMPS,
  MOBA_SUMMONER_SPELL_MAP,
  MOBA_EXECUTE_RANGE,
  MOBA_FLASH_RANGE,
  MOBA_SMITE_RANGE,
  MOBA_TOWER_SPECS,
  MOBA_WALL_SPECS,
  towerClassOf,
  type MobaTowerClass,
} from '../../shared/combatConstants.ts';
import type { FighterId } from '../../shared/economyCatalog.ts';
import type { DraftLane } from '../../shared/draftLanes.ts';
import { campGrowth, gearShare, monsterClass, monsterHide } from '../../shared/monsterBalance.ts';
import { fadeRank } from '../../shared/skillDamage.ts';
import {
  applyHeroKillKdaAndRewards,
  computeMinionKillDistribution,
  computeMobaRespawnSeconds,
  lateWave,
  computeSharedXp,
  computeTowerEffectiveDamage,
  computeTowerShotDamage,
  getMobaEarlyUnlockStatus,
  getMobaFormBonus,
  getMobaUnlockedFormTier,
  getXpRequiredForNextLevel,
  MOBA_PROGRESSION,
  isPointInRiver,
  isPointInsideFountain,
  isPointInsideTeamBase,
  isPointVisibleToTeam,
  isTowerVulnerable,
  type MobaKdaHeroRecord,
  type VisionCircleSource,
  MOBA_TIER_MINION_XP,
  renownEdge,
  tierEdge,
  tierPowerLeft,
  type TierPower,
} from '../../shared/mobaRules.ts';
import { resolveSkillBushTag } from '../../shared/bushConfig.ts';
import { BushServerSystem } from './BushServerSystem.ts';
import {
  MOBA_HERO_BODY_RADIUS,
  MOBA_MINION_BODY_RADIUS,
  type MobaSolidObstacle,
  applyMobaCircleSeparation,
  buildDefaultMobaStaticPropObstacles,
  mobaStartPoint,
  buildMobaObstacles,
  getMobaMonsterCollisionRadius,
  getTowerCollisionRadius,
  MOBA_FLY_OVER_Y,
  moveWithMobaCollision,
  resolveEnemyLockedTowerBarriers,
  resolveMobaCircleObstacles,
  resolveMobaDynamicBodies,
  steerAroundMobaObstacles,
} from '../../shared/mobaCollision.ts';
import {
  BOSS_BLOWS_TO_THROW,
  BOSS_FIRST_MOVE_MS,
  BOSS_MOVE_JUMP_Y,
  BOSS_MOVE_REACH,
  BOSS_THROW_REST_MS,
  bossMoveRestMs,
  bossMoveZones,
  bossThrow,
  campMove,
  insideBossMove,
  pickBossMove,
  type BossKind,
  type BossMoveId,
  type BossMoveSpec,
  type BossMoveZone,
  type CampKind,
} from '../../shared/bossMoves.ts';
import {
  BOSS_FINAL_RISE_SEC,
  EMPEROR_BUFF_SEC,
  KRAKEN_BLESSING,
  KRAKEN_LEGION,
  SIEGE_KRAKEN,
  bossStageAt,
  bossStats,
  monsterLevelAt,
  campMoveMult,
  moveLevelMult,
  type BossStage,
  type KrakenBlessing,
} from '../../shared/bossGrowth.ts';
import {
  applyCrowdControl,
  cleanseCrowdControl,
  createCrowdControlRuntimeState,
  isHardCcKind,
  resetCrowdControlRuntimeState,
  resolveSkillCrowdControl,
  tickCrowdControl,
  toCompactCcNetList,
  type CrowdControlRuntimeState,
  type CrowdControlSpec,
  type CrowdControlTickModifiers,
} from '../../shared/crowdControl.ts';
import {
  FEED_LIMIT,
  HIT,
  type MobaFeedLine,
  type MobaFeedTarget,
  type MobaGoldReason,
} from '../../shared/mobaFeed.ts';
import type {
  MatchSlot,
  MobaEventNetPayload,
  MobaHeroBuffState,
  MobaHeroNetState,
  MobaLaneName,
  MobaMinionNetState,
  MobaMinionType,
  MobaMonsterNetState,
  MobaHeroBuffId,
  MobaMonsterType,
  MobaSummonerSpellId,
  MobaSurrenderVoteState,
  MobaTowerNetState,
  MobaTowerNetTier,
  ServerWsPacket,
} from '../../shared/protocol.ts';

export interface MobaHitAck {
  targetKind: 'hero' | 'minion' | 'tower' | 'monster';
  targetId: string;
  damage: number;
  hpAfter: number;
  maxHp: number;
  killed: boolean;
}

type AreaAction = ({ kind: 'rain'; x: number; z: number; radius: number }
  | { kind: 'breath'; shape: BreathShape; yaw: number }) & {
  slot: string; name: string; damage: number;
  hits: number; elapsed: number; next: number; duration: number; touched: Set<string>;
}

export interface MobaSimHeroInit {
  variants?: { skill1VariantId?: string; skill2VariantId?: string };
  uid: string;
  slot: MatchSlot;
  team: 1 | 2;
  username: string;
  fighterId: FighterId;
  skinId: string;
  maxHp: number;
  /** Bots never vote: they are excluded from the surrender quorum. */
  isBot?: boolean;
  /** The lane chosen in the draft; the bots of the team leave it to its player. */
  laneWish?: DraftLane;
  spellId?: MobaSummonerSpellId;
}

export interface MobaMatchSimOptions {
  fastJungleSpawn?: boolean;
  allowRemoteShop?: boolean;
}

interface InternalHeroState extends MobaKdaHeroRecord {
  variants?: MobaSimHeroInit['variants'];
  laneWish?: DraftLane;
  areaCast?: AreaAction;
  areaReady?: Partial<Record<'U_neutral' | 'I_neutral', number>>;
  passive: PassiveState;
  trait: TraitState;
  /** Jungle tool stacks from monster kills (0..MOBA_JUNGLE_MAX_STACKS). */
  jungleStacks: number;
  /** Tank/support team-play state: Q/E pulse cooldowns and ally buffs received. */
  support: { readyQ: number; readyE: number; drPct: number; drUntil: number; atkPct: number; atkUntil: number };
  /** Clocks of the tank gear: next burn / healing beat, next team shield, next blow of somebody taunted. */
  gear: { beatAt: number; rallyAt: number; strikeAt: number };
  /** Empowered basic attack granted by some Q/E skills. */
  follow: FollowState;
  slot: MatchSlot;
  username: string;
  fighterId: FighterId;
  skinId: string;
  x: number;
  y: number;
  z: number;
  facingYaw: number;
  hp: number;
  maxHp: number;
  baseMaxHp: number;
  energy: number;
  maxEnergy: number;
  xp: number;
  xpToNext: number;
  awaken: number;
  farmGold: number;
  awakenUnlockTier: number;
  subMode?: 'boundman' | 'snakeman';
  /** Thrown by an R: hitting a wall before `until` hurts. */
  wallRisk?: { by: string; until: number };
  /** Last enemy R that landed on this hero. */
  ultimateHit?: { by: string; at: number };
  /** Start of the last R that was already refunded by a kill. */
  resetCast?: number;
  ultimateCastAt?: number;
  ultimate?: { aim?:{x:number;z:number}; dropped?:boolean; lastPulse:number; controlled:Set<string>; cast: UltimateCast; start: number; elapsed: number; skill: string; damage: number;
    /** Held back since this moment: the R grows until the button is pressed again. */
    hold?: number;
    /** Heroes this part is about; it keeps up with them until it lands. */
    who?: string[] };
  /** What the R button does next (shared/ultimateSteps). */
  step?: StepState & { skill:string; damage:number };
  ultimateReadyAt?: number;
  /** Votes for a joint ultimate until then. */
  unionCall?: { since: number; until: number };
  /** The rage was just spent here: what the player's machine reports for a moment is old. */
  rageSpentAt?: number;
  cs: number;
  towerDamage: number;
  heroDamage: number;
  /** All that hit this hero, shields included: for the table after the match. */
  damageTaken: number;
  inBush: boolean;
  bushId: string | null;
  recalling: boolean;
  recallRemainingSec: number;
  disconnected: boolean;
  disconnectedAtMs: number | null;
  abandoned: boolean;
  items: string[];
  buffs: MobaHeroBuffState[];
  state: string;
  formIndex: number;
  lastMoveAtMs: number;
  /** Walking distance (m) earned with real time but not yet spent; see validateHeroMove. */
  moveBudgetM?: number;
  lastAttackAtMs: number;
  lastAttackActionAtMs: number;
  lastAttackByTargetMs: Map<string, number>;
  aoeWindowStartMs: number;
  aoeWindowTargets: Set<string>;
  lastAttackedEnemyHeroAtMs: number;
  lastHeroCombatAtMs: number;
  /** Last time an enemy-team hero damaged this hero, indexed by the attacker's team (1|2). Keeps the victim on the attacker team's screen. */
  lastHitByTeamAtMs: [number, number, number];
  recentDamagersToMe: Record<string, number>;
  rage: number;
  maxRage: number;
  summonerSpellId: MobaSummonerSpellId;
  summonerCooldownSec: number;
  summonerMaxCooldownSec: number;
  sprintBuffSec: number;
  healSpeedBuffSec: number;
  shieldHp: number;
  shieldRemainingSec: number;
  antiHealUntilMs: number;
  antiHealPct: number;
  reviveReadyAtMs: number;
  lifelineReadyAtMs: number;
  deathImmunityReadyAtMs: number;
  deathImmunityUntilMs: number;
  burnRemainingSec: number;
  burnDps: number;
  burnSourceUid: string | null;
  burnTickAcc: number;
  lastKillAtMs: number;
  multiKillCount: number;
  towerSlowUntilMs: number;
  ccState: CrowdControlRuntimeState;
  lastCcMods: CrowdControlTickModifiers;
}

interface InternalTowerState {
  id: string;
  team: 1 | 2;
  lane: MobaLaneName | 'nexus';
  tier: MobaTowerNetTier;
  x: number;
  z: number;
  hp: number;
  maxHp: number;
  armorPct: number;
  range: number;
  baseDamage: number;
  teamGoldReward: number;
  alive: boolean;
  fireCooldown: number;
  targetKind: 'none' | 'minion' | 'hero';
  targetId: string | null;
  targetX: number | null;
  targetZ: number | null;
  consecutiveHeroId: string | null;
  consecutiveHits: number;
}

interface InternalMinionState {
  id: number;
  team: 1 | 2;
  lane: MobaLaneName;
  kind: MobaMinionType;
  x: number;
  y: number;
  z: number;
  facingYaw: number;
  hp: number;
  maxHp: number;
  atk: number;
  speed: number;
  range: number;
  waypointIdx: number;
  attackCooldown: number;
  attacking: boolean;
  lastDamagerUid: string | null;
  lastDamagedAtMs: number;
  ccState: CrowdControlRuntimeState;
  /** Turned into a kraken by the blessing of the last kraken. */
  legion?: boolean;
}

interface InternalMonsterState {
  id: string;
  kind: MobaMonsterType;
  teamSide: 0 | 1 | 2;
  x: number;
  y: number;
  z: number;
  homeX: number;
  homeZ: number;
  facingYaw: number;
  hp: number;
  maxHp: number;
  atk: number;
  alive: boolean;
  respawnSec: number;
  respawnIntervalSec: number;
  goldReward: number;
  xpReward: number;
  inCombat: boolean;
  aggroUid: string | null;
  recentAttackers?: Map<string,number>;
  reconsiderAt?: number;
  attackCooldown: number;
  attackAnimTimer: number;
  attackSeq: number;
  evolved10Min: boolean;
  /** One more per minute of the match; camps take it when they respawn. */
  level: number;
  /** River bosses: the form they are in. */
  stage: BossStage;
  /** The dragon after it has left the river for good. */
  gone?: boolean;
  /** Camps: which of their two attacks is next. */
  moveTurn?: number;
  /** The announced attack in progress and when the next one may start. */
  move?: { spec: BossMoveSpec; zones: BossMoveZone[]; yaw: number; hitAtMs: number; endAtMs: number; landed: boolean } | null;
  nextMoveAtMs?: number;
  lastMove?: BossMoveId;
  /** Normal blows since the last throw (camps: since the last announced attack). */
  blows?: number;
  ccState: CrowdControlRuntimeState;
  lastCcMods: CrowdControlTickModifiers;
}

/** How fast a bot rushes with a step of its Q/E chain (m/s); players may reach 62. */
const BOT_RUSH_SPEED = 50;
/** The turning points lie between the towers of a lane, never at the foot of one. */
const LANE_WAYPOINTS_TEAM1: Record<MobaLaneName, ReadonlyArray<{ x: number; z: number }>> = {
  top: [
    { x: -102, z: 76 },
    { x: -104, z: 41 },
    { x: -104, z: -9 },
    { x: -104, z: -104 },
    { x: -9, z: -104 },
    { x: 41, z: -104 },
    { x: 76, z: -102 },
    { x: 88, z: -90 },
  ],
  mid: [
    { x: -76, z: 76 },
    { x: -43, z: 43 },
    { x: -22, z: 22 },
    { x: 0, z: 0 },
    { x: 22, z: -22 },
    { x: 43, z: -43 },
    { x: 76, z: -76 },
    { x: 88, z: -90 },
  ],
  bot: [
    { x: -76, z: 102 },
    { x: -41, z: 104 },
    { x: 9, z: 104 },
    { x: 104, z: 104 },
    { x: 104, z: 9 },
    { x: 104, z: -41 },
    { x: 102, z: -76 },
    { x: 90, z: -88 },
  ],
};

// Shared immutable paths avoid allocating a new waypoint array per red minion per tick.
const mirroredLane = (lane: MobaLaneName) => LANE_WAYPOINTS_TEAM1[lane].map(p => ({x:-p.x,z:-p.z}));
const LANE_WAYPOINTS_TEAM2 = {top: mirroredLane('top'), mid: mirroredLane('mid'), bot: mirroredLane('bot')};

export function getLaneWaypoints(team: 1 | 2, lane: MobaLaneName): ReadonlyArray<{ x: number; z: number }> {
  return (team === 1 ? LANE_WAYPOINTS_TEAM1 : LANE_WAYPOINTS_TEAM2)[lane];
}

/** Lanes are named from the own base: what one side calls its top lane is the bottom lane of the other. */
const FACING_LANE: Record<MobaLaneName, MobaLaneName> = { top: 'bot', mid: 'mid', bot: 'top' };

/** Seconds between two shots at a hero, and how much harder a tower hits the deeper he stands in its ground. */
const TOWER_BITE: Record<MobaTowerClass, { cooldown: number; depth: number }> = {
  outer: { cooldown: 0.92, depth: 1 },
  inner: { cooldown: 0.85, depth: 1.2 },
  base: { cooldown: 0.78, depth: 1.4 },
  nexus: { cooldown: 0.65, depth: 1.85 },
};

/** A push that only brushes a corner slides on; less than half of the way left means something solid stopped it. */
function pushStopped(from: { x: number; z: number }, to: { x: number; z: number }, step: { dispStepX: number; dispStepZ: number }): boolean {
  const { dispStepX: dx, dispStepZ: dz } = step;
  return (to.x - from.x) * dx + (to.z - from.z) * dz < (dx * dx + dz * dz) * 0.5;
}

interface UnionPact { who: string[]; chooser: string; until: number; botAt: number }

/** Somebody taunted: how fast it comes, how hard and how often it strikes. */
const TAUNT = { speed: 7.2, damage: 60, everyMs: 750 };

export class MobaMatchSimulation {
  public readonly roomCode: string;
  public readonly heroes: InternalHeroState[] = [];
  public readonly towers: InternalTowerState[] = [];
  public readonly minions: InternalMinionState[] = [];
  public readonly monsters: InternalMonsterState[] = [];
  public readonly bushSystem = new BushServerSystem();

  public elapsedSec = 0;
  public serverTick = 0;
  public team1Kills = 0;
  public team2Kills = 0;
  public winningTeam: 1 | 2 | null = null;
  public firstBloodClaimed = false;
  /** Form the river bosses are due to be in. */
  public bossStage: BossStage = 1;
  public surrenderByTeam: Record<1 | 2, MobaSurrenderVoteState | null> = {
    1: null,
    2: null,
  };

  private readonly pendingEvents: MobaEventNetPayload[] = [];
  /** What an R left on the ground (see `pool` in supportKits). */
  private readonly pools: Array<{ uid: string; x: number; z: number; pool: NonNullable<SupportPulse['pool']>; until: number; beatAt: number }> = [];
  private readonly pendingSupport: Array<{ at: number; uid: string; pulse: SupportPulse; band: SupportBand; follow: boolean; x: number; z: number }> = [];
  private cachedSolidObstacles: MobaSolidObstacle[] | null = null;
  private staticPropObstacles: MobaSolidObstacle[] = buildDefaultMobaStaticPropObstacles();
  private nextMinionId = 1;
  private nextEventSeq = 1;
  private waveCount = 0;
  private nextWaveAtSec = MOBA_MAP_CONFIG.minions.firstWaveSec;
  private krakenBuffRemainingSec: Record<1 | 2, number> = { 1: 0, 2: 0 };
  /** While this runs every minion of the team is a kraken. */
  private legionRemainingSec: Record<1 | 2, number> = { 1: 0, 2: 0 };
  private emperorCame = false;
  private goldAccum = 0;
  private removedMinionIdsSinceLastSnap: number[] = [];
  public readonly fastJungleSpawn: boolean;
  public readonly allowRemoteShop: boolean;
  private readonly botUids = new Set<string>();

  constructor(
    roomCode: string,
    initHeroes: MobaSimHeroInit[],
    nowMs = Date.now(),
    opts?: MobaMatchSimOptions
  ) {
    this.roomCode = roomCode;
    this.fastJungleSpawn = Boolean(opts?.fastJungleSpawn);
    this.allowRemoteShop = opts?.allowRemoteShop ?? true;
    for (let i = 0; i < initHeroes.length; i++) {
      const h = initHeroes[i];
      if (h.isBot) this.botUids.add(h.uid);
      const { x: sx, z: sz } = mobaStartPoint(h.team, h.slot);
      this.heroes.push({
        variants: h.variants,
        laneWish: h.laneWish,
        passive:createPassive(),
        trait:createTrait(),
        jungleStacks:0,
        support:{ readyQ: 0, readyE: 0, drPct: 0, drUntil: 0, atkPct: 0, atkUntil: 0 },
        gear:{ beatAt: 0, rallyAt: 0, strikeAt: 0 },
        follow:createFollowState(),
        uid: h.uid,
        slot: h.slot,
        team: h.team,
        username: h.username,
        fighterId: h.fighterId,
        skinId: h.skinId,
        x: sx,
        y: 0,
        z: sz,
        facingYaw: h.team === 1 ? Math.PI * 0.25 : -Math.PI * 0.75,
        hp: h.maxHp,
        maxHp: h.maxHp,
        baseMaxHp: h.maxHp,
        energy: 100,
        maxEnergy: 100,
        level: 1,
        xp: 0,
        xpToNext: getXpRequiredForNextLevel(1),
        gold: MOBA_MAP_CONFIG.economy.startingGold,
        awaken: 0,
        farmGold: 0,
        awakenUnlockTier: 0,
        kills: 0,
        deaths: 0,
        assists: 0,
        cs: 0,
        towerDamage: 0,
        heroDamage: 0,
        damageTaken: 0,
        alive: true,
        respawnSec: 0,
        inBush: false,
        bushId: null,
        recalling: false,
        recallRemainingSec: 0,
        disconnected: false,
        disconnectedAtMs: null,
        abandoned: false,
        items: [],
        buffs: [],
        state: 'idle',
        formIndex: 0,
        streak: 0,
        lastMoveAtMs: nowMs,
        lastAttackAtMs: 0,
        lastAttackActionAtMs: 0,
        lastAttackByTargetMs: new Map(),
        aoeWindowStartMs: 0,
        aoeWindowTargets: new Set(),
        lastAttackedEnemyHeroAtMs: 0,
        lastHeroCombatAtMs: 0,
        lastHitByTeamAtMs: [0, 0, 0],
        recentDamagersToMe: {},
        rage: 0,
        maxRage: 300,
        summonerSpellId: h.spellId ?? 'flash',
        summonerCooldownSec: 0,
        summonerMaxCooldownSec: MOBA_SUMMONER_SPELL_MAP.flash.cooldownSec,
        sprintBuffSec: 0,
        healSpeedBuffSec: 0,
        shieldHp: 0,
        shieldRemainingSec: 0,
        antiHealUntilMs: 0,
        antiHealPct: 0,
        reviveReadyAtMs: 0,
        lifelineReadyAtMs: 0,
        deathImmunityReadyAtMs: 0,
        deathImmunityUntilMs: 0,
        burnRemainingSec: 0,
        burnDps: 0,
        burnSourceUid: null,
        burnTickAcc: 0,
        lastKillAtMs: 0,
        multiKillCount: 0,
        towerSlowUntilMs: 0,
        ccState: createCrowdControlRuntimeState(),
        lastCcMods: {
          canMove: true,
          canCast: true,
          moveSpeedMult: 1,
          dispStepX: 0,
          dispStepZ: 0,
          airborneHeightM: 0,
          primaryCc: null,
        },
      });
    }

    for (let i = 0; i < MOBA_TOWER_SPECS.length; i++) {
      const t = MOBA_TOWER_SPECS[i];
      this.towers.push({
        id: t.id,
        team: t.team,
        lane: t.lane,
        tier: t.tier,
        x: t.x,
        z: t.z,
        hp: t.maxHp,
        maxHp: t.maxHp,
        armorPct: t.armorPct,
        range: t.range,
        baseDamage: t.baseDamage,
        teamGoldReward: t.teamGoldReward,
        alive: true,
        fireCooldown: 0.4,
        targetKind: 'none',
        targetId: null,
        targetX: null,
        targetZ: null,
        consecutiveHeroId: null,
        consecutiveHits: 0,
      });
    }

    for (let i = 0; i < MOBA_MONSTER_CAMPS.length; i++) {
      const c = MOBA_MONSTER_CAMPS[i];
      let firstSpawn = c.firstSpawnSec;
      if (this.fastJungleSpawn) {
        if (c.kind === 'blue_buff' || c.kind === 'red_buff') {
          firstSpawn = 5;
        } else if (
          c.kind === 'wolves' ||
          c.kind === 'giant_crab' ||
          c.kind === 'baboon_swordsman' ||
          c.kind === 'sea_ostrich'
        ) {
          firstSpawn = 10;
        } else if (c.kind === 'sea_king') {
          firstSpawn = 45;
        } else if (c.kind === 'kraken') {
          firstSpawn = 180;
        }
      }
      const spawnPending = firstSpawn > 0;
      this.monsters.push({
        id: c.id,
        kind: c.kind,
        teamSide: c.teamSide,
        x: c.x,
        y: 0,
        z: c.z,
        homeX: c.x,
        homeZ: c.z,
        facingYaw: Math.atan2(-c.x, -c.z),
        hp: spawnPending ? 0 : c.maxHp,
        maxHp: c.maxHp,
        atk: c.atk,
        alive: !spawnPending,
        respawnSec: firstSpawn,
        respawnIntervalSec: c.respawnSec,
        goldReward: c.goldReward,
        xpReward: c.xpReward,
        inCombat: false,
        aggroUid: null,
        attackCooldown: 0.8,
        attackAnimTimer: 0,
        attackSeq: 0,
        evolved10Min: false,
        level: monsterLevelAt(c.firstSpawnSec),
        stage: 1,
        ccState: createCrowdControlRuntimeState(),
        lastCcMods: {
          canMove: true,
          canCast: true,
          moveSpeedMult: 1,
          dispStepX: 0,
          dispStepZ: 0,
          airborneHeightM: 0,
          primaryCc: null,
        },
      });
    }
  }

  public drainEvents(): MobaEventNetPayload[] {
    if (this.pendingEvents.length === 0) return [];
    return this.pendingEvents.splice(0, this.pendingEvents.length);
  }

  private pushEvent(ev: Omit<MobaEventNetPayload, 'id' | 'createdAtMs'>, nowMs: number): void {
    this.pendingEvents.push({
      id: `moba_ev_${this.nextEventSeq++}`,
      createdAtMs: nowMs,
      ...ev,
    });
  }

  public epicAwareness=0;

  private engageMonster(mon:InternalMonsterState, uid:string, now:number) {
    if(!mon.inCombat && (mon.kind==='sea_king' || mon.kind==='kraken')){
      // The boss roars before its first blow.
      mon.attackCooldown=Math.max(mon.attackCooldown,1.1);
      mon.nextMoveAtMs=now+BOSS_FIRST_MOVE_MS;
    }
    mon.inCombat=true;
    const epic=mon.kind==='sea_king' || mon.kind==='kraken';
    // A river boss remembers everybody who hits it, so it does not go home while others still fight it.
    if(epic)(mon.recentAttackers??=new Map()).set(uid,now);
    if(!this.epicAwareness || !epic){
      mon.aggroUid=uid;
      return;
    }
    mon.aggroUid??=uid;
  }

  /** Whoever a river boss was after is dead or gone: the nearest of those still hitting it, if there is one. */
  private nextBossTarget(mon:InternalMonsterState, reach:number, now:number): InternalHeroState | undefined {
    let next: InternalHeroState | undefined;
    let near=Infinity;
    for(const [uid,at] of mon.recentAttackers ?? []){
      const h=this.getHero(uid);
      if(!h || !h.alive || uid===mon.aggroUid || now-at>4500 || phased(h.fighterId,h.passive,now) ||
         Math.hypot(h.x-mon.homeX,h.z-mon.homeZ)>reach)continue;
      const d=Math.hypot(h.x-mon.x,h.z-mon.z);
      if(d<near){near=d;next=h;}
    }
    return next;
  }

  /** Announces a boss attack: the marked area shows now, the blow lands after the wind-up. */
  private startBossMove(mon: InternalMonsterState, target: InternalHeroState, nowMs: number): boolean {
    if (mon.kind !== 'kraken' && mon.kind !== 'sea_king') return this.startCampMove(mon, mon.kind, target, nowMs);
    // The throw waits until the third blow has been seen; the other attacks come by the clock.
    const thrown = bossThrow(mon.kind);
    const reach = (h: InternalHeroState) => Math.hypot(h.x - mon.x, h.z - mon.z);
    const ripe = (mon.blows ?? 0) >= BOSS_BLOWS_TO_THROW && mon.attackCooldown <= 0.6 && reach(target) < thrown.radius;
    if (!ripe && nowMs < (mon.nextMoveAtMs ?? 0)) return false;
    if (reach(target) > BOSS_MOVE_REACH) return false;
    // Whoever holds its attention first, then the nearest; heroes hidden in a bush stay hidden.
    const near = this.heroes
      .filter((h) => h === target || (h.alive && !h.inBush && reach(h) < BOSS_MOVE_REACH && !phased(h.fighterId, h.passive, nowMs)))
      .sort((a, b) => (a === target ? -1 : b === target ? 1 : reach(a) - reach(b)));
    const spec = ripe ? thrown : pickBossMove(mon.kind, mon.hp / mon.maxHp, mon.evolved10Min, mon.lastMove ?? null, reach(near[0]) < 7);
    const yaw = Math.atan2(target.x - mon.x, target.z - mon.z);
    const zones = bossMoveZones(spec, mon, near, mon.evolved10Min);
    const hitAtMs = nowMs + spec.windupMs;
    mon.move = { spec, zones, yaw, hitAtMs, endAtMs: hitAtMs + spec.recoverMs, landed: false };
    if (ripe) mon.blows = 0;
    else mon.lastMove = spec.id;
    mon.facingYaw = yaw;
    this.pushEvent(
      {
        kind: 'boss_move',
        team: 0,
        detailKey: spec.id,
        x: mon.x,
        z: mon.z,
        bossMove: {
          monsterId: mon.id,
          move: spec.id,
          yaw: Math.round(yaw * 1000) / 1000,
          zones: zones.map((c) => [Math.round(c.x * 100) / 100, Math.round(c.z * 100) / 100] as [number, number]),
          windupMs: spec.windupMs,
          ...(mon.stage > 1 ? { stage: mon.stage } : {}),
        },
      },
      nowMs
    );
    return true;
  }

  /** Jungle camps use one of their two attacks after every third blow, in turns. Only the snapshot tells who can see it. */
  private startCampMove(mon: InternalMonsterState, kind: CampKind, target: InternalHeroState, nowMs: number): boolean {
    if ((mon.blows ?? 0) < BOSS_BLOWS_TO_THROW || mon.attackCooldown > 0.6) return false;
    const spec = campMove(kind, mon.moveTurn ?? 0);
    const dx = target.x - mon.x;
    const dz = target.z - mon.z;
    if (Math.hypot(dx, dz) > spec.radius) return false;
    mon.moveTurn = (mon.moveTurn ?? 0) + 1;
    mon.blows = 0;
    mon.facingYaw = Math.atan2(dx, dz);
    const hitAtMs = nowMs + spec.windupMs;
    mon.move = { spec, zones: [{ x: mon.x, z: mon.z }], yaw: mon.facingYaw, hitAtMs, endAtMs: hitAtMs + spec.recoverMs, landed: false };
    return true;
  }

  private callOffBossMove(mon: InternalMonsterState, nowMs: number): void {
    if (mon.move && !mon.move.landed && !mon.move.spec.camp) {
      this.pushEvent({ kind: 'boss_move', team: 0, targetUid: mon.id, x: mon.x, z: mon.z }, nowMs);
    }
    mon.move = null;
  }

  private landBossMove(mon: InternalMonsterState, nowMs: number): void {
    const move = mon.move!;
    move.landed = true;
    const { spec, zones, yaw } = move;
    for (const h of this.heroes) {
      if (!h.alive || (spec.jumpable && h.y >= BOSS_MOVE_JUMP_Y)) continue;
      if (!insideBossMove(spec, zones, yaw, h.x, h.z, MOBA_HERO_BODY_RADIUS * 0.35)) continue;
      const dealt = this.applyDamageToHero(h, mon.atk * spec.atkMult * (spec.camp ? campMoveMult : moveLevelMult)(mon.level), null, nowMs, { isTrueDamage: true });
      if (dealt <= 0 || !h.alive) continue;
      const lane = spec.shape === 'line';
      this.shoveHero(h, spec.cc, lane ? Math.sin(yaw) : h.x - mon.x, lane ? Math.cos(yaw) : h.z - mon.z, nowMs);
    }
  }

  /** Crowd control from the map itself (bosses): same rules as control from an enemy hero. */
  private shoveHero(target: InternalHeroState, cc: CrowdControlSpec, dirX: number, dirZ: number, nowMs: number): void {
    const res = applyCrowdControl(target.ccState, cc, {
      nowMs,
      dirX,
      dirZ,
      tenacityPct: this.tenacityOf(target),
      superArmor: target.shieldHp > 0 && target.shieldRemainingSec > 2.5,
    });
    if (!res.applied) return;
    const mods = tickCrowdControl(target.ccState, 60, nowMs);
    target.lastCcMods = mods;
    if (mods.dispStepX !== 0 || mods.dispStepZ !== 0) {
      const clamped = moveWithMobaCollision(
        target.x, target.z, target.x + mods.dispStepX, target.z + mods.dispStepZ, target.y,
        MOBA_HERO_BODY_RADIUS, this.getSolidObstacles(), MOBA_MAP_CONFIG.halfSize - 2
      );
      target.x = Math.round(clamped.x * 100) / 100;
      target.z = Math.round(clamped.z * 100) / 100;
    }
    if (mods.airborneHeightM > 0) target.y = Math.round(mods.airborneHeightM * 100) / 100;
  }

  public isRosterBot(uid:string):boolean { return this.botUids.has(uid); }

  public getHero(uid: string): InternalHeroState | undefined {
    return this.heroes.find((h) => h.uid === uid);
  }

  public setHeroConnected(uid: string, connected: boolean, nowMs = Date.now()): void {
    const h = this.getHero(uid);
    if (!h) return;
    if (connected) {
      const wasDc = h.disconnected;
      h.disconnected = false;
      h.disconnectedAtMs = null;
      if (wasDc) {
        this.pushEvent(
          {
            kind: 'player_reconnected',
            team: h.team,
            actorUid: h.uid,
            actorName: h.username,
          },
          nowMs
        );
      }
    } else {
      h.disconnected = true;
      h.disconnectedAtMs = nowMs;
      h.recalling = false;
      h.recallRemainingSec = 0;
    }
  }

  public syncHeroRage(uid: string, rage: number): void {
    const h = this.getHero(uid);
    if (!h || !Number.isFinite(rage)) return;
    h.rage = Math.max(0, Math.min(h.maxRage, Math.round(rage)));
  }

  /** The live rage bar of a player, as their own machine counts it. */
  public noteHeroRage(uid: string, rage: number, nowMs: number): void {
    const h = this.getHero(uid);
    if (h && nowMs - (h.rageSpentAt ?? 0) > 900) this.syncHeroRage(uid, rage);
  }

  // ───── the joint ultimate ─────
  private readonly unionReadyAt = { 1: 0, 2: 0 };
  private readonly unions: { who: string[]; cast: UltimateCast; team: 1 | 2; at: number }[] = [];

  private canUnite(h: InternalHeroState, nowMs: number): boolean {
    return h.alive && !h.disconnected && h.level >= UNION.level && h.rage >= UNION.rage && !h.ultimate && tickCrowdControl(h.ccState, 0, nowMs).canCast;
  }
  /** Seconds until this team may strike together again. */
  public unionWait(team: 1 | 2, nowMs: number): number { return Math.max(0, (this.unionReadyAt[team] - nowMs) / 1000); }

  /** The three who have agreed, and the one among them who chooses the ground. Nothing is paid before it is chosen. */
  private readonly pacts: { 1?: UnionPact; 2?: UnionPact } = {};

  /** Partners of this hero right now: near, ready, and (with `agreed`) with a vote of their own. */
  private unionCrew(h: InternalHeroState, nowMs: number, agreed: boolean): InternalHeroState[] {
    return this.heroes.filter((a) => a !== h && a.team === h.team && Math.hypot(a.x - h.x, a.z - h.z) <= UNION.near && this.canUnite(a, nowMs) && (!agreed || nowMs < (a.unionCall?.until ?? 0)))
      .sort((a, b) => (a.unionCall?.since ?? Infinity) - (b.unionCall?.since ?? Infinity) || Math.hypot(a.x - h.x, a.z - h.z) - Math.hypot(b.x - h.x, b.z - h.z)).slice(0, UNION.size - 1);
  }

  /**
   * A hero votes for the joint ultimate. The vote stands for a moment: teammates see it, bots that are ready come running and agree too.
   * As soon as three who stand together have voted, one of them is drawn to choose the ground.
   */
  public callUnion(uid: string, nowMs = Date.now()): 'pact' | 'wait' | false {
    const h = this.getHero(uid);
    if (!h || this.winningTeam !== null || this.pacts[h.team] || nowMs < this.unionReadyAt[h.team] || !this.canUnite(h, nowMs)) return false;
    h.unionCall = { since: h.unionCall && nowMs < h.unionCall.until ? h.unionCall.since : nowMs, until: nowMs + UNION.callMs };
    return this.sealPact(h, nowMs) ? 'pact' : 'wait';
  }

  private sealPact(h: InternalHeroState, nowMs: number): boolean {
    const crew = this.unionCrew(h, nowMs, true);
    if (this.pacts[h.team] || crew.length < UNION.size - 1) return false;
    const who = [h, ...crew].map((m) => m.uid), chooser = who[Math.floor(Math.random() * who.length)];
    for (const m of [h, ...crew]) m.unionCall = undefined;
    this.pacts[h.team] = { who, chooser, until: nowMs + UNION.pickMs, botAt: nowMs + 900 };
    return true;
  }

  /** The one who was drawn has chosen the ground: the three strike. */
  public aimUnion(uid: string, x: number, z: number, nowMs = Date.now()): boolean {
    const h = this.getHero(uid), pact = h && this.pacts[h.team];
    if (!h || pact?.chooser !== uid || this.winningTeam !== null || !Number.isFinite(x) || !Number.isFinite(z) || !this.pactHolds(pact, nowMs)) return false;
    this.strikeUnion(h, pact, { x, z }, nowMs);
    return true;
  }

  private pactHolds(pact: UnionPact, nowMs: number): boolean {
    const all = pact.who.map((uid) => this.getHero(uid)), lead = this.getHero(pact.chooser);
    return !!lead && all.every((m) => !!m && this.canUnite(m, nowMs) && Math.hypot(m.x - lead.x, m.z - lead.z) <= UNION.bond);
  }

  /** What these three would do together. */
  private unionFinale(who: readonly InternalHeroState[]): UnionFinale {
    return unionArt(who.map((m) => ({ id: m.fighterId, form: m.formIndex, snake: m.subMode === 'snakeman' }))).finale;
  }

  /** The best place for the blow: over as many enemy heroes as possible, near to where it was pointed at. */
  public unionSpot(h: { x: number; z: number; team: 1 | 2 }, aim: { x: number; z: number }, nowMs: number, finale: UnionFinale = 'nova'): { x: number; z: number; count: number } {
    const spec = unionSpec(0, finale), half = MOBA_MAP_CONFIG.halfSize - 2;
    const foes = this.heroes.filter((e) => e.alive && e.team !== h.team && !phased(e.fighterId, e.passive, nowMs) &&
      Math.hypot(e.x - h.x, e.z - h.z) <= spec.range + (spec.shape === 'circle' ? 0.6 * spec.radius : 0) && this.isHeroVisibleToTeam(e.uid, h.team, nowMs));
    let best = { x: aim.x, z: aim.z, count: 0 }, score = 0;
    // Each enemy, and the middle between any two of them.
    for (const [i, e] of foes.entries()) for (const f of foes.slice(i)) {
      const at = this.unionGround(h, { x: (e.x + f.x) / 2, z: (e.z + f.z) / 2 }, spec, half);
      const n = at ? foes.filter((q) => ultimateHits(at, q)).length : 0, s = at ? n * 10 - Math.hypot(at.target.x - aim.x, at.target.z - aim.z) * 0.1 : 0;
      if (at && s > score) { score = s; best = { ...at.target, count: n }; }
    }
    return best;
  }

  private unionGround(from: { x: number; z: number }, to: { x: number; z: number }, spec: UltimateSpec, half = MOBA_MAP_CONFIG.halfSize - 2): UltimateCast | null {
    const cut = spec.full ? 1 : Math.min(1, spec.range / Math.max(0.01, Math.hypot(to.x - from.x, to.z - from.z))), inside = (v: number) => Math.max(-half, Math.min(half, v));
    return aimUltimate(spec, from, { x: inside(from.x + (to.x - from.x) * cut), z: inside(from.z + (to.z - from.z) * cut) }, half, true);
  }

  private strikeUnion(h: InternalHeroState, pact: UnionPact, to: { x: number; z: number }, nowMs: number): void {
    const members = [h, ...pact.who.filter((uid) => uid !== h.uid).map((uid) => this.getHero(uid)!)], from = { x: h.x, z: h.z }, finale = this.unionFinale(members);
    this.pacts[h.team] = undefined;
    // Pointed at their own feet: straight ahead.
    const cast = this.unionGround(from, to, unionSpec(0, finale)) ?? this.unionGround(from, { x: h.x + Math.sin(h.facingYaw) * 10, z: h.z + Math.cos(h.facingYaw) * 10 }, unionSpec(0, finale));
    if (!cast) return;
    const { target } = cast;
    this.unionReadyAt[h.team] = nowMs + UNION.cooldownSec * 1000;
    const net: UnionNet = { started: nowMs, fromX: Math.round(from.x * 100) / 100, fromZ: Math.round(from.z * 100) / 100, members: [] };
    for (const [i, m] of members.entries()) {
      const form = getCharacterSpec(m.fighterId).forms[m.formIndex], skill = (form?.subModeSkills?.[m.subMode ?? 'boundman'] ?? form?.skills)?.O_ult;
      m.rage = 0;
      m.rageSpentAt = nowMs;
      m.unionCall = undefined;
      m.step = undefined;
      m.areaCast = undefined;
      m.ultimateCastAt = nowMs;
      m.ultimateReadyAt = Math.max(m.ultimateReadyAt ?? 0, nowMs + UNION.blow * 1000 + 6000);
      m.ultimate = { lastPulse: -1, controlled: new Set(), start: nowMs, elapsed: 0, skill: skill?.name ?? 'R', damage: skill?.damage ?? 480,
        cast: { stage: unionStage(i, finale), share: UNION.share, spec: unionSpec(i, finale), origin: { ...from }, target: { ...target } } };
      m.shieldHp = Math.max(m.shieldHp, Math.round(m.maxHp * UNION.shield));
      m.shieldRemainingSec = Math.max(m.shieldRemainingSec, UNION.shieldSec);
      m.recalling = false;
      m.recallRemainingSec = 0;
      if (Math.hypot(target.x - m.x, target.z - m.z) > 0.3) m.facingYaw = Math.atan2(target.x - m.x, target.z - m.z);
      m.state = 'ultimate';
      net.members.push({ uid: m.uid, id: m.fighterId, form: m.formIndex, ...(m.subMode === 'snakeman' ? { snake: true } : {}), name: m.username });
    }
    this.unions.push({ who: members.map((m) => m.uid), cast, team: h.team, at: nowMs + UNION.blow * 1000 });
    this.pushEvent({ kind: 'union_strike', team: h.team, actorUid: h.uid, actorName: h.username, actorFighterId: h.fighterId, detailKey: finale,
      x: Math.round(target.x * 100) / 100, z: Math.round(target.z * 100) / 100, union: net }, nowMs);
  }

  /** Votes come together, bots answer and choose, and the great blow throws everybody it hits into the air. */
  private tickUnions(nowMs: number): void {
    for (const team of [1, 2] as const) {
      const pact = this.pacts[team];
      if (!pact) continue;
      const lead = this.getHero(pact.chooser);
      // Somebody fell, was stunned or walked away: nothing happens, and nobody has paid.
      if (!lead || !this.pactHolds(pact, nowMs)) { this.pacts[team] = undefined; continue; }
      if (nowMs < (this.botUids.has(lead.uid) ? pact.botAt : pact.until)) continue;
      const ahead = { x: lead.x + Math.sin(lead.facingYaw) * 12, z: lead.z + Math.cos(lead.facingYaw) * 12 }, spot = this.unionSpot(lead, ahead, nowMs, this.unionFinale(pact.who.map((uid) => this.getHero(uid)!)));
      this.strikeUnion(lead, pact, spot, nowMs);
    }
    for (const h of this.heroes) {
      const call = h.unionCall;
      if (!call) continue;
      if (nowMs >= call.until || !this.canUnite(h, nowMs) || nowMs < this.unionReadyAt[h.team] || this.pacts[h.team]) { h.unionCall = undefined; continue; }
      // Bots at the side of a voter agree after a short thought.
      if (nowMs - call.since > 500) for (const a of this.unionCrew(h, nowMs, false)) if (this.botUids.has(a.uid) && !a.unionCall) a.unionCall = { since: nowMs, until: call.until };
      this.sealPact(h, nowMs);
    }
    for (let i = this.unions.length; i-- > 0;) {
      const u = this.unions[i];
      if (nowMs < u.at) continue;
      this.unions.splice(i, 1);
      const by = u.who.map((uid) => this.getHero(uid)).find((m) => m?.alive);
      if (!by) continue;
      for (const e of this.heroes) {
        if (!e.alive || e.team === u.team || phased(e.fighterId, e.passive, nowMs) || !ultimateHits(u.cast, e)) continue;
        applyCrowdControl(e.ccState, UNION_LIFT, { nowMs, dirX: 0, dirZ: 1, sourceUid: by.uid, tenacityPct: this.tenacityOf(e) });
      }
    }
  }

  /** The open call of a teammate that this bot could answer: where to run. */
  public unionCallFor(uid: string, nowMs: number): { x: number; z: number } | null {
    const h = this.getHero(uid);
    if (!h || !this.canUnite(h, nowMs)) return null;
    const by = this.heroes.find((a) => a !== h && a.team === h.team && a.alive && nowMs < (a.unionCall?.until ?? 0) && Math.hypot(a.x - h.x, a.z - h.z) <= UNION.gather);
    return by ? { x: by.x, z: by.z } : null;
  }
  /** A teammate is about to be ready as well: worth keeping the rage for a moment. */
  public unionInSight(uid: string, nowMs: number): boolean {
    const h = this.getHero(uid);
    if (!h || this.unionWait(h.team, nowMs) > 4) return false;
    const soon = this.heroes.filter((a) => a !== h && a.team === h.team && a.alive && !a.disconnected && a.level >= UNION.level && a.rage >= UNION.rage * 0.72 && Math.hypot(a.x - h.x, a.z - h.z) <= UNION.gather);
    return soon.length >= UNION.size - 1;
  }

  /** What a beaten kraken gives this hero right now; the last kraken's blessing outranks the other. */
  private krakenBlessing(hero: InternalHeroState): KrakenBlessing | null {
    const has = (id: MobaHeroBuffId) => hero.buffs.some((b) => b.id === id && b.remainingSec > 0);
    return has('kraken_emperor') ? KRAKEN_BLESSING[2] : has('kraken_buff') ? KRAKEN_BLESSING[1] : null;
  }

  private addHeroRage(hero: InternalHeroState, delta: number): void {
    hero.rage = Math.max(0, Math.min(hero.maxRage, hero.rage + delta));
  }

  private healHero(hero: InternalHeroState, rawAmount: number, nowMs: number): number {
    if (!hero.alive || rawAmount <= 0) return 0;
    const antiHealActive = nowMs < hero.antiHealUntilMs && hero.antiHealPct > 0;
    const healMult = antiHealActive
      ? Math.max(0.25, 1 - Math.min(0.65, hero.antiHealPct / 100))
      : 1;
    const healed = Math.max(0, Math.round(rawAmount * healMult));
    hero.hp = Math.min(hero.maxHp, hero.hp + healed);
    return healed;
  }

  private getItemBonuses(hero: InternalHeroState): {
    atk: number;
    hp: number;
    armor: number;
    speedPct: number;
    cdrPct: number;
    lifestealPct: number;
    critPct: number;
    armorPenPct: number;
    antiHealPct: number;
    thornsPct: number;
    attackSpeedPct: number;
    revivePassive: boolean;
    lifelineShield: boolean;
    deathImmunityPassive: boolean;
    skillPowerPct: number;
    monsterDmgPct: number;
    jungleGoldPct: number;
    skillFlat: number;
    tenacityPct: number;
    burnAura: number;
    rallyShieldPct: number;
    chillPct: number;
    regenPct: number;
  } {
    let tenacityPct = 0;
    let burnAura = 0;
    let rallyShieldPct = 0;
    let chillPct = 0;
    let regenPct = 0;
    let skillFlat = 0;
    let skillPowerPct = 0;
    let monsterDmgPct = 0;
    let jungleGoldPct = 0;
    let atk = 0;
    let hp = 0;
    let armor = 0;
    let speedPct = 0;
    let cdrPct = 0;
    let lifestealPct = 0;
    let critPct = 0;
    let armorPenPct = 0;
    let antiHealPct = 0;
    let thornsPct = 0;
    let attackSpeedPct = 0;
    let revivePassive = false;
    let lifelineShield = false;
    let deathImmunityPassive = false;
    for (let i = 0; i < hero.items.length; i++) {
      const spec = MOBA_ITEM_MAP[hero.items[i]];
      if (!spec) continue;
      atk += spec.stats.atk ?? 0;
      hp += spec.stats.hp ?? 0;
      armor += spec.stats.armor ?? 0;
      speedPct += spec.stats.speedPct ?? 0;
      cdrPct += spec.stats.cdrPct ?? 0;
      lifestealPct += spec.stats.lifestealPct ?? 0;
      critPct += spec.stats.critPct ?? 0;
      armorPenPct += spec.stats.armorPenPct ?? 0;
      antiHealPct = Math.max(antiHealPct, spec.stats.antiHealPct ?? 0);
      thornsPct += spec.stats.thornsPct ?? 0;
      attackSpeedPct += spec.stats.attackSpeedPct ?? 0;
      if (spec.stats.revivePassive) revivePassive = true;
      if (spec.stats.lifelineShield) lifelineShield = true;
      if (spec.stats.deathImmunityPassive) deathImmunityPassive = true;
      skillPowerPct += spec.stats.skillPowerPct ?? 0;
      monsterDmgPct += spec.stats.monsterDmgPct ?? 0;
      jungleGoldPct += spec.stats.jungleGoldPct ?? 0;
      tenacityPct += spec.stats.tenacityPct ?? 0;
      // Passives of the same name do not add up: the strongest counts.
      burnAura = Math.max(burnAura, spec.stats.burnAura ?? 0);
      rallyShieldPct = Math.max(rallyShieldPct, spec.stats.rallyShieldPct ?? 0);
      chillPct = Math.max(chillPct, spec.stats.chillPct ?? 0);
      regenPct = Math.max(regenPct, spec.stats.regenPct ?? 0);
      const stackBonus = MOBA_JUNGLE_STACK_BONUS[spec.id];
      if (stackBonus && hero.jungleStacks > 0) {
        const n = Math.min(MOBA_JUNGLE_MAX_STACKS, hero.jungleStacks);
        atk += (stackBonus.atk ?? 0) * n;
        hp += (stackBonus.hp ?? 0) * n;
        armor += Math.round((stackBonus.armor ?? 0) * n);
        skillFlat += (stackBonus.skillFlat ?? 0) * n;
      }
    }
    return {
      atk,
      hp,
      armor,
      speedPct,
      cdrPct,
      lifestealPct,
      critPct,
      armorPenPct: Math.min(65, armorPenPct),
      antiHealPct: Math.min(60, antiHealPct),
      thornsPct: Math.min(40, thornsPct),
      attackSpeedPct: Math.min(100, attackSpeedPct),
      revivePassive,
      lifelineShield,
      deathImmunityPassive,
      skillPowerPct: Math.min(60, skillPowerPct),
      monsterDmgPct: Math.min(60, monsterDmgPct),
      jungleGoldPct: Math.min(40, jungleGoldPct),
      skillFlat,
      tenacityPct,
      burnAura,
      rallyShieldPct,
      chillPct,
      regenPct,
    };
  }

  /** A bot's chain carries it too: through whoever it strikes, or back to where the chain began. */
  public botChainMove(uid: string, band: 'Q' | 'E', to: { x: number; z: number }, nowMs: number): void {
    const h = this.getHero(uid), spec = h && readyStep(h.follow, h.fighterId, band, nowMs), p = h?.follow.recast[band];
    if (!h || !spec || !p || !chainMoves(spec.kind) || !h.lastCcMods.canMove) return;
    p.home ??= { x: h.x, z: h.z };
    const from = { x: h.x, z: h.z }, d = Math.hypot(to.x - h.x, to.z - h.z) || 1;
    const past = spec.kind === 'slam' || spec.kind === 'swap' ? -0.6 : 1.7;
    const goal = spec.kind === 'return' ? p.home : { x: to.x + (to.x - h.x) / d * past, z: to.z + (to.z - h.z) / d * past };
    if (Math.hypot(goal.x - h.x, goal.z - h.z) > (spec.kind === 'return' ? 16 : spec.range + 3)) return;
    const at = moveWithMobaCollision(h.x, h.z, goal.x, goal.z, h.y, MOBA_HERO_BODY_RADIUS, this.getSolidObstacles(), MOBA_MAP_CONFIG.halfSize - 2);
    const cm = (v: number) => Math.round(v * 100) / 100;
    h.follow.moved = { from, to: { x: cm(at.x), z: cm(at.z) } };
    h.follow.glide = { ...h.follow.moved.to, until: nowMs + 450 };
  }

  private eventAim(kind: 'hero' | 'minion' | 'tower' | 'monster', id: string): { tx?: number; tz?: number } {
    const at = kind === 'hero' ? this.getHero(id) : kind === 'minion' ? this.minions.find((m) => String(m.id) === id)
      : kind === 'monster' ? this.monsters.find((m) => m.id === id) : this.towers.find((t) => t.id === id);
    return at ? { tx: Math.round(at.x * 100) / 100, tz: Math.round(at.z * 100) / 100 } : {};
  }

  /** Hooks drag a hero all the way in, a trade of places all the way across; the rest is as the kit says. */
  private followControl(spec: FollowUpSpec, from: { x: number; z: number }, to: { x: number; z: number }): CrowdControlSpec | null {
    const cc = followCrowdControl(spec.cc);
    const far = Math.hypot(to.x - from.x, to.z - from.z);
    if (spec.kind === 'hook' && far > 1.8) {
      return { kind: 'pull', durationMs: 300, distanceM: far - 1.7, secondary: cc && cc.kind !== 'pull' ? cc : { kind: 'slow', durationMs: 1100, slowPct: 0.35 } };
    }
    if (spec.kind === 'swap') return { kind: 'pull', durationMs: 160, distanceM: Math.max(1.2, far), ...(cc ? { secondary: cc } : {}) };
    return cc;
  }

  /** Q or E pressed again: opens the next step of the hero's chain. */
  public useRecast(uid: string, band: 'Q' | 'E', step: number, x: number, z: number, nowMs: number): boolean {
    const h = this.getHero(uid);
    if (!h || !h.alive || h.disconnected || h.ultimate || this.winningTeam !== null) return false;
    const cm = (v: number) => Math.round(v * 100) / 100;
    if (step < 0) {
      // Something was left behind when the chain began; everybody may see it.
      const first = followUpFor(h.fighterId, band), p = h.follow.recast[band];
      if (!first?.plant || !p || p.planted || p.step > 0 || nowMs > p.until || Math.hypot(x - h.x, z - h.z) > 16) return false;
      p.planted = true;
      this.pushEvent({ kind: 'follow_up', team: h.team, actorUid: h.uid, actorName: h.username, actorFighterId: h.fighterId,
        detailKey: `${band}0`, x: cm(h.x), z: cm(h.z), tx: cm(x), tz: cm(z) }, nowMs);
      return true;
    }
    if (!tickCrowdControl(h.ccState, 0, nowMs).canCast) return false;
    const next = readyStep(h.follow, h.fighterId, band, nowMs);
    if (next && chainMoves(next.kind) && h.ccState.active.some((c) => c.kind === 'root')) return false;
    const used = spendRecast(h.follow, h.fighterId, band, step, nowMs);
    if (!used) return false;
    const { spec } = used;
    h.recalling = false;
    h.recallRemainingSec = 0;
    if (spec.shield) {
      h.shieldHp = Math.max(h.shieldHp, Math.round(h.maxHp * spec.shield / 100));
      h.shieldRemainingSec = Math.max(h.shieldRemainingSec, 3);
    }
    if (spec.kind === 'guard') {
      h.follow.guardUntil = nowMs + GUARD_STEP_MS;
      h.passive.parryUntil = Math.max(h.passive.parryUntil, h.follow.guardUntil);
      h.passive.parriedBy = null;
    }
    const swing = h.follow.swings.get(recastSlot(band, used.step));
    if (swing) {
      swing.x = x;
      swing.z = z;
    }
    this.pushEvent({ kind: 'follow_up', team: h.team, actorUid: h.uid, actorName: h.username, actorFighterId: h.fighterId,
      detailKey: `${band}${used.step + 1}`, x: cm(h.x), z: cm(h.z), tx: cm(x), tz: cm(z) }, nowMs);
    return true;
  }

  /** Q/E state entry arms a follow-up for heroes whose kit grants it on cast. */
  private maybeArmFollowOnCast(h: InternalHeroState, state: string, canCast: boolean, nowMs: number): void {
    if (!canCast || typeof state !== 'string') return;
    const m = /^(?:skill|phase)_(.+)$/.exec(state);
    if (!m || h.state === 'skill_' + m[1] || h.state === state) return;
    armFollow(h.follow, h.fighterId, stateSkillSlot(state), 'cast', nowMs);
  }

  /** Q/E casts of tank/support heroes queue a team-play pulse (server cooldown per band). */
  private maybeQueueSupportPulse(h: InternalHeroState, state: string, yaw: number, canCast: boolean, nowMs: number): void {
    if (!canCast || typeof state !== 'string') return;
    const m = /^(?:skill|phase)_(.+)$/.exec(state);
    if (!m || h.state === 'skill_' + m[1] || h.state === state) return;
    const band = skillBand(m[1]) ?? skillBand(state);
    if (!band) return;
    const pulse = supportPulse(h.fighterId, band);
    if (!pulse) return;
    const key = band === 'Q' ? 'readyQ' : 'readyE';
    if (nowMs < h.support[key]) return;
    const cdr = Math.min(45, this.getItemBonuses(h).cdrPct) / 100;
    h.support[key] = nowMs + (pulse.cd ?? 8) * 1000 * (1 - cdr);
    const fy = Number.isFinite(yaw) ? yaw : h.facingYaw;
    const off = pulse.offset ?? 0;
    this.pendingSupport.push({
      at: nowMs + pulse.delayMs, uid: h.uid, pulse, band, follow: off === 0,
      x: h.x + Math.sin(fy) * off, z: h.z + Math.cos(fy) * off,
    });
  }

  private flushSupportPulses(nowMs: number): void {
    if (this.pendingSupport.length === 0) return;
    for (let i = this.pendingSupport.length - 1; i >= 0; i--) {
      const q = this.pendingSupport[i];
      if (q.at > nowMs) continue;
      this.pendingSupport.splice(i, 1);
      const h = this.getHero(q.uid);
      if (!h || !h.alive) continue;
      this.resolveSupportPulse(h, q.pulse, q.follow ? h.x : q.x, q.follow ? h.z : q.z, nowMs, q.band);
    }
  }

  /** Area crowd control on every enemy hero and buffs on the caster and nearby allies. */
  private resolveSupportPulse(h: InternalHeroState, pulse: SupportPulse, cx: number, cz: number, nowMs: number, band: SupportBand, cast?: UltimateCast): void {
    // A wave or beam pushes its own way: only a circle gathers.
    const round = !cast || cast.spec.shape === 'circle';
    const cc: CrowdControlSpec | undefined = round || pulse.enemyCc?.kind !== 'pull' ? pulse.enemyCc : pulse.enemyCc.secondary;
    let held = false;
    if (pulse.enemyCc || pulse.enemyDmgPct) {
      for (const e of this.heroes) {
        if (e.team === h.team || !e.alive || phased(e.fighterId, e.passive, nowMs)) continue;
        if (cast ? !ultimateHits(cast, e) : Math.hypot(e.x - cx, e.z - cz) > pulse.radius + MOBA_HERO_BODY_RADIUS) continue;
        if (pulse.enemyDmgPct) {
          const dealt = this.applyDamageToHero(e, Math.round(e.maxHp * pulse.enemyDmgPct / 100), h.uid, nowMs, { fromHero: h, isTrueDamage: true, skipThorns: true });
          this.feedHit(h.uid, 'hero', e.uid, e, dealt, (band === 'R' ? HIT.ult : HIT.skill) | (e.alive ? 0 : HIT.kill));
        }
        if (cc && e.alive) {
          const tenacityPct = this.tenacityOf(e);
          const res = applyCrowdControl(e.ccState, cc, {
            nowMs, dirX: e.x - cx, dirZ: e.z - cz, sourceUid: h.uid, tenacityPct,
            superArmor: e.shieldHp > 0 && e.shieldRemainingSec > 2.5,
          });
          e.lastCcMods = tickCrowdControl(e.ccState, 0, nowMs);
          held ||= res.applied && (isHardCcKind(cc.kind) || Boolean(cc.secondary && isHardCcKind(cc.secondary.kind)));
        }
      }
    }
    if (held) this.rally(h, nowMs);
    if (pulse.pool) this.pools.push({ uid: h.uid, x: cx, z: cz, pool: pulse.pool, until: nowMs + pulse.pool.sec * 1000, beatAt: nowMs + 500 });
    const a = pulse.ally;
    if (a) {
      const reach = pulse.allyRadius ?? 10;
      const until = nowMs + (a.buffSec ?? 3) * 1000;
      for (const ally of this.heroes) {
        if (ally.team !== h.team || !ally.alive) continue;
        if (ally !== h && (reach <= 0 ||
            Math.min(Math.hypot(ally.x - h.x, ally.z - h.z), Math.hypot(ally.x - cx, ally.z - cz)) > reach)) continue;
        if (a.cleanse) {
          cleanseCrowdControl(ally.ccState, nowMs);
          ally.lastCcMods = tickCrowdControl(ally.ccState, 0, nowMs);
          if (!ally.ultimate && ally.state === 'knockdown') ally.state = 'idle';
        }
        if (a.healPct) this.healHero(ally, Math.max(0, ally.maxHp - ally.hp) * a.healPct / 100, nowMs);
        if (a.shieldPct) {
          ally.shieldHp = Math.max(ally.shieldHp, Math.round(ally.maxHp * a.shieldPct / 100));
          ally.shieldRemainingSec = Math.max(ally.shieldRemainingSec, 3.5);
        }
        if (a.drPct) {
          ally.support.drPct = nowMs < ally.support.drUntil ? Math.max(ally.support.drPct, a.drPct) : a.drPct;
          ally.support.drUntil = Math.max(ally.support.drUntil, until);
        }
        if (a.atkPct) {
          ally.support.atkPct = nowMs < ally.support.atkUntil ? Math.max(ally.support.atkPct, a.atkPct) : a.atkPct;
          ally.support.atkUntil = Math.max(ally.support.atkUntil, until);
        }
        if (a.speedSec) ally.healSpeedBuffSec = Math.max(ally.healSpeedBuffSec, a.speedSec);
      }
    }
    this.pushEvent({ kind: 'support_pulse', team: h.team, actorUid: h.uid, actorName: h.username,
      actorFighterId: h.fighterId, detailKey: band, x: Math.round(cx * 100) / 100, z: Math.round(cz * 100) / 100 }, nowMs);
  }

  /** How much of a control's length armour and gear take away. */
  private tenacityOf(h: InternalHeroState): number {
    const b = this.getItemBonuses(h);
    return Math.min(0.5, Math.min(0.35, (b.armor ?? 0) * 0.0012) + b.tenacityPct / 100);
  }

  /** Gear of a leader: whoever holds an enemy hero shields the allies around him. */
  private rally(h: InternalHeroState, nowMs: number): void {
    const pct = this.getItemBonuses(h).rallyShieldPct;
    if (pct <= 0 || nowMs < h.gear.rallyAt) return;
    h.gear.rallyAt = nowMs + 12_000;
    const shield = Math.round(h.maxHp * pct / 100);
    for (const ally of this.heroes) {
      if (ally.team !== h.team || !ally.alive || Math.hypot(ally.x - h.x, ally.z - h.z) > 9) continue;
      ally.shieldHp = Math.max(ally.shieldHp, shield);
      // Under 2.5 s: this shield takes damage, it does not ward off control.
      ally.shieldRemainingSec = Math.max(ally.shieldRemainingSec, 2.5);
    }
  }

  /** Once a second: the burning armour hurts who stands close, the giant's heart heals away from fights. */
  private tickGear(h: InternalHeroState, nowMs: number): void {
    if (nowMs < h.gear.beatAt) return;
    h.gear.beatAt = nowMs + 1000;
    const { burnAura, regenPct } = this.getItemBonuses(h);
    if (regenPct > 0 && h.hp < h.maxHp && nowMs - h.lastHeroCombatAtMs > 5_000) this.healHero(h, h.maxHp * regenPct / 100, nowMs);
    if (burnAura <= 0) return;
    const burn = Math.round(burnAura + h.maxHp * 0.006);
    for (const e of this.heroes) {
      if (e.team === h.team || !e.alive || phased(e.fighterId, e.passive, nowMs) || Math.hypot(e.x - h.x, e.z - h.z) > 5) continue;
      const dealt = this.applyDamageToHero(e, burn, h.uid, nowMs, { fromHero: h, skipThorns: true, repeatPulse: true });
      this.feedHit(h.uid, 'hero', e.uid, e, dealt, HIT.burn | (e.alive ? 0 : HIT.kill));
    }
    for (let i = this.minions.length - 1; i >= 0; i--) {
      const m = this.minions[i];
      if (m.team === h.team || m.hp <= 0 || Math.hypot(m.x - h.x, m.z - h.z) > 5) continue;
      m.hp = Math.max(0, m.hp - burn);
      if (m.hp <= 0) this.killMinion(i, h.uid);
    }
  }

  /** Taunted: it walks up to whoever called it and strikes him, whatever its player wants. */
  private tickTaunt(h: InternalHeroState, mods: CrowdControlTickModifiers, dt: number, nowMs: number): void {
    const call = h.ccState.active.find((c) => c.kind === 'taunt');
    if (!call || h.ultimate || mods.airborneHeightM > 0 || h.ccState.active.some((c) => c.kind === 'stun' || c.kind === 'airborne' || c.kind === 'root')) return;
    const by = call.sourceUid ? this.getHero(call.sourceUid) : undefined;
    if (!by?.alive) {
      h.ccState.active.splice(h.ccState.active.indexOf(call), 1);
      return;
    }
    const dx = by.x - h.x, dz = by.z - h.z, d = Math.hypot(dx, dz);
    if (d > 0.05) h.facingYaw = Math.atan2(dx, dz);
    if (d > 2.4) {
      const step = Math.min(d - 2.2, TAUNT.speed * mods.moveSpeedMult * dt);
      const at = moveWithMobaCollision(h.x, h.z, h.x + dx / d * step, h.z + dz / d * step, h.y,
        MOBA_HERO_BODY_RADIUS, this.getSolidObstacles(), MOBA_MAP_CONFIG.halfSize - 2);
      h.x = Math.round(at.x * 100) / 100;
      h.z = Math.round(at.z * 100) / 100;
      h.state = 'move';
      const bush = this.bushSystem.findActiveBushAt(h.x, h.y, h.z);
      h.bushId = bush?.config.id ?? null;
      h.inBush = Boolean(bush);
    } else if (nowMs >= h.gear.strikeAt) {
      h.gear.strikeAt = nowMs + TAUNT.everyMs;
      h.state = 'attack';
      this.handleAttackEntity(h.uid, 'hero', by.uid, TAUNT.damage, 'attack', nowMs, 'basic', true);
    }
  }

  private tickPools(nowMs: number): void {
    for (let i = this.pools.length - 1; i >= 0; i--) {
      const p = this.pools[i], h = this.getHero(p.uid);
      if (nowMs >= p.until || !h) { this.pools.splice(i, 1); continue; }
      if (nowMs < p.beatAt) continue;
      p.beatAt += 500;
      for (const e of this.heroes) {
        if (e.team === h.team || !e.alive || phased(e.fighterId, e.passive, nowMs) || Math.hypot(e.x - p.x, e.z - p.z) > p.pool.radius) continue;
        const dealt = this.applyDamageToHero(e, Math.max(1, Math.round(e.maxHp * p.pool.dmgPct / 100)), h.uid, nowMs, { fromHero: h, isTrueDamage: true, skipThorns: true, repeatPulse: true });
        this.feedHit(h.uid, 'hero', e.uid, e, dealt, HIT.burn | (e.alive ? 0 : HIT.kill));
        if (e.alive) applyCrowdControl(e.ccState, { kind: 'slow', durationMs: 640, slowPct: p.pool.slowPct }, { nowMs, sourceUid: h.uid, tenacityPct: this.tenacityOf(e) });
      }
    }
  }

  /** Monster kills grow the killer's jungle tool (only while one is carried). */
  private addJungleStacks(hero: InternalHeroState, epic: boolean): void {
    if (hero.jungleStacks >= MOBA_JUNGLE_MAX_STACKS) return;
    if (!hero.items.some((id) => MOBA_ITEM_MAP[id]?.category === 'JUNGLE')) return;
    const gain = epic ? MOBA_JUNGLE_STACKS_PER_KILL.epic : MOBA_JUNGLE_STACKS_PER_KILL.normal;
    hero.jungleStacks = Math.min(MOBA_JUNGLE_MAX_STACKS, hero.jungleStacks + gain);
    this.recalcHeroMaxHp(hero);
  }

  /** Heals from a resolved trait proc: self heal, lifesteal and the weakest nearby ally. */
  private applyTraitSustain(
    hero: InternalHeroState,
    hit: { healPct: number; allyHealPct: number; lifestealPct: number },
    dealt: number,
    nowMs: number
  ): void {
    if (hit.healPct > 0) this.healHero(hero, Math.max(0, hero.maxHp - hero.hp) * hit.healPct / 100, nowMs);
    if (hit.lifestealPct > 0 && dealt > 0) this.healHero(hero, dealt * hit.lifestealPct / 100, nowMs);
    if (hit.allyHealPct > 0) {
      let weakest: InternalHeroState | null = null;
      for (const ally of this.heroes) {
        if (ally === hero || ally.team !== hero.team || !ally.alive) continue;
        if (Math.hypot(ally.x - hero.x, ally.z - hero.z) > 9) continue;
        if (!weakest || ally.hp / ally.maxHp < weakest.hp / weakest.maxHp) weakest = ally;
      }
      if (weakest) this.healHero(weakest, Math.max(0, weakest.maxHp - weakest.hp) * hit.allyHealPct / 100, nowMs);
    }
  }

  public getHeroCombatStats(uid: string): {
    atk: number;
    hp: number;
    armor: number;
    speedPct: number;
    cdrPct: number;
    lifestealPct: number;
    critPct: number;
    armorPenPct: number;
    antiHealPct: number;
    thornsPct: number;
    attackSpeedPct: number;
    revivePassive: boolean;
    lifelineShield: boolean;
    deathImmunityPassive: boolean;
    tenacityPct: number;
    burnAura: number;
    rallyShieldPct: number;
    chillPct: number;
    regenPct: number;
    hasBlueBuff: boolean;
    hasRedBuff: boolean;
    hasKrakenBuff: boolean;
  } | null {
    const hero = this.getHero(uid);
    if (!hero) return null;
    const items = this.getItemBonuses(hero);
    const hasBlueBuff = hero.buffs.some((b) => b.id === 'blue_buff' && b.remainingSec > 0);
    const hasRedBuff = hero.buffs.some((b) => b.id === 'red_buff' && b.remainingSec > 0);
    const blessing = this.krakenBlessing(hero);
    const hasKrakenBuff = blessing !== null;
    const redFlatAtk = hasRedBuff ? 34 + hero.level * 4 : 0;
    const atkMult = (hasRedBuff ? 1.22 : 1) * (blessing?.atk ?? 1);
    return {
      atk: Math.round((items.atk + redFlatAtk) * atkMult),
      hp: items.hp,
      armor: blessing ? Math.round(items.armor * blessing.armorMult) + blessing.armorFlat : items.armor,
      speedPct:
        items.speedPct +
        (hasRedBuff ? 10 : 0) +
        (blessing?.speedPct ?? 0) +
        (hero.sprintBuffSec > 0 ? 48 : 0) +
        (hero.healSpeedBuffSec > 0 ? 25 : 0),
      cdrPct: items.cdrPct + (hasBlueBuff ? 25 : 0),
      lifestealPct: items.lifestealPct,
      critPct: items.critPct,
      armorPenPct: items.armorPenPct,
      antiHealPct: items.antiHealPct,
      thornsPct: items.thornsPct,
      attackSpeedPct: items.attackSpeedPct,
      revivePassive: items.revivePassive,
      lifelineShield: items.lifelineShield,
      deathImmunityPassive: items.deathImmunityPassive,
      tenacityPct: items.tenacityPct,
      burnAura: items.burnAura,
      rallyShieldPct: items.rallyShieldPct,
      chillPct: items.chillPct,
      regenPct: items.regenPct,
      hasBlueBuff,
      hasRedBuff,
      hasKrakenBuff,
    };
  }

  private recalcHeroMaxHp(hero: InternalHeroState): void {
    const items = this.getItemBonuses(hero);
    const levelBonus = (hero.level - 1) * MOBA_PROGRESSION.hpPerLevel;
    const nextMax = hero.baseMaxHp + levelBonus + items.hp;
    const delta = nextMax - hero.maxHp;
    hero.maxHp = nextMax;
    if (delta > 0 && hero.alive) {
      hero.hp = Math.min(hero.maxHp, hero.hp + delta);
    } else if (hero.hp > hero.maxHp) {
      hero.hp = hero.maxHp;
    }
  }

  /** What the hero's rank still adds: all of it at the start, a small part once four items are finished. */
  private rankEdge(h: InternalHeroState): TierPower {
    return tierEdge(FIGHTER_CATALOG[h.fighterId]?.tier, tierPowerLeft(h.level, h.items));
  }

  /** Whoever carries a jungle tool or Smite: only they get the rank's extra in the jungle. */
  private isJungling(h: InternalHeroState): boolean {
    return h.summonerSpellId === 'smite' || h.items.some((id) => MOBA_ITEM_MAP[id]?.category === 'JUNGLE');
  }

  private awardXp(hero: InternalHeroState, xpGain: number): void {
    if (hero.level >= MOBA_MAP_CONFIG.economy.maxLevel || xpGain <= 0) return;
    hero.xp += xpGain;
    while (
      hero.level < MOBA_MAP_CONFIG.economy.maxLevel &&
      hero.xp >= hero.xpToNext
    ) {
      hero.xp -= hero.xpToNext;
      hero.level += 1;
      hero.xpToNext = getXpRequiredForNextLevel(hero.level);
      this.recalcHeroMaxHp(hero);
    }
    if (hero.level >= MOBA_MAP_CONFIG.economy.maxLevel) hero.xp = 0;
  }

  private addAwaken(hero: InternalHeroState, amount: number): void {
    if (amount <= 0) return;
    hero.awaken = Math.min(MOBA_PROGRESSION.awaken.max, hero.awaken + amount);
  }

  /** Gold earned by playing (not passive / starting / resale): also counts toward early unlocks. */
  private grantFarmGold(hero: InternalHeroState, amount: number, why: MobaGoldReason, at: { x: number; z: number }): void {
    hero.gold += amount;
    hero.farmGold += amount;
    if (amount > 0) this.feed(hero.uid, { gold: amount, why, x: Math.round(at.x * 10) / 10, z: Math.round(at.z * 10) / 10 });
  }

  /** Own damage and gold of every human player: read by the room online and by the game itself offline. */
  private readonly feeds = new Map<string, MobaFeedLine[]>();

  /** Returns and clears what this player should see float over the map (null when there is nothing). */
  public takeFeed(uid: string): MobaFeedLine[] | null {
    const lines = this.feeds.get(uid);
    if (!lines) return null;
    this.feeds.delete(uid);
    return lines;
  }

  private feed(uid: string, line: MobaFeedLine): void {
    if (this.botUids.has(uid)) return;
    const lines = this.feeds.get(uid);
    if (!lines) this.feeds.set(uid, [line]);
    else if (lines.length < FEED_LIMIT) lines.push(line);
  }

  private feedHit(uid: string, on: MobaFeedTarget, id: string, at: { x: number; z: number }, dmg: number, f: number): void {
    if (dmg > 0) this.feed(uid, { on, id, x: Math.round(at.x * 10) / 10, z: Math.round(at.z * 10) / 10, dmg: Math.round(dmg), f });
  }

  private alliesNear(team: 1 | 2, x: number, z: number, radius: number): InternalHeroState[] {
    return this.heroes.filter(
      (h) => h.alive && h.team === team && Math.hypot(h.x - x, h.z - z) <= radius
    );
  }

  /** Splits one XP source between the killer and the allies close to it. */
  private shareXpNear(
    team: 1 | 2,
    x: number,
    z: number,
    radius: number,
    baseXp: number,
    killer: InternalHeroState | null,
    extra?: (h: InternalHeroState) => number
  ): void {
    const recipients = new Set(this.alliesNear(team, x, z, radius));
    if (killer) recipients.add(killer);
    const share = computeSharedXp(baseXp, recipients.size);
    for (const h of recipients) this.awardXp(h, extra ? Math.round(share * extra(h)) : share);
  }

  public getUnlockedFormTier(uid: string): number {
    const h = this.getHero(uid);
    return h ? getMobaUnlockedFormTier(h.fighterId, h.level, h.awakenUnlockTier) : 0;
  }

  private formBonusOf(h: InternalHeroState) {
    return getMobaFormBonus(h.fighterId, h.formIndex, h.level, h.awakenUnlockTier);
  }

  /** Bonus granted by the hero's current (server-validated) form. */
  public getFormBonus(uid: string) {
    const h = this.getHero(uid);
    return h ? this.formBonusOf(h) : null;
  }

  /** Spends a full Awaken bar to unlock the next locked form for the rest of the match. */
  /** Kiểu Gear 4 người chơi đang chọn, để người khác nhìn thấy đúng. */
  public setFormStyle(uid: string, subMode: unknown): void {
    const hero = this.heroes.find((h) => h.uid === uid);
    if (hero && !hero.ultimate && (subMode === 'boundman' || subMode === 'snakeman')) hero.subMode = subMode;
  }

  private static readonly BOT_TAKEOVER_GRACE_MS = 8_000;

  public isHeroBotTakeover(uid: string, nowMs = Date.now()): boolean {
    const h = this.getHero(uid);
    return Boolean(
      h &&
        h.disconnected &&
        h.disconnectedAtMs !== null &&
        nowMs - h.disconnectedAtMs >= MobaMatchSimulation.BOT_TAKEOVER_GRACE_MS
    );
  }

  public tryEarlyAwakenUnlock(
    uid: string,
    asBotAutopilot = false
  ): { ok: boolean; tier?: number } {
    const h = this.getHero(uid);
    if (!h || !h.alive || (h.disconnected && !asBotAutopilot) || this.winningTeam !== null) {
      return { ok: false };
    }
    const status = getMobaEarlyUnlockStatus(h);
    if (!status.ready || status.nextTier === null) return { ok: false };
    h.awakenUnlockTier = status.nextTier;
    h.awaken = 0;
    return { ok: true, tier: status.nextTier };
  }

  public getHeroCcModifiers(uid: string): CrowdControlTickModifiers {
    const h = this.getHero(uid);
    if (!h) {
      return {
        canMove: true,
        canCast: true,
        moveSpeedMult: 1,
        dispStepX: 0,
        dispStepZ: 0,
        airborneHeightM: 0,
        primaryCc: null,
      };
    }
    return h.lastCcMods;
  }

  public setStaticPropObstacles(obstacles: ReadonlyArray<MobaSolidObstacle>): void {
    this.staticPropObstacles = [...obstacles];
    this.cachedSolidObstacles = null;
  }

  public getSolidObstacles(): readonly MobaSolidObstacle[] {
    if (!this.cachedSolidObstacles) {
      this.cachedSolidObstacles = buildMobaObstacles(
        this.towers,
        MOBA_WALL_SPECS,
        this.staticPropObstacles
      );
    }
    return this.cachedSolidObstacles;
  }

  private clampOutOfStructures(
    rawX: number,
    rawZ: number,
    y = 0,
    radius = MOBA_HERO_BODY_RADIUS
  ): { x: number; z: number } {
    const resolved = resolveMobaCircleObstacles(
      rawX,
      rawZ,
      y,
      radius,
      this.getSolidObstacles(),
      MOBA_MAP_CONFIG.halfSize - 2
    );
    return {
      x: Math.round(resolved.x * 100) / 100,
      z: Math.round(resolved.z * 100) / 100,
    };
  }

  public validateHeroMove(
    uid: string,
    reqX: number,
    reqY: number,
    reqZ: number,
    facingYaw: number,
    state: string,
    formIndex: number,
    nowMs = Date.now(),
    asBotAutopilot = false
  ): InternalHeroState | null {
    const h = this.getHero(uid);
    if (!h || this.winningTeam !== null) return null;
    if (!h.alive || (h.disconnected && !asBotAutopilot)) return h;

    if (h.ultimate) return h;
    // Authoritative CC check: stunned/airborne/rooted/knockback heroes cannot move horizontally via input!
    const ccMods = tickCrowdControl(h.ccState, 0, nowMs);
    h.lastCcMods = ccMods;
    this.maybeQueueSupportPulse(h, state, facingYaw, ccMods.canCast, nowMs);
    this.maybeArmFollowOnCast(h, state, ccMods.canCast, nowMs);
    if (!ccMods.canMove) {
      h.lastMoveAtMs = nowMs;
      if (ccMods.airborneHeightM > 0) {
        h.y = Math.round(ccMods.airborneHeightM * 100) / 100;
      }
      if (!ccMods.canCast && ccMods.primaryCc?.kind !== 'taunt') {
        h.state = ccMods.primaryCc?.kind === 'airborne' ? 'hit' : 'hitstun';
      }
      const reqForm = Math.trunc(formIndex);
      if (ccMods.canCast && reqForm >= 0 && reqForm <= this.getUnlockedFormTier(uid)) {
        h.formIndex = reqForm;
      }
      return h;
    }

    // Q/E kit movement: an untargetable dash is requested as `phase_<slot>` and granted at most
    // once per cooldown window for heroes whose kit owns one. Any skill state opens a short
    // dash budget so wall hops and blinks are not clamped to walking speed.
    if (typeof state === 'string' && state.startsWith('phase_')) {
      const phaseSlot = state.slice(6);
      if (ccMods.canCast && canPhase(h.fighterId, phaseSlot) && nowMs >= h.trait.phaseReadyAt) {
        h.passive.veilUntil = Math.max(h.passive.veilUntil, nowMs + 520);
        h.trait.phaseReadyAt = nowMs + 2400;
      }
      state = 'skill_' + phaseSlot;
    }
    if (typeof state === 'string' && state.startsWith('skill_') && h.state !== state) {
      h.trait.dashUntil = nowMs + 650;
    }
    const half = MOBA_MAP_CONFIG.halfSize - 2;
    const clampedX = Math.max(-half, Math.min(half, Number.isFinite(reqX) ? reqX : h.x));
    const clampedZ = Math.max(-half, Math.min(half, Number.isFinite(reqZ) ? reqZ : h.z));
    const clampedY = Math.max(-2, Math.min(28, Number.isFinite(reqY) ? reqY : 0));

    const elapsedSec = Math.max(0, Math.min(0.4, (nowMs - h.lastMoveAtMs) / 1000));
    const dtSec = Math.max(0.02, elapsedSec);
    h.lastMoveAtMs = nowMs;

    const items = this.getItemBonuses(h);
    const hasRedBuff = h.buffs.some((b) => b.id === 'red_buff' && b.remainingSec > 0);
    const buffSpeedPct =
      (hasRedBuff ? 10 : 0) +
      (this.krakenBlessing(h)?.speedPct ?? 0) +
      (h.sprintBuffSec > 0 ? 48 : 0) +
      (h.healSpeedBuffSec > 0 ? 25 : 0);
    const inRiver = isPointInRiver(h.x, h.z);
    const riverMult = inRiver && h.sprintBuffSec <= 0 ? 1 - MOBA_MAP_CONFIG.riverSlowPct : 1;
    const towerSlowMult = nowMs < h.towerSlowUntilMs ? 0.65 : 1;
    const baseSpeed =
      RIFT_WALK_SPEED *
      (1 + (items.speedPct + buffSpeedPct) / 100) *
      riverMult *
      towerSlowMult *
      ccMods.moveSpeedMult *
      this.formBonusOf(h).moveSpeedMult;
    // Steps of a Q/E chain: 7 m in a fifth of a second, but never further than the chain can carry.
    const chainMeters = state === 'attack' ? chainBudget(h.follow, nowMs) : 0;
    const recastDash = chainMeters > 0.05;
    const isDashLike =
      recastDash ||
      state === 'dash' ||
      state === 'air_dash' ||
      state === 'skill' ||
      (state.startsWith('skill_') && nowMs < h.trait.dashUntil) ||
      (state === 'attack' && nowMs <= h.follow.until && followDashes(h.fighterId, h.follow.band)) ||
      mouseVisuals.has(state) ||
      state === 'ultimate';
    // Walking spends a travel budget that accrues with real time (capped at 0.4 s of travel), so
    // inputs bunched by network jitter move the hero as far as the time they cover instead of each
    // being clamped to the tiny gap between arrivals and leaving the hero behind for half a second.
    const walkRate = baseSpeed * 1.08;
    const walkBudget = Math.min(walkRate * 0.4, (h.moveBudgetM ?? 0) + walkRate * elapsedSec);
    const maxStepDist = isDashLike
      ? Math.max(1.8, baseSpeed * 2.8 * dtSec, recastDash ? Math.min(62 * dtSec, chainMeters) : 0)
      : Math.max(0.15, walkBudget);

    const dx = clampedX - h.x;
    const dz = clampedZ - h.z;
    const dist = Math.hypot(dx, dz);
    let desiredX: number;
    let desiredZ: number;
    if (dist > maxStepDist && dist > 0.001) {
      const ratio = maxStepDist / dist;
      desiredX = h.x + dx * ratio;
      desiredZ = h.z + dz * ratio;
    } else {
      desiredX = clampedX;
      desiredZ = clampedZ;
    }

    const nextY = Math.round(clampedY * 100) / 100;
    const resolved = moveWithMobaCollision(
      h.x,
      h.z,
      desiredX,
      desiredZ,
      // Only a flying ultimate may pass over towers, never a height sent by the player.
      Math.min(nextY, MOBA_FLY_OVER_Y - 0.1),
      MOBA_HERO_BODY_RADIUS,
      this.getSolidObstacles(),
      half
    );
    const barrierRes = resolveEnemyLockedTowerBarriers(
      resolved.x,
      resolved.z,
      h.team,
      MOBA_HERO_BODY_RADIUS,
      this.towers,
      half
    );
    const movedM = Math.hypot(barrierRes.x - h.x, barrierRes.z - h.z);
    h.moveBudgetM = isDashLike ? 0 : Math.max(0, walkBudget - movedM);
    h.x = Math.round(barrierRes.x * 100) / 100;
    h.z = Math.round(barrierRes.z * 100) / 100;
    // Dashes on a repeated key fill the running gauge at half rate, or every cast would bring a stun.
    traitMoved(h.fighterId, h.trait, recastDash ? movedM * 0.5 : movedM);
    if (recastDash) spendBudget(h.follow, Math.max(0, movedM - walkRate * dtSec));

    if (dist > 0.35 && h.recalling) {
      h.recalling = false;
      h.recallRemainingSec = 0;
    }

    h.y = nextY;
    h.facingYaw = Number.isFinite(facingYaw) ? facingYaw : h.facingYaw;
    h.state = state;
    // Locked / out-of-range form requests are rejected: the hero keeps its current form.
    const reqForm = Math.trunc(formIndex);
    if (reqForm >= 0 && reqForm <= this.getUnlockedFormTier(uid)) h.formIndex = reqForm;
    const activeBush = this.bushSystem.findActiveBushAt(h.x, h.y, h.z);
    h.bushId = activeBush ? activeBush.config.id : null;
    h.inBush = Boolean(h.bushId);
    return h;
  }

  private hasAttackingMinionInRange(tower: InternalTowerState): boolean {
    const r = tower.range + 2.0;
    const rSq = r * r;
    for (let i = 0; i < this.minions.length; i++) {
      const m = this.minions[i];
      if (m.team === tower.team) continue;
      const dx = m.x - tower.x;
      const dz = m.z - tower.z;
      if (dx * dx + dz * dz <= rSq) return true;
    }
    return false;
  }

  public selectSummonerSpell(
    uid: string,
    spellId: MobaSummonerSpellId
  ): { ok: boolean; error?: string } {
    const h = this.getHero(uid);
    if (!h || this.winningTeam !== null) {
      return { ok: false, error: 'Trận đấu đã kết thúc.' };
    }
    // Own-property check: the id comes straight from the client (e.g. "constructor" would
    // otherwise resolve to Object.prototype members and poison cooldowns with NaN).
    const spec =
      typeof spellId === 'string' &&
      Object.prototype.hasOwnProperty.call(MOBA_SUMMONER_SPELL_MAP, spellId)
        ? MOBA_SUMMONER_SPELL_MAP[spellId]
        : undefined;
    if (!spec) {
      return { ok: false, error: 'Phép bổ trợ không hợp lệ.' };
    }
    if (h.summonerCooldownSec > 0) {
      return { ok: false, error: 'Phép bổ trợ đang hồi chiêu!' };
    }
    h.summonerSpellId = spellId;
    h.summonerMaxCooldownSec = spec.cooldownSec;
    return { ok: true };
  }

  public castSummonerSpell(
    uid: string,
    dirX?: number,
    dirZ?: number,
    nowMs = Date.now(),
    aim?: { x: number; z: number }
  ): { ok: boolean; error?: string; x?: number; z?: number } {
    const h = this.getHero(uid);
    if (!h || !h.alive || (h.ultimate && h.summonerSpellId!=='flash') || h.disconnected || this.winningTeam !== null) {
      return { ok: false, error: 'Không thể dùng phép bổ trợ lúc này.' };
    }
    if (h.summonerCooldownSec > 0) {
      return { ok: false, error: 'Phép bổ trợ đang hồi chiêu!' };
    }
    const spec = MOBA_SUMMONER_SPELL_MAP[h.summonerSpellId];
    if (!spec) {
      return { ok: false, error: 'Phép bổ trợ không hợp lệ.' };
    }

    if (h.summonerSpellId === 'flash') {
      const mods=tickCrowdControl(h.ccState,0,nowMs);
      if (!mods.canMove || !mods.canCast) return {ok:false,error:'Đang bị khống chế.'};
      const action=h.ultimate;
      if(action && (action.lastPulse>=0 || action.elapsed>=action.cast.spec.windup))
        return {ok:false,error:'Hãy Tốc Biến trong lúc vận chiêu R.'};
      let dx = Number.isFinite(dirX) ? Number(dirX) : 0;
      let dz = Number.isFinite(dirZ) ? Number(dirZ) : 0;
      let len = Math.hypot(dx, dz);
      if (len < 0.05) {
        dx = Math.sin(h.facingYaw);
        dz = Math.cos(h.facingYaw);
        len = Math.hypot(dx, dz) || 1;
      }
      const nx = dx / len;
      const nz = dz / len;
      const half = MOBA_MAP_CONFIG.halfSize - 2;
      const clampedFlash = this.clampOutOfStructures(
        Math.max(-half, Math.min(half, h.x + nx * MOBA_FLASH_RANGE)),
        Math.max(-half, Math.min(half, h.z + nz * MOBA_FLASH_RANGE)),
        0,
        MOBA_HERO_BODY_RADIUS
      );
      const safe=resolveEnemyLockedTowerBarriers(clampedFlash.x,clampedFlash.z,h.team,
        MOBA_HERO_BODY_RADIUS,this.towers,half);
      const shiftX=safe.x-h.x, shiftZ=safe.z-h.z;
      if(Math.hypot(shiftX,shiftZ)<.1)return {ok:false,error:'Điểm Tốc Biến bị chặn.'};
      // What already left the hand (a thrown hero, a hammer on its way home, a double) stays where it is.
      const away=action?.cast.stage && h.step && (h.step.plan.kind==='throw' || h.step.plan.kind==='bend' || h.step.plan.kind==='decoy' ||
        (h.step.plan.kind==='recall' && !h.step.plan.self) || (h.step.plan.kind==='field' && !h.step.plan.zone?.own));
      if(action && action.hold===undefined && !away){
        // Translate the whole trajectory. A dash or flight continues from the same phase.
        const {cast}=action,{origin,target}=cast;
        const from={x:origin.x+shiftX,z:origin.z+shiftZ},to={x:target.x+shiftX,z:target.z+shiftZ};
        if(Math.max(Math.abs(from.x),Math.abs(from.z),Math.abs(to.x),Math.abs(to.z))>half)
          return {ok:false,error:'Vùng chiêu R sẽ vượt biên bản đồ.'};
        cast.origin=from;
        cast.target=to;
        if(!cast.stage && h.step)h.step.at={x:h.step.at.x+shiftX,z:h.step.at.z+shiftZ};
      }
      h.x = safe.x;
      h.z = safe.z;
      if(!action)h.facingYaw = Math.atan2(nx, nz);
      h.lastMoveAtMs=nowMs;
      const flashBush = this.bushSystem.findActiveBushAt(h.x, h.y, h.z);
      h.bushId = flashBush ? flashBush.config.id : null;
      h.inBush = Boolean(h.bushId);
      h.recalling = false;
      h.recallRemainingSec = 0;
    } else if (h.summonerSpellId === 'heal') {
      this.healHero(h, h.maxHp * 0.28, nowMs);
      h.healSpeedBuffSec = Math.max(h.healSpeedBuffSec, 2.5);
      for (let i = 0; i < this.heroes.length; i++) {
        const ally = this.heroes[i];
        if (ally.uid === h.uid || !ally.alive || ally.team !== h.team) continue;
        if (Math.hypot(ally.x - h.x, ally.z - h.z) <= 8.5) {
          this.healHero(ally, ally.maxHp * 0.28, nowMs);
          ally.healSpeedBuffSec = Math.max(ally.healSpeedBuffSec, 2.5);
        }
      }
    } else if (h.summonerSpellId === 'sprint') {
      h.sprintBuffSec = Math.max(h.sprintBuffSec, 6);
      cleanseCrowdControl(h.ccState, nowMs);
    } else if (h.summonerSpellId === 'execute') {
      let bestTarget: InternalHeroState | null = null;
      let bestDist = 999;
      for (let i = 0; i < this.heroes.length; i++) {
        const enemy = this.heroes[i];
        if (!enemy.alive || enemy.team === h.team || phased(enemy.fighterId,enemy.passive,nowMs)) continue;
        const d = Math.hypot(enemy.x - h.x, enemy.z - h.z);
        if (d <= MOBA_EXECUTE_RANGE) {
          if (aim) {
            // Picked by hand: the one closest to the pointer, whatever its life.
            const off = Math.hypot(enemy.x - aim.x, enemy.z - aim.z);
            if (off < bestDist) {
              bestTarget = enemy;
              bestDist = off;
            }
          } else if (
            !bestTarget ||
            enemy.hp < bestTarget.hp ||
            (enemy.hp === bestTarget.hp && d < bestDist)
          ) {
            bestTarget = enemy;
            bestDist = d;
          }
        }
      }
      if (!bestTarget) {
        return { ok: false, error: 'Không có tướng địch trong tầm 8m!' };
      }
      const missingHp = Math.max(0, bestTarget.maxHp - bestTarget.hp);
      const trueDmg = 180 + Math.round(missingHp * 0.18);
      const dealt = this.applyDamageToHero(bestTarget, trueDmg, h.uid, nowMs, {
        fromHero: h,
        isTrueDamage: true,
        skipThorns: true,
      });
      this.feedHit(h.uid, 'hero', bestTarget.uid, bestTarget, dealt, HIT.spell | (bestTarget.alive ? 0 : HIT.kill));
    } else if (h.summonerSpellId === 'barrier') {
      h.shieldHp += Math.round(h.maxHp * 0.32);
      h.shieldRemainingSec = Math.max(h.shieldRemainingSec, 3.5);
    } else if (h.summonerSpellId === 'smite') {
      let bestMon: InternalMonsterState | null = null;
      let bestMonDist = 999;
      for (let i = 0; i < this.monsters.length; i++) {
        const mon = this.monsters[i];
        if (!mon.alive) continue;
        const d = Math.hypot(mon.x - h.x, mon.z - h.z);
        if (d <= MOBA_SMITE_RANGE && d < bestMonDist) {
          bestMon = mon;
          bestMonDist = d;
        }
      }
      let bestMinionIdx = -1;
      let bestMinionDist = 999;
      if (!bestMon) {
        for (let i = 0; i < this.minions.length; i++) {
          const m = this.minions[i];
          if (m.team === h.team) continue;
          const d = Math.hypot(m.x - h.x, m.z - h.z);
          if (d <= MOBA_SMITE_RANGE && d < bestMinionDist) {
            bestMinionIdx = i;
            bestMinionDist = d;
          }
        }
      }
      // Level 4+: Smite evolves into Paralysis (Tê Liệt) and can also punish an enemy hero:
      // small true damage, a 40% slow and a burn. A closer enemy hero takes priority over a monster.
      const paralysis = h.level >= MOBA_PARALYSIS_LEVEL;
      let bestHero: InternalHeroState | null = null;
      let bestHeroDist = 999;
      if (paralysis) {
        for (const e of this.heroes) {
          if (e.team === h.team || !e.alive || phased(e.fighterId, e.passive, nowMs)) continue;
          if (!this.isHeroVisibleToTeam(e.uid, h.team, nowMs)) continue;
          const d = Math.hypot(e.x - h.x, e.z - h.z);
          if (d <= MOBA_SMITE_RANGE && d < bestHeroDist) {
            bestHero = e;
            bestHeroDist = d;
          }
        }
        if (bestHero && bestMon && bestMonDist <= bestHeroDist) bestHero = null;
      }
      if (aim) {
        // Picked by hand: whatever stands closest to the pointer, of all that is in range.
        bestMon = bestHero = null;
        bestMinionIdx = -1;
        let off = Infinity;
        const closer = (o: { x: number; z: number }): boolean => {
          if (Math.hypot(o.x - h.x, o.z - h.z) > MOBA_SMITE_RANGE) return false;
          const d = Math.hypot(o.x - aim.x, o.z - aim.z);
          if (d >= off) return false;
          off = d;
          return true;
        };
        for (const mon of this.monsters) if (mon.alive && closer(mon)) bestMon = mon;
        this.minions.forEach((m, i) => {
          if (m.team !== h.team && closer(m)) { bestMon = null; bestMinionIdx = i; }
        });
        if (paralysis) {
          for (const e of this.heroes) {
            if (e.team === h.team || !e.alive || phased(e.fighterId, e.passive, nowMs)) continue;
            if (!this.isHeroVisibleToTeam(e.uid, h.team, nowMs) || !closer(e)) continue;
            bestMon = null;
            bestMinionIdx = -1;
            bestHero = e;
          }
        }
      }
      if (!bestMon && bestMinionIdx < 0 && !bestHero) {
        return {
          ok: false,
          error: paralysis
            ? 'Không có quái, lính hoặc tướng địch trong tầm 9m!'
            : 'Không có quái rừng hoặc lính địch trong tầm 9m!',
        };
      }
      const smiteDmg = 700 + 55 * h.level;
      if (bestHero) {
        const target = bestHero;
        const dealt = this.applyDamageToHero(target, 70 + 14 * h.level, h.uid, nowMs, { fromHero: h, isTrueDamage: true, skipThorns: true });
        this.feedHit(h.uid, 'hero', target.uid, target, dealt, HIT.spell | (target.alive ? 0 : HIT.kill));
        if (target.alive) {
          applyCrowdControl(target.ccState, { kind: 'slow', durationMs: 2000, slowPct: 0.4 }, { nowMs, sourceUid: h.uid });
          target.burnRemainingSec = Math.max(target.burnRemainingSec, 3);
          target.burnDps = Math.max(target.burnDps, 18 + h.level * 4);
          target.burnSourceUid = h.uid;
        }
      } else if (bestMon) {
        bestMon.hp = Math.max(0, bestMon.hp - smiteDmg);
        this.feedHit(h.uid, 'monster', bestMon.id, bestMon, smiteDmg, HIT.spell | (bestMon.hp > 0 ? 0 : HIT.kill));
        this.engageMonster(bestMon,h.uid,nowMs);
        // Smite stuns the monster (epics are slowed instead); Paralysis holds it longer.
        const epicMon = bestMon.kind === 'kraken' || bestMon.kind === 'sea_king';
        applyCrowdControl(
          bestMon.ccState,
          epicMon
            ? { kind: 'slow', durationMs: 1500, slowPct: 0.45 }
            : { kind: 'stun', durationMs: paralysis ? 1500 : 1000 },
          { nowMs, sourceUid: h.uid }
        );
        if (bestMon.hp <= 0) {
          this.slayMonster(bestMon, h, nowMs);
        }
      } else if (bestMinionIdx >= 0) {
        const minion = this.minions[bestMinionIdx];
        minion.hp = Math.max(0, minion.hp - smiteDmg);
        this.feedHit(h.uid, 'minion', String(minion.id), minion, smiteDmg, HIT.spell | (minion.hp > 0 ? 0 : HIT.kill));
        minion.lastDamagerUid = h.uid;
        minion.lastDamagedAtMs = nowMs;
        if (minion.hp <= 0) {
          this.killMinion(bestMinionIdx, h.uid);
        }
      }
      this.healHero(h, h.maxHp * 0.1, nowMs);
    }

    h.summonerMaxCooldownSec = spec.cooldownSec;
    h.summonerCooldownSec = spec.cooldownSec;
    this.pushEvent(
      {
        kind: 'summoner_cast',
        team: h.team,
        actorUid: h.uid,
        actorName: h.username,
        actorFighterId: h.fighterId,
        detailKey: h.summonerSpellId,
        x: h.x,
        z: h.z,
      },
      nowMs
    );
    return { ok: true, x: h.x, z: h.z };
  }

  private applyDamageToHero(
    target: InternalHeroState,
    rawDamage: number,
    killerUid: string | null,
    nowMs: number,
    opts?: {
      fromHero?: InternalHeroState;
      attackerArmorPenPct?: number;
      maxArmorPenPct?: number;
      attackerAntiHealPct?: number;
      isTrueDamage?: boolean;
      skipThorns?: boolean;
      repeatPulse?:boolean;
      shatterShield?: boolean;
    }
  ): number {
    if (!target.alive || phased(target.fighterId,target.passive,nowMs)) return 0;
    if (rawDamage > 0 && opts?.fromHero && answerBlow(target.passive,nowMs,opts.fromHero.uid)) return 0;
    if (rawDamage > 0) traitHurt(target.fighterId, target.trait, nowMs);
    if (opts?.shatterShield && target.shieldHp > 0) {
      target.shieldHp = 0;
      target.shieldRemainingSec = 0;
    }
    const tItems = this.getItemBonuses(target);
    let finalDmg: number;
    if (opts?.isTrueDamage) {
      finalDmg = Math.max(1, Math.round(rawDamage));
    } else {
      const blessing = this.krakenBlessing(target);
      const baseArmor = blessing ? Math.round(tItems.armor * blessing.armorMult) + blessing.armorFlat : tItems.armor;
      const penCap = opts?.maxArmorPenPct ?? 65;
      const penPct = Math.min(penCap, opts?.attackerArmorPenPct ?? 0);
      const effectiveArmor = Math.max(0, baseArmor * (1 - penPct / 100));
      const armorMit = 100 / (100 + effectiveArmor);
      const formMit = 1 - this.formBonusOf(target).damageReductionPct;
      // Kills and farm of both heroes: whoever has earned more hits harder and stands longer.
      const renown = opts?.fromHero ? renownEdge(opts.fromHero, target) : 1;
      finalDmg = Math.max(12, Math.round(rawDamage * armorMit * formMit * renown));
    }
    // Damage reduction granted by an allied tank/support pulse.
    if (nowMs < target.support.drUntil && target.support.drPct > 0) {
      finalDmg = Math.max(1, Math.round(finalDmg * (1 - Math.min(40, target.support.drPct) / 100)));
    }

    let remainingDmg = finalDmg;
    if (target.shieldHp > 0 && target.shieldRemainingSec > 0) {
      const absorbed = Math.min(target.shieldHp, remainingDmg);
      target.shieldHp -= absorbed;
      remainingDmg -= absorbed;
      if (target.shieldHp <= 0) {
        target.shieldHp = 0;
        target.shieldRemainingSec = 0;
      }
    }

    const absorbed=finalDmg-remainingDmg;
    if(opts?.fromHero && finalDmg>0){
      chargePassive(target.fighterId,target.passive,nowMs,{kind:'damage_taken'});
    }
    remainingDmg=passiveDamage(target.fighterId,target.passive,nowMs,target.hp,remainingDmg,killerUid);
    finalDmg=absorbed+remainingDmg;
    const dealt = Math.min(finalDmg, target.hp + absorbed);
    target.damageTaken += dealt;
    this.addAwaken(target, dealt * MOBA_PROGRESSION.awaken.perDamageTaken);
    if (opts?.fromHero) {
      this.addAwaken(opts.fromHero, dealt * MOBA_PROGRESSION.awaken.perHeroDamageDealt);
    }
    if (nowMs < target.deathImmunityUntilMs) {
      target.hp = Math.max(1, target.hp - Math.min(remainingDmg, Math.max(0, target.hp - 1)));
    } else {
      target.hp = Math.max(0, target.hp - remainingDmg);
    }
    target.recalling = false;
    target.recallRemainingSec = 0;

    if (opts?.fromHero) {
      const attacker = opts.fromHero;
      target.recentDamagersToMe[attacker.uid] = nowMs;
      target.lastHeroCombatAtMs = nowMs;
      target.lastHitByTeamAtMs[attacker.team] = nowMs;
      attacker.lastHeroCombatAtMs = nowMs;
      attacker.heroDamage += finalDmg;
      attacker.lastAttackedEnemyHeroAtMs = nowMs;
      if(!opts.repeatPulse)this.addHeroRage(target, 10);

      if ((opts.attackerAntiHealPct ?? 0) > 0) {
        if (nowMs >= target.antiHealUntilMs) {
          target.antiHealPct = opts.attackerAntiHealPct ?? 45;
        } else {
          target.antiHealPct = Math.max(target.antiHealPct, opts.attackerAntiHealPct ?? 45);
        }
        target.antiHealUntilMs = nowMs + 4_000;
      }

      if (finalDmg>0 && tItems.thornsPct > 0 && !opts.skipThorns) {
        const dist = Math.hypot(target.x - attacker.x, target.z - attacker.z);
        if (dist <= 10.5) {
          const thornsDmg = Math.max(1, Math.round(finalDmg * (tItems.thornsPct / 100)));
          const reflected=passiveDamage(attacker.fighterId,attacker.passive,nowMs,attacker.hp,thornsDmg,target.uid);
          attacker.hp = Math.max(1, attacker.hp - reflected);
        }
      }
      if (finalDmg > 0 && tItems.chillPct > 0 && !opts.repeatPulse && !opts.skipThorns && Math.hypot(target.x - attacker.x, target.z - attacker.z) <= 7) {
        applyCrowdControl(attacker.ccState, { kind: 'slow', durationMs: 900, slowPct: tItems.chillPct / 100 }, { nowMs, sourceUid: target.uid, tenacityPct: this.tenacityOf(attacker) });
      }
    }

    if (
      target.hp > 0 &&
      target.hp < target.maxHp * 0.3 &&
      tItems.lifelineShield &&
      nowMs >= target.lifelineReadyAtMs
    ) {
      target.shieldHp += Math.round(target.maxHp * 0.25);
      target.shieldRemainingSec = Math.max(target.shieldRemainingSec, 4);
      target.lifelineReadyAtMs = nowMs + 45_000;
    }

    if (target.hp<=0)this.resolveLethal(target,killerUid,nowMs,tItems);
    return finalDmg;
  }

  private resolveLethal(target:InternalHeroState,killerUid:string|null,nowMs:number,
      tItems=this.getItemBonuses(target)) {
    if (target.hp <= 0) {
      if (tItems.deathImmunityPassive && nowMs >= target.deathImmunityReadyAtMs) {
        target.hp = Math.max(1, Math.round(target.maxHp * 0.08));
        target.deathImmunityUntilMs = nowMs + 1_250;
        target.deathImmunityReadyAtMs = nowMs + 90_000;
        target.sprintBuffSec = Math.max(target.sprintBuffSec, 1.5);
      } else if (tItems.revivePassive && nowMs >= target.reviveReadyAtMs) {
        target.hp = Math.round(target.maxHp * 0.48);
        target.shieldHp = Math.round(target.maxHp * 0.2);
        target.shieldRemainingSec = Math.max(target.shieldRemainingSec, 3);
        target.reviveReadyAtMs = nowMs + 150_000;
        this.pushEvent(
          {
            kind: 'revive_triggered',
            team: target.team,
            actorUid: target.uid,
            actorName: target.username,
            actorFighterId: target.fighterId,
            x: target.x,
            z: target.z,
          },
          nowMs
        );
      } else {
        this.processHeroDeath(killerUid, target, nowMs);
      }
    }
  }

  public requestRecall(uid: string, cancel = false): boolean {
    const h = this.getHero(uid);
    if (!h || !h.alive || h.disconnected || this.winningTeam !== null) return false;
    if (cancel) {
      h.recalling = false;
      h.recallRemainingSec = 0;
      return true;
    }
    if (h.ultimate) return false;
    if (h.recalling) return true;
    h.recalling = true;
    h.recallRemainingSec = MOBA_MAP_CONFIG.economy.recallChannelSec;
    return true;
  }

  public buyOrSellItem(
    uid: string,
    itemId: string,
    sellSlotIndex?: number
  ): { ok: boolean; error?: string } {
    return this.handleShopBuy(uid, itemId, sellSlotIndex);
  }

  public handleShopBuy(
    uid: string,
    itemId: string,
    sellSlotIndex?: number
  ): { ok: boolean; error?: string } {
    const h = this.getHero(uid);
    if (!h || this.winningTeam !== null) {
      return { ok: false, error: 'Trận đấu đã kết thúc.' };
    }
    if (!this.allowRemoteShop && h.alive && !isPointInsideTeamBase(h.x, h.z, h.team)) {
      return {
        ok: false,
        error: 'Chỉ mua được trang bị khi đứng trong Nhà Chính!',
      };
    }

    if (
      typeof sellSlotIndex === 'number' &&
      sellSlotIndex >= 0 &&
      sellSlotIndex < h.items.length
    ) {
      const removedId = h.items.splice(sellSlotIndex, 1)[0];
      const spec = MOBA_ITEM_MAP[removedId];
      if (spec) {
        h.gold += Math.round(spec.cost * 0.7);
      }
      this.recalcHeroMaxHp(h);
      return { ok: true };
    }

    // Own-property check: itemId is client-controlled ("constructor" must not resolve to a spec).
    const spec =
      typeof itemId === 'string' && Object.prototype.hasOwnProperty.call(MOBA_ITEM_MAP, itemId)
        ? MOBA_ITEM_MAP[itemId]
        : undefined;
    if (!spec || !Number.isFinite(spec.cost)) {
      return { ok: false, error: 'Trang bị không tồn tại.' };
    }
    const order = workshop(spec, h.items);
    if (order.blocked) return { ok: false, error: 'Hãy bán nguyên liệu thừa hoặc trang bị trùng loại.' };
    if (order.missing.length) return { ok: false, error: 'Chưa đủ ba nguyên liệu.' };
    if (h.gold < order.price) return { ok: false, error: 'Không đủ vàng.' };
    h.gold -= order.price;
    h.items = h.items.filter(id => !order.parts.includes(id));
    if (isPart(spec.id)) h.items.push(spec.id);
    else h.items.splice(h.items.filter(id => !isPart(id)).length, 0, spec.id);
    this.recalcHeroMaxHp(h);
    return { ok: true };
  }

  /**
   * Votes needed to surrender: the configured quorum, capped by the humans of that team who can
   * still vote (bots and abandoned players never vote, so a 3-vote quorum would be unreachable
   * for a team that has a bot or a leaver).
   */
  private computeSurrenderQuorum(team: 1 | 2): number {
    let eligible = 0;
    for (let i = 0; i < this.heroes.length; i++) {
      const hero = this.heroes[i];
      if (hero.team === team && !hero.abandoned && !this.botUids.has(hero.uid)) eligible++;
    }
    return Math.max(1, Math.min(MOBA_MAP_CONFIG.economy.surrenderVotesRequired, eligible));
  }

  public handleSurrenderVote(
    uid: string,
    vote: 'yes' | 'no',
    nowMs = Date.now()
  ): { ok: boolean; error?: string } {
    const h = this.getHero(uid);
    if (!h || this.winningTeam !== null) {
      return { ok: false, error: 'Không thể bỏ phiếu lúc này.' };
    }
    if (this.elapsedSec < MOBA_MAP_CONFIG.economy.surrenderUnlockSec) {
      const minsLeft = Math.ceil(
        (MOBA_MAP_CONFIG.economy.surrenderUnlockSec - this.elapsedSec) / 60
      );
      return {
        ok: false,
        error: `Chỉ được bỏ phiếu đầu hàng từ phút thứ 8 (còn ~${minsLeft}p).`,
      };
    }

    let sv = this.surrenderByTeam[h.team];
    if (!sv || !sv.active) {
      if (vote === 'no') return { ok: true };
      sv = {
        team: h.team,
        active: true,
        yesUids: [],
        noUids: [],
        requiredVotes: this.computeSurrenderQuorum(h.team),
        secondsRemaining: 25,
      };
      this.surrenderByTeam[h.team] = sv;
    }

    sv.yesUids = sv.yesUids.filter((id) => id !== uid);
    sv.noUids = sv.noUids.filter((id) => id !== uid);
    if (vote === 'yes') sv.yesUids.push(uid);
    else sv.noUids.push(uid);

    if (sv.yesUids.length >= sv.requiredVotes) {
      sv.active = false;
      const otherTeam: 1 | 2 = h.team === 1 ? 2 : 1;
      this.winningTeam = otherTeam;
      this.pushEvent(
        {
          kind: 'surrender_result',
          team: h.team,
          detailKey: 'ACCEPTED',
        },
        nowMs
      );
    } else if (sv.noUids.length > 0) {
      sv.active = false;
      this.pushEvent(
        {
          kind: 'surrender_result',
          team: h.team,
          detailKey: 'REJECTED',
        },
        nowMs
      );
    }
    return { ok: true };
  }

  /** Result of the most recent accepted `handleAttackEntity` call (consumed by `takeHitAck`). */
  private lastHitAck: MobaHitAck | null = null;

  /** Returns and clears the ack of the last accepted attack (null if it was rejected). */
  public takeHitAck(): MobaHitAck | null {
    const a = this.lastHitAck;
    this.lastHitAck = null;
    return a;
  }

  /** How far a released charge had grown, read back from its reach. */
  private chargeOf(h:InternalHeroState){
    const full=ultimateSpec(h.fighterId,h.formIndex).range;
    return Math.round(Math.max(0,Math.min(1,(h.ultimate!.cast.spec.range/full-.78)/.34))*100);
  }

  /** Places a hero at once, on ground it may stand on. */
  private placeHero(h:InternalHeroState,x:number,z:number,nowMs:number){
    const half=MOBA_MAP_CONFIG.halfSize-2;
    const safe=this.clampOutOfStructures(Math.max(-half,Math.min(half,x)),Math.max(-half,Math.min(half,z)),0,MOBA_HERO_BODY_RADIUS);
    const pos=resolveEnemyLockedTowerBarriers(safe.x,safe.z,h.team,MOBA_HERO_BODY_RADIUS,this.towers,half);
    h.x=Math.round(pos.x*100)/100;h.z=Math.round(pos.z*100)/100;h.y=0;h.lastMoveAtMs=nowMs;h.moveBudgetM=0;
    const bush=this.bushSystem.findActiveBushAt(h.x,0,h.z);
    h.inBush=!!bush;h.bushId=bush?.config.id??null;
    h.recalling=false;h.recallRemainingSec=0;
  }

  /** Living enemies the first part of this R has hit, where they are now. */
  private markedBy(h:InternalHeroState,nowMs:number,who:Iterable<string>=h.step?.marks.keys()??[]):StepUnit[]{
    const out:StepUnit[]=[];
    for(const uid of who){
      const e=this.getHero(uid);
      if(e?.alive && e.team!==h.team && !phased(e.fighterId,e.passive,nowMs))out.push({uid,x:e.x,z:e.z});
    }
    return out;
  }

  /** R pressed again. Only the place under the pointer comes from the player. */
  public castStep(uid:string,x:number,z:number,nowMs=Date.now()):boolean{
    const h=this.getHero(uid);
    if(!h?.alive || h.disconnected || this.winningTeam!==null || !Number.isFinite(x) || !Number.isFinite(z))return false;
    if(h.ultimate?.hold!==undefined){
      this.releaseCharge(h,{x,z},nowMs);
      return true;
    }
    const st=h.step;
    if(!st || !stepReady(st,nowMs) || (h.ultimate && st.plan.kind!=='burst'))return false;
    return tickCrowdControl(h.ccState,0,nowMs).canCast && this.pressStep(h,{x,z},nowMs,false);
  }

  private pressStep(h:InternalHeroState,pointer:{x:number;z:number},nowMs:number,auto:boolean):boolean{
    const st=h.step!,{plan}=st,half=MOBA_MAP_CONFIG.halfSize-2;
    if(plan.kind==='swap' && st.pressed===0){
      this.shambles(h,pointer,nowMs);
      return true;
    }
    const aim=aimStep(st,{x:h.x,z:h.z,yaw:h.facingYaw},pointer,this.markedBy(h,nowMs),half,true);
    if(!aim)return false;
    const {cast}=aim,ms=Math.round(cast.spec.windup*1000);
    if((cast.spec.motion!=='cast' || aim.blink) && plan.kind!=='guard' && !tickCrowdControl(h.ccState,0,nowMs).canMove)return false;
    h.recalling=false;h.recallRemainingSec=0;
    if(plan.kind==='guard'){
      spendStep(st,nowMs,0);
      h.passive.parryUntil=st.guardUntil;
      h.passive.parriedBy=null;
      if(plan.aids)for(const ally of this.alliesNear(h.team,h.x,h.z,10)){
        ally.shieldHp=Math.max(ally.shieldHp,Math.round(ally.maxHp*.08));
        ally.shieldRemainingSec=Math.max(ally.shieldRemainingSec,2.5);
      }
      return true;
    }
    if(plan.kind==='mark')cast.share=plan.share*markRipe(st,nowMs,auto);
    else if(plan.kind==='burst'){
      const run=h.ultimate!,n=run.cast.spec.channel?.pulses??1;
      let rest=0;
      for(let i=run.lastPulse+1;i<n;i++)rest+=pulseDamage(run.cast.spec,1000,i)/1000;
      cast.share=plan.first*rest+plan.share;
    }else if(auto)cast.share=plan.share*.6;
    if(aim.shove){
      const dist=Math.hypot(aim.shove.x,aim.shove.z);
      for(const uid of aim.who){
        const v=this.getHero(uid)!;
        applyCrowdControl(v.ccState,{kind:'knockback',durationMs:ms,distanceM:dist,secondary:{kind:'airborne',durationMs:ms,liftHeightM:2.6}},{nowMs,dirX:aim.shove.x,dirZ:aim.shove.z,sourceUid:h.uid,
          superArmor:v.shieldHp>0 && v.shieldRemainingSec>2.5});
        v.wallRisk={by:h.uid,until:nowMs+ms+250};
      }
    }
    spendStep(st,nowMs,ms);
    if(aim.blink)this.placeHero(h,aim.blink.x,aim.blink.z,nowMs);
    if(plan.kind==='decoy')h.passive.veilUntil=Math.max(h.passive.veilUntil,nowMs+350);
    this.launchStep(h,cast,nowMs,plan.kind==='chase'||plan.kind==='mark'?aim.who:undefined);
    return true;
  }

  private launchStep(h:InternalHeroState,cast:UltimateCast,nowMs:number,who?:string[]){
    const st=h.step!;
    h.ultimate={lastPulse:-1,controlled:new Set(),cast,start:nowMs,elapsed:0,skill:st.skill,damage:st.damage,who};
    if(Math.hypot(cast.target.x-h.x,cast.target.z-h.z)>.3)h.facingYaw=Math.atan2(cast.target.x-h.x,cast.target.z-h.z);
    h.state='ultimate';
  }

  /** Shambles: trade places with the hero nearest to the pointer inside the Room, or step to free ground in it. */
  private shambles(h:InternalHeroState,pointer:{x:number;z:number},nowMs:number){
    const st=h.step!;
    const units=this.heroes.filter(e=>e.alive && e!==h && !e.ultimate && !phased(e.fighterId,e.passive,nowMs));
    const partner=this.getHero(swapPartner(st,h,pointer,units)?.uid??'');
    const from={x:h.x,z:h.z},to=partner??swapSpot(st,pointer);
    this.placeHero(h,to.x,to.z,nowMs);
    if(partner){
      this.placeHero(partner,from.x,from.z,nowMs);
      // The place is the server's word: a short hold carries it to the other player's own screen.
      applyCrowdControl(partner.ccState,partner.team===h.team?{kind:'slow',durationMs:200,slowPct:.15}:{kind:'stun',durationMs:380},
        {nowMs,dirX:0,dirZ:1,sourceUid:h.uid});
      if(partner.team!==h.team)stepHit(st,partner.uid,nowMs);
    }
    st.at={x:h.x,z:h.z};
    spendStep(st,nowMs,0);
    st.closesAt=nowMs+2200;
  }

  private releaseCharge(h:InternalHeroState,pointer:{x:number;z:number}|undefined,nowMs:number){
    const action=h.ultimate!,st=h.step!,held=nowMs-action.hold!;
    const {cast}=action;
    cast.share=chargeShare(st.plan,held);
    this.growCharge(h,pointer??action.aim,held);
    action.hold=undefined;
    action.start=nowMs;
    action.elapsed=0;
    h.step=undefined;
    armFollow(h.follow,h.fighterId,'O_ult','cast',nowMs,Math.round((cast.spec.windup+channelDuration(cast.spec))*1000));
  }

  /** The held R reaches farther with time and keeps pointing where the player looks. */
  private growCharge(h:InternalHeroState,pointer:{x:number;z:number}|undefined,held:number){
    const {cast}=h.ultimate!,half=MOBA_MAP_CONFIG.halfSize-2;
    cast.spec=chargedSpec(ultimateSpec(h.fighterId,h.formIndex),chargePower(held));
    cast.origin.x=h.x;cast.origin.z=h.z;
    const to=heldTarget(h,pointer??cast.target,cast.spec);
    if(!to)return;
    cast.target.x=Math.max(-half,Math.min(half,to.x));
    cast.target.z=Math.max(-half,Math.min(half,to.z));
    h.facingYaw=Math.atan2(to.x-h.x,to.z-h.z);
  }

  /** Zones burn and slow, seals go off by themselves, answered blows are paid back, and windows close. */
  private tickSteps(nowMs:number){
    for(const h of this.heroes){
      if(h.passive.parriedBy){
        const foe=this.getHero(h.passive.parriedBy),st=h.step;
        h.passive.parriedBy=null;
        if(h.alive && h.follow.guardUntil && nowMs<h.follow.guardUntil+400){
          // The stance of a Q/E chain held: the answer hits harder and nothing sticks to the hero.
          h.follow.guardUntil=0;
          h.follow.answerUntil=nowMs+3000;
          cleanseCrowdControl(h.ccState,nowMs);
          this.pushEvent({kind:'follow_up',team:h.team,actorUid:h.uid,actorName:h.username,actorFighterId:h.fighterId,detailKey:'parry',
            x:Math.round(h.x*100)/100,z:Math.round(h.z*100)/100},nowMs);
        }
        if(st && h.alive && !h.ultimate && foe?.alive && st.plan.kind==='guard'){
          const aim=aimStep(st,{x:h.x,z:h.z,yaw:h.facingYaw},foe,[{uid:foe.uid,x:foe.x,z:foe.z}],MOBA_MAP_CONFIG.halfSize-2,true)!;
          st.guardUntil=nowMs;
          st.closesAt=nowMs+Math.round(aim.cast.spec.windup*1000);
          cleanseCrowdControl(h.ccState,nowMs);
          this.launchStep(h,{...aim.cast,stage:3},nowMs);
        }
      }
      const st=h.step;
      if(!st)continue;
      if(!h.alive || h.disconnected){h.step=undefined;continue;}
      if(st.plan.kind==='charge')continue;
      if(st.landed && st.plan.zone && st.plan.kind==='field' && st.left>0)this.tickZone(h,st,nowMs);
      if(h.ultimate)continue;
      // Whoever stuns the thrower frees the one in the air.
      if(st.plan.kind==='throw' && !tickCrowdControl(h.ccState,0,nowMs).canCast){h.step=undefined;continue;}
      if(st.plan.auto && st.left>0 && nowMs>=st.closesAt-60 && (st.marks.size>0 || st.plan.kind==='field')){
        const ahead={x:h.x+Math.sin(h.facingYaw)*8,z:h.z+Math.cos(h.facingYaw)*8};
        if(this.pressStep(h,ahead,nowMs,true))continue;
      }
      if(stepOver(st,nowMs))h.step=undefined;
    }
  }

  private tickZone(h:InternalHeroState,st:StepState,nowMs:number){
    const zone=st.plan.zone!;
    if(zone.follows){
      const prey=this.markedBy(h,nowMs)[0];
      if(prey){
        const dx=prey.x-st.at.x,dz=prey.z-st.at.z,d=Math.hypot(dx,dz),step=Math.min(d,.36);
        if(d>.05){st.at.x+=dx/d*step;st.at.z+=dz/d*step;}
      }
    }
    if(nowMs<st.tickAt)return;
    st.tickAt=nowMs+500;
    const at=zone.own?{x:h.x,z:h.z}:st.at;
    // One cast for as long as the zone stands: what is given once per R is not given again with every tick.
    const cast:UltimateCast=st.zoneCast??={stage:9,share:zone.tick,origin:{x:h.x,z:h.z},target:at,
      spec:{...st.plan.strikes[0],shape:'circle',radius:zone.radius}};
    cast.origin={x:h.x,z:h.z};
    cast.target={x:at.x,z:at.z};
    for(const e of this.heroes){
      if(!e.alive || !inZone(st,h,e))continue;
      if(e.team===h.team){
        if(zone.heals)this.healHero(e,e.maxHp*.018,nowMs);
        continue;
      }
      if(phased(e.fighterId,e.passive,nowMs))continue;
      if(zone.tick)this.handleAttackEntity(h.uid,'hero',e.uid,h.step!.damage,h.step!.skill,nowMs,'O_ult',false,cast,0,false);
      if(!e.alive)continue;
      const slowed=applyCrowdControl(e.ccState,{kind:'slow',durationMs:640,slowPct:zone.slowPct},{nowMs,sourceUid:h.uid,
        tenacityPct:this.tenacityOf(e)});
      if(zone.pulls && slowed.applied)applyCrowdControl(e.ccState,{kind:'pull',durationMs:240,distanceM:1.7},{nowMs,sourceUid:h.uid,
        dirX:e.x-at.x,dirZ:e.z-at.z});
    }
    if(!zone.tick)return;
    for(let i=this.minions.length-1;i>=0;i--){
      const m=this.minions[i];
      if(m.hp>0 && m.team!==h.team && inZone(st,h,m))this.handleAttackEntity(h.uid,'minion',String(m.id),h.step!.damage,h.step!.skill,nowMs,'O_ult',false,cast,0,false);
    }
    for(const m of this.monsters)
      if(m.alive && inZone(st,h,m))this.handleAttackEntity(h.uid,'monster',m.id,h.step!.damage,h.step!.skill,nowMs,'O_ult',false,cast,0,false);
  }

  public castUltimate(uid: string, x: number, z: number, nowMs = Date.now()): boolean {
    const h = this.getHero(uid);
    if (!h?.alive || h.level < 4 || h.disconnected || this.winningTeam !== null || h.ultimate ||
        nowMs < (h.ultimateReadyAt ?? 0) || !Number.isFinite(x) || !Number.isFinite(z)) return false;
    const spec = ultimateSpec(h.fighterId,h.formIndex,h.subMode === 'snakeman');
    const mods = tickCrowdControl(h.ccState,0,nowMs);
    if (!mods.canCast || (!mods.canMove && spec.motion !== 'cast')) return false;
    const cast = aimUltimate(spec,h,{x,z},MOBA_MAP_CONFIG.halfSize-2,true);
    const form = getCharacterSpec(h.fighterId).forms[h.formIndex];
    const selfCast = !!spec.self;
    const skill = (form?.subModeSkills?.[h.subMode ?? 'boundman'] ?? form?.skills)?.O_ult;
    if (!cast || !skill) return false;
    const cost = skill.rageCost ?? 300;
    if (h.rage < cost || (spec.requiredPassiveStacks && !canActivatePassive(h.fighterId,h.passive,nowMs))) return false;
    h.rage -= cost;
    h.ultimateReadyAt = nowMs + 1000 * ultimateCooldownSeconds(spec,this.getHeroCombatStats(uid)?.cdrPct ?? 0);
    activatePassive(h.fighterId,h.passive,nowMs,cast.spec);
    h.ultimateCastAt = nowMs;
    const snake = h.subMode === 'snakeman';
    h.step = Object.assign(openStep(h.fighterId,h.formIndex,snake,cast,nowMs),{skill:skill.name,damage:skill.damage});
    const held = h.step.plan.kind === 'charge';
    cast.share = h.step.plan.first;
    h.ultimate = {lastPulse:-1,controlled:new Set(),cast,start:nowMs,elapsed:0,skill:skill.name,damage:skill.damage,
      ...(held ? {hold:nowMs,aim:{x,z}} : {})};
    if (held) this.growCharge(h,{x,z},0);
    h.recalling = false;
    h.recallRemainingSec = 0;
    // After-R stance: the next basic attacks change for a few seconds once the ultimate ends.
    if (!held) armFollow(h.follow, h.fighterId, 'O_ult', 'cast', nowMs,
      Math.round((cast.spec.windup + channelDuration(cast.spec)) * 1000));
    if (selfCast) {
      // Untargetable and immune for the whole rise, until the first crash lands.
      h.passive.veilUntil = Math.max(h.passive.veilUntil, nowMs + Math.round(cast.spec.windup * 1000) + 120);
    } else {
      h.facingYaw = Math.atan2(x-h.x,z-h.z);
    }
    h.state = 'ultimate';
    return true;
  }

  /** The player only names a direction; the turn itself follows the server's clock. */
  public steerUltimate(uid:string,x:number,z:number) {
    const action=this.getHero(uid)?.ultimate;
    if(action && Number.isFinite(x) && Number.isFinite(z) && (action.hold!==undefined || steerRate(action.cast.spec)))action.aim={x,z};
  }

  /** An R threw this hero and something solid was in the way. */
  private slamIntoWall(h:InternalHeroState,nowMs:number) {
    const risk=h.wallRisk;
    h.wallRisk=undefined;
    if(!risk || nowMs>=risk.until || !h.alive)return;
    h.ccState.pendingDispX=h.ccState.pendingDispZ=0;
    applyCrowdControl(h.ccState,{kind:'stun',durationMs:WALL_SLAM.stunMs},{nowMs,dirX:0,dirZ:1,sourceUid:risk.by,
      tenacityPct:this.tenacityOf(h)});
    const by=this.getHero(risk.by);
    const dealt=this.applyDamageToHero(h,h.maxHp*WALL_SLAM.maxHpPct/100,risk.by,nowMs,{fromHero:by,isTrueDamage:true,skipThorns:true});
    if(by)this.feedHit(by.uid,'hero',h.uid,h,dealt,HIT.ult|(h.alive?0:HIT.kill));
    this.pushEvent({kind:'r_moment',detailKey:'wall',team:by?.team??0,actorUid:risk.by,targetUid:h.uid,
      x:Math.round(h.x*100)/100,z:Math.round(h.z*100)/100},nowMs);
  }

  /** An assassin's kill right after the R landed: the rest of its cooldown shrinks, once per cast. */
  private refundAfterKill(killer:InternalHeroState,victim:InternalHeroState,nowMs:number) {
    const hit=victim.ultimateHit,left=(killer.ultimateReadyAt??0)-nowMs;
    victim.ultimateHit=undefined;
    if(hit?.by!==killer.uid || nowMs-hit.at>KILL_RESET.windowMs || left<=0 || !resetsOnKill(killer.fighterId))return;
    if(killer.resetCast!==undefined && killer.resetCast===killer.ultimateCastAt)return;
    killer.resetCast=killer.ultimateCastAt;
    killer.ultimateReadyAt=nowMs+Math.round(left*(1-KILL_RESET.refundPct/100));
    this.pushEvent({kind:'r_moment',detailKey:'reset',team:killer.team,actorUid:killer.uid,
      x:Math.round(killer.x*100)/100,z:Math.round(killer.z*100)/100},nowMs);
  }

  private resolveUltimateSupport(h:InternalHeroState,cast:UltimateCast,nowMs:number) {
    // Tank/support R: team-play pulse on top of the ultimate's own technique.
    const kitR = supportPulse(h.fighterId, 'R');
    if (kitR) this.resolveSupportPulse(h, kitR, cast.target.x, cast.target.z, nowMs, 'R', cast);
    const {spec,target}=cast;
    if(!supportArea(spec))return;
    const trait=spec.technique?.trait;
    const allies=this.heroes.filter(a=>a!==h && a.alive && a.team===h.team &&
      Math.hypot(a.x-target.x,a.z-target.z)<=SUPPORT_RADIUS);
    if(trait==='rescue') {
      allies.sort((a,b)=>a.hp/a.maxHp-b.hp/b.maxHp);
      allies.splice(1);
    }
    for(const ally of [h,...allies]){
      if(trait==='guard'){
        ally.shieldHp=Math.max(ally.shieldHp,Math.round(ally.maxHp*.09));
        ally.shieldRemainingSec=Math.max(ally.shieldRemainingSec,3);
      }else if(trait==='cleanse'){
        cleanseCrowdControl(ally.ccState,nowMs);
        ally.lastCcMods=tickCrowdControl(ally.ccState,0,nowMs);
        if(!ally.ultimate && ally.state==='knockdown')ally.state='idle';
      }else if(trait==='haste'){
        ally.healSpeedBuffSec=Math.max(ally.healSpeedBuffSec,2);
      }else this.healHero(ally,supportHeal(spec,ally),nowMs);
    }
  }

  private placeUltimateDrops(hero:InternalHeroState,cast:UltimateCast|undefined,victim:InternalHeroState){
    const half=MOBA_MAP_CONFIG.halfSize-2;
    const field=createDrops(hero.fighterId,cast,hero,victim,half,true);
    if(!field)return;
    const radius=MOBA_HERO_BODY_RADIUS;
    const obstacles=this.getSolidObstacles();
    // Rotate blocked marks towards walkable ground, preserving the original order.
    const placed: typeof field.points=[];
    for(const point of field.points){
      const yaw=Math.atan2(point.x-hero.x,point.z-hero.z);
      const dist=Math.max(3.5,Math.hypot(point.x-hero.x,point.z-hero.z));
      let chosen: typeof point | undefined;
      let best=0;
      for(let i=0;i<36;i++){
        const step=i%18;
        const angle=yaw+(step%2?1:-1)*Math.ceil(step/2)*Math.PI/9;
        const reach=i<18?dist:dist*.65;
        const x=hero.x+reach*Math.sin(angle),z=hero.z+reach*Math.cos(angle);
        const walk=moveWithMobaCollision(hero.x,hero.z,x,z,0,radius,obstacles,half);
        const pos=resolveEnemyLockedTowerBarriers(walk.x,walk.z,hero.team,radius,this.towers,half);
        const gap=Math.min(Math.hypot(pos.x-hero.x,pos.z-hero.z),...placed.map(p=>Math.hypot(pos.x-p.x,pos.z-p.z)));
        if(gap>best){
          best=gap;
          chosen={x:pos.x,z:pos.z};
        }
        if(gap>=3 && Math.hypot(pos.x-x,pos.z-z)<.2){
          chosen={x:pos.x,z:pos.z};
          break;
        }
      }
      placed.push(chosen??{x:hero.x,z:hero.z});
    }
    field.points=placed;
    return field;
  }

  private tickUltimates(dt: number, nowMs: number): void {
    for (const h of this.heroes) {
      const action = h.ultimate;
      if (!action) continue;
      if (!h.alive || h.disconnected) { h.ultimate = undefined; h.y = 0; continue; }
      if (action.hold !== undefined) {
        const held = nowMs - action.hold;
        if (!tickCrowdControl(h.ccState,0,nowMs).canCast) {
          // Interrupted: the R is lost, half of its recovery is not.
          h.ultimate = h.step = undefined;
          h.ultimateReadyAt = nowMs + Math.round(((h.ultimateReadyAt ?? nowMs) - nowMs) * .5);
          h.state = 'idle';
        } else if (held >= (h.step?.plan.openMs ?? 0)) this.releaseCharge(h,undefined,nowMs);
        else this.growCharge(h,action.aim,held);
        continue;
      }
      const {cast} = action;
      action.elapsed += dt;
      // Seals go off where their bearers are, and a pursuit follows its prey to the end.
      if (action.who && action.lastPulse < 0) {
        const prey = this.markedBy(h,nowMs,action.who);
        if (prey.length) {
          const [first,...rest] = prey, far = Math.hypot(first.x-cast.origin.x,first.z-cast.origin.z);
          const over = cast.spec.shape === 'line' && far > .01 ? 1 + 2.2/far : 1;
          if (far <= cast.spec.range + 8) {
            cast.target.x = cast.origin.x + (first.x-cast.origin.x)*over;
            cast.target.z = cast.origin.z + (first.z-cast.origin.z)*over;
          }
          if (cast.also) cast.also = rest.map(({x,z}) => ({x,z}));
        }
      }
      if (cast.spec.motion !== 'cast') {
        const p = ultimateTravel(cast,action.elapsed/cast.spec.windup);
        const half = MOBA_MAP_CONFIG.halfSize-2;
        const moved = moveWithMobaCollision(h.x,h.z,p.x,p.z,p.y,MOBA_HERO_BODY_RADIUS,this.getSolidObstacles(),half);
        const legal = resolveEnemyLockedTowerBarriers(moved.x,moved.z,h.team,MOBA_HERO_BODY_RADIUS,this.towers,half);
        h.x = legal.x;
        h.z = legal.z;
        h.y = p.y;
        h.lastMoveAtMs = nowMs;
        const bush = this.bushSystem.findActiveBushAt(h.x,h.y,h.z);
        h.bushId = bush?.config.id ?? null;
        h.inBush = !!bush;
      }
      // The wind-up shows where it goes; only the running beam turns.
      if (action.aim && action.elapsed>cast.spec.windup && steerCast(cast,action.aim,dt))
        h.facingYaw=Math.atan2(cast.target.x-cast.origin.x,cast.target.z-cast.origin.z);
      const due=ultimateBeat(cast.spec,action.elapsed);
      while(action.lastPulse<due && h.alive){
        const pulse=++action.lastPulse;
        if(pulse===0){
          if(!cast.stage)this.resolveUltimateSupport(h,cast,nowMs);
          else if(h.step?.plan.aids && h.step.plan.self)for(const ally of this.heroes)
            if(ally.alive && ally.team===h.team && (ally===h || ultimateHits(cast,ally)))this.healHero(ally,ally.maxHp*.09,nowMs);
        }
        const hit=(kind:'hero'|'minion'|'monster',id:string)=>{
          const key=kind+':'+id;
          // Apply CC once. Cleanse and tenacity must work during the beam.
          const first=!action.controlled.has(key);
          action.controlled.add(key);
          this.handleAttackEntity(h.uid,kind,id,action.damage,action.skill,nowMs,'O_ult',false,cast,pulse,first);
          if(kind==='hero' && !cast.stage)stepHit(h.step,id,nowMs);
        };
        for(const enemy of this.heroes)
          if(enemy.alive && enemy.team!==h.team && !phased(enemy.fighterId,enemy.passive,nowMs) && ultimateHits(cast,enemy))hit('hero',enemy.uid);
        for(let i=this.minions.length-1;i>=0;i--){
          const m=this.minions[i];
          if(m.hp>0 && m.team!==h.team && ultimateHits(cast,m))hit('minion',String(m.id));
        }
        for(const m of this.monsters)
          if(m.alive && ultimateHits(cast,m))hit('monster',m.id);
      }
      if(h.ultimate===action && (action.lastPulse===(cast.spec.channel?.pulses??1)-1 || !h.alive)){
        h.ultimate=undefined;
        if(h.alive)h.state='idle';
        if(h.step && !cast.stage)h.step.landed=true;
      }
    }
  }

  /** A ground target is locked when the first wave lands. Never trust client-provided hit lists. */
  public castRain(uid: string, x: number, z: number, light: boolean, nowMs: number): boolean {
    const h = this.getHero(uid);
    if (!h?.alive || h.disconnected || h.ultimate || h.areaCast || this.winningTeam !== null ||
        h.fighterId !== 'luffy_post_ts' || h.formIndex !== 3 || h.subMode !== 'snakeman' ||
        (h.areaReady?.U_neutral ?? 0) > nowMs || !tickCrowdControl(h.ccState, 0, nowMs).canCast ||
        !Number.isFinite(x) || !Number.isFinite(z) || typeof light !== 'boolean') return false;
    const skill = getCharacterSpec(h.fighterId).forms[3]?.subModeSkills?.snakeman?.U_neutral;
    if (!skill) return false;
    const dx = x - h.x, dz = z - h.z, d = Math.hypot(dx, dz);
    if (d > SKY_RAIN.range + 1.5) return false;
    const scale = SKY_RAIN.range / Math.max(SKY_RAIN.range, d);
    const variant = !light && h.variants ? SKILL_VARIANTS.find(v => v.slot === 1 && v.id === h.variants?.skill1VariantId) : undefined;
    const link = light ? energyLink('link_U_neutral') : undefined;
    const cd = link?.cd ?? (skill.cd ?? 3.2) * (variant?.cooldownMult ?? 1) *
      Math.max(.55, 1 - (this.getHeroCombatStats(uid)?.cdrPct ?? 0) / 100);
    (h.areaReady ??= {}).U_neutral = nowMs + cd * 1000 - 80;
    h.areaCast = {
      kind: 'rain', slot: light ? 'link_U_neutral' : 'U_neutral', name: skill.name,
      x: h.x + dx * scale, z: h.z + dz * scale, radius: skyRainRadius(true, variant?.rangeMult),
      damage: link?.damage ?? skill.damage * (variant?.damageMult ?? 1),
      hits: SKY_RAIN.waves, elapsed: 0, next: 0, touched: new Set(), duration: SKY_RAIN.duration,
    };
    this.advanceArea(h, 0, nowMs);
    return true;
  }

  /** A cast contains only the slot and direction. Targets, timings, damage and loadout all come from this match. */
  public castBreath(uid: string, slot: string, yaw: number, nowMs: number): boolean {
    const h = this.getHero(uid);
    if (!h?.alive || h.disconnected || h.ultimate || h.areaCast || this.winningTeam !== null || !Number.isFinite(yaw)) return false;
    const band = breathSlot(h.fighterId, h.formIndex, slot);
    if (!band || (h.areaReady?.[band] ?? 0) > nowMs || !tickCrowdControl(h.ccState, 0, nowMs).canCast) return false;
    const skill = getCharacterSpec(h.fighterId).forms[h.formIndex]?.skills[band];
    if (!skill) return false;
    const light = energyLink(slot), q = band === 'U_neutral';
    const variant = !light && h.variants ? SKILL_VARIANTS.find(v => v.slot === (q ? 1 : 2) &&
      v.id === (q ? h.variants?.skill1VariantId : h.variants?.skill2VariantId)) : undefined;
    const shape = breathShape(band, true, variant?.rangeMult);
    const hits = light || !q ? 1 : Math.round((skill.hits ?? 2) / 2);
    const cd = light?.cd ?? (skill.cd ?? 3.2) * (variant?.cooldownMult ?? 1) *
      Math.max(0.55, 1 - (this.getHeroCombatStats(uid)?.cdrPct ?? 0) / 100);
    (h.areaReady ??= {})[band] = nowMs + cd * 1000 - 80;
    h.areaCast = {
      kind: 'breath', slot, yaw, shape, hits, elapsed: 0, next: 0, touched: new Set(), name: skill.name,
      damage: light?.damage ?? skill.damage * (variant?.damageMult ?? 1),
      duration: light ? (q ? 0.18 : 0.23) : shape.seconds,
    };
    h.facingYaw = yaw;
    this.advanceArea(h, 0, nowMs);
    return true;
  }

  private advanceArea(h: InternalHeroState, dt: number, nowMs: number): void {
    const a = h.areaCast;
    if (!a) return;
    a.elapsed += dt;
    if (!h.alive || h.disconnected || h.ultimate || h.formIndex !== 3 || a.elapsed > a.duration ||
        (a.kind === 'rain' && h.subMode !== 'snakeman') ||
        !tickCrowdControl(h.ccState, 0, nowMs).canCast) {
      h.areaCast = undefined;
      return;
    }
    // Q strikes in beats. E and quick casts check for late entries, once per body.
    const beat = Math.min(a.hits - 1, Math.floor(a.elapsed * a.hits / a.duration));
    if (a.hits > 1 && beat < a.next) return;
    a.next = beat + 1;
    let count = a.hits === 1 ? a.touched.size : 0;
    const check = (kind: MobaHitAck['targetKind'], id: string, target: { x:number; z:number }, radius: number) => {
      if (count >= 5) return;
      if (a.kind === 'rain' ? Math.hypot(target.x - a.x, target.z - a.z) > a.radius + radius
        : !breathHits(a.shape, a.yaw, target.x - h.x, target.z - h.z, radius)) return;
      const key = kind + ':' + id, first = !a.touched.has(key);
      if (a.hits === 1 && !first) return;
      this.handleAttackEntity(h.uid, kind, id, a.damage, a.name, nowMs, a.slot, false, undefined, beat, first, a);
      if (this.takeHitAck()) { a.touched.add(key); count++; }
    };
    for (const t of this.heroes) if (t.team !== h.team && t.alive) check('hero', t.uid, t, MOBA_HERO_BODY_RADIUS);
    for (let i = this.minions.length - 1; i >= 0 && count < 5; i--) {
      const m = this.minions[i];
      if (m.team !== h.team && m.hp > 0) check('minion', String(m.id), m, MOBA_MINION_BODY_RADIUS);
    }
    for (const m of this.monsters) if (m.alive) check('monster', m.id, m, m.kind === 'sea_king' || m.kind === 'kraken' ? 1.8 : 1.4);
    if (!count) for (const t of this.towers) {
      if (t.alive && t.team !== h.team && isTowerVulnerable(t, this.towers) && this.hasAttackingMinionInRange(t)) check('tower', t.id, t, 2.2);
      if (count) break;
    }
  }

  public handleAttackEntity(
    attackerUid: string,
    targetKind: 'hero' | 'minion' | 'tower' | 'monster',
    targetId: string,
    rawDamage: number,
    moveName: string,
    nowMs = Date.now(),
    skillSlot?: string,
    asBotAutopilot = false,
    ultimate?: UltimateCast,
    pulse=0,
    firstContact=true,
    areaCast?: AreaAction
  ): void {
    this.lastHitAck = null;
    if (this.winningTeam !== null) return;
    const attacker = this.getHero(attackerUid);
    if (!attacker || !attacker.alive || (attacker.disconnected && !asBotAutopilot)) return;

    if (attacker.ultimate && !ultimate) return;
    // Only a geometry-tested tick of this exact cast may use its own range/beat clock.
    if (areaCast && areaCast !== attacker.areaCast) return;
    if (!areaCast && attacker.areaCast && (attacker.areaCast.slot === skillSlot || breathSlot(attacker.fighterId, attacker.formIndex, skillSlot))) return;
    // Enforce stun / airborne / silence cast blocks authoritatively
    const attackerCc = tickCrowdControl(attacker.ccState, 0, nowMs);
    attacker.lastCcMods = attackerCc;
    // Empowered basic attacks after Q/E: basic-attack rules (sight, silence ok), skill-like multi-target window.
    const followBand = ultimate ? null : followBandOf(skillSlot);
    let follow: FollowUse | null = null;
    if (followBand) {
      moveName = 'attack';
    }
    const isSkillMove = !followBand && (
      Boolean(skillSlot && skillSlot !== 'basic') ||
      (moveName !== 'attack' && moveName !== 'light_1' && moveName !== 'light_2' && moveName !== 'light_attack'));
    if (!ultimate && !attackerCc.canCast && (isSkillMove || attackerCc.primaryCc?.kind === 'stun' || attackerCc.primaryCc?.kind === 'airborne')) {
      return;
    }

    if(targetKind==='hero'){
      const victim=this.getHero(targetId);
      if(victim && phased(victim.fighterId,victim.passive,nowMs))return;
    }
    // Direct attacks need sight. Aimed skills can still check brush.
    if (targetKind === 'hero' && !isSkillMove &&
        !this.isHeroVisibleToTeam(targetId, attacker.team, nowMs)) return;

    // Anti-cheat rate limit with AoE multi-target window (up to 5 distinct non-tower targets per skill cast)
    const itemBonuses = this.getItemBonuses(attacker);
    const minIntervalMs = Math.max(
      42,
      Math.round(65 / (1 + Math.min(100, itemBonuses.attackSpeedPct) / 100))
    );
    const targetKey = `${targetKind}:${targetId}`;
    const prevTargetAt = attacker.lastAttackByTargetMs.get(targetKey) ?? 0;
    if (!ultimate && !areaCast && nowMs - prevTargetAt < minIntervalMs) return;
    if (followBand) {
      follow = useFollow(attacker.follow, attacker.fighterId, skillSlot!, targetKey, nowMs);
      if (!follow) {
        // A hit of a chain step that never went out, or came in too late, is nothing at all.
        if (skillSlot !== followSlot(followBand)) return;
        skillSlot = 'basic';
      } else if (follow.newSwing) {
        if (follow.spec.shield) {
          attacker.shieldHp = Math.max(attacker.shieldHp, Math.round(attacker.maxHp * follow.spec.shield / 100));
          attacker.shieldRemainingSec = Math.max(attacker.shieldRemainingSec, 3);
        }
        this.pushEvent({ kind: 'follow_up', team: attacker.team, actorUid: attacker.uid, actorName: attacker.username,
          actorFighterId: attacker.fighterId, detailKey: follow.spec.recast || follow.step ? followBand + (follow.step + 1) : followBand,
          x: Math.round((attacker.follow.moved?.from.x ?? attacker.x) * 100) / 100, z: Math.round((attacker.follow.moved?.from.z ?? attacker.z) * 100) / 100,
          ...(attacker.follow.moved ? { tx: attacker.follow.moved.to.x, tz: attacker.follow.moved.to.z } : this.eventAim(targetKind, targetId)) }, nowMs);
        attacker.follow.moved = undefined;
      }
    }

    if ((isSkillMove || follow) && targetKind !== 'tower') {
      if (nowMs - attacker.aoeWindowStartMs >= minIntervalMs) {
        attacker.aoeWindowStartMs = nowMs;
        attacker.aoeWindowTargets.clear();
      }
      if (!ultimate && attacker.aoeWindowTargets.size >= 5 && !attacker.aoeWindowTargets.has(targetKey)) {
        return;
      }
      attacker.aoeWindowTargets.add(targetKey);
      attacker.lastAttackActionAtMs = nowMs;
    } else {
      if (nowMs - attacker.lastAttackActionAtMs < minIntervalMs) return;
      attacker.lastAttackActionAtMs = nowMs;
    }
    if (attacker.lastAttackByTargetMs.size > 48) {
      attacker.lastAttackByTargetMs.clear();
    }
    attacker.lastAttackByTargetMs.set(targetKey, nowMs);
    attacker.lastAttackAtMs = nowMs;
    if (!ultimate && targetKind !== 'tower') armFollow(attacker.follow, attacker.fighterId, stateSkillSlot(skillSlot), 'hit', nowMs);
    attacker.recalling = false;
    attacker.recallRemainingSec = 0;

    const bushSkillTag = resolveSkillBushTag({
      fighterId: attacker.fighterId,
      moveName,
      skillSlot,
    });
    if (bushSkillTag) {
      this.bushSystem.applySkillTagToArea(
        attacker.x,
        attacker.z,
        isSkillMove ? 11.5 : 5.5,
        bushSkillTag,
        nowMs
      );
    }

    const hasRedBuff = attacker.buffs.some((b) => b.id === 'red_buff' && b.remainingSec > 0);
    const blessing = this.krakenBlessing(attacker);
    const levelMult = 1 + (attacker.level - 1) * MOBA_PROGRESSION.damagePctPerLevel;
    // Hero rank: the higher it is, the harder Q, E, their chains, combos and R hit early on. It fades with levels
    // and items to a small rest (MOBA_TIER_KEEP), also in the damage a move brings along.
    const rankLeft = tierPowerLeft(attacker.level, attacker.items);
    const edge = tierEdge(FIGHTER_CATALOG[attacker.fighterId]?.tier, rankLeft);
    const tierMult = ultimate ? edge.ult : isSkillMove || follow ? edge.skill : 1;
    // Bots send flat numbers for Q and E, without a rank in them.
    const ranked = ultimate ? 'ult' : skillBand(skillSlot) && !asBotAutopilot && !this.botUids.has(attacker.uid) ? 'skill' : null;
    const answer = follow && nowMs < attacker.follow.answerUntil ? GUARD_ANSWER : 1;
    const clampedBase = follow ? FOLLOW_BASE_DAMAGE * follow.spec.dmg * follow.share * answer : Math.max(
      20,
      Math.min(720, ranked ? fadeRank(attacker.fighterId, ranked, Number(rawDamage) || 80, rankLeft) : Number(rawDamage) || 80)
    );
    const redFlatAtk = hasRedBuff ? 34 + attacker.level * 4 : 0;
    const atkBuffMult = (hasRedBuff ? 1.22 : 1) * (blessing?.atk ?? 1);
    const effectiveItemAtk = Math.round((itemBonuses.atk + redFlatAtk) * atkBuffMult);
    // Monsters: gear counts once per swing, not once per sub-hit of a multi-hit skill.
    const gear = targetKind === 'monster' && !ultimate && !areaCast ? gearShare(nowMs - prevTargetAt) : 1;
    const baseHit = clampedBase * levelMult * tierMult * atkBuffMult + effectiveItemAtk * 0.85 * gear;
    const isCrit =
      itemBonuses.critPct > 0 &&
      Math.random() < Math.min(1, itemBonuses.critPct / 100);
    const critMult = isCrit ? 1.45 : 1;
    const burnDamage = hasRedBuff ? 46 + Math.round(attacker.level * 6) : 0;
    const formMult = this.formBonusOf(attacker).damageMult;
    const skillPowerMult = isSkillMove || ultimate ? 1 + itemBonuses.skillPowerPct / 100 : 1;
    const skillFlat = isSkillMove || ultimate ? itemBonuses.skillFlat : 0;
    const allyAtkMult = nowMs < attacker.support.atkUntil ? 1 + Math.min(30, attacker.support.atkPct) / 100 : 1;
    const fullDamage = Math.round((baseHit + skillFlat * gear) * critMult * formMult * skillPowerMult * allyAtkMult + burnDamage * gear);
    const totalDamage = ultimate ? pulseDamage(ultimate.spec,Math.round(fullDamage*(ultimate.share??1)),pulse) : areaCast ? Math.round(fullDamage / areaCast.hits) : fullDamage;
    const controlCast=ultimate && ultimate.spec.channel
      ? {...ultimate,spec:{...ultimate.spec,cc:remainingControl(ultimate.spec,pulse)}} : ultimate;

    /** What kind of hit the player's own number shows. */
    const mark = (isCrit ? HIT.crit : 0) |
      (ultimate || skillSlot === 'O_ult' ? HIT.ult : isSkillMove || follow ? HIT.skill : 0);

    if (targetKind === 'hero') {
      const target = this.getHero(targetId);
      if (!target || !target.alive || target.team === attacker.team) return;
      const basic=!ultimate && (!skillSlot || skillSlot==='basic');
      const charged=basic && !!attacker.passive.drops?.charged;
      // Preserve the 22m skill cap. Only the two pickup users have extended melee.
      const melee=basic && (attacker.fighterId==='robin_bloom'||attacker.fighterId==='brook_soul');
      const maxRange=follow ? followReach(follow.spec) : melee ? 12+dropReach(attacker.passive.drops) : 22;
      if (!ultimate && !areaCast && Math.hypot(target.x - attacker.x, target.z - attacker.z) > maxRange) return;

      if (bushSkillTag) {
        this.bushSystem.applySkillTagToArea(
          target.x,
          target.z,
          isSkillMove ? 8.5 : 4.2,
          bushSkillTag,
          nowMs
        );
      }
      const targetStealthedToAttacker = Boolean(
        target.bushId &&
          !this.bushSystem.isActorVisibleToTeam(
            target,
            attacker.team,
            this.collectVisionSources(attacker.team),
            nowMs
          )
      );
      const ambushEdge = this.bushSystem.consumeAmbushEdge(
        attacker.uid,
        { x: target.x, y: target.y, z: target.z },
        nowMs
      );

      if(firstContact)this.addHeroRage(attacker, 12);
      const isChargedGuardBreak = skillSlot === 'charged_guard_break';
      const targetItems = isChargedGuardBreak ? this.getItemBonuses(target) : null;
      const ward = this.krakenBlessing(target);
      const targetArmor = targetItems
        ? (ward ? Math.round(targetItems.armor * ward.armorMult) + ward.armorFlat : targetItems.armor)
        : 0;
      const penFactor = Math.min(0.65, itemBonuses.armorPenPct / 100);
      // Higher attacker Armor Pen makes charged guard-break shatter much harder, while heavy enemy Armor resists raw burst
      const chargedMult = isChargedGuardBreak
        ? Math.max(0.85, 1.32 + penFactor * 0.85 - Math.min(0.45, targetArmor / 900))
        : 1;
      const hpBefore=target.hp;
      const technique=ultimate?.spec.technique;
      const traitHit = !ultimate && firstContact
        ? traitStrike(attacker.fighterId, attacker.trait, nowMs, {
            basic: basic || skillSlot === 'combo_finisher' || !!follow,
            skill: skillBand(skillSlot) !== null,
            targetHero: true,
            targetId: target.uid,
            targetHp: target.hp,
            targetMaxHp: target.maxHp,
            selfHp: attacker.hp,
            selfMaxHp: attacker.maxHp,
          })
        : null;
      const heroDamage=ultimate?ultimateDamage(ultimate,target,attacker,target,totalDamage):
        totalDamage*(traitHit?.mult ?? 1)+(traitHit?.bonus ?? 0)+
        (follow?.spec.exec && follow.firstOnTarget ? Math.min(420, (target.maxHp - target.hp) * follow.spec.exec / 100) : 0)+signatureBonus(attacker.passive.signature,nowMs,target)+(charged?dropDamage(attacker.passive.drops,target.maxHp):0);
      const shatterShield = isChargedGuardBreak || (firstContact && technique?.trait === 'rupture');
      const shieldBefore = target.shieldRemainingSec > 0 ? target.shieldHp : 0;
      if (ultimate) target.ultimateHit = { by: attacker.uid, at: nowMs };
      const finalDmg = this.applyDamageToHero(
        target,
        Math.round(heroDamage * chargedMult),
        attacker.uid,
        nowMs,
        {
          fromHero: attacker,
          repeatPulse: !firstContact,
          attackerArmorPenPct: isChargedGuardBreak
            ? Math.min(88, itemBonuses.armorPenPct + 28)
            : itemBonuses.armorPenPct,
          maxArmorPenPct: isChargedGuardBreak ? 88 : 65,
          attackerAntiHealPct: Math.max(itemBonuses.antiHealPct,technique?.trait==='wound'?40:0),
          shatterShield,
        }
      );
      this.feedHit(attacker.uid, 'hero', target.uid, target, finalDmg, mark |
        (target.alive ? 0 : HIT.kill) |
        (shieldBefore <= 0 ? 0 : shatterShield || shieldBefore < finalDmg ? HIT.shieldBreak : HIT.shielded));
      if (traitHit && attacker.alive) this.applyTraitSustain(attacker, traitHit, hpBefore - target.hp, nowMs);
      if (follow?.spec.heal && attacker.alive && hpBefore > target.hp) this.healHero(attacker, (hpBefore - target.hp) * follow.spec.heal / 100, nowMs);
      if(hpBefore>target.hp && attacker.alive){
        const reward=signatureHit(attacker.fighterId,attacker.passive.signature,nowMs,attacker,target,hpBefore,skillSlot,ultimate,pulse);
        if(reward.heal)this.healHero(attacker,reward.heal,nowMs);
        if(reward.refund)attacker.ultimateReadyAt=Math.max(nowMs,(attacker.ultimateReadyAt??0)-reward.refund*1000);
        addSignatureStacks(attacker.fighterId,attacker.passive,reward.stacks,nowMs);
        if(charged)spendDrop(attacker.passive);
        if(!ultimate && (skillSlot==='U_neutral'||skillSlot==='link_U_neutral') && attacker.fighterId==='robin_bloom' &&
           !attacker.passive.drops && nowMs>=attacker.passive.dropsReadyAt){
          attacker.passive.drops=this.placeUltimateDrops(attacker,undefined,target);
          attacker.passive.dropsReadyAt=nowMs+3000;
        }
      }
      if(ultimate){
        const action=attacker.ultimate;
        if(attacker.fighterId==="brook_soul" && action && !action.dropped && hpBefore>target.hp && attacker.alive){
          action.dropped=true;
          attacker.passive.drops=this.placeUltimateDrops(attacker,ultimate,target);
        }
        this.healHero(attacker,drainHeal(ultimate.spec,hpBefore-target.hp),nowMs);
        if(finalDmg>0)rewardPassive(attacker.fighterId,attacker.passive,nowMs,!target.alive);
      }else if(finalDmg>0 && skillSlot!=='O_ult')chargePassive(attacker.fighterId,attacker.passive,nowMs,{
        kind:'hero_hit',slot:skillSlot,distanceM:Math.hypot(target.x-attacker.x,target.z-attacker.z),
      });
      if(ultimate?.stage && attacker.step?.plan.drains)this.healHero(attacker,(hpBefore-target.hp)*.45,nowMs);
      this.lastHitAck = {
        targetKind: 'hero',
        targetId: target.uid,
        damage: Math.round(finalDmg),
        hpAfter: Math.max(0, Math.round(target.hp)),
        maxHp: target.maxHp,
        killed: !target.alive,
      };
      if (targetStealthedToAttacker && target.bushId) {
        this.bushSystem.onHiddenHeroHitFromOutside(
          target.bushId,
          attacker.team,
          target.uid,
          target.fighterId,
          target.x,
          target.y,
          target.z,
          target.facingYaw,
          nowMs
        );
      }
      if (target.alive) {
        if (hasRedBuff) {
          target.burnRemainingSec = Math.max(target.burnRemainingSec, 3.5);
          target.burnDps = Math.max(target.burnDps, 28 + attacker.level * 5);
          target.burnSourceUid = attacker.uid;
        }
        if (follow?.firstOnTarget && follow.spec.cc === 'burn') {
          target.burnRemainingSec = Math.max(target.burnRemainingSec, 3);
          target.burnDps = Math.max(target.burnDps, 30 + attacker.level * 5);
          target.burnSourceUid = attacker.uid;
        }
        if (ultimate && technique?.trait === 'burn') {
          target.burnRemainingSec = Math.max(target.burnRemainingSec, 4.5);
          target.burnDps = Math.max(target.burnDps, 42 + attacker.level * 6);
          target.burnSourceUid = attacker.uid;
        }
        // Apply bespoke canon 3v3 Crowd Control (stun, knockback, airborne, slow, root, silence, pull)
        // A horizontal shove would knock victims out of the rain.
        const baseCcSpec: CrowdControlSpec | null = !firstContact ? null : areaCast?.kind === 'rain'
          ? SKY_RAIN.control
          : follow ? (follow.firstOnTarget ? this.followControl(follow.spec, attacker, target) : null) : controlCast?.spec.cc ?? resolveSkillCrowdControl({
          fighterId: attacker.fighterId,
          moveName,
          skillSlot,
        });
        const ccSpec0 = isChargedGuardBreak
          ? {
              kind: 'stun' as const,
              durationMs: Math.round(
                Math.max(420, Math.min(1150, 720 + itemBonuses.armorPenPct * 5 - targetArmor * 0.6))
              ),
              breakOnMove: false,
            }
          : baseCcSpec && ambushEdge.triggered
            ? {
                ...baseCcSpec,
                ...(typeof baseCcSpec.distanceM === 'number'
                  ? {
                      distanceM: Number(
                        (baseCcSpec.distanceM * (1 + ambushEdge.knockbackBonus)).toFixed(2)
                      ),
                    }
                  : {}),
                ...(baseCcSpec.secondary && typeof baseCcSpec.secondary.distanceM === 'number'
                  ? {
                      secondary: {
                        ...baseCcSpec.secondary,
                        distanceM: Number(
                          (baseCcSpec.secondary.distanceM * (1 + ambushEdge.knockbackBonus)).toFixed(
                            2
                          )
                        ),
                      },
                    }
                  : {}),
              }
            : baseCcSpec;
        // A stance that met the blow also takes away what came with it.
        const ccSpec = target.passive.parriedBy === attacker.uid ? null : ccSpec0 ?? traitCrowdControl(traitHit?.cc);
        if (ccSpec) {
          const tenacityPct = this.tenacityOf(target);
          const superArmor = target.shieldHp > 0 && target.shieldRemainingSec > 2.5;
          const launch=ultimate?.spec.travel==='spin'?spinLaunchDirection(ultimate,target):undefined;
          // An area that drags pulls towards its own middle.
          const middle=follow?.spec.kind==='field' && ccSpec.kind==='pull'?attacker.follow.swings.get(skillSlot!):undefined;
          const ccRes = applyCrowdControl(target.ccState, ccSpec, {
            nowMs,
            dirX: launch?.x ?? target.x - (ultimate?.spec.cc.kind==='pull' ? ultimate.target.x : ultimate?.origin.x ?? middle?.x ?? attacker.x),
            dirZ: launch?.z ?? target.z - (ultimate?.spec.cc.kind==='pull' ? ultimate.target.z : ultimate?.origin.z ?? middle?.z ?? attacker.z),
            sourceUid: attacker.uid,
            tenacityPct,
            superArmor,
          });
          if (ccRes.applied) {
            if (isHardCcKind(ccSpec.kind)) this.rally(attacker, nowMs);
            if (ultimate && slamsIntoWalls(ultimate.spec)) target.wallRisk={by:attacker.uid,until:nowMs+WALL_SLAM.windowMs};
            if (ultimate && ccSpec.kind==='stun' && !target.ultimate) {
              target.y=0;
              target.state='knockdown';
            }
            // Apply an immediate initial step for snappy knockback/pull/airborne responsiveness
            const initMods = tickCrowdControl(target.ccState, 60, nowMs);
            target.lastCcMods = initMods;
            if (initMods.dispStepX !== 0 || initMods.dispStepZ !== 0) {
              const clamped = moveWithMobaCollision(
                target.x,
                target.z,
                target.x + initMods.dispStepX,
                target.z + initMods.dispStepZ,
                target.y,
                MOBA_HERO_BODY_RADIUS,
                this.getSolidObstacles(),
                MOBA_MAP_CONFIG.halfSize - 2
              );
              const stopped = clamped.blocked && target.wallRisk && pushStopped(target, clamped, initMods);
              target.x = Math.round(clamped.x * 100) / 100;
              target.z = Math.round(clamped.z * 100) / 100;
              const pushedBush = this.bushSystem.findActiveBushAt(target.x, target.y, target.z);
              target.bushId = pushedBush ? pushedBush.config.id : null;
              target.inBush = Boolean(target.bushId);
              if (stopped) this.slamIntoWall(target,nowMs);
            }
            if (initMods.airborneHeightM > 0) {
              target.y = Math.round(initMods.airborneHeightM * 100) / 100;
            }
            if (target.recalling && (ccSpec.kind !== 'slow')) {
              target.recalling = false;
              target.recallRemainingSec = 0;
            }
          }
        }
      }
      if (itemBonuses.lifestealPct > 0 && finalDmg > 0) {
        this.healHero(attacker, finalDmg * (itemBonuses.lifestealPct / 100), nowMs);
      }
      return;
    }

    if (targetKind === 'minion') {
      const mIdx = this.minions.findIndex((m) => String(m.id) === targetId);
      if (mIdx < 0) return;
      const minion = this.minions[mIdx];
      if (minion.team === attacker.team) return;
      if (!ultimate && !areaCast && Math.hypot(minion.x - attacker.x, minion.z - attacker.z) > 20) return;

      if(firstContact)this.addHeroRage(attacker, 6);
      this.addAwaken(
        attacker,
        Math.min(totalDamage, minion.hp) * MOBA_PROGRESSION.awaken.perUnitDamageDealt
      );
      minion.hp = Math.max(0, minion.hp - totalDamage);
      this.feedHit(attacker.uid, 'minion', targetId, minion, totalDamage, mark | (minion.hp > 0 ? 0 : HIT.kill));
      this.lastHitAck = {
        targetKind: 'minion',
        targetId,
        damage: totalDamage,
        hpAfter: minion.hp,
        maxHp: minion.maxHp,
        killed: minion.hp <= 0,
      };
      minion.lastDamagerUid = attacker.uid;
      minion.lastDamagedAtMs = nowMs;
      if (minion.hp <= 0) {
        this.killMinion(mIdx, attacker.uid);
      } else if(firstContact) {
        this.applyNonHeroCrowdControl(
          minion.ccState,
          minion,
          attacker,
          MOBA_MINION_BODY_RADIUS,
          moveName,
          skillSlot,
          nowMs,
          { tenacityPct: minion.kind === 'mini_kraken' ? 0.35 : 0, isEpic: false, ultimate:controlCast }
        );
      }
      return;
    }

    if (targetKind === 'tower') {
      const tower = this.towers.find((t) => t.id === targetId);
      if (!tower || !tower.alive || tower.team === attacker.team) return;
      if (!areaCast && Math.hypot(tower.x - attacker.x, tower.z - attacker.z) > 20) return;
      if (!isTowerVulnerable(tower, this.towers)) return;
      if (!this.hasAttackingMinionInRange(tower)) return;

      if(firstContact)this.addHeroRage(attacker, 6);
      const towerRawDmg = blessing ? Math.round(totalDamage * blessing.tower) : totalDamage;
      const effDmg = computeTowerEffectiveDamage(towerRawDmg, tower, this.elapsedSec);
      this.addAwaken(
        attacker,
        Math.min(effDmg, tower.hp) * MOBA_PROGRESSION.awaken.perUnitDamageDealt
      );
      tower.hp = Math.max(0, tower.hp - effDmg);
      this.feedHit(attacker.uid, 'tower', targetId, tower, effDmg, mark | (tower.hp > 0 ? 0 : HIT.kill));
      this.lastHitAck = {
        targetKind: 'tower',
        targetId,
        damage: Math.round(effDmg),
        hpAfter: Math.round(tower.hp),
        maxHp: tower.maxHp,
        killed: tower.hp <= 0,
      };
      attacker.towerDamage += effDmg;
      if (tower.hp <= 0) {
        this.destroyTower(tower, attacker, nowMs);
      }
      return;
    }

    if (targetKind === 'monster') {
      const mon = this.monsters.find((m) => m.id === targetId);
      if (!mon || !mon.alive) return;
      if (!ultimate && !areaCast && Math.hypot(mon.x - attacker.x, mon.z - attacker.z) > (follow ? followReach(follow.spec) + 2 : 22)) return;

      const monTrait = !ultimate && firstContact
        ? traitStrike(attacker.fighterId, attacker.trait, nowMs, {
            basic: !skillSlot || skillSlot === 'basic' || skillSlot === 'combo_finisher' || !!follow,
            skill: skillBand(skillSlot) !== null,
            targetHero: false,
            targetId: mon.id,
            targetHp: mon.hp,
            targetMaxHp: mon.maxHp,
            selfHp: attacker.hp,
            selfMaxHp: attacker.maxHp,
          })
        : null;
      const monsterDamage = Math.round(
        (totalDamage * (monTrait?.mult ?? 1) + (monTrait?.bonus ?? 0)) * (follow?.spec.jungle?.dmg ?? 1) * monsterHide(mon.kind) * (1 + itemBonuses.monsterDmgPct / 100) *
          (monsterClass(mon.kind) !== 'epic' && this.isJungling(attacker) ? edge.farm : 1)
      );
      if (follow?.spec.jungle && attacker.alive) this.healHero(attacker, Math.min(monsterDamage, mon.hp) * follow.spec.jungle.heal / 100, nowMs);
      if (monTrait && attacker.alive) this.applyTraitSustain(attacker, monTrait, Math.min(monsterDamage, mon.hp), nowMs);
      if(firstContact)this.addHeroRage(attacker, 6);
      this.addAwaken(
        attacker,
        Math.min(monsterDamage, mon.hp) * MOBA_PROGRESSION.awaken.perUnitDamageDealt
      );
      mon.hp = Math.max(0, mon.hp - monsterDamage);
      this.feedHit(attacker.uid, 'monster', targetId, mon, monsterDamage, mark | (mon.hp > 0 ? 0 : HIT.kill));
      this.lastHitAck = {
        targetKind: 'monster',
        targetId,
        damage: monsterDamage,
        hpAfter: mon.hp,
        maxHp: mon.maxHp,
        killed: mon.hp <= 0,
      };
      this.engageMonster(mon,attacker.uid,nowMs);
      if (mon.hp <= 0) {
        this.slayMonster(mon, attacker, nowMs);
      } else if(firstContact) {
        const isEpic = mon.kind === 'kraken' || mon.kind === 'sea_king';
        this.applyNonHeroCrowdControl(
          mon.ccState,
          mon,
          attacker,
          getMobaMonsterCollisionRadius(mon.kind),
          moveName,
          skillSlot,
          nowMs,
          { tenacityPct: isEpic ? 0.5 : 0.08, isEpic, groundedObstacleCheck: true, ultimate:controlCast }
        );
      }
    }
  }

  private applyNonHeroCrowdControl(
    ccState: CrowdControlRuntimeState,
    unit: { x: number; y: number; z: number },
    attacker: InternalHeroState,
    unitRadius: number,
    moveName: string,
    skillSlot: string | undefined,
    nowMs: number,
    opts: { tenacityPct: number; isEpic: boolean; groundedObstacleCheck?: boolean; ultimate?: UltimateCast }
  ): void {
    const ccSpec = opts.ultimate?.spec.cc ?? resolveSkillCrowdControl({
      fighterId: attacker.fighterId,
      moveName,
      skillSlot,
    });
    if (!ccSpec) return;

    const launch=opts.ultimate?.spec.travel==='spin'?spinLaunchDirection(opts.ultimate,unit):undefined;
    const ccRes = applyCrowdControl(ccState, ccSpec, {
      nowMs,
      dirX: launch?.x ?? unit.x - (opts.ultimate?.spec.cc.kind==='pull' ? opts.ultimate.target.x : opts.ultimate?.origin.x ?? attacker.x),
      dirZ: launch?.z ?? unit.z - (opts.ultimate?.spec.cc.kind==='pull' ? opts.ultimate.target.z : opts.ultimate?.origin.z ?? attacker.z),
      sourceUid: attacker.uid,
      tenacityPct: opts.tenacityPct,
      superArmor: false,
      isEpicOrStructure: opts.isEpic,
    });

    if (opts.isEpic && !ccRes.applied) {
      applyCrowdControl(
        ccState,
        { kind: 'slow', durationMs: 750, slowPct: 0.2 },
        {
          nowMs,
          sourceUid: attacker.uid,
          isEpicOrStructure: true,
        }
      );
      return;
    }

    if (ccRes.applied) {
      const initMods = tickCrowdControl(ccState, 60, nowMs);
      if (initMods.dispStepX !== 0 || initMods.dispStepZ !== 0) {
        const clamped = moveWithMobaCollision(
          unit.x,
          unit.z,
          unit.x + initMods.dispStepX,
          unit.z + initMods.dispStepZ,
          opts.groundedObstacleCheck ? 0 : unit.y,
          unitRadius,
          this.getSolidObstacles(),
          MOBA_MAP_CONFIG.halfSize - 2
        );
        unit.x = Math.round(clamped.x * 100) / 100;
        unit.z = Math.round(clamped.z * 100) / 100;
      }
      if (initMods.airborneHeightM > 0) {
        unit.y = Math.round(initMods.airborneHeightM * 100) / 100;
      }
    }
  }

  private processHeroDeath(
    killerUid: string | null,
    victim: InternalHeroState,
    nowMs: number
  ): void {
    if (!victim.alive) return;
    victim.passive=createPassive();
    victim.step=undefined;
    victim.hp = 0;
    victim.shieldHp = 0;
    victim.shieldRemainingSec = 0;
    victim.sprintBuffSec = 0;
    victim.healSpeedBuffSec = 0;
    victim.antiHealUntilMs = 0;
    victim.antiHealPct = 0;
    victim.towerSlowUntilMs = 0;
    victim.recalling = false;
    victim.recallRemainingSec = 0;
    victim.burnRemainingSec = 0;
    victim.burnDps = 0;
    victim.burnSourceUid = null;
    victim.burnTickAcc = 0;
    const victimStreakBefore = victim.streak ?? 0;
    const goldBefore = this.heroes.map((h) => h.gold);
    const res = applyHeroKillKdaAndRewards(this.heroes, killerUid, victim.uid, nowMs, this.elapsedSec);
    for (let i = 0; i < this.heroes.length; i++) {
      const h = this.heroes[i];
      const gain = h.gold - goldBefore[i];
      if (gain <= 0) continue;
      h.farmGold += gain;
      this.feed(h.uid, { gold: gain, why: h.uid === res.killerUid ? 'hero' : 'assist', x: Math.round(victim.x * 10) / 10, z: Math.round(victim.z * 10) / 10 });
    }
    if (victim.team === 1) this.team2Kills += 1;
    else this.team1Kills += 1;

    const killerHero = res.killerUid ? this.getHero(res.killerUid) : undefined;
    let isFirstBlood = false;

    // Kill XP: killer takes it all; assisting / nearby allies split an extra pool.
    const killXp =
      MOBA_PROGRESSION.heroKillXpBase + victim.level * MOBA_PROGRESSION.heroKillXpPerVictimLevel;
    const helpers = new Set(
      this.alliesNear(
        victim.team === 1 ? 2 : 1,
        victim.x,
        victim.z,
        MOBA_PROGRESSION.objectiveXpShareRadius
      )
    );
    for (const uid of res.assistUids) {
      const helper = this.getHero(uid);
      if (!helper) continue;
      helpers.add(helper);
      this.addAwaken(helper, MOBA_PROGRESSION.awaken.heroAssist);
    }
    if (killerHero) helpers.delete(killerHero);
    const helperPool = killXp * (killerHero ? MOBA_PROGRESSION.heroKillHelperPoolPct : 1);
    for (const helper of helpers) this.awardXp(helper, Math.round(helperPool / helpers.size));

    if (killerHero) {
      this.refundAfterKill(killerHero, victim, nowMs);
      rechargeRecast(killerHero.follow, killerHero.fighterId, nowMs);
      if (rewardStep(killerHero.step, nowMs)) this.pushEvent({kind:'r_moment',detailKey:'again',team:killerHero.team,actorUid:killerHero.uid,
        x:Math.round(killerHero.x*100)/100,z:Math.round(killerHero.z*100)/100},nowMs);
      this.awardXp(killerHero, killXp);
      this.addAwaken(killerHero, MOBA_PROGRESSION.awaken.lastHit.hero);
      if (!this.firstBloodClaimed) {
        this.firstBloodClaimed = true;
        isFirstBlood = true;
      }
      if (killerHero.lastKillAtMs > 0 && nowMs - killerHero.lastKillAtMs <= 10_000) {
        killerHero.multiKillCount += 1;
      } else {
        killerHero.multiKillCount = 1;
      }
      killerHero.lastKillAtMs = nowMs;
    }
    const isShutdown = Boolean(killerHero && victimStreakBefore >= 3);

    this.pushEvent(
      {
        kind: 'hero_kill',
        team: killerHero ? killerHero.team : victim.team === 1 ? 2 : 1,
        actorUid: killerHero?.uid,
        actorName: killerHero?.username,
        actorFighterId: killerHero?.fighterId,
        targetUid: victim.uid,
        targetName: victim.username,
        targetFighterId: victim.fighterId,
        killStreak: killerHero?.streak,
        multiKill: killerHero?.multiKillCount,
        isFirstBlood,
        isShutdown,
        teamWipe: (() => {
          const mates = this.heroes.filter((h) => h.team === victim.team);
          return mates.length >= 2 && mates.every((h) => h === victim || !h.alive);
        })(),
        goldReward: res.killGold,
        x: victim.x,
        z: victim.z,
      },
      nowMs
    );
  }

  private killMinion(index: number, killerUid: string | null): void {
    const m = this.minions[index];
    if (!m) return;
    const killerTeam: 1 | 2 = m.team === 1 ? 2 : 1;
    const xpRadSq = MOBA_MAP_CONFIG.minions.xpShareRadius * MOBA_MAP_CONFIG.minions.xpShareRadius;
    const nearbyAllies: string[] = [];
    for (let i = 0; i < this.heroes.length; i++) {
      const h = this.heroes[i];
      if (!h.alive || h.team !== killerTeam) continue;
      const dx = h.x - m.x;
      const dz = h.z - m.z;
      if (dx * dx + dz * dz <= xpRadSq) {
        nearbyAllies.push(h.uid);
      }
    }
    const dist = computeMinionKillDistribution(m.kind, killerUid, nearbyAllies);
    for (const [uid, gold] of Object.entries(dist.goldByUid)) {
      const h = this.getHero(uid);
      if (h) this.grantFarmGold(h, gold, uid === killerUid ? 'minion' : 'share', m);
    }
    for (const [uid, xp] of Object.entries(dist.xpByUid)) {
      const h = this.getHero(uid);
      if (h) this.awardXp(h, Math.round(xp * (1 + (this.rankEdge(h).xp - 1) * MOBA_TIER_MINION_XP)));
    }
    if (killerUid) {
      const kh = this.getHero(killerUid);
      if (kh && kh.team === killerTeam) {
        this.addAwaken(kh, MOBA_PROGRESSION.awaken.lastHit.minion);
        kh.cs += 1;
      }
    }
    this.removedMinionIdsSinceLastSnap.push(m.id);
    this.minions.splice(index, 1);
  }

  private destroyTower(
    tower: InternalTowerState,
    killer: InternalHeroState | null,
    nowMs: number
  ): void {
    if (!tower.alive) return;
    tower.alive = false;
    this.cachedSolidObstacles = null;
    tower.hp = 0;
    tower.targetKind = 'none';
    tower.targetId = null;
    tower.targetX = null;
    tower.targetZ = null;
    const atkTeam: 1 | 2 = tower.team === 1 ? 2 : 1;

    if (tower.teamGoldReward > 0) {
      for (let i = 0; i < this.heroes.length; i++) {
        if (this.heroes[i].team === atkTeam) {
          this.grantFarmGold(this.heroes[i], tower.teamGoldReward, tower.tier === 'nexus' ? 'nexus' : 'tower', tower);
        }
      }
    }

    this.shareXpNear(
      atkTeam,
      tower.x,
      tower.z,
      MOBA_PROGRESSION.objectiveXpShareRadius,
      MOBA_PROGRESSION.towerXp[towerClassOf(tower.tier)],
      killer
    );
    if (killer) this.addAwaken(killer, MOBA_PROGRESSION.awaken.lastHit.tower);

    this.pushEvent(
      {
        kind: 'tower_destroyed',
        team: atkTeam,
        actorUid: killer?.uid,
        actorName: killer?.username,
        detailKey: tower.tier,
        x: tower.x,
        z: tower.z,
        goldReward: tower.teamGoldReward,
      },
      nowMs
    );

    if (tower.tier === 'nexus') {
      this.winningTeam = atkTeam;
    }
  }

  /** Camps respawn tougher as the match goes on. The river bosses grow in growBosses(). */
  private toughenCamp(mon: InternalMonsterState): void {
    const camp = monsterClass(mon.kind) === 'epic' ? undefined : MOBA_MONSTER_CAMPS.find((c) => c.id === mon.id);
    if (!camp) return;
    const grow = campGrowth(mon.kind, this.elapsedSec);
    mon.maxHp = Math.round((camp.maxHp * grow.hp) / 10) * 10;
    mon.atk = Math.round(camp.atk * grow.atk);
    mon.level = monsterLevelAt(this.elapsedSec);
  }

  /**
   * River bosses gain a level every minute and change their form at 10:00 and 16:00. One that is being
   * fought stays as it is until the fight is over; the dragon leaves the river when the last kraken comes.
   */
  private growBosses(nowMs: number): void {
    const due = bossStageAt('kraken', this.elapsedSec);
    if (due !== this.bossStage) {
      this.bossStage = due;
      this.pushEvent({ kind: 'boss_evolved', team: 0, detailKey: due === 3 ? 'final_16min' : 'evolved_10min', monsterEvolved: true }, nowMs);
    }
    for (const mon of this.monsters) {
      if ((mon.kind !== 'sea_king' && mon.kind !== 'kraken') || mon.gone || (mon.alive && mon.inCombat)) continue;
      if (due === 3 && mon.kind === 'sea_king') {
        mon.gone = true;
        mon.alive = false;
        mon.hp = 0;
        mon.move = null;
        mon.respawnSec = 0;
        continue;
      }
      this.growBoss(mon, mon.kind);
      if (due === 3 && !this.emperorCame) {
        this.emperorCame = true;
        if (!mon.alive) mon.respawnSec = Math.min(mon.respawnSec, BOSS_FINAL_RISE_SEC);
      }
    }
  }

  private growBoss(mon: InternalMonsterState, kind: BossKind): void {
    const camp = MOBA_MONSTER_CAMPS.find((c) => c.id === mon.id);
    if (!camp || (mon.level === monsterLevelAt(this.elapsedSec) && mon.stage === bossStageAt(kind, this.elapsedSec))) return;
    const now = bossStats(kind, camp, this.elapsedSec);
    const share = now.stage > mon.stage ? 1 : mon.hp / Math.max(1, mon.maxHp);
    mon.level = now.level;
    mon.stage = now.stage;
    mon.evolved10Min = now.stage > 1;
    mon.maxHp = now.maxHp;
    mon.atk = now.atk;
    mon.goldReward = now.goldReward;
    mon.xpReward = now.xpReward;
    if (mon.alive) mon.hp = Math.round(now.maxHp * share);
  }

  /** Every minion this team has on the field turns into a kraken. */
  private raiseLegion(team: 1 | 2): void {
    for (const m of this.minions) if (m.team === team && m.kind !== 'mini_kraken') this.krakenise(m);
  }

  private krakenise(m: InternalMinionState): void {
    if (m.legion) return;
    m.legion = true;
    m.maxHp = Math.round(m.maxHp * KRAKEN_LEGION.hp);
    m.hp = m.maxHp;
    m.atk = Math.round(m.atk * KRAKEN_LEGION.atk);
  }

  private sendSiegeKraken(team: 1 | 2, lane: MobaLaneName, stage: BossStage): void {
    const wps = getLaneWaypoints(team, lane);
    const { hp, atk, speed, range } = SIEGE_KRAKEN[stage];
    this.minions.push({
      id: this.nextMinionId++, team, lane, kind: 'mini_kraken', x: wps[0].x, y: 0, z: wps[0].z,
      facingYaw: Math.atan2(wps[1].x - wps[0].x, wps[1].z - wps[0].z),
      hp, maxHp: hp, atk, speed, range, waypointIdx: 1, attackCooldown: 0.4, attacking: false,
      lastDamagerUid: null, lastDamagedAtMs: 0, ccState: createCrowdControlRuntimeState(),
      ...(stage === 3 ? { legion: true } : {}),
    });
  }

  private slayMonster(
    mon: InternalMonsterState,
    killer: InternalHeroState,
    nowMs: number
  ): void {
    this.addJungleStacks(killer, mon.kind === 'sea_king' || mon.kind === 'kraken');
    this.callOffBossMove(mon, nowMs);
    mon.lastMove = undefined;
    mon.blows = 0;
    mon.alive = false;
    mon.hp = 0;
    mon.inCombat = false;
    mon.aggroUid = null;
    mon.respawnSec = mon.respawnIntervalSec;

    if (mon.kind === 'sea_king' || mon.kind === 'kraken') {
      for (let i = 0; i < this.heroes.length; i++) {
        const h = this.heroes[i];
        if (h.team === killer.team) {
          this.grantFarmGold(h, mon.goldReward, 'boss', mon);
          this.awardXp(h, mon.xpReward);
        }
      }
      this.addAwaken(killer, MOBA_PROGRESSION.awaken.lastHit.boss);
    } else {
      const jungleGold = this.getItemBonuses(killer).jungleGoldPct;
      this.grantFarmGold(killer, Math.round(mon.goldReward * (1 + jungleGold / 100)), 'camp', mon);
      this.shareXpNear(
        killer.team,
        mon.homeX,
        mon.homeZ,
        MOBA_MAP_CONFIG.minions.xpShareRadius,
        mon.xpReward,
        killer,
        (h) => this.isJungling(h) ? this.rankEdge(h).xp : 1
      );
      // A jungler of a high rank is on the way to the next camp faster.
      if (this.isJungling(killer)) killer.healSpeedBuffSec = Math.max(killer.healSpeedBuffSec, this.rankEdge(killer).run);
      this.addAwaken(killer, MOBA_PROGRESSION.awaken.lastHit.monster);
    }

    if (mon.kind === 'red_buff' || mon.kind === 'blue_buff') {
      const existing = killer.buffs.find((b) => b.id === mon.kind);
      if (existing) {
        existing.remainingSec = MOBA_MAP_CONFIG.jungle.buffDurationSec;
      } else {
        killer.buffs.push({
          id: mon.kind,
          remainingSec: MOBA_MAP_CONFIG.jungle.buffDurationSec,
        });
      }
      this.pushEvent(
        {
          kind: 'buff_gained',
          team: killer.team,
          actorUid: killer.uid,
          actorName: killer.username,
          detailKey: mon.kind,
        },
        nowMs
      );
    }

    if (mon.kind === 'kraken' || (mon.kind === 'sea_king' && mon.evolved10Min)) {
      // The last kraken: a far stronger blessing, and every minion of the team turns into a kraken.
      const emperor = mon.stage === 3;
      const buffId: MobaHeroBuffId = emperor ? 'kraken_emperor' : 'kraken_buff';
      const buffDur = emperor ? EMPEROR_BUFF_SEC : mon.evolved10Min ? 110 : MOBA_MAP_CONFIG.jungle.krakenBuffDurationSec;
      this.krakenBuffRemainingSec[killer.team] = Math.max(
        this.krakenBuffRemainingSec[killer.team],
        buffDur
      );
      for (const h of this.heroes) {
        if (h.team !== killer.team) continue;
        const ex = h.buffs.find((b) => b.id === buffId);
        if (ex) ex.remainingSec = buffDur;
        else h.buffs.push({ id: buffId, remainingSec: buffDur });
      }
      if (emperor) {
        this.legionRemainingSec[killer.team] = buffDur;
        this.raiseLegion(killer.team);
      }

      const spawnLanes: MobaLaneName[] = mon.evolved10Min ? ['top', 'mid', 'bot'] : ['mid'];
      for (const lane of spawnLanes) this.sendSiegeKraken(killer.team, lane, mon.stage);
      const midWps = getLaneWaypoints(killer.team, 'mid');
      this.pushEvent(
        {
          kind: 'kraken_vanguard_spawn',
          team: killer.team,
          actorUid: killer.uid,
          actorName: killer.username,
          actorFighterId: killer.fighterId,
          detailKey: emperor ? 'final_16min' : mon.evolved10Min ? 'evolved_10min' : 'standard',
          monsterEvolved: mon.evolved10Min,
          ...(mon.stage > 1 ? { monsterStage: mon.stage as 2 | 3 } : {}),
          x: midWps[0].x,
          z: midWps[0].z,
        },
        nowMs
      );
    }

    if (mon.kind === 'sea_king' || mon.kind === 'kraken') {
      this.pushEvent(
        {
          kind: 'monster_slain',
          team: killer.team,
          actorUid: killer.uid,
          actorName: killer.username,
          actorFighterId: killer.fighterId,
          detailKey: mon.kind,
          monsterEvolved: mon.evolved10Min,
          ...(mon.stage > 1 ? { monsterStage: mon.stage as 2 | 3 } : {}),
          goldReward: mon.goldReward,
          x: mon.homeX,
          z: mon.homeZ,
        },
        nowMs
      );
    }
  }

  private spawnWave(): void {
    this.waveCount += 1;
    const spawnCannon = this.waveCount % MOBA_MAP_CONFIG.minions.cannonEveryNWaves === 0;
    const superTime = this.elapsedSec >= MOBA_MAP_CONFIG.minions.superMinionUnlockSec;
    const lanes: MobaLaneName[] = ['top', 'mid', 'bot'];

    for (const team of [1, 2] as const) {
      const enemyTeam: 1 | 2 = team === 1 ? 2 : 1;
      const legion = this.legionRemainingSec[team] > 0;
      const krakenBoost = !legion && this.krakenBuffRemainingSec[team] > 0;
      // Early game is deliberately tankier: +45% minion HP / +15% ATK at the start,
      // fading linearly back to 1.0 by minute 10.
      const earlyFade = Math.max(0, 1 - this.elapsedSec / 600);
      const late = lateWave(this.elapsedSec);
      const hpMult = (krakenBoost ? 1.6 : 1.0) * (1 + 0.45 * earlyFade) * late.hp;
      const atkMult = (krakenBoost ? 1.35 : 1.0) * (1 + 0.15 * earlyFade) * late.atk;

      for (const lane of lanes) {
        const wps = getLaneWaypoints(team, lane);
        const start = wps[0];
        const next = wps[1];
        const yaw = Math.atan2(next.x - start.x, next.z - start.z);

        const pushUnit = (kind: MobaMinionType, idxOffset: number) => {
          const baseHp =
            kind === 'melee'
              ? 460
              : kind === 'ranged'
                ? 310
                : kind === 'cannon'
                  ? 820
                  : 1550;
          const atk =
            kind === 'melee' ? 28 : kind === 'ranged' ? 36 : kind === 'cannon' ? 68 : 115;
          const range = kind === 'ranged' || kind === 'cannon' ? 8.5 : 2.6;
          const jitterX = ((idxOffset % 3) - 1) * 1.4;
          const jitterZ = Math.floor(idxOffset / 3) * (team === 1 ? 1.4 : -1.4);
          this.minions.push({
            id: this.nextMinionId++,
            team,
            lane,
            kind,
            x: Math.round((start.x + jitterX) * 100) / 100,
            y: 0,
            z: Math.round((start.z + jitterZ) * 100) / 100,
            facingYaw: yaw,
            hp: Math.round(baseHp * hpMult),
            maxHp: Math.round(baseHp * hpMult),
            atk: Math.round(atk * atkMult),
            speed: 7.4,
            range,
            waypointIdx: 1,
            attackCooldown: 0.3,
            attacking: false,
            lastDamagerUid: null,
            lastDamagedAtMs: 0,
            ccState: createCrowdControlRuntimeState(),
          });
          if (legion) this.krakenise(this.minions[this.minions.length - 1]);
        };

        for (let i = 0; i < MOBA_MAP_CONFIG.minions.meleePerWave; i++) {
          pushUnit('melee', i);
        }
        for (let i = 0; i < MOBA_MAP_CONFIG.minions.rangedPerWave; i++) {
          pushUnit('ranged', 3 + i);
        }
        if (spawnCannon) {
          pushUnit('cannon', 5);
        }
        if (legion) this.sendSiegeKraken(team, lane, 2);
        if (superTime) {
          const enemyBaseTier: MobaTowerNetTier = `base_${FACING_LANE[lane]}`;
          const enemyBase = this.towers.find((t) => t.team === enemyTeam && t.tier === enemyBaseTier);
          if (enemyBase && !enemyBase.alive) pushUnit('super', 6);
        }
      }
    }
  }

  public tick(dt: number, nowMs = Date.now()): void {
    if (this.winningTeam !== null) return;
    this.serverTick += 1;
    this.elapsedSec += dt;
    this.flushSupportPulses(nowMs);
    if (this.pools.length) this.tickPools(nowMs);
    // Deferred damage already passed mitigation and shields. Never price it twice.
    for(const h of this.heroes){
      if(h.alive && h.passive.drops){
        const reward=advanceDrops(h.passive,h,h.maxHp,dt);
        if(reward){
          this.healHero(h,reward.heal,nowMs);

        }
      }
      const payment=settlePassive(h.passive,nowMs);
      if(h.alive && payment?.damage){
        const source=payment.source?this.getHero(payment.source):undefined;
        const before=h.hp;
        h.hp=Math.max(nowMs<h.deathImmunityUntilMs?1:0,h.hp-payment.damage);
        h.damageTaken+=before-h.hp;
        if(source)source.heroDamage+=before-h.hp;
        if(!h.hp)this.resolveLethal(h,payment.source,nowMs);
      }
    }
    for (const h of this.heroes) if (h.areaCast) this.advanceArea(h, dt, nowMs);
    this.tickUltimates(dt,nowMs);
    this.tickUnions(nowMs);
    this.tickSteps(nowMs);

    for (const t of [1, 2] as const) {
      if (this.krakenBuffRemainingSec[t] > 0) {
        this.krakenBuffRemainingSec[t] = Math.max(0, this.krakenBuffRemainingSec[t] - dt);
      }
      this.legionRemainingSec[t] = Math.max(0, this.legionRemainingSec[t] - dt);
      const sv = this.surrenderByTeam[t];
      if (sv && sv.active) {
        sv.secondsRemaining = Math.max(0, sv.secondsRemaining - dt);
        if (sv.secondsRemaining <= 0) {
          sv.active = false;
        }
      }
    }

    // Passive Gold (+3/s)
    this.goldAccum += MOBA_MAP_CONFIG.economy.passiveGoldPerSec * dt;
    if (this.goldAccum >= 1) {
      const wholeGold = Math.floor(this.goldAccum);
      this.goldAccum -= wholeGold;
      for (let i = 0; i < this.heroes.length; i++) {
        this.heroes[i].gold += wholeGold;
      }
    }

    this.growBosses(nowMs);

    // Hero Respawns, Recall, Fountain Healing/Laser, Buffs, Timers, Rage & 90s DC Hold
    for (let i = 0; i < this.heroes.length; i++) {
      const h = this.heroes[i];

      if (h.summonerCooldownSec > 0) {
        h.summonerCooldownSec = Math.max(0, h.summonerCooldownSec - dt);
      }
      if (h.sprintBuffSec > 0) {
        h.sprintBuffSec = Math.max(0, h.sprintBuffSec - dt);
      }
      if (h.healSpeedBuffSec > 0) {
        h.healSpeedBuffSec = Math.max(0, h.healSpeedBuffSec - dt);
      }
      if (h.shieldRemainingSec > 0) {
        h.shieldRemainingSec = Math.max(0, h.shieldRemainingSec - dt);
        if (h.shieldRemainingSec <= 0) {
          h.shieldHp = 0;
        }
      }
      if (h.alive) {
        const bulwark = traitTick(h.fighterId, h.trait, nowMs, dt);
        if (bulwark > 0) {
          h.shieldHp = Math.max(h.shieldHp, Math.round(h.maxHp * bulwark));
          h.shieldRemainingSec = Math.max(h.shieldRemainingSec, 4);
        }
      }

      for (let b = h.buffs.length - 1; b >= 0; b--) {
        h.buffs[b].remainingSec -= dt;
        if (h.buffs[b].remainingSec <= 0) {
          h.buffs.splice(b, 1);
        }
      }

      const hasBlueBuff = h.alive && h.buffs.some((b) => b.id === 'blue_buff' && b.remainingSec > 0);
      if (hasBlueBuff) {
        h.energy = Math.min(h.maxEnergy, h.energy + 22 * dt);
        h.rage = Math.min(h.maxRage, h.rage + 26 * dt);
      }

      if (h.alive && h.burnRemainingSec > 0) {
        h.burnRemainingSec = Math.max(0, h.burnRemainingSec - dt);
        h.burnTickAcc += dt;
        if (h.burnTickAcc >= 0.5) {
          h.burnTickAcc = 0;
          const burnChunk = Math.max(10, Math.round(h.burnDps * 0.5));
          const burnKiller = h.burnSourceUid ? this.getHero(h.burnSourceUid) : undefined;
          const burnt = this.applyDamageToHero(h, burnChunk, h.burnSourceUid, nowMs, {
            fromHero: burnKiller,
            isTrueDamage: true,
            skipThorns: true,
          });
          if (burnKiller) this.feedHit(burnKiller.uid, 'hero', h.uid, h, burnt, HIT.burn | (h.alive ? 0 : HIT.kill));
        }
        if (h.burnRemainingSec <= 0) {
          h.burnDps = 0;
          h.burnSourceUid = null;
        }
      }

      if (h.alive) {
        this.tickGear(h, nowMs);
        const wasAirborne = h.lastCcMods.airborneHeightM > 0;
        const ccMods = tickCrowdControl(h.ccState, dt * 1000, nowMs);
        h.lastCcMods = ccMods;
        if (ccMods.dispStepX !== 0 || ccMods.dispStepZ !== 0) {
          const clamped = moveWithMobaCollision(
            h.x,
            h.z,
            h.x + ccMods.dispStepX,
            h.z + ccMods.dispStepZ,
            h.y,
            MOBA_HERO_BODY_RADIUS,
            this.getSolidObstacles(),
            MOBA_MAP_CONFIG.halfSize - 2
          );
          const stopped = clamped.blocked && h.wallRisk && pushStopped(h, clamped, ccMods);
          h.x = Math.round(clamped.x * 100) / 100;
          h.z = Math.round(clamped.z * 100) / 100;
          const ccBush = this.bushSystem.findActiveBushAt(h.x, h.y, h.z);
          h.bushId = ccBush ? ccBush.config.id : null;
          h.inBush = Boolean(h.bushId);
          if (stopped) this.slamIntoWall(h,nowMs);
        }
        this.tickTaunt(h, ccMods, dt, nowMs);
        const glide = h.follow.glide;
        if (glide) {
          // A bot's rush takes as long as a player's, so it can be seen and stopped.
          const k = Math.min(1, BOT_RUSH_SPEED * dt / Math.max(0.01, Math.hypot(glide.x - h.x, glide.z - h.z)));
          const free = ccMods.canMove && nowMs < glide.until;
          if (free) {
            const at = moveWithMobaCollision(h.x, h.z, h.x + (glide.x - h.x) * k, h.z + (glide.z - h.z) * k, h.y,
              MOBA_HERO_BODY_RADIUS, this.getSolidObstacles(), MOBA_MAP_CONFIG.halfSize - 2);
            h.x = Math.round(at.x * 100) / 100;
            h.z = Math.round(at.z * 100) / 100;
          }
          if (!free || k === 1) h.follow.glide = undefined;
        }
        if (ccMods.airborneHeightM > 0) {
          h.y = Math.round(ccMods.airborneHeightM * 100) / 100;
        } else if (h.y > 0 && (h.state === 'hit' || (wasAirborne && !h.ultimate))) {
          h.y = 0;
        }
      }

      if (h.alive) {
        const lastCombatMs = Math.max(h.lastAttackAtMs, h.lastHeroCombatAtMs);
        if (!hasBlueBuff && lastCombatMs > 0 && nowMs - lastCombatMs > 12_000) {
          h.rage = Math.max(0, h.rage - 1.5 * dt);
        } else if (lastCombatMs > 0 && nowMs - lastCombatMs <= 4_000) {
          h.rage = Math.min(h.maxRage, h.rage + 2.5 * dt);
        }

        const blessing = this.krakenBlessing(h);
        if (blessing && (h.lastHeroCombatAtMs === 0 || nowMs - h.lastHeroCombatAtMs >= 3_000)) {
          this.healHero(h, h.maxHp * blessing.heal * dt, nowMs);
        }
      }

      if (h.disconnected && h.disconnectedAtMs !== null && !h.abandoned) {
        if (
          nowMs - h.disconnectedAtMs >=
          MOBA_MAP_CONFIG.economy.disconnectGraceSec * 1000
        ) {
          h.abandoned = true;
          this.pushEvent(
            {
              kind: 'player_abandoned',
              team: h.team,
              actorUid: h.uid,
              actorName: h.username,
            },
            nowMs
          );
        }
      }

      if (!h.alive) {
        h.respawnSec = Math.max(0, h.respawnSec - dt);
        if (h.respawnSec <= 0) {
          const ftn =
            h.team === 1
              ? MOBA_MAP_CONFIG.bases.blue.fountain
              : MOBA_MAP_CONFIG.bases.red.fountain;
          h.alive = true;
          h.hp = h.maxHp;
          h.energy = h.maxEnergy;
          h.x = ftn.x;
          h.z = ftn.z;
          h.y = 0;
          h.state = 'idle';
          h.recalling = false;
          h.recallRemainingSec = 0;
          h.bushId = null;
          h.inBush = false;
          resetCrowdControlRuntimeState(h.ccState);
        }
        continue;
      }

      // During initial 8s reconnect grace walk DC hero safely home; after 8s bot autopilot drives the hero seamlessly.
      if (h.disconnected && !this.isHeroBotTakeover(h.uid, nowMs)) {
        const ftn =
          h.team === 1
            ? MOBA_MAP_CONFIG.bases.blue.fountain
            : MOBA_MAP_CONFIG.bases.red.fountain;
        const dx = ftn.x - h.x;
        const dz = ftn.z - h.z;
        const d = Math.hypot(dx, dz);
        if (d > 2.0) {
          const step = Math.min(d, 16 * dt);
          const obstacles = this.getSolidObstacles();
          const steered = steerAroundMobaObstacles(
            h.x,
            h.z,
            dx,
            dz,
            MOBA_HERO_BODY_RADIUS,
            5.5,
            obstacles
          );
          const resolved = moveWithMobaCollision(
            h.x,
            h.z,
            h.x + steered.x * step,
            h.z + steered.z * step,
            h.y,
            MOBA_HERO_BODY_RADIUS,
            obstacles,
            MOBA_MAP_CONFIG.halfSize - 2
          );
          h.x = Math.round(resolved.x * 100) / 100;
          h.z = Math.round(resolved.z * 100) / 100;
          h.state = 'move';
        } else {
          h.state = 'idle';
        }
      }

      const ftn =
        h.team === 1
          ? MOBA_MAP_CONFIG.bases.blue.fountain
          : MOBA_MAP_CONFIG.bases.red.fountain;
      const barrierPush = resolveEnemyLockedTowerBarriers(
        h.x,
        h.z,
        h.team,
        MOBA_HERO_BODY_RADIUS,
        this.towers,
        MOBA_MAP_CONFIG.halfSize - 2
      );
      h.x = Math.round(barrierPush.x * 100) / 100;
      h.z = Math.round(barrierPush.z * 100) / 100;
      if (isPointInsideFountain(h.x, h.z, h.team)) {
        h.hp = Math.min(
          h.maxHp,
          h.hp + h.maxHp * MOBA_MAP_CONFIG.bases.blue.fountain.healPerSecPct * dt
        );
        h.energy = Math.min(h.maxEnergy, h.energy + 30 * dt);
      }

      // Instant lethal enemy fountain defense laser
      const enemyTeam: 1 | 2 = h.team === 1 ? 2 : 1;
      if (isPointInsideFountain(h.x, h.z, enemyTeam)) {
        this.processHeroDeath(null, h, nowMs);
        continue;
      }

      if (h.recalling) {
        h.recallRemainingSec = Math.max(0, h.recallRemainingSec - dt);
        if (h.recallRemainingSec <= 0) {
          const ftn =
            h.team === 1
              ? MOBA_MAP_CONFIG.bases.blue.fountain
              : MOBA_MAP_CONFIG.bases.red.fountain;
          h.recalling = false;
          h.recallRemainingSec = 0;
          h.x = ftn.x;
          h.z = ftn.z;
          h.y = 0;
          h.bushId = null;
          h.inBush = false;
          this.pushEvent(
            {
              kind: 'recall_complete',
              team: h.team,
              actorUid: h.uid,
              actorName: h.username,
              x: h.x,
              z: h.z,
            },
            nowMs
          );
        }
      }
    }

    // Minion Waves
    if (this.elapsedSec >= this.nextWaveAtSec) {
      this.spawnWave();
      this.nextWaveAtSec += MOBA_MAP_CONFIG.minions.waveIntervalSec;
    }

    // Update Minions (obstacle steering + solid tower/wall collision + soft separation)
    const minionObstacles = this.getSolidObstacles();
    const mapHalfClamp = MOBA_MAP_CONFIG.halfSize - 2;
    const stepMinion = (m: InternalMinionState, dirX: number, dirZ: number, step: number) => {
      const preferSign: 1 | -1 = (m.id & 1) === 0 ? 1 : -1;
      const steered = steerAroundMobaObstacles(
        m.x,
        m.z,
        dirX,
        dirZ,
        MOBA_MINION_BODY_RADIUS,
        4.4,
        minionObstacles,
        preferSign
      );
      const res = resolveMobaCircleObstacles(
        m.x + steered.x * step,
        m.z + steered.z * step,
        0,
        MOBA_MINION_BODY_RADIUS,
        minionObstacles,
        mapHalfClamp
      );
      m.x = Math.round(res.x * 100) / 100;
      m.z = Math.round(res.z * 100) / 100;
    };

    for (let i = this.minions.length - 1; i >= 0; i--) {
      const m = this.minions[i];
      m.attackCooldown = Math.max(0, m.attackCooldown - dt);
      m.attacking = false;
      const mCc = tickCrowdControl(m.ccState, dt * 1000, nowMs);
      if (mCc.dispStepX !== 0 || mCc.dispStepZ !== 0) {
        const clampedDisp = moveWithMobaCollision(
          m.x,
          m.z,
          m.x + mCc.dispStepX,
          m.z + mCc.dispStepZ,
          m.y,
          MOBA_MINION_BODY_RADIUS,
          minionObstacles,
          mapHalfClamp
        );
        m.x = Math.round(clampedDisp.x * 100) / 100;
        m.z = Math.round(clampedDisp.z * 100) / 100;
      }
      m.y = mCc.airborneHeightM > 0 ? Math.round(mCc.airborneHeightM * 100) / 100 : 0;
      if (!mCc.canMove && !mCc.canCast) {
        continue;
      }
      const enemyTeam: 1 | 2 = m.team === 1 ? 2 : 1;

      // Priority: 1) nearest enemy minion <= 8m, 2) nearest vulnerable enemy tower <= 9m, 3) aggro enemy hero <= 7m
      let targetKind: 'minion' | 'tower' | 'hero' | null = null;
      let targetMinionIdx = -1;
      let targetTower: InternalTowerState | null = null;
      let targetHero: InternalHeroState | null = null;
      let bestDist = 999;

      for (let j = 0; j < this.minions.length; j++) {
        const other = this.minions[j];
        if (other.team === m.team) continue;
        const d = Math.hypot(other.x - m.x, other.z - m.z);
        if (d <= 8.5 && d < bestDist) {
          bestDist = d;
          targetKind = 'minion';
          targetMinionIdx = j;
        }
      }

      if (!targetKind) {
        for (let ti = 0; ti < this.towers.length; ti++) {
          const t = this.towers[ti];
          if (!t.alive || t.team !== enemyTeam || !isTowerVulnerable(t, this.towers)) continue;
          const d = Math.hypot(t.x - m.x, t.z - m.z);
          if (d <= 9.5 && d < bestDist) {
            bestDist = d;
            targetKind = 'tower';
            targetTower = t;
          }
        }
      }

      if (!targetKind) {
        for (let hi = 0; hi < this.heroes.length; hi++) {
          const h = this.heroes[hi];
          if (!h.alive || h.team !== enemyTeam || phased(h.fighterId,h.passive,nowMs)) continue;
          const d = Math.hypot(h.x - m.x, h.z - m.z);
          if (d <= 7.5 && nowMs - h.lastAttackedEnemyHeroAtMs <= 4_000 && d < bestDist) {
            bestDist = d;
            targetKind = 'hero';
            targetHero = h;
          }
        }
      }

      if (targetKind === 'minion' && targetMinionIdx >= 0) {
        const om = this.minions[targetMinionIdx];
        m.facingYaw = Math.atan2(om.x - m.x, om.z - m.z);
        if (bestDist <= m.range) {
          if (mCc.canCast && m.attackCooldown <= 0) {
            m.attackCooldown = 1.05;
            m.attacking = true;
            om.hp -= m.atk;
            if (om.hp <= 0) {
              const killerUid =
                om.lastDamagerUid && nowMs - om.lastDamagedAtMs <= 2_500
                  ? om.lastDamagerUid
                  : null;
              this.killMinion(targetMinionIdx, killerUid);
              if (targetMinionIdx < i) i -= 1;
            }
          }
        } else if (mCc.canMove) {
          const step = m.speed * mCc.moveSpeedMult * dt;
          stepMinion(m, om.x - m.x, om.z - m.z, step);
        }
        continue;
      }

      if (targetKind === 'tower' && targetTower) {
        m.facingYaw = Math.atan2(targetTower.x - m.x, targetTower.z - m.z);
        const towerAttackReach =
          m.range + getTowerCollisionRadius(targetTower.tier) + MOBA_MINION_BODY_RADIUS + 0.55;
        if (bestDist <= towerAttackReach) {
          if (mCc.canCast && m.attackCooldown <= 0) {
            m.attackCooldown = 1.1;
            m.attacking = true;
            const dmg = computeTowerEffectiveDamage(m.atk, targetTower, this.elapsedSec);
            targetTower.hp = Math.max(0, targetTower.hp - dmg);
            if (targetTower.hp <= 0) {
              this.destroyTower(targetTower, null, nowMs);
            }
          }
        } else if (mCc.canMove) {
          const step = m.speed * mCc.moveSpeedMult * dt;
          stepMinion(m, targetTower.x - m.x, targetTower.z - m.z, step);
        }
        continue;
      }

      if (targetKind === 'hero' && targetHero) {
        m.facingYaw = Math.atan2(targetHero.x - m.x, targetHero.z - m.z);
        if (bestDist <= m.range) {
          if (mCc.canCast && m.attackCooldown <= 0) {
            m.attackCooldown = 1.1;
            m.attacking = true;
            this.applyDamageToHero(targetHero, Math.round(m.atk * 0.75), null, nowMs, {
              isTrueDamage: true,
            });
          }
        } else if (mCc.canMove) {
          const step = m.speed * mCc.moveSpeedMult * dt;
          stepMinion(m, targetHero.x - m.x, targetHero.z - m.z, step);
        }
        continue;
      }

      // March along lane waypoints (advance if within reach OR already past waypoint along lane vector)
      if (!mCc.canMove) continue;
      const wps = getLaneWaypoints(m.team, m.lane);
      const wpIdx = Math.min(m.waypointIdx, wps.length - 1);
      const wp = wps[wpIdx];
      const nextWp = wpIdx < wps.length - 1 ? wps[wpIdx + 1] : null;
      const dx = wp.x - m.x;
      const dz = wp.z - m.z;
      const d = Math.hypot(dx, dz);
      const passedWaypoint =
        nextWp !== null &&
        d < 16 &&
        (nextWp.x - wp.x) * (m.x - wp.x) + (nextWp.z - wp.z) * (m.z - wp.z) > 0;
      if ((d < 5.2 || passedWaypoint) && m.waypointIdx < wps.length - 1) {
        m.waypointIdx += 1;
        const advWp = wps[m.waypointIdx];
        const adx = advWp.x - m.x;
        const adz = advWp.z - m.z;
        const ad = Math.hypot(adx, adz);
        if (ad > 0.1) {
          m.facingYaw = Math.atan2(adx, adz);
          const step = Math.min(ad, m.speed * mCc.moveSpeedMult * dt);
          stepMinion(m, adx, adz, step);
        }
      } else if (d > 0.1) {
        m.facingYaw = Math.atan2(dx, dz);
        const step = Math.min(d, m.speed * mCc.moveSpeedMult * dt);
        stepMinion(m, dx, dz, step);
      }
      const mBarrier = resolveEnemyLockedTowerBarriers(
        m.x,
        m.z,
        m.team,
        MOBA_MINION_BODY_RADIUS,
        this.towers,
        mapHalfClamp
      );
      m.x = Math.round(mBarrier.x * 100) / 100;
      m.z = Math.round(mBarrier.z * 100) / 100;
    }

    if (this.minions.length > 1) {
      const postMinionObstacles = this.getSolidObstacles();
      applyMobaCircleSeparation(this.minions, MOBA_MINION_BODY_RADIUS, 0.42);
      for (let i = 0; i < this.minions.length; i++) {
        const m = this.minions[i];
        const clamped = resolveMobaCircleObstacles(
          m.x,
          m.z,
          0,
          MOBA_MINION_BODY_RADIUS,
          postMinionObstacles,
          mapHalfClamp
        );
        m.x = Math.round(clamped.x * 100) / 100;
        m.z = Math.round(clamped.z * 100) / 100;
      }
    }

    // Update the towers
    for (let ti = 0; ti < this.towers.length; ti++) {
      const tower = this.towers[ti];
      if (!tower.alive) continue;
      tower.fireCooldown = Math.max(0, tower.fireCooldown - dt);
      const enemyTeam: 1 | 2 = tower.team === 1 ? 2 : 1;
      const rSq = tower.range * tower.range;

      // Priority:
      // 1) Enemy hero who attacked allied hero inside range recently (< 3.5s)
      // 2) Nearest enemy minion inside range
      // 3) Nearest enemy hero inside range
      let chosenHero: InternalHeroState | null = null;
      let chosenMinionIdx = -1;
      let minMinionDistSq = rSq + 1;

      for (let hi = 0; hi < this.heroes.length; hi++) {
        const h = this.heroes[hi];
        if (!h.alive || h.team !== enemyTeam || phased(h.fighterId,h.passive,nowMs)) continue;
        const dSq = (h.x - tower.x) ** 2 + (h.z - tower.z) ** 2;
        if (dSq <= rSq && nowMs - h.lastAttackedEnemyHeroAtMs <= 3_500) {
          chosenHero = h;
          break;
        }
      }

      if (!chosenHero) {
        for (let mi = 0; mi < this.minions.length; mi++) {
          const m = this.minions[mi];
          if (m.team !== enemyTeam) continue;
          const dSq = (m.x - tower.x) ** 2 + (m.z - tower.z) ** 2;
          if (dSq <= rSq && dSq < minMinionDistSq) {
            minMinionDistSq = dSq;
            chosenMinionIdx = mi;
          }
        }
      }

      if (!chosenHero && chosenMinionIdx < 0) {
        let bestHeroDistSq = rSq + 1;
        for (let hi = 0; hi < this.heroes.length; hi++) {
          const h = this.heroes[hi];
          if (!h.alive || h.team !== enemyTeam || phased(h.fighterId,h.passive,nowMs)) continue;
          const dSq = (h.x - tower.x) ** 2 + (h.z - tower.z) ** 2;
          // a tower cannot aim at somebody its team does not see
          if (dSq <= rSq && dSq < bestHeroDistSq && !(h.inBush && !this.isHeroVisibleToTeam(h.uid, tower.team, nowMs))) {
            bestHeroDistSq = dSq;
            chosenHero = h;
          }
        }
      }

      if (chosenMinionIdx >= 0 && !chosenHero) {
        const m = this.minions[chosenMinionIdx];
        tower.targetKind = 'minion';
        tower.targetId = String(m.id);
        tower.targetX = m.x;
        tower.targetZ = m.z;
        tower.consecutiveHeroId = null;
        tower.consecutiveHits = 0;
        if (tower.fireCooldown <= 0) {
          tower.fireCooldown = 1.05;
          m.hp -= Math.round(tower.baseDamage * 0.95);
          if (m.hp <= 0) {
            this.killMinion(chosenMinionIdx, null);
          }
        }
      } else if (chosenHero) {
        tower.targetKind = 'hero';
        tower.targetId = chosenHero.uid;
        tower.targetX = chosenHero.x;
        tower.targetZ = chosenHero.z;
        if (tower.consecutiveHeroId !== chosenHero.uid) {
          tower.consecutiveHeroId = chosenHero.uid;
          tower.consecutiveHits = 0;
        }
        if (tower.fireCooldown <= 0) {
          const bite = TOWER_BITE[towerClassOf(tower.tier)];
          tower.fireCooldown = bite.cooldown;
          tower.consecutiveHits += 1;
          const baseShot = computeTowerShotDamage(
            tower.baseDamage,
            tower.consecutiveHits,
            tower.tier
          );
          const diveRamp = 1 + Math.max(0, tower.consecutiveHits - 1) * 0.45;
          const noMinionPenalty = this.hasAttackingMinionInRange(tower) ? 1.0 : 1.45;
          const distToTower = Math.hypot(chosenHero.x - tower.x, chosenHero.z - tower.z);
          const depthRatio = Math.max(0, Math.min(1, 1 - distToTower / Math.max(1, tower.range)));
          const depthMult = 1 + depthRatio * 1.0; // up to 2.0x damage when standing right at the tower base
          const finalShot = Math.round(
            baseShot * diveRamp * noMinionPenalty * depthMult * bite.depth
          );
          chosenHero.towerSlowUntilMs = nowMs + 1200;
          this.applyDamageToHero(chosenHero, finalShot, null, nowMs, {
            isTrueDamage: true,
          });
        }
      } else {
        tower.targetKind = 'none';
        tower.targetId = null;
        tower.targetX = null;
        tower.targetZ = null;
        tower.consecutiveHeroId = null;
        tower.consecutiveHits = 0;
      }
    }

    // Update Jungle Monsters & River Epics (with 18m leash + solid wall/tower avoidance)
    const leash = MOBA_MAP_CONFIG.jungle.leashRadius;
    const monObstacles = this.getSolidObstacles();
    const monHalfClamp = MOBA_MAP_CONFIG.halfSize - 2;
    for (let mi = 0; mi < this.monsters.length; mi++) {
      const mon = this.monsters[mi];
      if (mon.gone) continue;
      if (!mon.alive) {
        mon.respawnSec = Math.max(0, mon.respawnSec - dt);
        if (mon.respawnSec <= 0) {
          mon.alive = true;
          this.toughenCamp(mon);
          mon.hp = mon.maxHp;
          mon.x = mon.homeX;
          mon.y = 0;
          mon.z = mon.homeZ;
          mon.inCombat = false;
          mon.aggroUid = null;
          mon.recentAttackers?.clear();
          mon.attackAnimTimer = 0;
          resetCrowdControlRuntimeState(mon.ccState);
        }
        continue;
      }

      const monRadius = getMobaMonsterCollisionRadius(mon.kind);
      const monCc = tickCrowdControl(mon.ccState, dt * 1000, nowMs);
      mon.lastCcMods = monCc;
      if (monCc.dispStepX !== 0 || monCc.dispStepZ !== 0) {
        // Keep monster obstacle sweep grounded (y = 0) so knockbacks slam buffs into their
        // curved retaining wall instead of popping over the wall!
        const clampedDisp = moveWithMobaCollision(
          mon.x,
          mon.z,
          mon.x + monCc.dispStepX,
          mon.z + monCc.dispStepZ,
          0,
          monRadius,
          monObstacles,
          monHalfClamp
        );
        mon.x = Math.round(clampedDisp.x * 100) / 100;
        mon.z = Math.round(clampedDisp.z * 100) / 100;
      }
      mon.y = monCc.airborneHeightM > 0 ? Math.round(monCc.airborneHeightM * 100) / 100 : 0;

      mon.attackCooldown = Math.max(0, mon.attackCooldown - dt);
      mon.attackAnimTimer = Math.max(0, mon.attackAnimTimer - dt);
      const distFromHome = Math.hypot(mon.x - mon.homeX, mon.z - mon.homeZ);
      // Higher-ranked bosses punish exposed attackers, without increasing damage or leash.
      if(this.epicAwareness && mon.inCombat && mon.recentAttackers && nowMs >= (mon.reconsiderAt??0)){
        mon.reconsiderAt=nowMs+2600-1900*this.epicAwareness;
        let best=Infinity;
        for(const [uid,at] of mon.recentAttackers){
          const h=this.getHero(uid);
          if(!h || !h.alive || nowMs-at>4500){mon.recentAttackers.delete(uid);continue;}
          if(phased(h.fighterId,h.passive,nowMs) || Math.hypot(h.x-mon.homeX,h.z-mon.homeZ)>leash+4)continue;
          const score=Math.hypot(h.x-mon.x,h.z-mon.z)+h.hp/h.maxHp*7*this.epicAwareness-
            (mon.aggroUid===uid?1.5:0);
          if(score<best){best=score;mon.aggroUid=uid;}
        }
      }
      let targetHero = mon.aggroUid ? this.getHero(mon.aggroUid) : undefined;
      const lost = (h: InternalHeroState | undefined) =>
        !h || !h.alive || Math.hypot(h.x - mon.homeX, h.z - mon.homeZ) > leash + 4;
      if (mon.inCombat && distFromHome <= leash && lost(targetHero)) {
        const next = this.nextBossTarget(mon, leash + 4, nowMs);
        if (next) {
          targetHero = next;
          mon.aggroUid = next.uid;
        }
      }
      if (mon.inCombat && (distFromHome > leash || lost(targetHero))) {
        // Drop aggro and walk home with smooth gradual regen instead of unfair instant 100% wipe
        mon.inCombat = false;
        mon.aggroUid = null;
        mon.recentAttackers?.clear();
        mon.attackAnimTimer = 0;
        mon.blows = 0;
        mon.y = 0;
        resetCrowdControlRuntimeState(mon.ccState);
      }

      if (mon.move) {
        // Stunning a camp or throwing it up breaks off its attack.
        if (!mon.inCombat || (mon.move.spec.camp && !mon.move.landed && !monCc.canCast)) {
          this.callOffBossMove(mon, nowMs);
        } else {
          if (!mon.move.landed && nowMs >= mon.move.hitAtMs) this.landBossMove(mon, nowMs);
          // Rooted to the spot from the warning until it has recovered from the blow.
          if (nowMs < mon.move.endAtMs) continue;
          const threw = mon.move.spec.thrower || mon.move.spec.camp;
          mon.move = null;
          mon.nextMoveAtMs = threw ? Math.max(mon.nextMoveAtMs ?? 0, nowMs + BOSS_THROW_REST_MS) : nowMs + bossMoveRestMs(mon.evolved10Min);
          mon.attackCooldown = Math.max(mon.attackCooldown, 0.3);
        }
      }

      if (!mon.inCombat) {
        if (mon.hp < mon.maxHp) {
          const regenRate = distFromHome <= 0.45 ? 0.35 : 0.16;
          mon.hp = Math.min(mon.maxHp, Math.round(mon.hp + mon.maxHp * regenRate * dt));
        }
        if (distFromHome > 0.25 && monCc.canMove) {
          const step = Math.min(distFromHome, 9 * monCc.moveSpeedMult * dt);
          const steered = steerAroundMobaObstacles(
            mon.x,
            mon.z,
            mon.homeX - mon.x,
            mon.homeZ - mon.z,
            monRadius,
            4.5,
            monObstacles
          );
          const resolved = resolveMobaCircleObstacles(
            mon.x + steered.x * step,
            mon.z + steered.z * step,
            0,
            monRadius,
            monObstacles,
            monHalfClamp
          );
          mon.x = Math.round(resolved.x * 100) / 100;
          mon.z = Math.round(resolved.z * 100) / 100;
          mon.facingYaw = Math.atan2(mon.homeX - mon.x, mon.homeZ - mon.z);
        }
        continue;
      }

      if (targetHero && targetHero.alive && !phased(targetHero.fighterId,targetHero.passive,nowMs)) {
        if (monCc.canCast && this.startBossMove(mon, targetHero, nowMs)) continue;
        const dx = targetHero.x - mon.x;
        const dz = targetHero.z - mon.z;
        const d = Math.hypot(dx, dz);
        mon.facingYaw = Math.atan2(dx, dz);
        const strikeRange = monRadius + MOBA_HERO_BODY_RADIUS + 1.55;
        if (d > strikeRange) {
          if (monCc.canMove) {
            const step = Math.min(d, 7.5 * monCc.moveSpeedMult * dt);
            const steered = steerAroundMobaObstacles(
              mon.x,
              mon.z,
              dx,
              dz,
              monRadius,
              4.5,
              monObstacles
            );
            const resolved = resolveMobaCircleObstacles(
              mon.x + steered.x * step,
              mon.z + steered.z * step,
              0,
              monRadius,
              monObstacles,
              monHalfClamp
            );
            mon.x = Math.round(resolved.x * 100) / 100;
            mon.z = Math.round(resolved.z * 100) / 100;
          }
        } else if (monCc.canCast && mon.attackCooldown <= 0) {
          mon.attackCooldown = 1.25;
          mon.attackAnimTimer = 0.62;
          mon.attackSeq += 1;
          mon.blows = (mon.blows ?? 0) + 1;
          this.applyDamageToHero(targetHero, mon.atk, null, nowMs, {
            isTrueDamage: true,
          });
          if (!targetHero.alive) {
            mon.inCombat = false;
            mon.aggroUid = null;
            mon.attackAnimTimer = 0;
          }
        }
      }
    }

    // Dynamic solid body pushout: Heroes <-> Heroes <-> Monsters <-> Minions + final static obstacle clamp
    const dynamicBodies: Array<{
      ref: { x: number; z: number; y?: number };
      x: number;
      z: number;
      radius: number;
      mass: number;
    }> = [];
    for (let hi = 0; hi < this.heroes.length; hi++) {
      const h = this.heroes[hi];
      // A hero rushing in with an R must not shove the one it is aimed at out of the blow.
      if (!h.alive || (h.ultimate && h.ultimate.cast.spec.motion !== 'cast')) continue;
      dynamicBodies.push({ ref: h, x: h.x, z: h.z, radius: MOBA_HERO_BODY_RADIUS, mass: 1.4 });
    }
    for (let mi = 0; mi < this.monsters.length; mi++) {
      const mon = this.monsters[mi];
      if (!mon.alive) continue;
      const r = getMobaMonsterCollisionRadius(mon.kind);
      dynamicBodies.push({
        ref: mon,
        x: mon.x,
        z: mon.z,
        radius: r,
        mass: mon.kind === 'kraken' || mon.kind === 'sea_king' ? 6.0 : 2.6,
      });
    }
    for (let mni = 0; mni < this.minions.length; mni++) {
      const mn = this.minions[mni];
      dynamicBodies.push({ ref: mn, x: mn.x, z: mn.z, radius: MOBA_MINION_BODY_RADIUS, mass: 0.7 });
    }
    if (dynamicBodies.length > 1) {
      resolveMobaDynamicBodies(dynamicBodies, monHalfClamp);
      for (let bi = 0; bi < dynamicBodies.length; bi++) {
        const db = dynamicBodies[bi];
        const clamped = resolveMobaCircleObstacles(
          db.x,
          db.z,
          db.ref.y ?? 0,
          db.radius,
          monObstacles,
          monHalfClamp
        );
        db.ref.x = Math.round(clamped.x * 100) / 100;
        db.ref.z = Math.round(clamped.z * 100) / 100;
      }
    }

    // Reactive Anime Brush System tick (20Hz stealth, Chain-Stealth, Mirage, Awakening Pulse, Elements)
    const bushTick = this.bushSystem.update(
      dt,
      nowMs,
      this.heroes.map((h) => ({
        uid: h.uid,
        team: h.team,
        fighterId: h.fighterId,
        x: h.x,
        y: h.y,
        z: h.z,
        facingYaw: h.facingYaw,
        alive: h.alive,
        state: h.state,
        awakenPct: h.awaken,
        inCombat: h.lastHeroCombatAtMs > 0 && nowMs - h.lastHeroCombatAtMs < 4_500,
      }))
    );
    for (let i = 0; i < this.heroes.length; i++) {
      const h = this.heroes[i];
      h.bushId = this.bushSystem.getActorBushId(h.uid);
      h.inBush = Boolean(h.bushId);
      const gain = bushTick.awakenGainByUid.get(h.uid);
      if (gain && gain > 0 && h.alive) {
        this.addAwaken(h, gain);
      }
    }
  }

  private collectVisionSources(viewerTeam: 1 | 2): VisionCircleSource[] {
    const sources: VisionCircleSource[] = [];
    for (let i = 0; i < this.heroes.length; i++) {
      const h = this.heroes[i];
      if (h.team === viewerTeam && h.alive) {
        sources.push({
          team: viewerTeam,
          x: h.x,
          z: h.z,
          radius: h.inBush && this.bushSystem.isAmbushEdgeReady(h.uid) ? MOBA_MAP_CONFIG.visionRadii.lurk : MOBA_MAP_CONFIG.visionRadii.hero,
          bushId: h.bushId,
          canProximityRevealBush: true,
        });
      }
    }
    for (let i = 0; i < this.minions.length; i++) {
      const m = this.minions[i];
      if (m.team === viewerTeam) {
        sources.push({
          team: viewerTeam,
          x: m.x,
          z: m.z,
          radius: MOBA_MAP_CONFIG.visionRadii.minion,
          canProximityRevealBush: false,
        });
      }
    }
    for (let i = 0; i < this.towers.length; i++) {
      const t = this.towers[i];
      if (t.team === viewerTeam && t.alive) {
        sources.push({
          team: viewerTeam,
          x: t.x,
          z: t.z,
          radius: MOBA_MAP_CONFIG.visionRadii.tower,
          canProximityRevealBush: false,
        });
      }
    }
    const ftn =
      viewerTeam === 1
        ? MOBA_MAP_CONFIG.bases.blue.fountain
        : MOBA_MAP_CONFIG.bases.red.fountain;
    sources.push({
      team: viewerTeam,
      x: ftn.x,
      z: ftn.z,
      radius: MOBA_MAP_CONFIG.visionRadii.fountain,
      canProximityRevealBush: false,
    });
    return sources;
  }

  /** A hero the viewer team just damaged (or killed) must stay on that team's screen: no vanishing mid-fight or mid-kill. */
  private wasRecentlyHitByTeam(h: { team: 0 | 1 | 2; lastHitByTeamAtMs: [number, number, number] }, viewerTeam: 1 | 2, nowMs: number): boolean {
    if (h.team === viewerTeam) return false;
    const t = h.lastHitByTeamAtMs[viewerTeam];
    return t > 0 && nowMs - t <= 2_500;
  }

  public isHeroVisibleToTeam(
    senderUid: string,
    viewerTeam: 1 | 2,
    nowMs = Date.now()
  ): boolean {
    const h = this.getHero(senderUid);
    if (!h) return false;
    if (h.team === viewerTeam) return true;
    if (this.wasRecentlyHitByTeam(h, viewerTeam, nowMs)) return true;
    const sources = this.collectVisionSources(viewerTeam);
    return this.bushSystem.isActorVisibleToTeam(h, viewerTeam, sources, nowMs);
  }

  public buildTeamSnapshot(
    viewerTeam: 1 | 2,
    fullSync = true,
    nowMs = Date.now()
  ): Extract<ServerWsPacket, { type: 'moba_snapshot' }> {
    const sources = this.collectVisionSources(viewerTeam);
    const enemyTeam: 1 | 2 = viewerTeam === 1 ? 2 : 1;
    const enemySources = this.collectVisionSources(enemyTeam);

    const visibleHeroes: MobaHeroNetState[] = [];
    for (let i = 0; i < this.heroes.length; i++) {
      const h = this.heroes[i];
      const visible =
        this.wasRecentlyHitByTeam(h, viewerTeam, nowMs) ||
        this.bushSystem.isActorVisibleToTeam(h, viewerTeam, sources, nowMs);
      if (h.team !== viewerTeam && !visible) {
        // Anti-maphack: omit hidden enemy coordinates completely; send metadata-only stub so KDA/respawn still show on Tab scoreboard!
        visibleHeroes.push({
          uid: h.uid,
          slot: h.slot,
          team: h.team,
          username: h.username,
          fighterId: h.fighterId,
          skinId: h.skinId,
          x: 9999,
          y: 0,
          z: 9999,
          facingYaw: 0,
          hp: h.hp,
          maxHp: h.maxHp,
          energy: h.energy,
          maxEnergy: h.maxEnergy,
          level: h.level,
          xp: h.xp,
          xpToNext: h.xpToNext,
          gold: h.gold,
          farmGold: h.farmGold,
          kills: h.kills,
          deaths: h.deaths,
          assists: h.assists,
          cs: h.cs,
          towerDamage: h.towerDamage,
          heroDamage: h.heroDamage,
          alive: h.alive,
          respawnSec: Math.round(h.respawnSec * 10) / 10,
          inBush: true,
          bushId: null,
          recalling: false,
          recallRemainingSec: 0,
          disconnected: h.disconnected,
          abandoned: h.abandoned,
          items: [...h.items],
          buffs: h.buffs.map((b) => ({
            id: b.id,
            remainingSec: Math.round(b.remainingSec),
          })),
          state: 'idle',
          formIndex: h.formIndex,
          subMode: h.subMode,
          visibleToViewer: false,
          ultimateAim: null,
          rage: Math.round(h.rage),
          maxRage: h.maxRage,
          shieldHp: Math.round(h.shieldHp),
          summonerSpellId: h.summonerSpellId,
          summonerCooldownSec: Math.round(h.summonerCooldownSec * 10) / 10,
          summonerMaxCooldownSec: h.summonerMaxCooldownSec,
        });
        continue;
      }

      const combat = this.getHeroCombatStats(h.uid)!;
      visibleHeroes.push({
        walkSpeed: Math.round(RIFT_WALK_SPEED * (1 + combat.speedPct / 100) * this.formBonusOf(h).moveSpeedMult *
          (isPointInRiver(h.x, h.z) && h.sprintBuffSec <= 0 ? 1 - MOBA_MAP_CONFIG.riverSlowPct : 1) *
          (nowMs < h.towerSlowUntilMs ? 0.65 : 1) * 1000) / 1000,
        hastePct: combat.cdrPct,
        // 0.1 s steps (rounded up, so 0 still means ready): a raw float changed every tick and was
        // about a fifth of each 5v5 delta packet.
        ultimateCooldownSec: Math.max(0, Math.ceil(((h.ultimateReadyAt ?? 0) - nowMs) / 100 - 1e-6) / 10),
        basicSpeedPct: combat.attackSpeedPct,
        uid: h.uid,
        slot: h.slot,
        team: h.team,
        username: h.username,
        fighterId: h.fighterId,
        skinId: h.skinId,
        x: h.x,
        y: h.y,
        z: h.z,
        facingYaw: Math.round(h.facingYaw * 100) / 100,
        hp: h.hp,
        maxHp: h.maxHp,
        energy: h.energy,
        maxEnergy: h.maxEnergy,
        level: h.level,
        xp: h.xp,
        xpToNext: h.xpToNext,
        gold: h.gold,
        awaken: Math.floor(h.awaken),
        farmGold: h.farmGold,
        awakenUnlockTier: h.awakenUnlockTier,
        unlockedFormTier: getMobaUnlockedFormTier(h.fighterId, h.level, h.awakenUnlockTier),
        kills: h.kills,
        deaths: h.deaths,
        assists: h.assists,
        cs: h.cs,
        towerDamage: h.towerDamage,
        heroDamage: h.heroDamage,
        alive: h.alive,
        respawnSec: Math.round(h.respawnSec * 10) / 10,
        inBush: h.inBush,
        revealedInBush:
          h.team === viewerTeam && h.alive && h.inBush
            ? this.wasRecentlyHitByTeam(h, enemyTeam, nowMs) ||
              this.bushSystem.isActorVisibleToTeam(h, enemyTeam, enemySources, nowMs)
            : false,
        ambushEdgeReady:
          h.team === viewerTeam ? this.bushSystem.isAmbushEdgeReady(h.uid) : undefined,
        bushId: h.bushId,
        recalling: h.recalling,
        recallRemainingSec: Math.round(h.recallRemainingSec * 10) / 10,
        disconnected: h.disconnected,
        abandoned: h.abandoned,
        items: [...h.items],
        buffs: h.buffs.map((b) => ({
          id: b.id,
          remainingSec: Math.round(b.remainingSec),
        })),
        state: h.state,
        formIndex: h.formIndex,
        subMode: h.subMode,
        visibleToViewer: true,
        areaAim: h.areaCast?.kind === 'rain' ? { x: h.areaCast.x, z: h.areaCast.z }
          : h.areaCast?.kind === 'breath' ? { x: h.x + Math.sin(h.areaCast.yaw) * h.areaCast.shape.length,
            z: h.z + Math.cos(h.areaCast.yaw) * h.areaCast.shape.length } : undefined,
        passive:passiveView(h.fighterId,h.passive,nowMs),
        trait:traitView(h.fighterId,h.trait,nowMs),
        follow:followView(h.follow,nowMs),
        jungleStacks: h.jungleStacks || undefined,
        step:stepView(h.step,nowMs),
        ultimateAim: h.ultimate ? { ...h.ultimate.cast.target, fromX:h.ultimate.cast.origin.x,
          fromZ:h.ultimate.cast.origin.z, started:h.ultimate.start, elapsed:h.ultimate.elapsed,
          ...(h.ultimate.cast.stage ? {stage:h.ultimate.cast.stage} : {}),
          ...(h.ultimate.cast.also?.length ? {also:h.ultimate.cast.also.map(q=>({x:Math.round(q.x*100)/100,z:Math.round(q.z*100)/100}))} : {}),
          ...(h.ultimate.hold!==undefined ? {hold:Math.round(chargePower(nowMs-h.ultimate.hold)*100)} : {}),
          ...(ultimatePlan(h.fighterId,h.formIndex,h.subMode==='snakeman').kind==='charge' && !h.ultimate.cast.stage && h.ultimate.hold===undefined
            ? {power:this.chargeOf(h)} : {}) } : null,
        rage: Math.round(h.rage),
        maxRage: h.maxRage,
        ...(h.team === viewerTeam && nowMs < (h.unionCall?.until ?? 0) ? { unionCall: h.unionCall!.until - nowMs } : {}),
        ...(h.team === viewerTeam && this.pacts[h.team]?.who.includes(h.uid) ? { unionPact: { ms: Math.max(0, this.pacts[h.team]!.until - nowMs), chooser: this.pacts[h.team]!.chooser === h.uid } } : {}),
        ...(h.team === viewerTeam && this.unionReadyAt[h.team] > nowMs ? { unionWait: Math.ceil(this.unionWait(h.team, nowMs)) } : {}),
        shieldHp: Math.round(h.shieldHp),
        summonerSpellId: h.summonerSpellId,
        summonerCooldownSec: Math.round(h.summonerCooldownSec * 10) / 10,
        summonerMaxCooldownSec: h.summonerMaxCooldownSec,
        cc: toCompactCcNetList(h.ccState),
      });
    }

    const towersNet: MobaTowerNetState[] = this.towers.map((t) => ({
      id: t.id,
      team: t.team,
      lane: t.lane,
      tier: t.tier,
      x: t.x,
      z: t.z,
      hp: t.hp,
      maxHp: t.maxHp,
      alive: t.alive,
      vulnerable: isTowerVulnerable(t, this.towers),
      range: t.range,
      targetKind: t.targetKind,
      targetId: t.targetId,
      targetX: t.targetX,
      targetZ: t.targetZ,
      consecutiveHits: t.consecutiveHits,
      earlyArmorActive:
        this.elapsedSec < MOBA_MAP_CONFIG.towers.outer.earlyArmorDurationSec,
      hasAttackingMinionInRange: this.hasAttackingMinionInRange(t),
    }));

    const visibleMinions: MobaMinionNetState[] = [];
    for (let i = 0; i < this.minions.length; i++) {
      const m = this.minions[i];
      if (
        m.team !== viewerTeam &&
        !isPointVisibleToTeam(m.team, m.x, m.z, null, 0, viewerTeam, sources, nowMs)
      ) {
        continue;
      }
      const minCc = toCompactCcNetList(m.ccState);
      visibleMinions.push({
        id: m.id,
        team: m.team,
        lane: m.lane,
        kind: m.kind,
        x: m.x,
        z: m.z,
        facingYaw: Math.round(m.facingYaw * 100) / 100,
        hp: m.hp,
        maxHp: m.maxHp,
        // the pulse outlives one tick, so no blow is lost between two snapshots
        attacking: m.attackCooldown > 0.9,
        ...(m.legion ? { kr: 1 as const } : {}),
        ...(m.y > 0.02 ? { y: m.y } : {}),
        ...(minCc ? { cc: minCc } : {}),
      });
    }

    const visibleMonsters: MobaMonsterNetState[] = this.monsters.map((mon) => {
      const visible =
        mon.teamSide === viewerTeam ||
        isPointVisibleToTeam(
          mon.teamSide,
          mon.homeX,
          mon.homeZ,
          null,
          0,
          viewerTeam,
          sources,
          nowMs
        );
      const monCc = visible && mon.alive ? toCompactCcNetList(mon.ccState) : undefined;
      return {
        id: mon.id,
        kind: mon.kind,
        teamSide: mon.teamSide,
        x: visible ? mon.x : mon.homeX,
        z: visible ? mon.z : mon.homeZ,
        homeX: mon.homeX,
        homeZ: mon.homeZ,
        facingYaw: visible ? Math.round(mon.facingYaw * 100) / 100 : 0,
        hp: visible ? mon.hp : mon.maxHp,
        maxHp: mon.maxHp,
        alive: mon.alive,
        respawnSec: mon.alive ? 0 : Math.max(0, Math.ceil(mon.respawnSec)),
        inCombat: visible ? mon.inCombat : false,
        attacking: visible ? mon.attackAnimTimer > 0 : false,
        attackSeq: visible ? mon.attackSeq : 0,
        evolved10Min: mon.evolved10Min,
        lv: mon.level,
        ...(mon.stage > 1 ? { st: mon.stage as 2 | 3 } : {}),
        ...(mon.gone ? { gone: 1 as const } : {}),
        ...(visible && mon.move?.spec.camp && !mon.move.landed
          ? { mv: [mon.move.spec.id, Math.max(0, Math.round(mon.move.hitAtMs - nowMs))] as [BossMoveId, number] }
          : {}),
        ...(visible && mon.y > 0.02 ? { y: mon.y } : {}),
        ...(monCc ? { cc: monCc } : {}),
      };
    });

    const removed =
      this.removedMinionIdsSinceLastSnap.length > 0
        ? [...this.removedMinionIdsSinceLastSnap]
        : undefined;

    const bushEvents = this.bushSystem.drainEventsForTeam(viewerTeam);
    const mirages = this.bushSystem.getActiveMirages().filter((m) =>
      m.team === viewerTeam
        ? true
        : isPointVisibleToTeam(m.team, m.x, m.z, null, 0, viewerTeam, sources, nowMs)
    );

    return {
      type: 'moba_snapshot',
      roomCode: this.roomCode,
      serverTick: this.serverTick,
      serverTimeMs: Math.round(nowMs),
      elapsedSec: Math.round(this.elapsedSec * 10) / 10,
      fullSync,
      team1Kills: this.team1Kills,
      team2Kills: this.team2Kills,
      heroes: visibleHeroes,
      towers: towersNet,
      minions: visibleMinions,
      ...(removed ? { removedMinionIds: removed } : {}),
      monsters: visibleMonsters,
      bushes: this.bushSystem.getSerializedStates(),
      ...(bushEvents.length > 0 ? { bushEvents } : {}),
      ...(mirages.length > 0 ? { mirages } : {}),
      surrender: this.surrenderByTeam[viewerTeam],
    };
  }

  public clearRemovedMinionBuffer(): void {
    this.removedMinionIdsSinceLastSnap.length = 0;
    this.bushSystem.clearPendingEvents();
  }
}
