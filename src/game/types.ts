import type { FighterId, BaseRigArchetype } from '../../shared/economyCatalog';
import type {
  OnlineQueueMode,
  BossRaidNetState,
  TreasureRushNetState,
} from '../../shared/protocol';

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
  | 'dressrosa';
export type TeamFormat = '1v1' | '3v3';
export type AwakenReadyTier = 'none' | 'half' | 'max';
export type GraphicsQuality = 'low' | 'medium' | 'high';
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
}

export interface RadialImpactBurst {
  active: boolean;
  screenX: number;
  screenY: number;
  accent: string;
}

export interface BenchMemberHudState {
  benchOrder: 1 | 2;
  characterId: CharacterId;
  name: string;
  formIndex: number;
  formName: string;
  isGear5: boolean;
  assistActive: boolean;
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
  critRatePct?: number;
  critPassiveName?: string;
  equippedRuneCount?: number;
  customSkills?: CustomSkillHudEntry[];
  equippedComboTechs?: string[];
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
  p1SquadIds: [CharacterId, CharacterId, CharacterId];
  p2SquadIds: [CharacterId, CharacterId, CharacterId];
  p1: FighterHudState;
  p2: FighterHudState;
  hakiClash: HakiClashState;
  cinematic: CinematicCutInState | null;
  observationQte: ObservationQteHud | null;
  impactBurst: RadialImpactBurst | null;
  floatingTexts: FloatingTextEvent[];
  banner: MatchBanner | null;
  impactFrameMode: 'none' | 'invert' | 'bw';
  inputHistory: InputHistoryEntry[];
  winnerSlot: 1 | 2 | null;
  muted: boolean;
  showcaseFocus: 1 | 2;
  onlineMode?: OnlineQueueMode | null;
  bossRaidHud?: BossRaidNetState | null;
  treasureRushHud?: TreasureRushNetState | null;
  isRecordingVideo?: boolean;
}
