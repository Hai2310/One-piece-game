import type { FighterId, BaseRigArchetype } from '../../shared/economyCatalog';
import type { CrowdControlKind } from '../../shared/crowdControl';
import type { MobaMapThemeId } from '../../shared/combatConstants';
import type {
  OnlineQueueMode,
  MatchSlot,
  BossRaidNetState,
  TreasureRushNetState,
  RelayBattleNetState,
  MobaHeroNetState,
  MobaTowerNetState,
  MobaMinionNetState,
  MobaMonsterNetState,
  MobaSurrenderVoteState,
  MobaPingType,
  MobaEventNetPayload,
} from '../../shared/protocol';

/**
 * All 42 Playable One Piece Fighters (including Full 9-Member Pre-TS Straw Hats,
 * Post-TS Era Heroes, Smoker, Rayleigh, Enel, Katakuri, Fujitora, Magellan, Sengoku, Ace, and Blackbeard).
 */
export type CharacterId = FighterId;
export type { BaseRigArchetype };
export type GamePhase = 'title' | 'playing' | 'paused' | 'gameover';
export type GameMode = '1p_ai' | '2p_local' | 'training';
export type AIDifficulty = 'rookie' | 'warlord' | 'yonko';
export type Gear4SubMode = 'boundman' | 'snakeman';
export type WeatherId = 'sunset' | 'storm' | 'moonlight';
export type StageId =
  | 'grandline'
  | 'onigashima'
  | 'marineford'
  | 'shibuya_neo'
  | 'dressrosa'
  | 'enies_lobby'
  | 'egghead_island'
  | 'elbaf_yggdrasil'
  | 'skypiea_shandora'
  | 'impel_down'
  | 'whole_cake_mirror';
export type TeamFormat = '1v1' | '3v3';
export type AwakenReadyTier = 'none' | 'half' | 'max';
export type GraphicsQuality = 'low' | 'medium' | 'high' | 'ultra';
export type TrainingDummyMode =
  | 'stand'
  | 'guard_all'
  | 'auto_parry'
  | 'jump'
  | 'cpu_spar';

export type SkillSlot =
  | 'U_neutral'
  | 'W_U'
  | 'S_U'
  | 'I_neutral'
  | 'W_I'
  | 'S_I'
  | 'O_ult';

export type ConditionalSkillId = 'Y_awakened' | 'P_desperation' | 'F_finisher';

export type SkillTier =
  | 'normal'
  | 'ex'
  | 'super'
  | 'awakened_super'
  | 'ultimate'
  | 'desperation'
  | 'combo_finisher';

export interface SkillSpec {
  name: string;
  damage: number;
  range?: number;
  cd?: number;
  cost?: number;
  rageCost?: number;
  tier?: SkillTier;
  hits?: number;
  knockback?: number;
  aoeRadius?: number;
  burn?: boolean;
  guardBreak?: boolean;
  lightning?: boolean;
  homing?: boolean;
  hakiLightning?: boolean;
  spin?: boolean;
  reflectsProjectiles?: boolean;
  type: string;
}

export interface FormSpec {
  tier: number;
  id: string;
  name: string;
  hotkey: string;
  iconAsset?: string;
  hakiCost: number;
  drainPerSec: number;
  subModes?: Gear4SubMode[];
  multipliers: {
    damage: number;
    speed: number;
    armor: number;
    scale: number;
    giantLimbScale?: number;
  };
  visual?: Record<string, unknown>;
  skills: Record<SkillSlot, SkillSpec>;
  subModeSkills?: Partial<Record<Gear4SubMode, Record<SkillSlot, SkillSpec>>>;
  conditionalSkills?: Record<ConditionalSkillId, SkillSpec>;
}

export interface CharacterSpec {
  id: CharacterId;
  name: string;
  title: string;
  bounty: number;
  posterAsset: string;
  baseStats: {
    hp: number;
    stamina: number;
    speed: number;
    jump: number;
    weight: number;
  };
  devilFruitWeakness: boolean;
  forms: FormSpec[];
}

export interface CharactersData {
  version: string;
  gameTitle: string;
  characters: CharacterSpec[];
}

export interface ComboEntry {
  sequence: string;
  name: string;
  effect: string;
}

export interface CombosData {
  inputBufferMs: number;
  perfectGuardWindowMs: number;
  hakiClashWindowMs: number;
  hitstopFrames: {
    light: number;
    heavy: number;
    skill: number;
    ultimate: number;
  };
  controls: {
    P1: Record<string, string | string[]>;
    P2: Record<string, string | string[]>;
  };
  comboTree: ComboEntry[];
}

export type FighterState =
  | 'idle'
  | 'move'
  | 'jump'
  | 'dash'
  | 'guard'
  | 'perfect_guard'
  | 'charge_heavy'
  | 'attack'
  | 'skill'
  | 'ultimate'
  | 'transform'
  | 'hitstun'
  | 'launched'
  | 'knockdown'
  | 'ringout'
  | 'ko';

export interface FloatingTextEvent {
  id: number;
  text: string;
  subtext?: string;
  screenX: number;
  screenY: number;
  color: string;
  scale: number;
  createdAt: number;
}

export interface InputHistoryEntry {
  id: number;
  keys: string;
  label: string;
  time: number;
}

export interface HakiClashState {
  active: boolean;
  timeLeft: number;
  maxTime: number;
  p1Score: number;
  p2Score: number;
  balance: number; // -1 (P2 winning) to +1 (P1 winning)
}

export interface CinematicCutInState {
  impactSec?: number;
  castSequence?: number;
  aimed?: boolean;
  /** A joint ultimate: it has a film of its own. */
  union?: boolean;
  active: boolean;
  casterSlot: 1 | 2;
  characterId: CharacterId;
  formIndex: number;
  subMode: Gear4SubMode;
  casterName: string;
  skillName: string;
  subtitle: string;
  accent: string;
  isGear5: boolean;
  elapsed: number;
  duration: number;
  tripleUnionMembers?: Array<{
    characterId: CharacterId;
    formIndex: number;
    name: string;
    accent: string;
    moveLabel?: string;
    imageUrl?: string;
  }>;
}

export interface BenchMemberHudState {
  benchOrder: 1 | 2;
  characterId: CharacterId;
  name: string;
  formIndex: number;
  formName: string;
  isGear5: boolean;
  assistActive: boolean;
  rage: number;
  maxRage: number;
  hp?: number;
  maxHp?: number;
}

export interface CustomSkillHudEntry {
  skillId: string;
  keyCode: string;
  name: string;
  cooldown: number;
  maxCooldown: number;
  rageCost: number;
  accentHex: string;
  rarity: 'RARE' | 'EPIC' | 'LEGENDARY' | 'MYTHIC';
}

export interface FighterHudState {
  passive?:import('../../shared/ultimatePassives').PassiveView|null;
  /** What the R button does next, and how long an R has been held back (milliseconds). */
  step?:import('../../shared/ultimateSteps').StepView|null;
  hold?:number;
  /** Armed Q/E follow-up: band, charges left, seconds left. */
  followUp?: { band: 'Q' | 'E' | 'R'; charges: number; sec: number } | null;
  /** Strikes on pressing Q or E again: charges and seconds left, or the wait until a cast brings them back. */
  recasts?: Partial<Record<'Q' | 'E', { step: number; charges: number; sec: number; of: number; wait: number }>> | null;
  mixedTier?: number;
  skillChain?: {label: string; queued: string; nextQ?: SkillSlot; nextE?: SkillSlot};
  slot: 1 | 2;
  characterId: CharacterId;
  name: string;
  title: string;
  bounty: number;
  hp: number;
  trailHp: number;
  maxHp: number;
  formHpBonusPct?: number;
  stamina: number;
  maxStamina: number;
  /** Legacy 0-100 percentage alias kept synced with rage/3 for transformations */
  haki: number;
  maxHaki: number;
  /** 3-Bar Rage Gauge: 0 to 300 (3 bars x 100) */
  rage: number;
  maxRage: number;
  rageBars: number;
  isAwakened: boolean;
  desperationReady: boolean;
  desperationUsed: boolean;
  comboFinisherReady: boolean;
  formIndex: number;
  formName: string;
  formId: string;
  subMode: Gear4SubMode;
  state: FighterState;
  comboCount: number;
  comboDamage: number;
  lastMoveLabel: string;
  roundsWon: number;
  cooldowns: Record<SkillSlot, number>;
  maxCooldowns: Record<SkillSlot, number>;
  isBlocking: boolean;
  isBurning: boolean;
  isWet: boolean;
  peakFormName: string;
  totalDamageDealt: number;
  maxCombo: number;
  bench?: BenchMemberHudState[];
  switchCooldown?: number;
  maxSwitchCooldown?: number;
  assistCooldown?: number;
  maxAssistCooldown?: number;
  canHighSpeedChase?: boolean;
  awakenReady?: AwakenReadyTier;
  skillEnergy?: number;
  maxSkillEnergy?: number;
  equippedSkinId?: string;
  equippedSkinModelPath?: string;
  critRatePct?: number;
  critPassiveName?: string;
  equippedRuneCount?: number;
  customSkills?: CustomSkillHudEntry[];
  equippedComboTechs?: string[];
  /** Skill scrolls the player put on, by the move they replace. */
  scrollIds?: Partial<Record<SkillSlot, string>>;
}

export interface MatchBanner {
  id: number;
  title: string;
  subtitle?: string;
  accent: string;
}

export type ObservationQtePhase =
  | 'prompt'
  | 'sequence'
  | 'drag'
  | 'timing'
  | 'success'
  | 'fail';

export interface ObservationQteHud {
  active: boolean;
  phase: ObservationQtePhase;
  defenderSlot: 1 | 2;
  isHumanDefender: boolean;
  stageTimeLeft: number;
  stageDuration: number;
  sequence: ('W' | 'A' | 'S' | 'D')[];
  sequenceIndex: number;
  dragValue: number;
  dragZoneStart: number;
  dragZoneEnd: number;
  timingRing: number;
  timingTargetMin: number;
  timingTargetMax: number;
  rageCost: number;
}

export interface TacticalObjectiveNodeHud {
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

export interface TacticalStrongholdHud {
  team: 1 | 2;
  hp: number;
  maxHp: number;
  x: number;
  z: number;
  underAttack: boolean;
  turretActive: boolean;
}

export type BattleFactionId = 'marine' | 'pirate';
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
export type MobaMinionKind = 'melee' | 'siege';
export type MobaJungleMonsterKind =
  | 'king_kong'
  | 'sea_dragon'
  | 'red_buff'
  | 'blue_buff'
  | 'small_camp';

export interface MobaJungleMonsterHud {
  id: string;
  kind: MobaJungleMonsterKind;
  name: string;
  x: number;
  z: number;
  hp: number;
  maxHp: number;
  alive: boolean;
  respawnSec: number;
  evolved15Min?: boolean;
}

export interface MobaHeroActorHud {
  slotKey: string; // 'p1_0' | 'p1_1' | 'p1_2' | 'p2_0' | 'p2_1' | 'p2_2'
  team: 1 | 2;
  characterId: CharacterId;
  name: string;
  level: number;
  x: number;
  z: number;
  yaw: number;
  hpRatio: number;
  alive: boolean;
  respawnSec: number;
  isPlayer: boolean;
  inBush: boolean;
  laneLabel: string;
}

export interface MobaHealthRelicHud {
  id: string;
  x: number;
  z: number;
  available: boolean;
}

export interface MobaActiveBuffHud {
  id: 'king_kong' | 'king_kong_15m' | 'sea_dragon' | 'red_buff' | 'blue_buff';
  label: string;
  remainingSec: number;
  colorHex: string;
}

export interface MobaTowerHud {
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
  underAttack: boolean;
  targetingHero: boolean;
  fortified?: boolean;
}

export interface MobaBushHud {
  id: string;
  x: number;
  z: number;
  radius: number;
  p1Inside: boolean;
}

export interface MobaMinionDotHud {
  id: number;
  team: 1 | 2;
  faction: BattleFactionId;
  kind: MobaMinionKind;
  x: number;
  z: number;
  hpRatio: number;
}

export interface MobaBattlefieldVisualSync {
  active: boolean;
  team1Faction: BattleFactionId;
  team2Faction: BattleFactionId;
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
    faction: BattleFactionId;
    kind: MobaMinionKind;
    x: number;
    z: number;
    yaw: number;
    hpRatio: number;
    attacking: boolean;
  }>;
  monsters?: Array<{
    id: string;
    kind: MobaJungleMonsterKind;
    x: number;
    z: number;
    yaw: number;
    hpRatio: number;
    alive: boolean;
    evolved15Min?: boolean;
    inCombat?: boolean;
  }>;
  healthRelics?: Array<{
    id: string;
    x: number;
    z: number;
    available: boolean;
  }>;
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

export interface MobaScoreboardStats {
  p1Kills: number;
  p1Deaths: number;
  p1Assists: number;
  p2Kills: number;
  p2Deaths: number;
  p2Assists: number;
  p1Streak: number;
  p1TowersDestroyed: number;
  p2TowersDestroyed: number;
}

export interface TacticalBattlefieldHudState {
  active: boolean;
  modeLabel: string;
  arenaRadius: number;
  team1Base: TacticalStrongholdHud;
  team2Base: TacticalStrongholdHud;
  objectives: TacticalObjectiveNodeHud[];
  team1Score: number;
  team2Score: number;
  maxScore: number;
  team1InFountain: boolean;
  team2InFountain: boolean;
  dominationTeam: 0 | 1 | 2;
  p1Pos: { x: number; z: number };
  p2Pos: { x: number; z: number };
  skillMetrics: {
    perfectGuards: number;
    observationDodges: number;
    objectiveCaptures: number;
    siegeDamage: number;
    tacticalGrade: 'B' | 'A' | 'S' | 'SS' | 'SSS';
  };
  team1Faction?: BattleFactionId;
  team2Faction?: BattleFactionId;
  mobaTowers?: MobaTowerHud[];
  mobaBushes?: MobaBushHud[];
  mobaMinions?: MobaMinionDotHud[];
  p1InBush?: boolean;
  p1AmbushReady?: boolean;
  p1UnderEnemyTowerAggro?: boolean;
  p1MinionKills?: number;
  p1TacticalGold?: number;
  nextWaveCountdownSec?: number;
  mobaStats?: MobaScoreboardStats;
  p1RespawnSec?: number;
  p2RespawnSec?: number;
  mobaMonsters?: MobaJungleMonsterHud[];
  mobaHeroActors?: MobaHeroActorHud[];
  mobaHealthRelics?: MobaHealthRelicHud[];
  p1ActiveBuffs?: MobaActiveBuffHud[];
  kingKongEvolved15Min?: boolean;
  cameraPeekActive?: boolean;
  cameraPeekTarget?: { x: number; z: number } | null;
}

export interface MobaRiftHudSnapshot {
  lostEnemies?: { uid: string; x: number; z: number; untilSec: number }[];
  active: boolean;
  roomCode: string;
  localUid: string;
  localTeam: 1 | 2;
  elapsedSec: number;
  team1Kills: number;
  team2Kills: number;
  inBase: boolean;
  inRiver: boolean;
  heroes: MobaHeroNetState[];
  towers: MobaTowerNetState[];
  minions: MobaMinionNetState[];
  monsters: MobaMonsterNetState[];
  surrender: MobaSurrenderVoteState | null;
  pings: Array<{
    id: string;
    senderName: string;
    team: 1 | 2;
    pingType: MobaPingType;
    x: number;
    z: number;
    remainingSec: number;
  }>;
  recentEvents: MobaEventNetPayload[];
  mapTheme: MobaMapThemeId;
  allowRemoteShop?: boolean;
  bossesEvolved10Min?: boolean;
  cameraLocked: boolean;
  cameraFollowHeading?: boolean;
  cameraZoomDist?: number;
  cameraYawDeg: number;
  localInBush?: boolean;
  localBushRevealed?: boolean;
  /** Waited long enough in the bush: unseen, and sees farther. */
  localLurking?: boolean;
  localActiveCc?: { kind: CrowdControlKind; remainingMs: number } | null;
  localHeroCcSummaryVi?: string;
  localHeroCcSummaryEn?: string;
  allyUnion: {
    ready: boolean;
    requiredRage: number;
    currentRage: number;
    /** What these three do together, and how its ground is chosen. */
    art: { vi: string; en: string; wayVi: string; wayEn: string } | null;
    /** Seconds until the team may strike together again. */
    coolSec: number;
    voted: boolean;
    /** All three have agreed; `mine`: this player was drawn to choose the ground. */
    pact: { ms: number; mine: boolean; chooser: string } | null;
    nearbyAllies: Array<{
      uid: string;
      fighterId: FighterId;
      username: string;
      dist: number;
      rage: number;
      ready: boolean;
      voted: boolean;
      close: boolean;
    }>;
  };
  unionFilm: UnionFilm | null;
}

/** The film of a joint ultimate. */
export interface UnionFilm {
  key: string;
  /** The own hero is one of the three: the whole screen. Otherwise a band above the battle, which goes on. */
  own: boolean;
  enemy: boolean;
  members: import('../../shared/unions').UnionNet['members'];
  /** `performance.now()` at the moment they joined. */
  at: number;
}

export interface RelayBattleHudState extends RelayBattleNetState {
  localUid?: string;
  localTeam?: 1 | 2;
  localSlot?: MatchSlot;
  localIsActive?: boolean;
  localAlive?: boolean;
  isBotMatch?: boolean;
}

export interface HudSnapshot {
  phase: GamePhase;
  mode: GameMode;
  teamFormat: TeamFormat;
  difficulty: AIDifficulty;
  stage: StageId;
  weather: WeatherId;
  graphicsQuality: GraphicsQuality;
  fps: number;
  trainingDummyMode: TrainingDummyMode;
  trainingInfiniteCooldowns: boolean;
  freeCamera: boolean;
  customVrmLoaded: boolean;
  customVrmName: string | null;
  roundNumber: number;
  roundTimer: number;
  unlimitedTime?: boolean;
  p1SquadIds: [CharacterId, CharacterId, CharacterId];
  p2SquadIds: [CharacterId, CharacterId, CharacterId];
  p1: FighterHudState;
  p2: FighterHudState;
  hakiClash: HakiClashState;
  cinematic: CinematicCutInState | null;
  observationQte: ObservationQteHud | null;
  floatingTexts: FloatingTextEvent[];
  banner: MatchBanner | null;
  impactFrameMode: 'none' | 'invert' | 'bw';
  inputHistory: InputHistoryEntry[];
  winnerSlot: 1 | 2 | null;
  muted: boolean;
  showcaseFocus: 1 | 2;
  onlineMode?: OnlineQueueMode | null;
  /** No room behind this match: the 2v2 and 5v5 bot matches carry an `onlineMode` too. */
  botPractice?: boolean;
  bossRaidHud?: BossRaidNetState | null;
  treasureRushHud?: TreasureRushNetState | null;
  isRecordingVideo?: boolean;
  tacticalShopEligible?: boolean;
  tacticalShopOpen?: boolean;
  tacticalShopCountdown?: number | null;
  battleItemInventory?: Record<string, number>;
  battleItemPurchaseCounts?: Record<string, number>;
  battleItemCooldowns?: Record<string, number>;
  battleItemActiveBuffLabels?: string[];
  /** The film of a joint ultimate outside the 5v5. */
  duelUnionFilm?: UnionFilm | null;
  canTeamUltimate: boolean;
  teamUltChargePct: number;
  tacticalBattlefield?: TacticalBattlefieldHudState | null;
  mobaRift?: MobaRiftHudSnapshot | null;
  relayDuel?: RelayBattleHudState | null;
  p1GuardBreakCharge?: {
    active: boolean;
    progress: number;
    ready: boolean;
    targetArmor: number;
    attackerArmorPenPct: number;
    requiredSec: number;
  } | null;
}
